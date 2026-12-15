// Gallery pictures keep their ordinary links when dialogs are unavailable.
(() => {
  const box = document.querySelector('.viewer');
  if (!box?.showModal) return;
  const get = selector => box.querySelector(selector);
  const media = get('.viewer-media');
  if (!media) return; // The wing linkage has a live SVG and its own controls.
  const previous = get('.viewer-prev');
  const next = get('.viewer-next');
  const count = get('.viewer-count');
  const zoom = get('.viewer-zoom');
  const note = get('.viewer-note') || get('.viewer-caption');
  const motion = get('.viewer-motion');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['2g', 'slow-2g'].includes(connection?.effectiveType);
  const paused = new WeakSet();
  let still = '', animating = false;
  let region, trigger, group = [], index = 0, photo, surface;
  let zoomed = false, drag, touch, ignoreClick = false, pendingZoom, zoomWidth, failed = false;
  media.setAttribute('role','group');

  // Measure the fitted image before enabling scrollbars. A tall certificate
  // can occupy only the middle third of a landscape viewing area.
  function zoomTarget(point) {
    const w = media.clientWidth, h = media.clientHeight;
    if (!w || !h) return null;
    const rect = media.getBoundingClientRect();
    const x = Number.isFinite(point?.clientX) ? point.clientX - rect.left : w / 2;
    const y = Number.isFinite(point?.clientY) ? point.clientY - rect.top : h / 2;
    const rotated = surface.className === 'turned-photo' || surface.dataset?.sideways === 'true';
    const ratio = rotated ? photo.naturalHeight / photo.naturalWidth : photo.naturalWidth / photo.naturalHeight;
    const fit = Math.min(w, h * ratio);
    const left = (w - fit) / 2, top = (h - fit / ratio) / 2;
    // The fallback object-fit layout may still deliver a click in a gutter,
    // as can an early tap that was queued before the photo dimensions arrived.
    if (x < left - .5 || x > w - left + .5 || y < top - .5 || y > h - top + .5) return null;
    // At most 4× for a paper, where small labels benefit from native pixels.
    const width = 2.5*fit;
    const scale = width / fit;
    return {width, left:Math.max(0, (x-left)*scale-x), top:Math.max(0, (y-top)*scale-y)};
  }
  function magnify(on, point) {
    if (!photo || failed || (on && zoomed)) return;
    pendingZoom = drag = touch = null;
    if (on && (!photo.naturalWidth || !photo.naturalHeight)) {
      // A tap on the control before the large image arrives should still work.
      if (!photo.complete) {
        pendingZoom = {point};
        zoom.setAttribute('aria-label','Cancel zoom while loading');
        zoom.title = 'Cancel zoom';
      }
      return;
    }
    const target = on ? zoomTarget(point) : null;
    zoomed = Boolean(target);
    const fitLabel = 'Fit photo';
    zoom.setAttribute('aria-label', zoomed ? fitLabel : 'Zoom in');
    zoom.title = zoomed ? fitLabel+' (−)' : 'Zoom in (+)';
    media.classList.toggle('magnified', zoomed);
    if (!zoomed) {
      surface.style.width = '';
      media.scrollLeft = media.scrollTop = 0;
      return;
    }
    surface.style.width = target.width + 'px';
    zoomWidth = media.clientWidth;
    media.scrollLeft = target.left;
    media.scrollTop = target.top;
  }
  // The old pixel width is no longer a useful zoom after a phone rotation.
  // Ignore height-only changes from the mobile browser's retracting toolbar.
  window.addEventListener('resize', () => {
    if (box.open && zoomed && media.clientWidth !== zoomWidth) magnify(false);
  });

  function setAnimation(on) {
    const item = group[index];
    animating = Boolean(still && on);
    photo.src = on || !still ? item.href : still;
    media.setAttribute('aria-busy',String(photo.complete===false));
    if (!still && document.activeElement===motion) next.focus({preventScroll:true});
    motion.hidden = !still;
    motion.textContent = on ? 'Still' : 'Play';
    motion.setAttribute('aria-label', on ? 'Show first frame' : 'Play animation');
  }
  motion.addEventListener('click', () => {
    if (!still || !box.open) return;
    const item=group[index], play=!animating;
    if (play) paused.delete(item);
    else paused.add(item);
    // "Still" also stops the thumbnail behind the dialog. Paging back to
    // this evidence stays still. The explicit Open animation link can play it.
    item.querySelector('img').src=play?item.href:still;
    show(play);
  });
  function stopAnimation() {
    if (box.open && animating) show(false);
  }
  preference.addEventListener?.('change', e => {
    if (e.matches) stopAnimation();
  });
  let wasLimited = limited(), saving = connection?.saveData;
  connection?.addEventListener?.('change', () => {
    if ((!wasLimited && limited()) || (!saving && connection.saveData)) stopAnimation();
    wasLimited = limited();
    saving = connection.saveData;
  });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)stopAnimation(); });
  // Reuse the zoom button so a keyboard user never loses focus on an error.
  // A new request gets its own element, even for the same URL or a still.
  function clearFailure() {
    if (!failed) return;
    failed = false;
    media.removeAttribute('data-unavailable');
    zoom.removeAttribute('data-retry');
    zoom.setAttribute('aria-keyshortcuts','Plus -');
    magnify(false);
  }
  function show(play) {
    clearFailure();
    const item = group[index];
    const original = item.querySelector('img');
    photo = original.cloneNode(false);
    photo.draggable = false;
    photo.removeAttribute('id');
    photo.removeAttribute('srcset');
    still = item.querySelector('picture source')?.getAttribute('srcset') || '';
    // A previous request can finish after the reader has already moved on.
    const current=photo;
    const caption = item.dataset?.caption?.trim() || item.closest('figure')?.querySelector('figcaption')?.textContent || original.alt;
    current.addEventListener('load',()=>{
      if (current!==photo || !box.open) return;
      clearFailure();
      // Repair a broken preview only when this exact image just succeeded.
      // Never change a picture's reduced-motion source or a separate thumbnail.
      if (!still && !original.srcset && original.complete && !original.naturalWidth
          && current.naturalWidth && original.src===current.src) {
        original.src = original.getAttribute('src');
      }
      if (current===surface && current.naturalWidth && current.naturalHeight) {
        current.style.setProperty('--fit-by-height',100*current.naturalWidth/current.naturalHeight+'cqh');
      }
      media.setAttribute('aria-busy','false');
      if (note.textContent!==caption) note.textContent=caption;
      if (pendingZoom) magnify(true,pendingZoom.point);
    });
    current.addEventListener('error',()=>{
      if (current!==photo || !box.open) return;
      magnify(false);
      failed = true;
      media.setAttribute('aria-busy','false');
      media.setAttribute('data-unavailable',original.alt && original.alt!==caption ? original.alt : 'Select to retry');
      zoom.setAttribute('data-retry','');
      zoom.removeAttribute('aria-keyshortcuts');
      zoom.title = 'Retry loading photo';
      zoom.setAttribute('aria-label',zoom.title);
      note.textContent='Photo unavailable. '+caption;
    });
    setAnimation(play ?? (!paused.has(item) && !preference.matches && !limited()));
    photo.loading = 'eager';
    surface = photo;
    const notice = item.querySelector('.marked-notice');
    // The student's own badge was photographed sideways. Rotate its contents,
    // but give the scrollable frame the correct landscape dimensions.
    if (item.classList.contains?.('personal')) {
      surface = document.createElement('div');
      surface.className = 'turned-photo';
      surface.append(photo);
    } else if (notice) {
      // Keep each highlight on its own sheet through zoom and gallery changes.
      surface = notice.cloneNode(false);
      surface.append(photo);
    }
    media.replaceChildren(surface);
    magnify(false);
    drag = touch = null;
    ignoreClick = false;
    // Switching between the still and animation should not re-announce the caption.
    if (note.textContent!==caption) note.textContent=caption;
    get('.original').href = item.href;
    count.textContent = (index + 1) + ' / ' + group.length;
    media.setAttribute('aria-label','Photo '+(index+1)+' of '+group.length);
    previous.hidden = next.hidden = count.hidden = group.length < 2;
    if (document.hidden) return;
    if (box.open && document.activeElement && box.contains(document.activeElement)) {
      document.activeElement.scrollIntoView({block:'nearest',behavior:'instant'});
    } else box.scrollTop = 0;
  }
  function step(by) {
    if (group.length < 2) return;
    index = (index + by + group.length) % group.length;
    show();
    region.dispatchEvent(new CustomEvent('photochange', {detail: {index}}));
  }

  const links = Array.from(document.querySelectorAll('[data-zoom], .honor-media a, a[data-view], a[data-zoom-photo]'));
  function openPhoto(link, e) {
    const collection = link.closest('[data-collection]');
    const area = collection || link.closest('.honor-media, .album, .ride-grid');
    if (!area) return;
    const cover = collection?.querySelector('.thumbs [aria-current="true"]');
    const target = cover || (link.querySelector('img') ? link : area.querySelector('figure:not([hidden]) a'));
    const selector = cover ? '.thumbs [data-caption]' : collection ? 'a[data-view], a[data-zoom-photo]' : 'figure a';
    const items = Array.from(area.querySelectorAll(selector)).filter(a => a.querySelector('img'));
    if (!items.includes(target)) return;
    e?.preventDefault();
    trigger = link;
    region = area;
    group = items;
    index = items.indexOf(target);
    const section = target.closest('.honor-preview, .honor-row, .venture, .ride-grid');
    box.setAttribute('data-gallery',target.closest('.honor-media') ? 'award' : '');
    get('#viewer-title').textContent = collection?.dataset.collection
      || section?.querySelector('h3, .honor-title')?.textContent.trim()
      || 'Cycling';
    show(true);
    // Touch activation need not focus its link. Explicitly pause just the
    // rotating album, without mutating a route fragment or a static gallery.
    if (area.querySelector('.cycle-photos, [data-cycle]')) {
      area.dispatchEvent(new CustomEvent('photochange',{detail:{index}}));
    }
    box.showModal();
  }
  function followsHere(e) {
    return !(e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button > 0);
  }
  links.forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', e => {
      if (followsHere(e)) openPhoto(link,e);
    });
  });
  box.addEventListener('close', () => {
    if (box.open) return;
    // The original link can become hidden when an album follows the large view.
    if (trigger?.closest('figure')?.hidden || trigger?.closest('[hidden]')) {
      group[index]?.focus({preventScroll:true});
      group[index]?.scrollIntoView?.({block:'nearest',behavior:'instant'});
    }
    clearFailure();
    media.replaceChildren();
    group = [];
    surface = photo = trigger = region = touch = drag = pendingZoom = null;
    zoomed = animating = false;
  });
  box.addEventListener('click', e => {
    if (e.target !== box) return;
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close();
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  function activateZoom(point) {
    if (!box.open) return;
    if (failed) show(animating);
    else magnify(!zoomed && !pendingZoom, point);
  }
  zoom.addEventListener('click', () => activateZoom());
  box.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || (e.shiftKey&&e.key!=='+')) return;
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '0') {
      magnify(e.key === '+' || e.key === '=');
    } else if (zoomed && (dx || dy)) {
      media.scrollBy(dx * 75, dy * 75);
    } else if (!zoomed && group.length>1 && (e.key==='Home'||e.key==='End')) {
      const target=e.key==='Home'?0:group.length-1;
      if(target!==index)step(target-index);
    } else if (dx && group.length > 1) {
      step(dx);
    } else return;
    e.preventDefault();
  });

  // Native pan and pinch stay available. Only a single horizontal swipe turns a page.
  media.addEventListener('touchstart', e => {
    touch = !zoomed && e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1
      ? e.touches[0] : null;
  }, {passive:true});
  media.addEventListener('touchcancel', () => { touch = null; });
  media.addEventListener('touchend', e => {
    const start=touch;
    touch = null;
    if (!start || e.touches?.length || !e.changedTouches?.length || zoomed || (window.visualViewport?.scale ?? 1)>1) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) {
      if(e.cancelable)e.preventDefault();
      step(dx < 0 ? 1 : -1);
      ignoreClick = true;
    }
  }, {passive:false});
  media.addEventListener('pointerdown', e => {
    ignoreClick = false;
    if (!zoomed || e.pointerType === 'touch' || e.button !== 0 || e.target !== photo) return;
    photo.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX, y:e.clientY, left:media.scrollLeft, top:media.scrollTop};
  });
  function pan(e) {
    if (!drag || drag.id!==e.pointerId) return;
    const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    if (!ignoreClick && Math.hypot(dx,dy)<=4) return;
    ignoreClick = true;
    media.scrollLeft = drag.left + dx;
    media.scrollTop = drag.top + dy;
  }
  media.addEventListener('pointermove', pan);
  media.addEventListener('pointerup', e => {
    // The release can be the only event reporting the final drag position.
    if (drag?.id!==e.pointerId) return;
    pan(e);
    drag=null;
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    media.addEventListener(type, e => {if(drag?.id===e.pointerId)drag=null;});
  }
  media.addEventListener('click', e => {
    if (!ignoreClick && (failed || e.target===photo)) activateZoom(e);
    ignoreClick = false;
  });
})();
