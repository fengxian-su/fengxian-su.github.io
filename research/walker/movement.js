// The complete run and the individual oscillations use the same 233 original
// coordinates. No footage from a different trial is synchronized to this plot.
(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const el=id=>document.getElementById(id);
  const plot=el('profile'), control=el('sample'), player=el('replay');
  const runButton=el('run-view'), cycleButton=el('cycle-view');
  const note=el('trace-note'), runNote=note.textContent;
  const description=plot.getAttribute('aria-label');
  const blue='#185988', ochre='#995309', gray='#546573', rule='#d6e0e7';
  const ns='http://www.w3.org/2000/svg';

  // A cycle is defined by consecutive sampled minima in the second Tracker
  // coordinate. Neither footfall times nor hip heights are inferred from it.
  const troughs=[];
  walkerTrace.forEach(([, ,y],i,rows)=>{
    if(i>0 && i+1<rows.length && y<rows[i-1][2] && y<rows[i+1][2]) troughs.push(i);
  });
  const count=troughs.length-1;
  let cycle=-1, first, samples, last, duration, average;
  let playing=false, start=0, request=0;
  let width,left,right,topY,pathBottom,px,py,pv,tx,cursor,posDot,velDot;

  function make(tag,props,content) {
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(props)) node.setAttribute(key,value);
    if(content!==undefined)node.textContent=content;
    plot.append(node);
    return node;
  }
  const label=(x,y,text,anchor='start',fill=gray)=>
    make('text',{x,y,fill,'text-anchor':anchor,'font-size':12,'font-family':'var(--sans)'},text);
  const line=(x1,y1,x2,y2,stroke=rule,extra={})=>
    make('line',{x1,y1,x2,y2,stroke,...extra});
  const dot=(r,fill,stroke)=>make('circle',{r,fill,stroke,'stroke-width':1.6});
  function polyline(coords,color) {
    const points=coords.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
    make('polyline',{points,fill:'none',stroke:color,'stroke-width':1.8,'stroke-linejoin':'round'});
  }
  function positionPlot(compact) {
    if(cycle<0) {
      const h=compact?92:102;
      pathBottom=topY+h;
      px=i=>tx(samples[i].t);
      py=i=>pathBottom-samples[i].x*h/65;
      label(left,21,tr('Travel (cm)', '前进距离 (cm)'),'start',blue);
      for(const tick of [0,20,40,60]) {
        const y=pathBottom-tick*h/65;
        line(left,y,right,y);
        label(left-7,y+4,tick,'end');
      }
    } else {
      // Both Tracker coordinates use the same scale. The axes stay fixed
      // between cycles so that the physical differences stay visible.
      const scale=Math.min(66,(right-left-18)/3.8);
      const base=(left+right-3.8*scale)/2;
      pathBottom=topY+2.9*scale;
      px=i=>base+samples[i].x*scale;
      py=i=>pathBottom-samples[i].y*scale;
      label(left,18,tr('Marker path (cm)', '标记点轨迹 (cm)'),'start',blue);
      label(right,18,tr('⅛ speed', '⅛ 倍速'),'end');
      for(const tick of [0,1,2]) {
        const y=pathBottom-tick*scale;
        line(base,y,base+3.8*scale,y);
        label(base-6,y+4,tick,'end');
      }
      for(const tick of [0,1,2,3]) {
        const x=base+tick*scale;
        line(x,topY,x,pathBottom);
        label(x,pathBottom+16,tick,'middle');
      }
      label(base+3.8*scale,pathBottom+16,'x →','end');
      label(base-6,topY+6,'y','end');
    }
    polyline(samples.map((_,i)=>[px(i),py(i)]),blue);
    if(cycle>=0) samples.forEach((s,i)=>{
      if(i && s.x<samples[i-1].x) line(px(i-1),py(i-1),px(i),py(i),ochre,{'stroke-width':3});
      const node=dot(3,'white',blue);
      node.setAttribute('cx',px(i));node.setAttribute('cy',py(i));
    });
  }
  function draw() {
    width=plot.clientWidth;
    if(!width)return;
    const compact=width<490;
    const h=compact?92:102;
    topY=37;
    left=compact?27:36;
    right=width-13;
    tx=t=>left+(right-left)*t/duration;
    plot.replaceChildren();
    positionPlot(compact);
    const next=pathBottom+(cycle<0?42:60),bottom=next+h;
    pv=v=>bottom-(v+8)*h/28;
    plot.setAttribute('viewBox','0 0 '+width+' '+(bottom+36));
    plot.setAttribute('height',bottom+36);
    label(left,next-15,tr('Forward velocity (cm/s)', '前进速度 (cm/s)'),'start',ochre);
    for(const tick of [-5,0,10,20]) {
      line(left,pv(tick),right,pv(tick),tick===0?'#91a4af':rule);
      label(left-7,pv(tick)+4,tick,'end');
    }
    const ticks=cycle<0?(compact?[0,2,4,6]:[0,1,2,3,4,5,6,7]):[0,.1,.2,.3];
    for(const t of ticks) label(tx(t),bottom+18,t,'middle');
    label(right,bottom+18,'s','end');
    line(left,pv(average),right,pv(average),ochre,{'stroke-dasharray':'5 4'});
    polyline(samples.filter(s=>s.v!==null).map(s=>[tx(s.t),pv(s.v)]),ochre);
    cursor=line(0,cycle<0?topY:next,0,bottom,gray,{'stroke-dasharray':'2 2'});
    posDot=dot(5,blue,'white'); velDot=dot(4.5,ochre,'white');
    update();
  }
  function update() {
    const i=Number(control.value),s=samples[i];
    if(width) {
      const x=tx(s.t);
      cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
      posDot.setAttribute('cx',px(i));posDot.setAttribute('cy',py(i));
      velDot.setAttribute('visibility',s.v===null?'hidden':'visible');
      if(s.v!==null){velDot.setAttribute('cx',x);velDot.setAttribute('cy',pv(s.v));}
    }
    const time=s.t.toFixed(2)+' s', distance=s.x.toFixed(cycle<0?1:2)+' cm';
    const velocity=s.v===null?'—':s.v.toFixed(cycle<0?1:2).replace(/^-0\.0+$/,v=>v.slice(1))+' cm/s';
    el('time').textContent=time; el('distance').textContent=distance; el('velocity').textContent=velocity;
    el('frame').textContent=(i+1)+' / '+samples.length;
    const within=cycle<0?'':'Cycle '+(cycle+1)+', frame '+(i+1)+' of '+samples.length+'. ';
    const speed=s.v===null?'velocity unavailable':'velocity '+velocity;
    const positionZh=cycle<0?'':'第 '+(cycle+1)+' 周期，第 '+(i+1)+' / '+samples.length+' 帧。';
    control.setAttribute('aria-valuetext',zh ? positionZh+'第 '+(first+i+1)+' / '+walkerTrace.length+' 个采样点，经过 '+time+'，前进 '+distance+'，'+(s.v===null?'未测得速度':'速度 '+velocity) : within+'Sample '+(first+i+1)+' of '+walkerTrace.length+', elapsed '+time+', travel '+distance+', '+speed);
  }
  function pause() {
    playing=false;cancelAnimationFrame(request);
    player.textContent=cycle<0?tr('Play trace', '播放轨迹'):tr('Play cycle', '播放本周期');
  }
  function choose(which,offset=0) {
    const original=(first||0)+Number(control.value);
    cycle=which;
    pause();
    first=cycle<0?0:troughs[cycle];
    const end=cycle<0?walkerTrace.length-1:troughs[cycle+1];
    const [t0,x0,y0]=walkerTrace[first];
    samples=walkerTrace.slice(first,end+1).map(([t,x,y,v])=>({
      t:t-t0,x:100*(x-x0),y:100*(y-y0),v:v===null?null:100*v
    }));
    last=samples.length-1;
    duration=samples[last].t;
    average=samples[last].x/duration;
    runButton.setAttribute('aria-pressed',String(cycle<0));
    cycleButton.setAttribute('aria-pressed',String(cycle>=0));
    el('cycle-nav').hidden=cycle<0;
    control.max=last;
    control.value=cycle<0?original:Math.min(last,offset);
    if(cycle>=0) {
      el('cycle-count').textContent=(cycle+1)+' / '+count;
      const net=zh ? duration.toFixed(2)+' 秒内前进 '+samples[last].x.toFixed(2)+' cm' : samples[last].x.toFixed(2)+' cm in '+duration.toFixed(2)+' s';
      const min=Math.min(...samples.map(s=>s.v));
      const detail=min<-.1&&zh?'最低前进速度为 '+min.toFixed(2)+' cm/s。':min<-.1?' The lowest forward velocity was '+min.toFixed(2)+' cm/s.':'';
      note.textContent=zh?'从标记点的一个最低点到下一个最低点，标记点在 '+net+'。'+detail+'点选图中的圆点查看对应帧。虚线表示本周期的平均速度。':
        'From one low point in the recorded y coordinate to the next, the marker advanced '+net+'.'+detail+
        ' Tap a dot to inspect that frame. The dashed line shows the cycle average.';
      plot.setAttribute('aria-label',zh?'标记点实测轨迹与前进速度，第 '+(cycle+1)+' / '+count+' 周期，'+net+'。'+detail:
        'Recorded marker path and forward velocity. Cycle '+(cycle+1)+' of '+count+', '+net+'.'+detail);
    } else {
      note.textContent=runNote;
      plot.setAttribute('aria-label',description);
    }
    draw();
  }

  function advance(now) {
    if(!playing)return;
    const elapsed=(now-start)/(cycle<0?1000:8000);
    // Use the nearest original sample, including the shorter tenth interval.
    const value=samples.reduce((a,s,i)=>Math.abs(s.t-elapsed)<Math.abs(samples[a].t-elapsed)?i:a,0);
    if(value!==Number(control.value)){control.value=value;update();}
    if(elapsed>=duration)pause();
    else request=requestAnimationFrame(advance);
  }
  player.addEventListener('click',()=>{
    if(playing){pause();return;}
    if(Number(control.value)===last){control.value=0;update();}
    start=performance.now()-samples[Number(control.value)].t*(cycle<0?1000:8000);
    playing=true;player.textContent=tr('Pause', '暂停');
    request=requestAnimationFrame(advance);
  });
  function select(e) {
    if(!width)return;
    pause();
    const rect=plot.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top;
    const path=cycle>=0 && y<=pathBottom+24;
    const distance=i=>path?Math.hypot(x-px(i),y-py(i)):Math.abs(x-tx(samples[i].t));
    control.value=samples.reduce((a,_,i)=>distance(i)<distance(a)?i:a,0);
    update();
  }
  // A vertical swipe through the plot should leave the selected frame and
  // playback alone. Wait for a tap or a horizontal gesture before scrubbing.
  let touch=null;
  plot.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    plot.setPointerCapture(e.pointerId);
    if(e.pointerType==='touch')touch={id:e.pointerId,x:e.clientX,y:e.clientY,active:false};
    else select(e);
  });
  plot.addEventListener('pointermove',e=>{
    if(!plot.hasPointerCapture(e.pointerId))return;
    if(e.pointerType==='touch'){
      if(touch?.id!==e.pointerId)return;
      if(!touch.active){
        const dx=Math.abs(e.clientX-touch.x),dy=Math.abs(e.clientY-touch.y);
        if(dy>6 && dy>dx){touch=null;return;}
        if(dx<=6)return;
        touch.active=true;
      }
    }
    select(e);
  });
  plot.addEventListener('pointerup',e=>{
    if(touch?.id!==e.pointerId)return;
    if(touch.active || Math.abs(e.clientY-touch.y)<=6)select(e);
    touch=null;
  });
  for(const type of ['pointercancel','lostpointercapture'])plot.addEventListener(type,e=>{
    if(touch?.id===e.pointerId)touch=null;
  });
  control.addEventListener('input',()=>{pause();update();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  runButton.addEventListener('click',()=>{if(cycle>=0)choose(-1);});
  cycleButton.addEventListener('click',()=>{if(cycle<0)choose(count-1);});
  el('cycle-back').addEventListener('click',()=>choose((cycle+count-1)%count));
  el('cycle-next').addEventListener('click',()=>choose((cycle+1)%count));
  el('motion-data').hidden=false;
  choose(-1);
  if('ResizeObserver' in window){
    new ResizeObserver(()=>{if(plot.clientWidth!==width)draw();}).observe(plot);
  } else window.addEventListener('resize',draw);
  function reveal() {
    if(location.hash==='#cycle') {
      choose(count-1);
      cycleButton.focus({preventScroll:true});
      el('motion-data').scrollIntoView({block:'start',behavior:'instant'});
    } else if(location.hash==='#tracker' && cycle>=0)choose(-1);
  }
  document.querySelector('a[href="#cycle"]').addEventListener('click',e=>{
    if(location.hash!=='#cycle' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)return;
    e.preventDefault();reveal();
  });
  window.addEventListener('hashchange',reveal);
  reveal();
  if (location.hash==='#motion-data' && location.search) {
    const q=new URLSearchParams(location.search), c=q.get('cycle'), sample=q.get('sample');
    if (/^\d{1,2}$/.test(c) && +c<=count && /^\d{1,3}$/.test(sample)) {
      const end=+c===0 ? walkerTrace.length-1 : troughs[+c]-troughs[+c-1];
      if (+sample<=end) {
        if (+c===0) control.value=sample;
        choose(+c-1,+sample);
      }
    }
  }
})();
