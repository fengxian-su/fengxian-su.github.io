// Show the two bar directions from each photograph in two bases. Lengths
// and the position of the hinge on the page carry no experimental meaning.
(() => {
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const group = document.querySelector('.fold-study');
  const poses = [...document.querySelectorAll('.switcher [data-pins]')];
  if (!group || poses.length !== 3) return;
  const plots = group.querySelector('.fold-plots');
  const svg = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    return el;
  };
  const caption = (angle, key) => {
    const deg = Math.round(angle * 180 / Math.PI);
    if (zh) {
      const direction = deg === 0 ? '' : deg > 0 ? '向下' : '向上';
      return (key === '弯折' ? direction + key : key + direction) + ' ' + Math.abs(deg) + '°';
    }
    return key + ' ' + Math.abs(deg) + '°' + (deg === 0 ? '' : deg > 0 ? ' down' : ' up');
  };
  const panels = poses.map(pose => {
    const [x0,y0,x1,y1,x2,y2] = pose.dataset.pins.split(' ').map(Number);
    const a = Math.atan2(y1-y0,x1-x0);
    const b = Math.atan2(y2-y1,x2-x1);
    const figure = document.createElement('figure');
    const label = document.createElement('figcaption');
    label.textContent = pose.textContent.trim();
    const drawing=svg('svg',{viewBox:'0 0 254 190','aria-hidden':'true'});
    const result=document.createElement('span');
    figure.append(label,drawing,result);
    plots.append(figure);
    return align => {
      const angle=align ? a : 0;
      const point=(theta,r)=>[127+r*Math.cos(theta-angle),95+r*Math.sin(theta-angle)];
      const [x,y]=point(a,-90), [u,v]=point(b,90);
      const pin=(cx,cy)=>svg('circle',{cx,cy,r:5.4});
      drawing.replaceChildren(
        svg('line',{class:'rule',x1:13,y1:95,x2:241,y2:95}),
        svg('line',{class:'near',x1:x,y1:y,x2:127,y2:95}),
        svg('line',{class:'far',x1:127,y1:95,x2:u,y2:v}),
        pin(x,y),pin(127,95),pin(u,v));
      result.textContent=align ? caption(b-a,tr('Bend', '弯折')) : caption(b,tr('Tip', '翼尖'));
    };
  });
  function draw() {
    const align=group.querySelector('input:checked').value==='bar';
    for (const render of panels) render(align);
  }
  group.addEventListener('change',draw);
  draw();
  group.hidden=false;
})();
