(() => {
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const get = sel => document.querySelector(sel);
  // Pilot run in Table 1. The values are measured inductance (mH) and coil resistance (ohm).
  const pilot = [[34.239, 19.032],[28.276,31.198],[28.602,36.506],[76.112,19.644]];
  const omega = 2 * Math.PI * 3000;
  const dial = get('#capacitance');
  const choices = [...document.querySelectorAll('.samples button')];
  let selected;
  const resonantSetting = () => (1e12/(omega*omega*pilot[selected][0])).toFixed(2);
  function draw() {
    const [L,R] = pilot[selected];
    const C = Number(dial.value);
    const phi = Math.atan2(omega*L/1000 - 1e9/(omega*C),R+10);
    const degree = Math.abs(phi*180/Math.PI);
    const near = degree < .4;
    const points = [];
    for (let i=0; i<=240; i++){
      const t = 2*Math.PI*i/240;
      points.push((180+117*Math.sin(t)).toFixed(2)+' '+(140-108*Math.sin(t+phi)).toFixed(2));
    }
    get('#trace').setAttribute('d','M'+points.join('L')+'Z');
    // An X–Y ellipse alone looks identical for equal and opposite phase
    // shifts. Name the leading signal, including the small rounding residual.
    const gap=near?tr('Phase gap < 0.4°', '相位差 < 0.4°'):(phi<0?tr('Current leads by ', '电流超前 '):tr('Voltage leads by ', '电压超前 '))+degree.toFixed(1)+'°';
    get('#phase').textContent=gap;
    get('.scope svg').setAttribute('aria-label',tr('Normalized voltage against current at 3 kHz. ', '3 kHz 下归一化的电压与电流关系。')+gap);
    const direction=near?tr('At resonance', '已谐振'):phi<0?tr('Increase C ↑', '增大 C ↑'):tr('Decrease C ↓', '减小 C ↓');
    if(get('#direction').textContent!==direction)get('#direction').textContent=direction;
    get('#cap-value').textContent=C.toFixed(2)+' nF';
    dial.setAttribute('aria-valuetext',[get('#cap-value').textContent,gap,direction].join(zh?'，':', '));
  }
  function selectSample(i){
    if(i===selected)return;
    selected=i;
    choices.forEach((item,j)=>item.setAttribute('aria-pressed',String(j===i)));
    const [L,R]=pilot[i];
    get('#inductance').textContent=L.toFixed(3)+' mH';
    get('#resistance').textContent=R.toFixed(3)+' Ω';
    draw();
  }
  choices.forEach((b,i)=>b.addEventListener('click',()=>selectSample(i)));
  // The ferrite line is narrower than one screen pixel on an 85 nF scale.
  // Allow a small detent while dragging. Keyboard steps remain 0.01 nF.
  let dragging=false;
  dial.addEventListener('pointerdown',e=>{dragging=e.button===0 && e.isPrimary!==false;});
  for(const event of ['pointerup','pointercancel','lostpointercapture','blur','keydown']){
    dial.addEventListener(event,()=>{dragging=false;});
  }
  dial.addEventListener('input',()=>{
    const target=resonantSetting();
    if(dragging && Math.abs(Number(dial.value)-Number(target))<=.45)dial.value=target;
    draw();
  });
  get('#auto').addEventListener('click',()=>{
    dial.value=resonantSetting();
    draw();
  });
  // Keep the pilot and the sweep independent across a change of language.
  const prefs=location.search ? new URLSearchParams(location.search) : null;
  const targetC=prefs?.get('nf');
  const material=prefs?.get('material');
  const resumeDial=/^[0-3]$/.test(material) && /^\d{2,3}(?:\.\d{1,2})?$/.test(targetC) &&
    Number(targetC)>=30 && Number(targetC)<=115;
  if (resumeDial) dial.value=targetC;
  selectSample(resumeDial ? Number(material) : 1);
  get('.instrument').hidden=false;

  // Course report Tables 3 and 4. Keep one copy of the data, legible without
  // scripting. The table reports signed changes, the plots report magnitudes.
  const tables = [...document.querySelectorAll('.tables table')];
  const data = tables.map(table => Array.from(table.tBodies[0].rows, row =>
    Array.from(row.cells, cell => Math.abs(Number(cell.textContent.replace('−','-'))))));
  const names = tables.map(table => table.caption.textContent);
  const frequency = get('#frequency');

  // Presentation, appendix slide 54. Each row is [C (nF), L (mH)] for
  // the empty coil and for aluminum alloy at the same drive frequency.
  // Convert the capacitor box's recorded µF to nF. Retain the displayed
  // inductances (three decimal places) rather than the pilot readings.
  const log = [
    [[767,  33.025], [907,   27.928]],
    [[338,  33.307], [403,   27.935]],
    [[189,  33.506], [227,   27.896]],
    [[119.8,33.830], [144.1, 28.125]],
    [[82.2, 34.239], [99.5,  28.286]],
    [[59.5, 34.753], [72.2,  28.639]]
  ];
  const fixed = get('#fixed-reference');
  const row=prefs?.get('row'), amount=prefs?.get('quantity');
  if (/^[1-6]$/.test(row)) frequency.value=String(Number(row)-1);
  if (/^[1-3]$/.test(amount)) get('input[name="quantity"][value="'+amount+'"]').checked=true;
  if (prefs?.get('fixed')==='1') {
    fixed.checked=true;
    get('#reference-check').open=true;
  }
  if (prefs?.get('correct')==='1') {
    get('#core-correct').checked=true;
    get('#core-readings').open=true;
  }
  function compareReference() {
    const i = Number(frequency.value);
    const j = fixed.checked ? 0 : i;
    const [emptyC,emptyL] = log[j][0];
    const [alloyC,alloyL] = log[i][1];
    const at = data[0][i][0].toFixed(1);
    get('#empty-f').textContent = data[0][j][0].toFixed(1);
    get('#empty-c').textContent = String(emptyC);
    get('#empty-l').textContent = emptyL.toFixed(3);
    get('#alloy-f').textContent = at;
    get('#alloy-c').textContent = String(alloyC);
    get('#alloy-l').textContent = alloyL.toFixed(3);
    const drift = (log[i][0][1]-log[0][0][1]).toFixed(3);
    const delta = (emptyL-alloyL).toFixed(3);
    get('#reference-check').classList.toggle('mismatch',i!==j);
    get('#baseline-delta').textContent = (i===j ? tr('Measured', '实测') : tr('Mismatched', '基准频率不匹配'))+' ΔL = −'+delta+' mH';
    get('#baseline-effect').textContent = i===0
      ? tr('Both references agree at 1.0 kHz. Move the frequency slider up to see them diverge.', '在 1.0 kHz 下，两种基准相同。调高频率可以看到两者的差异。')
      : fixed.checked
        ? tr('Using the 1.0 kHz reading at ', '在 ')+at+tr(' kHz understates the drop by ', ' kHz 下沿用 1.0 kHz 的读数，会把降幅低估 ')+drift+tr(' mH.', ' mH。')
        : tr('At ', '在 ')+at+tr(' kHz, even the empty coil reads ', ' kHz 下，空线圈的电感也比 1.0 kHz 时高 ')+drift+tr(' mH higher than at 1.0 kHz.', ' mH。');
  }
  fixed.addEventListener('change',compareReference);
  const X = k=>38+59*k;
  const series = [{node:get('#L'),ticks:[4.5,5,5.5,6,6.5],col:1},{node:get('#R'),ticks:[5,10,15,20],col:2}];
  let gesture;
  function plot({node,ticks,col}) {
    const Y = val=>158-140*(val-ticks[0])/(ticks[ticks.length-1]-ticks[0]);
    let s='';
    ticks.forEach(v=>{
      s+='<path stroke="#d9e2e6" d="M38 '+Y(v)+'H333"/><text text-anchor="end" x="30" y="'+(Y(v)+4)+'">'+v+'</text>';
    });
    data[0].forEach(([f],i)=>{
      s+='<text text-anchor="middle" x="'+X(i)+'" y="179">'+f.toFixed(1)+'</text>';
    });
    s+='<text text-anchor="middle" x="186" y="196">Frequency (kHz)</text>';
    s+='<path class="probe" stroke="#587287" stroke-dasharray="3 4" fill="none" d="M0 16V163"/>';
    data.forEach((rows,j)=>{
      const color=j?'var(--br)':'var(--al)';
      const path=rows.map((row,i)=>X(i)+' '+Y(row[col])).join('L');
      s+='<path d="M'+path+'" fill="none" stroke="'+color+'" stroke-width="2"/>';
      rows.forEach((row,i)=>{
        let x=X(i),y=Y(row[col]);
        s+='<g transform="translate('+x+' '+y+')" fill="'+color+'" stroke="#fff">';
        s+=j?'<rect x="-4" y="-4" width="8" height="8" rx="1"/>':'<circle r="4.5"/>';
        s+='<circle class="point-'+i+'" r="7.5" fill="none" stroke="'+color+'" stroke-width="1.6" visibility="hidden"/></g>';
      });
    });
    node.innerHTML=s;
    function pick(e){
      const m=node.getScreenCTM();
      if(!m)return;
      const pt=node.createSVGPoint();
      pt.x=e.clientX; pt.y=e.clientY;
      const index=Math.min(data[0].length-1,Math.max(0,Math.round((pt.matrixTransform(m.inverse()).x-38)/59)));
      if(index===Number(frequency.value))return;
      frequency.value=index;
      frequency.dispatchEvent(new Event('input', {bubbles:true}));
    }
    // A vertical scroll can start on either chart. Commit a touch only
    // after a tap or a deliberate horizontal drag.
    node.addEventListener('pointerdown',e=>{
      if(e.button!==0 || e.isPrimary===false){gesture=null;return;}
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,tracking:e.pointerType!=='touch'};
      node.setPointerCapture(e.pointerId);
      if(gesture.tracking)pick(e);
    });
    node.addEventListener('pointermove',e=>{
      if(gesture?.id!==e.pointerId)return;
      if(!gesture.tracking){
        const dx=Math.abs(e.clientX-gesture.x), dy=Math.abs(e.clientY-gesture.y);
        if(Math.max(dx,dy)<7)return;
        if(dy>=dx){gesture=null;return;}
        gesture.tracking=true;
      }
      pick(e);
    });
    node.addEventListener('pointerup',e=>{
      if(gesture?.id!==e.pointerId)return;
      if(gesture.tracking || Math.abs(e.clientY-gesture.y)<7)pick(e);
      gesture=null;
    });
    for(const kind of ['pointercancel','lostpointercapture']){
      node.addEventListener(kind,e=>{if(gesture?.id===e.pointerId)gesture=null;});
    }
  }
  function read(){
    const i=Number(frequency.value);
    compareReference();
    const f=data[0][i][0].toFixed(1)+' kHz';
    get('#frequency-value').textContent=f;
    frequency.setAttribute('aria-valuetext',f);
    get('#comparison-frequency').textContent=f;
    get('#gap-L').textContent=(data[0][i][1]-data[1][i][1]).toFixed(2)+' mH';
    get('#gap-R').textContent=(data[1][i][2]-data[0][i][2]).toFixed(1)+' Ω';
    series.forEach(({node})=>{
      node.querySelector('.probe').setAttribute('transform','translate('+X(i)+' 0)');
      node.querySelectorAll('[class^="point-"]').forEach(el=>el.setAttribute('visibility',el.classList.contains('point-'+i)?'visible':'hidden'));
    });
    get('.results').innerHTML=data.map((rows,j)=>{
      const [,L,R,sigma]=rows[i];
      Array.from(tables[j].tBodies[0].rows).forEach((row,n)=>row.classList.toggle('picked',n===i));
      return '<div><b>'+names[j]+'</b><span>−'+L.toFixed(2)+' mH · +'+R.toFixed(1)+' Ω · '+sigma.toFixed(1)+' MS/m</span></div>';
    }).join('');
  }
  series.forEach(plot);
  frequency.addEventListener('input',read);
  read();
  get('.measurement').hidden=false;
  function revealReference() {
    if (location.hash!=='#baseline') return;
    get('#reference-check').open=true;
    frequency.focus({preventScroll:true});
    get('#baseline').scrollIntoView({block:'start',behavior:'instant'});
  }
  window.addEventListener('hashchange',revealReference);
  revealReference();
})();
