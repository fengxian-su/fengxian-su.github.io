(() => {
  'use strict';
  const one = (s,root=document) => root.querySelector(s);
  const list = (s,root=document) => Array.from(root.querySelectorAll(s));
  const byId = id => document.getElementById(id);
  const idOf = button => button.getAttribute('aria-controls');
  function remember(id) {
    if (location.hash === '#'+id) return;
    try{ history.replaceState(history.state,'','#'+id); }
    catch{ /* A read-only preview can still switch albums and photos. */ }
  }

  // Buttons, shortcuts, map hits and enlarged photographs all select the same view.
  function picker(group, onChoose, swipeArea) {
    const buttons = list('button',group);
    let current = 0;
    function mark(index) {
      current = index;
      buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(index === i)));
    }
    function select(index, save=true, detail) {
      if (!buttons[index]) return;
      mark(index);
      onChoose(buttons[index],index,save,detail);
    }
    buttons.forEach((button,index)=>{
      button.addEventListener('click',()=>select(index));
      button.addEventListener('keydown',e=>{
        if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.isComposing) return;
        const n = buttons.length;
        const previous=(index+n-1)%n, next=(index+1)%n;
        const keys = { ArrowLeft:previous, ArrowRight:next, Home:0, End:n-1 };
        if (group===racePicks && matchMedia('(min-width:741px)').matches) {
          keys.ArrowUp=previous;
          keys.ArrowDown=next;
        }
        const dest = keys[e.key];
        if (!Number.isInteger(dest)) return;
        e.preventDefault();
        select(dest);
        buttons[dest].focus({preventScroll:true});
        buttons[dest].scrollIntoView({block:'nearest',behavior:'instant'});
      });
    });
    if (swipeArea) {
      let point;
      swipeArea.addEventListener('touchstart', e=>{
        point=e.touches.length===1 && (window.visualViewport?.scale ?? 1)<=1 &&
          e.target.closest('.shot') ? e.touches[0] : null;
      },{passive:true});
      swipeArea.addEventListener('touchcancel',()=>{ point=null; });
      swipeArea.addEventListener('touchend', e=>{
        const from=point; point=null;
        if (!from || e.touches.length || !e.changedTouches.length || (window.visualViewport?.scale ?? 1)>1) return;
        const dx=e.changedTouches[0].clientX-from.clientX;
        const dy=e.changedTouches[0].clientY-from.clientY;
        if (Math.abs(dx)<50 || Math.abs(dx)<1.75*Math.abs(dy)) return;
        if (e.cancelable) e.preventDefault();
        select((current+buttons.length+(dx<0?1:-1))%buttons.length);
      },{passive:false});
    }
    group.hidden=false;
    // The lead photograph can change without reordering the album or its links.
    select(Math.max(0, buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')),false);
    return {buttons,select,mark,index:()=>current};
  }

  const racing=byId('racing');
  const raceSets=list('.race-set');
  const racePicks=one('.race-picks');
  const race=picker(racePicks,(button,index,save)=>{
    raceSets.forEach(f=>f.hidden=f.id!==idOf(button));
    if (save) remember(idOf(button));
  },racing);

  const jerseys=one('.jerseys');
  const designs=list('.shot',jerseys);
  const kitPicks=one('.jersey-picks',jerseys);
  const kit=picker(kitPicks,(button,index,save)=>{
    designs.forEach((a,i)=>a.hidden=i!==index);
    one('figcaption',jerseys).textContent=button.dataset.caption;
    if (save) remember(button.id);
  },jerseys);

  // This is an ordinary, user-started movie. Returning from the photos or a
  // background tab should never restart it unexpectedly.
  const film=one('.club-side video');
  function pauseFilm(){
    if (document.pictureInPictureElement===film || film.webkitPresentationMode==='picture-in-picture') return;
    if (!film.paused) film.pause();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting && document.fullscreenElement!==film && !film.webkitDisplayingFullscreen) pauseFilm();
    }).observe(film);
  }
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pauseFilm(); });
  window.addEventListener('pagehide',pauseFilm);

  const routeGroup=one('.route-picks');
  // Matches the breakpoint at which the album moves below the route map.
  const stacked=matchMedia('(max-width:700px)');
  const rides=list('button',routeGroup).map(button=>byId(idOf(button)));
  const [hainan,shanghai]=rides;
  // Vertices are those of the original tracing. No inferred coordinates
  // or distances are attached to the diary photos.
  const map=one('.route',hainan);
  const vertices=one('#hainan-route',map).getAttribute('d').slice(1,-1).split('L');
  const anchors=list('.stops circle',map);
  const coastLabels=list('.labels text',map);
  const coastIndex=stop=>Math.min(3,stop);
  const coastBreaks=anchors.slice(0,3).map(el=>vertices.indexOf(el.getAttribute('cx')+' '+el.getAttribute('cy')));
  const trace=document.createElementNS('http://www.w3.org/2000/svg','path');
  trace.setAttribute('class','route-focus');
  one('.route-line',map).after(trace);
  const coastPicks=one('.waypoints',hainan);
  const coastPhotos=list('button',coastPicks).map(b=>byId(idOf(b)));
  const days=list('.shot',hainan);
  const dayGroup=days.map(shot=>coastPhotos.indexOf(shot.closest('.route-photo')));
  const dayPicks=one('.island-days',hainan);
  let diary;
  const coast=picker(coastPicks,(_,index,save,requested)=>{
    const day=dayGroup[requested]===index ? requested : dayGroup.indexOf(index);
    days.forEach((shot,i)=>{shot.hidden=i!==day;});
    one('figcaption',coastPhotos[index]).textContent=days[day].dataset.caption;
    diary?.mark(day);
    coastPhotos.forEach((photo,i)=>{photo.hidden=i!==index;});
    map.classList.toggle('focused',index!==0);
    anchors.forEach((dot,i)=>{
      const active=index!==0 && coastIndex(i)===index;
      dot.classList.toggle('marked',active);
      coastLabels[i].classList.toggle('marked',active);
    });
    if (!index) trace.removeAttribute('d');
    else {
      const from=coastBreaks[index-1], to=coastBreaks[index] ?? vertices.length;
      trace.setAttribute('d','M'+vertices.concat(vertices[0]).slice(from,to+1).join('L'));
    }
    if (save) remember(index ? coastPhotos[index].id : hainan.id);
  });
  diary=picker(dayPicks,(_,day,save)=>coast.select(dayGroup[day],save,day),hainan);

  // The overview and the five full-size campus photos share one album.
  // The two universities in Shanghai have distinct links and one map dot.
  const frame=one('#campus-photo',shanghai);
  const gates=list('.shot',shanghai);
  const campusMap=one('.route',shanghai);
  const stops=list('.stops circle',campusMap);
  const labels=list('.labels text',campusMap);
  const campusPicks=one('.waypoints',shanghai);
  const campus=picker(campusPicks,(button,index,save)=>{
    gates.forEach((shot,i)=>{shot.hidden=i!==index;});
    one('figcaption',frame).textContent=gates[index].dataset.caption;
    stops.forEach((dot,i)=>{
      const selected=String(i)===button.dataset.stop;
      dot.classList.toggle('marked',selected);
      labels[i].classList.toggle('marked',selected);
    });
    campusMap.classList.toggle('focused',index>0);
    if(save) remember(button.id || shanghai.id);
  },shanghai);
  const trip=picker(routeGroup,(button,index,save)=>{
    rides.forEach((item,i)=>{
      item.hidden=i!==index;
      if(item.hidden)item.classList.remove('in-view');
    });
    if(!save)return;
    if(index===1)remember(campus.buttons[campus.index()].id||shanghai.id);
    else remember(coast.index() ? coastPhotos[coast.index()].id : hainan.id);
  });

  // The accessible controls remain below each map. Tapping the same place
  // name or its dot is a shortcut, including both Shanghai campuses.
  function mapPicks(route,radius,controls,onPick) {
    const labels=list('.labels text',route);
    list('.stops circle',route).forEach((dot,i)=>{
      const hit=document.createElementNS('http://www.w3.org/2000/svg','circle');
      hit.setAttribute('cx',dot.getAttribute('cx'));
      hit.setAttribute('cy',dot.getAttribute('cy'));
      hit.setAttribute('r',radius);
      hit.setAttribute('class','map-hit');
      const choose=()=>{
        const photo=onPick(i);
        if (!stacked.matches || (window.visualViewport?.scale ?? 1)>1) return;
        // When the photo would be off screen, keep part of the map above
        // the controls so another stop is still within reach.
        const height=window.visualViewport?.height ?? window.innerHeight;
        if (photo.getBoundingClientRect().top >= height) {
          controls.scrollIntoView({block:'center',behavior:'instant'});
        }
      };
      hit.addEventListener('click',choose);
      labels[i].addEventListener('click',choose);
      route.append(hit);
    });
    route.classList.add('pickable');
  }
  mapPicks(map,31,coastPicks,i=>{
    diary.select([0,2,4,6,7][i]);
    return coastPhotos[coast.index()];
  });
  mapPicks(campusMap,54,campusPicks,i=>{
    campus.select(i===3 && campus.index()===4 ? 5 : i+1);
    return frame;
  });

  let destination=null, activeHash;
  function reveal() {
    const id=location.hash.slice(1);
    if(!id)return;
    const event=raceSets.findIndex(f=>f.id===id);
    const design=kit.buttons.findIndex(b=>b.id===id);
    const photo=coastPhotos.findIndex(f=>f.id===id);
    const gate=campus.buttons.findIndex(b=>b.id===id);
    let anchor, photoControls;
    if(event>=0){
      race.select(event,false); anchor=racing; photoControls=racePicks;
    } else if(design>=0){
      kit.select(design,false); anchor=byId('summer'); photoControls=kitPicks;
    } else if(photo>=0 || id===hainan.id){
      trip.select(0,false);
      const day=location.search ? new URLSearchParams(location.search).get('day') : null;
      const expanded=!destination && /^[1-8]$/.test(day) && dayGroup[+day]===photo
        ? Number(day) : days.indexOf(destination);
      coast.select(Math.max(0,photo),false,expanded);
      anchor=byId('rides');
      if (photo>=0) photoControls=coastPicks;
    } else if(gate>=0 || id===frame.id || id===shanghai.id) {
      trip.select(1,false); campus.select(Math.max(0,gate),false); anchor=byId('rides');
      if (gate>=0 || id===frame.id) photoControls=campusPicks;
    }
    if (anchor) requestAnimationFrame(()=>{
      if (location.hash!=='#'+id) return;
      // Overview links retain their introductions. A photo link on a phone
      // starts at its selector. Root scroll-padding allows for the sticky bar.
      const target=photoControls && stacked.matches ? photoControls : anchor;
      target.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  window.addEventListener('hashchange',reveal);
  reveal();
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        const ride=entry.target.closest('.ride');
        if(entry.isIntersecting && !ride.hidden)ride.classList.add('in-view');
      });
    },{threshold:.35});
    rides.forEach(item=>observer.observe(one('.route',item)));
  }

  // The shared viewer handles zoom, touch navigation and native close.
  // Reflect the last enlarged picture in the corresponding page controls.
  const viewer=one('.viewer');
  if (!viewer?.showModal) return;
  // The two pictures of a race share a section fragment. The optional
  // photo key identifies the exact enlarged image while that view is open.
  // Only keys from this page are accepted, never a URL from the query.
  const photoLinks=new Map();
  const keyOf=shot=>shot.dataset.photo || shot.id;

  function address(shot,id){
    const url=new URL(location.href);
    if(shot){
      url.searchParams.set('photo',keyOf(shot));
      url.hash=id;
    } else url.searchParams.delete('photo');
    if(url.href===location.href)return;
    try{history.replaceState(history.state,'',url.href);}
    catch{
      // Some file previews only allow the original hash navigation.
      if(id)remember(id);
    }
  }
  for (const collection of list('[data-collection]')) {
    const shots=list('.shot',collection);
    function follow(index){
      const shot=shots[index];
      if(!shot)return;
      destination=shot;
      let id=shot.id;
      if(collection===racing){
        const event=shot.closest('.race-set');
        race.select(raceSets.indexOf(event),false);
        id=event.id;
      } else if(collection===jerseys){
        kit.select(index,false);
        id=kit.buttons[index].id;
      } else if(collection===hainan){
        trip.select(0,false);
        const point=dayGroup[index];
        diary.select(index,false);
        id=point?coastPhotos[point].id:hainan.id;
      } else if(collection===shanghai){
        trip.select(1,false);
        campus.select(index,false);
        id=campus.buttons[index].id || shanghai.id;
      }
      address(shot,id);
      activeHash=location.hash;
    }
    collection.addEventListener('photochange',e=>follow(e.detail.index));
    for(const [index,shot] of shots.entries()) {
      // Only auto-open links already handled by the shared photo viewer.
      if(shot.getAttribute('aria-haspopup')==='dialog' && keyOf(shot))photoLinks.set(keyOf(shot),shot);
      shot.addEventListener('click',()=>{
        if(!viewer.open)return;
        follow(index);
        pauseFilm();
      });
    }
  }
  viewer.addEventListener('close',()=>{
    if(viewer.open || !destination)return;
    address(null);
    destination.focus({preventScroll:true});
    destination.scrollIntoView({block:'nearest',behavior:'instant'});
    destination=null;
  });
  function openLinkedPhoto(){
    const values=new URL(location.href).searchParams.getAll('photo');
    let shot=values.length===1 && photoLinks.get(values[0]);
    // Older links identify a single photo by the overview key plus its gate.
    if(shot===gates[0]){
      const gate=campus.buttons.findIndex(b=>b.id===location.hash.slice(1));
      if(gate>0)shot=gates[gate];
    }
    if(viewer.open && shot===destination && activeHash===location.hash)return;
    if(viewer.open){
      // History navigation owns the landing position and the address.
      destination=null;
      viewer.close();
    }
    if(shot)shot.click();
  }
  window.addEventListener('popstate',openLinkedPhoto);
  openLinkedPhoto();
})();
