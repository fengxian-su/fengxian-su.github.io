// A link from the sheet movie should reveal the same time in both grids.
// Native radios remain functional even if the other interactives are unavailable.
(() => {
  const group = document.querySelector('.path-check');
  if (!group) return;
  const inputs = Array.from(group.querySelectorAll('input[name="path-time"]'));
  const hashFor = input => '#' + input.getAttribute('aria-controls');
  const reveal = () => {
    const input = inputs.find(item=>hashFor(item)===location.hash);
    if (!input) return;
    input.checked = true;
    requestAnimationFrame(()=>{
      if (location.hash !== hashFor(input) || !input.checked || document.querySelector('dialog[open]')) return;
      input.focus({preventScroll:true});
      document.getElementById('path-check').scrollIntoView({block:'start',behavior:'instant'});
    });
  };
  inputs.forEach(input=>input.addEventListener('change',()=>{
    if (input.checked && location.hash !== hashFor(input)) history.replaceState(history.state,'',hashFor(input));
  }));
  window.addEventListener('hashchange',reveal);
  reveal();
})();

(() => {
  const flower = document.querySelector('.ccd');
  if (!flower?.demo) return;
  const grid = flower.querySelector('.ccd-main');
  const reset = () => flower.demo.at(...flower.dataset.at.split(' ').map(Number));
  // Match the solver's admissible region, including the rounded endpoints.
  const values = new URLSearchParams(location.search);
  const point = ['cx','cy'].map(k=>values.getAll(k).length===1?values.get(k):null);
  if (point.every((v,i)=>/^\d(?:\.\d{1,5})?$/.test(v)
      && Number(v)>=flower.demo.reach-1e-8 && Number(v)<=flower.demo.grid[i]-flower.demo.reach+1e-8)) {
    flower.demo.at(...point.map(Number));
    flower.classList.add('is-used');
  }
  grid.setAttribute('tabindex','0');
  grid.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown ArrowRight ArrowLeft Home');
  grid.addEventListener('keydown', e=>{
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const shift = {ArrowUp:[0,1], ArrowDown:[0,-1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[e.key];
    if (e.key === 'Home') {e.preventDefault(); reset(); return;}
    if (!shift) return;
    e.preventDefault();
    flower.classList.add('is-used');
    const [x,y] = flower.demo.centre();
    flower.demo.at(x+shift[0]*.16, y+shift[1]*.16);
  });
  document.querySelector('[data-reset-grid]')?.addEventListener('click',reset);
})();

(() => {
  const phase = document.querySelector('.pfa');
  if (!phase) return;
  const loader = document.querySelector('#load-phase');
  const guide = document.querySelector('#phase-guide');
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['slow-2g','2g'].includes(connection?.effectiveType);
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const fullDescription = phase.getAttribute('aria-label');
  // The imported group label also describes two charts that may never load.
  phase.setAttribute('aria-label','Damage field of the notched plate');
  let requested=false, keyboard=false, nearby;
  const handle = () => {
    const live = phase.classList.contains('is-live');
    if (!live && !phase.classList.contains('is-plain')) return;
    watcher.disconnect();
    phase.setAttribute('aria-busy','false');
    const transfer = keyboard && document.activeElement===loader;
    if (loader) loader.hidden=true;
    if (!live) {
      if (transfer) {
        phase.tabIndex=-1;
        phase.focus();
      }
      return;
    }
    if (fullDescription) phase.setAttribute('aria-label',fullDescription);
    if (guide) guide.hidden=false;
    const points = document.querySelector('.checkpoints');
    points.hidden=false;
    const bar=phase.demo.bar();
    const steps=phase.demo.frames();
    function hold() {
      if (!limited() && !motion?.matches) return;
      bar.wanted=false;
      bar.stop();
    }
    hold();
    connection?.addEventListener?.('change',hold);
    motion?.addEventListener?.('change',hold);
    if (transfer) bar.btn.focus();
    const previous=bar.opts.onChange;
    const buttons=points.querySelectorAll('button');
    function update(step){
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.step===step)));
    }
    // These stops are the original solver's load steps, not video frames.
    // A bookmarked stop is valid only for the damage-band example.
    const params=new URLSearchParams(location.search);
    const requestedSteps=params.getAll('damage');
    let held=null;
    function remember(step){
      if (location.protocol==='file:') return;
      const current=new URLSearchParams(location.search);
      if (step==null) current.delete('damage');
      else current.set('damage',String(step));
      const query=current.toString();
      history.replaceState(history.state,'',(query?'?'+query:location.pathname)+'#phase');
    }
    bar.opts.onChange = i=>{
      previous(i);
      update(steps[i]);
      if (held!==null && steps[i]!==held) {
        held=null;
        if (location.hash==='#phase') remember(null);
      }
    };
    function select(step){
      held=step;
      phase.demo.show(step);
      update(step);
    }
    buttons.forEach(b=>b.addEventListener('click',()=>{
      select(+b.dataset.step);
      remember(+b.dataset.step);
      if (phase.getBoundingClientRect().top < -8) phase.scrollIntoView({block:'center'});
    }));
    if (location.hash==='#phase' && requestedSteps.length===1 &&
        [...buttons].some(b=>b.dataset.step===requestedSteps[0]) && steps.includes(+requestedSteps[0])) {
      select(+requestedSteps[0]);
    } else update(steps[bar.i]);
  };
  const watcher = new MutationObserver(handle);
  watcher.observe(phase,{attributes:true,attributeFilter:['class']});
  if (!loader) { handle(); return; }

  // Keep the thesis solver intact. On metered or 2G connections the reader
  // can inspect the static field without requesting the mesh or energy data.
  function request(event) {
    if (requested) return;
    requested=true;
    nearby?.disconnect();
    keyboard=event?.detail===0;
    phase.setAttribute('aria-busy','true');
    loader.setAttribute('aria-disabled','true');
    loader.textContent='Loading plate…';
    const script=document.createElement('script');
    script.src=loader.dataset.src;
    script.addEventListener('error',()=>{
      script.remove();
      requested=false;
      phase.setAttribute('aria-busy','false');
      loader.setAttribute('aria-disabled','false');
      loader.textContent='Retry interactive plate';
      loader.hidden=false;
    });
    document.body.append(script);
  }
  loader.addEventListener('click',request);
  function prepare() {
    if (requested) return;
    if (limited()) {
      nearby?.disconnect();
      loader.hidden=false;
    } else if (!window.IntersectionObserver) request();
    else {
      nearby ??= new IntersectionObserver(entries=>{
        if (!limited() && entries[entries.length-1].isIntersecting) request();
      },{rootMargin:'100% 0px'});
      nearby.observe(phase);
    }
  }
  connection?.addEventListener?.('change',prepare);
  prepare();
})();
