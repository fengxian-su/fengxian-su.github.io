(() => {
  'use strict';
  const zh = document.documentElement?.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const $ = selector => document.querySelector(selector);
  const group = selector => Array.from(document.querySelectorAll(selector));
  function select(buttons, chosen) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === chosen));
  }

  // The four scenes are in the same captioned file used on the home page.
  const player = $('.player');
  const film = $('.player video');
  const preview = $('.film-preview');
  const status = $('.film-status');
  const transport = $('.transport');
  const play = $('.play');
  const expand = $('.expand');
  const seek = $('.transport input');
  const clock = $('.clock');
  const chapters = group('.chapters button');
  const speed = $('.speed');
  const frames = $('.frames-toggle');
  const board = $('#frame-board');
  const stills = group('.stills button');
  const [previous, next] = group('.steps button');
  const counter = $('.frame-number');
  const note = $('.film-note');
  const filmNote = note.textContent;
  const frameLink = $('.frame-link');
  const guideLabel = $('#guide-label');
  const sheetToggle = $('#compare-frames');
  const sheet = $('#contact-sheet');
  const sheetButtons = group('.capture-row button');
  const panel = $('#film-scenes');
  const movie = $('.film');

  // Zero-based frames of the 24 fps edit, not the cameras' original time bases.
  // film-strip.webp contains these same frames row by row, without the caption band.
  const fps = 24;
  const duration = seek.max, timeStep = seek.getAttribute('step');
  const timeLabel = seek.getAttribute('aria-label');
  const failureMessage = status.textContent;
  const frameCount = Number(duration) * fps;
  const moments = [
    [[7, tr('Level', '水平放置'), tr('Look for faint vertical bands just to the right of the source.', '看左侧声源右方的竖直条纹。')],
     [68, tr('Slight tilt', '小角度倾斜'), tr('As the source tilts, the bands turn with it.', '声源偏转时，条纹也随之转动。')],
     [108, tr('Steeper tilt', '大角度倾斜'), tr('Compare the angle of the bands with the face of the source on the left.', '对比条纹方向和左侧声源端面的倾角。')]],
    [[224, tr('Approach', '逐渐靠近'), tr('Follow the tip of the wick as the candle approaches the source.', '蜡烛靠近声源时，请留意烛芯尖端。')],
     [276, tr('Bent flame', '火焰偏转'), tr('The flame bends to the right, away from the source.', '火焰向右弯曲，偏离声源。')],
     [379, tr('Bare wick', '只剩烛芯'), tr('The wick is still visible, but the bright flame above it is gone.', '烛芯仍然可见，上方明亮的火焰已经消失。')]],
    [[390, tr('At the rim', '贴近喷口'), tr('The base of the flame touches the burner rim.', '火焰底部紧贴燃烧器边缘。')],
     [559, tr('Lift-off', '火焰抬升'), tr('Watch the base of the flame pull away from the left side of the rim.', '观察火焰根部如何脱离喷口左边缘。')],
     [574, tr('Flame out', '火焰熄灭'), tr('The flame has gone out. The burner has stayed in place.', '火焰已经熄灭，燃烧器的位置没有变化。')]],
    [[608, tr('Blue cap', '蓝色火焰帽'), tr('Look for a blue glow on one side of the droplet.', '留意液滴一侧的蓝色火焰。')],
     [705, tr('Fading cap', '逐渐变暗'), tr('The glow fades while the drop stays in place.', '液滴保持原位，蓝光逐渐变暗。')],
     [742, tr('Fuel remains', '燃料仍在'), tr('The flame is gone, but liquid fuel remains on the support.', '火焰消失后，支架上还有液态燃料。')]]
  ];
  const stillFrames = moments.flat().map(([frame]) => frame);
  const sceneAt = time => chapters.filter(button => Number(button.dataset.start) <= time).pop();
  function closestStill(scene, frame) {
    const cues = moments[scene];
    return cues.reduce((best, cue) =>
      Math.abs(cue[0] - frame) < Math.abs(best[0] - frame) ? cue : best)[0];
  }
  // The displayed film number starts at 1. Only the twelve named stills
  // have a matching offline image. Never publish a transient playback time.
  let activeMoment = null;
  const clipboard = ['http:', 'https:'].includes(location.protocol) && window.navigator?.clipboard;
  let canCopy = Boolean(clipboard?.writeText);
  function labelLink() {
    const label = canCopy ? tr('Copy frame link', '复制此帧链接') : zh ? '打开第 ' + (activeMoment[0] + 1) + ' 帧 ↗' : 'Open frame ' + (activeMoment[0] + 1) + ' ↗';
    if (frameLink.textContent !== label) frameLink.textContent = label;
  }
  function updateMoment(scene) {
    const frame = currentFrame();
    const cue = !board.hidden && film.paused ? moments[scene].find(([n]) => n === frame) ?? null : null;
    if (activeMoment === cue) return;
    activeMoment = cue;
    if (!sheet.hidden) markSheet();
    frameLink.hidden = !cue;
    note.textContent = cue ? cue[2] : filmNote;
    if (!cue) {
      frameLink.removeAttribute('href');
      return;
    }
    frameLink.setAttribute('href', '?scene=' + chapters[scene].dataset.clip + '&frame=' + (frame + 1) + '#film');
    labelLink();
  }
  frameLink.addEventListener('click', async event => {
    if (!canCopy || !activeMoment || event.defaultPrevented || event.button > 0 ||
        event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    const selected = activeMoment;
    try {
      await clipboard.writeText(frameLink.href);
      if (selected !== activeMoment) return;
      frameLink.textContent = tr('Frame link copied', '已复制此帧链接');
      window.setTimeout(() => { if (selected === activeMoment) labelLink(); }, 1800);
    } catch {
      // Retain a normal link for long-press, context menus and a new tab.
      canCopy = false;
      if (activeMoment) labelLink();
    }
  });
  // A mobile browser can defer metadata until Play. Keep one requested time
  // for the controls and preview, so a later tap always replaces the first.
  let pendingTime = null;
  let decoded = film.readyState >= 2;
  let stillOnly = false;
  let retrying = false;
  let playRequest = 0;
  const cannotSeek = () => film.error || (stillOnly && !retrying);
  const position = () => pendingTime ?? film.currentTime;
  const currentFrame = () => Math.min(frameCount - 1, Math.floor(position() * fps));
  function setStillOnly(on) {
    // An unavailable movie has twelve usable stops. Keep this scale through
    // a retry, until the selected frame has actually decoded.
    stillOnly = on;
    retrying = false;
    seek.max = on ? String(stillFrames.length - 1) : duration;
    seek.step = on ? '1' : timeStep;
    seek.setAttribute('aria-label', on ? tr('Available still', '可用关键帧') : timeLabel);
    status.hidden = !on;
    if (on) status.textContent = failureMessage;
    labelGuide();
    updateButton();
  }
  function goTo(time, needVideo = true) {
    pendingTime = !film.readyState || cannotSeek() ? time : null;
    if (!cannotSeek()) {
      if (needVideo && !film.readyState) film.preload = 'auto';
      // Some players reject seeks before metadata. The latest request
      // remains available to loadedmetadata and to the offline preview.
      try { film.currentTime = time; }
      catch {
        pendingTime = time;
        decoded = false;
        if (film.readyState) {
          // A non-seekable player may throw even after metadata without
          // raising a media error. Keep the requested scene in that case.
          unavailable(time);
          return;
        }
      }
    }
    updateTrack();
  }
  function freeze(frame) {
    ++playRequest;
    film.setAttribute('data-start-paused', '');
    if (!film.paused) film.pause();
    const hasStill = stillFrames.includes(frame);
    // Seek inside the requested frame to avoid rounding into its neighbour.
    goTo((frame + 0.5) / fps, !hasStill);
  }
  function chooseMoment(scene, index) {
    const frame = moments[scene][index][0];
    freeze(frame);
    // Keep the reader's other model settings on this page. The share link
    // above includes only the selected scene and film frame.
    if (!window.history?.replaceState) return;
    const params = new URLSearchParams(location.search);
    params.set('scene', chapters[scene].dataset.clip);
    params.set('frame', String(frame + 1));
    const url = '?' + params + '#film';
    if (url === location.search + location.hash) return;
    try { window.history.replaceState(window.history.state, '', url); }
    catch { /* Local files may not allow replacing the query string. */ }
  }
  function labelGuide() {
    const firstFrame = !board.hidden || stillOnly;
    panel.setAttribute('data-view', firstFrame ? 'stills' : 'film');
    guideLabel.textContent = !sheet.hidden ? tr('Choose a still to enlarge', '选取关键帧放大查看') :
      (firstFrame ? tr('First still of each scene', '各段首张关键帧') : tr('Choose a scene', '选择一段实验'));
  }
  function setBoardVisible(open) {
    board.hidden = !open;
    frames.setAttribute('aria-expanded', String(open));
    labelGuide();
  }
  function showBoard(open, cue) {
    setBoardVisible(open);
    // A cached start frame does not guarantee that a later cue has decoded.
    if (cue != null) decoded = false;
    if (open) freeze(cue ?? currentFrame());
    else updateTrack();
  }
  function step(delta) {
    // A failed film cannot provide the intermediate frames. Keep the same
    // two controls useful for moving through the available images instead.
    if (stillOnly) {
      const frame = currentFrame();
      const at = delta < 0 ? stillFrames.filter(n => n < frame).length - 1 :
        stillFrames.findIndex(n => n > frame);
      if (at >= 0) chooseMoment(Math.floor(at / stills.length), at % stills.length);
      return;
    }
    freeze(Math.max(0, Math.min(frameCount - 1, currentFrame() + delta)));
  }
  function setBoundary(button, atEnd) {
    // A focused native button loses focus as soon as it is disabled. Keep the
    // last frame reachable with the keyboard shortcuts until focus moves on.
    button.setAttribute('aria-disabled', String(atEnd));
    button.disabled = atEnd && document.activeElement !== button;
  }
  function updateBoard(scene) {
    const frame = currentFrame();
    const label = tr('Film frame ', '视频帧 ') + (frame + 1) + ' / ' + frameCount;
    if (counter.textContent !== label) counter.textContent = label;
    const unit = zh ? (stillOnly ? '张关键帧' : '帧') : (stillOnly ? 'available still' : 'film frame');
    const prevLabel=(zh?'上一':'Previous ')+unit, nextLabel=(zh?'下一':'Next ')+unit;
    if (next.getAttribute('aria-label') !== nextLabel) {
      previous.setAttribute('aria-label', prevLabel);
      previous.setAttribute('title', prevLabel + ' (,)');
      next.setAttribute('aria-label', nextLabel);
      next.setAttribute('title', nextLabel + ' (.)');
    }
    setBoundary(previous, frame <= (stillOnly ? stillFrames[0] : 0));
    setBoundary(next, frame >= (stillOnly ? stillFrames[stillFrames.length - 1] : frameCount - 1));
    stills.forEach((button, index) => {
      const [target, label] = moments[scene][index];
      if (button.textContent !== label) {
        button.textContent = label;
        button.setAttribute('aria-label', zh ? label+'，视频第 '+(target+1)+' 帧' : label + ', film frame ' + (target + 1));
        button.style.setProperty('--row', scene * 100 / (moments.length - 1) + '%');
      }
      button.setAttribute('aria-current', String(frame === target));
      if (film.paused && frame === target) button.setAttribute('aria-describedby', 'film-note');
      else button.removeAttribute('aria-describedby');
    });
  }
  function updateClock() {
    const paused = film.paused || film.ended;
    // The keyboard seek step is 0.05 s. Whole seconds hide most key presses.
    const seconds = paused ? position().toFixed(2) : String(Math.floor(position()));
    clock.textContent = '0:' + seconds.padStart(paused ? 5 : 2, '0');
    if (stillOnly) {
      const index = stillFrames.indexOf(currentFrame());
      if (index < 0) return;
      seek.value = String(index);
      const label = moments[Math.floor(index / stills.length)][index % stills.length][1];
      seek.setAttribute('aria-valuetext', zh ? '第 '+(index+1)+' / '+stillFrames.length+' 张关键帧，'+label+'，视频第 '+(stillFrames[index]+1)+' 帧' : 'Still ' + (index + 1) + ' of ' + stillFrames.length +
        ', ' + label + ', film frame ' + (stillFrames[index] + 1));
    } else {
      seek.value = position();
      seek.setAttribute('aria-valuetext', zh ? position().toFixed(2)+' 秒，共 '+duration+' 秒' : position().toFixed(2) + ' seconds of ' + duration + ' seconds');
    }
  }
  function playFrom(time) {
    const ticket = ++playRequest;
    function refused(error) {
      // A pause or a later selection can reject an earlier play() promise.
      if (ticket !== playRequest || error?.name === 'AbortError') return;
      if (retrying || error?.name === 'NotSupportedError') unavailable();
    }
    if (cannotSeek()) {
      time ??= position();
      retrying = true;
      film.defaultPlaybackRate = film.playbackRate;
      status.textContent = tr('Retrying video. You can keep browsing the 12 stills.', '正在重新加载视频，你可以继续浏览 12 张关键帧。');
      try { film.load(); }
      catch { unavailable(); return; }
    }
    if (time != null) goTo(time);
    if (cannotSeek()) return;
    try { film.play()?.catch(refused); }
    catch (error) { refused(error); }
  }
  const toggle = () => {
    if (film.paused || film.error) playFrom();
    else film.pause();
  };
  function updatePlayer() {
    const paused = film.paused || film.ended;
    counter.setAttribute('aria-live', paused ? 'polite' : 'off');
    updateTrack();
    updateButton();
  }
  function updateButton() {
    const paused = film.paused || film.ended || cannotSeek();
    play.setAttribute('aria-label', cannotSeek() ? tr('Retry film', '重新加载视频') : paused ? tr('Play film', '播放视频') : tr('Pause film', '暂停视频'));
    $('#play-icon').setAttribute('d', paused ? 'M6 3L21 12L6 21Z' : 'M5 4H10V20H5ZM14 4H19V20H14Z');
  }
  function updatePreview(scene) {
    // The presentation has four full-size captioned stills. The other eight
    // key frames already exist in the contact sheet alongside the film.
    const frame = currentFrame();
    // Once decoded, let the native video retain its last frame during seeks.
    // Switching back to a still on each arrow press would flicker.
    if (film.readyState >= 2 && !film.seeking && !cannotSeek() && pendingTime === null) decoded = true;
    preview.hidden = !film.error && (decoded || (!frame && board.hidden));
    if (preview.hidden) return;
    const index = moments[scene].findIndex(([target]) => frame === target);
    const chapter = chapters[scene];
    preview.textContent = '';
    if (frame === Number(chapter.dataset.frame)) {
      preview.setAttribute('data-source', 'poster');
      preview.style.setProperty('--poster', 'url("' + chapter.dataset.poster + '")');
    } else if (index >= 0) {
      preview.setAttribute('data-source', 'strip');
      preview.style.setProperty('--col', index * 50 + '%');
      preview.style.setProperty('--row', scene * 100 / (moments.length - 1) + '%');
    } else {
      preview.removeAttribute('data-source');
      preview.textContent = film.error ? tr('Press Play to retry.', '点播放重试。') : zh ? '正在加载第 '+(frame+1)+' 帧…' : 'Loading frame ' + (frame + 1) + '…';
    }
  }
  function updateTrack() {
    if (stillOnly && retrying && film.readyState >= 2 && !film.error && !film.seeking && pendingTime === null) {
      setStillOnly(false);
    }
    updateClock();
    const current = sceneAt(position());
    if (current) {
      select(chapters, current);
      const scene = chapters.indexOf(current);
      if (!board.hidden) updateBoard(scene);
      updateMoment(scene);
      updatePreview(scene);
    }
  }
  function revealFilm(event) {
    if (player.getBoundingClientRect().top < 56) {
      player.scrollIntoView({block: 'start'});
      if (event.detail === 0) play.focus();
    }
  }
  chapters.forEach((scene, index) => {
    scene.disabled = false;
    scene.addEventListener('click', event => {
      if (board.hidden && !stillOnly) {
        playFrom(Number(scene.dataset.start));
      } else {
        chooseMoment(index, 0);
      }
      revealFilm(event);
    });
  });
  // The sheet and the player use the very same twelve frames. A reader can
  // compare the four runs without leaving the page or loading another movie.
  let sheetIndex = 0;
  let openedForSheet = false;
  function markSheet() {
    const selected = activeMoment ? stillFrames.indexOf(activeMoment[0]) : -1;
    if (selected !== -1) sheetIndex = selected;
    sheetButtons.forEach((button, i) => {
      button.tabIndex = i === sheetIndex ? 0 : -1;
      button.setAttribute('aria-current', String(i === selected));
    });
  }
  function displaySheet(open) {
    sheet.hidden = !open;
    panel.hidden = open;
    sheetToggle.setAttribute('aria-expanded', String(open));
    sheetToggle.textContent = open ? tr('Scene guide', '分段导览') : tr('Compare stills', '对比关键帧');
    if (open) {
      movie.setAttribute('data-comparing', '');
      openedForSheet = board.hidden && !stillOnly;
      if (!activeMoment) {
        const scene = chapters.indexOf(sceneAt(position()));
        showBoard(true, closestStill(scene, currentFrame()));
      }
      markSheet();
    } else {
      movie.removeAttribute('data-comparing');
      if (openedForSheet && !stillOnly && !board.hidden) showBoard(false);
    }
    labelGuide();
  }
  function inspectStill(i) {
    const scene = Math.floor(i / stills.length);
    if (board.hidden) {
      openedForSheet = !stillOnly;
      setBoardVisible(true);
    }
    chooseMoment(scene, i % stills.length);
  }
  sheetButtons.forEach((button, i) => {
    const row = Math.floor(i / stills.length), col = i % stills.length;
    const [frame, label, observation] = moments[row][col];
    button.textContent = label;
    button.setAttribute('aria-label', zh ? label+'，视频第 '+(frame+1)+' 帧。'+observation : label + ', film frame ' + (frame + 1) + '. ' + observation);
    button.style.setProperty('--col', col * 100 / (stills.length - 1) + '%');
    button.style.setProperty('--row', row * 100 / (moments.length - 1) + '%');
    button.addEventListener('click', event => {
      inspectStill(i);
      revealFilm(event);
    });
    button.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        displaySheet(false);
        sheetToggle.focus();
        return;
      }
      const delta = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -stills.length, ArrowDown: stills.length}[event.key];
      if (!delta) return;
      event.preventDefault();
      const target = i + delta;
      if (target < 0 || target >= sheetButtons.length) return;
      inspectStill(target);
      sheetButtons[target].focus();
    });
  });
  sheetToggle.hidden = false;
  labelGuide();
  sheetToggle.addEventListener('click', () => displaySheet(sheet.hidden));
  frames.addEventListener('click', () => {
    openedForSheet = false;
    showBoard(board.hidden);
  });
  stills.forEach((button, index) => {
    button.addEventListener('click', () => {
      const scene = chapters.findIndex(chapter => chapter.getAttribute('aria-pressed') === 'true');
      chooseMoment(scene, index);
    });
    button.addEventListener('keydown', event => {
      if (event.altKey || event.shiftKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!delta) return;
      event.preventDefault();
      const scene = chapters.findIndex(chapter => chapter.getAttribute('aria-pressed') === 'true');
      const at = scene * stills.length + index + delta;
      if (at < 0 || at >= moments.length * stills.length) return;
      chooseMoment(Math.floor(at / stills.length), at % stills.length);
      stills[at % stills.length].focus({preventScroll:true});
    });
  });
  for (const [button, delta] of [[previous, -1], [next, 1]]) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') !== 'true') step(delta);
    });
    button.addEventListener('blur', () => {
      if (button.getAttribute('aria-disabled') === 'true') button.disabled = true;
    });
  }
  player.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!event.repeat) toggle();
      return;
    }
    if (event.key !== ',' && event.key !== '.') return;
    event.preventDefault();
    if (board.hidden) showBoard(true);
    step(event.key === ',' ? -1 : 1);
  });
  speed.addEventListener('click', () => {
    film.playbackRate = film.playbackRate === 1 ? 0.5 : film.playbackRate === 0.5 ? 0.25 : 1;
  });
  film.addEventListener('ratechange', () => {
    speed.textContent = film.playbackRate + '×';
    speed.setAttribute('aria-label', tr('Change playback speed, currently ', '调整播放速度，当前 ') + speed.textContent);
  });
  for (const event of ['pause', 'play', 'ended']) film.addEventListener(event, updatePlayer);
  film.addEventListener('loadedmetadata', () => {
    if (cannotSeek()) return;
    const time = pendingTime;
    pendingTime = null;
    if (time != null && film.currentTime !== time) goTo(time, false);
    else updateTrack();
  });
  for (const event of ['timeupdate', 'seeked', 'loadeddata', 'canplay']) film.addEventListener(event, updateTrack);
  // Let quick seeks use the last decoded frame without a flash. If the
  // network stalls, show the selected still instead of an earlier experiment.
  for (const event of ['stalled', 'waiting']) film.addEventListener(event, () => {
    if (board.hidden || film.error || (film.readyState >= 2 && !film.seeking)) return;
    decoded = false;
    updateTrack();
  });
  play.addEventListener('click', toggle);
  film.addEventListener('click', toggle);
  seek.addEventListener('input', () => {
    const value = Number(seek.value);
    if (stillOnly) chooseMoment(Math.floor(value / stills.length), value % stills.length);
    else goTo(value);
  });
  if (player.requestFullscreen && document.fullscreenEnabled) {
    expand.addEventListener('click', () => {
      const action = document.fullscreenElement === player ? document.exitFullscreen() : player.requestFullscreen();
      action.catch(() => { film.controls = true; });
    });
    document.addEventListener('fullscreenchange', () => {
      expand.setAttribute('aria-label', document.fullscreenElement === player ? tr('Exit full screen', '退出全屏') : tr('Enter full screen', '进入全屏'));
    });
  } else if (film.webkitEnterFullscreen) {
    expand.addEventListener('click', () => film.webkitEnterFullscreen());
  } else expand.hidden = true;
  transport.hidden = false;
  film.controls = false;
  updatePlayer();

  // Match the captioned frame in Present, even before metadata arrives.
  const params = new URLSearchParams(location.search);
  const sceneName = params.get('scene');
  const linkedScene = chapters.find(button => button.dataset.clip === sceneName);
  if (linkedScene && location.hash === '#film' && film.paused && !film.currentTime) {
    const ids = params.getAll('frame');
    const selected = ids.length === 1 && moments[chapters.indexOf(linkedScene)]
      .find(([frame]) => String(frame + 1) === ids[0]);
    showBoard(true, selected ? selected[0] : Number(linkedScene.dataset.frame));
  }
  function unavailable(requestedTime) {
    decoded = false;
    setStillOnly(true);
    const scene = typeof requestedTime === 'number'
      ? sceneAt(requestedTime)
      : chapters.find(button => button.getAttribute('aria-pressed') === 'true');
    // A playback or seek error may arrive between saved images. Snap to a
    // real still within this scene, never to a closer image across a cut.
    let cue = Number(scene.dataset.frame);
    const frame = currentFrame();
    if (!board.hidden || stillFrames.includes(frame)) {
      cue = closestStill(chapters.indexOf(scene), frame);
    }
    showBoard(true, cue);
  }
  film.addEventListener('error', unavailable);
  if (film.error) unavailable();

  // The abstract and the rate comparison link to figures inside the method notes.
  for (const hash of ['#apparatus', '#regime-map']) {
    const figure = $(hash);
    if (!figure) continue;
    const notes = figure.closest('details');
    const revealSetup = () => {
      if (location.hash !== hash) return;
      if (notes) notes.open = true;
      requestAnimationFrame(() => {
        if (location.hash === hash) figure.scrollIntoView({block: 'start'});
      });
    };
    // Reopening the same fragment does not fire hashchange. Expand before
    // native navigation, then let arrow keys continue at the selected point.
    for (const link of group('a[href="' + hash + '"]')) link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (notes) notes.open = true;
      if (event.detail === 0) requestAnimationFrame(() => {
        if (location.hash === hash) $(hash + ' input:checked')?.focus({preventScroll:true});
      });
    });
    window.addEventListener('hashchange', revealSetup);
    revealSetup();
  }

  // The infrared sequences are independent runs, with different timescales.
  const cases = group('.regimes button');
  const strips = group('.thermal img');
  const times = group('.ir-times button');
  const closeup = $('#ir-closeup');
  const frame = $('#ir-frame');
  const prevIR = $('#ir-prev'), nextIR = $('#ir-next');
  // Fixed windows on the four original composite thermograms. Each frame has
  // its own source boundaries, as the panels in the paper have unequal widths.
  const windows = [
    [0, 337, 677, 1015, 1327, 1601],
    [0, 333, 664, 980, 1304, 1601],
    [0, 327, 650, 975, 1286, 1601],
    [0, 325, 648, 958, 1272, 1601]
  ];
  const runNames = [tr('Sound off', '关闭超声'), tr('Ignition fails', '未能点燃'), tr('Partial cap', '局部燃烧'), tr('Full wrap', '完全包覆')];
  let inspected;
  function inspect(index, focus = false) {
    const run = Math.floor(index / 5), point = index % 5;
    const strip = strips[run], boundaries = windows[run];
    const x = boundaries[point] + 3, width = boundaries[point + 1] - x - 3;
    const caption = runNames[run] + ' · ' + times[index].textContent;
    frame.src = strip.getAttribute('src');
    frame.setAttribute('height', strip.getAttribute('height'));
    frame.alt = tr('Enlarged infrared frame. ', '红外图像放大。') + caption;
    frame.style.setProperty('--size', 100 * 1601 / width + '%');
    frame.style.setProperty('--offset', -100 * x / width + '%');
    $('.ir-window').style.setProperty('--ratio', width + ' / ' + strip.getAttribute('height'));
    $('#ir-label').textContent = caption;
    prevIR.setAttribute('aria-disabled', String(point === 0));
    nextIR.setAttribute('aria-disabled', String(point === 4));
    inspected = index;
    closeup.hidden = false;
    select(times, times[index]);
    if (focus) times[index].focus();
  }
  function dismiss(returnFocus = false) {
    const restore = returnFocus && !closeup.hidden ? times[inspected] : null;
    select(times, null);
    closeup.hidden = true;
    restore?.focus();
  }
  function shift(index, step, focus) {
    if ((step < 0 && index % 5 === 0) || (step > 0 && index % 5 === 4)) return;
    inspect(index + step, focus);
  }
  function move(event,index,focus) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.key === 'Escape') { dismiss(true); return; }
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (step) { event.preventDefault(); shift(index,step,focus); }
  }
  times.forEach((button,i) => {
    button.disabled = false;
    button.setAttribute('aria-controls', 'ir-closeup');
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', tr('Inspect ', '查看') + runNames[Math.floor(i / 5)] + tr(' at ', '，时间 ') + button.textContent);
    button.addEventListener('click', event => {
      if (!closeup.hidden && inspected === i) { dismiss(); return; }
      inspect(i);
      closeup.scrollIntoView({block:'nearest'});
      if (event.detail === 0) $('#ir-close').focus();
    });
    button.addEventListener('keydown', e=>move(e,i,true));
  });
  prevIR.addEventListener('click', () => shift(inspected,-1,false));
  nextIR.addEventListener('click', () => shift(inspected,1,false));
  closeup.addEventListener('keydown', e=>move(e,inspected,false));
  $('#ir-close').addEventListener('click', () => dismiss(true));
  $('#regime-hint').hidden = false;
  for (const choice of cases) {
    choice.disabled = false;
    document.getElementById(choice.getAttribute('aria-controls')).hidden = choice.getAttribute('aria-pressed') !== 'true';
    choice.addEventListener('click', () => {
      if (choice.getAttribute('aria-pressed') !== 'true') dismiss();
      select(cases, choice);
      for (const button of cases) {
        document.getElementById(button.getAttribute('aria-controls')).hidden = button !== choice;
      }
    });
    choice.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      const target = cases[(cases.indexOf(choice)+step+cases.length)%cases.length];
      target.focus();
      target.click();
    });
  }
})();
