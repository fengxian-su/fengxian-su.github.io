// These are repeated 40 cm trials, separate from the 30 fps marker trace.
// Keep the five measurements in trial order in the HTML, even without JS.
(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const table = document.getElementById('pass-table');
  const button = document.getElementById('passes-toggle');
  const ticks = Array.from(table.querySelectorAll('.trial-scale span'), node => Number(node.textContent));
  const low = ticks[0], high = ticks[ticks.length - 1];
  const percent = speed => (speed - low) * 100 / (high - low) + '%';
  for (const strip of table.querySelectorAll('.speed-range')) {
    const speeds = strip.nextElementSibling.textContent.split(',').map(Number);
    if (speeds.length !== 5 || speeds.some(v => !Number.isFinite(v) || v < low || v > high)) return;
    const sorted = speeds.map((speed, i) => ({ speed, pass:i+1 })).sort((a,b) => a.speed-b.speed);
    strip.style.setProperty('--start', percent(sorted[0].speed));
    strip.style.setProperty('--end', percent(sorted[sorted.length - 1].speed));
    // Stack close measurements vertically. Two passes gave exactly 14.231 cm/s.
    // No jitter along the speed axis.
    for (let start=0, end; start<sorted.length; start=end) {
      end = start+1;
      while (end<sorted.length && sorted[end].speed-sorted[end-1].speed < .25) end++;
      const count = end-start;
      sorted.slice(start,end).forEach(({speed,pass},i) => {
        const point = document.createElement('i');
        point.title = (zh ? '第 ' + pass + ' 次' : 'Pass ' + pass) + ' · ' + speed.toFixed(3) + ' cm/s';
        point.style.setProperty('--at', percent(speed));
        point.style.setProperty('--row', 50+(i-(count-1)/2)*38 + '%');
        strip.append(point);
      });
    }
  }
  const render = expanded => {
    table.classList.toggle('with-ranges', !expanded);
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent = expanded ? tr('Compare the ranges', '对比速度范围') : tr('Show individual speeds', '查看每次速度');
  };
  button.addEventListener('click', () => render(button.getAttribute('aria-expanded') !== 'true'));
  render(false);
  button.hidden = false;
})();
