// Orthographic viewer for the original assembly. A software depth buffer keeps
// the model interactive on browsers without WebGL. Draw only on user input.
(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  // The patent drawing remains available if the mesh fails to load or
  // this browser cannot open a canvas.
  const canvas = document.querySelector('#cad');
  const ctx = canvas.getContext?.('2d');
  if (!ctx || typeof walkerMesh==='undefined') return;
  const radians = Math.PI / 180;
  const palette = [[46,120,187], [201,214,225], [205,138,54], [81,96,116], [139,155,172], [45,61,83]];
  function decode(base64, Type) {
    return new Type(Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer);
  }
  const pieces = walkerMesh.map(([group, side, points, indices]) => ({
    group, side, points: decode(points, Int16Array), indices: decode(indices, Uint16Array)
  }));
  const heightShift = [0,-10,17,0,16,0], sideShift = [0,50,63,0,44,28];

  function render(ctx, width, height, yaw, pitch, separation) {
    const pixels = ctx.createImageData(width,height);
    const rgba = pixels.data;
    const depth = new Float32Array(width * height).fill(-Infinity);
    const cy = Math.cos(yaw*radians), sy = Math.sin(yaw*radians);
    const cp = Math.cos(pitch*radians), sp = Math.sin(pitch*radians);
    const meshes = [];
    let xmin=Infinity, xmax=-Infinity, ymin=Infinity, ymax=-Infinity;
    for (const {group, side, points, indices} of pieces) {
      const v = new Float32Array(points.length);
      for (let i = 0; i < points.length; i += 3) {
        const x = points[i+2] / 10;
        const y = points[i+1] / 10 + separation * heightShift[group];
        const z = -(points[i] / 10 + separation * side * sideShift[group]);
        const z1 = z*cy - x*sy;
        v[i] = x*cy + z*sy;
        v[i+1] = cp*y - sp*z1;
        v[i+2] = z1*cp + sp*y;
        xmin=Math.min(v[i],xmin); xmax=Math.max(v[i],xmax);
        ymin=Math.min(v[i+1],ymin); ymax=Math.max(v[i+1],ymax);
      }
      meshes.push({group, v, indices});
    }
    const scale = Math.min(width/(xmax-xmin),height/(ymax-ymin))*.88;
    const x0 = (width - scale*(xmax+xmin))/2, y0 = (height + scale*(ymax+ymin))/2;
    for (const {group, v, indices} of meshes) {
      const tint = palette[group];
      for (let i=0;i<v.length;i+=3) {
        v[i] = x0 + scale*v[i];
        v[i+1] = y0 - scale*v[i+1];
        v[i+2] *= scale;
      }
      for (let i = 0; i < indices.length; i += 3) {
        const a=indices[i]*3, b=indices[i+1]*3, c=indices[i+2]*3;
        const ax=v[a], ay=v[a+1], az=v[a+2];
        const bx=v[b]-ax, by=v[b+1]-ay, bz=v[b+2]-az;
        const cx=v[c]-ax, cy2=v[c+1]-ay, cz=v[c+2]-az;
        const det = bx*cy2 - by*cx;
        if (Math.abs(det)<.0001) continue;
        const nx = by*cz-bz*cy2, ny = bz*cx-bx*cz;
        const light = (-.35*nx-.78*ny+.51*det)*Math.sign(det)/Math.hypot(nx,ny,det);
        const intensity = .70+.44*light;
        const red = tint[0]*intensity, green = tint[1]*intensity, blue = tint[2]*intensity;
        const left = Math.ceil(ax+Math.min(0,bx,cx)), right = Math.floor(ax+Math.max(0,bx,cx));
        const top = Math.ceil(ay+Math.min(0,by,cy2)), bottom = Math.floor(ay+Math.max(0,by,cy2));
        for (let y=top; y<=bottom; y++) {
          for (let x=left, p=y*width+x; x<=right; x++, p++) {
            const u=((x-ax)*cy2-(y-ay)*cx)/det;
            if (u<-.00001 || u>1.00001) continue;
            const w=((y-ay)*bx-(x-ax)*by)/det;
            if (w<-.00001 || u+w>1.00001) continue;
            const z=az+bz*u+cz*w;
            if (z<=depth[p]) continue;
            depth[p]=z;
            const j=p*4;
            rgba[j]=red; rgba[j+1]=green; rgba[j+2]=blue; rgba[j+3]=255;
          }
        }
      }
    }
    // Give near silhouettes and occluding edges a fine technical outline.
    const edge = scale*3;
    for (let i=width; i<depth.length-width; i++) {
      const z=depth[i];
      if (z === -Infinity) continue;
      if (z-Math.min(depth[i+1],depth[i-1],depth[i-width],depth[i+width])>edge) {
        const j=i*4;
        rgba[j]*=.56; rgba[j+1]*=.63; rgba[j+2]*=.69;
      }
    }
    ctx.putImageData(pixels,0,0);
  }

  const slider=document.querySelector('#separation');
  const views=document.querySelectorAll('[data-yaw]');
  const home=document.querySelector('#restore-view');
  const stage=document.querySelector('#model-stage');
  let yaw=-32, pitch=19, frame=0, drag=null;
  function describeParts() {
    const amount=Number(slider.value);
    slider.setAttribute('aria-valuetext',amount===0?tr('Assembled', '已装配'):amount===100?tr('Fully separated', '完全展开'):amount+tr('% separated', '% 展开'));
  }
  function reflect() {
    views.forEach(b=>b.setAttribute('aria-pressed',Math.abs(yaw-Number(b.dataset.yaw))<.01 && Math.abs(pitch-Number(b.dataset.pitch))<.01));
    describeParts();
  }
  // The homepage can link to the chosen assembly view. Publish only committed
  // changes, never intermediate frames, and leave the page's history alone.
  function commit() {
    reflect();
    const query='yaw='+Math.round(yaw)+'&pitch='+Math.round(pitch)+'&split='+slider.value;
    if (stage.getAttribute('data-assembly')!==query) stage.setAttribute('data-assembly',query);
  }
  function restore() {
    // A restored homepage dialog loads lab.html directly. The long article
    // uses its own fragment so links to other sections start unchanged.
    if (location.hash!=='#model-stage' && !location.pathname.endsWith('/lab.html')) return;
    const q=new URLSearchParams(location.search);
    const values=['yaw','pitch','split'].map(key=>{
      const parts=q.getAll(key);
      return parts.length===1 && /^-?\d{1,3}$/.test(parts[0]) ? Number(parts[0]) : NaN;
    });
    const [azimuth,tilt,split]=values;
    if (!values.every(Number.isInteger) || Math.abs(azimuth)>180 || Math.abs(tilt)>90 || split<0 || split>100) return;
    yaw=azimuth; pitch=tilt; slider.value=split;
    return true;
  }
  function schedule() {
    if (frame) return;
    frame=requestAnimationFrame(() => {
      frame=0;
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      const width=Math.min(1360,Math.round(canvas.clientWidth*(drag ? 1.1 : 2)));
      const height=Math.round(width*canvas.clientHeight/canvas.clientWidth);
      if (canvas.width!==width || canvas.height!==height) {
        canvas.width=width; canvas.height=height;
      }
      render(ctx,width,height,yaw,pitch,Number(slider.value)/100);
    });
  }
  function move(a,b) {
    yaw=((a+540)%360+360)%360-180; pitch=Math.max(-90,Math.min(90,b)); schedule();
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button!==0 || !e.isPrimary || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:yaw,b:pitch};
  });
  canvas.addEventListener('pointermove',e => {
    if (!drag || drag.id!==e.pointerId || !canvas.hasPointerCapture(e.pointerId) || !canvas.clientWidth || !canvas.clientHeight) return;
    move(drag.a+220*(e.clientX-drag.x)/canvas.clientWidth,drag.b+160*(e.clientY-drag.y)/canvas.clientHeight);
  });
  function finish(e) {
    if(!drag || e.pointerId!==drag.id) return;
    const {a,b}=drag;
    drag=null;
    if(e.type==='pointercancel') {yaw=a; pitch=b;}
    if(yaw!==a || pitch!==b) commit();
    schedule();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,finish);
  canvas.addEventListener('keydown',e => {
    if(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || drag)return;
    const delta={ArrowRight:[10,0],ArrowLeft:[-10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
    if (!delta) return;
    e.preventDefault(); move(yaw+delta[0],pitch+delta[1]); commit();
  });
  views.forEach(b=>b.addEventListener('click',()=>{move(Number(b.dataset.yaw),Number(b.dataset.pitch));commit();}));
  home.addEventListener('click',()=>{slider.value=0;move(-32,19);commit();});
  slider.addEventListener('input',()=>{describeParts();schedule();});
  slider.addEventListener('change',commit);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(canvas);
  else window.addEventListener('resize',schedule);
  if (restore()) commit();
  else reflect();
  stage.hidden=false;
  stage.classList.add('interactive');
  schedule();
})();
