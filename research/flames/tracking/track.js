(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const points = [
    [96, 59.031, 1.949, 318.13, 319.15, 230.95, 381.23, 419.26, 369.65],
    [99, 58.822, 1.892, 320.39, 319.26, 236.61, 379.82, 420.95, 369.65],
    [102, 57.655, 1.98, 322.98, 320.12, 237.32, 388.31, 422.63, 369.09],
    [105, 58.406, 1.952, 320.86, 319.42, 235.91, 380.53, 418.42, 370.21],
    [108, 58.539, 1.95, 320.44, 319.26, 234.49, 380.53, 418.42, 370.21],
    [111, 57.021, 1.965, 321.66, 319.17, 235.2, 380.53, 413.65, 373.58],
    [114, 54.986, 1.948, 320.81, 319.47, 240.15, 383.36, 412.53, 376.1],
    [117, 53.049, 1.971, 320.92, 319.47, 239.44, 388.31, 409.16, 378.35],
    [120, 50.654, 2.039, 322.48, 319.7, 242.27, 389.72, 407.48, 385.08],
    [123, 49.558, 2.0, 321.48, 319.47, 244.39, 391.14, 406.92, 386.21],
    [126, 47.985, 1.99, 321.49, 319.53, 249.34, 395.38, 406.92, 385.36],
    [129, 50.563, 1.981, 320.86, 319.45, 242.27, 390.43, 407.48, 384.24],
    [132, 50.178, 2.041, 320.62, 319.45, 240.15, 396.79, 409.72, 383.68],
    [135, 50.851, 2.068, 320.95, 319.56, 240.5, 397.5, 412.81, 382.0],
    [138, 51.318, 1.998, 320.6, 319.42, 242.0, 393.0, 410.84, 380.87],
    [141, 48.354, 2.019, 321.09, 319.56, 244.5, 395.0, 406.63, 388.17],
    [144, 46.722, 1.929, 320.44, 319.21, 245.0, 392.0, 397.94, 390.41],
    [147, 46.624, 1.979, 320.83, 318.94, 244.0, 391.0, 396.81, 391.26],
    [150, 46.099, 1.943, 320.41, 319.4, 243.0, 391.5, 392.88, 391.54],
    [153, 45.621, 1.921, 320.48, 319.4, 243.0, 391.5, 389.8, 390.98],
    [156, 46.053, 1.953, 320.97, 319.42, 240.0, 391.5, 388.96, 390.98],
    [159, 44.425, 1.914, 320.88, 319.42, 244.5, 387.5, 386.43, 396.03],
    [162, 42.491, 1.919, 320.68, 319.38, 246.5, 391.5, 384.47, 397.71],
    [165, 39.593, 1.92, 320.54, 319.41, 253.5, 399.5, 384.18, 397.43],
    [168, 38.29, 1.958, 320.38, 319.41, 256.5, 402.0, 383.34, 397.71],
    [171, 37.074, 1.835, 320.54, 319.41, 268.0, 402.5, 383.36, 389.73],
    [174, 39.195, 1.822, 321.33, 319.41, 263.5, 400.0, 385.6, 389.17],
    [177, 38.858, 1.833, 321.33, 319.1, 266.5, 400.5, 388.41, 389.17],
    [180, 38.718, 1.866, 322.12, 319.57, 269.0, 402.5, 390.65, 388.61],
    [183, 38.573, 1.906, 323.53, 319.26, 269.5, 401.5, 390.09, 388.61],
    [186, 40.55, 1.853, 321.96, 318.78, 267.5, 399.5, 393.46, 385.24],
    [189, 40.188, 1.889, 322.59, 318.78, 263.5, 396.5, 390.09, 390.86],
    [192, 35.161, 1.862, 322.59, 319.1, 268.0, 400.0, 379.43, 396.47],
    [195, 36.751, 1.87, 323.53, 319.73, 267.5, 397.0, 381.67, 395.35],
    [198, 36.39, 1.912, 324.32, 319.73, 268.5, 399.0, 381.67, 394.22],
    [201, 33.314, 1.922, 324.16, 319.73, 270.5, 402.0, 375.5, 397.59],
    [204, 34.685, 1.899, 324.16, 319.73, 272.5, 399.5, 379.99, 395.35],
    [207, 34.702, 1.855, 324.16, 319.73, 277.5, 400.0, 382.23, 390.86],
    [210, 34.033, 1.882, 324.16, 319.73, 275.5, 401.5, 379.99, 393.1],
    [213, 32.109, 1.787, 323.85, 320.04, 274.5, 398.5, 368.2, 391.98],
    [216, 33.552, 1.792, 323.69, 320.04, 273.0, 397.0, 370.44, 390.86],
    [219, 31.519, 1.819, 323.38, 320.04, 275.5, 401.0, 368.2, 391.98],
    [222, 29.794, 1.83, 323.3, 320.0, 283.0, 396.5, 369.32, 394.22],
    [225, 27.15, 1.91, 321.72, 320.0, 286.5, 397.5, 366.52, 398.72],
    [228, 26.848, 1.865, 320.23, 319.84, 290.5, 398.0, 368.76, 395.91],
    [231, 27.701, 1.825, 318.75, 319.93, 292.5, 397.5, 372.69, 394.22],
    [234, 31.211, 1.847, 320.34, 320.29, 279.0, 392.0, 366.52, 393.1],
    [237, 30.316, 1.896, 320.52, 320.11, 280.5, 395.5, 367.64, 393.66],
    [255, null, null]
  ];
  const root = document.getElementById('tracking');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const imgs = root.querySelectorAll('.tr-images img');
  const slider = $('input[type=range]'), checkbox = $('input[type=checkbox]');
  const chart = $('.tr-chart'), play = $('.tr-play'), hint = $('.tr-hint');
  const hintText = hint.textContent;
  let index = 0, timer;
  const sx = n => 38 + (n - 96) * 398 / 159;
  const sy = a => 160 - (a - 20) * 3.48;
  const measured = points.slice(0, -1);
  const attr = (node, values) => Object.entries(values).forEach(([key, value]) => node.setAttribute(key, value));
  function draw(group, tag, attributes, label) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    attr(node, attributes);
    if (label) node.textContent = label;
    group.appendChild(node);
  }
  const grid = $('.tr-gridlines');
  for (const a of [20, 30, 40, 50, 60]) {
    draw(grid, 'path', {d: 'M38 '+sy(a)+'H436', stroke:'#dae2e9'});
    draw(grid, 'text', {x:28,y:sy(a)+5,'text-anchor':'end'}, a+'°');
  }
  for (const n of [96, 132, 168, 204, 237, 255]) {
    draw(grid, 'text', {x:sx(n),y:185,'text-anchor':'middle'}, String(n));
  }
  attr($('.tr-line'), {d:measured.map(([n,a],i)=>(i?'L':'M')+sx(n)+' '+sy(a)).join(' ')});
  for (const [n,a] of measured) draw($('.tr-samples'),'circle',{cx:sx(n),cy:sy(a),r:1.95});
  function update(i) {
    imgs[index].hidden = true;
    index = i;
    imgs[i].hidden = false;
    const [n, a, ratio, x, y, lx, ly, rx, ry] = points[i];
    const blank = a === null;
    slider.value = i;
    attr(slider, {'aria-valuetext':zh?'第 '+n+' 帧'+(blank?'，火焰帽已不可见':'，半角 '+a.toFixed(1)+'°'):'Frame '+n+(blank?', no visible cap':', half-angle '+a.toFixed(1)+' degrees')});
    $('.tr-f').textContent = n;
    $('.tr-index').textContent = n+' / 255';
    $('.tr-theta').textContent = blank ? '—' : a.toFixed(1)+'°';
    $('.tr-ratio').textContent = blank ? '—' : ratio.toFixed(2);
    hint.textContent = blank ? tr('No cap is visible in frame 255, so neither quantity can be measured.', '第 255 帧已看不到火焰帽，无法测出半角和半径比。') : hintText;
    attr($('.tr-rule'),{d:'M'+sx(n)+' 12V161'});
    $('.tr-point').style.display = blank ? 'none' : '';
    $('.tr-layer').style.display = blank || !checkbox.checked ? 'none' : '';
    checkbox.disabled = blank;
    if (blank) return;
    attr($('.tr-point'),{cx:sx(n), cy:sy(a)});
    attr($('.tr-o'),{cx:x,cy:y});
    attr($('.tr-l'),{cx:lx,cy:ly});
    attr($('.tr-r'),{cx:rx,cy:ry});
    attr($('.tr-angle'),{d:'M'+lx+' '+ly+'L'+x+' '+y+'L'+rx+' '+ry+'Z'});
    const axis = Math.atan2(ry-ly,rx-lx)+Math.PI/2;
    const polar = (r,t) => (x+r*Math.cos(t))+' '+(y+r*Math.sin(t));
    attr($('.tr-axis'),{d:'M'+x+' '+y+'L'+polar(118,axis)});
    attr($('.tr-arc'),{d:'M'+polar(32,axis)+'A32 32 0 0 0 '+polar(32,axis-a*Math.PI/180)});
  }
  function playback(active) {
    clearInterval(timer);
    timer = undefined;
    if (active) {
      if (index === 48) update(0);
      timer = setInterval(() => { update(index+1); if(index===48) playback(false); },135);
    }
    const action = active ? tr('Pause frames', '暂停逐帧播放') : tr('Play frames', '逐帧播放');
    attr(play,{'aria-label':action,title:action});
    attr(play.querySelector('path'),{d:active?'M4 2H8V16H4ZM11 2H15V16H11Z':'M4 2 16 9 4 16Z'});
  }
  play.addEventListener('click', () => playback(!timer));
  checkbox.addEventListener('change', () => update(index));
  slider.addEventListener('input', () => { playback(false); update(Number(slider.value)); });
  function seek(e) {
    const x = new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.getScreenCTM().inverse()).x;
    const nearest = points.reduce((best,p,i) => Math.abs(sx(p[0])-x)<Math.abs(sx(points[best][0])-x)?i:best,0);
    update(nearest);
  }
  chart.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    playback(false);
    chart.setPointerCapture(e.pointerId);
    seek(e);
  });
  chart.addEventListener('pointermove',e=>{ if(chart.hasPointerCapture(e.pointerId)) seek(e); });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) playback(false); });
  const start=typeof location!=='undefined' && location.hash==='#tracking' && location.search
    ? new URLSearchParams(location.search).get('trace') : null;
  update(/^\d{1,2}$/.test(start) && +start<points.length ? Number(start) : 0);
})();
