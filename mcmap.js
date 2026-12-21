/* Auyamaland: the map. A Chunkbase-style viewer on one canvas: the world's biomes under a chunk and region grid, the
   border and its next step, and the announced places drawn as Minecraft's own blocks and items.
   Under it: textures/map/biomes.png + biomes.json from the server, { x0, z0, x1, z1, blocksPerPixel, legend: [{ id, name,
   color }] } (x0/z0 the block at the image's top-left corner, x1/z1 the bottom-right, exclusive; one legend colour per
   biome, exact). Without them the ground is dark. Only what live_map holds is drawn: never a hidden place or a player
   (docs/website-contract.md, live_map). MCMap.mount(element, { texts }) builds it inside the element; .setData(live_map,
   updated_at) feeds it. Colours come from map.css. */
window.MCMap = (function () {
  'use strict';
  const T = 'textures/', MC = T + 'minecraft/';
  const BIOMES = T + 'map/biomes';
  const WORLD = { x0: -850, z0: -850, x1: 850, z1: 850 };      /* the season's square until biomes.json says otherwise */
  const KMAX = 16;                                              /* screen pixels a block, closest */
  const DIRS = { north: -90, north_east: -45, east: 0, south_east: 45, south: 90, south_west: 135, west: 180, north_west: -135 };
  const RINGS = { near: [0, 300], '': [300, 700], far: [700, 1250] };
  const DIST = { near: 'A menos de 300 bloques', '': 'Entre 300 y 700 bloques', far: 'A más de 700 bloques' };
  const DIR_ES = { north: 'norte', north_east: 'noreste', east: 'este', south_east: 'sureste', south: 'sur', south_west: 'suroeste', west: 'oeste', north_west: 'noroeste' };
  const NBSP = '\u00a0';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = n => (n < 0 ? '\u2212' : '') + Math.abs(Math.round(n));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* ---------- time ---------- */
  function dur(sec) { sec = Math.max(0, Math.round(sec)); const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    if (d) return d + NBSP + 'd' + (h ? ' ' + h + NBSP + 'h' : '');
    if (h) return h + NBSP + 'h' + (m ? ' ' + m + NBSP + 'min' : '');
    return m + ':' + String(s).padStart(2, '0'); }
  function span(sec) { const h = Math.floor(sec / 3600), m = Math.round(sec % 3600 / 60); return h ? h + NBSP + 'h' + (m ? ' ' + m + NBSP + 'min' : '') : m + NBSP + 'min'; }

  /* ---------- textures ---------- */
  const imgs = {}, texData = {};
  function image(path) { return imgs[path] || (imgs[path] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = path; })); }
  function pixels(im) { if (!im) return null; const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height); }
  const tex = p => texData[p] || (texData[p] = image(p + '.png').then(pixels));

  /* Block icons drawn the way the game's inventory draws them: a ray per pixel through boxes seen from 30 degrees above,
     faces lit top 1, left 0.8, right 0.62, every texel crisp. A box: a, b in 16ths; faces up/down/north/south/east/west or
     side, each a 16x16 texture (uv from the block's own coordinates, as block models do) or { tex, rect } (a rectangle of a
     bigger texture spread over that face, as entity models do). two: its far faces show through its gaps (cages). */
  const CAM = { c: [0.6124, 0.5, 0.6124], r: [0.7071, 0, -0.7071], u: [-0.3536, 0.866, -0.3536] };
  const LIGHT = { up: 1, south: .8, east: .62, north: .48, west: .48, down: .4 };
  const FACE = [['west', 'east'], ['down', 'up'], ['north', 'south']];
  const box = (a, b, f, two) => ({ a: a.map(v => v / 16), b: b.map(v => v / 16), f, two });
  function texel(bx, face, p) {
    const spec = bx.f[face] || bx.f.side; if (!spec) return null;
    const t = spec.tex || spec; if (!t || !t.data) return null;
    const rect = spec.rect || [0, 0, t.width, t.width];
    let x = p[0], y = p[1], z = p[2];
    if (spec.rect) { x = (x - bx.a[0]) / (bx.b[0] - bx.a[0]); y = (y - bx.a[1]) / (bx.b[1] - bx.a[1]); z = (z - bx.a[2]) / (bx.b[2] - bx.a[2]); }
    let u, v;
    switch (face) { case 'up': u = x; v = z; break; case 'down': u = x; v = 1 - z; break; case 'south': u = x; v = 1 - y; break;
      case 'north': u = 1 - x; v = 1 - y; break; case 'east': u = 1 - z; v = 1 - y; break; default: u = z; v = 1 - y; }
    const tx = rect[0] + clamp(Math.floor(u * rect[2]), 0, rect[2] - 1), ty = rect[1] + clamp(Math.floor(v * rect[3]), 0, rect[3] - 1), k = (ty * t.width + tx) * 4;
    return [t.data[k], t.data[k + 1], t.data[k + 2], t.data[k + 3]]; }
  function iso(boxes, N) {
    const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), out = x.createImageData(N, N), D = out.data;
    const { c: cv, r, u } = CAM, s = N / 1.6, d = [-cv[0], -cv[1], -cv[2]];
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const sx = (px + .5 - N / 2) / s, sy = -(py + .5 - N / 2) / s, o = [0, 1, 2].map(i => .5 + sx * r[i] + sy * u[i] + 4 * cv[i]);
      const hits = [];
      for (const bx of boxes) {
        let t0 = -Infinity, t1 = Infinity, f0 = '', f1 = '';
        for (let i = 0; i < 3; i++) {
          let a = (bx.a[i] - o[i]) / d[i], b = (bx.b[i] - o[i]) / d[i], fa = FACE[i][0], fb = FACE[i][1];
          if (a > b) { [a, b] = [b, a]; [fa, fb] = [fb, fa]; }
          if (a > t0) { t0 = a; f0 = fa; } if (b < t1) { t1 = b; f1 = fb; } }
        if (t0 >= t1) continue;
        hits.push({ t: t0, bx, f: f0, p: o.map((v, i) => v + d[i] * t0) });
        if (bx.two) hits.push({ t: t1, bx, f: f1, p: o.map((v, i) => v + d[i] * t1) }); }
      if (!hits.length) continue;
      hits.sort((p, q) => p.t - q.t);
      let R = 0, G = 0, B = 0, A = 0;
      for (const h of hits) { const col = texel(h.bx, h.f, h.p); if (!col || !col[3]) continue; const a = col[3] / 255 * (1 - A), l = LIGHT[h.f];
        R += col[0] * l * a; G += col[1] * l * a; B += col[2] * l * a; A += a; if (A > .995) break; }
      if (A <= 0) continue; const k = (py * N + px) * 4; D[k] = R / A; D[k + 1] = G / A; D[k + 2] = B / A; D[k + 3] = A * 255; }
    x.putImageData(out, 0, 0); return c; }
  /* a flat item at a whole multiple of its 16 pixels */
  function flat(t, N) { const c = document.createElement('canvas'); c.width = c.height = N; if (!t) return c; const x = c.getContext('2d'), w = t.width, k = Math.max(1, Math.floor(N / w)), o = Math.floor((N - w * k) / 2);
    const src = document.createElement('canvas'); src.width = src.height = w; src.getContext('2d').putImageData(t, 0, 0);
    x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, w, w, o, o, w * k, w * k); return c; }
  /* the portal: an obsidian frame round the portal's own animated swirl (empty while it's shut) */
  function portal(obs, sw, N, frame, open) { const im = new ImageData(16, 16);
    for (let j = 0; j < 16; j++) for (let i = 2; i < 14; i++) { const inner = i >= 4 && i < 12 && j >= 2 && j < 14, src = inner ? (open ? sw : null) : obs; if (!src) continue;
      const sj = inner ? j + 16 * (frame % Math.max(1, sw.height / 16)) : j, k = (sj * src.width + i) * 4, o = (j * 16 + i) * 4;
      im.data[o] = src.data[k]; im.data[o + 1] = src.data[k + 1]; im.data[o + 2] = src.data[k + 2]; im.data[o + 3] = src.data[k + 3]; }
    return flat(im, N); }

  const ICONS = {
    table: async () => { const [t, s, b] = await Promise.all(['enchanting_table_top', 'enchanting_table_side', 'enchanting_table_bottom'].map(n => tex(MC + 'block/' + n)));
      return [box([0, 0, 0], [16, 12, 16], { up: t, down: b, side: s })]; },
    vault: async () => { const [g, o, b] = await Promise.all(['glass', 'obsidian', 'beacon'].map(n => tex(MC + 'block/' + n)));
      return [box([0, 0, 0], [16, 16, 16], { side: g }), box([2, .1, 2], [14, 3, 14], { side: o }), box([3, 3, 3], [13, 14, 13], { side: b })]; },
    collapse: async () => { const [t, s] = await Promise.all(['target_top', 'target_side'].map(n => tex(MC + 'block/' + n))); return [box([0, 0, 0], [16, 16, 16], { up: t, down: t, side: s })]; },
    trap: async () => [box([0, 0, 0], [16, 16, 16], { side: await tex(MC + 'block/spawner') }, true)],
    airdrop: async () => { const t = await tex(MC + 'entity/chest/normal'); if (!t) return [];
      const R = (x, y, w, h) => ({ tex: t, rect: [x, y, w, h] });
      return [box([1, 0, 1], [15, 9, 15], { south: R(42, 34, 14, 9), east: R(28, 34, 14, 9), north: R(14, 34, 14, 9), west: R(0, 34, 14, 9), down: R(14, 19, 14, 14), up: R(28, 19, 14, 14) }),
        box([1, 9, 1], [15, 14, 15], { up: R(28, 0, 14, 14), south: R(42, 14, 14, 5), east: R(28, 14, 14, 5), north: R(14, 14, 14, 5), west: R(0, 14, 14, 5), down: R(14, 0, 14, 14) }),
        box([7, 7, 15], [9, 11, 16], { south: R(1, 1, 2, 4), east: R(3, 1, 1, 4), west: R(0, 1, 1, 4), up: R(1, 0, 2, 1), down: R(3, 0, 2, 1), north: R(4, 1, 2, 4) })]; },
    spawn: { flat: MC + 'item/compass_16' }, unseal: { flat: T + 'item/molten_core' }, brazier: { flat: MC + 'item/soul_campfire' },
    border: { flat: MC + 'item/barrier' }, grid: { flat: MC + 'item/map' }, biomes: { flat: MC + 'item/filled_map' }
  };
  const iconCache = {};
  /* resolves to a canvas N device pixels wide (or null when its textures are missing) */
  function icon(name, N) { const key = name + '@' + N; if (iconCache[key]) return iconCache[key]; const spec = ICONS[name];
    return (iconCache[key] = (async () => {
      if (typeof spec === 'function') { const boxes = await spec(); return boxes.length ? iso(boxes, N) : null; }
      if (spec && spec.flat) { const t = await tex(spec.flat); return t ? flat(t, N) : null; }
      return null; })()); }
  const portalTex = Promise.all([tex(MC + 'block/obsidian'), tex(MC + 'block/nether_portal')]);

  /* line icons for the controls (24px grid, stroked) */
  const P = (d, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const SVG = {
    plus: P('<path d="M12 5v14M5 12h14"/>'), minus: P('<path d="M5 12h14"/>'), x: P('<path d="M6 6l12 12M18 6 6 18"/>'),
    fit: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="2.5"/>'),
    full: P('<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>', 'mx-full-a'), unfull: P('<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>', 'mx-full-b'),
    layers: P('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
    north: '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="n" d="M20 4l5 7H15z"/><text x="20" y="29">N</text></svg>'
  };

  /* ---------- the viewer ---------- */
  function mount(root, opts) {
    opts = opts || {};
    const TX = opts.texts || {};
    const timeOf = v => { if (!v) return ''; if (TX.time) return TX.time(v); const d = new Date(v); if (isNaN(d)) return '';
      return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).format(d).replace(/\s?([AP])M/, (m, p) => p.toLowerCase() + 'm'); };
    const dirName = d => (TX.dirs || DIR_ES)[d] || String(d || '').replace(/_/g, ' ');
    const biomeName = id => { const L = bio && bio.byId[id]; if (L && L.name) return L.name; if (TX.biome) return TX.biome(id); return String(id || '').split(':').pop().replace(/_/g, ' '); };
    const uid = 'mx' + Math.random().toString(36).slice(2, 7);

    root.classList.add('mapx');
    root.innerHTML =
      '<div class="mx-body"><div class="mx-scrim" data-act="sheet" aria-hidden="true"></div>' +
      '<aside class="mx-side" id="' + uid + '-side" aria-label="Capas y lugares del mapa">' +
        '<div class="mx-sheet-head"><span>Capas y lugares</span><button class="mx-btn mx-icon" type="button" data-act="sheet" aria-label="Cerrar las capas">' + SVG.x + '</button></div>' +
        '<div class="mx-scroll">' +
          '<section class="mx-border" hidden></section>' +
          '<section class="mx-sec"><h3>Capas</h3><div class="mx-layers"></div></section>' +
          '<section class="mx-sec mx-places" hidden><h3>En el mapa</h3><ul class="mx-list"></ul></section>' +
          '<details class="mx-legend" hidden><summary><span>Biomas</span></summary><p class="mx-note">Elige uno para resaltarlo en el mapa.</p><ul></ul></details>' +
        '</div>' +
      '</aside>' +
      '<div class="mx-stage" tabindex="0" role="group" aria-roledescription="mapa" aria-label="Mapa del mundo" aria-describedby="' + uid + '-keys">' +
        '<canvas class="mx-canvas" aria-hidden="true"></canvas>' +
        '<div class="mx-north" aria-hidden="true">' + SVG.north + '</div>' +
        '<div class="mx-ctrl">' +
          '<button class="mx-btn mx-icon" type="button" data-act="in" aria-label="Acercar">' + SVG.plus + '</button>' +
          '<button class="mx-btn mx-icon" type="button" data-act="out" aria-label="Alejar">' + SVG.minus + '</button>' +
          '<button class="mx-btn mx-icon" type="button" data-act="reset" aria-label="Ver todo el mapa">' + SVG.fit + '</button>' +
          '<button class="mx-btn mx-icon" type="button" data-act="full" aria-label="Pantalla completa" aria-pressed="false">' + SVG.full + SVG.unfull + '</button>' +
        '</div>' +
        '<button class="mx-btn mx-layers-btn" type="button" data-act="sheet" aria-expanded="false" aria-controls="' + uid + '-side">' + SVG.layers + '<span>Capas</span></button>' +
        '<div class="mx-foot"><div class="mx-scale" aria-hidden="true"><i></i><span></span></div><div class="mx-read"></div></div>' +
        '<div class="mx-hint" role="status" aria-live="polite"></div>' +
        '<div class="mx-empty" hidden></div>' +
        '<div class="mx-pop" role="dialog" hidden></div>' +
        '<p class="mx-sr" id="' + uid + '-keys">Arrastra o usa las flechas para moverte; rueda, + y − para acercar o alejar; 0 muestra todo el mapa. La lista de lugares está en Capas.</p>' +
      '</div></div>';
    const $ = s => root.querySelector(s);
    const stage = $('.mx-stage'), cv = $('.mx-canvas'), cx = cv.getContext('2d'), side = $('.mx-side'), pop = $('.mx-pop'), hint = $('.mx-hint'), read = $('.mx-read');
    const scaleBar = $('.mx-scale i'), scaleTxt = $('.mx-scale span'), sheetBtn = $('.mx-layers-btn'), fullBtn = $('[data-act="full"]');

    /* state */
    let W = 0, H = 0, dpr = 1, narrow = false;
    const view = { x: 0, z: 0, k: .3 };
    let live = null, docAt = 0, items = [], bio = null, world = Object.assign({}, WORLD);
    let hover = null, sel = null, hoverPt = null, biomeHi = null, biomeHover = null;
    let raf = 0, lastT = 0, lastDraw = 0, dirty = false, inView = true, full = false, active = false, sized = false, touched = false;
    let fly = null, zoomAnim = null, inertia = null, hintTimer = 0;
    const sz = { badge: 40, icon: 32 };
    const iconsReady = {};
    let LAYERS = {}; try { LAYERS = JSON.parse(localStorage.getItem('auy-map-layers') || '{}') || {}; } catch (e) { }
    const on = k => LAYERS[k] !== false;

    /* colours from map.css, so the theme reaches the canvas */
    let C = {};
    function readColours() { const s = getComputedStyle(root), g = n => s.getPropertyValue('--mx-' + n).trim();
      C = { font: s.fontFamily };
      ['table', 'spawn', 'vault', 'portal', 'airdrop', 'collapse', 'unseal', 'trap', 'border', 'next', 'out', 'shade', 'stage', 'ground', 'grid', 'text', 'muted', 'halo', 'badge', 'soul'].forEach(n => { C[n] = g(n); }); }
    readColours();
    document.addEventListener('auy:theme', () => { readColours(); invalidate(); });

    /* ---------- size ---------- */
    function resize() { const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return;
      const nd = window.devicePixelRatio || 1; W = r.width; H = r.height; dpr = nd;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      narrow = root.clientWidth < 980; root.classList.toggle('is-narrow', narrow);
      const want = narrow ? 26 : 32, ic = 16 * Math.max(1, Math.round(want * dpr / 16)) / dpr;
      if (ic !== sz.icon || !sized) { sz.icon = ic; sz.badge = Math.round(ic + 10); for (const k in iconsReady) delete iconsReady[k]; loadIcons(); }
      if (!touched) fit(false); else clampView(); sized = true; invalidate(); placePop(); }
    new ResizeObserver(resize).observe(stage);
    function loadIcons() { const N = Math.round(sz.icon * dpr);
      for (const n of Object.keys(ICONS)) icon(n, N).then(c => { if (c && Math.round(sz.icon * dpr) === N) { iconsReady[n] = c; invalidate(); paintIcons(n); } }); }

    /* ---------- view maths ---------- */
    const w2s = (x, z) => [(x - view.x) * view.k + W / 2, (z - view.z) * view.k + H / 2];
    const s2w = (sx, sy) => [view.x + (sx - W / 2) / view.k, view.z + (sy - H / 2) / view.k];
    function bounds() { const b = Object.assign({}, world), B = border(); if (B) { b.x0 = Math.min(b.x0, B.x - B.s / 2); b.x1 = Math.max(b.x1, B.x + B.s / 2); b.z0 = Math.min(b.z0, B.z - B.s / 2); b.z1 = Math.max(b.z1, B.z + B.s / 2); } return b; }
    const fitK = () => { const b = bounds(); return Math.min(W / (b.x1 - b.x0), H / (b.z1 - b.z0)) * .94; };
    const kMin = () => fitK() * .7;
    function clampView() { const b = bounds(); view.k = clamp(view.k, kMin(), KMAX); view.x = clamp(view.x, b.x0, b.x1); view.z = clamp(view.z, b.z0, b.z1); }
    function homeView() { const B = border(), b = bounds(); const c = B ? { x: B.x, z: B.z } : { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
      const s = B ? Math.max(B.s, 200) : Math.max(b.x1 - b.x0, b.z1 - b.z0); return { x: c.x, z: c.z, k: clamp(Math.min(W, H) / (s * 1.08), kMin(), KMAX) }; }
    function fit(animate) { if (!W) return; const h = homeView(); if (animate) flyTo(h.x, h.z, h.k); else { Object.assign(view, h); clampView(); } }
    function zoomAt(sx, sy, k) { const [wx, wz] = s2w(sx, sy); view.k = clamp(k, kMin(), KMAX); view.x = wx - (sx - W / 2) / view.k; view.z = wz - (sy - H / 2) / view.k; clampView(); }
    /* a throw: never faster than 2.4 px a millisecond, so a jerky drag doesn't send the map across the world */
    function fling(vx, vy) { const v = Math.hypot(vx, vy), m = v > 2.4 ? 2.4 / v : 1; if (v * m < .08) return; inertia = { vx: vx * m, vy: vy * m }; invalidate(); }
    function stopMotion() { fly = null; inertia = null; zoomAnim = null; }
    function flyTo(x, z, k, done) { stopMotion(); k = clamp(k || view.k, kMin(), KMAX);
      if (reduce.matches) { Object.assign(view, { x, z, k }); clampView(); placePop(); invalidate(); if (done) done(); return; }
      const d = Math.hypot(x - view.x, z - view.z) * view.k; fly = { a: Object.assign({}, view), b: { x, z, k }, t0: performance.now(), dur: clamp(380 + d * .35, 420, 900), done }; invalidate(); }
    function zoomBy(f, sx, sy) { touched = true; if (sx == null) { sx = W / 2; sy = H / 2; } fly = null; inertia = null;
      if (reduce.matches) { zoomAt(sx, sy, view.k * f); placePop(); invalidate(); return; }
      const base = zoomAnim ? zoomAnim.k : view.k; zoomAnim = { k: clamp(base * f, kMin(), KMAX), sx, sy }; invalidate(); }

    /* ---------- the border: shrinking live between the server's writes, as the game's border does ---------- */
    function border() { const B = live && live.border; if (!B || !B.size) return null;
      let s = B.size; const t0 = Date.parse(live.updated) || docAt || Date.now();
      if (B.moving && B.target_size && B.seconds_left > 0) s = B.size + (B.target_size - B.size) * clamp((Date.now() - t0) / (B.seconds_left * 1000), 0, 1);
      return { x: B.center_x || 0, z: B.center_z || 0, s, target: B.moving && B.target_size ? B.target_size : null, end: B.moving ? t0 + (B.seconds_left || 0) * 1000 : 0 }; }

    /* ---------- the places ---------- */
    function build() { const L = live || {}; items = [];
      const brz = L.braziers || [];
      (L.tables || []).forEach(t => { const b = brz.filter(q => q.table === t.id);
        items.push({ key: 'table:' + t.id, layer: 'tables', icon: 'table', col: 'table', x: t.x, z: t.z, title: (TX.mesas || {})[t.id] || 'Mesa de encantamiento', sub: 'Mesa de encantamiento',
          brazier: b.length > 0, facts: b.map(q => ['Fogón', 'Entregado el día ' + q.day + (q.at ? ', ' + timeOf(q.at) : '')]) }); });
      if (L.spawn) items.push({ key: 'spawn', layer: 'spawn', icon: 'spawn', col: 'spawn', x: L.spawn.x, z: L.spawn.z, title: 'Spawn', sub: 'Punto de aparición' });
      if (L.vault) items.push({ key: 'vault', layer: 'vault', icon: 'vault', col: 'vault', x: L.vault.x, z: L.vault.z, title: 'El arsenal', sub: 'Se llena los días 4, 8 y 12' });
      if (L.portal) items.push({ key: 'portal', layer: 'portal', icon: 'portal', col: 'portal', x: L.portal.x, z: L.portal.z, title: 'Portal al Nether', sub: L.portal.open ? 'Abierto' : 'Cerrado', open: !!L.portal.open });
      if (L.collapse) items.push({ key: 'collapse', layer: 'collapse', icon: 'collapse', col: 'collapse', x: L.collapse.x, z: L.collapse.z, title: 'Centro del colapso', sub: 'El borde se cierra hacia aquí' });
      (L.airdrops || []).forEach(d => { const at = Date.parse(d.lands);
        items.push({ key: 'airdrop:' + d.x + ',' + d.z + ',' + d.lands, layer: 'airdrops', icon: 'airdrop', col: 'airdrop', x: d.x, z: d.z, title: 'Airdrop', landed: !!d.landed, at: isNaN(at) ? 0 : at, whenTxt: timeOf(d.lands) }); });
      const wedge = (w, i, kind) => { const day = w.day, from = w.from || L.spawn || { x: 0, z: 0 };
        const ring = RINGS[w.distance] || RINGS[''], a = (DIRS[w.direction] != null ? DIRS[w.direction] : 0) * Math.PI / 180, mid = onMap(from, a, ring);
        items.push({ key: kind + ':' + i + ':' + (w.at || day), layer: kind === 'unseal' ? 'unseals' : 'traps', icon: kind, col: kind,
          x: from.x + Math.cos(a) * mid, z: from.z + Math.sin(a) * mid, wedge: { from, a, ring }, dir: w.direction, day,
          title: kind === 'unseal' ? 'Sello roto' : 'Trampa', sub: 'Día ' + day + (w.at ? ', ' + timeOf(w.at) : ''), biome: biomeName(w.biome),
          facts: [['Hacia', 'El ' + dirName(w.direction) + ' del spawn'], ['Distancia', DIST[w.distance] || DIST['']], ['Bioma', biomeName(w.biome)]] }); };
      (L.unseals || []).forEach((w, i) => wedge(w, i, 'unseal'));
      (L.traps || []).forEach((w, i) => wedge(w, i, 'trap'));
      if (sel) sel = items.find(it => it.key === sel.key) || null;
      if (hover) hover = items.find(it => it.key === hover.key) || null; }
    /* the middle of the part of a direction's band that lies on the map, so a far band's marker never sits off the world */
    function onMap(from, a, ring) { const d = [Math.cos(a), Math.sin(a)], p = [from.x, from.z], lo = [world.x0 + 40, world.z0 + 40], hi = [world.x1 - 40, world.z1 - 40]; let t0 = ring[0], t1 = ring[1];
      for (let i = 0; i < 2; i++) { if (Math.abs(d[i]) < 1e-9) { if (p[i] < lo[i] || p[i] > hi[i]) t1 = -1; continue; } let u = (lo[i] - p[i]) / d[i], v = (hi[i] - p[i]) / d[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
      return t1 > t0 ? (t0 + t1) / 2 : (ring[0] + ring[1]) / 2; }
    const ORDER = { unseal: 0, trap: 0, airdrop: 1, spawn: 2, table: 3, vault: 3, portal: 3, collapse: 4 };
    const visible = () => items.filter(it => on(it.layer));
    const pending = it => it.icon === 'airdrop' && !it.landed;

    /* ---------- drawing: on demand; ~30 frames a second only while something on it moves ---------- */
    function invalidate() { dirty = true; if (!raf && sized) raf = requestAnimationFrame(frame); }
    const animating = () => !!(fly || zoomAnim || inertia);
    function looping() { if (reduce.matches || !inView || document.hidden) return false; const B = border();
      return !!sel || (B && B.target && on('border')) || visible().some(it => pending(it) || (it.icon === 'portal' && it.open)); }
    function frame(t) { raf = 0; const dt = Math.min(64, lastT ? t - lastT : 16); lastT = t;
      const anim = animating();
      if (dirty || anim || t - lastDraw >= 32) { dirty = false; lastDraw = t; step(t, dt); draw(t); }
      if (animating() || looping()) raf = requestAnimationFrame(frame); else lastT = 0; }
    function step(t, dt) {
      if (fly) { const p = clamp((t - fly.t0) / fly.dur, 0, 1), e = easeInOut(p), a = fly.a, b = fly.b;
        const k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * e);
        /* long hops pull back a little in the middle, so the eye keeps its place */
        const hop = Math.hypot(b.x - a.x, b.z - a.z) * Math.min(a.k, b.k), dip = hop > Math.min(W, H) * .8 ? 1 - .35 * Math.sin(Math.PI * e) : 1;
        view.x = a.x + (b.x - a.x) * e; view.z = a.z + (b.z - a.z) * e; view.k = clamp(k * dip, kMin(), KMAX);
        if (p >= 1) { const d = fly.done; fly = null; clampView(); if (d) d(); } }
      if (zoomAnim) { const z = zoomAnim, f = 1 - Math.exp(-dt / 70);
        zoomAt(z.sx, z.sy, Math.exp(Math.log(view.k) + (Math.log(z.k) - Math.log(view.k)) * f)); if (Math.abs(Math.log(view.k / z.k)) < .002 || view.k === z.k) { zoomAt(z.sx, z.sy, z.k); zoomAnim = null; } }
      if (inertia) { view.x -= inertia.vx * dt / view.k; view.z -= inertia.vy * dt / view.k; clampView();
        const f = Math.exp(-dt / 320); inertia.vx *= f; inertia.vy *= f; if (Math.hypot(inertia.vx, inertia.vy) < .015) inertia = null; }
      if (fly || zoomAnim || inertia) { placePop(); if (hoverPt) readout(hoverPt[0], hoverPt[1]); else readout(W / 2, H / 2, true); } }

    function draw(t) {
      const x = cx; x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = C.stage; x.fillRect(0, 0, W, H);
      const B = border();
      /* the ground: the biomes, or the dark square of the world */
      const [gx0, gz0] = w2s(world.x0, world.z0), [gx1, gz1] = w2s(world.x1, world.z1);
      if (bio && on('biomes')) { x.imageSmoothingEnabled = false; x.drawImage(bio.img, gx0, gz0, gx1 - gx0, gz1 - gz0);
        x.fillStyle = C.shade; x.globalAlpha = .2; x.fillRect(gx0, gz0, gx1 - gx0, gz1 - gz0); x.globalAlpha = 1;
        const hi = biomeHover || biomeHi; if (hi) x.drawImage(dimMask(hi), gx0, gz0, gx1 - gx0, gz1 - gz0); }
      else { x.fillStyle = C.ground; x.fillRect(gx0, gz0, gx1 - gx0, gz1 - gz0); }
      if (on('grid')) drawGrid(x);
      visible().filter(it => it.wedge).forEach(it => drawWedge(x, it));
      if (B && on('border')) drawBorder(x, B, t);
      if (on('grid')) drawEdges(x);
      const vis = visible().sort((a, b) => (ORDER[a.icon] - ORDER[b.icon]) || ((a === hover) - (b === hover)) || ((a === sel) - (b === sel)));
      vis.filter(pending).forEach(it => drawBeam(x, it, t));
      vis.forEach(it => drawMarker(x, it, t));
      updateScale(); }

    function dimMask(hex) { if (bio.masks[hex]) return bio.masks[hex];
      const { w, h, data } = bio, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
      const r = parseInt(hex.slice(1, 3), 16), gg = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
      for (let i = 0; i < w * h; i++) { const o = i * 4, same = data[o] === r && data[o + 1] === gg && data[o + 2] === b; im.data[o] = 12; im.data[o + 1] = 6; im.data[o + 2] = 6; im.data[o + 3] = same ? 0 : 200; }
      g.putImageData(im, 0, 0); return (bio.masks[hex] = c); }

    function gridStep(min) { const steps = [16, 32, 64, 128, 256, 512, 1024, 2048]; return steps.find(s => s * view.k >= min) || 2048; }
    function drawGrid(x) {
      const step = gridStep(30), [ax, az] = s2w(0, 0), [bx, bz] = s2w(W, H), px = v => Math.round(v * dpr) / dpr + .5 / dpr;
      x.strokeStyle = C.grid; x.lineWidth = 1 / dpr;
      const pass = (alpha, test) => { x.globalAlpha = alpha; x.beginPath();
        for (let v = Math.ceil(ax / step) * step; v <= bx; v += step) if (test(v)) { const s = px(w2s(v, 0)[0]); x.moveTo(s, 0); x.lineTo(s, H); }
        for (let v = Math.ceil(az / step) * step; v <= bz; v += step) if (test(v)) { const s = px(w2s(0, v)[1]); x.moveTo(0, s); x.lineTo(W, s); }
        x.stroke(); };
      pass(.12, v => v % 512 !== 0); pass(.3, v => v % 512 === 0 && v !== 0); pass(.55, v => v === 0);
      x.globalAlpha = 1;
      /* the chunk under the pointer, once chunks are big enough to point at */
      if (hoverPt && !hover && 16 * view.k >= 14) { const [wx, wz] = s2w(hoverPt[0], hoverPt[1]), [sx, sy] = w2s(Math.floor(wx / 16) * 16, Math.floor(wz / 16) * 16), w = 16 * view.k;
        x.fillStyle = C.text; x.globalAlpha = .1; x.fillRect(sx, sy, w, w); x.globalAlpha = .5; x.strokeStyle = C.text; x.lineWidth = 1; x.strokeRect(sx + .5, sy + .5, w - 1, w - 1); x.globalAlpha = 1; } }
    function text(x, s, px, py, col, align, base, size) { x.font = '600 ' + (size || 12) + 'px ' + C.font; x.textAlign = align || 'left'; x.textBaseline = base || 'top'; x.lineJoin = 'round';
      x.lineWidth = 3.5; x.strokeStyle = C.halo; x.globalAlpha = .9; x.strokeText(s, px, py); x.globalAlpha = 1; x.fillStyle = col; x.fillText(s, px, py); }
    /* coordinates along the top and left edges, like Chunkbase */
    function drawEdges(x) { const step = gridStep(80), [ax, az] = s2w(0, 0), [bx, bz] = s2w(W, H);
      for (let v = Math.ceil(ax / step) * step; v <= bx; v += step) { const s = w2s(v, 0)[0]; if (s > (narrow ? 196 : 64) && s < W - 70) text(x, num(v), s + 4, 8, C.muted, 'left', 'top', 11); }
      for (let v = Math.ceil(az / step) * step; v <= bz; v += step) { const s = w2s(0, v)[1]; if (s > 64 && s < H - 70) text(x, num(v), 8, s + 3, C.muted, 'left', 'top', 11); } }

    function drawBorder(x, B, t) {
      const sq = (c, s) => { const [l, tp] = w2s(c.x - s / 2, c.z - s / 2), [r, b] = w2s(c.x + s / 2, c.z + s / 2); return [l, tp, r - l, b - tp]; };
      const [l, tp, w, h] = sq(B, B.s), L = live.border;
      /* beyond it: the dark, with the game's border stripes drifting slowly */
      x.save(); x.beginPath(); x.rect(0, 0, W, H); x.rect(l, tp, w, h); x.fillStyle = C.out; x.fill('evenodd'); x.clip('evenodd');
      x.globalAlpha = .08; x.strokeStyle = C.border; x.lineWidth = 6; const off = reduce.matches ? 0 : (t / 90) % 24;
      x.beginPath(); for (let d = -H - 24 + off; d < W + H; d += 24) { x.moveTo(d, 0); x.lineTo(d + H, H); } x.stroke(); x.restore();
      x.save(); x.strokeStyle = C.border; x.shadowColor = C.border; x.shadowBlur = 16; x.lineWidth = 2; x.strokeRect(l, tp, w, h); x.shadowBlur = 0; x.restore();
      const tl = narrow ? 186 : 64; /* clear of the north arrow and the Capas button */
      if (tp > 16 && w > 140) text(x, 'Borde ' + Math.round(B.s), tp < 52 ? Math.max(l + 8, tl) : l + 8, tp + 8, C.border, 'left', 'top');
      /* where it's going: the move under way, then the next step */
      const dashed = (c, s, col, a, march) => { const [l2, t2, w2, h2] = sq(c, s); x.save(); x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = 1.5;
        x.setLineDash([7, 6]); x.lineDashOffset = march && !reduce.matches ? -(t / 60) % 13 : 0; x.strokeRect(l2, t2, w2, h2); x.restore(); return [l2, t2, w2]; };
      if (B.target) { const [l2, t2, w2] = dashed(B, B.target, C.border, .9, true); if (t2 + w2 < H - 50 && w2 > 140) text(x, 'Se cierra a ' + B.target, l2 + 8, t2 + w2 - 8, C.border, 'left', 'bottom'); }
      if (L.next && L.next.size) { const nc = L.next_center ? { x: L.next_center.x, z: L.next_center.z } : B, [l3, t3, w3] = dashed(nc, L.next.size, C.next, .85, false);
        if (t3 > 16 && w3 > 140) text(x, 'Día ' + L.next.day + ': ' + L.next.size, t3 < 196 ? Math.min(l3 + w3 - 8, W - 64) : l3 + w3 - 8, t3 + 8, C.next, 'right', 'top'); } }

    /* a sello roto or a trampa: only a direction and a distance band from where the spawn stood, never a point */
    function drawWedge(x, it) { const w = it.wedge, [fx, fz] = w2s(w.from.x, w.from.z), r0 = w.ring[0] * view.k, r1 = w.ring[1] * view.k, a0 = w.a - Math.PI / 8, a1 = w.a + Math.PI / 8, col = C[it.col];
      const [cl, ct] = w2s(world.x0, world.z0), [cr, cb] = w2s(world.x1, world.z1), lit = it === sel || it === hover;
      x.save(); x.beginPath(); x.rect(cl, ct, cr - cl, cb - ct); x.clip();
      const path = () => { x.beginPath(); x.arc(fx, fz, r1, a0, a1); x.arc(fx, fz, r0, a1, a0, true); x.closePath(); };
      path(); x.fillStyle = col; x.globalAlpha = lit ? .24 : .12; x.fill();
      x.save(); x.clip(); x.globalAlpha = lit ? .4 : .22; x.strokeStyle = col; x.lineWidth = 1; x.beginPath();
      for (let d = -H; d < W + H; d += 9) { x.moveTo(d, 0); x.lineTo(d - H, H); } x.stroke(); x.restore();
      path(); x.globalAlpha = lit ? 1 : .75; x.strokeStyle = col; x.lineWidth = lit ? 2 : 1.5; x.stroke(); x.restore(); }

    /* the beacon over an airdrop still to fall, and the rings where it will land */
    function drawBeam(x, it, t) { const [sx, sy] = w2s(it.x, it.z), still = reduce.matches, col = C.airdrop, top = Math.max(0, sy - 190), h = sy - top, pulse = still ? .85 : .75 + .25 * Math.sin(t / 260);
      if (h <= 0) return; x.save();
      /* the beacon: brightest at the ground, fading upward; a dark edge keeps it readable over any biome */
      for (let i = 0; i < 16; i++) { const y0 = top + h * i / 16, sh = h / 16 + .5, f = Math.pow((i + 1) / 16, 1.3);
        x.globalCompositeOperation = 'source-over';
        x.fillStyle = C.halo; x.globalAlpha = .45 * f; x.fillRect(sx - 3.5, y0, 7, sh);
        x.fillStyle = col; x.globalAlpha = .3 * f * pulse; x.fillRect(sx - 9, y0, 18, sh);
        x.globalAlpha = f; x.fillRect(sx - 2, y0, 4, sh);
        x.globalCompositeOperation = 'lighter'; x.globalAlpha = .7 * f * pulse; x.fillRect(sx - .75, y0, 1.5, sh); }
      x.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 3; i++) { const p = still ? .3 + i * .22 : ((t / 2100) + i / 3) % 1, r = 8 + p * 46, a = Math.pow(1 - p, 1.2);
        x.beginPath(); x.ellipse(sx, sy, r, r * .55, 0, 0, Math.PI * 2);
        x.globalAlpha = a * .55; x.strokeStyle = C.halo; x.lineWidth = 5; x.stroke();
        x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = 2.5; x.stroke(); }
      x.restore(); }

    function badgeAt(it) { const [sx, sy] = w2s(it.x, it.z), b = sz.badge; return it.wedge ? { cx: sx, cy: sy, sx, sy, b } : { cx: sx, cy: sy - b / 2 - 8, sx, sy, b }; }
    function drawMarker(x, it, t) {
      const g = badgeAt(it), lit = it === hover, chosen = it === sel, col = C[it.col], b = g.b;
      if (g.cx < -b || g.cy < -b || g.cx > W + b || g.cy > H + b * 2) return;
      const s = lit || chosen ? 1.08 : 1, bs = b * s, l = g.cx - bs / 2, tp = g.cy - bs / 2, dim = it.icon === 'airdrop' && it.landed;
      x.save();
      if (chosen && !reduce.matches) { const p = (t / 1400) % 1; x.globalAlpha = (1 - p) * .6; x.strokeStyle = col; x.lineWidth = 2; rr(x, l - p * 10, tp - p * 10, bs + p * 20, bs + p * 20, 11 + p * 6); x.stroke(); }
      x.globalAlpha = dim ? .6 : 1;
      if (!it.wedge) { /* the pin's tip on the exact block */
        x.fillStyle = col; x.beginPath(); x.moveTo(g.cx - 5, tp + bs - 1); x.lineTo(g.cx + 5, tp + bs - 1); x.lineTo(g.sx, g.sy - 3); x.closePath(); x.fill();
        x.beginPath(); x.arc(g.sx, g.sy, 3, 0, Math.PI * 2); x.fill(); x.lineWidth = 1.5; x.strokeStyle = C.halo; x.stroke(); }
      x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = lit || chosen ? 16 : 8; x.shadowOffsetY = 2;
      rr(x, l, tp, bs, bs, 10); x.fillStyle = C.badge; x.fill(); x.shadowColor = 'transparent';
      if (lit || chosen) { x.globalAlpha = .18; x.fillStyle = col; x.fill(); x.globalAlpha = dim ? .6 : 1; }
      x.lineWidth = chosen ? 2 : 1.5; x.strokeStyle = col; x.stroke();
      const ic = it.icon === 'portal' ? portalIcon(it, t) : iconsReady[it.icon];
      if (ic) { x.imageSmoothingEnabled = false; const is = sz.icon * s; x.drawImage(ic, Math.round((g.cx - is / 2) * dpr) / dpr, Math.round((g.cy - is / 2) * dpr) / dpr, is, is); }
      if (it.brazier && iconsReady.brazier) { const m = Math.round(bs * .52), bx0 = l + bs - m * .62, by0 = tp + bs - m * .62; x.globalAlpha = 1;
        rr(x, bx0, by0, m, m, 6); x.fillStyle = C.badge; x.fill(); x.lineWidth = 1.2; x.strokeStyle = C.soul; x.stroke(); x.drawImage(iconsReady.brazier, bx0 + 2, by0 + 2, m - 4, m - 4); }
      x.restore();
      /* a line under it: an airdrop's countdown always, a name when zoomed in or pointed at */
      const lab = labelOf(it); if (lab) text(x, lab.t, g.cx, it.wedge ? g.cy + bs / 2 + 6 : g.sy + 8, lab.c || C.text, 'center', 'top'); }
    function labelOf(it) { const close = view.k >= fitK() * 2.2;
      if (pending(it)) { const left = (it.at - Date.now()) / 1000; return { t: left > 0 ? 'Cae en ' + dur(left) : 'Cayendo', c: C.airdrop }; }
      if (it.wedge) return close || it === hover || it === sel ? { t: it.biome } : null;
      return close || (it === hover && it !== sel) ? { t: it.title } : null; }
    function rr(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
    const portalFrames = {};
    let portalPx = null; portalTex.then(p => { if (p[0] && p[1]) { portalPx = p; invalidate(); paintIcons('portal'); } });
    function portalIcon(it, t) { if (!portalPx) return null; const N = Math.round(sz.icon * dpr), f = it.open && !reduce.matches ? Math.floor(t / 100) % 32 : 0, key = N + ':' + f + ':' + !!it.open;
      return portalFrames[key] || (portalFrames[key] = portal(portalPx[0], portalPx[1], N, f, it.open)); }

    /* ---------- the scale bar, the readout ---------- */
    function updateScale() { const nice = [10, 20, 50, 100, 200, 250, 500, 1000], v = nice.find(n => n * view.k >= 56) || 1000;
      scaleBar.style.width = Math.round(v * view.k) + 'px'; scaleTxt.textContent = v + NBSP + 'bloques'; }
    function biomeAt(wx, wz) { if (!bio || !on('biomes')) return null; const i = Math.floor((wx - world.x0) / (world.x1 - world.x0) * bio.w), j = Math.floor((wz - world.z0) / (world.z1 - world.z0) * bio.h);
      if (i < 0 || j < 0 || i >= bio.w || j >= bio.h) return null; const o = (j * bio.w + i) * 4; if (!bio.data[o + 3]) return null;
      const hex = '#' + [0, 1, 2].map(n => bio.data[o + n].toString(16).padStart(2, '0')).join('');
      return bio.byHex[hex] || nearest(bio.data[o], bio.data[o + 1], bio.data[o + 2]); }
    function nearest(r, g, b) { let best = null, bd = 900; for (const e of bio.legend) { const d = (e.rgb[0] - r) ** 2 + (e.rgb[1] - g) ** 2 + (e.rgb[2] - b) ** 2; if (d < bd) { bd = d; best = e; } } return best; }
    let lastRead = '';
    function readout(sx, sy, centre) { const [wx, wz] = s2w(sx, sy), bx = Math.floor(wx), bz = Math.floor(wz), b = biomeAt(wx, wz);
      const html = '<span><i>X</i>' + num(bx) + '</span><span><i>Z</i>' + num(bz) + '</span><span><i>Chunk</i>' + num(Math.floor(bx / 16)) + ', ' + num(Math.floor(bz / 16)) + '</span>' +
        (b ? '<span class="mx-b"><b style="background:' + esc(b.color) + '"></b>' + esc(b.name) + '</span>' : '');
      read.classList.toggle('is-centre', !!centre); stage.classList.toggle('show-cross', !!centre && coarse.matches);
      if (html !== lastRead) { read.innerHTML = html; lastRead = html; } }

    /* ---------- hit testing ---------- */
    function hit(sx, sy) {
      const vis = visible().sort((a, b) => (ORDER[b.icon] - ORDER[a.icon]) || ((b === sel) - (a === sel))), pad = coarse.matches ? 8 : 3;
      for (const it of vis) { const g = badgeAt(it), r = g.b / 2 + pad;
        if (Math.abs(sx - g.cx) <= r && Math.abs(sy - g.cy) <= r) return it;
        if (!it.wedge && Math.hypot(sx - g.sx, sy - g.sy) < 9) return it; }
      const [wx, wz] = s2w(sx, sy);
      for (const it of vis) if (it.wedge) { const w = it.wedge, dx = wx - w.from.x, dz = wz - w.from.z, d = Math.hypot(dx, dz);
        if (d < w.ring[0] || d > w.ring[1]) continue; let a = Math.atan2(dz, dx) - w.a; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) <= Math.PI / 8) return it; }
      return null; }

    /* ---------- the card ---------- */
    let closeTimer = 0;
    function select(it, focus) {
      if (it && it === sel) return;
      sel = it || null; root.classList.toggle('has-pop', !!sel);
      if (!sel) { closePop(); invalidate(); return; }
      clearTimeout(closeTimer); renderPop(); pop.hidden = false; pop.classList.remove('is-out', 'is-in'); placePop();
      requestAnimationFrame(() => { placePop(); pop.classList.add('is-in'); });
      if (focus) pop.querySelector('.mx-pop-x').focus({ preventScroll: true });
      invalidate(); }
    function closePop() { if (pop.hidden) return; pop.classList.remove('is-in'); pop.classList.add('is-out');
      clearTimeout(closeTimer); closeTimer = setTimeout(() => { if (!sel) { pop.hidden = true; pop.classList.remove('is-out'); } }, reduce.matches ? 0 : 160); }
    function renderPop() { const it = sel; if (!it) return;
      const rows = [];
      if (!it.wedge) rows.push('<div class="mx-coords"><span><i>X</i>' + num(it.x) + '</span><span><i>Z</i>' + num(it.z) + '</span>' +
        '<button class="mx-btn mx-copy" type="button" aria-label="Copiar las coordenadas ' + Math.round(it.x) + ' ' + Math.round(it.z) + '"><span class="a">Copiar</span><span class="b" aria-hidden="true">Copiado</span></button></div>');
      if (it.icon === 'airdrop') rows.push('<p class="mx-when" data-live="' + esc(it.key) + '"></p>');
      if (it.facts && it.facts.length) rows.push('<dl class="mx-facts">' + it.facts.map(([a, b]) => '<div><dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd></div>').join('') + '</dl>');
      pop.setAttribute('aria-label', it.title);
      pop.style.setProperty('--mx-c', 'var(--mx-' + it.col + ')');
      pop.innerHTML = '<div class="mx-pop-in"><div class="mx-pop-head"><span class="mx-pop-ic"></span><div class="mx-pop-t"><b>' + esc(it.title) + '</b>' +
        (it.sub && it.icon !== 'airdrop' ? '<span>' + esc(it.sub) + '</span>' : '') + '</div>' +
        '<button class="mx-btn mx-icon mx-pop-x" type="button" aria-label="Cerrar">' + SVG.x + '</button></div>' + rows.join('') + '<i class="mx-pop-tip" aria-hidden="true"></i></div>';
      pop.querySelector('.mx-pop-ic').append(iconEl(it.icon, it)); tick(); }
    function placePop() { if (!sel || pop.hidden) return; const g = badgeAt(sel);
      if (W < 560) { pop.classList.add('is-docked'); pop.classList.remove('is-away', 'is-below'); pop.style.transform = ''; return; }
      pop.classList.remove('is-docked');
      const pw = pop.offsetWidth, ph = pop.offsetHeight, top = g.cy - g.b / 2 - 14 - ph, below = top < 8;
      const y = below ? (sel.wedge ? g.cy + g.b / 2 + 14 : g.sy + 14) : top, xx = clamp(g.cx - pw / 2, 8, Math.max(8, W - pw - 8));
      pop.classList.toggle('is-below', below); pop.style.setProperty('--tip', clamp(g.cx - xx, 18, pw - 18) + 'px');
      pop.style.transform = 'translate(' + Math.round(xx) + 'px,' + Math.round(y) + 'px)';
      pop.classList.toggle('is-away', g.cx < -30 || g.cx > W + 30 || g.cy < -30 || g.cy > H + 30); }
    pop.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('mx-pop-x')) { const it = sel; select(null); const row = it && side.querySelector('[data-key="' + CSS.escape(it.key) + '"]'); if (e.detail === 0 && row && !narrow) row.focus(); else stage.focus({ preventScroll: true }); }
      if (b.classList.contains('mx-copy') && sel) { const s = Math.round(sel.x) + ' ' + Math.round(sel.z);
        (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => { b.classList.add('is-done'); say('Coordenadas copiadas: ' + s); setTimeout(() => b.classList.remove('is-done'), 1600); }, () => say(s, 3000)); } });

    /* ---------- the side: border, layers, places, biomes ---------- */
    const LAYER_LIST = [['tables', 'Mesas', 'table'], ['spawn', 'Spawn', 'spawn'], ['vault', 'El arsenal', 'vault'], ['portal', 'Portal', 'portal'], ['collapse', 'Colapso', 'collapse'],
      ['airdrops', 'Airdrops', 'airdrop'], ['unseals', 'Sellos rotos', 'unseal'], ['traps', 'Trampas', 'trap']];
    const VIEW_LIST = [['border', 'Borde', 'border'], ['grid', 'Cuadrícula', 'grid'], ['biomes', 'Biomas', 'biomes']];
    function iconEl(name, it) { const c = document.createElement('canvas'); c.className = 'mx-ic'; c.dataset.ic = name; if (it && it.icon === 'portal') c.dataset.open = it.open ? '1' : ''; c.setAttribute('aria-hidden', 'true'); paint(c); return c; }
    function paint(c) { const n = c.dataset.ic, ic = n === 'portal' ? portalIcon({ open: c.dataset.open !== '' }, 0) : iconsReady[n]; if (!ic) { c.width = c.height = 1; return; }
      c.width = ic.width; c.height = ic.height; c.getContext('2d').drawImage(ic, 0, 0); }
    function paintIcons(name) { root.querySelectorAll('canvas.mx-ic[data-ic="' + name + '"]').forEach(paint); }
    function renderSide() {
      /* layers: only kinds already announced, so the list never tells what exists before the game does */
      const lay = $('.mx-layers'); lay.innerHTML = '';
      const rows = LAYER_LIST.map(([k, n, ic]) => [k, n, ic, items.filter(it => it.layer === k).length]).filter(r => r[3])
        .concat(VIEW_LIST.filter(r => r[0] !== 'biomes' || bio).map(r => r.concat(null)));
      rows.forEach(([k, n, ic, cnt], i) => { const l = document.createElement('label'); l.className = 'mx-layer' + (i && cnt == null && rows[i - 1][3] != null ? ' mx-gap' : '');
        const cv2 = iconEl(ic); if (ic === 'portal') cv2.dataset.open = (items.find(it => it.icon === 'portal') || {}).open ? '1' : ''; paint(cv2); l.append(cv2);
        l.insertAdjacentHTML('beforeend', '<span class="mx-ln">' + esc(n) + '</span>' + '<span class="mx-n">' + (cnt != null ? cnt : '') + '</span>' +
          '<input class="mx-switch" type="checkbox" role="switch" data-layer="' + k + '"' + (on(k) ? ' checked' : '') + '>'); lay.append(l); });
      /* places */
      const ul = $('.mx-list'); ul.innerHTML = '';
      const list = items.slice().sort((a, b) => (pending(b) - pending(a)) || (ORDER[b.icon] - ORDER[a.icon]) || ((b.day || 0) - (a.day || 0)));
      $('.mx-places').hidden = !list.length;
      list.forEach(it => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'mx-place'; b.dataset.key = it.key;
        b.append(iconEl(it.icon, it)); b.insertAdjacentHTML('beforeend', '<span class="mx-pt"><b>' + esc(it.title) + '</b><span' + (it.icon === 'airdrop' ? ' data-live="' + esc(it.key) + '"' : '') + '>' + esc(placeSub(it)) + '</span></span>');
        b.classList.toggle('is-off', !on(it.layer)); li.append(b); ul.append(li); });
      renderBorder(); renderLegend(); tick(); }
    function placeSub(it) { if (it.icon === 'airdrop') return (it.landed ? 'Cayó a las ' : 'Cae a las ') + it.whenTxt;
      if (it.wedge) return 'Día ' + it.day + ', al ' + dirName(it.dir) + ', ' + it.biome;
      return num(it.x) + ', ' + num(it.z); }
    function renderBorder() { const el = $('.mx-border'), L = live && live.border, B = border(); if (!L || !B) { el.hidden = true; return; } el.hidden = false; const n = L.next;
      el.innerHTML = '<h3>Borde</h3><p class="mx-size"><b data-live="border-size">' + Math.round(B.s) + '</b><span>bloques de lado</span></p>' +
        (B.target ? '<p class="mx-move">Se cierra a ' + B.target + ' <span class="mx-gold" data-live="border-left"></span></p>' : '') +
        (n && n.size ? '<p class="mx-next"><i aria-hidden="true"></i>Baja a ' + n.size + ' el día ' + n.day + ' a las ' + esc(n.at_text || timeOf(n.at)) + (n.seconds ? '. Tarda ' + span(n.seconds) : ', de golpe') + '.</p>' : ''); }
    function renderLegend() { const d = $('.mx-legend'); if (!bio || !bio.legend.some(e => e.share > 0)) { d.hidden = true; return; } d.hidden = false;
      const ul = d.querySelector('ul');
      if (!ul.childElementCount) { const fmt = new Intl.NumberFormat('es', { style: 'percent', maximumFractionDigits: 0 });
        bio.legend.filter(e => e.share > 0).sort((a, b) => b.share - a.share).forEach(e => { const li = document.createElement('li');
          li.innerHTML = '<button type="button" class="mx-bio" data-hex="' + e.hex + '" aria-pressed="false"><b style="background:' + esc(e.color) + '"></b><span>' + esc(e.name) + '</span><i>' + (e.share < .005 ? '<1' + NBSP + '%' : fmt.format(e.share)) + '</i></button>';
          ul.append(li); }); }
      ul.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hex === biomeHi))); }
    side.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.layer; if (!k) return; LAYERS[k] = e.target.checked;
      try { localStorage.setItem('auy-map-layers', JSON.stringify(LAYERS)); } catch (er) { }
      if (sel && !on(sel.layer)) select(null);
      side.querySelectorAll('.mx-place').forEach(b => { const it = items.find(i => i.key === b.dataset.key); if (it) b.classList.toggle('is-off', !on(it.layer)); });
      readout(W / 2, H / 2, true); invalidate(); });
    side.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('mx-place')) { const it = items.find(i => i.key === b.dataset.key); if (!it) return; touched = true;
        if (!on(it.layer)) { LAYERS[it.layer] = true; const sw = side.querySelector('[data-layer="' + it.layer + '"]'); if (sw) sw.checked = true; b.classList.remove('is-off'); }
        if (narrow) sheet(false);
        const k = clamp(Math.max(view.k, fitK() * 2.4), kMin(), KMAX), dz = W < 560 ? 70 / k : it.wedge ? -40 / k : -90 / k;
        select(null); flyTo(it.x, it.z + dz, k, () => select(it, e.detail === 0)); }
      if (b.classList.contains('mx-bio')) { biomeHi = biomeHi === b.dataset.hex ? null : b.dataset.hex; renderLegend(); invalidate(); } });
    side.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('.mx-bio'), v = b ? b.dataset.hex : null; if (v !== biomeHover) { biomeHover = v; invalidate(); } });
    side.addEventListener('pointerleave', () => { if (biomeHover) { biomeHover = null; invalidate(); } });

    /* every second: the countdowns in the side and the card; the canvas draws its own */
    function tick() { const now = Date.now();
      root.querySelectorAll('[data-live]').forEach(el => { const key = el.dataset.live;
        if (key === 'border-size') { const B = border(); if (B) el.textContent = Math.round(B.s); return; }
        if (key === 'border-left') { const B = border(); el.textContent = B && B.end > now ? 'en ' + dur((B.end - now) / 1000) : ''; return; }
        const it = items.find(i => i.key === key); if (!it || it.icon !== 'airdrop') return;
        const left = (it.at - now) / 1000, card = el.classList.contains('mx-when');
        if (it.landed) el.textContent = 'Cayó a las ' + it.whenTxt;
        else if (left > 0) el.innerHTML = card ? '<span>Cae a las ' + esc(it.whenTxt) + '</span><b>' + dur(left) + '</b>' : 'Cae a las ' + esc(it.whenTxt) + ', en ' + dur(left);
        else el.textContent = 'Cayendo ahora'; });
      if (items.some(pending) || (border() && border().target)) invalidate(); }
    setInterval(() => { if (!document.hidden && inView) tick(); }, 1000);

    /* ---------- the sheet (narrow), fullscreen, hints ---------- */
    function sheet(open) { root.classList.toggle('sheet-open', open); sheetBtn.setAttribute('aria-expanded', String(open));
      if (open) { const f = side.querySelector('.mx-sheet-head button'); if (f) f.focus({ preventScroll: true }); } }
    const canFS = !!(root.requestFullscreen && document.fullscreenEnabled);
    function setFull(v) { if (v === full) return;
      if (canFS) { if (v) root.requestFullscreen().catch(() => cssFull(true)); else if (document.fullscreenElement) document.exitFullscreen(); else cssFull(false); }
      else cssFull(v); }
    function markFull(v) { full = v; root.classList.toggle('is-full', v); fullBtn.setAttribute('aria-pressed', String(v)); fullBtn.setAttribute('aria-label', v ? 'Salir de pantalla completa' : 'Pantalla completa'); if (v) active = true; }
    function cssFull(v) { markFull(v); document.documentElement.classList.toggle('mx-lock', v); }
    document.addEventListener('fullscreenchange', () => markFull(document.fullscreenElement === root));
    function say(msg, ms) { hint.textContent = msg; hint.classList.add('is-on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.remove('is-on'), ms || 1800); }
    root.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; active = true;
      if (a === 'in') zoomBy(1.6); else if (a === 'out') zoomBy(1 / 1.6); else if (a === 'reset') { select(null); touched = false; fit(true); } else if (a === 'full') setFull(!full);
      else if (a === 'sheet') sheet(!root.classList.contains('sheet-open')); });

    /* ---------- mouse and pen ---------- */
    let drag = null;
    const local = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button !== 0 || e.target.closest('.mx-btn, .mx-pop')) return;
      active = true; touched = true; stopMotion(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, track: [[performance.now(), e.clientX, e.clientY]] };
      stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const [sx, sy] = local(e);
      if (drag && drag.id === e.pointerId) { const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) { drag.moved = true; root.classList.add('is-dragging'); }
        if (drag.moved) { view.x -= dx / view.k; view.z -= dy / view.k; clampView(); placePop(); }
        drag.lx = e.clientX; drag.ly = e.clientY; drag.track.push([performance.now(), e.clientX, e.clientY]); if (drag.track.length > 8) drag.track.shift(); }
      if (e.target.closest('.mx-btn, .mx-pop, .mx-foot')) { if (hover) { hover = null; stage.classList.remove('is-point'); invalidate(); } return; }
      hoverPt = [sx, sy]; const h = drag && drag.moved ? null : hit(sx, sy);
      if (h !== hover) { hover = h; stage.classList.toggle('is-point', !!h); }
      readout(sx, sy); invalidate(); });
    stage.addEventListener('pointerup', e => { if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; root.classList.remove('is-dragging');
      if (d.moved) { const now = performance.now(), tr = d.track.filter(p => now - p[0] < 100);
        if (tr.length > 1 && !reduce.matches) { const a = tr[0], b = tr[tr.length - 1], dt = Math.max(16, b[0] - a[0]); fling((b[1] - a[1]) / dt, (b[2] - a[2]) / dt); } return; }
      const [sx, sy] = local(e); select(hit(sx, sy)); });
    stage.addEventListener('pointercancel', () => { drag = null; root.classList.remove('is-dragging'); });
    stage.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; hoverPt = null; if (hover) { hover = null; stage.classList.remove('is-point'); } readout(W / 2, H / 2, true); invalidate(); });
    stage.addEventListener('dblclick', e => { if (e.target.closest('.mx-btn, .mx-pop')) return; const [sx, sy] = local(e); zoomBy(e.shiftKey ? .5 : 2, sx, sy); });
    stage.addEventListener('wheel', e => { if (e.target.closest('.mx-pop')) return;
      if (!(active || full || e.ctrlKey || e.metaKey)) { say('Haz clic en el mapa para acercar con la rueda, o usa Ctrl' + NBSP + '+' + NBSP + 'rueda'); return; }
      e.preventDefault(); const [sx, sy] = local(e), d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      zoomBy(Math.exp(-clamp(d, -240, 240) * (e.ctrlKey ? .01 : .0022)), sx, sy); }, { passive: false });
    document.addEventListener('pointerdown', e => { if (root.contains(e.target)) return; active = false; if (narrow && root.classList.contains('sheet-open')) sheet(false); });

    /* ---------- touch: one finger scrolls the page and taps, two move the map (one finger in fullscreen) ---------- */
    let tch = null, lastTap = null;
    const tpts = e => { const r = stage.getBoundingClientRect(); return Array.from(e.touches).map(t => [t.clientX - r.left, t.clientY - r.top]); };
    function pinchStart(p) { const [a, b] = p; return { mode: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, k: view.k, w: s2w((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), moved: true }; }
    stage.addEventListener('touchstart', e => { if (e.target.closest('.mx-btn, .mx-pop')) { tch = null; return; } stopMotion(); touched = true;
      const p = tpts(e); if (!p.length) return;
      if (p.length === 1) tch = { mode: full ? 'pan' : 'wait', x: p[0][0], y: p[0][1], lx: p[0][0], ly: p[0][1], t: performance.now(), moved: false, track: [[performance.now(), p[0][0], p[0][1]]] };
      else { tch = pinchStart(p); e.preventDefault(); } }, { passive: false });
    stage.addEventListener('touchmove', e => { if (!tch) return; const p = tpts(e);
      if (p.length >= 2) { if (tch.mode !== 'pinch') tch = pinchStart(p); e.preventDefault(); const [a, b] = p, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        view.k = clamp(tch.k * (Math.hypot(a[0] - b[0], a[1] - b[1]) / tch.d), kMin(), KMAX); view.x = tch.w[0] - (mx - W / 2) / view.k; view.z = tch.w[1] - (my - H / 2) / view.k; clampView(); placePop(); invalidate(); return; }
      if (p.length !== 1 || tch.mode === 'pinch') return; const [x, y] = p[0];
      if (Math.hypot(x - tch.x, y - tch.y) > 8) tch.moved = true;
      if (tch.mode === 'pan') { e.preventDefault(); view.x -= (x - tch.lx) / view.k; view.z -= (y - tch.ly) / view.k; clampView(); placePop(); invalidate();
        tch.track.push([performance.now(), x, y]); if (tch.track.length > 8) tch.track.shift(); readout(W / 2, H / 2, true); }
      else if (tch.moved && Math.abs(x - tch.x) > Math.abs(y - tch.y)) say('Usa dos dedos para mover el mapa');
      tch.lx = x; tch.ly = y; }, { passive: false });
    stage.addEventListener('touchend', e => { if (!tch) return; const t = tch;
      if (e.touches.length) { if (t.mode === 'pinch' && e.touches.length === 1 && full) { const p = tpts(e)[0]; tch = { mode: 'pan', x: p[0], y: p[1], lx: p[0], ly: p[1], t: performance.now(), moved: true, track: [] }; } return; }
      tch = null;
      if (t.mode === 'pan' && t.moved) { const now = performance.now(), tr = t.track.filter(q => now - q[0] < 100);
        if (tr.length > 1 && !reduce.matches) { const a = tr[0], b = tr[tr.length - 1], dt = Math.max(16, b[0] - a[0]); fling((b[1] - a[1]) / dt, (b[2] - a[2]) / dt); } return; }
      if (t.moved || t.mode === 'pinch' || performance.now() - t.t > 350) return;
      e.preventDefault(); const now = performance.now();
      if (lastTap && now - lastTap.t < 320 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 28) { lastTap = null; zoomBy(2, t.x, t.y); return; }
      lastTap = { t: now, x: t.x, y: t.y }; select(hit(t.x, t.y)); readout(t.x, t.y); }, { passive: false });
    stage.addEventListener('touchcancel', () => { tch = null; });

    /* ---------- keyboard ---------- */
    stage.addEventListener('keydown', e => { if (e.target !== stage) return; const k = e.key;
      if (k.startsWith('Arrow')) { e.preventDefault(); fly = null; touched = true; const L = k === 'ArrowLeft', R = k === 'ArrowRight', U = k === 'ArrowUp', D = k === 'ArrowDown';
        if (reduce.matches) { view.x += (R ? 80 : L ? -80 : 0) / view.k; view.z += (D ? 80 : U ? -80 : 0) / view.k; clampView(); placePop(); invalidate(); }
        else { inertia = { vx: L ? .55 : R ? -.55 : 0, vy: U ? .55 : D ? -.55 : 0 }; invalidate(); }
        readout(W / 2, H / 2, true); return; }
      if (k === '+' || k === '=') { e.preventDefault(); zoomBy(1.6); } else if (k === '-' || k === '_') { e.preventDefault(); zoomBy(1 / 1.6); }
      else if (k === '0' || k === 'Home') { e.preventDefault(); select(null); touched = false; fit(true); } else if (k === 'f' || k === 'F') { e.preventDefault(); setFull(!full); }
      else if (k === 'Escape') { if (sel) select(null); else if (full) setFull(false); } });
    root.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.target === stage) return;
      if (sel && pop.contains(e.target)) { const it = sel; select(null); const row = side.querySelector('[data-key="' + CSS.escape(it.key) + '"]'); (row && !narrow ? row : stage).focus({ preventScroll: true }); }
      else if (root.classList.contains('sheet-open')) { sheet(false); sheetBtn.focus(); } else if (full) setFull(false); });
    stage.addEventListener('focus', () => { if (!hoverPt) readout(W / 2, H / 2, true); });

    /* ---------- rest while out of sight ---------- */
    new IntersectionObserver(es => { inView = es[0].isIntersecting; if (!inView) active = false; else { tick(); invalidate(); } }).observe(root);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) invalidate(); });
    if (reduce.addEventListener) reduce.addEventListener('change', invalidate);

    /* ---------- the biome map ---------- */
    Promise.all([image(BIOMES + '.png'), fetch(BIOMES + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)]).then(([im, j]) => {
      if (!im || !j) return; const px = pixels(im); if (!px) return;
      const bpp = +(j.blocksPerPixel || j.blocks_per_pixel || 4), x0 = +j.x0, z0 = +j.z0;
      const x1 = j.x1 != null ? +j.x1 : x0 + im.naturalWidth * bpp, z1 = j.z1 != null ? +j.z1 : z0 + im.naturalHeight * bpp;
      if (![x0, z0, x1, z1].every(isFinite) || x1 <= x0 || z1 <= z0) return;
      world = { x0, z0, x1, z1 };
      const legend = (j.legend || []).filter(e => e && /^#[0-9a-f]{6}$/i.test(e.color || '')).map(e => ({ id: e.id, name: e.name || (TX.biome ? TX.biome(e.id) : e.id), color: e.color, hex: e.color.toLowerCase(),
        rgb: [1, 3, 5].map(i => parseInt(e.color.slice(i, i + 2), 16)), share: 0 }));
      const byHex = {}, byId = {}; legend.forEach(e => { byHex[e.hex] = e; if (e.id) byId[e.id] = e; });
      const D = px.data, counts = new Map(); let total = 0;
      for (let i = 0; i < D.length; i += 4) if (D[i + 3]) { total++; const key = (D[i] << 16) | (D[i + 1] << 8) | D[i + 2]; counts.set(key, (counts.get(key) || 0) + 1); }
      counts.forEach((n, key) => { const e = byHex['#' + key.toString(16).padStart(6, '0')]; if (e) e.share += n / total; });
      bio = { img: im, data: D, w: px.width, h: px.height, legend, byHex, byId, masks: {} };
      build(); if (!touched) fit(false); renderSide(); readout(W / 2, H / 2, true); invalidate(); });

    /* ---------- feeding ---------- */
    function setData(L, updatedAt) { live = L || null; docAt = Date.parse(updatedAt) || Date.now();
      const empty = $('.mx-empty'); empty.hidden = !!live; if (!live) empty.textContent = 'El mapa todavía no se ha publicado.';
      build(); if (!touched) fit(false); renderSide(); if (sel) renderPop(); invalidate(); }
    resize(); renderSide(); readout(W / 2, H / 2, true);
    return { setData, refresh: invalidate };
  }
  return { mount };
})();
