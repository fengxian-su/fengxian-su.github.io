(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const byId = id => document.getElementById(id);
  const trial = byId('trial');
  const choices = document.querySelector('.choices');
  const captions = document.querySelectorAll('#prototypes figcaption span');
  const builds = choices.querySelectorAll('button');
  function shortcuts(buttons,choose,vertical=false) {
    buttons.forEach((button,index)=>button.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.isComposing)return;
      const n=buttons.length;
      let next;
      if(event.key==='Home')next=0;
      else if(event.key==='End')next=n-1;
      else if(event.key==='ArrowLeft'||(vertical&&event.key==='ArrowUp'))next=(index+n-1)%n;
      else if(event.key==='ArrowRight'||(vertical&&event.key==='ArrowDown'))next=(index+1)%n;
      else return;
      event.preventDefault();
      buttons[next].focus({preventScroll:true});
      choose(next);
      buttons[next].scrollIntoView({block:'nearest',behavior:'instant'});
    }));
  }
  function chooseBuild(i,play) {
    const button=builds[i];
    builds.forEach((other,j) => other.setAttribute('aria-pressed',i===j));
    captions.forEach((caption,j) => { caption.hidden=i!==j; });
    if (trial.getAttribute('src')!==button.dataset.src) {
      trial.poster=button.dataset.poster;
      trial.src=button.dataset.src;
      trial.setAttribute('aria-label',button.dataset.description);
    } else if(play)trial.currentTime=0;
    if(play)trial.play().catch(() => { trial.controls=true; });
  }
  builds.forEach((button,i) => button.addEventListener('click',()=>chooseBuild(i,true)));
  // Returning by history can leave a different prototype selected.
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#ramp-view')chooseBuild(builds.length-1,false);
  });
  shortcuts(builds,index=>builds[index].click(),true);
  const reading=location.search ? new URLSearchParams(location.search) : null;
  const initial=reading?.get('prototype');
  if (/^[12]$/.test(initial) && (!location.hash || location.hash==='#prototypes')) chooseBuild(Number(initial)-1,false);
  choices.hidden=false;

  // Frames 251, 267, 282, 296, 312 (zero-based) from one front-view recording.
  // Matched by posture, independent of the two movies and the Tracker data.
  const transfer=byId('transfer'), poses=byId('poses');
  const views=Array.from(poses.querySelectorAll('button'));
  const descriptions=[
    tr('The blue bar tilts down to the left. The left feet carry the weight and the right pair swings clear.', '蓝色横杆向左下方倾斜。左侧双脚承重，右侧双脚腾空向前摆。'),
    tr('The bar is nearly level. In the model, the inner edges of the right feet touch down first.', '横杆接近水平。按模型预测，右侧双脚的内缘最先触地。'),
    tr('The bar now tilts down to the right. Look at the gap under the left feet as they swing forward.', '横杆向右下方倾斜。留意左侧双脚向前摆动时与坡面之间的空隙。'),
    tr('The bar comes level again. In the model, the left feet touch down before the right pair lifts.', '横杆再次恢复水平。按模型预测，左侧双脚先触地，右侧双脚随后离地。'),
    tr('The left feet carry the weight again. The walker has taken two steps since the first photo.', '左侧双脚再次承重。从第一张照片到现在，机器人走了两步。')
  ];
  let position=0;
  function inspect(i) {
    position=i;
    transfer.setAttribute('data-pose',String(i+1));
    views.forEach((view,j)=>view.setAttribute('aria-pressed',String(i===j)));
    byId('pose-note').textContent=(i+1)+' / '+views.length+' · '+descriptions[i];
  }
  views.forEach((view,i)=>view.addEventListener('click',()=>inspect(i)));
  shortcuts(views,inspect);
  let startTouch;
  transfer.addEventListener('touchstart',e=>{
    startTouch=e.touches.length===1 && (window.visualViewport?.scale??1)<=1 ? e.touches[0] : null;
  },{passive:true});
  transfer.addEventListener('touchcancel',()=>{startTouch=null;});
  transfer.addEventListener('touchend',e=>{
    const from=startTouch, to=e.changedTouches[0];
    startTouch=null;
    if(!from || !to || e.touches.length || from.identifier!==to.identifier ||
       (window.visualViewport?.scale??1)>1)return;
    const dx=to.clientX-from.clientX,dy=to.clientY-from.clientY;
    if(Math.abs(dx)<36 || Math.abs(dx)<1.6*Math.abs(dy))return;
    if(e.cancelable)e.preventDefault();
    inspect((position+(dx<0?1:-1)+views.length)%views.length);
  },{passive:false});
  poses.hidden=false;
  const pose=reading?.get('pose');
  inspect(location.hash==='#transfer' && /^[1-5]$/.test(pose) ? Number(pose)-1 : 0);

  // The 25 fps CAD export has its own clock, independent of both
  // the homepage edit and the amount of separation in the 3D viewer.
  const film=byId('parts'),slider=byId('explode'),drawings=byId('drawings');
  const controls=byId('parts-controls'),play=byId('play-parts');
  const cueBar=byId('cad-cues'),cues=Array.from(cueBar.querySelectorAll('button'));
  const note=byId('cad-note'),defaultNote=note.textContent;
  const originalPoster=film.poster;
  const frames=Number(slider.max),fps=25;
  let pending=null,highlight=null;
  function reflectFrame(frame) {
    slider.value=frame;
    slider.setAttribute('aria-valuetext',zh ? '第 '+frame+' / '+frames+' 帧' : 'Frame '+frame+' of '+frames);
  }
  function reflectPlayback() {
    const label=film.error?tr('Retry', '重试'):!film.paused&&!film.ended?tr('Pause', '暂停'):
      Number(slider.value)===frames?tr('Replay', '重播'):tr('Play', '播放');
    if (play.textContent!==label) play.textContent=label;
    const selected=film.paused || film.error ? cues.find(button=>button.dataset.sample===String(slider.value)) : null;
    if (film.error && selected && film.getAttribute('poster')!==selected.dataset.poster) {
      film.poster=selected.dataset.poster;
    }
    if (selected!==highlight) {
      highlight=selected;
      cues.forEach(button=>button.setAttribute('aria-pressed',button===selected));
      note.textContent=selected?.dataset.note || defaultNote;
    }
  }
  function stop() {
    if (!film.paused) film.pause();
    reflectPlayback();
  }
  function applySeek() {
    if (pending===null || !film.readyState || film.error) return;
    film.currentTime=pending===1?0:(pending-.5)/fps;
    pending=null;
  }
  function seek(frame) {
    stop();
    pending=frame;
    reflectFrame(frame);
    if (!film.readyState || film.error) {
      const cue=cues.find(button=>Number(button.dataset.sample)===frame);
      film.poster=cue?.dataset.poster || originalPoster;
    }
    // Do not fetch this movie just to open the patent drawings. If the
    // reader drags before metadata, load once and keep only the latest frame.
    if (!film.readyState && !film.error && film.preload!=='auto') {
      film.preload='auto';
      film.load();
    }
    applySeek();
    reflectPlayback();
  }
  function togglePlayback() {
    if (!film.paused && !film.ended && !film.error) {stop();return;}
    if (film.error) {
      pending=Number(slider.value);
      film.preload='auto';
      film.load();
    }
    if (Number(slider.value)===frames || film.ended) seek(1);
    film.play().catch(reflectPlayback);
  }
  function trackFilm() {
    if (pending!==null || !film.readyState || film.seeking || film.error) return;
    const frame=Math.min(frames,Math.floor(film.currentTime*fps)+1);
    if (Number(slider.value)!==frame) reflectFrame(frame);
    reflectPlayback();
  }
  film.addEventListener('loadedmetadata',applySeek);
  for(const event of ['timeupdate','seeked','ended'])film.addEventListener(event,trackFilm);
  for(const event of ['play','pause','error'])film.addEventListener(event,reflectPlayback);
  slider.addEventListener('input',()=>seek(Number(slider.value)));
  byId('assemble').addEventListener('click',()=>seek(1));
  play.addEventListener('click',togglePlayback);
  film.addEventListener('click',togglePlayback);
  function playbackKey(e) {
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.key.toLowerCase()!=='k')return;
    e.preventDefault();
    if(!e.repeat)togglePlayback();
  }
  controls.addEventListener('keydown',playbackKey);
  cueBar.addEventListener('keydown',playbackKey);
  const chooseCue=index=>seek(Number(cues[index].dataset.sample));
  cues.forEach((button,i)=>button.addEventListener('click',()=>chooseCue(i)));
  shortcuts(cues,chooseCue);
  drawings.addEventListener('toggle',()=>{if(!drawings.open)stop();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  // This manually controlled clip is deliberately outside site.js autoplay.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{
      if (!entries[entries.length-1].isIntersecting) stop();
    }).observe(film);
  }
  reflectFrame(1);
  reflectPlayback();
  film.controls=false;
  controls.hidden=false;
  cueBar.hidden=false;

  function revealDetail() {
    const id=location.hash.slice(1);
    if (id==='assembly-view') {
      // Homepage frame 198 at 24 fps and CAD frame 7 at 25 fps both
      // originate from raw frame 8 at 30 fps. This slider is one-based.
      drawings.open=true;
      chooseCue(0);
      cues[0].focus({preventScroll:true});
      drawings.scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    if(!['rolling','drawings','markers'].includes(id))return;
    const details=byId(id);
    details.open=true;
    details.scrollIntoView({block:'start',behavior:'instant'});
  }
  window.addEventListener('hashchange',revealDetail);
  byId('inspect-cad').addEventListener('click',event=>{
    if (location.hash!=='#assembly-view' || event.defaultPrevented ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    revealDetail();
  });
  revealDetail();

  // Both plots are from the ESRT report, sections 4.2–4.3. Read its model
  // curve approximately. The competition deck has a different red curve.
  // Day 2 slide 38 (also slide 43 of the project talk) supplies the 105 mm
  // sole trials, their five-run means and the no-walking entry at 100 mm.
  const box=byId('figure-lightbox');
  if (box && box.showModal) {
    const links=[...document.querySelectorAll('.plots a, .assembly-docs a')];
    const plots=links.filter(a=>a.closest('.plots'));
    const toggle=byId('next-plot');
    const options=byId('figure-choices');
    const paper=box.querySelector('.figure-paper');
    const markers=[byId('focus-a'),byId('focus-b')];
    const large=box.querySelector('img');
    // Never line up a new guide with a previous chart still visible from cache.
    function confirmFigure(){
      const ready=large.complete && large.naturalWidth===Number(large.getAttribute('width')) &&
        large.naturalHeight===Number(large.getAttribute('height'));
      paper.setAttribute('aria-busy',String(!large.complete));
      paper.setAttribute('data-aligned',String(!!ready));
    }
    large.addEventListener('load',confirmFigure);
    large.addEventListener('error',confirmFigure);
    const reading={
      ramp:[
        [tr('First steps', '起步坡度'),tr('7.3° measured, 8° predicted', '实测 7.3°，预测 8°'),
          tr('The first black dot marks the shallowest slope that sustained walking. The red curve starts at the minimum slope in my model.', '第一个黑点对应样机能够持续行走的最小坡度。红线的起点是模型预测的最小坡度。'),
          [170,373,24,24],[192,435,24,24]],
        [tr('Steeper ramp', '陡坡'),tr('About 13 cm/s measured, 9 predicted', '实测约 13 cm/s，预测约 9 cm/s'),
          tr('At roughly 20°, the black dot sits above the red curve. The model assumes the feet roll without slipping. Sliding could explain some of the extra speed.', '坡度接近 20° 时，黑点高于红线。模型假设足底只滚动、不打滑。实际发生的滑动可能解释一部分速度差。'),
          [592,113,24,24],[592,287,24,24]],
      ],
      height:[
        ['80 mm',tr('14.3 cm/s on average', '平均 14.3 cm/s'),
          tr('The five runs ranged from 13.5 to 15.2 cm/s. The model predicts about 10 cm/s, below all five measurements.', '五次试走的速度为 13.5–15.2 cm/s。模型预测约为 10 cm/s，低于五次实测值。'),
          [503.5,62,25,25],[503.5,224,25,25]],
        ['90 mm',tr('13.5 cm/s on average', '平均 13.5 cm/s'),
          tr('The model still predicts about 10 cm/s. The measured mean fell, but the five runs ranged from 12.0 to 14.7 cm/s, overlapping the 80 mm results.', '模型预测仍约为 10 cm/s。五次实测的平均速度降低了，但 12.0–14.7 cm/s 的范围与 80 mm 组有重叠。'),
          [585,90,25,25],[585,221,25,25]],
        ['100 mm',tr('No steady speed to plot', '无法行走'),
          tr('The test table records no walking at 100 mm. The ring marks the height on the axis. Only the model curve continues here.', '记录表中，髋高 100 mm 时样机无法行走。圆圈只标示横轴上的位置，此处仅有模型预测值。'),
          [666,661,37,19]],
      ],
      drawing:[
        [tr('Rods', '连杆'),tr('6 and 7 · Side links', '6、7 · 同侧连杆'),
          tr('Each rod joins a front leg to a rear leg. Both legs on the same side swing together.', '每根连杆将同侧的前腿与后腿相连，让它们一起摆动。'),
          [253,131,168,23,-28],[366,211,169,24,-28]],
        [tr('Axles', '转轴'),tr('214 · Height adjustment', '214 · 调节高度'),
          tr('Moving the axles to another set of holes raises or lowers the frame. This is how we changed the height in the speed tests.', '将转轴装入不同的孔位即可升降机架。测速时，我们用这种方式改变髋高。'),
          [827,149,23,87,-14]],
        [tr('Sole', '足底'),tr('221 and 222 · Two levels', '221、222 · 双层弧面'),
          tr('The lower arc touches down first. As the walker tips sideways, the second arc meets the ramp.', '下层弧面先接触坡面。机身向一侧倾斜时，另一层弧面也随之触地。'),
          [887,330,101,45,-19]],
      ],
    };
    let current,linked=false,buttons=[];
    function inspectFeature(index) {
      const choice=reading[current][index];
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
      markers.forEach((ring,i)=>{
        const shape=choice[i+3];
        ring.setAttribute('visibility',shape?'visible':'hidden');
        if (shape) {
          ['cx','cy','rx','ry'].forEach((name,j)=>ring.setAttribute(name,shape[j]));
          ring.setAttribute('transform','rotate('+(shape[4]||0)+' '+shape[0]+' '+shape[1]+')');
        }
      });
      byId('figure-result').textContent=choice[1];
      byId('figure-explanation').textContent=choice[2];
    }
    function show(link) {
      stop();
      const img=link.querySelector('img'), index=plots.indexOf(link);
      current=['ramp','height'][index] || 'drawing';
      const w=Number(img.getAttribute('width')),h=Number(img.getAttribute('height'));
      byId('figure-focus').setAttribute('viewBox','0 0 '+w+' '+h);
      paper.style.setProperty('--ratio',w/h);
      large.setAttribute('width',w);
      large.setAttribute('height',h);
      large.src=link.href;
      large.alt=img.alt;
      confirmFigure();
      box.querySelector('a').href=link.href;
      byId('figure-name').textContent=[tr('Speed vs. ramp angle', '速度与坡度'),tr('Speed vs. frame height', '速度与髋高')][index] || tr('Walker and foot geometry', '步行机构和足底结构');
      byId('figure-key').textContent=index<0 ? tr('Patent drawings · Figures 1 and 4', '专利附图 · 图 1 和图 4')
        : index===0 ? tr('Black dots show measured speed in cm/s. Red shows the no-slip model. The horizontal axis gives ramp angle in degrees.', '横轴表示坡度（°）。黑点是实测速度（cm/s），红线是足底无滑动时模型给出的速度。')
        : tr('Black dots show speed in cm/s versus frame height in mm. Red shows the report’s no-slip model. The trial table uses a 105 mm foot radius.', '横轴表示髋高（mm），纵轴表示速度（cm/s）。黑点是实测值，红线是无滑动模型预测值。试验中足底半径为 105 mm。');
      buttons=reading[current].map((entry,i)=>{
        const b=document.createElement('button');
        b.type='button';
        b.textContent=entry[0];
        b.setAttribute('aria-controls','figure-reading');
        b.addEventListener('click',()=>inspectFeature(i));
        return b;
      });
      options.replaceChildren(...buttons);
      inspectFeature(0);
      toggle.hidden=index<0;
      toggle.textContent=index===0 ? tr('Frame height →', '髋高 →') : tr('← Ramp angle', '← 坡度');
      if (!box.open) box.showModal();
      box.scrollTop=0;
    }
    function otherPlot(){
      if(toggle.hidden)return;
      const target=plots[current==='ramp'?1:0];
      if(linked)history.replaceState(history.state,'','#'+target.id);
      show(target);
    }
    toggle.addEventListener('click',otherPlot);
    links.forEach(link=>{
      link.setAttribute('aria-haspopup','dialog');
      link.setAttribute('aria-controls','figure-lightbox');
      link.addEventListener('click',e=>{
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button>0) return;
        e.preventDefault();
        linked=false;
        show(link);
      });
    });
    function fromAddress(){
      const plot=plots.find(link=>location.hash==='#'+link.id);
      if(!plot) {
        if(box.open){linked=false;box.close()}
        return;
      }
      linked=true;
      if(!box.open)plot.focus({preventScroll:true});
      show(plot);
    }
    window.addEventListener('hashchange',fromAddress);
    box.addEventListener('close',()=>{
      if(box.open || !linked)return;
      linked=false;
      const target=plots.find(link=>location.hash==='#'+link.id);
      if(!target)return;
      history.replaceState(history.state,'','#experiment');
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center',behavior:'instant'});
    });
    fromAddress();
    box.addEventListener('click',e=>{
      if(e.target!==box)return;
      const bounds=box.getBoundingClientRect();
      if(e.clientX<bounds.left||e.clientY<bounds.top||e.clientX>bounds.right||e.clientY>bounds.bottom)box.close();
    });
    box.addEventListener('keydown',e=>{
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
      const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      const focus=buttons.indexOf(e.target);
      if(focus>=0 && (dir || e.key==='Home' || e.key==='End')){
        e.preventDefault();
        const i=dir?(focus+dir+buttons.length)%buttons.length:e.key==='Home'?0:buttons.length-1;
        inspectFeature(i);
        buttons[i].focus({preventScroll:true});
      }else if(dir && !toggle.hidden){
        e.preventDefault();
        if(!e.repeat)otherPlot();
      }
    });
  }
})();
