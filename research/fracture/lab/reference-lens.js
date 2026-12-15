(function(){
'use strict';
  function lens() {
    var fig = document.querySelector('figure.lens');
    if (!fig) return null;
    var map = fig.querySelector('.lens-map'), box = fig.querySelector('.lens-box'), view = fig.querySelector('.lens-view'),
      K = parseFloat(fig.style.getPropertyValue('--k')), B = fig.dataset.box.split(' ').map(Number),
      at = fig.dataset.at.split(' ').map(Number), viewer = null, asked = false;
    var live = view.querySelector('.lens-live');

    /* the frame around (x, y), kept inside the picture of the plate; returns the centre it ends up with */
    function place(x, y) {
      var hw = live.clientWidth / 2 / K, hh = live.clientHeight / 2 / K;
      x = B[2] - B[0] <= 2 * hw ? (B[0] + B[2]) / 2 : Math.max(B[0] + hw, Math.min(B[2] - hw, x));
      y = B[3] - B[1] <= 2 * hh ? (B[1] + B[3]) / 2 : Math.max(B[1] + hh, Math.min(B[3] - hh, y));
      at = [x, y];
      box.style.left = 100 * (x - hw - B[0]) / (B[2] - B[0]) + '%';
      box.style.top = 100 * (B[3] - y - hh) / (B[3] - B[1]) + '%';
      box.style.width = 200 * hw / (B[2] - B[0]) + '%';
      box.style.height = 200 * hh / (B[3] - B[1]) + '%';
      if (viewer) viewer.setView({ cx: x, cy: y, k: K }, false, true);
      return at;
    }
    function toward(e) {
      var r = map.getBoundingClientRect();
      place(B[0] + (e.clientX - r.left - map.clientLeft) / map.clientWidth * (B[2] - B[0]),
        B[3] - (e.clientY - r.top - map.clientTop) / map.clientHeight * (B[3] - B[1]));
      fig.classList.add('is-used');
    }
    place(at[0], at[1]);
    if (window.ResizeObserver) new ResizeObserver(function () { place(at[0], at[1]); }).observe(view);
    else window.addEventListener('resize', function () { place(at[0], at[1]); });

    function start(buf) {
      viewer = new Mesh.Viewer(live, { geometry: JSON.parse(fig.dataset.geometry), still: true });
      viewer.contours = false;
      viewer.showComsol(new Mesh.ComsolData(buf));
      place(at[0], at[1]);
      fig.classList.add('is-live');
      map.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) toward(e); });
      map.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' && map.setPointerCapture) map.setPointerCapture(e.pointerId);
        toward(e);
      });
    }
    function ask() {
      if (asked) return;
      asked = true;
      Mesh.fetchBytes(fig.dataset.mesh).then(start).catch(function () { fig.classList.add('is-plain'); });
    }
    if (!window.Mesh || !Mesh.supported()) fig.classList.add('is-plain');
    else if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io.disconnect(); ask(); }
      }, { rootMargin: '100% 0px 100% 0px' });
      io.observe(fig);
    } else ask();
    var api = { place: place, centre: function () { return at.slice(); }, scale: K, viewer: function () { return viewer; } };
    fig.lens = api;
    return api;
  }


lens();
})();
