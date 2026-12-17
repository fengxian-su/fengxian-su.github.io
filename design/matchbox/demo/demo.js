// Stanford ME310 spring report, pp. 75–77, especially Table 7.3.
// A local demonstration of two sample wearers. Time advances only on command.
(() => {
  const root = document.documentElement;
  const zh=root?.lang==='zh-Hans';
  const tr=(en,cn)=>zh?cn:en;
  const interestsZh={biking:'骑行', robotics:'机器人', chess:'国际象棋'};
  const topics = [...document.querySelectorAll('[data-topic]')];
  const people = [...document.querySelectorAll('.person')];
  const bands = people.map(person => person.querySelector('.accept'));
  const status = document.getElementById('status');
  const skip = document.querySelector('.no-reply');
  const reset = document.querySelector('.reset');
  const open = document.querySelector('.view-match');
  const card = document.querySelector('dialog');
  const views = [...card.querySelectorAll('.as button')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['Alice', 'Bob'];
  const interests = {biking:'cycling', robotics:'robotics', chess:'chess'};

  // Each row describes the two visible device states. A confirmed connection
  // remains in the app even after one or both wearers return to searching.
  const states = {
    match:   ['match', 'match'],
    alice:   ['chat', 'match'],
    bob:     ['match', 'chat'],
    both:    ['chat', 'chat'],
    leftA:   ['search', 'chat'],
    leftB:   ['chat', 'search'],
    done:    ['search', 'search'],
    quiet:   ['search', 'search'],
    late:    ['search', 'search'],
    stopped: ['search', 'search']
  };
  const confirmed = () => ['both','leftA','leftB','done'].includes(state);
  const alone = () => state === 'alice' || state === 'bob';
  const seconds = () => alone() ? 30 : 60;
  const embedded = window.parent !== window;
  const project = embedded ? null : document.querySelector('.project-link');
  const canResume = ['https:', 'http:'].includes(location.protocol) && location.origin !== 'null';
  let topic = 'biking', state = 'match', contactView = 0;
  let previous = null;

  // ME310 spring report, p. 75. The two badges signal as a pair. A lazy
  // iframe may load while the audience is still watching the film above it.
  const lamps = people.map(person => person.querySelector('.lamps'));
  const canPulse = lamps.every(light => light.animate);
  let observer;
  let pulses = [];
  function signal() {
    observer?.disconnect();
    observer = null;
    pulses.forEach(pulse => pulse?.cancel());
    pulses = [];
    if (!canReplay()) return;
    pulses = lamps.map(light => light.animate(
      [{opacity:1}, {opacity:.25}, {opacity:1}],
      {duration:1350, iterations:3, easing:'ease-in-out'}
    ));
  }
  if (window.IntersectionObserver && canPulse && !reduce.matches) {
    observer = new window.IntersectionObserver(entries => {
      if (observer && entries.some(entry => entry.intersectionRatio >= .5)) signal();
    }, {threshold:.5});
    observer.observe(document.querySelector('.people'));
  }
  function canReplay() {
    return state === 'match' && canPulse && !reduce.matches;
  }
  function resetLabel() {
    if (canReplay()) return tr('Replay lights','重播灯光');
    return ['quiet','late','stopped','done'].includes(state) ? tr('Try again','再试一次') : tr('Reset','重置');
  }
  reduce.addEventListener?.('change', () => {
    reset.textContent = resetLabel();
    if (reduce.matches) signal();
  });

  // Both routes use the same sample IDs. Neither the URL that opened the
  // demo nor any of the displayed contact fields belong in the return link.
  function selection() {
    const view = card.open && confirmed() ? '.' + contactView : '';
    return '#resume=' + topic + '.' + state + view;
  }
  function notify() {
    const fragment = selection();
    if (!embedded) {
      // A modal makes the main page inert. Move the one link into its bar
      // so the reader can return with either wearer's view still open.
      const slot = card.open ? card.querySelector('.bar') : document.querySelector('main');
      if (project.parentElement !== slot) slot.prepend(project);
      // The article accepts resume messages only on HTTP(S). On disk,
      // link directly to its file instead of opening a directory listing.
      project.setAttribute('href', canResume ? '../' + fragment : '../index.html');
    } else if (location.origin !== 'null') {
      window.parent.postMessage('matchbox:resume:' + fragment, location.origin);
    }
  }
  window.addEventListener('message', event => {
    if (embedded && event.source === window.parent && event.origin === location.origin && event.data === 'matchbox:ping') notify();
  });
  if (!embedded) {
    document.querySelectorAll('.standalone').forEach(element => { element.hidden = false; });
    root.classList.add('stage');
    project.addEventListener('click', event => {
      if (!canResume || !window.history?.replaceState || event.defaultPrevented ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button > 0 || project.target) return;
      // A cold Back reloads the demo from this entry. Only carry the
      // current example, even when the original link had extra parameters.
      const here = new URL(location.href);
      here.search = '';
      here.hash = selection();
      if (here.href === location.href) return;
      try { window.history.replaceState(window.history.state, '', here); }
      catch { /* Read-only history must not block native navigation. */ }
    });
  }

  function renderMatch(view) {
    contactView = view;
    const other = names[1-view];
    views.forEach((button,i) => button.setAttribute('aria-pressed',String(i === view)));
    card.querySelector('.contact-title i').textContent = other.slice(0,2).toUpperCase();
    card.querySelector('#contact-title').textContent = other;
    card.querySelector('.contact-reason strong').textContent = zh ? '你们都喜欢'+interestsZh[topic]+'。' : 'You both enjoy ' + interests[topic] + '.';
    card.querySelector('.contact-details span').textContent = other.toLowerCase() + '@example.org';
  }
  function showCard(view=0) {
    if (!confirmed() || !card.showModal) return;
    renderMatch(view);
    if (!card.open) card.showModal();
    notify();
  }
  open.addEventListener('click', () => {
    if (!confirmed() || !card.showModal || card.open) return;
    // A tap can leave focus on another wristband. Give native dismissal
    // the correct return target and keep the last view for this pair.
    if (document.activeElement !== open) open.focus({preventScroll:true});
    showCard(contactView);
  });
  views.forEach((button,i) => button.addEventListener('click', () => showCard(i)));
  card.addEventListener('close', () => {
    if (card.open) return;
    // The close event is queued. A quick Tab or tap can already have
    // reached the next control by the time it arrives.
    const active = document.activeElement;
    if (confirmed() && (!active || active === document.body || card.contains(active))) open.focus();
    notify();
  });
  card.addEventListener('click', e => {
    if (e.target !== card) return;
    const r = card.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) card.close();
  });

  function draw(person,i) {
    const mode = states[state][i];
    const chat = mode === 'chat', search = mode === 'search';
    const own = names[i], other = names[1-i], label = interests[topic];
    const band = bands[i], badge = person.querySelector('.badge');
    const image = person.querySelector('.original');
    const screen = person.querySelector('.screen');
    if (previous && !reduce.matches && screen.animate &&
        (previous.topic !== topic || states[previous.state][i] !== mode)) {
      screen.animate([{filter:'brightness(.79)'},{filter:'brightness(1)'}], {duration:200});
    }
    person.classList.toggle('accepted', chat);
    person.classList.toggle('searching', search);
    const display = mode.toUpperCase();
    const matchLabel=search ? '正在寻找新搭档。' : '与 '+other+' 的共同兴趣是'+interestsZh[topic]+'。';
    badge.setAttribute('aria-label', zh ? own+' 的胸牌显示 '+display+'。'+matchLabel+
      (chat && alone()?'正在等待 '+other+' 同意。':'') : own + '’s badge. ' + display + '. ' +
      (search ? 'Searching for a new match.' : other + ', ' + label + '.') +
      (chat && alone() ? ' Waiting for ' + other + ' to accept.' : ''));
    person.querySelector('small').textContent = search ? 'Searching…' : chat ? 'chatting with' : 'Match';
    person.querySelector('.interest').textContent = chat ? 'You both enjoy ' + label + '!' : label;
    person.querySelector('.symbol').src = topic + '.png';
    // The team's original e-ink screens are available for Alice and chess.
    if (image) {
      image.hidden = search || topic !== 'chess';
      image.src = chat ? '../shared-interest.png' : 'chess-match.png';
      person.querySelector('.display').hidden = !image.hidden;
    }
    band.disabled = search;
    const action = search ? own : own + (chat ? tr(' · Exit',' · 退出') : tr(' · Accept',' · 接受'));
    band.querySelector('.owner').textContent = action;
    band.querySelector('.lcd b').textContent = display;
    band.querySelector('.lcd span').textContent = search ? 'Nearby' : other + ' · ' + label;
    band.setAttribute('aria-label', zh ? action+'。手环显示 '+display+'。'+matchLabel : action + '. Wristband reads ' + display + '. ' +
      (search ? 'Searching for a new match.' : other + ', ' + label + '.'));
    band.title = zh ? (search ? '正在搜索' : chat ? '退出对话' : '以 '+own+' 的身份接受配对') :
      search ? 'Searching' : chat ? 'Exit chat' : 'Accept on ' + own + '’s wristband';
  }

  function update() {
    root.dataset.topic = topic;
    root.classList.toggle('searching', states[state].every(mode => mode === 'search'));
    topics.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.topic === topic)));
    people.forEach(draw);
    skip.hidden = !(alone() || state === 'match');
    skip.textContent = zh ? '不回应 · '+seconds()+' 秒' : 'No reply · +' + seconds() + ' s';
    skip.title = zh ? '快进 '+seconds()+' 秒' : 'Skip ahead ' + seconds() + ' seconds';
    skip.setAttribute('aria-label', zh ? '模拟 '+seconds()+' 秒内未回应' : 'No reply. Simulate ' + seconds() + ' seconds without a reply');
    open.hidden = !confirmed() || !card.showModal;
    reset.textContent = resetLabel();
    if (state === 'match') {
      if (previous || !observer) signal();
    } else pulses.forEach((pulse,i) => {
      if (states[state][i] !== 'match') pulse?.cancel();
    });
    status.textContent = zh ? {
      match:'灯光同色表示找到搭档。点一只手环接受建议。',
      alice:'Alice 已接受，等待 Bob 回应。尚未交换邮箱。',
      bob:'Bob 已接受，等待 Alice 回应。尚未交换邮箱。',
      both:open.hidden?'双方都已接受配对。':'双方都已接受。选“查看配对”可看到对方的邮箱。',
      leftA:'Alice 已退出，配对仍保留在演示中。',
      leftB:'Bob 已退出，配对仍保留在演示中。',
      done:'已重新搜索，系统不会再次自动匹配这两个人。',
      quiet:'60 秒内无人接受。未交换邮箱，5 分钟内不会再次匹配。',
      late:'30 秒内未获回应。未交换邮箱，1 分钟内不会再次匹配。',
      stopped:'双方都同意前对话已结束，未交换邮箱。'
    }[state] : {
      match:'The lights identify a pair. Tap either wristband to accept.',
      alice:'Alice accepted. Waiting for Bob. No details shared.',
      bob:'Bob accepted. Waiting for Alice. No details shared.',
      both:open.hidden ? 'Both accepted. The sample match is confirmed.' : 'Both accepted. Choose “View match” to see the shared details.',
      leftA:'Alice left. The match stays in the app.',
      leftB:'Bob left. The match stays in the app.',
      done:'Back to search. This pair won’t match again automatically.',
      quiet:'No reply in 60 s. No details shared. No rematch for 5 min.',
      late:'No reply in 30 s. No details shared. No rematch for 1 min.',
      stopped:'Chat ended before both accepted. No details shared.'
    }[state];
    previous = {topic,state};
    notify();
  }
  function restart(next) {
    if (!Object.hasOwn(interests,next)) return;
    if (card.open) card.close();
    topic = next;
    state = 'match';
    contactView = 0;
    card.querySelector('#contact-title').textContent = '';
    card.querySelector('.contact-details span').textContent = '';
    card.querySelector('.contact-reason strong').textContent = '';
    update();
  }
  function press(i, event) {
    const mode = states[state][i];
    if (mode === 'search' || card.open) return;
    if (mode === 'match') state = alone() ? 'both' : i === 0 ? 'alice' : 'bob';
    else if (!confirmed()) state = 'stopped';
    else if (state === 'both') state = i === 0 ? 'leftA' : 'leftB';
    else state = 'done';
    update();
    // A newly disabled wristband should never leave focus on the page body.
    if (bands[i].disabled) {
      (open.hidden ? reset : open).focus({preventScroll:event.detail > 0});
    } else if (event.type === 'keydown' || event.detail === 0) {
      // Keyboard users can try either order. The first button now means Exit,
      // and the second acceptance hides No reply, which may have had focus.
      // Hand off focus only. Each decision still needs its own activation.
      if (alone()) bands[1-i].focus();
      else if (confirmed()) (open.hidden ? reset : open).focus();
    }
  }
  bands.forEach((band,i) => band.addEventListener('click', event => press(i,event)));
  topics.forEach(button => button.addEventListener('click', () => {
    if (topic !== button.dataset.topic) restart(button.dataset.topic);
  }));
  skip.addEventListener('click', event => {
    if (skip.hidden) return;
    state = alone() ? 'late' : 'quiet';
    update();
    reset.focus({preventScroll:event.detail > 0});
  });
  reset.addEventListener('click', event => {
    if (canReplay()) {
      signal();
      return;
    }
    restart(topic);
    bands[0].focus({preventScroll:event.detail > 0});
  });

  document.addEventListener('keydown', e => {
    if (e.target === project || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.shiftKey) return;
    // A held Enter repeats native button clicks, even across a focus change.
    // Never let one press accept for both wearers or close a just-opened card.
    if (e.repeat && e.key === 'Enter' && e.target?.tagName === 'BUTTON') {
      e.preventDefault();
      return;
    }
    const direction = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (card.open) {
      if (!direction) return;
      e.preventDefault();
      showCard(1-contactView);
      views[contactView].focus();
      return;
    }
    if (direction) {
      const next = (topics.findIndex(button => button.dataset.topic === topic) + direction + topics.length) % topics.length;
      e.preventDefault();
      topics[next].focus();
      topics[next].click();
      return;
    }
    if (e.repeat) return;
    const letter = e.key.toLowerCase();
    if (letter === 'a' || letter === 'b') {
      e.preventDefault();
      press(letter === 'a' ? 0 : 1,e);
    } else if (letter === 'r') {
      e.preventDefault();
      reset.click();
    }
  });

  const choice = /^\?topic=([a-z]+)$/.exec(location.search);
  if (choice && Object.hasOwn(interests,choice[1])) topic = choice[1];
  const resume = /^#resume=(biking|robotics|chess)\.([a-zA-Z]{1,7})(?:\.([01]))?$/.exec(location.hash);
  if (resume && Object.hasOwn(states,resume[2])) {
    topic = resume[1];
    state = resume[2];
  }
  update();
  if (resume && resume[3] !== undefined && confirmed()) showCard(Number(resume[3]));
})();
