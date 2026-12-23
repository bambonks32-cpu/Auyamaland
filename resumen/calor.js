/* El resumen, part "calor": heat maps over the season's real map. Four layers (minutes spent, deaths, kills between players,
   ground changed), filtered by the half hours of the three nights and by up to four people or factions.
   The heat is a kernel density worked out again on every frame the map draws: the samples are splatted into a small grid laid
   over the view, blurred with a Gaussian whose radius follows the zoom (3 to 30 blocks), and coloured by minutes per chunk, so
   the legend is in real units and the colours don't change while the map is only being moved.
   One position sample = 2 minutes of one person (the server noted everybody's place every 2 minutes). */
(function () {
  'use strict';
  const NIGHT = [{ at: 0, n: 16 }, { at: 16, n: 16 }, { at: 32, n: 7 }], SLOTS = 39, MAXPICK = 4, GAMMA = .5, NONE = 255;
  const nightOf = s => s < 16 ? 0 : s < 32 ? 1 : 2, slotT = s => { const n = nightOf(s); return n * 86400 + (s - NIGHT[n].at) * 1800; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LAYERS = [
    { id: 'tiempo', label: 'Estuvieron', item: 'clock', tex: 'minecraft/item/clock_00', unit: 'minutos por chunk', strip: 'Conectados: un bloque, una persona' },
    { id: 'muertes', label: 'Murieron', item: 'bone', unit: 'muertes por chunk', strip: 'Muertes en cada media hora' },
    { id: 'duelos', label: 'Se mataron', item: 'iron_sword', unit: 'muertes por chunk', strip: 'Muertes entre jugadores en cada media hora' },
    { id: 'terreno', label: 'Terreno', item: 'iron_shovel', unit: 'bloques por chunk', strip: '' }
  ];
  /* the busiest places of the whole season for each layer (40 blocks round, 80 apart at least); every number is counted here */
  const R67 = 'La base de R67', SPOT_R = 40;
  const SPOTS = {
    tiempo: [[-521, 302, R67], [-412, -242], [-316, -659], [-405, 536], [-568, -572], [-505, -246], [-819, -527], [271, -371]],
    muertes: [[-564, -577], [-415, -261], [-521, 312, R67], [-64, -141], [52, 288], [-410, 540], [-182, -192], [-375, -185, 'La mesa de la isla']],
    duelos: [[-522, 313, R67], [-416, -246], [-193, -180], [-262, -226], [-764, -832, 'El airdrop de la noche 2'], [-406, 543], [197, -2], [-170, -311]],
    terreno: [[-530, 306, R67], [262, -362], [-206, -804], [-414, -274], [-556, -572], [-412, 546], [-736, -824, 'Junto al airdrop de la noche 2']]
  };

  RES.part('calor', { async mount(el, RES) {
    const { h, esc, head, num } = RES, core = RES.core;
    const [positions, deaths] = await Promise.all([RES.data('positions'), RES.data('deaths')]);
    const still = () => RES.still();

    /* ---------- people ---------- */
    const NAMES = core.players.map(p => p.name), ID = {}; NAMES.forEach((n, i) => { ID[n] = i; });
    const FACS = core.factions.map(f => ({ name: f.name, ids: core.players.filter(p => p.faction === f.name).map(p => ID[p.name]) })).sort((a, b) => b.ids.length - a.ids.length);
    const LONE = core.players.filter(p => !p.faction).map(p => ID[p.name]);

    /* ---------- the samples of each layer: place, half hour, whose, how much ---------- */
    const slotOf = t => { const n = clamp(Math.floor(t / 86400), 0, 2); return NIGHT[n].at + clamp(Math.floor((t - n * 86400) / 1800), 0, NIGHT[n].n - 1); };
    function source(rows, w) { const n = rows.length, s = { n, x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), t: new Float64Array(n), slot: new Uint8Array(n), who: new Uint8Array(n), w: new Float32Array(n).fill(w), on: new Float32Array(n).fill(1), to: new Float32Array(n).fill(1), c: new Uint8Array(n), rows };
      rows.forEach((r, i) => { s.x[i] = r.x + .5; s.z[i] = r.z + .5; s.y[i] = r.y; s.t[i] = r.t; s.slot[i] = slotOf(r.t); s.who[i] = r.who; }); return s; }
    const live = []; let nether = 0;
    for (const n of NAMES) for (const p of positions[n] || []) if (p[5] === 0) { if (p[4] === 0) live.push({ t: p[0], x: p[1], y: p[2], z: p[3], who: ID[n] }); else nether++; }
    live.sort((a, b) => a.t - b.t);
    const dead = deaths.filter(d => d.dim === 0).map(d => ({ t: d.t, x: d.x, y: d.y, z: d.z, who: ID[d.victim], d }));
    const SRC = { tiempo: source(live, 2), muertes: source(dead, 1), duelos: source(dead.filter(r => r.d.cause === 'player' && ID[r.d.killer] != null).map(r => ({ ...r, who: ID[r.d.killer] })), 1), terreno: null };

    /* ---------- what is being shown ---------- */
    let layer = 'tiempo', from = 0, to = SLOTS - 1, picks = [], alone = -1, pinned = null, hover = null, moving = false;
    const whole = () => from === 0 && to === SLOTS - 1, compare = () => picks.length > 1 && layer !== 'terreno';
    const pickOf = who => { let f = NONE; for (let i = 0; i < picks.length; i++) { const p = picks[i]; if (p.who === who) return i; if (p.fac && p.ids.includes(who)) f = i; } return f; };

    /* ---------- the page ---------- */
    const D = (cls, html) => h('div', cls, html), B = (cls, html) => { const b = h('button', cls, html); b.type = 'button'; return b; };
    const dark = h('i'); dark.dataset.theme = 'dark'; dark.hidden = true; el.appendChild(dark);
    const bar = D('cl-bar'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Qué se ve en el mapa'); el.appendChild(bar);
    for (const L of LAYERS) { const b = B('cl-layer'), s = h('span', 'cl-slot'); s.appendChild(ITEMS.icon(L.item, { fill: .72, tex: L.tex })); b.append(s, h('span', 'cl-layer-t', L.label)); b.setAttribute('aria-pressed', L.id === layer); b.addEventListener('click', () => setLayer(L.id)); L.b = b; if (L.id === 'terreno') b.hidden = true; bar.appendChild(b); }

    const who = D('cl-who'); who.setAttribute('role', 'group'); who.setAttribute('aria-label', 'De quién'); el.appendChild(who);
    const faces = [], tags = [];
    const face = i => { const b = B('cl-face'); b.appendChild(head(NAMES[i], 28)); b.style.setProperty('--fc', RES.facVar(core.players[i].faction)); b.setAttribute('aria-label', NAMES[i]); b.setAttribute('aria-pressed', 'false'); b.dataset.tip = esc(NAMES[i]); b.addEventListener('click', () => toggle({ who: i, name: NAMES[i], ids: [i], f: core.players[i].faction })); faces[i] = b; return b; };
    for (const f of FACS) { const g = D('cl-fac'), t = B('cl-tag', esc(f.name)); t.style.setProperty('--fc', RES.facVar(f.name)); t.setAttribute('aria-pressed', 'false'); t.setAttribute('aria-label', 'Toda la facción ' + f.name); t.addEventListener('click', () => toggle({ fac: f.name, name: f.name, ids: f.ids, f: f.name })); tags.push([f.name, t]); g.append(t, ...f.ids.map(face)); who.appendChild(g); }
    { const g = D('cl-fac'); g.append(h('span', 'cl-tag is-text', 'Sin facción'), ...LONE.map(face)); who.appendChild(g); }

    const sum = D('cl-sum'), chips = D('cl-chips'), clear = B('btn sm cl-clear', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span>Quitar filtros</span>'); chips.setAttribute('aria-live', 'polite'); clear.setAttribute('aria-label', 'Quitar filtros'); clear.addEventListener('click', () => { stop(); picks = []; alone = -1; from = 0; to = SLOTS - 1; changed(); }); sum.append(chips, clear); el.appendChild(sum);

    const stage = D('cl-stage'); el.appendChild(stage);
    const legend = D('cl-legend'), info = D('cl-info'); info.hidden = true; info.setAttribute('role', 'status');

    /* ---------- colours: the page's fire, and one colour for each one being compared ---------- */
    const ramp = new Uint8ClampedArray(1024), ramp32 = new Uint32Array(ramp.buffer); let hues = [], css = {};
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgbOf = v => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = v; probe.fillRect(0, 0, 1, 1); return [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const mix = (a, b, p) => a.map((v, i) => v * (1 - p) + b[i] * p);
    const isLight = () => document.documentElement.dataset.theme === 'light';
    const night = n => rgbOf(getComputedStyle(dark).getPropertyValue(n).trim());
    function paintRamp() { const L = isLight(), T = n => UI.rgb(n), white = [255, 250, 235];
      const stops = L ? [[0, night('--gold'), .28], [.12, night('--gold'), .5], [.24, night('--gold'), .72], [.4, night('--pumpkin-hi'), .84], [.6, T('--blood'), .92], [.8, T('--crimson'), .95], [1, mix(T('--crimson'), [20, 6, 8], .75), .97]]
        : [[0, T('--crimson'), .2], [.12, T('--crimson'), .42], [.24, T('--crimson'), .72], [.36, mix(T('--crimson'), T('--blood'), .55), .82], [.52, T('--blood'), .92], [.7, T('--pumpkin-hi'), .95], [.87, T('--gold'), .97], [1, mix(T('--gold'), white, .75), .98]];
      for (let i = 0; i < 256; i++) { const st = Math.min(STEPS - 1, Math.floor(i / 256 * STEPS)), t = (st - 1) / (STEPS - 2); if (!st) { ramp.fill(0, i * 4, i * 4 + 4); continue; } let j = 1; while (j < stops.length - 1 && t > stops[j][0]) j++; const a = stops[j - 1], b = stops[j], p = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), c = mix(a[1], b[1], p); ramp[i * 4] = c[0]; ramp[i * 4 + 1] = c[1]; ramp[i * 4 + 2] = c[2]; ramp[i * 4 + 3] = 255 * (a[2] + (b[2] - a[2]) * p); }
      tip = L ? [24, 10, 8] : [255, 248, 235]; css = { text: UI.cssv('--text'), panel: UI.cssv('--panel'), gold: UI.cssv('--gold'), edge: UI.cssv('--edge'), bg: UI.cssv('--bg'), light: L, halo: L ? 'rgba(247,244,240,.92)' : 'rgba(12,7,5,.9)' }; }
    /* a faction keeps its colour; players of one faction compared with each other take the page's other hues, and keep them */
    const SPARE = ['--tier-table', '--text', '--tier-found'];
    const token = f => f ? '--f-' + f.toLowerCase() : '--f-none';
    function hueToken(p) { const used = picks.filter(q => q !== p).map(q => q.tok); if (!used.includes(token(p.f))) return token(p.f); const list = p.f === 'R67' ? ['--tier-found', '--text', '--tier-table'] : SPARE; return list.find(t => !used.includes(t)) || '--faint'; }
    function paintHues() { for (const p of picks) if (!p.tok) p.tok = hueToken(p); hues = picks.map(p => { const t = UI.rgb(p.tok); return css.light && p.tok !== '--text' ? mix(t, night(p.tok), .58) : t; }); }

    /* ---------- the density ---------- */
    const heat = document.createElement('canvas'), hctx = heat.getContext('2d'); let image = null, grids = []; const spare = [];
    const S = 1.6, KR = 5, K = (() => { const a = []; let t = 0; for (let i = -KR; i <= KR; i++) { const v = Math.exp(-i * i / (2 * S * S)); a.push(v); t += v; } return Float32Array.from(a, v => v / t); })();
    const sigma = k => Math.max(clamp(15 / k, 3, 30), 6.5 / k);   /* blocks */
    function build(src, view, nc) { const sg = sigma(view.k), cell = sg * view.k / S, m = KR + 1, gw = Math.ceil(view.w / cell) + 2 * m + 1, gh = Math.ceil(view.h / cell) + 2 * m + 1, n = gw * gh;
      while (grids.length < nc) grids.push(null);
      const kx = view.k / cell, ox = (view.w / 2) / cell - view.cx * kx + m, oz = (view.h / 2) / cell - view.cz * kx + m;
      for (let c = 0; c < nc; c++) { if (!grids[c] || grids[c].length < n) grids[c] = new Float32Array(n); else grids[c].fill(0, 0, n); }
      while (spare.length < 5) spare.push(new Float32Array(0)); for (let c = 0; c < 5; c++) if (c < nc || c === 4) { if (spare[c].length < n) spare[c] = new Float32Array(n + 2000); else spare[c].fill(0, 0, n); } const raw = spare;
      for (let i = 0; i < src.n; i++) { const w = src.on[i] * src.w[i]; if (w < .004) continue; const c = nc === 1 ? 0 : src.c[i]; if (c >= nc) continue;
        const gx = src.x[i] * kx + ox, gz = src.z[i] * kx + oz, ix = Math.floor(gx), iz = Math.floor(gz); if (ix < 0 || iz < 0 || ix >= gw - 1 || iz >= gh - 1) continue; const fx = gx - ix, fz = gz - iz, a = raw[c], q = iz * gw + ix;
        a[q] += w * (1 - fx) * (1 - fz); a[q + 1] += w * fx * (1 - fz); a[q + gw] += w * (1 - fx) * fz; a[q + gw + 1] += w * fx * fz; }
      const mid = spare[4];
      for (let c = 0; c < nc; c++) { const a = raw[c], g = grids[c]; if (c) mid.fill(0, 0, n);
        for (let z = 0; z < gh; z++) for (let x = 0, q = z * gw; x < gw; x++, q++) { const v = a[q]; if (!v) continue; const lo = Math.max(-KR, -x), hi = Math.min(KR, gw - 1 - x); for (let j = lo; j <= hi; j++) mid[q + j] += v * K[j + KR]; }
        for (let z = 0; z < gh; z++) { const lo = Math.max(-KR, -z), hi = Math.min(KR, gh - 1 - z); for (let x = 0, q = z * gw; x < gw; x++, q++) { const v = mid[q]; if (!v) continue; for (let j = lo; j <= hi; j++) g[q + j * gw] += v * K[j + KR]; } } }
      return { gw, gh, m, cell, sg, per: 256 / (cell / view.k * (cell / view.k)) }; }

    /* the hottest value anywhere on the map with the filters as they are, so the colours only change with the filters and the zoom */
    let peakKey = '', peakV = 1, version = 0; const bins = new Float32Array(420 * 420);
    function densest(src, c, sg) { const sz = Math.max(sg * 1.5, 4.2), gn = Math.min(418, Math.ceil(1720 / sz)) + 2; bins.fill(0, 0, gn * gn); const at = v => clamp(Math.floor((v + 855) / sz) + 1, 1, gn - 2);
      for (let i = 0; i < src.n; i++) { if (c !== NONE && src.c[i] !== c) continue; const w = src.on[i] * src.w[i]; if (w > .004) bins[at(src.z[i]) * gn + at(src.x[i])] += w; }
      const top = []; for (let z = 1; z < gn - 1; z++) for (let x = 1; x < gn - 1; x++) { const q = z * gn + x; if (!bins[q]) continue; const v = bins[q] * 2 + bins[q - 1] + bins[q + 1] + bins[q - gn] + bins[q + gn]; if (top.length < 7 || v > top[top.length - 1].v) { top.push({ v, x: (x - .5) * sz - 855, z: (z - .5) * sz - 855 }); top.sort((a, b) => b.v - a.v); if (top.length > 7) top.pop(); } }
      let best = { v: 0, x: 0, z: 0 }; const lim = 9 * sg * sg;
      for (const p of top) { let { x, z } = p, v = 0; for (let r = 0; r < 4; r++) { let a = 0, sx = 0, s2 = 0; for (let i = 0; i < src.n; i++) { if (c !== NONE && src.c[i] !== c) continue; const dx = src.x[i] - x, dz = src.z[i] - z, d = dx * dx + dz * dz; if (d > lim) continue; const w = src.on[i] * src.w[i] * Math.exp(-d / (2 * sg * sg)); a += w; sx += w * src.x[i]; s2 += w * src.z[i]; } if (!a) break; v = a; x = sx / a; z = s2 / a; } if (v > best.v) best = { v, x, z }; }
      best.v *= 256 / (2 * Math.PI * sg * sg); return best; }
    function peak(src, sg) { const key = layer + version + '|' + Math.round(Math.log(sg) * 24); if (key !== peakKey) { peakKey = key; const q = Math.exp(Math.round(Math.log(sg) * 24) / 24); peakV = 0; if (compare()) for (let c = 0; c < picks.length; c++) peakV = Math.max(peakV, densest(src, c, q).v * (q * q) / (sg * sg)); else peakV = densest(src, NONE, q).v; peakV = Math.max(peakV, 1e-6); } return peakV; }

    /* the field is read back at one dot every two pixels and cut into steps, so it draws as a contour map made of pixels */
    let DOT = 2, cost = 0, last = 0, fine = 0; const STEPS = 11; let out32 = null, colI = null, colF = null, rows = [], drawn = '';
    function colour(g, nc, max, view) { const W = Math.ceil(view.w / DOT), H = Math.ceil(view.h / DOT); if (heat.width !== W || heat.height !== H || !image) { heat.width = W; heat.height = H; image = hctx.createImageData(W, H); out32 = new Uint32Array(image.data.buffer); colI = new Int32Array(W); colF = new Float32Array(W); rows = [0, 1, 2, 3].map(() => new Float32Array(W)); }
      for (let x = 0; x < W; x++) { const q = (x + .5) * DOT / g.cell + g.m; colI[x] = q | 0; colF[x] = q - (q | 0); } const f = g.per / max, gw = g.gw;
      for (let y = 0; y < H; y++) { const q = (y + .5) * DOT / g.cell + g.m, iz = q | 0, fz = q - iz, r0 = iz * gw, r1 = r0 + gw; let o = y * W;
        if (nc === 1) { const a = grids[0]; for (let x = 0; x < W; x++, o++) { const i = colI[x], fx = colF[x], v = (a[r0 + i] * (1 - fx) + a[r0 + i + 1] * fx) * (1 - fz) + (a[r1 + i] * (1 - fx) + a[r1 + i + 1] * fx) * fz; out32[o] = v ? ramp32[Math.min(255, Math.sqrt(v * f) * 255) | 0] : 0; } }
        else { let any = false; for (let c = 0; c < nc; c++) { const a = grids[c], m = f * fade[c], r = rows[c]; for (let x = 0; x < W; x++) { const i = colI[x], p = a[r0 + i], q = a[r0 + i + 1], u = a[r1 + i], v = a[r1 + i + 1]; if (p + q + u + v === 0) { r[x] = 0; continue; } any = true; const fx = colF[x], t = p + (q - p) * fx; r[x] = (t + (u + (v - u) * fx - t) * fz) * m; } }
          if (!any) { out32.fill(0, o, o + W); continue; }
          for (let x = 0; x < W; x++, o++) { let sw = 0, r = 0, gg = 0, b = 0, best = 0; for (let c = 0; c < nc; c++) { const v = rows[c][x]; if (v < 1e-5) continue; if (v > best) best = v; const w = v * v, u = hues[c]; sw += w; r += u[0] * w; gg += u[1] * w; b += u[2] * w; }
            if (!sw) { out32[o] = 0; continue; } const t = Math.min(STEPS - 1, Math.sqrt(best) * STEPS | 0), al = HUEA[t]; if (!al) { out32[o] = 0; continue; } const k = HUEK[t], e = 1 - k; out32[o] = (al << 24 | (b / sw * e + tip[2] * k) << 16 | (gg / sw * e + tip[1] * k) << 8 | (r / sw * e + tip[0] * k)) >>> 0; } } }
      hctx.putImageData(image, 0, 0); }
    const HUEA = Array.from({ length: STEPS }, (_, i) => i ? Math.round(255 * Math.min(.94, .2 + i * .15)) : 0), HUEK = Array.from({ length: STEPS }, (_, i) => Math.max(0, i - 6) * .13); let tip = [255, 248, 235];

    /* ---------- drawing on the map ---------- */
    let t0 = 0, veil = 1, veilTo = 1, next = null; const fade = [1, 1, 1, 1];
    function settle(now) { const dt = Math.min(60, now - t0 || 16); t0 = now; const quick = still(); let busy = false;
      const e = quick ? 1 : 1 - Math.exp(-dt / 85), s = SRC[layer]; if (s && s.moving) { let left = 0; for (let i = 0; i < s.n; i++) { const d = s.to[i] - s.on[i]; if (d) { if (Math.abs(d) < .012 || quick) s.on[i] = s.to[i]; else { s.on[i] += d * e; left++; } } } version++; if (left) busy = true; else s.moving = false; }
      if (veil !== veilTo) { veil = quick ? veilTo : clamp(veil + Math.sign(veilTo - veil) * dt / 170, 0, 1); if (Math.abs(veil - veilTo) < .01) veil = veilTo; busy = true; }
      if (next && veil <= 0) { layer = next; next = null; veilTo = 1; swapped(); busy = true; }
      for (let c = 0; c < 4; c++) { const g = alone < 0 || alone === c ? 1 : .03; if (fade[c] !== g) { fade[c] = quick || Math.abs(fade[c] - g) < .01 ? g : fade[c] + (g - fade[c]) * e; busy = true; } }
      return busy; }
    const small = {}; NAMES.forEach(n => RES.skin(n).then(i => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(i, 8, 8, 8, 8, 0, 0, 8, 8); x.drawImage(i, 40, 8, 8, 8, 0, 0, 8, 8); small[n] = c; if (map) map.redraw(); }));
    const mug = (c, n, x, y, s, ring) => { x = Math.round(x - s / 2); y = Math.round(y - s / 2); c.fillStyle = ring; c.fillRect(x - 2, y - 2, s + 4, s + 4); if (small[n]) { c.imageSmoothingEnabled = false; c.drawImage(small[n], x, y, s, s); } };

    /* the ground loses most of its colour: its autumn woods are as orange as the heat */
    function drawGround(ctx, view) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = .78; ctx.fillStyle = '#808080'; ctx.fillRect(view.X(-850), view.Z(-850), 1700 * view.k, 1700 * view.k); }
    function drawHeat(ctx, view) { if (!(view.w > 4 && view.h > 4)) return; const busy = settle(performance.now()), src = SRC[layer]; if (busy) map.redraw(); if (!src) return; const nc = compare() ? picks.length : 1, sg = sigma(view.k), max = peak(src, sg), key = [layer, version, nc, max, view.k, view.cx, view.cz, view.w, view.h, css.light, fade].join(), t = performance.now();
      /* where a frame costs too much, the dots are twice as big while the map moves and fine again once it stops */
      if (key !== drawn || (DOT > 2 && t - last > 110)) { DOT = cost > 7 && t - last < 110 ? 4 : 2; if (key !== drawn) last = t; drawn = key; colour(build(src, view, nc), nc, max, view); if (DOT === 2) cost = cost * .7 + (performance.now() - t) * .3; else { clearTimeout(fine); fine = setTimeout(() => map.redraw(), 130); } }
      ctx.globalAlpha = veil; ctx.imageSmoothingEnabled = false; ctx.drawImage(heat, 0, 0, heat.width * DOT, heat.height * DOT); ctx.globalAlpha = 1; scale(max, sg); }
    function drawMarks(ctx, view) { if (layer !== 'muertes' && layer !== 'duelos') return; const s = SRC[layer], big = view.k >= 1.5, sz = view.k >= 5 ? 24 : 16;
      for (let i = 0; i < s.n; i++) { const a = s.on[i] * veil; if (a < .05) continue; const x = view.X(s.x[i]), y = view.Z(s.z[i]); if (x < -20 || y < -20 || x > view.w + 20 || y > view.h + 20) continue; ctx.globalAlpha = a;
        if (big) mug(ctx, s.rows[i].d.victim, x, y, sz, compare() ? 'rgb(' + hues[s.c[i]].map(Math.round) + ')' : css.halo); else { ctx.fillStyle = css.halo; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); ctx.fillStyle = css.text; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); } } ctx.globalAlpha = 1; }
    function drawNames(ctx, view) { const boxes = [], free = b => boxes.every(q => b[0] > q[2] || b[2] < q[0] || b[1] > q[3] || b[3] < q[1]) && b[0] > 2 && b[1] > 2 && b[2] < view.w - 2 && b[3] < view.h - 2; ctx.textBaseline = 'middle';
      if (compare()) picks.forEach((p, i) => { if (!p.top) return; const x = view.X(p.top.x), y = view.Z(p.top.z); let yy = y - 20; let b; for (let r = 0; r < 4; r++) { b = [x - 14, yy - 14, x + 14, yy + 14]; if (boxes.every(q => b[0] > q[2] || b[2] < q[0] || b[1] > q[3] || b[3] < q[1])) break; yy -= 29; } boxes.push(b); ctx.globalAlpha = .35 + .65 * fade[i]; const c = 'rgb(' + hues[i].map(Math.round) + ')'; ctx.fillStyle = c; ctx.fillRect(Math.round(x) - 1, yy + 11, 2, y - yy - 11); if (p.fac) { ctx.font = '16px MC, sans-serif'; const w = ctx.measureText(p.name).width; ctx.fillStyle = css.halo; ctx.fillRect(Math.round(x - w / 2) - 6, yy - 12, w + 12, 24); ctx.fillStyle = c; ctx.fillRect(Math.round(x - w / 2) - 6, yy + 10, w + 12, 2); ctx.fillStyle = UI.cssv(p.tok); ctx.fillText(p.name, Math.round(x - w / 2), yy); } else mug(ctx, p.name, x, yy, 22, c); ctx.globalAlpha = 1; });
      else if (!picks.length) spots().forEach((s, i) => { if (!whole() && lit !== i) return; const x = Math.round(view.X(s[0])), y = Math.round(view.Z(s[1])); if (x < 0 || y < 0 || x > view.w || y > view.h) return; const on = lit === i, t = String(i + 1), o = y < 34 ? 10 : -30, b = [x - 9, y + o, x + 9, y + o + 20]; if (!on && !free(b)) return; boxes.push(b); ctx.fillStyle = on ? css.gold : css.text; ctx.fillRect(x - 1, o < 0 ? y - 11 : y, 2, 11); ctx.fillStyle = on ? css.gold : css.halo; ctx.fillRect(x - 9, y + o, 18, 20); ctx.fillStyle = on ? css.bg : css.text; ctx.font = '16px MC, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t, x + 1, y + o + 11); ctx.textAlign = 'start'; });
      ctx.font = '500 12px Geist, system-ui, sans-serif'; for (const p of core.places) { const x = Math.round(view.X(p.x)), y = Math.round(view.Z(p.z)); boxes.push([x - 5, y - 5, x + 5, y + 5]); } for (const p of core.places) { const x = Math.round(view.X(p.x)), y = Math.round(view.Z(p.z)); if (x < 0 || y < 0 || x > view.w || y > view.h) continue; const w = ctx.measureText(p.name).width, put = [[x + 8, y], [x - 8 - w, y], [x - w / 2, y + 13]].find(q => free([q[0] - 2, q[1] - 7, q[0] + w + 2, q[1] + 7]));
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = css.halo; ctx.fillRect(-4, -4, 8, 8); ctx.fillStyle = css.text; ctx.fillRect(-2.5, -2.5, 5, 5); ctx.restore(); if (!put) continue; boxes.push([put[0] - 2, put[1] - 7, put[0] + w + 2, put[1] + 7]); ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = css.halo; ctx.strokeText(p.name, put[0], put[1]); ctx.fillStyle = css.text; ctx.fillText(p.name, put[0], put[1]); } }
    function drawProbe(ctx, view) { const p = hover || pinned; if (!p) return; const x = view.X(p.x), y = view.Z(p.z), r = p.r * view.k; ctx.lineWidth = 4; ctx.strokeStyle = css.halo; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = css.text; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }

    let map = null, lit = -1; paintRamp();
    const radius = () => clamp(Math.round(24 / map.view.k / 8) * 8, 8, 64);
    map = RES.basemap(stage, { height: 'auto', dim: css.light ? .42 : .5, layers: [drawGround, drawHeat, drawMarks, drawProbe, drawNames],
      onHover: (x, z, px, py) => { if (x === null) { hover = null; read(); map.redraw(); return; } hover = { x, z, r: radius(), px, py }; soon(); map.redraw(); },
      onTap: (x, z, px, py) => { lit = -1; pinned = { x, z, r: radius(), px, py }; hover = null; read(); map.redraw(); } });
    map.el.append(info); stage.append(legend); map.canvas.setAttribute('role', 'img');
    let ask = 0; const soon = () => { if (!ask) ask = requestAnimationFrame(() => { ask = 0; read(); }); };

    /* ---------- the legend: the same ramp, with round numbers where they really fall ---------- */
    const NICE = [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]; let scaleKey = '';
    const wide = sg => layer !== 'tiempo' && layer !== 'terreno' && sg > 12;
    function scale(max, sg) { const big = wide(sg); if (big) max *= 10000 / 256; const key = layer + picks.map(p => p.tok).join() + css.light + alone + big + max.toPrecision(2); if (key === scaleKey) return; scaleKey = key; legend.textContent = ''; const L = LAYERS.find(l => l.id === layer); legend.appendChild(h('span', 'cl-unit', big ? 'muertes en 100x100 bloques' : L.unit));
      const box = D('cl-ramp'), c = document.createElement('canvas'); c.width = 128; c.height = compare() ? picks.length : 1; const x = c.getContext('2d'), im = x.createImageData(128, c.height);
      for (let r = 0; r < c.height; r++) for (let i = 0; i < 128; i++) { const t = i / 127, q = (r * 128 + i) * 4; if (compare()) { const u = hues[r]; const st = Math.min(STEPS - 1, t * STEPS | 0), k = HUEK[st]; im.data.set([u[0] * (1 - k) + tip[0] * k, u[1] * (1 - k) + tip[1] * k, u[2] * (1 - k) + tip[2] * k, HUEA[st]], q); } else { const j = Math.round(t * 255) * 4; im.data.set(ramp.subarray(j, j + 4), q); } }
      x.putImageData(im, 0, 0); if (compare()) c.style.height = picks.length * 5 + 'px'; box.appendChild(c); const ticks = D('cl-ticks'); let last = 9; const ok = []; for (let i = NICE.length - 1; i >= 0; i--) { const t = Math.pow(NICE[i] / max, GAMMA); if (t > 1 || t < .14) continue; if (last - t < .24) continue; last = t; ok.push([t, NICE[i]]); }
      for (const [t, v] of ok) { const s = h('span', null, num(v)); s.style.left = t * 100 + '%'; ticks.appendChild(s); } box.appendChild(ticks); legend.appendChild(box); }

    /* ---------- what is under the finger ---------- */
    const inside = (s, p) => { const out = [], r2 = p.r * p.r; for (let i = 0; i < s.n; i++) if (s.to[i]) { const dx = s.x[i] - p.x, dz = s.z[i] - p.z; if (dx * dx + dz * dz <= r2) out.push(i); } return out; };
    const tally = (ids, f, w) => { const o = new Map(); for (const i of ids) { const k = f(i); if (k != null) o.set(k, (o.get(k) || 0) + w); } return [...o].sort((a, b) => b[1] - a[1]); };
    const tens = v => v < 100 ? Math.round(v) : Math.round(v / 10) * 10, some = (n, one, many) => num(n) + ' ' + (n === 1 ? one : many), mins = m => RES.span(m * 60);
    const place = p => { const s = pinned === p && lit >= 0 ? spots()[lit] : null; return s && s[2] ? esc(s[2]) + ', ' : ''; };
    const CAUSE = { mob: 'por criaturas', player: 'por jugadores', fall: 'de una caída', fire: 'por fuego', lava: 'en lava', drowning: 'en el agua', starvation: 'de hambre', other: 'por otra causa' };
    function faceRow(list, fmt, max) { const r = D('cl-people'); for (const [i, v] of list.slice(0, max)) { const s = h('span'); s.style.setProperty('--fc', RES.facVar(core.players[i].faction)); s.append(head(NAMES[i], 16), h('b', null, esc(NAMES[i])), h('i', null, fmt(v))); r.appendChild(s); } if (list.length > max) r.appendChild(h('span', 'more', 'y ' + (list.length - max) + ' más')); return r; }
    function read() { const p = hover || pinned; if (!p) { info.hidden = true; return; } const now = SRC[layer], ids = now ? inside(now, p) : [], live = inside(SRC.tiempo, p), gone = inside(SRC.muertes, p); info.textContent = '';
      const few2 = map.view.w < 560 ? 2 : 3, where = place(p) + 'a ' + p.r + ' bloques de ' + Math.round(p.x) + ', ' + Math.round(p.z), few = map.view.w < 560 ? 3 : 5; let big = '', extra = '';
      if (layer === 'tiempo') { const t = tally(ids, i => now.who[i], 2); if (!t.length) big = 'Nadie'; else { big = mins(ids.length * 2); }
        info.append(h('strong', null, big), h('p', null, where)); if (t.length) info.appendChild(faceRow(t, mins, few)); if (gone.length) extra = 'Aquí ' + (gone.length === 1 ? 'murió 1' : 'murieron ' + gone.length) + (picks.length ? '' : ' en total'); }
      else if (layer === 'terreno') { let v = 0; for (const i of ids) v += now.w[i]; const t = tally(live, i => SRC.tiempo.who[i], 2); info.append(h('strong', null, v ? some(tens(v), 'bloque', 'bloques') : 'Intacto'), h('p', null, (v ? 'Rotos o puestos. ' : '') + where[0].toUpperCase() + where.slice(1))); if (t.length) { info.appendChild(h('p', 'cl-by', 'Quién pasó tiempo ahí')); info.appendChild(faceRow(t, mins, few)); } }
      else { const t = tally(ids, i => now.who[i], 1), kills = layer === 'duelos'; info.append(h('strong', null, ids.length ? some(ids.length, 'muerte', 'muertes') : 'Ninguna'), h('p', null, where));
        if (t.length) { if (kills) info.appendChild(h('p', 'cl-by', 'Quién mató')); info.appendChild(faceRow(t, String, kills ? few2 : few)); } if (kills) { const v = tally(ids, i => ID[now.rows[i].d.victim], 1); if (v.length) { info.appendChild(h('p', 'cl-by', 'A quién')); info.appendChild(faceRow(v, String, few2)); } } else if (ids.length) extra = tally(ids, i => now.rows[i].d.cause, 1).slice(0, 3).map(([c, n]) => n + ' ' + CAUSE[c]).join(', '); }
      if (extra) info.appendChild(h('p', 'cl-extra', extra)); info.hidden = false;
      const v = aim && p === pinned ? aim : { x: map.view.X(p.x), y: map.view.Z(p.z) }, slim = map.view.w < 560; info.classList.toggle('is-low', slim && v.y < map.view.h * .5); info.classList.toggle('is-right', !slim && v.x < 300 && v.y < 300); }
    /* flies there leaving room for the panel: on a phone it sits over the top third of the map */
    let aim = null; function goTo(x, z, across) { const w = map.view.w, H = map.view.h, slim = w < 560, k = Math.min(w, H) / across, dy = slim ? H * .24 : 0; aim = { x: w / 2, y: H / 2 + dy }; read(); map.fly(x, z - dy / k, across); setTimeout(() => { aim = null; }, 1000); }

    /* ---------- the half hours ---------- */
    const time = D('cl-time'), th = D('cl-time-h'), what = h('span', 'cl-what'), play = B('btn sm cl-play'); th.append(what, play); const strip = D('cl-strip'), cols = D('cl-cols'), win = D('cl-win'); strip.append(cols, win); const nights = D('cl-nights'); time.append(th, strip, nights); el.appendChild(time);
    const bars = [], nb = [], G = 'M8 5v14l11-7z', P = 'M7 5h4v14H7zM13 5h4v14h-4z';
    NIGHT.forEach((N, n) => { const c = D('cl-night'); c.style.flexGrow = N.n; for (let i = 0; i < N.n; i++) { const b = D('cl-col', '<i></i><i></i>'); bars.push(b); c.appendChild(b); } cols.appendChild(c); const b = B('cl-nb', '<b>Noche ' + (n + 1) + '</b><span>' + (n < 2 ? '7:00pm a 3:00am' : '<i>7:00pm </i>a 10:31pm') + '</span>'); b.style.flexGrow = N.n; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { stop(); if (from === N.at && to === N.at + N.n - 1) { from = 0; to = SLOTS - 1; } else { from = N.at; to = N.at + N.n - 1; } changed(); }); nb.push(b); nights.appendChild(b); });
    const top = h('span', 'cl-top'); cols.appendChild(top);
    const endT = s => s === SLOTS - 1 ? core.cut : slotT(s) + 1800, spanText = () => { if (whole()) return 'las tres noches'; const a = nightOf(from), b = nightOf(to); if (a === b) return 'noche ' + (a + 1) + (from === NIGHT[a].at && to === NIGHT[a].at + NIGHT[a].n - 1 ? '' : ', ' + RES.clock(slotT(from)) + ' a ' + RES.clock(endT(to))); return 'noche ' + (a + 1) + ' desde las ' + RES.clock(slotT(from)) + ', hasta la noche ' + (b + 1) + ' a las ' + RES.clock(endT(to)); };
    const grips = ['from', 'to'].map(k => { const g = B('cl-grip is-' + k); g.setAttribute('role', 'slider'); g.setAttribute('aria-label', k === 'from' ? 'Desde' : 'Hasta'); g.setAttribute('aria-valuemin', 0); g.setAttribute('aria-valuemax', SLOTS - 1); g.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 4, PageDown: -4, Home: -99, End: 99 }[e.key]; if (!d) return; e.preventDefault(); stop(); if (k === 'from') from = clamp(from + d, 0, to); else to = clamp(to + d, from, SLOTS - 1); changed(); }); win.appendChild(g); return g; });
    let boxes = null; const measure = () => { const r = strip.getBoundingClientRect(); boxes = bars.map(b => { const q = b.getBoundingClientRect(); return [q.left - r.left, q.right - r.left]; }); };
    const slotAt = px => { let best = 0, d = 1e9; boxes.forEach(([a, b], i) => { const q = px < a ? a - px : px > b ? px - b : 0; if (q < d) { d = q; best = i; } }); return best; };
    let grab = null; strip.addEventListener('pointerdown', e => { if (e.button) return; stop(); measure(); const px = e.clientX - strip.getBoundingClientRect().left, s = slotAt(px), a = boxes[from][0], b = boxes[to][1], near = e.pointerType === 'touch' ? 18 : 9; const grip = !whole() || px < a + near || px > b - near;
      const how = grip && Math.abs(px - a) < near && Math.abs(px - a) <= Math.abs(px - b) ? 'from' : grip && Math.abs(px - b) < near ? 'to' : !whole() && px > a && px < b ? 'move' : 'new'; grab = { how, s, from, to, x: px, moved: false }; strip.setPointerCapture(e.pointerId); });
    strip.addEventListener('pointermove', e => { if (!grab) return; const px = e.clientX - strip.getBoundingClientRect().left, s = slotAt(px); if (!grab.moved && Math.abs(px - grab.x) < 4) return; grab.moved = true; moving = true; const g = grab; let a = from, b = to;
      if (g.how === 'from') a = Math.min(s, to); else if (g.how === 'to') b = Math.max(s, from); else if (g.how === 'move') { const d = clamp(s - g.s, -g.from, SLOTS - 1 - g.to); a = g.from + d; b = g.to + d; } else { a = Math.min(s, g.s); b = Math.max(s, g.s); } if (a !== from || b !== to) { from = a; to = b; changed(); } });
    const drop = e => { if (!grab) return; const g = grab; grab = null; moving = false; if (e.type === 'pointerup' && !g.moved) { if (from === g.s && to === g.s) { from = 0; to = SLOTS - 1; } else from = to = g.s; } changed(); }; strip.addEventListener('pointerup', drop); strip.addEventListener('pointercancel', drop);
    new ResizeObserver(() => { measure(); wind(); }).observe(strip);
    function wind() { if (!boxes || !boxes[0]) return; const a = boxes[from][0], b = boxes[to][1]; win.style.left = a - 1 + 'px'; win.style.width = b - a + 2 + 'px'; win.classList.toggle('is-all', whole()); grips[0].setAttribute('aria-valuenow', from); grips[1].setAttribute('aria-valuenow', to); grips[0].setAttribute('aria-valuetext', 'noche ' + (nightOf(from) + 1) + ', ' + RES.clock(slotT(from))); grips[1].setAttribute('aria-valuetext', 'noche ' + (nightOf(to) + 1) + ', ' + RES.clock(endT(to))); }
    /* bars: everybody, and over it the ones chosen */
    function barsNow() { if (layer === 'terreno') return; const s = SRC[layer], all = new Float32Array(SLOTS), some = new Float32Array(SLOTS), per = layer === 'tiempo' ? 1 / 15 : 1; for (let i = 0; i < s.n; i++) { all[s.slot[i]] += per; if (!picks.length || pickOf(s.who[i]) !== NONE) some[s.slot[i]] += per; } for (let i = 0; i < SLOTS; i++) { all[i] = Math.round(all[i]); some[i] = Math.round(some[i]); } const max = Math.max(...all, 1), hi = all.indexOf(Math.max(...all)); cols.style.setProperty('--seg', cols.clientHeight / max + 'px'); cols.classList.toggle('is-fine', cols.clientHeight / max < 3);
      bars.forEach((b, i) => { b.firstChild.style.transform = 'scaleY(' + all[i] / max + ')'; b.lastChild.style.transform = 'scaleY(' + some[i] / max + ')'; b.classList.toggle('on', i >= from && i <= to); });
      if (boxes && boxes[hi]) { top.textContent = Math.round(max); top.style.left = (boxes[hi][0] + boxes[hi][1]) / 2 + 'px'; } }

    /* ---------- a window of two hours walking through the season ---------- */
    let timer = 0; const seenNow = { v: false }; const icon = d => '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
    const playing = on => { play.innerHTML = icon(on ? P : G) + (on ? 'Parar' : 'Pasar las horas'); play.setAttribute('aria-pressed', 'false'); }; playing(false);
    function stop() { if (timer) { clearInterval(timer); timer = 0; playing(false); } }
    play.addEventListener('click', () => { if (timer) { stop(); return; } if (whole() || to - from > 7) { from = 0; to = 3; } else if (to >= SLOTS - 1) { to = to - from; from = 0; } changed(); playing(true); timer = setInterval(() => { if (!seenNow.v) return; if (to >= SLOTS - 1) { stop(); return; } from++; to++; changed(); }, still() ? 1400 : 620); });
    RES.visible(stage, v => { seenNow.v = v; });

    /* ---------- the list ---------- */
    const left = D('cl-left'), right = D('cl-right'), solo = D('cl-solo'), says = D('cl-says'); right.append(solo, says); el.append(left, right);
    const lh = h('h3'), lp = h('p', 'muted cl-note'), list = h('ol', 'cl-list'); left.append(lh, lp, list);
    const spots = () => SPOTS[layer] || [], all = { tiempo: 'Los sitios más calientes', muertes: 'Donde más se murió', duelos: 'Donde más se mataron', terreno: 'Donde más cambió el terreno' };
    const near = (q, sp) => { const o = []; for (let i = 0; i < q.n; i++) { const dx = q.x[i] - sp[0], dz = q.z[i] - sp[1]; if (dx * dx + dz * dz <= SPOT_R * SPOT_R) o.push(i); } return o; };
    const rank = id => { const v = s => near(SRC[id], s).reduce((a, i) => a + SRC[id].w[i], 0); SPOTS[id] = SPOTS[id].map(s => [v(s), s]).sort((a, b) => b[0] - a[0]).map(q => q[1]); }; ['tiempo', 'muertes', 'duelos'].forEach(rank);
    function listNow() { lh.textContent = all[layer]; lp.textContent = (layer === 'terreno' ? 'Bloques rotos o puestos, redondeados' : 'En las tres noches y entre todos') + ', a ' + SPOT_R + ' bloques a la redonda. Toca uno para ir.'; list.textContent = ''; const s = SRC[layer], T = SRC.tiempo, M = SRC.muertes;
      spots().forEach((sp, k) => { const ids = near(s, sp); let v = 0; for (const i of ids) v += s.w[i]; const people = tally(layer === 'terreno' ? near(T, sp) : ids, i => (layer === 'terreno' ? T : s).who[i], 1), d = near(M, sp).length; const li = h('li'), b = B('cl-spot'); b.append(h('span', 'n', String(k + 1)));
        const t = D('t', '<b>' + (sp[2] ? esc(sp[2]) : sp[0] + ', ' + sp[1]) + '</b>'), small = D('s'); people.slice(0, 5).forEach(([i]) => small.appendChild(head(NAMES[i], 16))); small.appendChild(h('span', null, layer === 'tiempo' ? (d ? some(d, 'muerte', 'muertes') : 'nadie murió') : layer === 'muertes' ? tally(ids, i => s.rows[i].d.cause, 1).slice(0, 1).map(([c, n]) => n + ' ' + CAUSE[c]).join('') : layer === 'duelos' ? people[0] ? esc(NAMES[people[0][0]]) + ' mató ' + people[0][1] : '' : some(people.length, 'persona', 'personas') + ' por ahí')); t.appendChild(small);
        b.append(t, h('span', 'v', layer === 'tiempo' ? mins(v) : num(layer === 'terreno' ? tens(v) : v))); b.addEventListener('click', () => { goSpot(k); }); b.addEventListener('mouseenter', () => { lit = k; map.redraw(); }); b.addEventListener('mouseleave', () => { if (!(pinned && pinned.k === k)) lit = pinned && pinned.k != null ? pinned.k : -1; map.redraw(); }); li.appendChild(b); list.appendChild(li); }); }
    function toMap() { const r = map.el.getBoundingClientRect(), bh = (document.querySelector('.bar') || { offsetHeight: 60 }).offsetHeight; if (r.top < bh || r.top > innerHeight * .45) scrollTo({ top: scrollY + r.top - bh - 12, behavior: still() ? 'auto' : 'smooth' }); }
    function goSpot(k) { stop(); const s = spots()[k]; if (picks.length || !whole()) { picks = []; alone = -1; from = 0; to = SLOTS - 1; changed(); } lit = k; hover = null; pinned = { x: s[0], z: s[1], r: SPOT_R, k }; goTo(s[0], s[1], map.view.w < 560 ? 260 : 230); toMap(); }

    /* ---------- changes ---------- */
    function toggle(p) { stop(); const i = picks.findIndex(q => q.name === p.name && !!q.fac === !!p.fac); if (i >= 0) picks.splice(i, 1); else { if (picks.length >= MAXPICK) { full.hidden = false; clearTimeout(full.t); full.t = setTimeout(() => { full.hidden = true; }, 2600); return; } picks.push(p); } alone = -1; changed(); }
    const full = h('p', 'cl-full', 'Hasta cuatro a la vez. Quita uno primero.'); full.hidden = true; full.setAttribute('role', 'status'); el.insertBefore(full, sum);
    function apply() { for (const id of ['tiempo', 'muertes', 'duelos']) { const s = SRC[id]; for (let i = 0; i < s.n; i++) { const c = picks.length ? pickOf(s.who[i]) : NONE, on = (picks.length ? c !== NONE : true) && s.slot[i] >= from && s.slot[i] <= to ? 1 : 0; if (c !== NONE || !picks.length) s.c[i] = c; else if (picks.length > 1) s.c[i] = NONE; if (s.to[i] !== on) { s.to[i] = on; if (id === layer) s.moving = true; else s.on[i] = on; } } } version++; }
    function changed() { paintHues(); apply(); const s = SRC[layer]; const ground = layer === 'terreno';
      if (compare()) picks.forEach((p, i) => { let any = 0; for (let j = 0; j < s.n; j++) if (s.to[j] && s.c[j] === i) any++; if (!any) { p.top = null; return; } const keep = s.on; s.on = s.to; p.top = densest(s, i, 26); s.on = keep; });
      faces.forEach((b, i) => { const on = picks.some(p => p.who === i), by = picks.some(p => p.fac && p.ids.includes(i)); b.setAttribute('aria-pressed', on); b.classList.toggle('is-in', by); }); tags.forEach(([n, t]) => t.setAttribute('aria-pressed', picks.some(p => p.fac === n))); who.classList.toggle('has', picks.length > 0 && !ground); who.classList.toggle('is-off', ground); time.classList.toggle('is-off', ground); kinds.hidden = !ground;
      chips.textContent = ''; const amount = f => { if (!s) return ''; let n = 0; for (let i = 0; i < s.n; i++) if (s.to[i] && (f == null || s.c[i] === f)) n += s.w[i]; return layer === 'tiempo' ? (n ? mins(n) : 'nada') : layer === 'duelos' && f != null ? 'mató ' + some(n, 'vez', 'veces') : ground ? land && num(land.total_broken) + ' bloques rotos y ' + num(land.total_placed) + ' puestos' : n ? some(n, 'muerte', 'muertes') : 'ninguna muerte'; };
      if (ground) chips.appendChild(h('p', 'cl-line', '<b>' + amount(null) + '</b> en tres noches. Se sabe dónde, no quién.'));
      else if (!picks.length) chips.appendChild(h('p', 'cl-line', '<b>' + amount(null) + '</b> ' + (layer === 'tiempo' ? 'entre todos' : layer === 'duelos' ? 'a manos de otro jugador' : 'en total') + ', ' + spanText()));
      else { picks.forEach((p, i) => { const c = D('cl-chip'), b = B('cl-chip-b'); c.style.setProperty('--hc', 'rgb(' + hues[i].map(Math.round) + ')'); c.style.setProperty('--fc', RES.facVar(p.f)); if (!p.fac) b.appendChild(head(p.name, 20)); b.append(h('b', p.fac ? 'mc' : null, esc(p.name)), h('span', null, amount(i))); if (picks.length > 1) { c.classList.add('has-hue'); b.setAttribute('aria-pressed', alone === i); b.setAttribute('aria-label', 'Ver solo a ' + p.name); c.classList.toggle('is-dim', alone >= 0 && alone !== i); b.addEventListener('click', () => { alone = alone === i ? -1 : i; changed(); map.redraw(); }); } else b.disabled = true;
          const x = B('cl-x', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>'); x.setAttribute('aria-label', 'Quitar a ' + p.name); x.addEventListener('click', () => toggle(p)); c.append(b, x); chips.appendChild(c); }); }
      what.textContent = LAYERS.find(l => l.id === layer).strip + (picks.length && !whole() ? '. ' + spanText()[0].toUpperCase() + spanText().slice(1) : '');
      clear.hidden = ground || (whole() && !picks.length); nb.forEach((b, n) => b.setAttribute('aria-pressed', from === NIGHT[n].at && to === NIGHT[n].at + NIGHT[n].n - 1)); barsNow(); wind(); if (pinned || hover) read();
      map.canvas.setAttribute('aria-label', 'Mapa de calor. ' + chips.textContent); map.redraw(); }
    function setLayer(id) { if (id === (next || layer) || !SRC[id]) return; stop(); LAYERS.forEach(l => l.b.setAttribute('aria-pressed', l.id === id)); if (still()) { layer = id; swapped(); map.redraw(); return; } next = id; veilTo = 0; if (!seenNow.v) { veil = 0; } map.redraw(); }
    function swapped() { const s = SRC[layer]; if (s && layer !== 'terreno') { s.on.set(s.to); s.moving = false; } alone = -1; lit = -1; if (pinned && pinned.k != null) pinned = null; listNow(); changed(); read(); }

    /* ---------- findings ---------- */
    const byT = new Map(); live.forEach((r, i) => { let a = byT.get(r.t); if (!a) byT.set(r.t, a = []); a.push(r); });
    const near32 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 <= 1024, tot = new Uint16Array(NAMES.length), tog = new Uint16Array(NAMES.length), deep = new Uint16Array(NAMES.length), pair = new Map();
    for (const [t, a] of byT) for (const p of a) { tot[p.who]++; if (p.y < 50) deep[p.who]++; const c = a.filter(q => q !== p && near32(p, q)); if (c.length) tog[p.who]++; for (const q of c) if (p.who < q.who) { const k = p.who * 32 + q.who; pair.set(k, (pair.get(k) || 0) + 1); } }
    const pct = i => tog[i] / tot[i], crowdN = NAMES.map((_, i) => i).filter(i => tot[i] >= 30).sort((a, b) => pct(a) - pct(b));
    const fh = h('h3', null, '¿Solos o juntos?'), fp = h('p', 'muted cl-note', 'Cuánto de su tiempo pasó cada uno a menos de 32 bloques de otra persona, amiga o no. Solo cuentan los que jugaron una hora o más.'), swarm = D('cl-swarm'), axis = D('cl-axis', '<span>siempre solo</span><span>siempre acompañado</span>'), say = h('p', 'cl-say'); say.setAttribute('role', 'status'); solo.append(fh, fp, swarm, axis, say);
    const tell = i => { say.innerHTML = RES.whoHTML(NAMES[i]) + ': ' + mins(tot[i] * 2) + ' en el servidor, ' + (tog[i] ? mins(tog[i] * 2) : 'ni un minuto') + ' cerca de alguien (' + Math.round(pct(i) * 100) + ' %).'; buttons.forEach(([j, b]) => b.classList.toggle('on', j === i)); };
    const buttons = crowdN.map(i => { const b = B('cl-dot'); b.appendChild(head(NAMES[i], 24)); b.setAttribute('aria-label', NAMES[i] + ', ' + Math.round(pct(i) * 100) + ' % con alguien'); b.addEventListener('click', () => tell(i)); b.addEventListener('mouseenter', () => tell(i)); b.addEventListener('focus', () => tell(i)); swarm.appendChild(b); return [i, b]; });
    function layout() { const w = swarm.clientWidth - 28; if (w < 40) return; const rows = []; let hi = 0; for (const [i, b] of buttons) { const x = pct(i) * w + 14; let r = 0; while ((rows[r] || []).some(q => Math.abs(q - x) < 28)) r++; (rows[r] = rows[r] || []).push(x); hi = Math.max(hi, r); b.style.left = x + 'px'; b.style.bottom = 6 + r * 29 + 'px'; } swarm.style.height = (hi + 1) * 29 + 14 + 'px'; }
    new ResizeObserver(layout).observe(swarm); layout(); tell(crowdN[0]);
    const facts = h('ul', 'cl-facts'); says.appendChild(facts);
    const fact = (html, label, go) => { const li = h('li'), p = h('p', null, html); li.appendChild(p); if (label) { const b = B('btn sm', label); b.addEventListener('click', go); li.appendChild(b); } facts.appendChild(li); };
    const [pk, pv] = [...pair].sort((a, b) => b[1] - a[1])[0], A = Math.floor(pk / 32), Z = pk % 32, one = i => ({ who: i, name: NAMES[i], ids: [i], f: core.players[i].faction }), W = i => RES.whoHTML(NAMES[i]);
    fact('Los más pegados: ' + W(A) + ' y ' + W(Z) + ', ' + mins(pv * 2) + ' a menos de 32 bloques uno del otro.', 'Compararlos', () => { stop(); setLayer('tiempo'); picks = [one(A), one(Z)]; alone = -1; from = 0; to = SLOTS - 1; pinned = null; lit = -1; changed(); read(); map.fit(-850, -850, 850, 850); toMap(); });
    { const T0 = 12674, base = SPOTS.tiempo.find(s => s[2] === R67), ids = (byT.get(T0) || []).filter(r => (r.x - base[0]) ** 2 + (r.z - base[1]) ** 2 <= 1600).map(r => r.who), mine = ids.filter(i => core.players[i].faction === 'R67'), rest = ids.filter(i => !mine.includes(i)), and = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '';
      if (rest.length) fact('Visita a R67: ' + RES.when(T0) + ', ' + ids.length + ' personas en su base. ' + (mine.length ? 'De la casa eran ' + and(mine.map(W)) + '. ' : '') + 'Los otros ' + rest.length + ': ' + and(rest.map(W)) + '.', 'Ir a ver', () => { stop(); setLayer('tiempo'); picks = []; alone = -1; lit = -1; from = to = slotOf(T0); changed(); pinned = { x: base[0], z: base[1], r: 40 }; goTo(base[0], base[1], 260); toMap(); }); }
    { const S = 8, who = ID.SrGuasacaca, sp = SPOTS.muertes[0], m = SRC.muertes; let n = 0, c = 0; for (let i = 0; i < m.n; i++) if (m.who[i] === who && m.slot[i] === S && (m.x[i] - sp[0]) ** 2 + (m.z[i] - sp[1]) ** 2 <= 2500) { n++; if (m.rows[i].d.cause === 'mob') c++; }
      if (n > 3) fact(W(who) + ' murió ' + n + ' veces en media hora, ' + (n === c ? 'todas' : c) + ' por criaturas y sin salir de los mismos 50 bloques: noche 1, de ' + RES.clock(slotT(S)) + ' a ' + RES.clock(endT(S)) + '.', 'Ir a ver', () => { stop(); setLayer('muertes'); picks = [one(who)]; alone = -1; lit = -1; from = to = S; changed(); pinned = { x: sp[0], z: sp[1], r: 48 }; goTo(sp[0], sp[1], 190); toMap(); }); }
    { const total = tot.reduce((a, b) => a + b), under = deep.reduce((a, b) => a + b), mole = crowdN.slice().sort((a, b) => deep[b] / tot[b] - deep[a] / tot[a])[0]; fact('El ' + Math.round(under / total * 100) + ' % del tiempo se jugó por debajo de la capa 50. ' + W(mole) + ' pasó ahí ' + mins(deep[mole] * 2) + ' de sus ' + mins(tot[mole] * 2) + '.'); }
    const ghosts = dead.filter(r => r.d.shadow).length;
    el.appendChild(h('p', 'cl-foot', 'El servidor anotó dónde estaba cada quien cada 2 minutos: ' + num(live.length) + ' anotaciones, y cada una cuenta aquí como 2 minutos. ' + (nether ? num(nether) + ' son del Nether y no están en el mapa.' : 'Ninguna es del Nether, que abría la noche 6.') + ' Un chunk son 16x16 bloques. En las muertes van también ' + ghosts + ' sombras: gente desconectada a la que mataron igual.'));

    /* ---------- what was broken and placed, by kind ---------- */
    const kinds = D('cl-kinds'); kinds.hidden = true; el.appendChild(kinds);
    const KIND = { stone: 'piedra', dirt: 'tierra', coal_ore: 'carbón', oak_log: 'troncos de roble', iron_ore: 'hierro', diamond_ore: 'diamante', gold_ore: 'oro', cobblestone: 'roca', torch: 'antorchas', oak_planks: 'tablas de roble', chest: 'cofres', white_bed: 'camas blancas', crafting_table: 'mesas de trabajo', ladder: 'escaleras de mano' };
    function kindsNow() { kinds.textContent = ''; if (!land) return; for (const [t, o, ids] of [['Roto', land.broken, ['stone', 'dirt', 'coal_ore', 'iron_ore', 'gold_ore', 'diamond_ore']], ['Puesto', land.placed, ['cobblestone', 'dirt', 'torch', 'oak_planks', 'crafting_table', 'chest']]]) { const r = D('cl-kind'); r.appendChild(h('span', 'cl-kind-t', t)); for (const id of ids) if (o[id]) { const k = h('span', 'k'), q = h('span', 'cl-slot'); q.appendChild(ITEMS.icon('minecraft:' + id, { fill: .72 })); k.append(q, h('b', null, num(o[id])), h('i', null, KIND[id])); r.appendChild(k); } kinds.appendChild(r); } kinds.appendChild(h('p', 'cl-foot', 'Sale de comparar el mapa de antes de la noche 1 con el del final: lo que alguien puso y otro quitó no cuenta. Tampoco los cráteres de los airdrops.')); }

    /* ---------- the ground, once its file exists ---------- */
    let land = null;
    async function ground(again) { try { const [r, meta] = await Promise.all([fetch('data/season3/map/cambios.bin'), fetch('data/season3/map/cambios.json').then(q => q.json())]); if (!r.ok) throw 0; const a = new Uint8Array(await r.arrayBuffer()), N = 425; if (a.length !== N * N) throw 0; const rows = []; for (let i = 0; i < a.length; i++) if (a[i]) rows.push(i); const n = rows.length, s = { n, x: new Float32Array(n), z: new Float32Array(n), w: new Float32Array(n), on: new Float32Array(n).fill(1), to: new Float32Array(n).fill(1), c: new Uint8Array(n).fill(NONE), who: new Uint8Array(n), rows: [] }; rows.forEach((q, i) => { s.x[i] = -850 + (q % N) * 4 + 2; s.z[i] = -850 + Math.floor(q / N) * 4 + 2; s.w[i] = Math.exp(a[q] / 255 * Math.log(1 + meta.max)) - 1; }); SRC.terreno = s; land = meta; rank('terreno'); kindsNow(); LAYERS[3].b.hidden = false; } catch (e) { if (again) setTimeout(() => ground(false), 60000); } }

    document.addEventListener('auy:theme', () => { paintRamp(); map.dim(css.light ? .42 : .5); scaleKey = ''; changed(); });
    if (document.fonts) document.fonts.load('16px MC').then(() => map.redraw()).catch(() => {});
    swapped(); ground(true); el.calor = { map, state: () => ({ layer, from, to, picks: picks.map(p => p.name) }), setLayer };
  } });
})();
