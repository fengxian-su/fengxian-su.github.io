// Every photo remains a link, and all five prototypes are visible without scripting.
(() => {
  const find = (sel, root=document) => root.querySelector(sel);
  const list = (sel, root=document) => [...root.querySelectorAll(sel)];
  const gallery = find('.gallery');
  const main = find('.feature a');
  const thumbs = list('.thumbs a');
  const switcher = find('.switcher');
  const controls = list('button',switcher);
  const devices = list('.device');
  let current = 0, product = 0;
  const modulo = (i,n) => (i+n)%n;
  function keyboard(root,change){
    root.addEventListener('keydown', event => {
      const n = event.key==='ArrowLeft' ? -1 : event.key==='ArrowRight' ? 1 : 0;
      if (n && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        change(n,event);
      }
    });
  }
  function swipe(root,change){
    let start=null;
    root.addEventListener('touchstart',e=>{
      start=!e.target.closest?.('.inspect') && e.touches.length===1 && (window.visualViewport?.scale ?? 1)<=1
        ? e.touches[0] : null;
    },{passive:true});
    root.addEventListener('touchcancel',()=>{start=null});
    root.addEventListener('touchend',e=>{
      const from=start;
      start=null;
      const to=e.changedTouches[0];
      if(!from || !to || e.touches.length || from.identifier!==to.identifier || (window.visualViewport?.scale ?? 1)>1) return;
      const dx=to.clientX-from.clientX;
      const dy=to.clientY-from.clientY;
      if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)*1.5) {
        if(e.cancelable)e.preventDefault();
        change(dx<0 ? 1 : -1);
      }
    },{passive:false});
  }
  function intercept(link,action){
    link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      action();
    });
  }
  function show(i) {
    current = modulo(i,thumbs.length);
    const source = thumbs[current];
    const img = find('img',main);
    img.src=source.href;
    img.alt=find('img',source).alt;
    main.href=source.href;
    find('.caption',gallery).textContent=source.dataset.caption;
    find('.count',gallery).textContent=(current+1)+' / '+thumbs.length;
    thumbs.forEach((a,j)=>a.setAttribute('aria-current',String(current===j)));
  }
  thumbs.forEach((a,i)=>intercept(a,()=>show(i)));
  list('[data-by]',gallery).forEach(btn=>btn.addEventListener('click',()=>show(current+Number(btn.dataset.by))));
  keyboard(gallery,(n,e)=>{
    show(current+n);
    if(e.target.closest('.thumbs'))thumbs[current].focus();
  });
  swipe(main,n=>show(current+n));
  const expe=location.search ? new URLSearchParams(location.search).get('expe') : null;
  show(/^[1-9]$/.test(expe) && +expe<=thumbs.length ? +expe-1 : 0);
  find('.gallery-controls').hidden=false;
  function switchDevice(i) {
    product=modulo(i,devices.length);
    controls.forEach((b,j)=>{
      b.setAttribute('aria-pressed',String(j===product));
      devices[j].hidden=product!==j;
    });
  }
  switcher.hidden=false;
  controls.forEach((b,i)=>b.addEventListener('click',()=>switchDevice(i)));
  keyboard(switcher,n=>{
    switchDevice(product+n);
    controls[product].focus();
  });
  switchDevice(0);
  gallery.addEventListener('photochange', e=>show(e.detail.index));
  find('.devices').addEventListener('photochange', e=>switchDevice(e.detail.index));
  swipe(find('.devices'),n=>switchDevice(product+n));

  // The two faces were photographed at right angles. Only reframe the
  // inline photo. Keep the five-photo viewer and the original image intact.
  const parts=list('.inspect input[name="part"]');
  const notes=list('.part-notes [data-part]');
  function inspect() {
    const part=parts.find(input=>input.checked)?.value;
    if (!notes.some(note=>note.dataset.part===part)) return;
    find('.device-stage.personal').dataset.part=part;
    notes.forEach(note=>note.hidden=note.dataset.part!==part);
  }
  if (parts.length) {
    parts.forEach(input=>input.addEventListener('change',inspect));
    inspect();
    find('.inspect').hidden=false;
  }

  // The two field photos also appear in the opening gallery. Keep this
  // comparison local and return to the line that opened it, even after a swipe.
  const viewer=find('.viewer');
  if (viewer?.showModal) {
    let citation=null;
    for (const link of list('#field-test a[data-view]')) {
      link.addEventListener('click', e=>{
        if (e.defaultPrevented && viewer.open) citation=link;
      });
    }
    viewer.addEventListener('close',()=>{
      if (viewer.open || !citation) return;
      citation.focus({preventScroll:true});
      citation=null;
    });
  }

  // Report citations and the campus film link to a particular prototype or study.
  function revealEvidence() {
    const id=location.hash.slice(1);
    if (!id) return;
    const detail=notes.find(note=>note.id===id);
    const input=detail && parts.find(option=>option.value===detail.dataset.part);
    if (input) {
      switchDevice(0);
      input.checked=true;
      inspect();
      input.focus({preventScroll:true});
      devices[0].scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    const choice=devices.findIndex(device=>device.id===id);
    if(choice>=0) {
      switchDevice(choice);
      controls[choice].focus({preventScroll:true});
      switcher.scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    if(id!=='ratings' && id!=='teardown')return;
    const panel=document.getElementById(id);
    panel.open=true;
    find('summary', panel).focus({preventScroll:true});
    panel.scrollIntoView({block:'start',behavior:'instant'});
  }
  window.addEventListener('hashchange',revealEvidence);
  const refs=list('.reports a, .film-row a[href^="#device-"]').concat(list('.opening-copy a[data-detail]'));
  refs.forEach(link=>link.addEventListener('click', e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented||link.hash!==location.hash)return;
    e.preventDefault();
    revealEvidence();
  }));
  revealEvidence();
})();
