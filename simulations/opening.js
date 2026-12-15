(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const study = byId('opening-study');
  if (!study) return;
  const chart = byId('opening-chart');
  const probe = byId('opening-probe');
  const radioGroup = byId('opening-controls');
  const radios = Array.from(radioGroup.querySelectorAll('input'));
  const slider = byId('opening-position');
  const reset = byId('opening-reset');
  const heading = byId('opening-at');
  const cells = study.querySelectorAll('dd');
  const pins = probe.querySelectorAll('i');

  // The static SVG is also the data source. The four curves share 64 sample
  // positions and a separately measured midpoint, with no invented tip values.
  const read = id => byId(id).getAttribute('points').trim().split(/\s+/)
    .map(pair => pair.split(',').map(Number));
  const profiles = {};
  for (const seed of ['line', 'row']) {
    const cut = read(seed + '-cut');
    const continuous = read(seed + '-continuous');
    if (cut.length !== 65 || continuous.length !== cut.length) return;
    profiles[seed] = cut.map(([x, y], i) => {
      const [cx, cy] = continuous[i];
      const expected = i < 32 ? 5 + 10 * i : i === 32 ? 320 : 10 * i - 5;
      if (x !== expected || cx !== x || !(y > 0 && y < 288 && cy > 0 && cy < 288)) return null;
      const relative = (x - 320) / 320;
      const exact = Math.sqrt(1 - relative * relative);
      return {x, relative, heights:[y, cy, 288 - 240 * exact]};
    });
    if (profiles[seed].includes(null)) return;
  }

  function update() {
    const seed = radios[1].checked ? 'row' : 'line';
    const {x, relative, heights} = profiles[seed][Number(slider.value)];
    const where = x === 320 ? 'At the center' :
      Math.round(100 * Math.abs(relative)) + '% toward ' + (x < 320 ? 'left' : 'right') + ' tip';
    study.dataset.seed = seed;
    probe.style.left = x / 640 * 100 + '%';
    heading.textContent = where;
    reset.disabled = x === 320;
    const values = heights.map(y => ((288 - y) / 2.4).toFixed(1) + '%');
    heights.forEach((y, i) => {
      cells[i].textContent = values[i];
      pins[i].style.top = y / 288 * 100 + '%';
    });
    slider.setAttribute('aria-valuetext', where + '. Cut cells ' + values[0] +
      ', continuous field ' + values[1] + ', Sneddon ' + values[2]);
  }
  slider.addEventListener('input', update);
  radios.forEach(radio => radio.addEventListener('change', update));
  reset.addEventListener('click', () => {
    slider.value = '32';
    slider.focus({preventScroll:true});
    update();
  });

  // Snap to the nearest actual sample, including the shorter intervals on
  // either side of the center. Leave normal vertical scrolling to the page.
  let pointer = null;
  function locate(event) {
    const bounds = chart.getBoundingClientRect();
    if (!bounds.width) return;
    const x = (event.clientX - bounds.left) * 640 / bounds.width;
    let nearest = 0;
    const points = profiles.line;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].x - x) < Math.abs(points[nearest].x - x)) nearest = i;
    }
    if (nearest === Number(slider.value)) return;
    slider.value = String(nearest);
    update();
  }
  // Touch starts are ambiguous on a narrow page. Keep the current sample
  // until a tap ends or a horizontal scrub begins. A pinch can arrive after
  // the first finger has already moved the probe.
  function cancel() {
    if (pointer?.touch && pointer.dragging) {
      slider.value = pointer.before;
      update();
    }
    pointer = null;
  }
  chart.addEventListener('pointerdown', event => {
    if (pointer?.touch && event.pointerType === 'touch' && event.pointerId !== pointer.id) {
      cancel();
      return;
    }
    if (event.button !== 0 || event.isPrimary === false || pointer !== null) return;
    pointer = {id:event.pointerId, touch:event.pointerType==='touch', before:slider.value,
      x:event.clientX, y:event.clientY, dragging:false};
    chart.setPointerCapture?.(pointer.id);
    if (!pointer.touch) locate(event);
  });
  chart.addEventListener('pointermove', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (pointer.touch && !pointer.dragging) {
      const dx = Math.abs(event.clientX-pointer.x), dy = Math.abs(event.clientY-pointer.y);
      if (dy>6 && dy>=dx) { cancel(); return; }
      if (dx<=6) return;
      pointer.dragging=true;
    }
    locate(event);
  });
  chart.addEventListener('pointerup', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (pointer.touch && (pointer.dragging || Math.abs(event.clientY-pointer.y)<=6)) locate(event);
    pointer = null;
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    chart.addEventListener(type, event => {
      if (event.pointerId === pointer?.id) cancel();
    });
  }
  window.addEventListener('pageshow', update);
  update();
  chart.classList.add('can-probe');
  for (const element of [slider, probe, reset, radioGroup, byId('opening-hint')]) element.hidden = false;
})();
