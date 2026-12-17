// A planning example using the low end of each pace range in the ride notes.
// Arrival times are illustrative, not individual riders' recorded times.
(() => {
  const zh = document.documentElement?.lang === 'zh-Hans';
  const example = document.getElementById('regroup');
  const choices = example.querySelector('fieldset');
  const stop = example.querySelector('p span');
  const gap = example.querySelector('strong');
  const rows = example.querySelectorAll('.arrival-times > div');
  const minutes = (km, speed) => 60 * km / speed;
  const maxMinutes = minutes(30, 15);

  function compare() {
    const distance = Number(choices.querySelector('input:checked').value);
    const times = [minutes(distance, 20), minutes(distance, 15)];
    rows.forEach((row, i) => {
      row.querySelector('i').style.setProperty('--time', (100 * times[i] / maxMinutes) + '%');
      row.querySelector('span').textContent = times[i] + (zh ? ' 分钟' : ' min');
    });
    const wait = times[1] - times[0];
    stop.textContent = zh ? (distance===30 ? '30 公里折返点' : distance+' 公里处的集合点')
      : distance === 30 ? 'the 30 km turnaround' : 'a stop at ' + distance + ' km';
    gap.textContent = zh ? '的时间相差 ' + wait + ' 分钟' : wait + ' minutes apart';
  }
  choices.addEventListener('change', compare);
  window.addEventListener('pageshow', compare);
  compare();
  choices.hidden = false;
})();
