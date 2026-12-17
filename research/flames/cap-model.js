(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const $ = selector => document.querySelector(selector);
  const group = selector => Array.from(document.querySelectorAll(selector));
  function select(buttons, chosen) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === chosen));
  }

  // Figure source: plot_final.py. Each row contains S in mm, mean half-angle
  // and its SD in degrees, then the mean and SD of the ratio K/K0.
  const runs = [
    [12, 35.0669, 1.2946, 0.12360, 0.02269],
    [13, 37.2889, 1.5116, 0.12765, 0.02560],
    [14, 40.8272, 1.9918, 0.13148, 0.02600],
    [15, 40.3810, 1.8889, 0.14814, 0.01579],
    [16, 43.0067, 1.4661, 0.15731, 0.01135],
    [17, 44.7266, 2.2091, 0.16773, 0.01253],
    [18, 47.5817, 1.4436, 0.17287, 0.02241],
    [19, 51.2263, 5.2669, 0.18060, 0.01556]
  ];
  const modes = {
    angle: { column: 1, low: 30, high: 60, step: 5, unit: '°', label: tr('Half-angle', '半角'), scale: 1 },
    rate: { column: 3, low: 8, high: 24, step: 4, unit: '%', label: 'K / K₀', scale: 100 }
  };
  function model(s) {
    const phi = 1284.7 / ((s + 34.6) ** 2);
    const theta = Math.asin(1 / (2.923 * phi));
    // Spherical cap area divided by the full sphere's area, before convection.
    const coverage = (1 - Math.cos(theta)) / 2;
    const rate = coverage * (1 + 0.244 * Math.sqrt(phi));
    return {angle: theta * 180 / Math.PI, coverage, rate};
  }

  const gap = $('#gap');
  const plot = $('#chart');
  const buttons = group('.mode button');
  const reveal = $('#show-tests');
  const lab = $('#cap-lab');
  let mode = 'angle';
  const X = s => 44 + (s - 12) * 46;
  const asPoint = (r, t) => (150 + r * Math.cos(t)) + ' ' + (88 + r * Math.sin(t));
  function geometry(angle, measured) {
    const t = angle * Math.PI / 180;
    const arc = 'M' + asPoint(68, -t) + ' A68 68 0 0 1 ' + asPoint(68, t);
    $('#cap').setAttribute('d', arc);
    $('#fan').setAttribute('d', arc + ' L150 88Z');
    $('#rays').setAttribute('d', 'M' + asPoint(68,-t) + ' L150 88 L' + asPoint(68,t));
    $('#angle-arc').setAttribute('d', 'M172 88 A22 22 0 0 0 ' + asPoint(22, -t));
    $('#angle-text').textContent = angle.toFixed(1) + '°';
    $('#cap-source').textContent = measured ? tr('Measured cap', '实测火焰帽') : tr('Predicted cap', '预测火焰帽');
    $('.geometry svg').setAttribute('aria-label', zh ? '俯视图。'+(measured?'实测':'预测')+'火焰半角为 '+angle.toFixed(1)+'°，以下游方向为零度。' : 'Top view. ' + (measured ? 'Measured' : 'Predicted') +
      ' flame half-angle ' + angle.toFixed(1) + ' degrees from the downstream axis.');
  }
  function chart() {
    const { column, scale, low, high, step, unit, label } = modes[mode];
    const Y = v => 172 - 151 * (v * scale - low) / (high - low);
    const parts = [];
    for (let t = low; t <= high; t += step) {
      const y = Y(t / scale);
      parts.push('<path stroke="#dce4e9" d="M43 ' + y + ' H368"/>',
        '<text x="34" y="' + (y + 4) + '" text-anchor="end">' + t + unit + '</text>');
    }
    parts.push('<path id="trace" stroke="#829ba9" stroke-dasharray="3 3"/>');
    const line = [];
    for (let i = 0; i <= 140; i++) {
      const s = 12 + i / 20;
      line.push(X(s) + ',' + Y(model(s)[mode]));
    }
    parts.push('<polyline points="' + line.join(' ') + '" stroke="#185988" stroke-width="2.3" fill="none"/>');
    for (const row of runs) {
      const s = row[0], mean = row[column], sd = row[column + 1];
      if (!reveal.checked && s !== 16) {
        parts.push('<text x="' + X(s) + '" y="191" text-anchor="middle">' + s + '</text>');
        continue;
      }
      const y = Y(mean), lower = Y(mean - sd), upper = Y(mean + sd), x = X(s);
      const color = s === 16 ? '#79532b' : '#a84c28';
      parts.push('<g transform="translate(' + x + ' 0)">',
        '<path stroke="' + color + '" stroke-width="1.4" d="M-4 ' + upper + ' H4 M0 ' + upper + ' V' + lower + ' M-4 ' + lower + ' H4"/>',
        s === 16
          ? '<rect x="-5" y="' + (y - 5) + '" width="10" height="10" fill="#e8b454" stroke="#654924"/>'
          : '<circle cy="' + y + '" r="4.3" fill="#a84c28" stroke="#fff"/>',
        '<text text-anchor="middle" y="191">' + s + '</text></g>');
    }
    parts.push('<path id="gap-line" stroke="#185988" stroke-width="1.4"/>',
      '<circle id="selected-model" r="3.5" stroke="white" stroke-width="1.2" fill="#185988"/>',
      '<circle id="selected-point" r="8.4" stroke="#132e42" stroke-width="1.6" fill="none"/>',
      '<text x="205" y="214" text-anchor="middle">' + tr('Source distance (mm)', '声源距离 (mm)') + '</text>');
    // All coordinates and labels above are fixed measurements or computed numbers.
    plot.innerHTML = parts.join('');
    $('#measurement-key').hidden = !reveal.checked;
    plot.setAttribute('aria-label', label + tr(' versus source distance. ', '随声源距离的变化。') +
      (reveal.checked ? tr('Measurements and model.', '实测数据与模型预测。') : tr('Only the calibration and model are shown.', '仅显示标定点与模型预测。')));
  }
  function choose() {
    const s = Number(gap.value);
    const row = runs[s - 12];
    const { column, scale, low, high, unit } = modes[mode];
    const value = row[column] * scale, sd = row[column + 1] * scale;
    const prediction = model(s);
    const predicted = prediction[mode] * scale;
    const visible = s === 16 || reveal.checked;
    const y = v => 172 - 151 * (v - low) / (high - low);
    const marker = visible ? value : predicted;
    $('#selected-point').setAttribute('cx', X(s));
    $('#selected-point').setAttribute('cy', y(marker));
    $('#selected-model').setAttribute('cx', X(s));
    $('#selected-model').setAttribute('cy', y(predicted));
    // Keep the experimental point readable when prediction and measurement overlap.
    const separated = Math.abs(y(marker) - y(predicted)) > 8;
    $('#selected-model').setAttribute('visibility', !visible || separated ? 'visible' : 'hidden');
    $('#gap-line').setAttribute('d', separated ? 'M' + X(s) + ' ' + y(predicted) + 'V' + y(marker) : '');
    $('#trace').setAttribute('d', 'M' + X(s) + ' 21 V172');
    $('#selected-gap').textContent = s + ' mm';
    gap.setAttribute('aria-valuetext', s + tr(' millimeters', ' 毫米'));
    $('#reading').textContent = visible ? value.toFixed(1) + ' ± ' + sd.toFixed(1) + unit : tr('Hidden', '已隐藏');
    $('#estimate').textContent = predicted.toFixed(1) + unit;
    const difference = Math.abs(predicted - value);
    const delta = (difference < .05 ? '<0.1' : difference.toFixed(1)) +
      (mode === 'rate' ? tr(' percentage points', ' 个百分点') : '°');
    $('#test-type').textContent = s === 16 ? tr('Calibration at 16 mm', '16 mm 标定点') : !visible ? tr('Prediction at ', '预测位置 ') + s + ' mm' :
      zh ? '模型'+(predicted > value?'高估 ':'低估 ')+delta : 'Model ' + delta + (predicted > value ? ' high' : ' low');
    geometry(visible ? row[1] : prediction.angle, visible);
    const what = mode === 'rate'
      ? zh ? '预测半角为 '+prediction.angle.toFixed(1)+'°，火焰帽覆盖完整球面的 '+(100*prediction.coverage).toFixed(1)+'%。计入气流影响后，预测燃烧速率常数为无超声时的 '+predicted.toFixed(1)+'%。'
        : 'At a predicted half-angle of ' + prediction.angle.toFixed(1) + '°, the cap covers ' +
        (100 * prediction.coverage).toFixed(1) + '% of a sphere. With the airflow correction, the model gives ' +
        predicted.toFixed(1) + '% of the sound-off burning constant.'
      : tr('The half-angle runs from the downstream axis to the edge of the cap.', '半角是下游轴线与火焰帽边缘之间的夹角。');
    $('#lab-hint').textContent = tr('Choose a distance on the plot or slider. ', '点选曲线图或拖动滑块，改变声源距离。') + (reveal.checked ?
      tr('Each measurement averages five runs. Only 16 mm was used for calibration. ', '每个点取五次实验的平均值，只有 16 mm 用于标定。') :
      tr('Check “Show seven tests” to reveal the measurements. ', '勾选“显示七个检验点”可对照实测值。')) + what;
    lab.setAttribute('data-comparison', 'mode='+mode+'&gap='+gap.value+(reveal.checked?'':'&tests=hide'));
  }
  function pick(event) {
    const transform = plot.getScreenCTM();
    if (!transform) return;
    const pt = plot.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const x = pt.matrixTransform(transform.inverse()).x;
    const distance = Math.max(12, Math.min(19, 12 + Math.round((x - X(12)) / 46)));
    if (distance === Number(gap.value)) return;
    gap.value = distance;
    choose();
  }
  // A tap commits on release. Let the browser handle vertical pans and pinches.
  function bindPlot(svg, range, pick, update) {
    let drag;
    function cancel() {
      const previous = drag;
      drag = null;
      if (previous?.contact && previous.active && range.value !== previous.value) {
        range.value = previous.value;
        update();
      }
    }
    svg.addEventListener('pointerdown', event => {
      if (event.isPrimary === false) {
        if (event.pointerType === 'touch') cancel();
        return;
      }
      if (event.button !== 0 || drag) return;
      const contact = event.pointerType === 'touch' || event.pointerType === 'pen';
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
        contact, active: !contact, value: range.value };
      svg.setPointerCapture(event.pointerId);
      if (!contact) pick(event);
    });
    function track(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const released = event.type === 'pointerup';
      if (!drag.active) {
        const dx = Math.abs(event.clientX - drag.x);
        const dy = Math.abs(event.clientY - drag.y);
        if (Math.max(dx, dy) < 8) {
          if (!released) return;
        } else if (dy >= dx) {
          cancel();
          return;
        }
        drag.active = true;
      }
      if (released) drag = null;
      pick(event);
    }
    svg.addEventListener('pointermove', track);
    svg.addEventListener('pointerup', track);
    for (const type of ['pointercancel', 'lostpointercapture']) {
      svg.addEventListener(type, event => {
        if (drag?.id === event.pointerId && (type === 'pointercancel' || event.target === svg)) cancel();
      });
    }
    return () => { drag = null; };
  }
  const endPlotDrag = bindPlot(plot, gap, pick, choose);
  // A native range can emit input before a touch becomes a scroll or pinch.
  // Leave its drag and keyboard behavior native, but undo cancelled previews.
  let sliderTouch;
  function endPreviews() {
    endPlotDrag();
    sliderTouch = null;
  }
  gap.addEventListener('pointerdown', event => {
    if (event.isPrimary === false || event.button !== 0) return;
    endPlotDrag();
    sliderTouch = event.pointerType === 'touch' || event.pointerType === 'pen'
      ? {id:event.pointerId, value:gap.value} : null;
  });
  gap.addEventListener('input', () => {
    if (sliderTouch) sliderTouch.changed = true;
    choose();
  });
  gap.addEventListener('pointerup', event => {
    if (sliderTouch?.id === event.pointerId) sliderTouch = null;
  });
  gap.addEventListener('keydown', endPreviews);
  gap.addEventListener('pointercancel', event => {
    if (!sliderTouch || sliderTouch.id !== event.pointerId) return;
    const previous = sliderTouch;
    sliderTouch = null;
    if (!previous.changed) return;
    gap.value = previous.value;
    choose();
  });
  function display(next) {
    mode = next;
    select(buttons, buttons.find(button=>button.dataset.mode === mode));
    chart();
    choose();
  }
  for (const button of buttons) button.addEventListener('click', () => display(button.dataset.mode));
  reveal.addEventListener('change', () => display(mode));
  function openComparison(link) {
    endPreviews();
    const query = new URLSearchParams(link.search);
    const at = query.get('gap');
    gap.value = /^1[2-9]$/.test(at) ? at : '16';
    reveal.checked = query.get('tests') !== 'hide';
    display(query.get('mode') === 'rate' ? 'rate' : 'angle');
  }
  // The same figure is embedded as a standalone lab. No dependency on its parent.
  for (const link of group('[data-compare]')) link.addEventListener('click', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
    event.preventDefault();
    openComparison(link);
    lab.scrollIntoView({block:'center'});
    // At high zoom the whole figure may be taller than the viewport.
    gap.focus({preventScroll: event.detail !== 0});
  });
  openComparison(location);
  lab.hidden = false;
})();


