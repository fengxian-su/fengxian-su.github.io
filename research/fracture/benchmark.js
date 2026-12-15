// The plate movie holds one computed step for two frames. The two plots
// and the frame selected with "See this step" always use the same index.
(() => {
  'use strict';
  const section=document.getElementById('benchmarks');
  if (!section) return;
  const find=s=>section.querySelector(s);
  const list=s=>[...section.querySelectorAll(s)];
  const samples=window.plateHistory;
  const panelButtons=list('.bench-choices button');
  const panels=panelButtons.map(b=>document.getElementById(b.getAttribute('aria-controls')));
  const film=find('#adaptive-run video');
  const graph=find('#force-history');
  const slider=find('#load-step');
  const differencePick=find('#plot-difference'), sizePick=find('#plot-size');
  const explanation=find('#plot-guide');
  // Both comparisons use the same 400 load steps. The fitted reference
  // has a fixed number of unknowns, while the cut-cell grid adapts.
  const fittedCount=610183;
  const sizeShares=samples?.dofs?.map(count=>100*count/fittedCount) || [];
  const meanShare=sizeShares.reduce((sum,v)=>sum+v,0)/sizeShares.length;
  let showSize=false;
  const markerButtons=list('.curve-picks [data-load]');
  const jumps=list('.landmarks [data-load]');
  const fields=['mm','force','reference','dofs'].map(name=>find('[data-value="'+name+'"]'));
  const mm=i=>(i+1)*.005;
  const residual=i=>samples.force[i]-samples.reference[i];
  const stepFor=t=>Math.min(399,Math.max(0,Math.floor((t*30-15)/2)));
  let current=65, active=null, pending=null, filmUsed=false;
  const view=find('#step-view'), preview=find('.step-figure');
  const status=find('#step-status'), loadView=find('#load-step-view');
  const brush=view?.getContext?.('2d');
  const network=window.navigator?.connection;
  let onDemand=!!(network?.saveData || /^(slow-)?2g$/.test(network?.effectiveType));
  let painted=-1, queued=false;
  let graphWidth=0, left=0, width=0, pointY, errorY;
  let cursor, forceDot, errorDot, deltaLabel;
  function svg(tag, attrs, text){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    if (text!==undefined) el.textContent=text;
    graph.append(el);
    return el;
  }
  const x=i=>left+width*mm(i)/2;
  function draw(){
    if(active!=='curves' || !graph.clientWidth || graphWidth===graph.clientWidth) return;
    graphWidth=graph.clientWidth;
    const w=Math.max(240,graphWidth);
    const compact=w<490;
    const h=compact?264:295;
    left=compact?30:38; width=w-left-17;
    pointY=f=>h*.51-f*h*.373/650;
    errorY=showSize ? d=>h*(.901-d*.0185) : d=>h*(.757-d*.072);
    graph.setAttribute('viewBox','0 0 '+w+' '+h);
    graph.replaceChildren();
    const text=(a,b,label,anchor='start',cls='tick')=>svg('text',{x:a,y:b,'text-anchor':anchor,class:cls},label);
    const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls});
    const curve=(arr,y,cls)=>{
      const points=arr.map((v,i)=>x(i).toFixed(2)+','+y(v).toFixed(2)).join(' ');
      svg('polyline',{points,class:cls,fill:'none'});
    };
    text(left,15,'Force (N)','start','chart-title');
    text(left+width,15,'Cut cells','end','cut-label');
    text(left+width-66,15,'COMSOL','end','ref-label');
    const title=showSize ? (w<320?'Model size (%)':'Unknowns (% of COMSOL)') :
      (w<320?'Difference (N)':'Cut cells − COMSOL (N)');
    text(left,h*.620,title,'start','chart-title');
    deltaLabel=text(left+width,h*.620,'','end','probe-value');
    for (const val of [0,300,600]){
      const y=pointY(val);
      line(left,y,left+width,y,'guide');
      text(left-6,y+4,val,'end');
    }
    for (const val of showSize?[0,4,8,12]:[-2,-1,0,1]){
      const y=errorY(val);
      line(left,y,left+width,y,val===0?'origin':'guide');
      text(left-6,y+4,val,'end');
    }
    for (const tick of [0,.5,1,1.5,2]){
      const pos=left+width*tick/2;
      text(pos,h-6,tick,'middle');
    }
    curve(samples.reference,pointY,'ref-line');
    curve(samples.force,pointY,'cut-line');
    if(showSize) line(left,errorY(meanShare),left+width,errorY(meanShare),'mean-line');
    curve(showSize?sizeShares:samples.force.map((_,i)=>residual(i)),errorY,'diff-line');
    cursor=line(0,25,0,h*.91,'probe');
    forceDot=svg('circle',{r:4.3,class:'force-dot'});
    errorDot=svg('circle',{r:4.3,class:'error-dot'});
    const axis=slider.parentElement;
    axis.style.setProperty('--x-left',(x(0)-8)+'px');
    axis.style.setProperty('--x-right',(w-left-width-8)+'px');
    showStep(current);
  }
  function mark(buttons,index) {
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.load)===index+1)));
  }
  function showStep(i){
    current=Math.max(0,Math.min(399,i));
    const values=[mm(current).toFixed(3)+' mm',samples.force[current].toFixed(2)+' N',
      samples.reference[current].toFixed(2)+' N',samples.dofs[current].toLocaleString('en-US')];
    fields.forEach((field,j)=>field.textContent=values[j]);
    slider.value=String(current+1);
    const difference=residual(current);
    const probe=showSize ? sizeShares[current].toFixed(2)+'%' : (difference>0?'+':'')+difference.toFixed(3)+' N';
    const detail=showSize ? probe+' of COMSOL’s unknowns.' : 'Force difference '+probe+'.';
    slider.setAttribute('aria-valuetext',values[0]+'. Cut cells '+values[1]+', COMSOL '+values[2]+', '+values[3]+' unknowns. '+detail);
    mark(markerButtons,current);
    if (active==='curves' && brush) updateView();
    if(!cursor)return;
    const center=x(current);
    deltaLabel.textContent=probe;
    cursor.setAttribute('x1',center); cursor.setAttribute('x2',center);
    forceDot.setAttribute('cx',center); forceDot.setAttribute('cy',pointY(samples.force[current]));
    errorDot.setAttribute('cx',center); errorDot.setAttribute('cy',errorY(showSize?sizeShares[current]:difference));
  }
  // Keep a selected step shareable without adding hundreds of Back entries.
  // Only commit a gesture on release. A canceled drag has no lasting effect.
  function remember(index,hash='#curves'){
    if (location.protocol==='file:') return;
    const params=new URLSearchParams(location.search);
    if(showSize && index!==null) params.set('measure','size');
    else params.delete('measure');
    if (index===null) params.delete('step');
    else params.set('step',String(index+1));
    const query=params.toString();
    const next=(query?'?'+query:'')+hash;
    if (next===(location.search||'')+location.hash)return;
    if (!query && location.search) history.replaceState(history.state,'',location.pathname+hash);
    else history.replaceState(history.state,'',next);
  }
  function measure(size,write=false){
    showSize=size;
    sizePick.setAttribute('aria-pressed',String(size));
    differencePick.setAttribute('aria-pressed',String(!size));
    const average=meanShare.toFixed(1)+'%';
    explanation.textContent=size?
      'The lower plot shows the number of unknowns as a share of COMSOL’s 610,183. The dashed line marks the 400-step mean of '+average+'.':
      'Drag along the displacement axis (mm). The lower plot subtracts the COMSOL force from the cut-cell force.';
    graph.setAttribute('aria-label','The two force curves almost coincide, with peaks near 0.33 and 1.70 millimeters. '+
      (size?'The cut-cell model averages '+average+' of COMSOL’s unknowns and reaches 12.1% at step 350.':
      'Below, the signed force difference reaches −1.85 N at 0.530 millimeters.'));
    graphWidth=0;
    draw();
    if (write) remember(current);
  }
  function choose(id,writeHash=false){
    const i=panels.findIndex(p=>p.id===id);
    if (i<0)return;
    if(active==='adaptive-run' && i!==0){
      film.pause();
      if (pending===null && film.readyState>0 && (film.currentTime>0 || filmUsed)) showStep(stepFor(film.currentTime));
    }
    panels.forEach((p,j)=>{
      p.hidden=i!==j;
      panelButtons[j].setAttribute('aria-pressed',String(i===j));
    });
    active=id;
    if (id==='curves'){draw();showStep(current);}
    if (writeHash) remember(id==='curves'?current:null,'#'+(i===0?'benchmarks':id));
  }
  // The graph and the original player use a single decoder. Step n appears
  // in two adjacent 30 fps frames. Never paint a stale frame under new values.
  function frameAt(index){return (samples.frames[index]+.25)/30;}
  function corresponds(index){
    const frame=Math.floor(film.currentTime*30+1e-5);
    return !film.seeking && film.readyState>=2 &&
      (frame===samples.frames[index] || frame===samples.frames[index]-1);
  }
  function drawView(){
    if (!brush || active!=='curves' || onDemand || !corresponds(current)) return;
    if (film.videoWidth!==1600 || film.videoHeight!==900) {
      status.textContent='Open the film to see the mesh.';
      return;
    }
    try {
      // Top-right panel, from the first to the last step of the C7 replay.
      brush.drawImage(film,516,58,1052,426,0,0,1052,426);
    } catch {
      status.textContent='Open the film to see the mesh.';
      return;
    }
    painted=current;
    view.setAttribute('aria-busy','false');
    status.hidden=true;
  }
  function updateView(){
    // The source blends the old and new windows over six load steps.
    const where=current<255?'Left of the hole':current<261?'Changing view':'Right of the hole';
    const label='Step '+(current+1)+' of 400';
    find('#step-label').textContent=label;
    find('#step-location').textContent=where;
    view.setAttribute('aria-label',label+' · '+where+' at '+mm(current).toFixed(3)+' mm pin displacement');
    view.setAttribute('aria-busy',String(current!==painted));
    loadView.hidden=!onDemand;
    status.hidden=onDemand || current===painted;
    if (onDemand || current===painted) return;
    status.textContent=film.error?'Mesh unavailable. The force data are still available.':'Loading mesh…';
    if (film.error || queued) return;
    queued=true;
    requestAnimationFrame(()=>{
      queued=false;
      if (active!=='curves' || film.error || onDemand) return;
      if (corresponds(current)) drawView();
      else requestFrame(current);
    });
  }
  if (brush) {
    preview.hidden=false;
    loadView.addEventListener('click',()=>{
      onDemand=false;
      slider.focus({preventScroll:true});
      updateView();
    });
    film.addEventListener('loadeddata',drawView);
    film.addEventListener('canplay',drawView);
    film.addEventListener('error',()=>{
      if (!film.error) return;
      pending=null;
      if (active==='curves') updateView();
    });
  }
  film.addEventListener('seeked',()=>{
    if (pending!==null) applySeek();
    else drawView();
  });
  function requestFrame(index){
    film.setAttribute('data-start-paused','');
    film.pause();
    pending=index;
    if (film.readyState>=1) {
      if (!film.seeking) applySeek();
    }
    else if (film.preload!=='metadata') {film.preload='metadata';film.load();}
  }
  function seek(index){
    showStep(index);
    mark(jumps,index);
    requestFrame(index);
  }
  function applySeek(){
    if (pending===null)return;
    const time=frameAt(pending);
    pending=null;
    film.currentTime=time;
  }
  function bringIntoView(){
    if(find('.bench-choices').getBoundingClientRect().top<58) find('.bench-choices').scrollIntoView({block:'start'});
  }
  film.addEventListener('loadedmetadata',applySeek);
  film.addEventListener('seeking',()=>{filmUsed=true;});
  film.addEventListener('timeupdate',()=>{if(pending===null)mark(jumps,stepFor(film.currentTime));});
  const drag=e=>{
    const r=graph.getBoundingClientRect();
    if(!width || !r.width)return;
    showStep(Math.round(((e.clientX-r.left)*Math.max(240,graphWidth)/r.width-left)/width*400)-1);
  };
  let gesture=null;
  function cancelDrag(){
    if (gesture && current!==gesture.previous) showStep(gesture.previous);
    gesture=null;
  }
  graph.addEventListener('pointerdown',e=>{
    if (gesture?.touch && e.pointerType==='touch' && e.pointerId!==gesture.id) {
      cancelDrag();
      return;
    }
    if (e.button!==0 || e.isPrimary===false || gesture) return;
    gesture={id:e.pointerId, touch:e.pointerType==='touch', previous:current, x:e.clientX,y:e.clientY};
    graph.setPointerCapture?.(e.pointerId);
    if(!gesture.touch)drag(e);
  });
  graph.addEventListener('pointermove',e=>{
    if (!gesture || gesture.id!==e.pointerId) return;
    if (gesture.touch && !gesture.scrubbing){
      const dx=Math.abs(e.clientX-gesture.x),dy=Math.abs(e.clientY-gesture.y);
      if(dy>6 && dy>=dx) { cancelDrag(); return; }
      if(dx<=6)return;
      gesture.scrubbing=true;
    }
    drag(e);
  });
  graph.addEventListener('pointerup',e=>{
    if (!gesture || gesture.id!==e.pointerId) return;
    if (gesture.touch && !gesture.scrubbing && Math.abs(e.clientY-gesture.y)>6) {cancelDrag();return;}
    if (Number.isFinite(e.clientX)) drag(e);
    gesture=null;
    remember(current);
  });
  for(const type of ['pointercancel','lostpointercapture'])graph.addEventListener(type,e=>{
    if(gesture?.id===e.pointerId)cancelDrag();
  });
  let sliding=null;
  slider.addEventListener('pointerdown',e=>{
    if (e.isPrimary!==false && e.button===0) sliding={id:e.pointerId,previous:current};
  });
  slider.addEventListener('pointerup',e=>{
    if (sliding?.id!==e.pointerId)return;
    sliding=null;
    remember(current);
  });
  slider.addEventListener('pointercancel',e=>{
    if (sliding?.id!==e.pointerId)return;
    showStep(sliding.previous);
    sliding=null;
  });
  slider.addEventListener('input',()=>showStep(Number(slider.value)-1));
  slider.addEventListener('change',()=>{if (!sliding)remember(current);});
  markerButtons.forEach(b=>b.addEventListener('click',()=>{
    sliding=null;
    const step=Number(b.dataset.load);
    // The two extrema refer to different quantities on the lower plot.
    if (step===350 || step===106) {
      current=step-1;
      measure(step===350);
    }
    showStep(step-1);
    remember(current);
  }));
  jumps.forEach(b=>b.addEventListener('click',()=>{
    seek(Number(b.dataset.load)-1);
    remember(current,'#benchmarks');
    bringIntoView();
  }));
  find('[data-jump]').addEventListener('click',()=>{
    choose('adaptive-run'); seek(current); remember(current,'#benchmarks');
    panelButtons[0].focus({preventScroll:true});bringIntoView();
  });
  panelButtons.forEach((b,i)=>{
    b.addEventListener('click',()=>choose(panels[i].id,true));
    b.addEventListener('keydown',e=>{
      if (e.ctrlKey || e.altKey || e.metaKey)return;
      const dest={Home:0,End:2,ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3}[e.key];
      if (dest===undefined)return;
      e.preventDefault();panelButtons[dest].focus({preventScroll:true});
      choose(panels[dest].id,true);
    });
  });
  function openHash(initial=false){
    if (!['#reference','#curves','#benchmarks','#adaptive-run'].includes(location.hash))return;
    let selected=null;
    if (initial && location.search && location.hash!=='#reference'){
      const params=new URLSearchParams(location.search).getAll('step');
      if (params.length===1 && /^[1-9]\d{0,2}$/.test(params[0]) && Number(params[0])<=400) {
        selected=Number(params[0])-1;
        current=selected;
      }
    }
    choose(location.hash==='#benchmarks'?'adaptive-run':location.hash.slice(1));
    if (selected!==null && active==='adaptive-run') seek(selected);
    const destination=location.hash;
    requestAnimationFrame(()=>{
      if (location.hash!==destination) return;
      const target=selected!==null?find('.bench-choices'):section;
      target.scrollIntoView({block:'start'});
    });
  }
  if (samples && samples.frames.length===400) {
    const measures=new URLSearchParams(location.search).getAll('measure');
    const fromPlot=['#curves','#benchmarks','#adaptive-run'].includes(location.hash);
    measure(fromPlot && measures.length===1 && measures[0]==='size');
    sizePick.addEventListener('click',()=>measure(true,true));
    differencePick.addEventListener('click',()=>measure(false,true));
    choose('adaptive-run');
    find('.bench-choices').hidden=false;
    find('.landmarks').hidden=false;
    openHash(true);
    window.addEventListener('hashchange',()=>openHash());
    if(window.ResizeObserver)new ResizeObserver(draw).observe(graph);
    else window.addEventListener('resize',draw);
  }

  // The original viewer owns all mesh drawing. Offer the same control to
  // keyboard and touch users, keeping the two static figures as a fallback.
  const fig=find('.lens');
  const map=find('.lens-map');
  const presets=list('.mesh-picks button');
  function enableMesh(){
    if(!fig.classList.contains('is-live') || !fig.lens)return;
    const api=fig.lens;
    function refresh(){
      const [x,y]=api.centre();
      for (const el of presets){
        const [px,py]=el.dataset.center.split(' ').map(Number);
        el.setAttribute('aria-pressed',String(Math.hypot(px-x,py-y)<.01));
      }
    }
    function move(x,y){
      api.place(x,y); fig.classList.add('is-used');refresh();
    }
    for (const el of presets)el.addEventListener('click',()=>move(...el.dataset.center.split(' ').map(Number)));
    map.addEventListener('pointermove',refresh);
    map.addEventListener('pointerdown',refresh);
    map.tabIndex=0;
    map.setAttribute('role','group');
    map.setAttribute('aria-label','Move the magnifier with the arrow keys. Hold Shift for a larger step. Home returns to the notch.');
    map.addEventListener('keydown',e=>{
      if(e.altKey || e.ctrlKey || e.metaKey)return;
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
      if(e.key==='Home'){e.preventDefault(); presets[0].click();return;}
      if(!d)return;
      e.preventDefault();
      const [x,y]=api.centre(),scale=e.shiftKey?5:.5;
      move(x+scale*d[0],y+scale*d[1]);
    });
    find('.mesh-picks').hidden=false;
    find('.lens-help').hidden=false;
    refresh();
    watch.disconnect();
  }
  const watch=new MutationObserver(enableMesh);
  watch.observe(fig,{attributes:true,attributeFilter:['class']});
  enableMesh();
})();
