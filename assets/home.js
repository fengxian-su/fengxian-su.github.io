(() => {
  const ui = (en, cn) => document.documentElement?.lang === 'zh-Hans' ? cn : en;
  const one = (s, node = document) => node.querySelector(s);
  const all = (s, node = document) => Array.from(node.querySelectorAll(s));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType);
  const preferStill = () => motion.matches || limited();
  function onReduce(stop) {
    motion.addEventListener?.('change', e => { if (e.matches) stop(); });
    // A new RTT reading can fire change too. Keep an explicit Play on that link.
    let wasLimited = limited(), saving = connection?.saveData;
    connection?.addEventListener?.('change', () => {
      if ((!wasLimited && limited()) || (!saving && connection.saveData)) stop();
      wasLimited = limited();
      saving = connection.saveData;
    });
  }
  const dialog = one('.theater');
  const big = one('video', dialog);
  const nav = one('.scene-nav', dialog);
  const rank = one('.rank-note');
  const live = new Map();
  const stills = new Map();
  let active = null, returnToProject = false, leavingByHash = false;
  const transport = one('.transport',dialog);
  const timeline = one('input',transport);
  const pause = one('.playback',transport);
  const elapsed = one('.film-time',transport);
  const clock = one('.time-elapsed',elapsed);
  const duration = one('.time-total',elapsed);
  const frameNumber = one('.time-frame',elapsed);
  const advance = one('.advance',transport);
  const playAll = one('#research-tour');
  const reelList = all('.reel');
  // Side by side, only one experiment moves at a time. Switching projects
  // leaves each clip at its exact frame, including a paused presentation.
  const comparison = one('#research-compare');
  const edition = location.search ? new URLSearchParams(location.search) : null;
  const restoringComparison = location.hash==='#research' && edition?.get('compare')==='1';
  if (restoringComparison) comparison.checked=true;
  const desktop = matchMedia('(min-width: 1000px)');
  const hasColumns = window.CSS?.supports?.('grid-template-rows','subgrid') &&
    window.CSS.supports('selector(section:has(input:checked))');
  const comparing = () => hasColumns && desktop.matches && comparison?.checked;
  const stopPreview = new Map();
  let foreground = reelList.find(reel => location.hash === '#' + reel.closest('article').id) || reelList[0];
  function takeFocus(stage) {
    foreground = stage;
    if (comparing()) {
      for (const [reel, stop] of stopPreview) if (reel !== stage) stop();
    }
  }
  const updateLayout = () => { if (comparing()) takeFocus(foreground); };
  // Keep the reader's reference choices when returning from the compact view.
  const references = all('.study-output');
  let priorReferences = null;
  function changeComparison() {
    if (comparing() && !priorReferences) {
      priorReferences = references.map(group=>group.open);
      for (const group of references) group.open = false;
    } else if (!comparing() && priorReferences) {
      references.forEach((group,i)=>{group.open = priorReferences[i];});
      priorReferences = null;
    }
    updateLayout();
  }
  comparison?.addEventListener('change',changeComparison);
  desktop.addEventListener?.('change',changeComparison);
  changeComparison();
  let touring = false;
  const onLastProject = () => active?.closest('.reel') === reelList.at(-1);
  const wide = one('.wide',transport);
  // Keep seeks frame-accurate while rounding the displayed run time only at the end.
  function timecode(time) {
    const seconds = time >= totalTime() ? Math.round(totalTime()) : Math.floor(time);
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  const reelNames = [ui('Fracture','断裂'),ui('Ultrasound','超声'),ui('Walking robot','被动行走')];
  const reelNumber = () => reelList.indexOf(active?.closest('.reel'));
  // Keep cut points in the movie's clock. A cut belongs to the incoming
  // chapter, including when the previous project is reached from the tour.
  const fps = 24;
  let tourDuration = 0;
  const films = reelList.map(reel => {
    const chapters = all('.chapter', reel);
    const frameCount = Number(reel.dataset.frames || chapters.length * 192);
    const starts = chapters.map((button, i) => Number(button.dataset.start ?? i * 192) / fps);
    const length = frameCount / fps;
    const offset = tourDuration;
    tourDuration += length;
    const end = i => starts[i+1] ?? length;
    const chapterAt = time => {
      const next = starts.findIndex(start => start > time + 1e-7);
      return next < 0 ? starts.length-1 : Math.max(0,next-1);
    };
    return {chapters, frameCount, starts, length, offset, end, chapterAt};
  });
  const currentFilm = () => films[reelNumber()] || films[0];
  const totalTime = () => touring ? tourDuration : currentFilm().length;
  const hint = one('.seek-hint',transport);
  const hintImage=document.createElement('img'), hintText=document.createElement('span');
  hintImage.alt='';
  hint.replaceChildren(hintImage,hintText);
  let drag = null;
  const stepMode=one('.stop-between',dialog);
  const speed=one('.play-speed',dialog);
  const frames = one('.key-frames', dialog);
  const frameNote = one('#frame-note', dialog);
  const stepLabel = stepMode.closest('label');
  let rate=1, boundary=0, stalled=false, raf, cue=null;
  let showingFrames=false, unavailable=false, previewOnly=false, posterCheck=null;
  const frameTime = frame => (Number(frame)+.5)/fps;
  const position = () => showingFrames && cue ? frameTime(cue.dataset.frame) : big.currentTime;
  const sceneIndex = () => currentFilm().chapterAt(position());
  function talkRoute(){
    if (location.hash==='#research-tour') return {article:reelList[0].closest('article'),tour:true};
    const match=/^#present-(fracture|flames|walker)(?:-([a-z]+))?$/.exec(location.hash);
    if (!match) return null;
    const article=document.getElementById(match[1]);
    const moment=match[2] && all('.chapter',article).find(b=>b.dataset.clip===match[2]);
    if (match[2] && !moment) return null;
    return {article,moment};
  }
  function setRate(value) {
    rate = value;
    speed.textContent=rate+'×';
    speed.setAttribute('aria-label',ui('Playback speed, currently ','当前播放速度 ')+speed.textContent);
    big.playbackRate=rate;
  }
  speed.addEventListener('click',()=>setRate(rate === 1 ? .5 : rate === .5 ? .25 : 1));
  function trackStop(){
    cancelAnimationFrame(raf);
    if(big.paused||!stepMode.checked)return;
    if(!big.seeking && boundary<currentFilm().length && big.currentTime>=boundary-0.053){
      big.pause();
      stalled=true;
      // Stop on the last displayed frame, just before the next cut.
      big.currentTime=boundary-.5/fps;
      syncPresentation();
      return;
    }
    raf=requestAnimationFrame(trackStop);
  }
  big.addEventListener('play',trackStop);
  stepMode.addEventListener('change',()=>{
    // Checking this halfway through a film should stop at the next cut.
    if (!stalled) boundary=currentFilm().end(sceneIndex());
    trackStop();
  });
  function toggleBig(){
    if (showingFrames) attachMovie();
    if(big.ended){if (touring) nextProject(); else jump(0); return;}
    if(stalled){jump(currentFilm().chapterAt(boundary));return;}
    if(big.paused) big.play().catch(controlState);
    else big.pause();
  }
  function controlState() {
    pause.classList.toggle('running',!big.paused);
    const playLabel=touring && big.ended ? (onLastProject()?ui('Replay all research films','重播所有研究短片'):ui('Play next project','播放下一个项目')) : ui('Play presentation','播放演示');
    pause.setAttribute('aria-label',big.paused ? playLabel : ui('Pause presentation','暂停演示'));
    syncPresentation();
  }
  pause.addEventListener('click',toggleBig);
  let frameTouch=null, suppressFrameTap=false;
  big.addEventListener('click',event=>{
    const swipe = suppressFrameTap && event.detail;
    suppressFrameTap = false;
    if (!swipe) toggleBig();
  });
  big.addEventListener('pointerdown',()=>{suppressFrameTap=false;});
  big.addEventListener('touchstart',event=>{
    suppressFrameTap=false;
    frameTouch=showingFrames && event.touches.length===1 && (window.visualViewport?.scale ?? 1)<=1
      ? event.touches[0] : null;
  },{passive:true});
  big.addEventListener('touchcancel',()=>{frameTouch=null;});
  big.addEventListener('touchend',event=>{
    const start=frameTouch;
    frameTouch=null;
    if (!start || !showingFrames || event.touches?.length || (window.visualViewport?.scale ?? 1)>1) return;
    const end=event.changedTouches[0];
    if (!end || start.identifier !== end.identifier) return;
    const dx=end.clientX-start.clientX, dy=end.clientY-start.clientY;
    if (Math.abs(dx)<44 || Math.abs(dx)<1.6*Math.abs(dy)) return;
    if (event.cancelable) event.preventDefault();
    suppressFrameTap=true;
    moveChapter(dx<0?1:-1);
  },{passive:false});
  big.addEventListener('play',controlState);
  big.addEventListener('pause',controlState);
  // The three source MP4s keep local clocks. Only the tour scrubber uses
  // elapsed time across the whole talk. Never attach films passed in a drag.
  function destination(value) {
    const at=Math.max(0,Math.min(Number(value),totalTime()));
    const index = touring ? films.findLastIndex(film => at >= film.offset) : reelNumber();
    const film = films[index];
    const time = at >= totalTime() - 1e-7 ? film.length : touring ? at-film.offset : at;
    const chapter = film.chapters[film.chapterAt(time)];
    return {at,index,time,chapter};
  }
  function seekFilm(value, resume) {
    if (!active || !Number.isFinite(Number(value))) return;
    const {index,time,chapter}=destination(value);
    if (reelNumber()!==index) present(reelList[index].closest('article'),false);
    else if (showingFrames) attachMovie();
    if (time>=currentFilm().length) big.pause();
    stalled=false;
    if (big.readyState<2) big.poster=chapter.dataset.poster;
    if (!big.readyState) big.preload='auto';
    big.currentTime=time;
    boundary=currentFilm().end(currentFilm().chapterAt(time));
    controlState();
    if (time<currentFilm().length && resume && big.paused && !document.hidden) big.play().catch(controlState);
  }
  function clearDrag(){
    drag=null;
    hint.hidden=true;
  }
  function finishDrag(e){
    if (!drag || (e.pointerId!=null && e.pointerId!==drag.id)) return;
    const {value,resume}=drag;
    clearDrag();
    if (value==null || !active || !dialog.open) return;
    if (e.type==='pointercancel') {
      syncPresentation();
      if (resume && !document.hidden) big.play().catch(controlState);
    } else seekFilm(value,resume);
  }
  timeline.addEventListener('pointerdown',e=>{
    if (touring && !drag && e.button===0 && e.isPrimary!==false) drag={id:e.pointerId};
  });
  timeline.addEventListener('input',()=>{
    if (!active) return;
    if (!drag) { seekFilm(timeline.value,!big.paused); return; }
    const {at,index,chapter}=destination(timeline.value);
    if (drag.value==null) drag.resume=!big.paused;
    drag.value=at;
    big.pause();
    const stamp=timecode(at);
    const name=reelNames[index]+' · '+chapter.textContent.trim();
    const source=one('img',chapter).getAttribute('src');
    if (hintImage.getAttribute('src')!==source) hintImage.src=source;
    hintText.textContent=stamp+' · '+reelNames[index]+'\n'+chapter.textContent.trim();
    hint.hidden=false;
    timeline.setAttribute('aria-valuetext',stamp+ui(' of ',' / ')+timecode(totalTime())+' · '+name);
  });
  timeline.addEventListener('change',finishDrag);
  timeline.addEventListener('blur',finishDrag);
  window.addEventListener('pointerup',finishDrag);
  window.addEventListener('pointercancel',finishDrag);
  function nextProject() {
    if (!active) return;
    const id = (reelList.indexOf(active.closest('.reel'))+1)%reelList.length;
    const target = reelList[id];
    const article = target.closest('article');
    if (location.hash.startsWith('#present-')) history.replaceState(history.state,'','#present-'+article.id);
    else if (/^#(fracture|flames|walker)$/.test(location.hash)) history.replaceState(history.state,'','#'+article.id);
    returnToProject = true;
    present(article,!showingFrames,null,showingFrames);
  }
  function moveChapter(by) {
    const next=sceneIndex()+by;
    if (touring && active && (next<0 || next>=currentFilm().chapters.length)) {
      const adjacent=reelList[reelNumber()+by];
      if (!adjacent) return;
      const index=next<0 ? films[reelNumber()+by].chapters.length-1 : 0;
      const article=adjacent.closest('article');
      if (showingFrames) present(article,false,all('.chapter',adjacent)[index],true);
      else {
        const focusChapter=nav.contains(document.activeElement);
        present(article,false);
        jump(index);
        if (focusChapter && index) all('button',nav)[index].focus({preventScroll:true});
      }
      return;
    }
    jump(Math.min(currentFilm().chapters.length-1,Math.max(0,next)));
  }
  function labelAdvance() {
    advance.textContent = onLastProject() ? (touring && !showingFrames?ui('Replay all ↺','全部重播 ↺'):ui('First project ↺','回到第一项 ↺')) : ui('Next project →','下一个项目 →');
  }
  advance.addEventListener('click',nextProject);
  // Play the existing three films once. Starting an individual presentation
  // never opts into the tour and never requests another project's MP4.
  big.addEventListener('ended',()=>{
    if (!touring || !active || !dialog.open || showingFrames || !big.ended) return;
    if (!stepMode.checked && !document.hidden && !onLastProject()) nextProject();
    else controlState();
  });
  playAll.hidden = !dialog.showModal;
  playAll.addEventListener('click',()=>{
    if (!dialog.showModal || dialog.open) return;
    history.replaceState(history.state,'','#research-tour');
    touring=true;
    stepMode.checked=false;
    setRate(1);
    present(reelList[0].closest('article'));
  });
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    wide.hidden = false;
    wide.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
      else document.documentElement.requestFullscreen().catch(()=>{});
    });
    document.addEventListener('fullscreenchange',()=>wide.setAttribute('aria-label',document.fullscreenElement?ui('Exit fullscreen','退出全屏'):ui('Enter fullscreen','进入全屏')));
  }

  document.addEventListener('click', event => {
    if (!rank.contains(event.target)) rank.open = false;
  });
  rank.addEventListener('focusout', event => {
    if (event.relatedTarget && !rank.contains(event.relatedTarget)) rank.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && rank.open) {
      rank.open = false;
      one('summary', rank).focus({preventScroll:true});
    }
  });
  // Limit the two product prototypes to readers who reach the demos.
  const embeds = all('iframe[data-demo]');
  function activate(frame){
    if (!frame.getAttribute('src')) frame.src = frame.dataset.demo;
  }
  if('IntersectionObserver' in window){
    const demos=new IntersectionObserver(entries=>{
      for(const e of entries){
        if(!e.isIntersecting)continue;
        activate(e.target);
        demos.unobserve(e.target);
      }
    }, {rootMargin:limited() ? '0px' : '220px 0px'});
    embeds.forEach(frame=>demos.observe(frame));
  } else embeds.forEach(activate);

  // A single observer pauses inline films when a dialog is in front or a film leaves the viewport.
  let printing=null;
  function update() {
    const visible = !printing && !document.hidden && !document.querySelector('dialog[open]');
    for (const state of live.values()) state.change(visible && state.inView);
  }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) live.get(entry.target).inView = entry.isIntersecting && entry.intersectionRatio >= .34;
    update();
  }, {threshold:[0,.34,.7]}) : null;
  function onScreen(el, change) {
    live.set(el, { inView: !io, change });
    if (io) io.observe(el);
    else update();
  }
  // Do not advance to a different scene while the presenter is in another tab.
  function interruptTalk() {
    const pending=drag;
    clearDrag();
    big.pause();
    if (pending) syncPresentation();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) interruptTalk();
    update();
  });
  onReduce(interruptTalk);
  all('dialog').forEach(el => new MutationObserver(update).observe(el,{attributes:true,attributeFilter:['open']}));

  // preload="none" on the movie does not defer its cover. Bring that still
  // in just before its reel, independently of the autoplay threshold.
  const covers = io ? new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting && !(active === target && cue)) cover(target);
    }
  }, {rootMargin:limited() ? '0px' : '320px 0px'}) : null;
  function cover(video, frame) {
    if (frame || !video.poster) video.poster = frame || video.dataset.poster;
    covers?.unobserve(video);
  }
  // A printed copy should work even if a visitor has not scrolled through the
  // albums or expanded the award list. Use existing labels, photos and titles.
  window.addEventListener('beforeprint', () => {
    if (printing) return;
    const more=one('.honor-more');
    const headers=['research-title','pub-title','leadership-title'].map(id=>document.getElementById(id));
    const byline=[one('h1').textContent.trim(),one('.profile-email')?.textContent.trim()].filter(Boolean).join('  ·  ');
    const images=[...all('.chapter').map(button=>one('img',button)),
      ...all('figure').filter(f=>f.getAttribute('data-print-photo')!==null).map(f=>one('img',f)),
      ...all('img',one('.ride-grid'))];
    printing={more,wasOpen:more.open,headers,images:images.map(image=>[image,image.loading])};
    more.open=true;
    for (const header of headers)header.setAttribute('data-byline',byline);
    images.forEach(image=>{image.loading='eager';});
    interruptTalk();
    update();
  });
  window.addEventListener('afterprint', () => {
    if(!printing)return;
    const {more,wasOpen,headers,images}=printing;
    more.open=wasOpen;
    headers.forEach(header=>header.removeAttribute('data-byline'));
    images.forEach(([image,loading])=>{image.loading=loading;});
    printing=null;
    update();
  });

  // A single poster per clip gives the presenter time to point things out.
  // Detach the movie while paging through those stills, including on networks
  // where the MP4 is unavailable. Only an explicit play or seek reattaches it.
  function frameControls(on) {
    showingFrames=on;
    labelAdvance();
    frameTouch=null;
    suppressFrameTap=false;
    big.setAttribute('aria-describedby',on?'show-caption frame-note':'show-caption');
    frames.setAttribute('aria-pressed',String(on));
    frames.title=on?ui('Play from this frame (S)','从这一帧开始播放（S）'):ui('Show one key frame per clip (S)','每段显示一帧（S）');
    if (on && (document.activeElement===stepMode || document.activeElement===speed)) {
      frames.focus({preventScroll:true});
    }
    stepLabel.hidden=speed.hidden=on;
    frameNote.hidden=!on;
    if (!on) { frameNote.textContent=''; unavailable=false; clearPosterCheck(); }
    all('button',nav).forEach((button,i)=>{
      button.title=(on?ui('Show key frame for ','显示关键帧 · '):ui('Play ','播放'))+button.textContent+' ('+(i+1)+')';
    });
  }
  function clearPosterCheck() {
    posterCheck=null;
    previewOnly=false;
    dialog.classList.toggle('clip-preview',false);
  }
  function checkFramePoster(chapter) {
    clearPosterCheck();
    // A video element reports no poster errors. In stills mode a failed
    // poster would otherwise leave a blank where the evidence should be.
    const check=document.createElement('img');
    posterCheck=check;
    check.addEventListener('error',()=>{
      if(check!==posterCheck || !active || cue!==chapter)return;
      // A direct scene link can be paused before its first decoded frame.
      // Never replace live footage or a seek made since that link opened.
      if(!showingFrames){
        if(!big.paused || big.readyState>=2 || Math.abs(position()-frameTime(chapter.dataset.frame))>=.5/fps)return;
        showFrame(sceneIndex(),true);
      }
      previewOnly=true;
      dialog.classList.add('clip-preview');
      big.poster=one('img',chapter).getAttribute('src');
      frameNote.textContent=ui('Exact frame unavailable. Press Play to retry the film.','此帧未能加载。按播放键重试。');
      syncPresentation();
    });
    check.src=chapter.dataset.poster;
  }
  function showFrame(index, missingPoster=false) {
    if (!active) return;
    cancelAnimationFrame(raf);
    big.pause();
    if (big.getAttribute('src')) {
      big.removeAttribute('src');
      big.load();
    }
    cue=all('.chapter',active.closest('.reel'))[index];
    big.preload='none';
    big.poster=cue.dataset.poster;
    boundary=currentFilm().end(index);
    stalled=false;
    if (!showingFrames) frameControls(true);
    frameNote.textContent=(unavailable?ui('Video unavailable. ','视频未能加载。'):'')+cue.dataset.look;
    if (!missingPoster) checkFramePoster(cue);
    controlState();
  }
  function attachMovie() {
    const point=position();
    frameControls(false);
    big.src=active.src;
    big.currentTime=point;
    big.defaultPlaybackRate=big.playbackRate=rate;
  }
  function toggleFrames(){
    if (showingFrames) toggleBig();
    else showFrame(sceneIndex());
  }
  frames.addEventListener('click',toggleFrames);
  big.addEventListener('error',()=>{
    if (!active || showingFrames || !big.error || !big.getAttribute('src')) return;
    unavailable=true;
    showFrame(sceneIndex());
  });
  function jump(index) {
    if (!active) return;
    if (showingFrames) { showFrame(index); return; }
    stalled=false;
    boundary=currentFilm().end(index);
    if (big.readyState < 2) big.poster=all('.chapter',active.closest('.reel'))[index].dataset.poster;
    big.currentTime = currentFilm().starts[index] + .02;
    syncPresentation();
    big.play().catch(controlState);
  }
  function leaveFilm() {
    clearDrag();
    cancelAnimationFrame(raf);
    big.pause();
    if (active && (showingFrames || !big.error)) {
      const atCue = cue && position() === frameTime(cue.dataset.frame);
      if (atCue || big.readyState >= 1) stills.get(active)(position(),atCue ? (previewOnly?big.poster:cue.dataset.poster) : '');
    }
    if (showingFrames) frameControls(false);
    else clearPosterCheck();
    cue = null;
    active = null;
  }
  function present(article, autoplay=true, moment=null, useFrames=false) {
    const video=one('.reel video',article);
    const chapters=all('.chapter',article);
    const retainChapterFocus=dialog.open && nav.contains(document.activeElement);
    if (!dialog.showModal) { window.open(video.src, '_blank', 'noopener'); return; }
    if(active) leaveFilm();
    leavingByHash=false;
    active = video;
    takeFocus(video.closest('.reel'));
    timeline.max=String(totalTime());
    timeline.setAttribute('aria-label',touring?ui('Seek through all three research films','调整三个项目的连播进度'):ui('Seek through presentation','调整演示进度'));
    duration.textContent=' / '+timecode(totalTime());
    cue = moment;
    boundary=currentFilm().end(0);stalled=false;
    video.pause();
    const progress = touring ? (reelList.indexOf(video.closest('.reel'))+1)+' / '+reelList.length+' · ' : '';
    one('#show-title').textContent = progress + one('h3',article).textContent;
    dialog.style.setProperty('--film-shape',article.id === 'fracture'?'2/1':article.id === 'walker'?'1232/720':'4/3');
    big.preload='none';
    if (!useFrames) {
      if (!moment) cover(video);
      big.poster = moment ? moment.dataset.poster : video.dataset.poster;
      big.src = video.src;
    }
    // A chapter address opens on the exact captioned frame, without autoplay.
    // The poster works before metadata arrives. Setting currentTime now also
    // specifies the starting position when the reader eventually presses Play.
    if (moment && !useFrames) {
      big.currentTime=frameTime(moment.dataset.frame);
      boundary=currentFilm().end(chapters.indexOf(moment));
      checkFramePoster(moment);
    }
    big.defaultPlaybackRate=rate;
    big.playbackRate=rate;
    big.setAttribute('aria-label',video.getAttribute('aria-label'));
    nav.replaceChildren();
    chapters.forEach((chapter,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = chapter.textContent.trim();
      button.dataset.caption = chapter.dataset.caption;
      button.setAttribute('aria-keyshortcuts',String(i+1));
      button.title = ui('Play ','播放')+button.textContent+' ('+(i+1)+')';
      button.setAttribute('aria-pressed',String(i === 0));
      button.addEventListener('click',()=>jump(i));
      nav.append(button);
    });
    if (useFrames) showFrame(moment?chapters.indexOf(moment):0);
    else syncPresentation();
    labelAdvance();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    controlState();
    if (retainChapterFocus) all('button',nav)[sceneIndex()].focus({preventScroll:true});
    if(!document.hidden && autoplay && !moment && !useFrames) big.play().catch(controlState);
  }
  function syncPresentation() {
    if(!active || drag?.value!=null)return;
    const time=position();
    const elapsedTime=time+(touring?currentFilm().offset:0);
    timeline.value = elapsedTime;
    const stamp = timecode(elapsedTime);
    const frame = Math.min(currentFilm().frameCount,Math.floor(time*fps)+1);
    if (clock.textContent!==stamp) clock.textContent=stamp;
    duration.hidden=big.paused;
    const label=big.paused?(previewOnly?ui('Preview','预览'):ui('Frame ','帧 ')+frame):'';
    if (frameNumber.textContent!==label) frameNumber.textContent=label;
    elapsed.classList.toggle('held',big.paused);
    const current = sceneIndex();
    const buttons = all('button',nav);
    const project=touring?reelNames[reelNumber()]+' · ':'';
    const detail=previewOnly?' · Clip preview':big.paused?' · Frame '+frame+ui(' of ',' / ')+currentFilm().frameCount:'';
    timeline.setAttribute('aria-valuetext',stamp+ui(' of ',' / ')+timecode(totalTime())+' · '+project+(buttons[current]?.textContent||'')+detail);
    const subtitle = buttons[current]?.dataset.caption;
    const target = one('.mobile-caption',dialog);
    if(subtitle && target.textContent !== subtitle) target.textContent = subtitle;
    buttons.forEach((button,i)=> button.setAttribute('aria-pressed',String(i===current)));
  }
  big.addEventListener('timeupdate', syncPresentation);
  dialog.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || drag?.value!=null) return;
    if (!e.shiftKey && e.key.toLowerCase()==='s' && active) {
      e.preventDefault();
      if (!e.repeat) {
        toggleFrames();
        // After scrubbing, S switches to a still. Keep the next arrow press
        // on the frame controls instead of seeking away from the selected image.
        if (showingFrames && e.target===timeline) frames.focus({preventScroll:true});
      }
      return;
    }
    if (e.key.toLowerCase()==='k') {
      e.preventDefault();
      if (!e.repeat) toggleBig();
      return;
    }
    if(e.target === timeline) return;
    if (active && /^[1-9]$/.test(e.key) && Number(e.key)<=currentFilm().chapters.length) {
      e.preventDefault();
      if (!e.repeat) jump(Number(e.key)-1);
      return;
    }
    if ((e.key===',' || e.key==='.') && active && (big.readyState>=1 || cue)) {
      e.preventDefault();
      if (showingFrames) {
        attachMovie();
        big.preload='auto';
      }
      big.pause();
      stalled=false;
      const last=currentFilm().frameCount-1;
      const current=Math.min(last,Math.floor(big.currentTime*fps));
      const frame=Math.max(0,Math.min(last,current+(e.key===','?-1:1)));
      if (!big.readyState) big.preload='auto';
      big.currentTime=frameTime(frame);
      boundary=currentFilm().end(currentFilm().chapterAt(frameTime(frame)));
      syncPresentation();
      return;
    }
    if(e.key === ' ' && e.target === dialog) {
      e.preventDefault(); toggleBig();
    }
    if (step) {
      e.preventDefault();
      moveChapter(step);
    }
  });
  dialog.addEventListener('close',() => {
    if(dialog.open)return;
    if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
    const article = active?.closest('article');
    leaveFilm();
    big.removeAttribute('src');
    big.load();
    if (touring && !leavingByHash) {
      if (location.hash==='#research-tour') history.replaceState(history.state,'','#research');
      playAll.focus({preventScroll:true});
      playAll.scrollIntoView({block:'nearest',behavior:'instant'});
    } else if (article && !leavingByHash) {
      // Native dialog focus restoration points at the first project, even after Next.
      if (returnToProject) article.scrollIntoView({block:'start',behavior:'instant'});
      const reel = one('.reel',article);
      const trigger = reel.hidden ? one('.result-switch button',article)
        : reel.dataset.trials==='true' && window.initFlameTrials ? one('.trial-film',reel) : one('.present',article);
      trigger.focus({preventScroll:true});
      if (talkRoute()?.article === article) history.replaceState(history.state,'','#'+article.id);
    }
    touring=false;
    returnToProject=false;
    update();
  });
  dialog.addEventListener('click',e=>{
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  reelList.forEach((stage,filmIndex) => {
    const film = films[filmIndex];
    const screen = one('.film-frame',stage);
    const video = one('video',stage);
    const toggle = one('.playback',stage);
    const buttons = film.chapters;
    const caption = one('.scene-caption',stage);
    const topics = all('h4',stage.closest('article')).filter(h => h.dataset.clips);
    const expand = one('.present',stage);
    const presentLabel=expand.getAttribute('aria-label');
    const notice=document.createElement('span');
    notice.classList.add('reel-status');
    notice.setAttribute('role','status');
    notice.hidden=true;
    screen.append(notice);
    let fallback=-1, recovery=false, attempt=0, image=null;
    let held = preferStill() || !io, visible = false;
    let last = -1, starting;
    function sync() {
      const time = fallback>=0 ? frameTime(buttons[fallback].dataset.frame) : video.currentTime;
      const index = film.chapterAt(time);
      if (index !== last) {
        last = index;
        caption.textContent = buttons[index].dataset.caption;
        buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===index)));
        for (const heading of topics) {
          heading.classList.toggle('in-frame', heading.dataset.clips.split(' ').includes(buttons[index].dataset.clip));
        }
      }
      buttons.forEach((b,i) => {
        const progress=(time-film.starts[i])/(film.end(i)-film.starts[i]);
        b.style.setProperty('--at',Math.min(100,Math.max(0,progress*100))+'%');
      });
    }
    function state() {
      const blocked=fallback>=0;
      const title=blocked?(recovery?ui('Cancel retry','取消重试'):ui('Retry video from this clip','从当前片段重新加载视频')):(video.paused?ui('Play clips','播放片段'):ui('Pause clips','暂停播放'));
      toggle.setAttribute('aria-label',title);
      toggle.title=title;
      toggle.classList.toggle('running',blocked?recovery:!video.paused);
    }
    // A failing decoder can freeze on the wrong frame or replace the poster.
    // Keep the original src for Present, use an independent still until playback
    // really resumes, and leave all scene selectors available offline.
    function showStill(i) {
      hold();
      fallback=i;
      const chapter=buttons[i];
      if (!image){
        image=document.createElement('img');
        image.alt='';
        image.classList.add('reel-still');
        screen.append(image);
        image.addEventListener('error',()=>{
          if(fallback<0 || recovery || image.complete===false || image.naturalWidth>0)return;
          const thumb=one('img',buttons[fallback]).getAttribute('src');
          if(image.getAttribute('src')!==thumb) {
            image.src=thumb;
            notice.textContent=ui('Clip preview. Press Play to retry.','正在显示片段预览。按播放键重试。');
          }
          else {
            image.hidden=true;
            notice.textContent=ui('Media unavailable. Press Play to retry.','媒体未能加载。按播放键重试。');
          }
        });
      }
      image.hidden=false;
      screen.classList.add('showing-still');
      if(image.getAttribute('src')!==chapter.dataset.poster)image.src=chapter.dataset.poster;
      expand.setAttribute('aria-label',ui('Present stills from ','演示关键帧 · ')+chapter.textContent.trim());
      notice.hidden=false;
      notice.textContent=ui('Showing stills. Press Play to retry.','当前为静帧，按播放键重试。');
      sync();
      state();
    }
    function retry(){
      if (recovery) { showStill(fallback); return; }
      takeFocus(stage);
      const ticket=++attempt;
      const chapter=buttons[fallback];
      recovery=true;
      notice.textContent=ui('Retrying video…','正在重新载入视频…');
      state();
      video.load();
      video.currentTime=frameTime(chapter.dataset.frame);
      video.play().catch(()=>{
        if(ticket===attempt && recovery)showStill(fallback);
      });
    }
    video.addEventListener('error',()=>{
      if(!video.error || video.error.code===1 || (fallback>=0 && !recovery))return;
      const failedAt=video.currentTime>0?film.chapterAt(video.currentTime):Math.max(0,last);
      showStill(fallback>=0?fallback:failedAt);
    });
    video.addEventListener('playing',()=>{
      if(fallback<0 || !recovery || video.paused || video.error)return;
      ++attempt;
      fallback=-1;
      recovery=false;
      image.hidden=notice.hidden=true;
      notice.textContent='';
      screen.classList.toggle('showing-still',false);
      expand.setAttribute('aria-label',presentLabel);
      held=false;
      sync();
      state();
    });
    function start() {
      if (fallback>=0) return;
      takeFocus(stage);
      cover(video);
      if (video.ended || video.currentTime>=film.length-1/fps) {
        video.currentTime = 0;
        sync();
      }
      const ticket=++attempt;
      video.play().catch(error=>{
        if(ticket!==attempt || fallback>=0)return;
        if (error?.name==='NotSupportedError')showStill(Math.max(0,last));
        else state();
      });
    }
    function playPause() {
      stage.dataset.picked='';
      if (fallback>=0) {retry();return;}
      held = !video.paused;
      if (held) video.pause();
      else start();
    }
    buttons.forEach((b,i) => b.addEventListener('click', () => {
      stage.dataset.picked='';
      if (fallback>=0) {showStill(i);return;}
      // Keep the selected experiment visible even before metadata or at a
      // rejected play request. Never fetch extra frames for ordinary playback.
      if (video.readyState < 2) cover(video, b.dataset.poster);
      video.currentTime = film.starts[i] + .025;
      held = false;
      sync();
      start();
    }));
    toggle.addEventListener('click',playPause);
    video.addEventListener('click',playPause);
    video.addEventListener('timeupdate',sync);
    video.addEventListener('play',state);
    video.addEventListener('pause',state);
    video.addEventListener('ended',() => {held=true; state();});
    function hold() {
      ++attempt;
      recovery=false;
      clearTimeout(starting);
      held=true;
      video.pause();
    }
    // Off-screen players are allowed to resume normally when stacked again.
    stopPreview.set(stage,()=>{
      clearTimeout(starting);
      if (recovery) showStill(fallback);
      else if (!video.paused) { ++attempt; video.pause(); }
    });
    onReduce(()=>{if(recovery)showStill(fallback);else hold();});
    // Leave each visited project on the frame that was just discussed.
    stills.set(video, (time,poster)=>{
      stage.dataset.picked='';
      if (fallback>=0) {showStill(film.chapterAt(time));return;}
      hold();
      if (poster) cover(video, poster);
      else if (!video.readyState) video.preload='auto';
      video.currentTime=Math.min(film.length-.5/fps,time);
      sync();
      state();
    });
    expand.addEventListener('click',()=>{
      if (fallback<0)present(stage.closest('article'));
      else present(stage.closest('article'),false,buttons[fallback],true);
    });
    if (covers) covers.observe(video);
    else cover(video);
    stage.addEventListener('focusin',()=>cover(video));
    stage.classList.add('enhanced');
    video.controls = false;
    expand.hidden = false;
    one('.story-controls',stage).hidden = false;
    // A direct clip link opens on its calibrated poster with playback paused.
    const study=stage.closest('article').id;
    const requested=restoringComparison ? edition.get(study)
      : location.hash==='#'+study ? edition?.get('clip') : null;
    const show=requested && buttons.find(b=>b.dataset.clip===requested);
    if (stage.dataset.trials && window.initFlameTrials) {
      const stopFilm = stopPreview.get(stage);
      const pauseTrials = window.initFlameTrials(stage, {
        onScreen, onReduce, preferStill:()=>preferStill() || !io, chapterLink:Boolean(show),
        focus:()=>takeFocus(stage), foreground:()=>!comparing() || stage===foreground
      });
      stopPreview.set(stage,()=>{ stopFilm(); pauseTrials(); });
    }
    if (show) stills.get(video)(frameTime(show.dataset.frame),show.dataset.poster);
    else if (topics.length) sync();
    onScreen(screen, now => {
      if (now) cover(video);
      if (visible === now && (now || video.paused)) return;
      visible = now;
      clearTimeout(starting);
      if (!visible && recovery) showStill(fallback);
      else if (!visible) video.pause();
      else if (!held) starting=setTimeout(()=>{
        if (visible && !stage.hidden && !held && video.paused && (!comparing() || stage===foreground)) start();
      },300);
    });
  });

  // A plain URL can start an interview at the film of choice.
  function presentationHash(){
    const route=talkRoute();
    if (!route) {
      if(dialog.open) {
        leavingByHash=true;
        dialog.close();
      }
      return;
    }
    const {article,moment}=route;
    touring=route.tour===true;
    returnToProject=true;
    if (!dialog.open) article.scrollIntoView({block:'start',behavior:'instant'});
    present(article,!preferStill(),moment);
  }
  window.addEventListener('hashchange',presentationHash);
  presentationHash();

  all('.album').forEach(album => {
    const photos = all('figure',album);
    const links = photos.map(photo=>one('a',photo));
    const images = photos.map(photo=>one('img',photo));
    const toggle = one('.cycle-photos',album);
    const count = one('output',album);
    const browse = one('.browse-photos',album);
    const sheet = one('.album-sheet',album);
    const columns = Number(sheet.dataset.columns) || 4;
    const options = [];
    function setBrowsing(open) {
      sheet.hidden = !open;
      browse.setAttribute('aria-expanded', String(open));
      browse.title = open ? ui('Close photos','关闭照片') : ui('Browse all photos','浏览全部照片');
      browse.setAttribute('aria-label', browse.title);
      album.classList.toggle('browsing',open);
    }
    let index = 0, playing = !preferStill() && !!io, visible = false, timer;
    let hover = false, touch = null, suppressTap = false, waiting = null;
    function focusPhotoControl(control) {
      // On a short landscape screen the thumbnails and Browse can be more
      // than a viewport apart. Only scroll as far as the focused item needs.
      control.focus({preventScroll:true});
      control.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    // The grid takes the place of this photo only. Never download thumbnails
    // until the reader requests them, or rotate away from a chosen photograph.
    function closeSheet(focusButton = false) {
      if (sheet.hidden) return;
      setBrowsing(false);
      if (focusButton) focusPhotoControl(browse);
    }
    function openSheet() {
      stop();
      if (!options.length) {
        photos.forEach((figure,i)=>{
          const button = document.createElement('button');
          button.type = 'button';
          const thumb = document.createElement('img');
          thumb.alt = '';
          thumb.src = figure.dataset.thumb;
          const label = document.createElement('span');
          label.textContent = figure.dataset.label;
          button.append(thumb);
          button.append(label);
          button.setAttribute('aria-label',figure.dataset.label + '. ' + images[i].getAttribute('alt'));
          button.addEventListener('click',()=>{
            choose(i-index);
            focusPhotoControl(links[i]);
          });
          sheet.append(button);
          options.push(button);
        });
        // A full grid closes with the toolbar toggle or Escape.
        if (photos.length % columns) {
          const back = document.createElement('button');
          back.type = 'button';
          back.className = 'close-sheet';
          back.textContent = ui('Close','关闭');
          back.addEventListener('click',()=>closeSheet(true));
          sheet.append(back);
          options.push(back);
        }
      }
      photos.forEach((_,i)=>options[i].setAttribute('aria-current',String(i===index)));
      setBrowsing(true);
      focusPhotoControl(options[index]);
    }
    browse.addEventListener('click',()=>sheet.hidden ? openSheet() : closeSheet(true));
    album.addEventListener('focusout',e=>{
      if (e.relatedTarget && !album.contains(e.relatedTarget)) closeSheet();
    });
    function rememberPhoto() {
      const hash = '#' + photos[index].id;
      if (hash !== location.hash) history.replaceState(history.state,'',hash);
    }
    function visitPhoto() {
      const selected = photos.findIndex(photo=>'#'+photo.id === location.hash);
      if (selected < 0) return;
      playing = false;
      step(selected-index);
      requestAnimationFrame(()=>{
        if (selected !== index || location.hash !== '#'+photos[index].id ||
            one('dialog[open]') || playing || !sheet.hidden) return;
        links[index].focus({preventScroll:true});
        album.scrollIntoView({block:'center',behavior:'instant'});
      });
    }
    // Keep the current photo visible until the next file is ready. Only fetch
    // that one extra file, and only for an album actually on screen.
    function rotate(image) {
      if (!playing || !visible || hover || touch || images[(index+1)%images.length] !== image) return;
      if (image.complete === false) {
        waiting = image;
        return;
      }
      if (image.naturalWidth === 0) { stop(); return; }
      step(1);
    }
    function schedule() {
      clearTimeout(timer);
      waiting = null;
      toggle.classList.toggle('running',playing);
      toggle.setAttribute('aria-label',playing?ui('Pause photos','暂停轮播'):ui('Play photos','开始轮播'));
      count.setAttribute('aria-live',playing?'off':'polite');
      if (!playing || !visible || hover || touch) return;
      const next = images[(index+1)%images.length];
      next.loading = 'eager';
      timer = setTimeout(()=>rotate(next),6500);
    }
    function step(amount) {
      closeSheet();
      index = (index + amount + photos.length) % photos.length;
      photos.forEach((figure,i)=>figure.hidden = i !== index);
      count.textContent = (index+1)+' / '+photos.length;
      schedule();
    }
    function choose(amount) {
      playing = false;
      const moveFocus = document.activeElement === links[index];
      step(amount);
      rememberPhoto();
      if (moveFocus) links[index].focus({preventScroll:true});
    }
    all('[data-advance]',album).forEach(b=>b.addEventListener('click',() => choose(Number(b.dataset.advance))));
    album.addEventListener('keydown',e=>{
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented || e.isComposing) return;
      if (!sheet.hidden && e.key === 'Escape') {
        e.preventDefault();
        closeSheet(true);
        return;
      }
      const current = options.indexOf(e.target);
      if (!sheet.hidden && current>=0) {
        const next = {ArrowLeft:current-1,ArrowRight:current+1,ArrowUp:current-columns,
          ArrowDown:current+columns,Home:0,End:photos.length-1}[e.key];
        if (!Number.isInteger(next)) return;
        e.preventDefault();
        focusPhotoControl(options[(next+options.length)%options.length]);
        return;
      }
      const by = {ArrowLeft:-1,ArrowRight:1,Home:-index,End:photos.length-1-index}[e.key];
      if (!Number.isInteger(by)) return;
      e.preventDefault();
      choose(by);
    });
    for (const image of images) {
      image.addEventListener('load',()=>{if(waiting===image)rotate(image);});
      image.addEventListener('error',()=>{if(waiting===image)stop();});
    }
    links.forEach(link=>{
      link.addEventListener('focus',stop);
      link.addEventListener('pointerenter',e=>{
        if(e.pointerType==='mouse'){hover=true;schedule();}
      });
      link.addEventListener('pointerleave',e=>{
        if(e.pointerType==='mouse'){hover=false;schedule();}
      });
      link.addEventListener('touchstart',e=>{
        suppressTap=false;
        touch=e.touches.length===1 && (window.visualViewport?.scale ?? 1)<=1 ? e.touches[0] : null;
        schedule();
      },{passive:true});
      link.addEventListener('touchcancel',()=>{touch=null;schedule();});
      link.addEventListener('touchend',e=>{
        if(!touch)return;
        const start=touch, end=e.changedTouches[0];
        touch=null;
        if (!end || e.touches?.length || start.identifier!==end.identifier ||
            (window.visualViewport?.scale ?? 1)>1) { schedule(); return; }
        const dx=end.clientX-start.clientX;
        const dy=end.clientY-start.clientY;
        if(Math.abs(dx)>40 && Math.abs(dx)>1.6*Math.abs(dy)){
          suppressTap=true;
          choose(dx<0?1:-1);
        } else schedule();
      },{passive:true});
    });
    // Capture before the lightbox sees a synthesized click after a swipe.
    album.addEventListener('click',e=>{
      if(suppressTap && e.detail && links.some(link=>link.contains(e.target))) e.preventDefault();
      suppressTap=false;
    },true);
    album.addEventListener('pointerdown',()=>{suppressTap=false;});
    album.addEventListener('photochange',e=>{
      const next=e.detail?.index;
      if(!Number.isInteger(next) || next < 0 || next >= photos.length) return;
      playing=false;
      step(next-index);
      rememberPhoto();
    });
    toggle.addEventListener('click',()=>{
      closeSheet();
      hover=false;
      playing=!playing;
      // Autoplay never writes an address for a picture the reader did not pick.
      if (playing && photos.some(photo=>'#'+photo.id===location.hash)) {
        history.replaceState(history.state,'','#'+album.closest('article').id);
      }
      schedule();
    });
    one('.album-nav',album).hidden = false;
    function stop() { playing=false; schedule(); }
    onReduce(stop);
    window.addEventListener('hashchange',visitPhoto);
    visitPhoto();
    schedule();
    onScreen(album,now=>{if(visible!==now){visible=now;schedule();}});
  });
  const mode = one('.mode-switch');
  const campus = one('#campus-video video');
  const modes = all('button',mode);
  // Start the silent film once on entry. An explicit pause stays paused.
  if (!io) campus.poster=campus.dataset.poster;
  let resumeCampus = false, firstCampus = !!io && !preferStill();
  function stopCampus() { firstCampus=false; resumeCampus=false; campus.pause(); }
  onReduce(stopCampus);
  onScreen(campus,now=>{
    if (now && !campus.poster) campus.poster=campus.dataset.poster;
    if(!now && !campus.paused) {
      resumeCampus=true;
      campus.pause();
    } else if(now && (resumeCampus || firstCampus) && !campus.closest('figure').hidden) {
      firstCampus=false;
      resumeCampus=false;
      campus.play().catch(()=>{});
    }
  });
  modes.forEach(b=>b.addEventListener('click',()=> {
    for (const control of modes) {
      document.getElementById(control.getAttribute('aria-controls')).hidden = control !== b;
      control.setAttribute('aria-pressed',String(control === b));
    }
    if (b.getAttribute('aria-controls') === 'campus-video') {
      firstCampus=false;
      if (!campus.poster) campus.poster=campus.dataset.poster;
      campus.play().catch(()=>{});
    }
    else stopCampus();
  }));
  mode.hidden = false;
})();
