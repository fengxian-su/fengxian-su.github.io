// Ordinary project films. Home reels, synced simulations and the exploded
// assembly use their own clocks. Native play and pause remain authoritative.
(() => {
  const videos = Array.from(document.querySelectorAll(
    'video:not(.reel video, .theater video, #parts, #campus-video video, .sims #soft video)'
  ));
  if (!videos.length) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType);
  const canObserve = 'IntersectionObserver' in window;
  const states = new Map();
  let away = false;

  function cancel(state) {
    ++state.ticket;
    if (state.timer != null) window.clearTimeout(state.timer);
    state.timer = null;
  }
  function interrupt(video, state) {
    cancel(state);
    if (video.paused || video.ended) return;
    // pause() is synchronous, its event is queued. Count only our own pauses.
    ++state.interruptions;
    video.pause();
  }
  function blocked(video) {
    if (document.pictureInPictureElement === video) return false;
    return away || document.hidden || document.querySelector('dialog[open]') || video.closest('[hidden]');
  }
  function mayStart(video, state) {
    return state.wanted && state.visible && !blocked(video) && video.paused &&
      !video.ended && !video.error && !video.hasAttribute('data-start-paused');
  }
  function reconcile(video, state) {
    if (document.pictureInPictureElement === video) return;
    if (blocked(video) || !state.visible) {
      interrupt(video, state);
      return;
    }
    if (!mayStart(video, state) || state.timer != null) return;
    const ticket = ++state.ticket;
    function start() {
      state.timer = null;
      if (ticket !== state.ticket || !mayStart(video, state)) return;
      video.play().catch(() => {
        // Navigation and source changes can reject an earlier play promise.
        if (ticket !== state.ticket || !video.paused) return;
        state.wanted = false;
        if (!video.closest('.player')) video.controls = true;
      });
    }
    // A fast scroll through a long article should not request every movie.
    if (window.setTimeout) state.timer = window.setTimeout(start, 180);
    else start();
  }
  const refresh = () => states.forEach((state, video) => reconcile(video, state));
  const observer = canObserve ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const video = entry.target, state = states.get(video);
      // Some hysteresis keeps a playing film from stuttering at the edge.
      state.visible = entry.isIntersecting !== false && entry.intersectionRatio >= (state.visible ? .12 : .5);
      reconcile(video, state);
    }
  }, {threshold: [0,.12,.5]}) : null;

  for (const video of videos) {
    const state = {
      visible: !canObserve, wanted: !video.paused ||
        (canObserve && !motion.matches && !limited() && !video.hasAttribute('data-start-paused')),
      ticket: 0, timer: null, interruptions: 0
    };
    states.set(video, state);
    function hold() {
      cancel(state);
      state.wanted = false;
    }
    video.addEventListener('play', () => {
      if (video.paused) return;
      cancel(state);
      state.wanted = true;
      video.removeAttribute('data-start-paused');
      if (blocked(video)) interrupt(video, state);
    });
    video.addEventListener('pause', () => {
      if (state.interruptions > 0) { --state.interruptions; return; }
      if (video.paused && !video.closest('[hidden]')) hold();
    });
    video.addEventListener('ended', hold);
    video.addEventListener('leavepictureinpicture', () => reconcile(video, state));
    observer?.observe(video);
  }

  function stopAutomaticMotion() {
    states.forEach((state, video) => {
      state.wanted = false;
      interrupt(video, state);
    });
  }
  motion.addEventListener?.('change', e => { if (e.matches) stopAutomaticMotion(); });
  let wasLimited = limited(), saving = connection?.saveData;
  connection?.addEventListener?.('change', () => {
    if ((!wasLimited && limited()) || (!saving && connection.saveData)) stopAutomaticMotion();
    wasLimited = limited();
    saving = connection.saveData;
  });
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pagehide', () => { away = true; refresh(); });
  window.addEventListener('pageshow', () => { away = false; refresh(); });
  if (window.MutationObserver) {
    const front = new MutationObserver(refresh);
    document.querySelectorAll('dialog').forEach(dialog =>
      front.observe(dialog, {attributes:true, attributeFilter:['open']}));
  }
})();
