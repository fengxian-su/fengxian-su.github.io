// Drive both original Berkeley mesh panes from the same position as the force chart.
(() => {
  'use strict';
  // The comparison works with native radios even if the film cannot load.
  const learning = document.querySelector('#learning');
  if (learning) {
    function revealLearning() {
      if (location.hash === '#learning') learning.open = true;
    }
    revealLearning();
    window.addEventListener('hashchange', revealLearning);
    document.querySelectorAll('a[href="#learning"]').forEach(link => {
      link.addEventListener('click', e => {
        if (e.defaultPrevented || e.button > 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        learning.open = true;
      });
    });
  }
  const figure = document.querySelector('.mld');
  const sequence = figure?.positions;
  if (!sequence) return;
  const bars = Array.from(figure.querySelectorAll('.mld-dots button'));
  const heights = figure.dataset.heights.split(' ').map(Number);
  if (!bars.length || bars.length !== heights.length) return;
  const readout = figure.querySelector('.mesh-range b');
  const play = figure.querySelector('.mld-play');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType);
  const canObserve = 'IntersectionObserver' in window;
  let running = canObserve && !motion.matches && !limited();
  let visible = !canObserve, timer = null;

  function update() {
    const index = sequence.index();
    readout.textContent = bars[index].dataset.spread + ' N';
    bars.forEach((bar,i) => { bar.tabIndex = index === i ? 0 : -1; });
  }
  function schedule() {
    clearInterval(timer);
    timer = null;
    play.classList.toggle('playing', running);
    play.setAttribute('aria-label', running ? 'Pause hole positions' : 'Play hole positions');
    if (running && visible && !document.hidden) {
      sequence.load();
      timer = setInterval(() => { sequence.advance(); update(); }, 1450);
    }
  }
  function pause() {
    running = false;
    schedule();
  }
  function select(index, focus=false) {
    pause();
    sequence.select(index);
    update();
    if (focus) bars[index].focus({preventScroll:true});
  }
  bars.forEach((bar,i) => {
    bar.disabled = false;
    bar.addEventListener('click', () => select(i));
    bar.addEventListener('focus', pause);
    bar.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const next = {ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:bars.length-1}[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      select(Math.max(0,Math.min(next,bars.length-1)),true);
    });
  });
  play.addEventListener('click', () => {
    running = !running;
    schedule();
  });
  play.hidden = false;
  figure.querySelector('.range-action').hidden = false;
  if (location.hash === '#designs' || location.hash === '#mesh-spread') {
    const params = new URLSearchParams(location.search).getAll('height');
    const i = params.length === 1 && /^\d{2}(?:\.[05])?$/.test(params[0])
      ? heights.indexOf(Number(params[0])) : -1;
    if (i >= 0) select(i);
  }
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener?.('change', () => { if (motion.matches) pause(); });
  let wasLimited = limited(), saving = connection?.saveData;
  connection?.addEventListener?.('change', () => {
    if ((!wasLimited && limited()) || (!saving && connection.saveData)) pause();
    wasLimited = limited();
    saving = connection.saveData;
  });
  if (canObserve) {
    new IntersectionObserver(entries => {
      const entry = entries[entries.length-1];
      visible = entry.isIntersecting && entry.intersectionRatio >= .22;
      schedule();
    },{threshold:[0,.22]}).observe(figure);
  }
  update();
  schedule();
})();
