(() => {
  'use strict';
  // Peak damage during pre-stretch. Only t=0 + 25 steps are included.
  // AT1/AT2: phase1_map/M1_data.csv, SENT and plate, ell=0.02, rows=26.
  // PF-CZM: pfczm_mesh_control/out/mesh_control.csv, SENT, ell=0.02, complete=True.
  // matched = initial_steps 2, coarse = 0. No PF-CZM target at 3%.
  const stretches = [0, 2, 3, 4, 5, 6, 7, 8];
  const data = {
    low: {
      at2:      [0, 0.030419, 0.082291, 0.192879, 0.517853, null, null, null],
      at1:      [0, 0, 0, 0.026448, 0.173146, 1, null, null],
      plateAt2: [0, 0.018739, 0.043998, 0.082242, 0.136498, 0.211849, 0.317906, 0.476758],
      plateAt1: [0, 0, 0, 0, 0, 0, 0, 0.060780],
      matched:  [0, 0, null, 0, 0.002734, 0.044727, 0.198673, null],
      coarse:   [0, 0, null, 0, 0, 0, 0, 0]
    },
    high: {
      at2:      [0, 0.014996, 0.039306, 0.084601, 0.165469, 0.314138, 0.703902, 1],
      at1:      [0, 0, 0, 0, 0.018314, 0.088456, 0.344425, 1],
      plateAt2: [0, 0.009333, 0.021787, 0.040325, 0.065875, 0.099681, 0.143473, 0.199769],
      plateAt1: [0, 0, 0, 0, 0, 0, 0, 0],
      matched:  [0, 0, null, 0, 0, 0, 0.012740, 0.048474],
      coarse:   [0, 0, null, 0, 0, 0, 0, 0]
    }
  };
  const x = i => 42 + 47 * stretches[i];
  const y = d => 214 - 180 * d;

  // A missing target breaks the line. Isolated samples still get markers.
  function segments(series) {
    const runs = [];
    series.forEach((d, i) => {
      if (d === null) return;
      if (i === 0 || series[i - 1] === null) runs.push([]);
      runs[runs.length - 1].push(x(i) + ',' + y(d));
    });
    return runs.filter(run => run.length > 1).map(run => run.join(' '));
  }

  function readout(name, series, i) {
    if (series[i] !== null) return series[i].toFixed(3);
    return name === 'pf' && stretches[i] === 3 ? 'No run' : 'Stopped early';
  }

  function observation(record, mesh, i) {
    if (stretches[i] === 0) return 'Before loading, all three models give zero damage in the notched sheet.';
    if (record.at1[i] === null && record.at2[i] === null) {
      if (record.matched[i] === null) {
        return 'At ' + stretches[i] + '% stretch, the coarser PF-CZM mesh gave ' +
          readout('pf', record.coarse, i) + '. The matched PF-CZM run and both notched AT runs stopped early.';
      }
      return 'At ' + stretches[i] + '% stretch, refining the tip mesh raised the PF-CZM peak from ' +
        readout('pf', record.coarse, i) + ' to ' + readout('pf', record.matched, i) +
        ', above the 0.05 cutoff. The notched AT1 and AT2 runs stopped early.';
    }
    const at2 = record.plateAt2[i].toFixed(3);
    const at1 = record.plateAt1[i].toFixed(3);
    let plate;
    if (record.at2[i] === null || record.at1[i] === null) {
      plate = 'At ' + stretches[i] + '% without a notch, AT2 peaks at ' + at2 + ' in a corner and AT1 gives ' + at1 + '.';
    } else {
      plate = 'Removing the notch lowers the AT2 peak from ' + record.at2[i].toFixed(3) +
        ' at the tip to ' + at2 + ' at a corner.';
      plate += record.at1[i] > record.plateAt1[i]
        ? ' AT1 falls from ' + record.at1[i].toFixed(3) + ' to ' + at1 + '.'
        : ' AT1 stays at ' + at1 + '.';
    }
    if (stretches[i] === 3) return plate + ' I did not run PF-CZM at 3%.';
    if (record.matched[i] === record.coarse[i]) return plate + ' With the notch, both PF-CZM meshes give zero damage.';
    return plate + (mesh === 'matched'
      ? ' With the notch, PF-CZM gives ' + record.coarse[i].toFixed(3) + ' on the coarser mesh.'
      : ' With the notch, PF-CZM gives ' + record.matched[i].toFixed(3) + ' on the matched mesh.');
  }

  // M1 paired control, ICCES talk slide 7. The PF-CZM mesh study did not
  // include a matching sweep on the unnotched sheet at these stretches.
  function compareSheets(record, i) {
    const cutoff = 0.05;
    const {at2, at1, plateAt2, plateAt1} = record;
    let finding;
    if (!stretches[i]) {
      finding = 'Before loading, both sheets are intact in AT1 and AT2.';
    } else if (at1[i] === null && at2[i] === null) {
      finding = 'Both notched runs stopped early. Without a notch, ' +
        (plateAt1[i] > cutoff ? 'both models exceed' : 'only AT2 exceeds') +
        ' the 0.05 cutoff at a corner.';
    } else {
      finding = at2[i] === null ? 'The notched AT2 run stopped early. ' : '';
      if (plateAt2[i] > cutoff) {
        finding += 'AT2 exceeds the 0.05 cutoff at a corner even without the notch.';
      } else if (at2[i] > cutoff) {
        finding += 'Removing the notch brings the AT2 peak below the 0.05 cutoff.';
      } else {
        finding += 'AT2 predicts slight damage on both sheets, below the 0.05 cutoff.';
      }
      finding += at1[i] > 0
        ? ' In AT1, removing the notch eliminates the damage at this stretch.'
        : ' AT1 leaves both sheets intact.';
    }
    return {
      at2: [readout('at2', at2, i), readout('at2', plateAt2, i)],
      at1: [readout('at1', at1, i), readout('at1', plateAt1, i)],
      finding
    };
  }

  // The paper and the later mesh check use the same controls at different
  // stretches. Restore the stated conditions even after a reader changes them.
  function bindChecks(host, links, controls, update) {
    const {low, matched, geometry, slider, tools} = controls;
    function restore() {
      const hash = host.location.hash;
      const compare = hash === '#notch-check';
      if (!compare && hash !== '#mesh-check') return false;
      low.checked = matched.checked = true;
      geometry.checked = compare;
      slider.value = String(stretches.indexOf(compare ? 5 : 7));
      update();
      // update() reveals the mesh radio group before moving focus to it.
      (compare ? geometry : matched).focus({preventScroll:true});
      tools.scrollIntoView({block:'start', behavior:'instant'});
      return true;
    }
    host.addEventListener('hashchange', restore);
    // Following an unchanged fragment does not fire hashchange.
    links.forEach(link => link.addEventListener('click', event => {
      if (link.hash !== host.location.hash || event.defaultPrevented || event.button > 0 ||
          event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      restore();
    }));
    if (!restore()) update();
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
  }

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') {
      module.exports = {stretches, data, segments, readout, observation, compareSheets, bindPlot, bindChecks};
    }
    return;
  }
  const id = name => document.getElementById(name);
  const tools = id('comparison-tools');
  const slider = id('stretch');
  const plot = id('plot');
  const curves = id('curves');
  const defaultDescription = id('plot-desc').textContent;
  const value = name => tools.querySelector('input[name="' + name + '"]:checked').value;

  function element(parent, name, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val);
    parent.appendChild(node);
    return node;
  }

  function drawSeries(name, series, selected, plain = false) {
    const g = element(curves, 'g', {class: name + (plain ? ' plain' : '')});
    for (const points of segments(series)) element(g, 'polyline', {points});
    series.forEach((d, i) => {
      if (d === null) return;
      const scale = selected === i ? 1.32 : 1;
      const marker = element(g, 'g', {
        transform: 'translate(' + x(i) + ' ' + y(d) + ') scale(' + scale + ')',
        stroke: 'currentColor',
        fill: plain ? '#fff' : 'currentColor'
      });
      if (name === 'at2') element(marker, 'circle', {r: 3.1});
      if (name === 'at1') element(marker, 'rect', {
        x: -4.9, y: -4.9, width: 9.8, height: 9.8, fill: 'none', 'stroke-width': 1.5
      });
      if (name === 'pf') element(marker, 'path', {d: 'M0 -4L4 0L0 4L-4 0Z'});
    });
  }

  function writeResult(name, text) {
    const target = id(name);
    target.classList.toggle('missing', text === 'Stopped early' || text === 'No run');
    if (target.textContent !== text) target.textContent = text;
  }

  function update() {
    const energy = value('energy');
    const mesh = value('mesh');
    const record = data[energy];
    const selected = Number(slider.value);
    const label = stretches[selected] + '%';
    const compare = id('geometry').checked;
    id('mesh-settings').hidden = id('models').hidden = compare;
    id('line-key').hidden = id('paired').hidden = !compare;
    id('plot-desc').textContent = compare
      ? 'Solid curves show the notched sheet. Dashed curves show the sheet without a notch. A dotted line marks the 0.05 cutoff. Use the slider to compare the two sheets.'
      : defaultDescription;
    id('selected').textContent = label;
    slider.setAttribute('aria-valuetext', label);
    id('cursor').setAttribute('transform', 'translate(' + x(selected) + ' 0)');
    curves.replaceChildren();
    drawSeries('at2', record.at2, selected);
    drawSeries('at1', record.at1, selected);
    let summary;
    if (compare) {
      const pair = compareSheets(record, selected);
      drawSeries('at2', record.plateAt2, selected, true);
      drawSeries('at1', record.plateAt1, selected, true);
      for (const name of ['at2', 'at1']) {
        writeResult('tip-' + name, pair[name][0]);
        writeResult('plate-' + name, pair[name][1]);
      }
      summary = pair.finding;
    } else {
      drawSeries('pf', record[mesh], selected);
      writeResult('at2', readout('at2', record.at2, selected));
      writeResult('at1', readout('at1', record.at1, selected));
      writeResult('pf', readout('pf', record[mesh], selected));
      summary = observation(record, mesh, selected);
    }
    if (id('observation').textContent !== summary) id('observation').textContent = summary;
  }

  function choosePoint(event) {
    // Map pointer coordinates into the fixed SVG viewBox, including its margins.
    const ctm = plot.getScreenCTM();
    if (!ctm) return;
    const px = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse()).x;
    let nearest = 0;
    for (let i = 1; i < stretches.length; i++) {
      if (Math.abs(px - x(i)) < Math.abs(px - x(nearest))) nearest = i;
    }
    if (Number(slider.value) !== nearest) {
      slider.value = String(nearest);
      update();
    }
  }
  bindPlot(plot, slider, choosePoint, update);
  tools.addEventListener('input', update);
  tools.hidden = false;
  bindChecks(window, document.querySelectorAll('a[href="#notch-check"],a[href="#mesh-check"]'), {
    low: tools.querySelector('input[name="energy"][value="low"]'),
    matched: tools.querySelector('input[name="mesh"][value="matched"]'),
    geometry: id('geometry'), slider, tools
  }, update);
})();
