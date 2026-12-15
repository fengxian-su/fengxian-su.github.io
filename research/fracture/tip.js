// Both source plots share the same scale. Change the clipping edge, never the geometry.
(() => {
  'use strict';
  const panel = document.getElementById('ellipse');
  if (!panel) return;
  const pane = panel.querySelector('.tip-view');
  const slider = panel.querySelector('input');
  function reveal() {
    if (location.hash === '#ellipse') panel.open = true;
  }
  reveal();
  window.addEventListener('hashchange', reveal);

  function display() {
    const amount = Number(slider.value);
    pane.style.setProperty('--split', amount + '%');
    slider.setAttribute('aria-valuetext', amount + '% cut cells, ' + (100 - amount) + '% body-fitted');
  }
  slider.addEventListener('input', display);
  panel.querySelector('label').hidden = false;
  pane.classList.add('live');
  display();

  // A tap works as well as a drag. Vertical touch gestures are left to the page.
  function seek(event) {
    const {left, width} = pane.getBoundingClientRect();
    if (!width) return;
    const value = Math.round(100 * (event.clientX - left) / width);
    slider.value = Math.max(0, Math.min(100, value));
    display();
  }
  let current = null;
  let previous;
  pane.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || current !== null) return;
    current = event.pointerId;
    previous = slider.value;
    pane.setPointerCapture(current);
    if (event.pointerType === 'mouse') seek(event);
  });
  pane.addEventListener('pointermove', event => {
    if (event.pointerId === current) seek(event);
  });
  pane.addEventListener('pointerup', event => {
    if (event.pointerId !== current) return;
    seek(event);
    current = null;
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    pane.addEventListener(type, event => {
      if (event.pointerId !== current) return;
      current = null;
      slider.value = previous;
      display();
    });
  }
})();
