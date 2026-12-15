// MatchBox can carry a pair of badge displays between the homepage, the
// project and the standalone demo. Other embeds own their URLs entirely.
(() => {
  if (!['https:', 'http:'].includes(location.protocol)) return;
  const frame = document.getElementById('matchbox-demo');
  const [link] = document.querySelectorAll('a[data-demo-window="matchbox"]');
  const article = document.querySelector('a[data-demo-article="matchbox"]');
  if (!frame || (!link && !article)) return;
  const route = link ? new URL(link.href) : new URL('demo/',article.href);
  if (route.origin !== location.origin) return;
  route.search = route.hash = '';
  const project = new URL('../',route);
  if (article && article.href !== project.href) return;

  // The two badges have 54 possible displays. A contact view is possible
  // only after both wearers agreed, even when a link is entered by hand.
  const badge = /^#resume=(?:biking|robotics|chess)\.(?:match|alice|bob|late|quiet|stopped|(?:both|leftA|leftB|done)(?:\.[01])?)$/;
  const valid = fragment => typeof fragment === 'string' && badge.test(fragment);
  let selected, pending, manual = false;
  function carry(fragment) {
    selected = fragment;
    if (link) link.href = route.href + fragment;
    if (manual && article) article.href = project.href + fragment;
  }
  function resume(fragment) {
    carry(fragment);
    const href = route.href + fragment;
    if (!frame.getAttribute('src') && frame.dataset?.demo) frame.dataset.demo = href;
    else if (frame.src !== href) frame.src = href;
  }
  if (location.pathname?.replace(/index\.html$/,'') === project.pathname && valid(location.hash)) {
    pending = location.hash;
    resume(pending);
  }
  const history = window.history;
  article?.addEventListener('click',e => {
    if (!manual || !valid(selected) || !history?.replaceState ||
        e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0 ||
        article.target || article.href !== project.href + selected) return;
    const demoReturn = {key:'matchbox',fragment:selected,keyboard:e.detail === 0};
    try { history.replaceState({...history.state,demoReturn},''); } catch { /* Keep normal navigation. */ }
  });
  // A back navigation may rebuild the homepage. Restore its deferred source
  // before home.js starts the observer, but never reload a live cached frame.
  function back(live) {
    if (!article || history?.state?.demoReturn?.key !== 'matchbox') return;
    const {demoReturn:saved,...rest} = history.state;
    try { history.replaceState(rest,''); } catch { /* Read-only previews. */ }
    if (!valid(saved.fragment)) return;
    if (!live) {
      manual = true;
      resume(saved.fragment);
    }
    if (saved.keyboard === true && (!document.activeElement || document.activeElement === document.body)
        && !document.querySelector('dialog[open]')) article.focus({preventScroll:true});
  }
  back(false);
  window.addEventListener('pageshow',e => { if (e.persisted) back(true); });
  window.addEventListener('message',e => {
    if (e.origin !== location.origin || !e.source || e.source !== frame.contentWindow ||
        typeof e.data !== 'string' || e.data.length > 64) return;
    if (e.data === 'matchbox:manual') {
      manual = true;
      return;
    }
    const prefix = 'matchbox:resume:';
    if (!e.data.startsWith(prefix)) return;
    const fragment = e.data.slice(prefix.length);
    if (!valid(fragment)) return;
    // Ignore a late default chess frame until the restored badges answer.
    if (pending && fragment !== pending && fragment !== pending.replace(/\.[01]$/,'')) return;
    pending = null;
    // First visits keep the project's chess example until a badge is used.
    if (fragment !== '#resume=biking.match') manual = true;
    carry(fragment);
  });
  function ping() {
    try { frame.contentWindow?.postMessage('matchbox:ping',location.origin); }
    catch { /* The ordinary standalone link remains usable. */ }
  }
  frame.addEventListener('load',ping);
  if (frame.getAttribute('src')) ping();
})();
