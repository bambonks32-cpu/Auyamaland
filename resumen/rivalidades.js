/* Quién mató a quién: every death by another player's hand (deaths.json), as a net of heads and pixel arrows (one pixel of width a
   kill, killer -> killed), the same data as a table, and the pairs worth a face-off. data/season3/rivalidades.json has each one's
   faction over time (a kill counts as "inside the faction" by what both were at that moment) and a resting place for each head. */
RES.part('rivalidades', { async mount(el, RES) {
  'use strict';
  const { h, esc } = RES;
  const [all, X, skinInfo] = await Promise.all([RES.data('deaths'), RES.data('rivalidades'), RES.data('skins/skins'), UI.langReady]);

  /* ---------- the kills ---------- */
  const facAt = (n, t) => { for (const [f, a, b] of X.fac[n] || []) if (t >= a && (b == null || t < b)) return f; return null; };
  const K = all.filter(d => d.cause === 'player' && d.killer).map(d => { const f = facAt(d.killer, d.t);
    return { t: d.t, a: d.killer, b: d.victim, w: d.weapon || 'air', s: !!d.shadow, own: !!f && f === facAt(d.victim, d.t), fac: f, x: d.x, y: d.y, z: d.z, n: RES.night(d.t) }; }).sort((p, q) => p.t - q.t);
  const S = { night: 0, rel: 'todas', shadows: true, view: 'red', sel: null };
  const pass = (k, o) => { o = o || S; return (!o.night || k.n === o.night) && (o.rel === 'todas' || (o.rel === 'dentro') === k.own) && (o.shadows || !k.s); };
  let F = K.filter(k => pass(k));
  const between = (a, b, L) => (L || K).filter(k => (k.a === a && k.b === b) || (k.a === b && k.b === a));
  const sum = {}; for (const k of K) { (sum[k.a] = sum[k.a] || [0, 0])[0]++; (sum[k.b] = sum[k.b] || [0, 0])[1]++; }
  const FO = ['R67', 'ELB52', 'ELPEPE', 'NIGARE', 'B02', null];
  const names = Object.keys(sum).sort((p, q) => FO.indexOf(RES.faction(p)) - FO.indexOf(RES.faction(q)) || sum[q][0] + sum[q][1] - sum[p][0] - sum[p][1]);
  const out = RES.core.players.map(p => p.name).filter(n => !sum[n]);

  /* ---------- words ---------- */
  const word = n => ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][n] || '' + n, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const times = n => n === 1 ? 'una vez' : word(n) + ' veces';
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  const secs = s => s < 120 ? s + ' segundos' : Math.round(s / 60) + ' minutos';
  const wid = w => w.includes(':') ? w : 'minecraft:' + w;
  const wname = w => w === 'air' ? 'Manos vacías' : UI.itemName({ id: wid(w) });
  const num = n => n === 1 ? 'un' : word(n);
  const low = s => s.charAt(0).toLowerCase() + s.slice(1);
  function place(k) { let best = null; for (const p of RES.core.places) { if (p.t && (k.t < p.t - 1800 || k.t > p.t + 5400)) continue; const d = Math.hypot(k.x - p.x, k.z - p.z); if (d < 90 && (!best || d < best[0])) best = [d, p]; }
    const at = [k.x, k.y, k.z].join('\u00a0'); return best ? ((best[0] < 30 ? 'En ' : 'Cerca de ') + ({ spawn: 'el spawn', island: 'la mesa de la isla', beacon: 'la mesa del Beacon' }[best[1].id] || 'el airdrop')).replace(/de el /, 'del ') + ', ' + at : at; }
  const nm = n => RES.whoHTML(n);

  /* ---------- what they held: the item, or the fist of the killer's own skin ---------- */
  function arm(name) { const c = document.createElement('canvas'); c.width = c.height = 16; c.className = 'px'; c.setAttribute('aria-hidden', 'true');
    RES.skin(name).then(i => { const x = c.getContext('2d'), w = (skinInfo[name] || {}).slim ? 3 : 4; x.imageSmoothingEnabled = false; x.setTransform(0, 2, -2, 0, 15, 4); x.drawImage(i, 44, 25, w, 7, 0, 0, w, 7); x.drawImage(i, 44, 41, w, 7, 0, 0, w, 7); }); return c; }
  function weapon(w, name) { const s = h('span', 'riv-w'), box = h('span', 'riv-wi'); box.append(w === 'air' ? arm(name) : ITEMS.icon(wid(w), { fill: 1 })); s.append(box); return s; }
  function tally(L) { const m = new Map(); for (const k of L) m.set(k.w, (m.get(k.w) || 0) + 1); return [...m].sort((p, q) => q[1] - p[1]); }

  /* ---------- the frame ---------- */
  el.innerHTML = '<div class="riv"><div class="riv-strip" role="group" aria-label="Filtrar por noche"></div><div class="riv-ctl"></div>' +
    '<div class="riv-main"><div class="riv-left"><div class="riv-line"><p class="riv-msg" role="status"></p><button type="button" class="btn sm riv-more" hidden>Detalle</button><button type="button" class="btn sm riv-play"></button></div>' +
    '<div class="riv-stage"><canvas class="riv-cv" aria-hidden="true"></canvas><div class="riv-labs" aria-hidden="true"></div><div class="riv-heads"></div>' +
    '<button type="button" class="btn sm icon riv-back" aria-label="Devolver las cabezas a su sitio" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5v5h5M4.6 10A8 8 0 1 1 4 13"/></svg></button></div>' +
    '<div class="riv-tab" hidden></div><div class="riv-key"></div></div><aside class="riv-panel" aria-label="Detalle" tabindex="-1"></aside></div><div class="riv-duels"></div></div>';
  const $ = s => el.querySelector(s), stage = $('.riv-stage'), cv = $('.riv-cv'), panel = $('.riv-panel'), msg = $('.riv-msg'), playB = $('.riv-play'), backB = $('.riv-back'), moreB = $('.riv-more');

  /* ---------- filters: the nights are also a chart, a brick a kill, a column each quarter of an hour ---------- */
  const strip = $('.riv-strip'), nights = RES.core.nights.map(n => { const b = h('button', 'riv-night'); b.type = 'button'; const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
    const l = h('span', 'riv-nl'), cnt = h('b'); l.append(document.createTextNode('Noche ' + n.day), cnt); b.append(c, l); strip.appendChild(b);
    b.addEventListener('click', () => { stop(); S.night = S.night === n.day ? 0 : n.day; refresh(); }); return { day: n.day, from: n.from, b, c, cnt }; });
  const ctl = $('.riv-ctl');
  function group(label, opts, key) { const g = h('div', 'riv-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); g.btns = opts.map(([v, t]) => { const b = h('button', 'btn sm'); b.type = 'button'; const n = h('span', 'n'); b.append(document.createTextNode(t)); if (key === 'rel') b.append(n); b._v = v; b._n = n;
      b.addEventListener('click', () => { stop(); S[key] = v; refresh(); }); g.appendChild(b); return b; }); ctl.appendChild(g); return g; }
  const relG = group('Quiénes', [['todas', 'Todas'], ['dentro', 'En su facción'], ['fuera', 'Contra otros']], 'rel');
  const sw = h('label', 'switch riv-sw', '<input type="checkbox" role="switch" checked><span>Sombras</span>'); ctl.appendChild(sw);
  sw.firstChild.addEventListener('change', e => { stop(); S.shadows = e.target.checked; refresh(); });
  const viewG = group('Forma de verlo', [['red', 'Red'], ['tabla', 'Tabla']], 'view'); viewG.classList.add('riv-view');

  function drawStrip(upto) { for (const n of nights) { const c = n.c, w = c.clientWidth, H = c.clientHeight; if (!w) continue; const d = Math.min(3, devicePixelRatio || 1); c.width = Math.round(w * d); c.height = Math.round(H * d); const x = c.getContext('2d'); x.scale(d, d);
      const u = w / 32, bin = {}; x.fillStyle = UI.cssv('--edge-soft'); x.fillRect(0, H - 1, u * Math.ceil(((n.day === 3 ? RES.core.cut : n.from + 28800) - n.from) / 900), 1);
      for (const k of K) { if (k.n !== n.day || !pass(k, { night: 0, rel: S.rel, shadows: S.shadows })) continue; const i = Math.floor((k.t - n.from) / 900), j = bin[i] = (bin[i] || 0) + 1; if (upto != null && k.t > upto) continue;
        const col = RES.facRgb(RES.faction(k.a)); x.globalAlpha = k.s ? .45 : 1; x.fillStyle = 'rgb(' + col + ')'; const x0 = Math.round(i * u * d) / d, x1 = Math.round((i + 1) * u * d) / d; x.fillRect(x0, H - 1 - j * 4, x1 - x0 - 1, 3); } } }

  /* ---------- the net: heads ---------- */
  const heads = $('.riv-heads'), labs = $('.riv-labs'); let W = 0, H = 0, hs = 32, narrow = true, moved = false;
  const nodes = names.map(n => { const b = h('button', 'riv-h'); b.type = 'button'; b.style.setProperty('--fc', RES.facVar(RES.faction(n))); b.append(RES.head(n, 32), h('span', null, esc(n)));
    heads.appendChild(b); const o = { n, b, x: 0, y: 0, vx: 0, vy: 0, u: [.5, .5], on: false, lw: 40 }; b.addEventListener('click', e => { if (o.dragged) { o.dragged = false; return; } stop(); pick(S.sel && S.sel.p === n ? null : { p: n }); }); grab(o); return o; });
  const node = Object.fromEntries(nodes.map(n => [n.n, n]));
  /* one arrow per killer, killed and kind (standing in the world, or a shadow) */
  const E = [], byId = {}; for (const k of K) { const id = k.a + '>' + k.b + (k.s ? '*' : ''); if (!byId[id]) { const lab = h('span', 'riv-n'); lab.hidden = true; labs.appendChild(lab); E.push(byId[id] = { id, a: node[k.a], b: node[k.b], s: k.s, n: 0, w: 0, pts: [], lab }); } }
  for (const e of E) e.wide = e.s && !!byId[e.id.slice(0, -1)];
  const pairs = []; { const seen = {}; for (const e of E) { const k = [e.a.n, e.b.n].sort().join('>'); if (!seen[k]) { seen[k] = 1; pairs.push({ a: e.a, b: e.b, k: Math.log2(1 + between(e.a.n, e.b.n).length) }); } } }
  const edgeOf = k => byId[k.a + '>' + k.b + (k.s ? '*' : '')];

  function size() { const w = stage.clientWidth; if (!w || w === W) return; const ow = W, oh = H, was = narrow; W = w; narrow = W < 560; H = narrow ? Math.round(Math.max(480, Math.min(560, W * 1.52))) : 560; hs = narrow ? 32 : 40; stage.style.height = H + 'px'; cv.width = W; cv.height = H; img = cx.createImageData(W, H); px = new Uint32Array(img.data.buffer);
    for (const n of nodes) { const c = n.b.firstChild; c.style.width = c.style.height = hs + 'px'; }
    for (const n of nodes) n.lw = Math.max(hs, n.b.lastChild.offsetWidth);
    if (!ow || was !== narrow) { home(); for (const n of nodes) { n.x = n.u[0] * W; n.y = n.u[1] * H; } } else for (const n of nodes) { n.x *= W / ow; n.y *= H / oh; } hold(); drawStrip(); kick(); }
  function home() { const at = X.at[narrow ? 'phone' : 'wide']; for (const n of nodes) n.u = at[n.n].slice(); moved = false; backB.hidden = true; }
  function hold() { for (const n of nodes) { n.x = Math.max(n.lw / 2 + 2, Math.min(W - n.lw / 2 - 2, n.x)); n.y = Math.max(hs / 2 + 4, Math.min(H - hs / 2 - 20, n.y)); } }

  /* springs between those who killed each other, a pull to the resting place, no two heads on top of each other */
  function step() { let v = 0; const vis = nodes.filter(n => n.on);
    for (const n of vis) { n.vx += (n.u[0] * W - n.x) * .03; n.vy += (n.u[1] * H - n.y) * .03; }
    for (const p of pairs) { const { a, b } = p; if (!a.on || !b.on) continue; const L = Math.hypot((a.u[0] - b.u[0]) * W, (a.u[1] - b.u[1]) * H) || 1, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - L) * .0075 * p.k / d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; }
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = vis[i], b = vis[j], dx = b.x - a.x, dy = b.y - a.y, q = Math.hypot(dx / ((a.lw + b.lw) / 2 + 4), dy / (hs + 24)); if (q < .9) { const d = Math.hypot(dx, dy) || 1, f = (.9 - q) * 3 / d; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f; } }
    for (const n of nodes) { n.ox = n.x; n.oy = n.y; if (n.held) { n.x += (n.tx - n.x) * .5; n.y += (n.ty - n.y) * .5; n.vx = n.vy = 0; v = 1; continue; } n.vx *= .8; n.vy *= .8; n.x += n.vx; n.y += n.vy; }
    hold(); for (const n of nodes) if (n.on) v = Math.max(v, Math.abs(n.x - n.ox), Math.abs(n.y - n.oy)); return v; }

  /* ---------- the net: arrows, drawn pixel by pixel ---------- */
  const cx = cv.getContext('2d'); let img, px, pal = {}, bg = [0, 0, 0];
  function colours() { bg = UI.rgb('--bg'); pal = {}; for (const n of nodes) pal[n.n] = RES.facRgb(RES.faction(n.n)); }
  const ink = (c, a) => (255 << 24 | Math.round(bg[2] + (c[2] - bg[2]) * a) << 16 | Math.round(bg[1] + (c[1] - bg[1]) * a) << 8 | Math.round(bg[0] + (c[0] - bg[0]) * a)) >>> 0;
  const row = (x, y, w, c) => { if (y < 0 || y >= H) return; const a = Math.max(0, x), b = Math.min(W, x + w); if (b > a) px.fill(c, y * W + a, y * W + b); };
  const discs = {}; const disc = d => discs[d] || (discs[d] = Array.from({ length: d }, (_, i) => { const y = i + .5 - d / 2, w = Math.max(1, Math.round(2 * Math.sqrt(Math.max(0, d * d / 4 - y * y)))); return [Math.round((d - w) / 2), w]; }));
  function dot(x, y, d, c) { const x0 = Math.round(x - d / 2), y0 = Math.round(y - d / 2); if (d === 1) { if (x0 >= 0 && x0 < W && y0 >= 0 && y0 < H) px[y0 * W + x0] = c; return; } if (d === 2) { row(x0, y0, 2, c); row(x0, y0 + 1, 2, c); return; } const D = disc(d); for (let i = 0; i < d; i++) row(x0 + D[i][0], y0 + i, D[i][1], c); }
  function tri(tx, ty, ux, uy, L, hw, c) { const p = [[tx, ty], [tx - ux * L - uy * hw, ty - uy * L + ux * hw], [tx - ux * L + uy * hw, ty - uy * L - ux * hw]], y0 = Math.floor(Math.min(p[0][1], p[1][1], p[2][1])), y1 = Math.ceil(Math.max(p[0][1], p[1][1], p[2][1]));
    for (let y = y0; y <= y1; y++) { let a = 1e9, b = -1e9; for (let i = 0; i < 3; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % 3], yy = y + .5; if ((ay <= yy) === (by <= yy)) continue; const x = ax + (yy - ay) / (by - ay) * (bx - ax); a = Math.min(a, x); b = Math.max(b, x); } if (b > a) row(Math.round(a), y, Math.max(1, Math.round(b) - Math.round(a)), c); } }
  /* inside a head or the name under it: arrows stop there */
  const inside = (n, x, y) => { const dx = Math.abs(x - n.x), dy = y - n.y; return (dx < hs / 2 + 3 && dy > -hs / 2 - 3 && dy < hs / 2 + 3) || (dx < n.lw / 2 + 2 && dy >= hs / 2 && dy < hs / 2 + 19); };
  function path(e) { const { a, b } = e, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, off = Math.max(12, Math.min(46, len * .17)) * (e.wide ? 1.9 : 1), qx = (a.x + b.x) / 2 + dy / len * off, qy = (a.y + b.y) / 2 - dx / len * off;
    const at = t => { const u = 1 - t; return [u * u * a.x + 2 * u * t * qx + t * t * b.x, u * u * a.y + 2 * u * t * qy + t * t * b.y]; }; const N = 40; let t0 = 0, t1 = 1;
    while (t0 < .5 && inside(a, ...at(t0))) t0 += .02; while (t1 > .5 && inside(b, ...at(t1))) t1 -= .02; for (let i = 0, lo = Math.max(0, t0 - .02); i < 4; i++) { const m = (lo + t0) / 2; inside(a, ...at(m)) ? lo = m : t0 = m; } for (let i = 0, hi = Math.min(1, t1 + .02); i < 4; i++) { const m = (hi + t1) / 2; inside(b, ...at(m)) ? hi = m : t1 = m; }
    const P = []; for (let i = 0; i <= N; i++) P.push(at(t0 + (t1 - t0) * i / N)); return P; }
  const mine = (e, s) => s.p ? e.a.n === s.p || e.b.n === s.p : (e.a.n === s.a && e.b.n === s.b) || (e.a.n === s.b && e.b.n === s.a);
  /* a number sits on its arrow, clear of heads, names and other numbers */
  function spot(P, put) { let best = null; for (const t of [.46, .54, .38, .62, .3, .7, .24]) { const m = P[Math.round((P.length - 1) * t)], bad = nodes.some(n => n.on && Math.abs(m[0] - n.x) < Math.max(hs, n.lw) / 2 + 7 && m[1] > n.y - hs / 2 - 9 && m[1] < n.y + hs / 2 + 25) + put.some(q => Math.abs(q[0] - m[0]) < 20 && Math.abs(q[1] - m[1]) < 16); if (!best || bad < best[1]) best = [m, bad]; if (!bad) break; } put.push(best[0]); return best[0]; }
  let hov = null;
  function draw() { px.fill(0); const s = hov || S.sel; const put = [], A = E.filter(e => e.w > .3).sort((p, q) => q.w - p.w); if (s) A.sort((p, q) => mine(p, s) - mine(q, s));
    for (const e of E) if (e.w <= .3) { e.pts = []; if (!e.lab.hidden) e.lab.hidden = true; }
    for (const e of A) { const on = !s || mine(e, s), P = e.pts = path(e), w = Math.max(1, Math.round(e.w)), c = ink(pal[e.a.n], s ? (on ? 1 : .13) : Math.min(1, .62 + w * .06)), L = 6 + w * .75, hw = 3 + w * .62; const T = P[P.length - 1];
      let i1 = P.length - 1; while (i1 > 1 && Math.hypot(P[i1][0] - T[0], P[i1][1] - T[1]) < L - 1) i1--; const B = P[i1], dl = Math.hypot(T[0] - B[0], T[1] - B[1]) || 1; let run = 0; const on1 = 4 + w, gap = 3 + w;
      for (let i = 0; i < i1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let j = 0; j < n; j++) { run++; if (e.s && run % (on1 + gap) >= on1) continue; dot(x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n, w, c); } }
      tri(T[0], T[1], (T[0] - B[0]) / dl, (T[1] - B[1]) / dl, L, hw, c);
      const show = !S.play && e.n > 1 && (s ? on : e.n >= (narrow ? 5 : 4)); if (e.lab.hidden === show) e.lab.hidden = !show; if (show) { const m = spot(P, put); if (e.lab.textContent !== '' + e.n) e.lab.textContent = e.n; e.lab.style.transform = 'translate(' + Math.round(m[0]) + 'px,' + Math.round(m[1]) + 'px) translate(-50%,-50%)'; } }
    cx.putImageData(img, 0, 0);
    for (const n of nodes) { n.b.style.transform = 'translate(' + n.x.toFixed(1) + 'px,' + n.y.toFixed(1) + 'px)'; const dim = !!s && !(s.p ? s.p === n.n || E.some(e => e.w > .3 && mine(e, s) && (e.a === n || e.b === n)) : s.a === n.n || s.b === n.n); if (n.dim !== dim) { n.dim = dim; n.b.classList.toggle('is-dim', dim); } } }

  /* the loop lives only while something moves and the net is on screen */
  let raf = 0, seen = false, ready = false;
  function kick() { if (!raf && seen && S.view === 'red' && W) raf = requestAnimationFrame(loop); }
  function loop(now) { raf = 0; if (S.play) advance(now); let busy = !!S.play; const still = RES.still();
    if (still) { for (const n of nodes) if (n.held) { n.x = n.tx; n.y = n.ty; busy = true; } else { n.x = n.u[0] * W; n.y = n.u[1] * H; } hold(); } else if (step() > .04) busy = true;
    for (const e of E) { const d = e.n - e.w; if (Math.abs(d) < .02 || still) e.w = e.n; else { e.w += d * .2; busy = true; } }
    draw(); if (busy) kick(); }
  function onOff() { for (const n of nodes) { const on = E.some(e => e.n && (e.a === n || e.b === n)); if (on !== n.on) { n.on = on; n.b.classList.toggle('is-off', !on); n.b.tabIndex = on ? 0 : -1; if (on && !S.play) { n.vx = n.vy = 0; } } } }

  /* ---------- in order: the kills one after another ---------- */
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>', STOP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg>';
  function play(ms) { if (RES.still()) return; pick(null, true); hov = null; S.play = { i: 0, ms, t0: 0 }; for (const e of E) e.n = e.w = 0; onOff(); playB.innerHTML = STOP + 'Parar'; line(); drawStrip(-1); kick(); }
  function advance(now) { const p = S.play; if (!p.t0) p.t0 = now; const to = Math.min(F.length, Math.floor((now - p.t0) / p.ms)); if (to > p.i) { for (; p.i < to; p.i++) { const k = F[p.i], e = edgeOf(k); e.n++; const d = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y) || 1; e.b.vx += (e.b.x - e.a.x) / d * 2.6; e.b.vy += (e.b.y - e.a.y) / d * 2.6; const c = e.b.b.classList; c.remove('is-hurt'); if (p.ms > 60) void e.b.b.offsetWidth; c.add('is-hurt'); }
      onOff(); const k = F[p.i - 1]; msg.textContent = 'Noche ' + k.n + ', ' + RES.clock(k.t); drawStrip(k.t); } if (p.i >= F.length && now - p.t0 > p.ms * F.length + 250) stop(); }
  function stop() { if (!S.play) return; S.play = null; for (const n of nodes) n.b.classList.remove('is-hurt'); count(); playB.innerHTML = PLAY + 'Ver en orden'; line(); drawStrip(); kick(); }
  playB.addEventListener('click', () => S.play ? stop() : play(130)); playB.innerHTML = PLAY + 'Ver en orden'; if (RES.still()) playB.hidden = true;
  function count() { for (const e of E) e.n = 0; for (const k of F) edgeOf(k).n++; onOff(); }

  /* ---------- pointing, dragging ---------- */
  function grab(o) { const b = o.b; let id = null, x0, y0, ox, oy, timer = 0, touch = false;
    const take = () => { o.held = true; o.tx = o.x; o.ty = o.y; ox = o.x - x0; oy = o.y - y0; b.classList.add('is-held'); kick(); };
    b.addEventListener('pointerdown', e => { if (e.button || S.play) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; touch = e.pointerType === 'touch'; o.dragged = false; if (touch) timer = setTimeout(() => { take(); o.dragged = true; }, 260); });
    addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (!o.held) { if (touch ? Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) : Math.hypot(dx, dy) > 5) { clearTimeout(timer); take(); } else { if (touch && Math.abs(dy) > 8) { clearTimeout(timer); id = null; } return; } } o.dragged = true; hov = null; o.tx = e.clientX + ox; o.ty = e.clientY + oy; kick(); });
    const end = e => { if (e.pointerId !== id) return; clearTimeout(timer); id = null; if (!o.held) return; o.held = false; b.classList.remove('is-held'); hold(); o.u = [o.x / W, o.y / H]; moved = true; backB.hidden = false; kick(); setTimeout(() => { o.dragged = false; }, 60); };
    addEventListener('pointerup', end); addEventListener('pointercancel', end); b.addEventListener('touchmove', e => { if (o.held) e.preventDefault(); }, { passive: false }); b.addEventListener('contextmenu', e => { if (touch) e.preventDefault(); });
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !S.play && !nodes.some(n => n.held)) { hov = { p: o.n }; kick(); } }); b.addEventListener('pointerleave', () => { if (hov && hov.p === o.n) { hov = null; kick(); } }); }
  backB.addEventListener('click', () => { home(); kick(); });
  function hit(e) { const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, lim = e.pointerType === 'mouse' ? 10 : 20; let best = null, bd = 1e9; const s = S.sel;
    for (const q of E) { if (!q.pts.length) continue; const more = s && !mine(q, s) ? 6 : 0; for (const p of q.pts) { const d = Math.max(0, Math.hypot(p[0] - x, p[1] - y) - q.w / 2) + more; if (d < bd) { bd = d; best = q; } } } return bd < lim ? best : null; }
  const tip = h('div', 'riv-tip'); tip.hidden = true; stage.appendChild(tip);
  stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || S.play || nodes.some(n => n.held)) return; if (e.target.closest('button')) { tip.hidden = true; return; } const q = hit(e), was = hov; hov = q ? { a: q.a.n, b: q.b.n } : null; stage.style.cursor = q ? 'pointer' : '';
    if (q) { tip.innerHTML = nm(q.a.n) + ' mató ' + (q.s ? 'a la sombra de ' : 'a ') + nm(q.b.n) + ' ' + times(q.n); tip.hidden = false; const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; tip.style.transform = 'translate(' + Math.round(Math.max(4, Math.min(W - tip.offsetWidth - 4, x - tip.offsetWidth / 2))) + 'px,' + Math.round(y > 60 ? y - tip.offsetHeight - 14 : y + 18) + 'px)'; } else tip.hidden = true;
    if ((was && was.a + was.b) !== (hov && hov.a + hov.b)) kick(); });
  stage.addEventListener('pointerleave', () => { tip.hidden = true; if (hov) { hov = null; kick(); } });
  stage.addEventListener('click', e => { if (e.target.closest('button')) return; if (S.play) return stop(); const q = hit(e); pick(q ? { a: q.a.n, b: q.b.n } : null); });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sel) { e.preventDefault(); pick(null); } });

  /* ---------- the table ---------- */
  const tab = $('.riv-tab'), killers = names.filter(n => sum[n][0]), dead = names.filter(n => sum[n][1]), cell = {}, rowT = {}, colT = {}; let allT;
  { const t = h('table', 'riv-t'); t.appendChild(h('caption', null, '<span>Cada fila mató, cada columna murió. Con el borde cortado, a una sombra.</span>')); const hd = h('thead'), r = h('tr'); r.appendChild(h('td', 'riv-c0', '<span>mató</span><span>murió</span>')); const facStart = (L, i) => i && RES.faction(L[i]) !== RES.faction(L[i - 1]) ? ' riv-fs' : '';
    dead.forEach((n, i) => { const c = h('th', 'riv-ch' + facStart(dead, i)); c.scope = 'col'; c.style.setProperty('--fc', RES.facVar(RES.faction(n))); const b = h('button', null, '<span>' + esc(n) + '</span>'); b.type = 'button'; b.append(RES.head(n, 24)); b.addEventListener('click', () => pick(S.sel && S.sel.p === n ? null : { p: n })); c.appendChild(b); r.appendChild(c); }); r.appendChild(h('th', 'riv-tt', '<span>Total</span>')).scope = 'col'; hd.appendChild(r); t.appendChild(hd);
    const tb = h('tbody'); killers.forEach((a, i) => { const tr = h('tr', facStart(killers, i).trim()); tr.style.setProperty('--fc', RES.facVar(RES.faction(a))); const th = h('th', 'riv-rh'); th.scope = 'row'; const b = h('button', null, '<span>' + esc(a) + '</span>'); b.type = 'button'; b.prepend(RES.head(a, 24)); b.addEventListener('click', () => pick(S.sel && S.sel.p === a ? null : { p: a })); th.appendChild(b); tr.appendChild(th);
      dead.forEach((d, j) => { const td = h('td', facStart(dead, j).trim()); if (a === d) td.classList.add('riv-self'); tr.appendChild(td); cell[a + '>' + d] = td; }); tr.appendChild(rowT[a] = h('td', 'riv-tt')); tb.appendChild(tr); });
    const tf = h('tr', 'riv-tf'); const th = h('th', 'riv-rh', '<span class="riv-tl">Total</span>'); th.scope = 'row'; tf.appendChild(th); dead.forEach((d, j) => tf.appendChild(colT[d] = h('td', facStart(dead, j).trim()))); tf.appendChild(allT = h('td', 'riv-tt')); tb.appendChild(tf); t.appendChild(tb); tab.appendChild(t); }
  function table() { const m = {}, r = {}, c = {}; for (const k of F) { const id = k.a + '>' + k.b; (m[id] = m[id] || [0, 0])[k.s ? 1 : 0]++; r[k.a] = (r[k.a] || 0) + 1; c[k.b] = (c[k.b] || 0) + 1; }
    for (const id in cell) { const td = cell[id], v = m[id], [a, b] = id.split('>'), s = S.sel; td.textContent = ''; td.classList.toggle('is-cross', !!s && !!s.p && (a === s.p || b === s.p)); if (!v) continue; const n = v[0] + v[1], x = h('button', 'riv-x' + (v[0] ? '' : ' is-sh') + (v[0] && v[1] ? ' is-mix' : ''), '' + n); x.type = 'button'; x.style.setProperty('--k', (.1 + .42 * Math.sqrt(n / 14)).toFixed(2));
      x.setAttribute('aria-label', a + ' mató a ' + b + ' ' + times(n) + (v[1] ? ', ' + (v[0] ? v[1] + ' como sombra' : 'como sombra') : '')); if (s && !s.p) x.setAttribute('aria-pressed', (s.a === a && s.b === b) || (s.a === b && s.b === a)); x.addEventListener('click', () => pick({ a, b })); td.appendChild(x); }
    for (const n of killers) rowT[n].textContent = r[n] || ''; for (const n of dead) colT[n].textContent = c[n] || ''; allT.textContent = F.length; }

  /* ---------- the detail ---------- */
  function pick(s, quiet, from) { const inP = !!from || panel.contains(document.activeElement); S.from = from || null; S.sel = s; hov = null; tip.hidden = true; if (!quiet) line(); info(); if (S.view === 'tabla') table(); kick();
    if (inP) { panel.focus({ preventScroll: true }); if (panel.getBoundingClientRect().top < 60) panel.scrollIntoView({ block: 'start' }); } }
  const small = matchMedia('(max-width: 899px)');
  function line() { moreB.hidden = !(S.sel && small.matches); if (S.play) return; const s = S.sel;
    if (!s) msg.textContent = S.view === 'red' ? 'Toca una cabeza o una flecha. Las cabezas se arrastran.' : 'Toca un número o un nombre.';
    else if (s.p) msg.innerHTML = nm(s.p) + ' mató ' + times(F.filter(k => k.a === s.p).length) + ' y murió ' + times(F.filter(k => k.b === s.p).length) + '.';
    else msg.innerHTML = nm(s.a) + ' ' + F.filter(k => k.a === s.a && k.b === s.b).length + ', ' + nm(s.b) + ' ' + F.filter(k => k.a === s.b && k.b === s.a).length + '.'; }
  moreB.addEventListener('click', () => panel.scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'start' }));
  const shut = () => { const b = h('button', 'btn sm icon riv-shut', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'); b.type = 'button'; b.setAttribute('aria-label', 'Cerrar'); b.addEventListener('click', () => pick(null)); return b; };
  const filtered = () => S.night || S.rel !== 'todas' || !S.shadows;
  function clear() { S.night = 0; S.rel = 'todas'; S.shadows = true; sw.firstChild.checked = true; refresh(); }
  const unfilter = n => { const p = h('p', 'riv-note', n + ' '); const b = h('button', 'riv-link', 'Quitar los filtros'); b.type = 'button'; b.addEventListener('click', clear); p.appendChild(b); return p; };

  function info() { panel.textContent = ''; panel.scrollTop = 0; const s = S.sel; if (!s) return intro(); if (s.p) person(s.p); else pair(s.a, s.b); if (filtered()) panel.appendChild(unfilter('Solo lo que dejan los filtros.')); }

  function intro() { const n = F.length, sh = F.filter(k => k.s).length; panel.appendChild(h('h3', null, '<b>' + n + '</b> ' + (n === 1 ? 'muerte entre jugadores' : 'muertes entre jugadores')));
    panel.appendChild(h('p', 'riv-p', !n ? 'Con estos filtros no queda ninguna.' : !sh ? 'Todas a alguien que estaba conectado.' : 'En ' + word(sh) + ' de ellas quien murió no estaba: al salir del servidor tu personaje se queda parado en el mundo, y a esa sombra también la pueden matar.'));
    if (filtered()) panel.appendChild(unfilter('')); const L = h('ul', 'riv-facts');
    for (const [html, go] of FACTS) { const li = h('li'), b = h('button', null, html); b.type = 'button'; b.addEventListener('click', () => { stop(); go(); }); li.appendChild(b); L.appendChild(li); } panel.append(h('h4', null, 'De toda la temporada'), L); }

  function person(p) { const did = F.filter(k => k.a === p), got = F.filter(k => k.b === p); const hd = h('div', 'riv-top'); hd.append(RES.who(p, 32), shut()); panel.appendChild(hd);
    const n = did.length, own = did.filter(k => k.own).length, sh = did.filter(k => k.s).length, bits = [];
    if (sh) bits.push(n === 1 ? 'una sombra' : word(sh) + (sh === 1 ? ' era una sombra' : ' eran sombras')); if (own) bits.push(n === 1 ? 'de su propia facción' : (own === n ? 'todas' : word(own)) + (own === 1 ? ' era de su propia facción' : ' eran de su propia facción'));
    panel.appendChild(h('p', 'riv-p', (n ? 'Mató ' + times(n) + (got.length ? ' y murió ' + times(got.length) + ' a manos de otros.' : ' y no murió a manos de nadie.') : 'No mató a nadie y murió ' + times(got.length) + ' a manos de otros.') + (bits.length ? (n === 1 ? ' Era ' : ' De las ' + word(n) + ' que mató, ') + list(bits) + '.' : '')));
    for (const [t, L, key] of [['Mató a', did, 'b'], ['Murió a manos de', got, 'a']]) { if (!L.length) continue; panel.appendChild(h('h4', null, t)); const m = {}; for (const k of L) (m[k[key]] = m[k[key]] || []).push(k); const ul = h('ul', 'riv-rows');
      for (const [o, ks] of Object.entries(m).sort((x, y) => y[1].length - x[1].length || y[1][y[1].length - 1].t - x[1][x[1].length - 1].t)) { const li = h('li'), b = h('button', 'riv-row'); b.type = 'button'; const last = ks[ks.length - 1], ws = tally(ks), sh = ks.filter(k => k.s).length; b.style.setProperty('--fc', RES.facVar(RES.faction(o)));
        const nmE = h('span', 'riv-rn', esc(o)), num = h('b', 'riv-rc', '' + ks.length), wr = h('span', 'riv-ws'); for (const [w, c] of ws) { const q = weapon(w, key === 'b' ? p : o); if (c > 1) q.append(h('i', null, '' + c)); wr.appendChild(q); }
        b.append(RES.head(o, 24), nmE, num, wr, h('span', 'riv-rl', (ks.length > 1 ? 'La última, ' : '') + RES.when(last.t).replace(/^n/, ks.length > 1 ? 'n' : 'N')));
        if (sh) b.append(h('span', 'riv-rs', sh === ks.length ? (sh === 1 ? 'Era su sombra' : 'Eran su sombra') : sh + ' como sombra')); b.setAttribute('aria-label', (key === 'b' ? p + ' mató a ' + o : o + ' mató a ' + p) + ' ' + times(ks.length) + ', con ' + list(ws.map(([w]) => low(wname(w)))) + '. La última, ' + RES.when(last.t) + '. Ver la historia de los dos.');
        b.title = list(ws.map(([w, c]) => wname(w) + (c > 1 ? ' ' + c : ''))); b.addEventListener('click', () => pick({ a: p, b: o }, false, p)); li.appendChild(b); ul.appendChild(li); } panel.appendChild(ul); } }

  /* a kill answered: the next one between the two, the other way round */
  function answers(L) { const m = new Map(); for (let i = 1; i < L.length; i++) if (L[i].a === L[i - 1].b && L[i].t - L[i - 1].t <= 90) m.set(L[i], L[i].t - L[i - 1].t); return m; }
  function pair(a, b) { const L = between(a, b, F), A = L.filter(k => k.a === a).length; const hd = h('div', 'riv-top'); hd.append(h('span', 'riv-vs'), shut()); const vs = hd.firstChild; for (const [n, c] of [[a, A], [b, L.length - A]]) vs.append(RES.who(n, 32), h('b', 'riv-score', '' + c)); if (S.from) { const p = S.from, q = h('button', 'riv-link', 'Volver a ' + esc(p)); q.type = 'button'; q.addEventListener('click', () => pick({ p }, false, p)); panel.appendChild(q); } panel.appendChild(hd);
    const own = L.filter(k => k.own).length, f = own && L.find(k => k.own).fac; const bits = []; if (own) bits.push(own === L.length ? (own === 1 ? 'Los dos eran de ' : 'Siempre siendo los dos de ') + '<b>' + esc(f) + '</b>.' : (own === 1 ? 'Una' : own) + ' de las ' + L.length + ' siendo los dos de <b>' + esc(f) + '</b>.'); if (bits.length) panel.appendChild(h('p', 'riv-p', bits.join(' ')));
    const back = answers(L), ol = h('ol', 'riv-hist'); let nt = 0; L.forEach((k, i) => { if (k.n !== nt) { nt = k.n; ol.appendChild(h('li', 'riv-day', 'Noche ' + nt)); } const li = h('li', 'riv-k'); if (i >= 7 && L.length > 9) li.hidden = true; li.style.setProperty('--fc', RES.facVar(RES.faction(k.a)));
      li.append(h('time', null, RES.clock(k.t))); const who = h('span', 'riv-kh'); who.append(RES.head(k.a, 24), h('i', null), RES.head(k.b, 24)); const tx = h('span', 'riv-kt'); const wp = h('span', 'riv-kw'); wp.append(weapon(k.w, k.a), document.createTextNode(wname(k.w))); tx.append(h('span', 'riv-kn', esc(k.a) + ' mató a ' + (k.s ? 'la sombra de ' : '') + esc(k.b)), wp, h('span', 'riv-pl', place(k))); const gap = i ? k.t - L[i - 1].t : 1e9; if (gap <= 60 && !back.has(k)) tx.lastChild.append(', ' + gap + ' segundos después'); if (back.has(k)) tx.append(h('span', 'riv-bk', 'Devuelta a los ' + back.get(k) + ' segundos')); li.append(who, tx); ol.appendChild(li); }); 
    panel.appendChild(ol); if (L.length > 9) { ol.querySelectorAll('.riv-day').forEach(d => { let q = d.nextElementSibling; if (q && q.hidden) { d.hidden = true; } }); const m = h('button', 'btn sm riv-all', 'Ver las ' + L.length); m.type = 'button'; m.addEventListener('click', () => { ol.querySelectorAll('[hidden]').forEach(q => { q.hidden = false; }); m.remove(); }); panel.appendChild(m); } }

  /* ---------- facts worked out from the kills ---------- */
  const inOwn = K.filter(k => k.own), byF = {}; for (const k of inOwn) byF[k.fac] = (byF[k.fac] || 0) + 1; const topF = Object.entries(byF).sort((p, q) => q[1] - p[1])[0];
  const pairN = {}; for (const k of K) { const id = [k.a, k.b].sort().join('>'); pairN[id] = (pairN[id] || 0) + 1; } const rank = Object.entries(pairN).sort((p, q) => q[1] - p[1]).map(([id]) => id.split('>'));
  const FACTS = [];
  FACTS.push(['<b>' + inOwn.length + '</b> fueron entre gente de la misma facción, y ' + topF[1] + ' de esas dentro de <b class="res-name" style="--fc:' + RES.facVar(topF[0]) + '">' + topF[0] + '</b>.', () => { S.rel = 'dentro'; S.night = 0; S.sel = null; refresh(); }]);
  { const [p, q] = rank[0], a = K.filter(k => k.a === p && k.b === q).length >= K.filter(k => k.a === q && k.b === p).length ? p : q, b = a === p ? q : p; FACTS.push([nm(a) + ' mató a ' + nm(b) + ' ' + times(K.filter(k => k.a === a && k.b === b).length) + '. Son de la misma facción.', () => pick({ a, b })]); }
  /* somebody who joined and killed their new people straight away */
  { let best = null; for (const n of names) for (const [f, t] of X.fac[n] || []) { const L = K.filter(k => k.a === n && k.own && k.fac === f && k.t > t && k.t < t + 1800); if (L.length > 2 && (!best || L.length > best.L.length)) best = { n, f, t, L }; }
    if (best) FACTS.push([nm(best.n) + ' entró en ' + best.f + ' a las ' + RES.clock(best.t) + ' de la noche ' + RES.night(best.t) + '. A las ' + RES.clock(best.L[best.L.length - 1].t) + ' ya había matado ' + times(best.L.length) + ' a sus compañeros.', () => pick({ p: best.n })]); }
  /* the most shadows killed by one in one go, in one place */
  { let best = null; K.forEach((k, i) => { if (!k.s) return; const L = K.slice(i).filter(q => q.s && q.a === k.a && q.t - k.t < 180 && Math.hypot(q.x - k.x, q.z - k.z) < 12); if (L.length > 1 && (!best || L.length > best.length)) best = L; }); if (best) FACTS.push([nm(best[0].a) + ' mató ' + word(best.length) + ' sombras en ' + secs(best[best.length - 1].t - best[0].t) + ', noche ' + best[0].n + ' a las ' + RES.clock(best[0].t) + ': ' + list(best.map(k => nm(k.b))) + ' habían salido del servidor en el mismo sitio.', () => pick({ p: best[0].a })]); }

  /* ---------- the legend ---------- */
  { const key = $('.riv-key'); const sw1 = (w, dash, t) => { const s = h('span', 'riv-k1'), c = document.createElement('canvas'); const cw = w > 9 ? 52 : 34; c.width = cw; c.height = 24; c.style.width = cw + 'px'; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); c._d = () => { const x = c.getContext('2d'); x.clearRect(0, 0, cw, 24); x.fillStyle = 'rgb(' + UI.rgb('--muted') + ')'; const L = Math.round(6 + w * .75), hw = Math.round(3 + w * .62), y = 12 - Math.floor(w / 2); for (let i = 0; i < cw - L; i++) if (!dash || i % 8 < 5) x.fillRect(i, y, 1, w); for (let i = 0; i < L; i++) { const q = Math.max(1, Math.round(hw * (1 - i / L))); x.fillRect(cw - L + i, y + Math.floor(w / 2) - q + 1, 1, q * 2 - 1); } }; s.append(c, document.createTextNode(t)); key.appendChild(s); return c; };
    key._c = [sw1(1, false, '1 muerte'), sw1(5, false, '5'), sw1(14, false, '14'), sw1(1, true, 'a una sombra')]; key.appendChild(h('p', null, 'La flecha sale de quien mató, con el color de su facción, y es un píxel más ancha por cada muerte. ' + (out.length ? list(out) + ' no aparecen: ni mataron ni murieron a manos de nadie.' : ''))); key._c.forEach(c => c._d()); }

  /* ---------- face-offs ---------- */
  function body(name, flip) { const c = document.createElement('canvas'); c.width = 16; c.height = 32; c.className = 'px riv-body'; c.setAttribute('aria-hidden', 'true'); RES.skin(name).then(i => { const x = c.getContext('2d'), w = (skinInfo[name] || {}).slim ? 3 : 4; x.imageSmoothingEnabled = false; if (flip) { x.translate(16, 0); x.scale(-1, 1); }
      for (const [sx, sy, sw_, sh, dx, dy] of [[4, 20, 4, 12, 4, 20], [4, 36, 4, 12, 4, 20], [20, 52, 4, 12, 8, 20], [4, 52, 4, 12, 8, 20], [20, 20, 8, 12, 4, 8], [20, 36, 8, 12, 4, 8], [44, 20, w, 12, 4 - w, 8], [44, 36, w, 12, 4 - w, 8], [36, 52, w, 12, 12, 8], [52, 52, w, 12, 12, 8], [8, 8, 8, 8, 4, 0], [40, 8, 8, 8, 4, 0]]) x.drawImage(i, sx, sy, sw_, sh, dx, dy, sw_, sh); }); return c; }
  function fighter(n, L, right) { const f = h('div', 'riv-f' + (right ? ' is-r' : '')), pic = h('div', 'riv-pic'); pic.append(body(n, !right)); const w = tally(L.filter(k => k.a === n))[0]; if (w && w[0] !== 'air') { const i = h('span', 'riv-hold'); i.append(ITEMS.icon(wid(w[0]), { fill: 1 })); pic.appendChild(i); } f.append(pic, RES.who(n, 20)); return f; }
  /* when each kill was: a mark a kill, above the line the left one's, under it the right one's; a gap where more than half an hour passed */
  function when(L, a) { const w = h('div', 'riv-when'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', L.map(k => k.a + ' mató a ' + k.b + ', ' + RES.when(k.t) + (k.s ? ', como sombra' : '')).join('; ')); let g = null, lastT = -1e9, nt = 0, N = null;
    for (const k of L) { if (k.n !== nt) { nt = k.n; N = h('div', 'riv-wn'); N.append(h('span', 'riv-wl', 'Noche ' + nt), h('div', 'riv-wg')); w.appendChild(N); lastT = -1e9; } if (k.t - lastT > 1800) { g = h('div', 'riv-wc'); g.append(h('div', 'riv-wm'), h('span', null, RES.clock(k.t))); N.lastChild.appendChild(g); g.t = k.t; } else if (k.t - g.t >= 300) { const p = RES.clock(g.t), q = RES.clock(k.t); g.lastChild.textContent = (p.slice(-2) === q.slice(-2) ? p.slice(0, -2) : p) + ' a ' + q; } lastT = k.t; const m = h('i', (k.a === a ? 'up' : 'dn') + (k.s ? ' is-sh' : '')); m.style.setProperty('--fc', RES.facVar(RES.faction(k.a))); g.firstChild.appendChild(m); } return w; }
  function duel(a, b, title, texts) { const L = between(a, b), A = L.filter(k => k.a === a).length, c = h('article', 'card riv-d'); c.appendChild(h('h3', null, title)); const f = h('div', 'riv-face'), sc = h('p', 'riv-big', A + '<span> – </span>' + (L.length - A)); sc.setAttribute('aria-label', a + ' ' + A + ', ' + b + ' ' + (L.length - A)); f.append(fighter(a, L), sc, fighter(b, L, true)); c.append(f, when(L, a)); for (const t of texts) c.appendChild(h('p', 'riv-p', t));
    const go = h('button', 'btn sm', L.length > 2 ? 'Ver las ' + L.length : 'Ver las dos'); go.type = 'button'; go.addEventListener('click', () => { stop(); S.night = 0; S.rel = 'todas'; S.shadows = true; sw.firstChild.checked = true; S.sel = { a, b }; refresh(); $('.riv-main').scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'start' }); }); c.appendChild(go); return c; }
  { const box = $('.riv-duels'), grid = h('div', 'riv-dg'); box.append(h('h3', 'riv-dh', 'Cara a cara'), h('p', 'riv-p', 'Las tres parejas con más muertes entre sí, y una venganza rápida.'), grid);
    const lead = ([p, q]) => K.filter(k => k.a === p && k.b === q).length >= K.filter(k => k.a === q && k.b === p).length ? [p, q] : [q, p], at = k => RES.clock(k.t) + ' de la noche ' + k.n;
    { const [a, b] = lead(rank[0]), L = between(a, b), j = (X.fac[b] || []).find(f => f[1] > L[0].t && f[1] < L[0].t + 120), run = L.slice(L.map(k => k.a).lastIndexOf(b) + 1), isl = run.filter(k => /mesa de la isla/.test(place(k)));
      const T = []; if (j) T.push('La primera fue a las ' + at(L[0]) + '. ' + (j[1] - L[0].t) + ' segundos después, ' + nm(b) + ' entró en ' + j[0] + ', la facción de ' + nm(a) + '. Las otras ' + L.filter(k => k.own).length + ' fueron entre compañeros.'); if (run.length > 3) T.push('Las últimas ' + word(run.length) + ' son todas de ' + nm(a) + (isl.length > 2 ? ': ' + word(isl.length) + ' de ellas junto a la mesa de la isla, en ' + secs(isl[isl.length - 1].t - isl[0].t) + '.' : '.')); grid.appendChild(duel(a, b, 'La guerra de ' + j[0] + ' consigo misma', T)); }
    const rest = rank.slice(1, 3).map(lead).sort((p, q) => between(...q).filter(k => k.a === q[0]).length - between(...p).filter(k => k.a === p[0]).length);
    for (const [a, b] of rest) { const L = between(a, b), A = L.filter(k => k.a === a), ws = tally(A), T = [];
      if (A.length === L.length) { T.push('Todas en la noche ' + L[0].n + ', entre las ' + RES.clock(L[0].t) + ' y las ' + RES.clock(L[L.length - 1].t) + '.'); T.push('Lo que ' + nm(a) + ' tenía en la mano: ' + list(ws.map(([w, c]) => low(wname(w)) + ' ' + times(c))) + '.'); grid.appendChild(duel(a, b, cap(word(L.length)) + ' a cero', T)); }
      else { let best = null; for (let i = 0; i + 2 < A.length; i++) { const d = A[i + 2].t - A[i].t; if (best == null || d < best) best = d; } const z = L[L.length - 1], sh = A.filter(k => k.s).length; if (best < 300) T.push('Tres de las ' + word(A.length) + ' de ' + nm(a) + ' fueron en ' + secs(best) + '.' + (sh ? ' ' + (sh === 1 ? 'Otra fue' : 'Otras ' + sh + ' fueron') + ' a su sombra.' : '')); T.push('La última es de ' + nm(z.a) + ', a las ' + at(z) + ' y con ' + (z.w === 'air' ? 'las manos vacías' : low(wname(z.w))) + '.'); grid.appendChild(duel(a, b, new Set(L.map(k => k.n)).size === 3 ? 'Las tres noches' : 'Ida y vuelta', T)); } }
    /* the cleanest revenge: answered soonest between two with one each */
    const quick = []; for (const p of rank) for (const [k, d] of answers(between(...p))) quick.push([d, k]); quick.sort((p, q) => p[0] - q[0]); const one = quick.find(([, k]) => between(k.a, k.b).length === 2);
    if (one) { const [d, k] = one, o = between(k.a, k.b)[0], T = [nm(o.a) + ' mató a ' + nm(o.b) + ' a las ' + at(o) + '. ' + d + ' segundos después iban iguales: ' + (o.w === k.w ? 'la misma arma (' + low(wname(k.w)) + ') y ' : '') + 'a ' + num(Math.max(2, Math.round(Math.hypot(o.x - k.x, o.z - k.z)))) + ' bloques de la primera.']; const all1 = quick.every(([, q]) => q.a === quick[0][1].a); if (all1) T.push('Solo ' + word(quick.length) + ' veces alguien devolvió su muerte en minuto y medio o menos: a los ' + list(quick.map(q => q[0])) + ' segundos. Las tres veces fue ' + nm(quick[0][1].a) + '.'); grid.appendChild(duel(o.a, o.b, 'Devuelta en ' + d + ' segundos', T)); } }

  /* ---------- all together ---------- */
  function refresh() { F = K.filter(k => pass(k)); const s = S.sel; if (s && !F.some(k => s.p ? k.a === s.p || k.b === s.p : (k.a === s.a && k.b === s.b) || (k.a === s.b && k.b === s.a))) S.sel = null;
    for (const n of nights) { const c = K.filter(k => k.n === n.day && pass(k, { night: 0, rel: S.rel, shadows: S.shadows })).length; n.cnt.textContent = c; n.b.setAttribute('aria-pressed', S.night === n.day); n.b.setAttribute('aria-label', 'Noche ' + n.day + ', ' + c + ' muertes'); n.b.classList.toggle('is-out', !!S.night && S.night !== n.day); }
    for (const b of relG.btns) { b._n.textContent = K.filter(k => pass(k, { night: S.night, rel: b._v, shadows: S.shadows })).length; b.setAttribute('aria-pressed', S.rel === b._v); } for (const b of viewG.btns) b.setAttribute('aria-pressed', S.view === b._v);
    const red = S.view === 'red'; stage.hidden = !red; tab.hidden = red; $('.riv-key').hidden = !red; playB.hidden = !red || RES.still(); if (red) size(); if (ready) count(); table(); line(); info(); drawStrip(); kick(); }
  colours(); document.addEventListener('auy:theme', () => { colours(); drawStrip(); $('.riv-key')._c.forEach(c => c._d()); if (W) draw(); });
  size(); refresh(); new ResizeObserver(() => { size(); drawStrip(); line(); }).observe(el.firstChild);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const n of nodes) n.lw = Math.max(hs, n.b.lastChild.offsetWidth); kick(); });
  /* the first time it is seen, the three nights go by in a few seconds */
  RES.visible(stage, v => { seen = v; if (v && !ready) { ready = true; if (RES.still() || S.view !== 'red') count(); else play(36); } if (v) kick(); });
} });
