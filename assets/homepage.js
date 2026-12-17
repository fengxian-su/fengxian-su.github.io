/* On phones, keep section navigation out of the reading column until requested. */
(() => {
  'use strict';
  const nav = document.querySelector('.contents');
  const button = nav.querySelector('.menu-toggle');
  const name = button.querySelector('span');
  const initial = name.textContent;
  const links = Array.from(nav.querySelectorAll('.sections a'));
  const sections = links.map(link=>document.getElementById(link.hash.slice(1)));
  const mobile = matchMedia('(max-width: 740px)');
  let active = -2, scheduled = false;

  function open(yes) {
    nav.classList.toggle('expanded', yes);
    button.setAttribute('aria-expanded', String(yes));
  }
  function collapse() {
    open(false);
    button.hidden = !mobile.matches;
    nav.classList.add('has-sections');
    recalculate();
  }
  button.addEventListener('click',()=>open(button.getAttribute('aria-expanded')!=='true'));
  nav.addEventListener('keydown',e=>{
    if (e.key==='Escape' && button.getAttribute('aria-expanded')==='true') {
      e.preventDefault();
      open(false);
      button.focus({preventScroll:true});
    }
  });
  document.addEventListener('pointerdown',e=>{ if (!nav.contains(e.target)) open(false); });
  nav.addEventListener('focusout',e=>{ if (e.relatedTarget && !nav.contains(e.relatedTarget)) open(false); });
  links.forEach(a=>a.addEventListener('click',()=>open(false)));
  mobile.addEventListener?.('change',collapse);

  function update() {
    scheduled = false;
    const height = nav.offsetHeight;
    if (document.documentElement.style.getPropertyValue('--header-h')!==height+'px')
      document.documentElement.style.setProperty('--header-h',height+'px');
    const edge = height + Math.min(130,innerHeight*.18);
    let pos = -1;
    sections.forEach((section,i)=>{
      if (section.getBoundingClientRect().top <= edge) pos=i;
    });
    if (scrollY+innerHeight >= document.documentElement.scrollHeight-4) pos=sections.length-1;
    if (active!==pos) {
      active=pos;
      links.forEach((a,i)=>i===active ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
      name.textContent=links[active]?.textContent || initial;
    }
  }
  function recalculate() {
    if (!scheduled) { scheduled=true; requestAnimationFrame(update); }
  }
  ['pageshow','resize','scroll','hashchange','load'].forEach(ev=>window.addEventListener(ev,recalculate,{passive:true}));
  document.addEventListener('toggle',recalculate,true);
  document.addEventListener('studychange',recalculate);
  document.getElementById('research-compare').addEventListener('change',recalculate);
  document.getElementById('honors').addEventListener('click',recalculate);
  if ('ResizeObserver' in window) {
    const observer=new ResizeObserver(recalculate);
    observer.observe(nav);
    observer.observe(document.querySelector('.home'));
  }
  function followPaper() {
    const paper = document.getElementById(location.hash.slice(1));
    if (paper?.classList.contains('pub')) paper.querySelector('details').open=true;
  }
  window.addEventListener('hashchange',followPaper);
  followPaper();
  collapse();
  update();
})();
