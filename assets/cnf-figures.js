// The figure strip is initialized once, when the reader first leaves Film.
window.initCnfFigures = function initCnfFigures(panel, initialIndex) {
  'use strict';
  const items = Array.from(panel.querySelectorAll('[data-figure]'));
  const find = name => panel.querySelector('.cnf-' + name);
  const screen = find('screen'), status = find('status'), play = find('play');
  const position = find('position'), expand = find('expand');
  let index, current, timer, touch;
  let playing = false, ready = false, failed = false;

  function schedule() {
    clearTimeout(timer);
    if (!playing || !ready) return;
    timer = setTimeout(() => {
      if (panel.hidden || document.hidden || document.querySelector('dialog[open]')) pause();
      else show(index + 1);
    }, 6000);
  }
  function playback(on) {
    playing = on;
    play.title = on ? 'Pause slideshow' : 'Play slideshow';
    play.setAttribute('aria-label', play.title);
    play.setAttribute('aria-pressed', String(on));
    position.setAttribute('aria-live', on ? 'off' : 'polite');
    schedule();
  }
  function pause() { playback(false); }
  function show(n) {
    clearTimeout(timer);
    index = (n + items.length) % items.length;
    const figure = items[index].dataset;
    items.forEach((button,i) => button.setAttribute('aria-pressed', String(i === index)));
    const multiple = figure.ids.includes(' ');
    position.textContent = (multiple ? 'Figs. ' : 'Fig. ') + figure.label;
    screen.setAttribute('aria-label', (multiple ? 'Enlarge figures ' : 'Enlarge figure ') + figure.label + '. ' + figure.alt);
    screen.setAttribute('aria-busy', 'true');
    ready = failed = false;
    status.hidden = true;
    const image = document.createElement('img');
    image.alt = figure.alt;
    image.draggable = false;
    image.decoding = 'async';
    // While fetching the original, show the correct small plate immediately.
    image.style.backgroundImage = 'url("' + figure.thumb + '")';
    image.addEventListener('load', () => {
      if (image !== current) return;
      image.style.backgroundImage = '';
      screen.setAttribute('aria-busy', 'false');
      ready = true;
      schedule();
    });
    image.addEventListener('error', () => {
      if (image !== current) return;
      failed = true;
      pause();
      image.hidden = true;
      screen.setAttribute('aria-busy', 'false');
      screen.setAttribute('aria-label', 'Retry figure ' + figure.label);
      status.textContent = 'Couldn’t load this figure. Select to retry.';
      status.hidden = false;
    });
    if (current) current.remove();
    current = image;
    screen.append(image);
    image.src = figure.src;
  }
  function pick(i) {
    pause();
    if (i !== index || failed) show(i);
  }
  function enlarge(event) {
    pause();
    if (failed) return show(index);
    const request = new CustomEvent('cnfopen', {
      bubbles:true, cancelable:true, detail:{index, trigger:event.currentTarget}
    });
    if (panel.dispatchEvent(request)) window.open(items[index].dataset.src, '_blank', 'noopener');
  }
  items.forEach((button, i) => {
    const thumb = document.createElement('img');
    thumb.alt = button.dataset.alt;
    thumb.draggable = false;
    thumb.src = button.dataset.thumb;
    button.append(thumb);
    button.addEventListener('click', () => pick(i));
  });
  find('prev').addEventListener('click', () => pick(index - 1));
  find('next').addEventListener('click', () => pick(index + 1));
  play.addEventListener('click', () => {
    if (failed) show(index);
    playback(!playing);
  });
  screen.addEventListener('click', enlarge);
  expand.addEventListener('click', enlarge);
  panel.addEventListener('photochange', e => pick(e.detail.index));
  panel.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const shortcuts = {ArrowLeft:index - 1, ArrowRight:index + 1, Home:0, End:items.length - 1};
    if (!Object.hasOwn(shortcuts, e.key)) return;
    e.preventDefault();
    pick(shortcuts[e.key]);
    if (items.includes(e.target)) items[index].focus({preventScroll:true});
  });
  screen.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  screen.addEventListener('touchcancel', () => { touch = null; });
  screen.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (e.cancelable) e.preventDefault();
    pick(index + (dx < 0 ? 1 : -1));
  }, {passive:false});
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (!entry.isIntersecting) pause();
    });
    observer.observe(panel);
  }
  show(initialIndex);
  return pause;
};
