// Three independent 30 fps recordings. Preserve their native clocks, including
// the two shorter endings, rather than stretching each take to the same length.
window.initFlameTrials = function initFlameTrials(reel, options) {
  'use strict';
  const {onScreen, onReduce, preferStill, foreground, focus, chapterLink} = options;
  const section = reel.querySelector('.flame-trials');
  const group = section.querySelector('.trial-group');
  const viewer = document.querySelector('.trial-viewer');
  const slot = viewer.querySelector('.trial-stage');
  const back = reel.querySelector('.trial-back');
  const film = section.querySelector('.trial-film');
  const mode = active => {
    reel.dataset.trials = String(active);
    back.hidden = active;
  };
  mode(!chapterLink);
  back.addEventListener('click', () => {
    reel.querySelector('video').pause();
    mode(true);
    section.querySelector('.trial-play').focus({preventScroll:true});
  });
  film.hidden = false;
  film.addEventListener('click', () => {
    stop();
    reel.querySelector('.present').click();
  });

  // No modal support: leave each clip's native controls in place.
  const clips = node => Array.from(node.querySelectorAll('video'));
  let enlarged, stop = () => clips(group).forEach(video => video.pause());
  const plates = section.querySelector('.trial-plates');
  plates.querySelectorAll('[data-figure]').forEach((trigger, index) => {
    trigger.addEventListener('click', () => {
      stop();
      const request = new CustomEvent('cnfopen', {
        bubbles:true, cancelable:true, detail:{index, trigger}
      });
      if (plates.dispatchEvent(request)) window.open(trigger.dataset.src, '_blank', 'noopener');
    });
  });
  if (!viewer.showModal) return stop;
  let firstVisit = true;
  const fps = 30;

  function wire(node, inline) {
    const find = key => node.querySelector('.trial-' + key);
    const videos = clips(node);
    const last = videos.map(v => Number(v.dataset.frames));
    const frames = Math.max(...last);
    const lead = videos[last.indexOf(frames)];
    const play = find('play'), seek = find('seek'), time = find('time');
    const error = find('error');
    let running = false, attempt = 0;
    function state(playing) {
      running = playing;
      const label = playing ? 'Pause experiments' : lead.ended ? 'Replay experiments' : 'Play three experiments together';
      play.setAttribute('aria-label', label);
      play.title = label;
      play.setAttribute('aria-pressed', String(playing));
    }
    function pause() {
      ++attempt;
      videos.forEach(v => v.pause());
      state(false);
    }
    function progress(frame) {
      seek.value = String(frame);
      const elapsed = (frame / fps).toFixed(1);
      const duration = (frames / fps).toFixed(1);
      time.textContent = elapsed + ' / ' + duration + ' s';
      seek.setAttribute('aria-valuetext', elapsed + ' of ' + duration + ' seconds');
    }
    function jump(frame) {
      videos.forEach((v,i) => { v.currentTime = Math.min(frame, last[i]) / fps; });
      progress(frame);
    }
    function start() {
      if (inline) focus();
      if (lead.ended || Number(seek.value) >= frames) jump(0);
      const ticket = ++attempt;
      error.hidden = true;
      state(true);
      for (const [i,v] of videos.entries()) {
        if (Number(seek.value) >= last[i]) continue;
        if (v.error) v.load();
        v.play().catch(reason => {
          if (ticket !== attempt) return;
          pause();
          if (reason?.name !== 'NotAllowedError') error.hidden = false;
        });
      }
    }
    play.addEventListener('click', () => running ? pause() : start());
    seek.addEventListener('input', () => { pause(); jump(Number(seek.value)); });
    lead.addEventListener('timeupdate', () => {
      if (!running) return;
      progress(Math.min(frames, Math.round(lead.currentTime * fps)));
      // Correct noticeable buffering drift, never seek past a short take.
      videos.forEach((v,i) => {
        if (v !== lead && !v.ended && !v.seeking && v.readyState >= 2 &&
            Math.abs(lead.currentTime - v.currentTime) > .15)
          v.currentTime = Math.min(lead.currentTime, last[i]/fps);
      });
    });
    lead.addEventListener('ended', () => { pause(); progress(frames); });
    lead.addEventListener('pause', () => { if (running && lead.paused && !lead.ended) pause(); });
    videos.forEach((v,i) => {
      v.controls = false;
      v.muted = true;
      const button = node.querySelectorAll('.trial-open')[i];
      button.hidden = false;
      button.addEventListener('click', () => enlarge(i));
    });
    find('tools').hidden = false;
    const expand = find('expand');
    expand.hidden = !inline;
    if (inline) expand.addEventListener('click', () => enlarge(-1));
    state(false);
    progress(0);
    return {pause,start};
  }

  const inline = wire(group,true);
  stop = inline.pause;
  const title = viewer.querySelector('h2');
  const originalTitle = title.textContent;
  function enlarge(index) {
    stop();
    enlarged?.pause();
    const all = index < 0;
    viewer.dataset.mode = all ? 'all' : 'single';
    if (all) {
      const copy = group.cloneNode(true);
      slot.replaceChildren(copy);
      title.textContent = originalTitle;
      enlarged = wire(copy,false);
    } else {
      const original = clips(group)[index];
      const main = original.cloneNode(false);
      main.controls = true;
      main.muted = true;
      title.textContent = group.querySelectorAll('.trial-open')[index].querySelector('span').textContent;
      slot.replaceChildren(main);
      enlarged = {pause:() => main.pause(), start:() => main.play().catch(() => {})};
    }
    if (!viewer.open) viewer.showModal();
    else viewer.querySelector('button').focus({preventScroll:true});
    enlarged.start();
  }
  viewer.addEventListener('close', () => {
    if (viewer.open) return;
    enlarged?.pause();
    enlarged = null;
    slot.replaceChildren();
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const r = viewer.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) viewer.close();
  });
  onScreen(group, visible => {
    if (!visible) { stop(); return; }
    if (!firstVisit || reel.hidden || reel.dataset.trials !== 'true') return;
    firstVisit = false;
    if (foreground() && !preferStill()) inline.start();
  });
  reel.closest('article').addEventListener('studychange', () => {
    if (reel.hidden) stop();
  });
  const stopBoth = () => { stop(); enlarged?.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopBoth(); });
  window.addEventListener('pagehide', stopBoth);
  onReduce(stopBoth);
  return stop;
};
