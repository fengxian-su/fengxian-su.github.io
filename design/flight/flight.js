(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  function nextIndex(key,i,count) {
    if(key==='Home')return 0;
    if(key==='End')return count-1;
    if(key==='ArrowLeft'||key==='ArrowUp')return (i+count-1)%count;
    if(key==='ArrowRight'||key==='ArrowDown')return (i+1)%count;
    return -1;
  }
  const modified=e=>e.ctrlKey||e.altKey||e.metaKey||(e.shiftKey&&e.key!=='+')||e.isComposing||e.defaultPrevented;
  // Keep links to the original bench photographs when JavaScript is off.
  function connect(region, view, descriptor, onSelect) {
    const links = Array.from(document.querySelectorAll(region+' a'));
    const full = document.querySelector(view);
    const image = full.querySelector('img');
    const note = descriptor && document.querySelector(descriptor);
    let index=0;
    // The old scale reading must disappear as soon as its caption changes.
    // In particular, a slow photograph can finish after a second selection.
    function ready(){
      if(image.currentSrc===full.href && image.naturalWidth)full.removeAttribute('aria-busy');
    }
    image.addEventListener('load',ready);
    image.addEventListener('error',()=>{
      if(image.complete&&!image.naturalWidth)full.removeAttribute('aria-busy');
    });
    function show(i,remember=true) {
      index=(i+links.length)%links.length;
      const link=links[index];
      links.forEach(a => {
        if (a===link) a.setAttribute('aria-current','true');
        else a.removeAttribute('aria-current');
      });
      full.href = link.href;
      image.alt = link.dataset.alt;
      if(image.src!==link.href){
        full.setAttribute('aria-busy','true');
        image.src=link.href;
        if(image.complete)ready();
      }
      if (note) note.textContent = link.dataset.note;
      if (onSelect) onSelect(link,remember);
    }
    for (const [i,link] of links.entries()) {
      link.setAttribute('aria-controls',image.id);
      link.addEventListener('click',e=>{
        if (modified(e) || e.button>0) return;
        e.preventDefault();
        show(i);
      });
      link.addEventListener('keydown',e=>{
        if(modified(e))return;
        const next=nextIndex(e.key,i,links.length);
        if(next<0)return;
        e.preventDefault();
        links[next].focus();
        show(next);
      });
    }
    return {links,full,image,note,show,get index(){return index;}};
  }
  const scales=connect('.entries','#view-scale','#note');

  // Both angles are projections in the current photograph. No common camera
  // orientation or elapsed time is inferred between the three pictures.
  const pose = document.querySelector('#pose');
  const trace = document.querySelector('#pin-lines');
  const toggle = document.querySelector('#trace-pins');
  const tip = document.querySelector('#tip');
  const bend = document.querySelector('#bend');
  let selected = document.querySelector('.switcher a[aria-current]');
  function add(tag, attrs) {
    const part = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key,value] of Object.entries(attrs)) part.setAttribute(key,value);
    trace.append(part);
  }
  function draw() {
    trace.toggleAttribute('hidden',true);
    tip.textContent = '';
    bend.textContent = '';
    if (!pose.complete || !pose.naturalWidth || pose.currentSrc !== selected.href) return;
    const [x0,y0,x1,y1,x2,y2] = selected.dataset.pins.split(' ').map(Number);
    const a = Math.atan2(y1-y0, x1-x0);
    const b = Math.atan2(y2-y1, x2-x1);
    // Positive y points down in the original photographs.
    const degrees = Math.round((b-a)*180/Math.PI);
    const direction = Math.round(b*180/Math.PI);
    tip.textContent = zh ? '翼尖'+(direction>0?'向下':'向上')+'约 '+Math.abs(direction)+'°' :
      'Tip ≈ '+Math.abs(direction)+'° '+(direction>0?'down':'up');
    bend.textContent = zh ? (degrees>0?'向下':'向上')+'弯折约 '+Math.abs(degrees)+'°' :
      'Bend ≈ '+Math.abs(degrees)+'° '+(degrees>0?'down':'up');
    if (!toggle.checked) return;
    const w = pose.naturalWidth;
    const at = (angle,d) => [x1+d*w*Math.cos(angle), y1+d*w*Math.sin(angle)];
    const r = w*.073;
    trace.replaceChildren();
    trace.setAttribute('viewBox','0 0 '+w+' '+pose.naturalHeight);
    trace.setAttribute('stroke-width',w*.005);
    add('polyline',{class:'horizontal', points:x1+','+y1+' '+at(0,.29),'stroke-dasharray':'0 '+w*.013});
    add('path',{class:'sector',d:'M'+x1+','+y1+' L'+at(a,.073)+' A'+r+' '+r+' 0 0 '+(degrees>0?1:0)+' '+at(b,.073)+' Z'});
    add('polyline',{class:'guide', points:x1+','+y1+' '+at(a,.166),'stroke-dasharray':w*.015+' '+w*.013});
    add('polyline',{points:selected.dataset.pins});
    for (const [cx,cy] of [[x0,y0],[x1,y1],[x2,y2]]) add('circle',{cx,cy,r:w*.011});
    trace.toggleAttribute('hidden',false);
  }
  // Keep the original image links intact. Only explicit wing comparisons
  // update the address, so an initial ?pose=…#mass still lands on the scale.
  const poseIndex=value=>wing.links.findIndex(link=>link.dataset.pose===value);
  function poseURL(value){
    const url=new URL(window.location.href);
    url.searchParams.set('pose',value);
    url.hash='wing';
    return url.href;
  }
  const wing=connect('.switcher','#view-pose',null,(link,remember)=>{
    selected=link;
    draw();
    if(!remember)return;
    const href=poseURL(link.dataset.pose);
    if(window.location.href!==href){
      try{window.history.replaceState(window.history.state,'',href);}
      catch{} // Some local file previews do not allow query changes.
    }
  });
  toggle.addEventListener('change',draw);
  pose.addEventListener('load',draw);
  pose.addEventListener('error',draw);
  document.querySelector('.trace-tools').hidden = false;
  document.querySelector('.trace-note').hidden = false;
  const requestedPose=()=>poseIndex(new URL(window.location.href).searchParams.get('pose'));
  const prefs=new URL(window.location.href).searchParams;
  const part=prefs.get('part');
  if (/^[1-5]$/.test(part)) scales.show(Number(part)-1,false);
  if (prefs.get('pins')==='off') toggle.checked=false;
  if (prefs.get('basis')==='bar') document.querySelector('input[name="pin-basis"][value="bar"]').checked=true;
  const initial=requestedPose();
  if(initial>=0)wing.show(initial,false);
  else draw();
  if(initial>=0&&window.location.hash==='#wing'){
    window.addEventListener('pageshow',e=>{
      if(!e.persisted&&document.activeElement===document.body)selected.focus({preventScroll:true});
    },{once:true});
  }
  for(const link of document.querySelectorAll('#coupling [data-compare]')){
    const i=poseIndex(link.dataset.compare);
    if(i<0)continue;
    link.href=poseURL(link.dataset.compare);
    link.addEventListener('click',e=>{
      if(modified(e)||e.button>0)return;
      e.preventDefault();
      wing.show(i);
      document.querySelector('#wing').scrollIntoView({block:'start'});
      selected.focus({preventScroll:true});
    });
  }

  // The live figure is also the enlarged view. Moving the same anchor keeps
  // the calibrated pin overlay and the raw, unmarked source in register.
  const dialog=document.querySelector('#bench-detail');
  let active,zoomed=false,restorePhoto,restoreTools;
  window.addEventListener('popstate',()=>{
    // A different section of this same document can have an earlier pose.
    const i=Math.max(0,requestedPose());
    if(i===wing.index)return;
    if(active===wing&&zoomed)zoom(false);
    wing.show(i,false);
    if(active===wing)describe();
  });
  if(!dialog?.showModal)return;
  const get=selector=>dialog.querySelector(selector);
  const stage=get('.bench-stage'), status=get('.bench-status');
  const tools=document.querySelector('.trace-tools'), zoomButton=get('.viewer-zoom');
  function move(node,to) {
    const spacer=document.createElement('div');
    spacer.style.height=node.getBoundingClientRect().height+'px';
    node.replaceWith(spacer);
    to.append(node);
    return ()=>spacer.replaceWith(node);
  }
  function zoom(on,point) {
    const {full}=active;
    const bounds=full.getBoundingClientRect();
    const box=stage.getBoundingClientRect();
    const x=point?point.clientX-bounds.left:bounds.width/2;
    const y=point?point.clientY-bounds.top:bounds.height/2;
    zoomed=on;
    stage.classList.toggle('magnified',on);
    full.style.width=on?bounds.width*2.5+'px':'';
    stage.scrollLeft=on?x*2.5-(point?point.clientX-box.left:box.width/2):0;
    stage.scrollTop=on?y*2.5-(point?point.clientY-box.top:box.height/2):0;
    zoomButton.textContent=on?'−':'+';
    zoomButton.setAttribute('aria-label',on?tr('Fit photograph', '适应窗口'):tr('Zoom in', '放大'));
  }
  function describe() {
    const {index,links,full,note}=active;
    const selected=links[index];
    get('#bench-name').textContent=note
      ?selected.querySelector('span').textContent+' · '+selected.querySelector('b').textContent
      :tr('Wing · ', '翼姿 · ')+selected.textContent.trim();
    if(note)status.textContent=note.textContent;
    get('.original').href=full.href;
    get('.viewer-count').textContent=(index+1)+' / '+links.length;
  }
  function choose(set,index) {
    if(zoomed)zoom(false);
    set.show(index);
    if(active)describe();
  }
  function expand(set) {
    active=set;
    dialog.classList.toggle('wing',set===wing);
    restorePhoto=move(set.full,stage);
    set.full.removeAttribute('aria-haspopup');
    if(set===wing)restoreTools=move(tools,status);
    describe();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  dialog.addEventListener('close',()=>{
    if(!active||dialog.open)return;
    if(zoomed)zoom(false);
    restorePhoto();
    restoreTools?.();
    status.textContent='';
    active.full.setAttribute('aria-haspopup','dialog');
    active.full.focus({preventScroll:true});
    active=restorePhoto=restoreTools=null;
  });
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  });
  get('.viewer-prev').addEventListener('click',()=>choose(active,active.index-1));
  get('.viewer-next').addEventListener('click',()=>choose(active,active.index+1));
  zoomButton.addEventListener('click',()=>zoom(!zoomed));
  dialog.addEventListener('keydown',e=>{
    if(modified(e)||!active)return;
    const arrow=nextIndex(e.key,active.index,active.links.length);
    if(['+','=','-','0'].includes(e.key)){
      const enlarge=e.key==='+'||e.key==='=';
      if(enlarge!==zoomed)zoom(enlarge);
    }else if(zoomed&&e.key.startsWith('Arrow')){
      const x=(e.key==='ArrowRight')-(e.key==='ArrowLeft');
      const y=(e.key==='ArrowDown')-(e.key==='ArrowUp');
      stage.scrollBy(x*65,y*65);
    }else if(arrow>=0)choose(active,arrow);
    else return;
    e.preventDefault();
  });
  for(const set of [wing,scales]){
    const {full}=set;
    full.setAttribute('aria-haspopup','dialog');
    set.image.draggable=false;
    let start=null,pan=null,moved=false;
    full.addEventListener('pointerdown',e=>{
      moved=false;
      if(!zoomed || e.pointerType==='touch' || e.button!==0 || modified(e))return;
      full.setPointerCapture(e.pointerId);
      pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};
    });
    full.addEventListener('pointermove',e=>{
      if(!pan || pan.id!==e.pointerId || !zoomed)return;
      const dx=pan.x-e.clientX,dy=pan.y-e.clientY;
      if(Math.abs(dx)+Math.abs(dy)>4)moved=true;
      if(moved) {
        stage.scrollLeft=pan.left+dx;
        stage.scrollTop=pan.top+dy;
      }
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      full.addEventListener(type,()=>{pan=null;});
    }
    full.addEventListener('click',e=>{
      if(modified(e)||e.button>0)return;
      e.preventDefault();
      if(moved && e.detail){moved=false;return;}
      if(active)zoom(!zoomed,e.detail?e:null);
      else expand(set);
    });
    full.addEventListener('touchstart',e=>{
      moved=false;
      start=!zoomed&&e.touches.length===1&&(window.visualViewport?.scale??1)<=1?e.touches[0]:null;
    },{passive:true});
    full.addEventListener('touchcancel',()=>{start=null;});
    full.addEventListener('touchend',e=>{
      const first=start;start=null;
      if(!first||e.touches.length||!e.changedTouches.length||zoomed||(window.visualViewport?.scale??1)>1)return;
      const dx=e.changedTouches[0].clientX-first.clientX,dy=e.changedTouches[0].clientY-first.clientY;
      if(Math.abs(dx)<45||Math.abs(dx)<1.7*Math.abs(dy))return;
      if(e.cancelable)e.preventDefault();
      moved=true;
      choose(set,set.index+(dx<0?1:-1));
    },{passive:false});
  }
  document.querySelectorAll('.inspect-hint').forEach(hint=>{hint.hidden=false;});
})();
