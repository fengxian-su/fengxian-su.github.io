// A local file has no server to resolve directory indexes. Keep public
// URLs short, but also let an extracted copy work from a USB drive.
(() => {
  if (location.protocol !== 'file:') return;
  const directory = /^((?:[\w.-]+\/)+)([?#].*)?$/;
  for (const el of document.querySelectorAll('a[href], iframe[src], iframe[data-demo]')) {
    for (const attr of ['href', 'src', 'data-demo']) {
      const value = el.getAttribute(attr);
      if (!value || !directory.test(value)) continue;
      el.setAttribute(attr, value.replace(directory, '$1index.html$2'));
    }
  }
})();
