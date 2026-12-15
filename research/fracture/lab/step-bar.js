(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function at(xs, ys, x) {
    if (!xs.length || x < xs[0] - 1e-12 || x > xs[xs.length - 1] + 1e-12) return null;
    var lo = 0, hi = xs.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
    if (ys[lo] == null || ys[hi] == null) return ys[lo] != null ? ys[lo] : ys[hi];
    var w = xs[hi] === xs[lo] ? 0 : (x - xs[lo]) / (xs[hi] - xs[lo]);
    return ys[lo] + w * (ys[hi] - ys[lo]);
  }

  function StepBar(host, opts) {
    var self = this;
    this.opts = opts;
    this.n = opts.n;
    host.classList.add('vbar');
    this.btn = h('button', 'vplay', host);
    this.btn.type = 'button';
    this.btn.setAttribute('aria-label', 'Play');
    this.range = h('input', 'vrange', host);
    this.range.type = 'range';
    this.range.min = 0; this.range.max = this.n - 1; this.range.step = 1;
    this.range.setAttribute('aria-label', opts.aria || 'Load step');
    this.out = h('span', 'vtime', host);
    this.i = -1;
    this.playing = false;
    this.wanted = opts.autoplay !== false && !reduced;
    this.btn.addEventListener('click', function () {
      if (self.playing) { self.wanted = false; self.stop(); } else { self.wanted = true; if (self.i >= self.n - 1) self.set(0); self.start(); }
    });
    var resume = false;
    this.range.addEventListener('pointerdown', function () { resume = self.playing; self.stop(); });
    this.range.addEventListener('input', function () { if (self.playing) { resume = true; self.stop(); } self.set(+self.range.value); });
    this.range.addEventListener('change', function () { if (resume && self.wanted) self.start(); resume = false; });
    this.set(opts.start != null ? opts.start : 0);
    if (window.IntersectionObserver && opts.observe) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && self.wanted) self.start(); else if (!en.isIntersecting) self.stop();
        });
      }, { threshold: 0.3 }).observe(opts.observe);
    }
  }
  StepBar.prototype.set = function (i) {
    i = Math.max(0, Math.min(this.n - 1, i | 0));
    this.range.value = i;
    this.range.style.setProperty('--fill', (100 * i / Math.max(1, this.n - 1)) + '%');
    if (i === this.i) return;
    this.i = i;
    this.out.textContent = this.opts.label ? this.opts.label(i) : String(i);
    if (this.opts.onChange) this.opts.onChange(i);
  };
  StepBar.prototype.start = function () {
    if (this.playing) return;
    var self = this, rate = this.opts.rate || 15, hold = (this.opts.hold || 1.5) * 1000, t0 = null, i0 = this.i, waitUntil = 0;
    this.playing = true;
    this.btn.classList.add('playing');
    this.btn.setAttribute('aria-label', 'Pause');
    function tick(now) {
      if (!self.playing) return;
      if (waitUntil) {
        if (now < waitUntil) { self.raf = requestAnimationFrame(tick); return; }
        waitUntil = 0; t0 = now; i0 = 0; self.set(0);
      }
      if (t0 == null) t0 = now;
      var i = i0 + Math.floor((now - t0) / 1000 * rate);
      if (i >= self.n - 1) { self.set(self.n - 1); waitUntil = now + hold; }
      else self.set(i);
      self.raf = requestAnimationFrame(tick);
    }
    this.raf = requestAnimationFrame(tick);
  };
  StepBar.prototype.stop = function () {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.btn.classList.remove('playing');
    this.btn.setAttribute('aria-label', 'Play');
  };

  function designs() {
    var fig = document.querySelector('.mld');
    if (!fig) return null;
    var heights = fig.dataset.heights.split(' ').map(Number);
    var panes = Array.prototype.slice.call(fig.querySelectorAll('.mld-pic'));
    var dots = Array.prototype.slice.call(fig.querySelectorAll('.mld-dots button'));
    var label = fig.querySelector('.mld-at b'), btn = fig.querySelector('.mld-play');
    var at = heights.indexOf(48), dir = 1, loaded = false;
    function tag(v) { return v.toFixed(1).replace('.', '_'); }
    function load() {
      if (loaded) return;
      loaded = true;
      panes.forEach(function (pane) {
        var first = pane.querySelector('img');
        pane.innerHTML = '';
        heights.forEach(function (v, i) {
          var img = i === at ? first : h('img', '', null);
          if (i !== at) { img.src = pane.dataset.stem + tag(v) + '.webp'; img.alt = first.alt.replace('48 mm', v.toFixed(1) + ' mm'); img.decoding = 'async'; }
          img.className = i === at ? 'is-on' : '';
          pane.appendChild(img);
        });
      });
    }
    function show(i) {
      at = i;
      panes.forEach(function (pane) {
        Array.prototype.forEach.call(pane.children, function (img, k) { img.className = k === i ? 'is-on' : ''; });
      });
      dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); d.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      label.textContent = heights[i].toFixed(1);
    }
    function step() {
      if (at + dir < 0 || at + dir >= heights.length) dir = -dir;
      show(at + dir);
    }

    fig.positions = {
      load: load,
      select: function (i) { load(); show(i); },
      advance: function () { load(); step(); },
      index: function () { return at; }
    };
  }

designs();
window.Site={at: at, StepBar: StepBar};
})();
