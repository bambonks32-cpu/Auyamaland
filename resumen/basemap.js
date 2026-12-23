/* The shared map: the season's real ground seen from above (data/season3/map/end.webp, one pixel a block, -850..850) or the
   biomes, with drag, pinch, wheel (ctrl or after a click) and buttons.
   const m = RES.basemap(el, { height: 460, layers: [(ctx, view) => {}], onTap(x, z, px, py), onHover(x, z, px, py) | null, dim: .35 })
   view: { k: screen px a block, cx, cz: the block in the middle, w, h, X(x), Z(z): block -> px, inv(px, py): [x, z] }.
   m.redraw() (once a frame at most), m.fit(x0, z0, x1, z1), m.fly(x, z, blocksAcross), m.dim(v): how much the ground is darkened
   (0-1), m.base('mundo' | 'biomas'), m.view, m.el. Layers draw in CSS pixels, back to front. */
RES.basemap = function (el, o) {
  'use strict';
  o = Object.assign({ height: 460, layers: [], dim: .3 }, o); const h = UI.h, W = { x0: -850, z0: -850, x1: 850, z1: 850 };
  const box = h('div', 'bm'), cv = document.createElement('canvas'), hint = h('div', 'bm-hint', 'Usa dos dedos para mover el mapa'); box.append(cv, hint); el.appendChild(box);
  box.style.height = typeof o.height === 'number' ? 'min(' + o.height + 'px, 72svh)' : o.height;
  const zoom = h('div', 'bm-zoom'); for (const [l, f, s] of [['Acercar', 1.6, 'M12 5v14M5 12h14'], ['Alejar', 1 / 1.6, 'M5 12h14']]) { const b = h('button', 'btn sm icon', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="' + s + '"/></svg>'); b.type = 'button'; b.setAttribute('aria-label', l); b.addEventListener('click', () => { live = true; zoomAt(view.w / 2, view.h / 2, f, true); }); zoom.appendChild(b); } box.appendChild(zoom);
  const ctx = cv.getContext('2d'); let dpr = 1, raf = 0, base = o.base || 'mundo', live = false, anim = null, dim = o.dim;
  const img = {}; function im(k, src, next) { const i = new Image(); i.decoding = 'async'; i.onload = () => { img[k] = i; redraw(); }; i.onerror = () => next && next(); i.src = src; }
  im('biomas', 'textures/map/biomes.png'); im('mundo', 'data/season3/map/end.webp');
  const view = { k: 1, cx: 0, cz: 0, w: 1, h: 1, X: x => (x - view.cx) * view.k + view.w / 2, Z: z => (z - view.cz) * view.k + view.h / 2, inv: (px, py) => [(px - view.w / 2) / view.k + view.cx, (py - view.h / 2) / view.k + view.cz] };
  const kmin = () => Math.min(view.w, view.h) / 1700 * .96, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hold() { view.k = clamp(view.k, kmin(), 14); view.cx = clamp(view.cx, W.x0, W.x1); view.cz = clamp(view.cz, W.z0, W.z1); }
  function redraw() { if (!raf) raf = requestAnimationFrame(paint); }
  function paint(now) { raf = 0; if (anim) { const p = clamp((now - anim.t0) / anim.ms, 0, 1), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; view.k = Math.exp(Math.log(anim.a.k) + (Math.log(anim.b.k) - Math.log(anim.a.k)) * e); view.cx = anim.a.cx + (anim.b.cx - anim.a.cx) * e; view.cz = anim.a.cz + (anim.b.cz - anim.a.cz) * e; if (p >= 1) anim = null; else redraw(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = UI.cssv('--bg-2'); ctx.fillRect(0, 0, view.w, view.h);
    const g = img[base] || img.biomas; if (g) { ctx.imageSmoothingEnabled = view.k < 1; ctx.drawImage(g, view.X(W.x0), view.Z(W.z0), 1700 * view.k, 1700 * view.k);
      if (dim > 0) { ctx.globalAlpha = dim; ctx.fillStyle = UI.cssv('--bg'); ctx.fillRect(view.X(W.x0), view.Z(W.z0), 1700 * view.k, 1700 * view.k); ctx.globalAlpha = 1; } }
    for (const f of o.layers) { ctx.save(); f(ctx, view); ctx.restore(); } }
  function size() { const r = box.getBoundingClientRect(); if (!r.width) return; const first = view.w === 1; dpr = Math.min(2, devicePixelRatio || 1); view.w = box.clientWidth; view.h = box.clientHeight; cv.width = Math.round(view.w * dpr); cv.height = Math.round(view.h * dpr); if (first) fit(W.x0, W.z0, W.x1, W.z1, true); hold(); redraw(); }
  function zoomAt(px, py, f, smooth) { const [x, z] = view.inv(px, py), k = clamp(view.k * f, kmin(), 14), to = { k, cx: x - (px - view.w / 2) / k, cz: z - (py - view.h / 2) / k }; if (smooth && !RES.still()) go(to, 260); else { anim = null; Object.assign(view, to); hold(); redraw(); } }
  function go(b, ms) { b.k = clamp(b.k, kmin(), 14); if (RES.still() || !ms) { Object.assign(view, b); hold(); redraw(); return; } anim = { a: { k: view.k, cx: view.cx, cz: view.cz }, b, t0: performance.now(), ms }; redraw(); }
  function fit(x0, z0, x1, z1, now) { go({ k: Math.min(view.w / (x1 - x0), view.h / (z1 - z0)), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 }, now ? 0 : 900); }
  function fly(x, z, across, ms) { go({ k: Math.min(view.w, view.h) / (across || 200), cx: x, cz: z }, ms == null ? 900 : ms); }
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let drag = null;
  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; live = true; const [x, y] = at(e); drag = { x, y, sx: x, sy: y, moved: false }; cv.setPointerCapture(e.pointerId); anim = null; });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const [x, y] = at(e); if (drag) { if (Math.hypot(x - drag.sx, y - drag.sy) > 4) { drag.moved = true; box.classList.add('is-drag'); } if (drag.moved) { view.cx -= (x - drag.x) / view.k; view.cz -= (y - drag.y) / view.k; hold(); redraw(); } drag.x = x; drag.y = y; } else if (o.onHover) { const [a, b] = view.inv(x, y); o.onHover(a, b, x, y); } });
  const up = e => { if (e.pointerType === 'touch' || !drag) return; if (!drag.moved && o.onTap) { const [x, y] = at(e); const [a, b] = view.inv(x, y); o.onTap(a, b, x, y); } drag = null; box.classList.remove('is-drag'); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = null; box.classList.remove('is-drag'); });
  cv.addEventListener('pointerleave', () => { if (o.onHover && !drag) o.onHover(null); }); box.addEventListener('mouseleave', () => { live = false; });
  cv.addEventListener('wheel', e => { if (!live && !e.ctrlKey) return; e.preventDefault(); const [x, y] = at(e); zoomAt(x, y, Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016))); }, { passive: false });
  let tc = null, ht = 0; const pts = e => [...e.touches].map(t => { const r = cv.getBoundingClientRect(); return [t.clientX - r.left, t.clientY - r.top]; });
  const pinch = p => ({ d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, k: view.k, w: view.inv((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2) });
  cv.addEventListener('touchstart', e => { const p = pts(e); anim = null; if (p.length === 2) { tc = pinch(p); e.preventDefault(); } else tc = { tap: p[0], t: performance.now() }; }, { passive: false });
  cv.addEventListener('touchmove', e => { const p = pts(e); if (p.length === 2) { if (!tc || !tc.d) tc = pinch(p); e.preventDefault(); const mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[1][1]) / 2; view.k = clamp(tc.k * Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) / tc.d, kmin(), 14); view.cx = tc.w[0] - (mx - view.w / 2) / view.k; view.cz = tc.w[1] - (my - view.h / 2) / view.k; hold(); redraw(); }
    else if (tc && tc.tap) { const dx = p[0][0] - tc.tap[0], dy = p[0][1] - tc.tap[1]; if (Math.hypot(dx, dy) > 10) { tc.tap = null; if (Math.abs(dx) > Math.abs(dy)) { hint.classList.add('on'); clearTimeout(ht); ht = setTimeout(() => hint.classList.remove('on'), 1400); } } } }, { passive: false });
  cv.addEventListener('touchend', e => { if (tc && tc.tap && performance.now() - tc.t < 400 && o.onTap) { const [a, b] = view.inv(...tc.tap); o.onTap(a, b, ...tc.tap); } if (!e.touches.length) tc = null; });
  new ResizeObserver(size).observe(box); size(); document.addEventListener('auy:theme', redraw);
  return { view, el: box, canvas: cv, redraw, fit, fly, zoomAt, dim: v => { dim = v; redraw(); }, base: b => { base = b; redraw(); } };
};
