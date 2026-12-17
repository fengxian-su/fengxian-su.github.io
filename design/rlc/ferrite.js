(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const details = document.querySelector('#core-readings');
  const chart = details.querySelector('#core-plot');
  const toggle = details.querySelector('#core-correct');
  const caption = details.querySelector('#core-result');
  // Table 2 is the single source for this comparison. Do not mix in the
  // separate 3 kHz pilot or the fitted coefficients printed in the report.
  const rows = Array.from(details.querySelector('tbody').rows, row =>
    Array.from(row.cells, cell => Number(cell.textContent)));
  const f = rows.map(row => row[0]);
  const sq = f.map(v => v*v);
  const sum = values => values.reduce((a,b) => a+b, 0);
  const mean = sum(sq)/sq.length;
  const variance = sum(sq.map(x => (x-mean)**2));

  // L_read = L0/(1 - (2πf)^2 L0 C). A straight-line fit in reciprocal
  // space absorbs the unit conversion into b. Retain each point's residual.
  function corrected(column) {
    const reciprocal = rows.map(row => 1/row[column]);
    const b = sum(sq.map((x,i) => (x-mean)*reciprocal[i])) / variance;
    return reciprocal.map((value,i) => 1/(value-b*sq[i]));
  }
  const empty = corrected(1);
  const adjusted = corrected(2).map((v,i) => v-empty[i]);
  const apparent = rows.map(row => row[2]-row[1]);
  const X = kHz => 32 + (kHz-1)*77;
  const Y = mH => 158 - (mH-34)*6.5;
  const path = values => values.map((v,i) => X(f[i])+' '+Y(v)).join('L');
  const dots = apparent.map((v,i) =>
    '<circle cx="'+X(f[i])+'" cy="'+Y(v)+'" r="4"/>').join('');
  const squares = adjusted.map((v,i) =>
    '<rect x="'+(X(f[i])-4)+'" y="'+(Y(v)-4)+'" width="8" height="8"/>').join('');
  const ticks = [36,42,48,54].map(v =>
    '<path stroke="var(--line)" d="M32 '+Y(v)+'H340"/><text text-anchor="end" x="25" y="'+(Y(v)+4)+'">'+v+'</text>').join('') +
    [1,2,3,4,5].map(v =>
      '<text text-anchor="middle" x="'+X(v)+'" y="175">'+v+'</text>').join('') +
    '<text text-anchor="middle" x="186" y="194">Frequency (kHz)</text>';
  const line = (series,markers,color) =>
    '<g fill="'+color+'"><path stroke="'+color+'" stroke-width="2" fill="none" d="M'+
    path(series)+'"/>'+markers+'</g>';
  const measured = ticks + line(apparent,dots,'var(--br)');
  const fitted = line(adjusted,squares,'var(--al)');

  function show() {
    chart.innerHTML = measured + (toggle.checked ? fitted : '');
    caption.textContent = toggle.checked
      ? tr('After correction the increase stays between ', '校正后，九个频率下的电感增量都在 ')+Math.min(...adjusted).toFixed(1)+tr(' and ', ' 至 ')+
        Math.max(...adjusted).toFixed(1)+tr(' mH across all nine frequencies.', ' mH 之间。')
      : tr('The measured increase grows from ', '实测电感增量从 1 kHz 时的 ')+apparent[0].toFixed(1)+tr(' mH at 1 kHz to ', ' mH 增至 5 kHz 时的 ')+
        apparent.at(-1).toFixed(1)+tr(' mH at 5 kHz.', ' mH。');
  }
  function reveal() {
    if (location.hash==='#core-readings') details.open=true;
  }
  toggle.addEventListener('change',show);
  window.addEventListener('hashchange',reveal);
  show();
  details.querySelector('#core-comparison').hidden=false;
  reveal();
})();
