/* Keep the film as the default view. Load the second view only on demand. */
(() => {
  'use strict';
  const zh = document.documentElement.lang === 'zh-Hans';
  const t = (en, cn) => zh ? cn : en;
  const svg = (parent, tag, props, value) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, val] of Object.entries(props)) node.setAttribute(key, val);
    if (value !== undefined) node.textContent = value;
    parent.append(node);
    return node;
  };
  const mean = xs => xs.reduce((a,b) => a + b, 0) / xs.length;
  const signed = n => (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n).toFixed(2);
  const fixed = n => Math.round(n*100)/100;

  function chart(panel) {
    const key = panel.dataset.study;
    const plate = key === 'fracture';
    const rows = JSON.parse(panel.dataset.observations);
    const range = panel.querySelector('.data-range');
    const base = Number(range.min);
    const readings = panel.querySelectorAll('.readings strong');
    const [minus, plus] = panel.querySelectorAll('.scrubber button');
    const details = panel.querySelector('.point-info');
    const index = panel.querySelector('.point-index');
    const graph = panel.querySelector('.data-plot');
    const line = (x1,y1,x2,y2,cls) => svg(graph,'line',{x1,y1,x2,y2,class:cls});
    const label = (x,y,str,anchor='start',cls='') =>
      svg(graph,'text',{x,y,'text-anchor':anchor,class:cls},str);
    const dot = (cx,cy,r,cls) => svg(graph,'circle',{cx,cy,r,class:cls});
    const left = 40, right = 374, top = 25, bottom = plate ? 110 : 187;
    const [xmin,xmax] = plate ? [0,2] : [.6,5.4];
    const [ymin,ymax] = plate ? [0,660] : [11,16];
    const X = x => fixed(left + (right-left) * (x-xmin) / (xmax-xmin));
    const Y = y => fixed(bottom - (bottom-top) * (y-ymin) / (ymax-ymin));
    const errorY = e => fixed(159 - 13*e);
    const series = (points,cls) => svg(graph,'polyline',{points:points.join(' '),class:cls});
    const averages = [1,2].map(i => mean(rows.map(row=>row[i])));
    const axisName = plate ? t('Force (N)', '力 (N)') :
      t('Speed (cm/s)', '速度 (cm/s)');
    label(left,14,axisName,'start','plot-axis');
    label(right,14,plate ? t('Displacement (mm)','位移 (mm)') :
      t('Trial number','试走序号'),'end','plot-axis');
    const ticks = plate ? [0,200,400,600] : [11,12,13,14,15,16];
    ticks.forEach(v=>{
      line(left,Y(v),right,Y(v),'grid-line');
      label(left-9,Y(v)+4,v,'end');
    });
    const steps = plate ? [0,.5,1,1.5,2] : rows.map(r=>r[0]);
    steps.forEach(v=>{
      label(X(v),207,v,'middle');
      line(X(v),187,X(v),192,'tick');
    });
    let offset = [0,0];
    if (plate) {
      series(rows.map(([x,,b])=>X(x)+','+Y(b)), 'trace trace-b reference-line');
      series(rows.map(([x,a])=>X(x)+','+Y(a)), 'trace trace-a');
      label(left,129,t('Difference (N)','力差 (N)'),'start','plot-axis');
      [1,0,-1,-2].forEach(v=>{
        line(left,errorY(v),right,errorY(v),v===0 ? 'zero-line' : 'grid-line');
        label(left-9,errorY(v)+4,v,'end');
      });
      series(rows.map(([x,a,b])=>X(x)+','+errorY(a-b)), 'trace trace-b residual');
    } else {
      offset = [-6,6]; // Separate the two equal speeds in the first trial.
      averages.forEach((value,j) => {
        const color = j ? 'b' : 'a';
        line(left,Y(value),right,Y(value),'mean-line mean-'+color);
        rows.forEach(row => dot(X(row[0])+offset[j],Y(row[j+1]),4.1,'dot-'+color));
      });
    }

    const cursors = [line(0,top,0,bottom,'plot-cursor')];
    if (plate) cursors.push(line(0,138,0,187,'plot-cursor'));
    const markers = [dot(0,0,5.5,'marker dot-a'),
                     dot(0,0,5.5,'marker dot-b')];
    const meanText = averages.map(n=>n.toFixed(1)).join(' / ');
    function show(i) {
      i = Math.min(rows.length-1,Math.max(0,i));
      range.value = String(i+base);
      const [x,a,b,extra] = rows[i];
      const loc = X(x);
      const n = i+1;
      const tag = plate ? t('Step','加载步') : t('Trial','试走');
      index.textContent = tag + ' ' + n + ' / ' + rows.length;
      const units = plate ? ' N' : ' cm/s';
      const precision = plate ? 2 : 3;
      const values = [plate ? x.toFixed(3)+' mm' : String(x),
                      a.toFixed(precision)+units, b.toFixed(precision)+units];
      readings.forEach((el,j)=>el.textContent=values[j]);
      if (plate) {
        const count = extra.toLocaleString('en-US');
        details.textContent = t('Difference ','力差 ') + signed(a-b) + ' N · ' +
          t(count+' vs 610,183 DOFs', '自由度 '+count+' / 610,183');
      } else {
        details.textContent = t('Dashed lines show means of ', '虚线为两组均速 ') + meanText+' cm/s';
      }
      const spoken = Array.from(readings,(el,j)=>el.parentElement.querySelector('span').textContent+' '+values[j]);
      range.setAttribute('aria-valuetext',[...spoken,details.textContent].join(', '));
      for (const cursor of cursors) {
        cursor.setAttribute('x1',loc);
        cursor.setAttribute('x2',loc);
      }
      markers.forEach((node,j)=>{
        node.setAttribute('cx',loc+offset[j]);
        node.setAttribute('cy',!j ? Y(a) : plate ? errorY(a-b) : Y(b));
      });
      minus.setAttribute('aria-disabled',String(i===0));
      plus.setAttribute('aria-disabled',String(i===rows.length-1));
      panel.dispatchEvent(new Event('studychange',{bubbles:true}));
    }
    range.addEventListener('input',()=>show(Number(range.value)-base));
    minus.addEventListener('click',()=>show(Number(range.value)-base-1));
    plus.addEventListener('click',()=>show(Number(range.value)-base+1));
    function pick(e) {
      const rect = graph.getBoundingClientRect();
      if (rect.width<=0) return;
      const px = (e.clientX-rect.left) / rect.width * 392;
      const fraction = (px-X(rows[0][0])) / (X(rows[rows.length-1][0])-X(rows[0][0]));
      show(Math.round(fraction * (rows.length-1)));
    }
    graph.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0) return;
      graph.setPointerCapture?.(e.pointerId);
      pick(e);
    });
    graph.addEventListener('pointermove',e=>{
      if (graph.hasPointerCapture?.(e.pointerId)) pick(e);
    });
    show(Number(range.value)-base);
  }

  const query=new URLSearchParams(location.search);
  const compare=location.hash==='#research' && query.get('compare')==='1';
  document.querySelectorAll('.study-stage').forEach(stage=>{
    const group = stage.querySelector('.result-switch');
    const film = stage.querySelector('.reel');
    const data = stage.querySelector('.result-panel');
    const buttons = group.querySelectorAll('button');
    const figures = data.dataset.study === 'flames';
    let ready = false, pausePlayer;
    function select(isData, initialSlide = 0) {
      if (isData) film.querySelector('video').pause();
      else pausePlayer?.();
      if (!ready && isData) {
        if (figures) pausePlayer = window.initCnfFigures(data, initialSlide);
        else chart(data);
        ready = true;
      }
      film.hidden = isData;
      data.hidden = !isData;
      stage.dispatchEvent(new Event('studychange',{bubbles:true}));
      buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===Number(isData))));
    }
    buttons.forEach((button,j)=>{
      button.addEventListener('click',()=>select(Boolean(j)));
      button.addEventListener('keydown',e=>{
        if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
        e.preventDefault();
        buttons[1-j].focus();
        select(!j);
      });
    });
    group.hidden = false;
    if (!compare && location.hash !== '#'+data.dataset.study) return;
    if (figures) {
      const id = compare ? query.get('flames')?.match(/^fig-(S?\d+)$/i)?.[1] : query.get('figure');
      if (!id) return;
      const index = Array.from(data.querySelectorAll('[data-figure]')).findIndex(item =>
        item.dataset.ids.split(' ').includes(id.toUpperCase()));
      if (index >= 0) select(true, index);
      return;
    }
    const initial = query.get(compare ? data.dataset.study : 'sample');
    if (/^\d{1,3}$/.test(initial || '')) {
      const range = data.querySelector('.data-range');
      if (Number(initial)>=Number(range.min) && Number(initial)<=Number(range.max)) {
        range.value=initial;
        select(true);
      }
    }
  });
})();
