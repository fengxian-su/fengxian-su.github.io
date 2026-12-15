(() => {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const canObserve = 'IntersectionObserver' in window;
  const viewer = document.querySelector('dialog.viewer');
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType);
  // preload="none" applies to the MP4, not its poster. Keep the first pair in
  // HTML, then fetch the remaining stills just ahead of the reader. Closed
  // pore panels occupy no space and need no previews until they open.
  const previews = document.querySelectorAll('video[data-poster]');
  const revealPoster = movie => {
    if (!movie.poster && movie.paused && !movie.currentTime) movie.poster = movie.dataset.poster;
  };
  if (canObserve) {
    const nearby = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        revealPoster(entry.target);
        nearby.unobserve(entry.target);
      }
    }, {rootMargin: limited() ? '0px' : '420px 0px'});
    for (const movie of previews) nearby.observe(movie);
  } else previews.forEach(revealPoster);
  // Also supply stills immediately for keyboard navigation and printing.
  document.addEventListener('focusin', e => {
    const movie = e.target.closest('video[data-poster]');
    if (movie) revealPoster(movie);
  });
  window.addEventListener('beforeprint', () => previews.forEach(revealPoster));
  const overlays = [];
  const refreshMovies = () => { for (const refresh of overlays) refresh(); };
  if (viewer && window.MutationObserver) {
    new window.MutationObserver(refreshMovies).observe(viewer,{attributes:true,attributeFilter:['open']});
  } else viewer?.addEventListener('toggle', refreshMovies);

  for (const hash of ['#lattice-paths', '#layer-paths', '#opening']) {
    const paths = document.querySelector(hash);
    if (!paths) continue;
    const reveal = () => {
      if (window.location.hash === hash) paths.open = true;
    };
    reveal();
    window.addEventListener('hashchange', reveal);
  }

  // An explicit pause survives scrolling away and returning. A change to
  // reduced motion cancels autoplay even if a tab is currently in the background.
  function viewport(node, start, stop, threshold) {
    let visible = !canObserve;
    let wanted = canObserve && !preference.matches && !limited();
    function refresh() {
      if (!visible || document.hidden || viewer?.open) stop();
      else if (wanted) start();
    }
    if (canObserve) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= threshold;
        refresh();
      }, {threshold:[0,threshold]}).observe(node);
    }
    document.addEventListener('visibilitychange', refresh);
    overlays.push(refresh);
    function applyPreference() {
      if (!preference.matches && !limited()) return;
      wanted = false;
      stop();
    }
    preference.addEventListener?.('change', applyPreference);
    let wasLimited = limited(), saving = connection?.saveData;
    connection?.addEventListener?.('change', () => {
      if ((!wasLimited && limited()) || (!saving && connection.saveData)) applyPreference();
      wasLimited = limited();
      saving = connection.saveData;
    });
    return value => { wanted = value; };
  }

  // The remaining films have independent simulation clocks and native controls.
  const holdNative = new Map();
  for (const movie of document.querySelectorAll('.vsec:not([data-fps]) video')) {
    let interrupted = false, attempt = 0;
    const want = viewport(movie, () => {
      if (!movie.paused) return;
      const current = ++attempt;
      movie.play().catch(() => {
        // An offscreen pause can abort a pending play() while the file is
        // opening. Its late rejection must not cancel a newer play request.
        if (current === attempt) want(false);
      });
    }, () => {
      ++attempt;
      if (movie.paused) return;
      interrupted = true;
      movie.pause();
    }, .4);
    holdNative.set(movie, () => {
      ++attempt;
      want(false);
      if (!movie.paused) movie.pause();
    });
    movie.addEventListener('play', () => {
      if (!movie.paused) { interrupted = false; want(true); }
    });
    movie.addEventListener('pause', () => {
      if (!interrupted && movie.paused) want(false);
      interrupted = false;
    });
  }

  // The homepage uses crops of these exact films. Frame numbers are zero-based.
  // The four-way layout montage has a different clock and stays independent.
  const originalCues = new Map([
    ['#pore-split', (444 + .5) / 30], // reel frame 168
    ['#layer-turn', (235 + .5) / 24]  // reel frame 717
  ]);
  let releaseCue;
  function showOriginal() {
    releaseCue?.();
    const hash = window.location.hash;
    if (!originalCues.has(hash)) return;
    const movie = document.querySelector(hash);
    const panel = movie.closest('details');
    if (panel) panel.open = true;
    for (const item of movie.closest('.vrow')?.querySelectorAll('video') || [movie]) {
      holdNative.get(item)();
    }
    movie.poster = movie.dataset.still;
    function seek() {
      movie.removeEventListener('loadedmetadata', seek);
      if (!movie.error) movie.currentTime = originalCues.get(hash);
    }
    releaseCue = () => {
      movie.removeEventListener('loadedmetadata', seek);
      movie.poster = movie.dataset.poster;
      releaseCue = null;
    };
    if (movie.readyState) seek();
    else if (!movie.error) {
      movie.addEventListener('loadedmetadata', seek);
      // On a slow connection the complete source frame doubles as the poster.
      // Native Play will fetch metadata and pick up at the same instant.
      if (!limited()) {
        movie.preload = 'metadata';
        if (movie.networkState !== movie.NETWORK_LOADING) movie.load();
      }
    }
    // On a hash change the browser may have tried to scroll to a closed panel.
    if (panel) requestAnimationFrame(() => {
      if (window.location.hash === hash && panel.open) movie.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  window.addEventListener('hashchange', showOriginal);
  showOriginal();

  function setupPair(section) {
    const panel = section.querySelector('.pair-sync');
    const cues = section.querySelector('.pair-cues');
    const row = section.querySelector('.vrow');
    const recovery = section.querySelector('.pair-recovery');
    const message = recovery.querySelector('span');
    const retry = recovery.querySelector('.retry-pair');
    const separate = recovery.querySelector('.separate-pair');
    const stills = Array.from(row.querySelectorAll('.pair-still'));
    const [first, second] = row.querySelectorAll('video');
    const movies = [first, second];
    const fps = Number(section.dataset.fps);
    const last = Number(section.dataset.frames) - 1;
    const views = Array.from(panel.querySelectorAll('[data-view]'));
    const moments = Array.from(cues.querySelectorAll('[data-frame]'));
    const readings = Array.from(section.querySelectorAll('[data-moment]'));
    const routes = new Map(moments.filter(b=>b.dataset.sheet).map(b=>['#'+b.getAttribute('id'),b]));
    let selected = null;
    function showReading(cue) {
      selected = cue;
      for (const note of readings) note.hidden = note.dataset.moment !== cue?.dataset.frame;
      // Preserve other destinations and any unrelated history state.
      if (!routes.size || !window.history) return;
      const from = window.location.hash;
      const nextHash = cue ? '#' + cue.getAttribute('id') : '#soft';
      if (from !== nextHash && (cue || routes.has(from))) {
        try { window.history.replaceState(window.history.state,'',nextHash); }
        catch { /* The saved comparison still works when a file URL is read-only. */ }
      }
    }
    const toggle = panel.querySelector('.play-pair');
    const dial = panel.querySelector('input');
    const count = panel.querySelector('.frame-count');
    const previous = panel.querySelector('[data-go="-1"]');
    const next = panel.querySelector('[data-go="1"]');
    const pending = new Map();
    let shown = movies;
    let active = false, ticket = 0, timer = 0, frame = Number(section.dataset.preview), rendered = -1, failed = false;
    const want = viewport(row, start, stop, .16);

    // Keep a focused stepper reachable when it reaches the first or last
    // frame. Remove it from the tab order only when focus moves away.
    function endpoint(button, atLimit) {
      button.setAttribute('aria-disabled', String(atLimit));
      button.disabled = atLimit && document.activeElement !== button;
    }
    function updateSteps() {
      endpoint(previous, frame === 0);
      endpoint(next, frame === last);
    }
    function update(index) {
      frame = Math.max(0, Math.min(last, index));
      if (frame === rendered) return;
      rendered = frame;
      dial.value = String(frame);
      count.textContent = (frame + 1) + ' / ' + (last + 1);
      dial.setAttribute('aria-valuetext', 'Video frame '+(frame+1)+' of '+(last+1));
      updateSteps();
      for (const b of moments) b.setAttribute('aria-pressed', String(frame === +b.dataset.frame));
    }
    function paint() {
      const label = active ? 'Pause' : frame === last && rendered >= 0 ? 'Replay' : 'Play';
      toggle.textContent = label;
      toggle.setAttribute('aria-label', label+(shown.length===2?' synchronized videos':' selected video'));
    }
    function stop() {
      if (failed) {
        for (const movie of movies) if (!movie.paused) movie.pause();
        return;
      }
      if (!active) return;
      active = false;
      ++ticket;
      cancelAnimationFrame(timer);
      for (const movie of shown) if (!movie.paused) movie.pause();
      paint();
    }
    // A broken decoder may keep painting its last frame even after a poster
    // change. Display the exact exported sheet and grid in the same slots.
    function displayFallback(cue) {
      if (separate) separate.hidden = !cue;
      for (const [i, movie] of movies.entries()) {
        if (!movie.paused) movie.pause();
        movie.hidden = Boolean(cue);
        if (!stills[i]) continue;
        if (cue) {
          stills[i].src = i ? cue.dataset.gridsrc : cue.dataset.sheet;
          movie.poster = stills[i].src;
        }
        stills[i].hidden = !cue;
      }
      message.textContent = cue ? 'Playback stopped. Showing both saved frames.'
        : routes.size ? 'Playback stopped. Pick a still below or try the individual players.'
        : 'Playback stopped. Try the controls on either video.';
    }
    const damaged = new Set();
    function fallback(movie) {
      if (movie) damaged.add(movie);
      if (failed) return;
      const moveFocus = [toggle, dial, previous, next, ...views, ...(!routes.size ? moments : [])]
        .includes(document.activeElement);
      stop();
      failed = true;
      pending.clear();
      want(false);
      panel.hidden = true;
      cues.hidden = !routes.size;
      recovery.hidden = false;
      retry.textContent = shown.length === 2 ? 'Retry both videos' : 'Retry selected video';
      row.removeAttribute('data-view');
      for (const movie of movies) movie.controls = true;
      displayFallback(selected);
      if (moveFocus) retry.focus({preventScroll:true});
    }
    separate?.addEventListener('click', () => {
      if (!failed) return;
      showReading(null);
      displayFallback(null);
      for (const b of moments) b.setAttribute('aria-pressed','false');
      retry.focus({preventScroll:true});
    });
    retry.addEventListener('click', () => {
      if (!failed) return;
      displayFallback(null);
      for (const movie of movies) movie.controls = false;
      failed = false;
      recovery.hidden = true;
      panel.hidden = cues.hidden = false;
      row.dataset.view = shown.length === 2 ? '0' : String(movies.indexOf(shown[0]) + 1);
      toggle.focus({preventScroll:true});
      // Keep the healthy stream cached. A rejected play promise alone may
      // not identify which stream broke, so retry the requested views only.
      const broken = shown.filter(movie => damaged.has(movie) || movie.error);
      for (const movie of broken.length ? broken : shown) {
        damaged.delete(movie);
        try { movie.load(); }
        catch { fallback(movie); return; }
        if (failed) return;
      }
      want(true);
      start();
    });

    // If metadata is still loading, apply only the latest request. Half a
    // frame avoids a browser rounding an exact timestamp to its predecessor.
    function seekTo(movie, time) {
      try { movie.currentTime = time; }
      catch { fallback(movie); }
    }
    function align(movie) {
      if (failed) return;
      if (!movie.readyState) { pending.set(movie,frame); return; }
      pending.delete(movie);
      seekTo(movie, (frame + .5) / fps);
    }
    function pinVisible() {
      for (const movie of shown) {
        align(movie);
        if (failed) return;
        // A direct cue needs only the visible source images, even on 2G.
        // align() queued the seek for a later Play or one-frame nudge.
        if (selected && movie.readyState < 2) {
          movie.poster = movie === first ? selected.dataset.sheet : selected.dataset.gridsrc;
          continue;
        }
        if (!movie.readyState && movie.networkState !== movie.NETWORK_LOADING) {
          movie.preload = 'metadata';
          try { movie.load(); }
          catch { fallback(movie); return; }
        }
      }
    }
    function hold(index, cue = null) {
      if (failed && !cue) return;
      want(false);
      stop();
      if (cue || selected) showReading(cue);
      update(index);
      if (failed) {
        for (const b of moments) b.setAttribute('aria-pressed',String(b === cue));
        displayFallback(cue);
        return;
      }
      paint();
      pinVisible();
    }
    function currentFrame() {
      const clock = shown[0];
      return pending.get(clock) ?? Math.floor(clock.currentTime * fps);
    }
    function tick() {
      if (!active) return;
      update(currentFrame());
      if (shown.length===2 && !second.seeking && Math.abs(first.currentTime - second.currentTime) > 1 / fps) {
        seekTo(second, first.currentTime);
        if (failed) return;
      }
      timer = requestAnimationFrame(tick);
    }
    function start() {
      if (active || failed) return;
      // Both new players start at zero. Keep the preview and its step origin
      // intact until play succeeds, especially on autoplay-restricted devices.
      if (rendered >= 0) {
        if (frame === last) update(0);
        shown.forEach(align);
        if (failed) return;
      }
      active = true;
      paint();
      const current = ++ticket;
      // A cached panel can otherwise play through the crack event before
      // its newly revealed partner even has data. Start both on the gesture,
      // then briefly hold the ready one until the second play succeeds.
      const starting = new Set(shown);
      let held;
      const begin = async movie => {
        if (current !== ticket) return;
        try { await movie.play(); }
        catch (error) {
          if (current === ticket && error?.name !== 'NotAllowedError' && error?.name !== 'AbortError') {
            damaged.add(movie);
          }
          throw error;
        }
        if (current !== ticket) return;
        starting.delete(movie);
        if ([...starting].some(other => other.readyState < 3)) {
          held = movie;
          movie.pause();
        }
      };
      Promise.all(shown.map(begin)).then(() => {
        if (current === ticket && held) return held.play();
      }).then(() => {
        if (current !== ticket) return;
        // An error before either player starts must preserve the cue, its
        // physical time, the article link and the original URL fragment.
        if (selected) showReading(null);
        tick();
      }).catch(error => {
        if (current !== ticket) return;
        // A blocked autoplay is recoverable with the same Play button.
        if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
          want(false);
          stop();
          if (rendered < 0 && shown.some(v => v.currentTime > 0)) hold(0);
        } else fallback();
      });
    }
    function switchMotion() {
      if (failed) return;
      if (active) hold(currentFrame());
      else { want(true); start(); }
    }
    function choose(view) {
      if (failed || row.dataset.view===view) return;
      const resume = active;
      if (resume) {
        const from = currentFrame();
        if (rendered >= 0 || from > 0) update(from);
        stop();
      }
      // A hidden panel must not fetch a second MP4 on a single-view Play,
      // seek or key press. Rejoin the same frame when it is requested again.
      shown = view==='0' ? movies : [movies[Number(view)-1]];
      for (const movie of movies) if (!shown.includes(movie)) pending.delete(movie);
      row.dataset.view = view;
      for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view));
      dial.setAttribute('aria-label', shown.length===2?'Synchronized video frame':'Selected video frame');
      if (shown.some(movie=>movie.error)) return fallback();
      if (resume) start();
      else {
        if (rendered >= 0) pinVisible();
        paint();
      }
    }
    for (const movie of movies) {
      movie.controls = false;
      movie.loop = false;
      movie.addEventListener('click', switchMotion);
      movie.addEventListener('error', () => { if (shown.includes(movie)) fallback(movie); });
      movie.addEventListener('ended', () => { if (active && movie===shown[0]) hold(last); });
      movie.addEventListener('loadedmetadata', () => {
        if (!pending.has(movie) || failed) return;
        seekTo(movie, (pending.get(movie) + .5) / fps);
        pending.delete(movie);
      });
    }
    for (const button of views) button.addEventListener('click', () => choose(button.dataset.view));
    for (const button of moments) button.addEventListener('click', () =>
      hold(+button.dataset.frame, button.dataset.sheet ? button : null));
    toggle.addEventListener('click', switchMotion);
    previous.addEventListener('click', () => { if (frame > 0) hold(frame - 1); });
    next.addEventListener('click', () => { if (frame < last) hold(frame + 1); });
    for (const b of [previous, next]) b.addEventListener('blur', () => {
      if (b.getAttribute('aria-disabled') === 'true') b.disabled = true;
    });
    dial.addEventListener('input', () => hold(+dial.value));
    section.addEventListener('keydown', e => {
      if (failed || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
      if (e.key === ',' || e.key === '.') {
        e.preventDefault();
        hold(frame + (e.key === '.' ? 1 : -1));
      } else if (e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!e.repeat) switchMotion();
      }
    });
    // The initial posters are late in the run. A tap on Play restarts the
    // film, whereas a one-frame nudge starts from the actual preview.
    dial.value = String(frame);
    dial.setAttribute('aria-valuetext','Preview, play from the start or step from video frame '+(frame+1));
    for (const button of moments) button.setAttribute('aria-pressed',String(+button.dataset.frame === frame));
    updateSteps();
    panel.hidden = cues.hidden = false;
    choose('0');
    if (routes.size) {
      const showCue = () => {
        const cue = routes.get(window.location.hash);
        if (!cue) return;
        hold(+cue.dataset.frame, cue);
        requestAnimationFrame(()=>{
          if (selected !== cue || viewer?.open || routes.get(window.location.hash)!==cue) return;
          cue.focus({preventScroll:true});
          cue.scrollIntoView({block:'start',behavior:'instant'});
        });
      };
      window.addEventListener('hashchange',showCue);
      showCue();
    }
  }
  document.querySelectorAll('.vsec[data-fps]').forEach(setupPair);

  const player = document.querySelector('#pores video');
  const speed = document.querySelector('.pore-rate');
  speed.hidden = false;
  for (const b of speed.querySelectorAll('button')) {
    b.addEventListener('click', () => {
      player.defaultPlaybackRate = player.playbackRate = Number(b.dataset.rate);
      for (const btn of speed.querySelectorAll('button')) btn.setAttribute('aria-pressed', String(btn===b));
    });
  }
})();
