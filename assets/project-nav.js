/* Project pages keep the original return link, add local section-picker and preserve URL fragments. */
(() => {
  const bar = document.querySelector('main > .home-link, main.sims > .page-nav');
  if (!bar) return;
  const main = bar.parentElement;
  const series = {
    prestretch: {comparison:'Compare three models', refinement:'Crack-tip refinement', icces:'ICCES 2026'},
    fracture: {cutcell:'Cut cells', phase:'Damage field', benchmarks:'COMSOL benchmark', designs:'Eleven hole positions', dynamic:'Crack speed', ustc:'Earlier work at USTC', outputs:'Research outputs'},
    flames: {film:'Four experiments', regimes:'Flame regimes', tracking:'Frame tracker', measurements:'Burning rate', model:'Model and measurements', paper:'Paper and talks'},
    walker: {prototypes:'Three prototypes', mechanism:'3D assembly', gait:'Slow motion', tracker:'Motion data', experiment:'Ramp tests', patent:'Invention patent'},
    scimeet: {'conference-guide':'Conference app', company:'Founding SciMeet', inesst:'First launch · INESST', isffst:'Usage · ISFFST', eccsm:'Nine tracks · ECCSM'},
    matchbox: {expe:'Stanford EXPE', demo:'Campus film', 'badge-trial':'Try the wristbands', prototype:'Hardware', study:'Conversation study', scimeet:'From MatchBox to SciMeet', reports:'Design reports'},
    cycling: {racing:'Racing for USTC', club:'Leading the club', summer:'Summer challenge', partners:'Riding partners', rides:'Two long rides'},
    flight: {linkage:'Wing positions', coupling:'Linkage design', mass:'Weight breakdown', people:'At X-Institute'},
    rlc: {tune:'Tune the circuit', sweep:'Frequency sweep', ferrite:'Ferrite core'},
    simulations: {soft:'Soft sheets', pores:'Porous plates', lattice:'Lattice fracture', hydraulic:'Hydraulic fracture', adaptive:'Adaptive mesh'}
  };
  const slug = location.pathname.replace(/\/(?:index\.html)?$/,'').split('/').pop();
  const headings = series[slug] || Object.fromEntries(Array.from(main.querySelectorAll(':scope > section[id] > h2')).map(h=>[h.parentElement.id,h.textContent.trim()]));
  const parts = Object.entries(headings).filter(([id]) => document.getElementById(id));
  if (parts.length < 2 || bar.classList.contains('project-bar')) return;
  if (!main.id) main.id='project-top';
  bar.classList.add('project-bar');
  document.documentElement.classList.add('with-section-picker');
  const menu=document.createElement('details');
  menu.className='section-picker';
  const trigger=document.createElement('summary');
  trigger.setAttribute('aria-keyshortcuts','ArrowDown ArrowUp');
  const label=document.createElement('span');
  const list=document.createElement('div');
  list.className='chapter-list';
  trigger.append(label);
  menu.append(trigger,list);
  // Keep the return link first. The simulation gallery also links back to
  // its project on the right, while regular articles have a single link.
  bar.insertBefore(menu,bar.children[1] ?? null);
  const links = [[main.id,'Back to top'],...parts].map(([id,title])=>{
    const link=document.createElement('a');
    link.href='#'+id;
    link.textContent=title;
    list.append(link);
    return { target:document.getElementById(id),link,title };
  });
  let selected, pending=false;
  function refresh(){
    pending=false;
    const edge=bar.offsetHeight+Math.min(112,innerHeight*.16);
    let chosen=links[0];
    for (const entry of links.slice(1)){
      if(entry.target.getBoundingClientRect().top <= edge) chosen=entry;
    }
    const atEnd=scrollY>0 && scrollY+innerHeight>=document.documentElement.scrollHeight-2;
    if (atEnd) chosen=links.at(-1);
    const pinned=links.find(item=>item.link.hash===location.hash);
    if (pinned&&chosen!==pinned){
      const y=pinned.target.getBoundingClientRect().top;
      // A previous hash remains in the address after scrolling up by hand.
      // Respect a deliberate landing offset (SciMeet) and short final sections
      // without letting a chapter half a screen below override the one in view.
      if (y>=bar.offsetHeight-6 && y<innerHeight*.72 &&
          (atEnd || y<=edge || y<=edge+(parseFloat(getComputedStyle(pinned.target).scrollMarginTop)||0))) chosen=pinned;
    }
    if (scrollY <= 2) chosen=links[0];
    if (selected === chosen) return;
    selected?.link.removeAttribute('aria-current');
    chosen.link.setAttribute('aria-current','location');
    selected=chosen;
    const title='On this page';
    label.textContent=selected===links[0]?title:selected.title;
    trigger.setAttribute('aria-label',selected===links[0]?title:title+' · '+selected.title);
  }
  function update(){
    if (!pending){pending=true;requestAnimationFrame(refresh);}
  }
  function dismiss(){
    menu.open=false;
    trigger.focus({preventScroll:true});
  }
  // Keep the active chapter in reach on short screens. Only move the
  // overflow list, never the article or the experiment behind the picker.
  function reveal(link,center=false){
    const height=list.clientHeight;
    const limit=list.scrollHeight-height;
    if(height<=0||limit<=0)return;
    const top=link.offsetTop, bottom=top+link.offsetHeight;
    if(!center&&top>=list.scrollTop+6&&bottom<=list.scrollTop+height-6)return;
    list.scrollTop=Math.max(0,Math.min(limit,(top+bottom-height)/2));
  }
  menu.addEventListener('toggle',()=>{
    if(!menu.open)return;
    // A queued toggle can arrive after the user has already pressed End.
    const focused=links.find(entry=>entry.link===document.activeElement);
    reveal((focused||selected).link,true);
  });
  menu.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    if(!menu.open){
      if(document.activeElement!==trigger||!['ArrowDown','ArrowUp'].includes(e.key))return;
      menu.open=true;
    }
    if(e.key==='Escape'){e.preventDefault();dismiss();return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    const i=links.findIndex(l=>l.link===document.activeElement);
    // From the summary, Down starts at the current chapter and Up at the previous one.
    const current=i<0?links.indexOf(selected):i;
    const next=e.key==='ArrowDown'?(i<0?current:i+1):current-1;
    const index=e.key==='Home'?0:e.key==='End'?links.length-1:(next+links.length)%links.length;
    e.preventDefault();
    links[index].link.focus({preventScroll:true});
    reveal(links[index].link);
  });
  list.addEventListener('click',e=>{
    const entry=links.find(x=>x.link===e.target);
    if(!entry || e.defaultPrevented || e.button>0 || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey)return;
    menu.open=false;
    if (!entry.target.hasAttribute('tabindex')){
      entry.target.tabIndex=-1;
      entry.target.addEventListener('blur',()=>entry.target.removeAttribute('tabindex'),{once:true});
    }
    entry.target.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
  document.addEventListener('focusin',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
  function restore(){
    // Browser Back can restore an open disclosure, including a focused
    // chapter link. Leave native history and the restored scroll offset alone.
    if(menu.open){
      if(list.contains(document.activeElement))dismiss();
      else menu.open=false;
    }
    update();
  }
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',update);
  addEventListener('pageshow',event=>event.persisted?restore():update());
  addEventListener('popstate',restore);
  addEventListener('hashchange',restore);
  if(window.ResizeObserver)new ResizeObserver(update).observe(main);
  refresh();
})();
