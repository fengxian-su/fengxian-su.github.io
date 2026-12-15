// Match the 24 fps homepage edit to each independent 30 fps source.
// Zero-based source frames were checked before and after the reel's fps filter.
(() => {
  'use strict';
  const shots = new Map([
    ['#ramp-view', [48, 'descent']], // reel 76
    ['#rear-view', [63, 'rear']],    // reel 445
    ['#side-view', [48, 'side']]     // reel 628
  ]);
  let cancel;
  function cue() {
    cancel?.();
    const shot = shots.get(location.hash);
    if (!shot) return;
    const [frame, clip] = shot;
    const video = document.getElementById(location.hash.slice(1)).querySelector('video');
    // Prevent site.js from starting either camera while comparing paused footage.
    for (const item of video.closest('.case-pair')?.querySelectorAll('video') || [video]) {
      item.setAttribute('data-start-paused','');
      if (!item.paused) item.pause();
    }
    const poster = video.getAttribute('poster');
    video.setAttribute('data-reel-poster','');
    video.poster = '../../videos/walker-hold-' + clip + '.webp';
    const choices = clip === 'descent' ? document.querySelector('.choices') : null;
    function clear() {
      video.removeEventListener('loadedmetadata', seek);
      video.removeEventListener('playing', clear);
      choices?.removeEventListener('click', clear, true);
      video.removeAttribute('data-reel-poster');
      video.poster = poster;
      cancel = null;
    }
    function seek() {
      if (!video.error) video.currentTime = (frame + .5) / 30;
    }
    cancel = clear;
    // A build change supersedes the pending seek, even before metadata arrives.
    choices?.addEventListener('click', clear, true);
    video.addEventListener('playing', clear, {once:true});
    if (video.readyState) seek();
    else if (!video.error) {
      video.addEventListener('loadedmetadata', seek, {once:true});
      video.preload = 'auto';
      video.load();
    }
  }
  window.addEventListener('hashchange', cue);
  cue();
})();
