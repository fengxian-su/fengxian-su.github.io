/* Native details work inline on small screens and without JavaScript. On a wide
   screen the selected entry moves intact to the adjacent evidence viewer. */
(() => {
  const ui = (en, cn) => document.documentElement?.lang === 'zh-Hans' ? cn : en;
  const layout = document.querySelector('.honor-layout');
  if (!layout || !layout.querySelector('.honor-preview')) return;

  const wide = window.matchMedia('(min-width: 961px)');
  const preview = layout.querySelector('.honor-preview');
  const heading = preview.querySelector('h3');
  const previous = preview.querySelector('.honor-prev');
  const next = preview.querySelector('.honor-next');
  const rotation = preview.querySelector('.honor-rotation');
  const status = preview.querySelector('.honor-status');
  const slot = preview.querySelector('.honor-slot');
  const more = layout.querySelector('.honor-more');
  const rows = Array.from(layout.querySelectorAll('.honor-row'));
  const content = new Map(rows.map(row => [row, row.querySelector('.honor-content')]));
  // Register figures before the wide preview moves them out of their rows.
  const evidence = new Map();
  const showPreview = new Map();
  const watched = new WeakMap();
  const connection = window.navigator?.connection;
  const limited = () => connection?.saveData || ['2g','slow-2g'].includes(connection?.effectiveType);
  // Request the chosen record, including on a link straight to the second or
  // third image; the running slideshow also fetches the photograph after it.
  // Each photograph owns its status so a delayed failure cannot replace the
  // caption or controls of a different photo.
  function requestPreview(figure) {
    if (!figure) return;
    if (watched.has(figure)) return watched.get(figure)();
    const image = figure.querySelector('img');
    const link = figure.querySelector('a');
    if (!image || !link) return;
    const feedback = document.createElement('div');
    feedback.className = 'honor-image-state';
    const description = document.createElement('span');
    description.className = 'honor-image-alt';
    description.textContent = image.alt;
    description.setAttribute('aria-hidden','true'); // The original retains its alt.
    const message = document.createElement('span');
    message.setAttribute('role','status');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = ui('Retry','重试');
    feedback.append(description,message,retry);
    link.after(feedback);
    function update(pending,failed) {
      const text = pending ? ui('Loading image…','图片加载中…') : failed ? ui('Image unavailable.','图片未能加载。') : '';
      if (!failed && document.activeElement===retry) link.focus({preventScroll:true});
      link.setAttribute('aria-busy',String(pending));
      feedback.hidden = !text;
      description.hidden = !failed || !image.alt;
      retry.hidden = !failed;
      figure.classList.toggle('awaiting-photo',Boolean(text));
      if (message.textContent !== text) message.textContent = text;
    }
    function refresh() {
      update(!image.complete, image.complete && !image.naturalWidth);
    }
    image.addEventListener('load', refresh);
    image.addEventListener('error', refresh);
    retry.addEventListener('click', () => {
      if (retry.hidden) return;
      update(true,false);
      // Reuse the original node and source choice. This preserves a stopped
      // animation, the reduced-motion <picture> and the ordinary full-size link.
      image.src = image.getAttribute('src');
      if (image.complete) requestAnimationFrame(refresh);
    });
    // The two animated exhibits already include a small still. Use it for
    // constrained connections, leaving Play and the full-size link intact.
    const still = figure.querySelector('picture source')?.getAttribute('srcset');
    if (still && connection) {
      let constrained = limited();
      if (constrained) image.src = still;
      connection.addEventListener?.('change', () => {
        const next = limited();
        if (next && !constrained && image.getAttribute('src')!==still) {
          image.src = still;
          refresh();
        }
        constrained = next;
      });
    }
    watched.set(figure,refresh);
    image.loading = 'eager';
    refresh();
  }
  // A desktop preview can follow the slideshow without opening a disclosure.
  // Only an explicit selection stays expanded after a switch to a phone.
  const featured = rows.filter(row => !more?.contains(row));
  const visibleRows = () => more?.open ? rows : featured;
  const summary = row => row.querySelector('summary');
  const cover = row => Number(row.dataset.cover || 0);
  // Let visitors finish a comparison at their own pace. Hover briefly holds
  // rotation. An explicit choice pins it until Play is pressed.
  const DWELL = 8500, HOLD = 12000;
  const stepPhoto = new Map();
  const upcoming = new Map();
  const coverPhoto = new Map();
  let selected = null;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !limited() && !motion.matches;
  let timer;
  let keyboard = false;
  let moved = 0;
  let holdUntil = 0;
  let onScreen = !window.IntersectionObserver;

  function schedule() {
    window.clearTimeout(timer);
    rotation.classList.toggle('stopped', !playing);
    rotation.title = playing ? ui('Pause slideshow','暂停轮播') : ui('Play slideshow','开始轮播');
    rotation.setAttribute('aria-label', rotation.title);
    if (!playing || !wide.matches || !onScreen || keyboard || document.hidden) return;
    timer = window.setTimeout(() => {
      if (document.querySelector('dialog[open]')) return schedule();
      advance(1, true);
    }, Math.max(DWELL, holdUntil - Date.now()));
    prefetch();
  }

  // Fetch the photograph the next step will show, so that a slow connection
  // does not flash an empty frame: the next photo of this record, otherwise
  // the first photo of the next record.
  function prefetch() {
    let figure = selected && upcoming.get(selected)?.();
    if (!figure) {
      const row = featured[(featured.indexOf(selected) + 1) % featured.length];
      figure = row && coverPhoto.get(row)?.();
    }
    const image = figure?.querySelector('img');
    if (image) image.loading = 'eager';
  }

  function hold() {
    holdUntil = Date.now() + HOLD;
  }

  function present(row, index) {
    const focus = document.activeElement;
    const same = row && row === selected;
    const keepFocus = same && content.get(row).contains(focus);
    const fromPreview = preview.contains(focus);
    const split = Boolean(row && wide.matches);
    if (selected && (!same || !split)) {
      const current = content.get(selected);
      if (current.parentElement !== selected) selected.append(current);
      summary(selected).setAttribute('aria-current', 'false');
    }
    selected = row;
    layout.classList.toggle('is-split', split);
    preview.hidden = !split;
    if (split) {
      heading.textContent = row.querySelector('.honor-title').textContent;
      summary(row).setAttribute('aria-current', 'true');
      if (content.get(row).parentElement !== slot) slot.replaceChildren(content.get(row));
    }
    if (row) showPreview.get(row)?.(index);
    if (keepFocus && document.activeElement !== focus) focus.focus({preventScroll:true});
    else if (!split && fromPreview && row) summary(row).focus({preventScroll:true});
    schedule();
  }

  function select(row, index) {
    if (wide.matches) playing = false;
    hold();
    for (const other of rows) if (other !== row && other.open) other.open = false;
    row.open = true;
    present(row, index);
  }

  function pinCurrent() {
    if (wide.matches) playing = false;
    hold();
    if (selected && wide.matches) selected.open = true;
    schedule();
  }

  function advance(by, automatic = false) {
    const choices = automatic ? featured : visibleRows();
    const i = choices.indexOf(selected);
    const next = choices[(i + by + choices.length) % choices.length];
    if (automatic) {
      if (selected && stepPhoto.get(selected)?.()) return schedule();
      if (selected?.open) selected.open = false;
      present(next, cover(next));
    } else {
      select(next, cover(next));
      status.textContent = heading.textContent;
    }
  }

  // Incoming citations and saved photo URLs can request a specific frame.
  // Browsing within this section never writes history or changes scroll.
  function revealFragment() {
    const origin = location.hash;
    const photo = evidence.get(origin);
    const row = photo?.row || rows.find(item => '#' + item.id === origin);
    if (!row) return false;
    if (more?.contains(row)) more.open = true;
    select(row, photo?.index ?? cover(row));
    summary(row).focus({preventScroll:true});
    function position() {
      if (selected !== row || !row.open || origin !== location.hash ||
          document.querySelector('dialog[open]')) return;
      if (!wide.matches) return row.scrollIntoView({block:'start', behavior:'instant'});
      const anchor = summary(row).getBoundingClientRect();
      const bounds = layout.getBoundingClientRect();
      const panel = preview.getBoundingClientRect().height;
      const header = document.querySelector('.contents')?.offsetHeight || 0;
      const minimum = Math.max(anchor.bottom, bounds.top + panel) - document.documentElement.clientHeight + 16;
      const maximum = Math.min(anchor.top, bounds.bottom - panel) - 16 - header;
      const desired = (more?.contains(row) ? anchor.top - 48 : layout.closest('section').getBoundingClientRect().top - 24) - header;
      window.scrollBy({top: Math.max(minimum, Math.min(maximum, desired)), behavior:'instant'});
    }
    // Fragment navigation on the initial page load can occur after DOMContentLoaded.
    if (document.readyState==='loading') {
      window.addEventListener('load',()=>requestAnimationFrame(position),{once:true});
    } else requestAnimationFrame(position);
    return true;
  }

  for (const row of rows) {
    summary(row).addEventListener('click', e => {
      if (!wide.matches || e.defaultPrevented) return;
      e.preventDefault();
      // Pin the exact photo currently being read, even on the first click.
      select(row, selected === row ? undefined : cover(row));
      if (e.detail === 0) heading.focus({preventScroll:true});
    });
    row.addEventListener('toggle', () => {
      if (row.open && selected !== row) select(row);
      else if (!row.open && !wide.matches && selected === row) present(null);
    });
  }

  for (const gallery of layout.querySelectorAll('.honor-media')) {
    const figures = Array.from(gallery.querySelectorAll('figure'));
    const row = rows.find(item => content.get(item).contains(gallery));
    if (!row) continue;
    let index = 0;
    let shown = 1; // photographs shown since the slideshow or a reader entered this record
    const controls = gallery.querySelector('.honor-controls');
    gallery.classList.add('is-ready');
    gallery.addEventListener('click', pinCurrent);
    // Both legacy URLs of a stacked award open the same complete sheet.
    figures.forEach((figure, index) => {
      for (const id of [figure.id, ...(figure.dataset.aliases || '').split(' ')]) {
        if (id) evidence.set('#' + id, {row, index});
      }
    });
    if (figures.length === 1) {
      const figure = figures[0];
      if (controls) controls.hidden = false;
      coverPhoto.set(row, () => figure);
      showPreview.set(row, () => requestPreview(figure));
      continue;
    }
    const count = controls.querySelector('output');
    const full = controls.querySelector('.honor-view-full');
    const choices = Array.from(controls.querySelectorAll('button'));
    if (choices.length !== figures.length) continue;
    const links = figures.map(figure => figure.querySelector('a'));
    function show(i = index, manual = true) {
      if (manual) { shown = 1; pinCurrent(); }
      index = (i + figures.length) % figures.length;
      figures.forEach((figure, j) => {
        figure.hidden = j !== index;
        choices[j].setAttribute('aria-pressed', String(j === index));
      });
      // Announce a reader's own choice, not the automatic steps.
      count.setAttribute('aria-live', manual ? 'polite' : 'off');
      count.textContent = (index + 1) + ' / ' + figures.length;
      full.href = links[index].href;
      full.textContent = figures[index].querySelector('picture') ? ui('Play','播放') : ui('Enlarge','放大');
      row.dataset.returnPhoto = index ? figures[index].id : '';
      if (selected === row) requestPreview(figures[index]);
    }
    showPreview.set(row, i => {
      if (i !== undefined) shown = 1;
      show(i, false);
    });
    // A paired prize already presents the event and proof together. Keep extra
    // material available on demand, without cycling away to a campus round.
    const rotationLength = figures[cover(row)].dataset.sheetKind === 'stack' ? 1 : figures.length;
    stepPhoto.set(row, () => {
      if (shown >= rotationLength) return false;
      shown++;
      show(index + 1, false);
      return true;
    });
    upcoming.set(row, () => shown < rotationLength ? figures[(index + 1) % figures.length] : null);
    coverPhoto.set(row, () => figures[cover(row)]);
    choices.forEach((button, i) => button.addEventListener('click', () => show(i)));
    gallery.addEventListener('photochange', e => {
      const i = e.detail?.index;
      if (Number.isInteger(i) && i >= 0 && i < figures.length) show(i);
    });
    gallery.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
      const current = choices.indexOf(e.target);
      const start = current >= 0 ? current : index;
      const next = {ArrowRight:start+1, ArrowLeft:start-1, Home:0, End:figures.length-1}[e.key];
      if (!Number.isInteger(next) || e.defaultPrevented) return;
      e.preventDefault();
      const imageFocused = figures[index].contains(e.target);
      show(next);
      const destination = imageFocused ? links[index] : current>=0 ? choices[index] : null;
      if (destination) {
        destination.focus({preventScroll:true});
        destination.scrollIntoView({block:'nearest',behavior:'instant'});
      }
    });
    // Keep vertical scrolling and pinch zoom native. Swipe only the image,
    // never the buttons or links to award records above it.
    let startTouch, suppressTap = false;
    gallery.addEventListener('touchstart', e => {
      suppressTap = false;
      startTouch = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1 &&
        links[index].contains(e.target) ? e.touches[0] : null;
    }, {passive:true});
    gallery.addEventListener('touchcancel', () => { startTouch = null; });
    gallery.addEventListener('touchend', e => {
      const start = startTouch;
      startTouch = null;
      const end = e.changedTouches[0];
      if (!start || !end || e.touches.length || start.identifier !== end.identifier ||
          (window.visualViewport?.scale ?? 1) > 1) return;
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) < 40 || Math.abs(dx) < 1.6 * Math.abs(end.clientY - start.clientY)) return;
      suppressTap = true;
      const focus = links[index] === document.activeElement;
      show(index + (dx < 0 ? 1 : -1));
      if (focus) links[index].focus({preventScroll:true});
    }, {passive:true});
    gallery.addEventListener('pointerdown', () => { suppressTap = false; });
    gallery.addEventListener('click', e => {
      if (suppressTap && e.detail && links.some(a => a.contains(e.target))) e.preventDefault();
      suppressTap = false;
    }, true);
    gallery.classList.add('honor-series');
    controls.hidden = false;
    show(cover(row), false);
  }

  previous.addEventListener('click', () => advance(-1));
  next.addEventListener('click', () => advance(1));
  rotation.addEventListener('click', () => {
    playing = !playing;
    holdUntil = 0;
    keyboard = false;
    if (selected) selected.open = !playing;
    schedule();
  });
  slot.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || Date.now() - moved < 500) return;
    moved = Date.now();
    hold();
    schedule();
  });
  // Keyboard reading pauses the slideshow until the reader uses the mouse or
  // wheel again. Focus moved by a script after a key press otherwise matches
  // :focus-visible and would keep a mouse reader paused for good.
  const mouseAgain = e => {
    if (!keyboard || (e.pointerType && e.pointerType !== 'mouse')) return;
    keyboard = false;
    hold();
    schedule();
  };
  document.addEventListener('pointermove', mouseAgain, {passive:true});
  document.addEventListener('wheel', mouseAgain, {passive:true});
  layout.addEventListener('focusin', e => {
    keyboard = Boolean(e.target?.matches?.(':focus-visible'));
    schedule();
  });
  layout.addEventListener('focusout', e => {
    if (layout.contains(e.relatedTarget)) return;
    keyboard = false;
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  if (window.IntersectionObserver) {
    new window.IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      schedule();
    }).observe(preview);
  }
  const respectPreference = () => {
    if (limited() || motion.matches) playing = false;
    schedule();
  };
  connection?.addEventListener?.('change', respectPreference);
  motion.addEventListener('change', respectPreference);
  if (more) more.addEventListener('toggle', () => {
    if (!more.open && selected && more.contains(selected)) {
      selected.open = false;
      present(wide.matches ? featured[0] : null, cover(featured[0]));
    }
  });
  layout.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    if (!e.shiftKey && ['ArrowUp','ArrowDown','Home','End'].includes(e.key)) {
      const visible = visibleRows();
      const current = visible.findIndex(row => summary(row) === e.target);
      if (current < 0) return;
      const last = visible.length - 1;
      const index = e.key === 'Home' ? 0 : e.key === 'End' ? last :
        e.key === 'ArrowUp' ? Math.max(0, current - 1) : Math.min(last, current + 1);
      e.preventDefault();
      summary(visible[index]).focus();
      return;
    }
    if (!selected) return;
    const row = selected;
    if (e.key === 'Escape') {
      e.preventDefault();
      hold();
      row.open = false;
      if (!wide.matches) present(null);
      summary(row).focus({preventScroll:true});
      schedule();
    } else if (wide.matches && ((e.key === 'Tab' && e.shiftKey) || e.key === 'ArrowLeft') &&
               (e.target === heading || e.target === previous)) {
      e.preventDefault();
      summary(row).focus({preventScroll:true});
    } else if (wide.matches && e.key === 'ArrowRight' && e.target === summary(row)) {
      e.preventDefault();
      pinCurrent();
      heading.focus({preventScroll:true});
    }
  });
  wide.addEventListener('change', () => {
    const row = rows.find(item => item.open);
    if (row) present(row);
    else if (wide.matches) present(featured[0], cover(featured[0]));
    else present(null);
  });
  // Clicking a second citation of the same photo does not fire hashchange.
  document.querySelectorAll('a[href^="#award-"]').forEach(link => {
    link.addEventListener('click', e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey ||
          e.button || link.hash !== location.hash) return;
      e.preventDefault();
      revealFragment();
    });
  });
  window.addEventListener('hashchange', revealFragment);
  if (!revealFragment() && wide.matches) present(featured[0], cover(featured[0]));
})();
