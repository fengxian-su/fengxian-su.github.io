(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const album = document.querySelector('.gallery');
  const photos = [...album.querySelectorAll('figure')];
  const controls = album.querySelector('.gallery-controls');
  const toggle = controls.querySelector('[data-cycle]');
  const dialog = document.querySelector('.viewer');
  let playing = !motion.matches, timer, index = 0, onScreen = true, hovering = false;
  function schedule() {
    clearTimeout(timer);
    toggle.textContent = playing ? 'Ⅱ' : '▶';
    toggle.setAttribute('aria-label', document.documentElement?.lang==='zh-Hans'
      ? (playing?'暂停轮播':'开始轮播') : (playing?'Pause photos':'Play photos'));
    if (playing && !hovering && onScreen && !document.hidden && !dialog.open) {
      timer = setTimeout(()=>{ if (!dialog.open) advance(1); }, 7000);
    }
  }
  function advance(amount) {
    index = (index + amount + photos.length) % photos.length;
    photos.forEach((figure,i) => { figure.hidden = i !== index; });
    controls.querySelector('output').textContent = (index+1)+' / '+photos.length;
    schedule();
  }
  controls.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button) return;
    if (button === toggle) {
      playing = !playing;
      schedule();
    } else {
      playing = false;
      advance(Number(button.dataset.slide));
    }
  });
  album.addEventListener('focusin',event=>{
    if (event.target.closest('a')) {
      playing = false;
      schedule();
    }
  });
  album.addEventListener('pointerenter',e=>{
    if (e.pointerType==='mouse') { hovering=true; schedule(); }
  });
  album.addEventListener('pointerleave',e=>{
    if (e.pointerType==='mouse') { hovering=false; schedule(); }
  });
  // Keep the enlarged viewer and the article on the same slide. A vertical
  // gesture still scrolls the page, and a pinch is left to the browser.
  let touch = null, swiped = false;
  album.addEventListener('touchstart',e=>{
    touch = e.touches.length===1 && e.target.closest('a[data-view]') ? e.touches[0] : null;
    swiped=false;
    if (touch) clearTimeout(timer);
  },{passive:true});
  album.addEventListener('touchcancel',()=>{ touch=null; schedule(); },{passive:true});
  album.addEventListener('touchend',e=>{
    const end=e.changedTouches[0];
    if (touch && end && !e.touches.length) {
      const dx=end.clientX-touch.clientX, dy=end.clientY-touch.clientY;
      if (Math.abs(dx)>40 && Math.abs(dx)>1.5*Math.abs(dy)) {
        playing=false;
        swiped=true;
        advance(dx<0 ? 1 : -1);
      }
    }
    touch=null;
    schedule();
  },{passive:true});
  album.addEventListener('click',e=>{
    if (swiped && e.detail && e.target.closest('a[data-view]')) e.preventDefault();
    swiped=false;
  },true);
  album.addEventListener('pointerdown',()=>{ swiped=false; });
  controls.hidden = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      onScreen = entry.isIntersecting;
      schedule();
    }).observe(album);
  }
  document.addEventListener('visibilitychange', schedule);
  schedule();

  album.addEventListener('photochange', e=>{
    playing=false;
    advance(e.detail.index-index);
  });
  album.addEventListener('keydown', e=>{
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing) return;
    const by=e.key==='ArrowLeft' ? -1 : e.key==='ArrowRight' ? 1 :
      e.key==='Home' ? -index : e.key==='End' ? photos.length-1-index : null;
    if (by===null) return;
    e.preventDefault();
    const link=e.target.closest('a');
    playing=false;
    advance(by);
    if (link) photos[index].querySelector('a').focus({preventScroll:true});
  });
  motion.addEventListener?.('change',e=>{
    if (e.matches) { playing=false; schedule(); }
  });
  dialog.addEventListener('close', schedule);

  function reveal() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.matches('.scimeet details')) return;
    target.open = true;
    target.querySelector('summary').focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  window.addEventListener('hashchange', reveal);
  document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click', e=>{
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || link.hash!==location.hash) return;
    if (!document.getElementById(link.hash.slice(1))?.matches('.scimeet details')) return;
    e.preventDefault();
    reveal();
  }));
  reveal();
})();
