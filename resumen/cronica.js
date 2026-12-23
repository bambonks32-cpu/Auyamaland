/* La crónica: the three nights as scrolling scenes. The text scrolls and drives the season's clock (each paragraph and each
   row of the log is an anchor with its time); a sticky stage shows that second: the shared map with the people of the scene,
   or a cut of the real world (data/season3/cronica/*.webp, 16 px a block, seen from the side) with them standing in it.
   Texts, times and cameras: data/season3/cronica.json. Who was where, deaths and sessions: the shared data files. */
RES.part('cronica', { async mount(el, RES) {
  'use strict';
  const h = RES.h, esc = RES.esc, still = RES.still;
  const [S, POS, SES, DEATHS, SKINS] = await Promise.all([RES.data('cronica'), RES.data('positions'), RES.data('sessions'), RES.data('deaths'), RES.data('skins/skins.json').catch(() => ({}))]);
  const NIGHTS = RES.core.nights, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rich = s => esc(s).replace(/\{(\w+)\}/g, (m, n) => RES.whoHTML(n));
  const pad = n => String(n).padStart(2, '0');
  function hms(t) { const s = Math.floor(((t % 86400) + 86400) % 86400) + 19 * 3600, H = Math.floor(s / 3600) % 24, M = Math.floor(s % 3600 / 60); return [(H % 12 || 12) + ':' + pad(M) + ':' + pad(s % 60), H < 12 ? 'am' : 'pm']; }
  const arma = w => S.armas[w] || w, itemId = w => w.includes(':') ? w : 'minecraft:' + w;
  const inNight = (t, n) => t >= (n - 1) * 86400 && t < n * 86400;

  /* ---------- the page: a stage that stays and the text that scrolls past it ---------- */
  const root = h('div', 'cr'), stage = h('div', 'cr-stage'), text = h('div', 'cr-text');
  const mapBox = h('div', 'cr-map'), cv = document.createElement('canvas'), hud = h('div', 'cr-hud'), foot = h('div', 'cr-foot');
  cv.className = 'cr-cut'; stage.setAttribute('aria-hidden', 'true');
  hud.innerHTML = '<b class="cr-clock"><span></span><i></i></b><span class="cr-day"></span>';
  const strip = document.createElement('canvas'); strip.className = 'cr-strip';
  const arrow = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const btn = (label, d, f) => { const b = h('button', 'btn icon', arrow(d)); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', f); return b; };
  const prev = btn('Escena anterior', 'M6 15l6-6 6 6', () => jump(-1)), next = btn('Escena siguiente', 'M6 9l6 6 6-6', () => jump(1));
  const view = h('div', 'cr-view'); view.append(mapBox, cv, hud, strip); view.setAttribute('aria-hidden', 'true'); stage.removeAttribute('aria-hidden');
  foot.append(prev, next); stage.append(view, foot);
  root.append(stage, text); el.appendChild(root);

  /* ---------- the text ---------- */
  const anchors = [], scenes = [];   // anchors: { el, t, s (scene index), b (beat) }, in the order of the page
  const anchor = (e, t, s, b) => anchors.push({ el: e, t, s, b, y: 0 });
  text.appendChild(h('p', 'cr-intro', esc(S.intro)));
  function row(r) { const li = h('li', 'cr-row'), [c] = hms(r.t); li.appendChild(h('time', null, c)); const box = h('div'); li.appendChild(box);
    const put = (n, shadow) => { const w = RES.who(n, 16); if (shadow) { w.classList.add('is-shadow'); w.appendChild(h('small', null, 'sombra')); } box.appendChild(w); };
    const icon = id => { const s = h('span', 'cr-ic'); s.appendChild(ITEMS.icon(id, { fill: 1 })); return s; };
    if (r.d) { const d = r.d; put(d.killer);
      if (d.weapon && d.weapon !== 'air') { const i = icon(itemId(d.weapon)); i.dataset.tip = arma(d.weapon).replace(/^./, m => m.toUpperCase()); i.append(h('span', 'cr-sr', ' mata con ' + esc(arma(d.weapon)) + ' a ')); box.appendChild(i); }
      else box.appendChild(h('span', 'cr-x', '<span class="cr-w">mata </span>a mano<span class="cr-w"> a</span>'));
      put(d.victim, d.shadow); if (d.weapon === 'bow' && d.distance) box.appendChild(h('span', 'cr-x', 'a ' + Math.round(d.distance) + ' bloques'));
    } else { put(r.a); if (r.i) box.appendChild(icon(r.i)); box.appendChild(h('span', 'cr-x', esc(r.o ? 'sale del servidor' : r.x))); if (r.b) put(r.b); if (r.z) box.appendChild(h('span', 'cr-x', esc(r.z))); }
    return li; }
  function divider(n) { const N = NIGHTS[n - 1], m = S.nights[n - 1], dead = DEATHS.filter(d => d.day === n), by = dead.filter(d => d.killer).length;
    const people = Object.keys(SES).filter(k => SES[k].some(s => s[0] < N.to && s[1] > N.from)).length;
    const d = h('header', 'cr-night', '<h3>Noche ' + n + '</h3><p>' + esc(m.date) + '</p><dl><div><dt>jugadores</dt><dd>' + people + '</dd></div><div><dt>muertes</dt><dd>' + dead.length + '</dd></div><div><dt>a manos de otro</dt><dd>' + by + '</dd></div></dl>');
    text.appendChild(d); scenes.push({ el: d, def: { night: n, cam: m.cam, cast: [], from: N.from, beats: [], divider: 1 } }); anchor(d, N.from, scenes.length - 1, null); }
  function also(n) { const m = S.nights[n - 1].more; if (!m.length) return; const d = h('aside', 'cr-also', '<h4>Esa misma noche</h4>'), ul = h('ul');
    for (const [t, s] of m) { const [c, ap] = hms(t); ul.appendChild(h('li', null, '<time>' + c.slice(0, -3) + ap + '</time><p>' + rich(s) + '</p>')); } d.appendChild(ul); text.appendChild(d);
    scenes.push({ el: d, def: { night: n, cam: S.nights[n - 1].cam, cast: [], from: NIGHTS[n - 1].to - 1, beats: [] } }); anchor(d, NIGHTS[n - 1].to - 1, scenes.length - 1, null); }   // the whole map with all the deaths of the night
  let nn = 0;
  for (const def of S.scenes) { if (def.night !== nn) { if (nn) also(nn); nn = def.night; divider(nn); }
    const s = h('article', 'cr-scene'), i = scenes.length; scenes.push({ el: s, def }); const [c, ap] = hms(def.beats[0].t || (def.beats[0].rows ? def.beats[0].rows[0].t : def.beats[0].k[0]));
    const head = h('h3', null, rich(def.title)); s.append(h('p', 'cr-when', c.slice(0, -3) + ap), head); anchor(head, def.from, i, null);
    for (const b of def.beats) {
      if (b.p) { const p = h('p', 'cr-p', rich(b.p)); s.appendChild(p); anchor(p, b.t, i, b); }
      if (b.k || b.rows) { const rows = (b.rows || []).slice(); if (b.k) for (const d of DEATHS) if (d.killer && d.t >= b.k[0] && d.t <= b.k[1] && (!def.cast || def.cast.includes(d.victim))) rows.push({ t: d.t, d });
        rows.sort((x, y) => x.t - y.t); const ul = h('ul', 'cr-feed'); for (const r of rows) { const li = row(r); ul.appendChild(li); anchor(li, r.t, i, b); } s.appendChild(ul); }
      if (b.n) { const list = DEATHS.filter(d => d.victim === b.n && b.by.includes(d.killer) && d.t >= b.at[0] && d.t <= b.at[1]), box = h('div', 'cr-tally'), num = h('b', 'cr-n', '0'), ul = h('ul');
        for (const d of list) { const li = h('li'); li.append(RES.head(d.killer, 24)); const ic = h('span', 'cr-ic'); ic.appendChild(ITEMS.icon(itemId(d.weapon), { fill: 1 })); li.append(ic, h('time', null, RES.clock(d.t).slice(0, -2)), h('span', 'cr-sr', esc(d.killer + ', ' + arma(d.weapon)))); ul.appendChild(li); anchor(li, d.t, i, b); }
        box.append(num, ul); s.appendChild(box); scenes[i].tally = { num, list }; }
    }
    if (def.link && document.getElementById(def.link[0])) { const a = h('button', 'btn sm cr-link', esc(def.link[1])); a.type = 'button'; a.addEventListener('click', () => RES.goTo(def.link[0])); s.appendChild(a); }
    text.appendChild(s); }
  also(nn);

  /* ---------- who was where ---------- */
  const online = (n, t) => (SES[n] || []).some(s => s[0] <= t && (t < s[1] || s[1] >= RES.core.cut));   // whoever was in at the cut stays in
  function where(n, t, keys) { const p = keys && t >= keys[0][0] - 1 && t <= keys[keys.length - 1][0] ? keys : POS[n]; if (!p) return null; let lo = 0, hi = p.length - 1; if (t < p[0][0]) return null;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (p[m][0] <= t) lo = m; else hi = m - 1; } const a = p[lo], b = p[lo + 1];
    if (a[4] || a[5] === 1 || !b || a[5] === 3) return a[4] || a[5] === 1 ? null : [a[1], a[2], a[3]];
    const dt = b[0] - a[0], d = Math.hypot(b[1] - a[1], b[3] - a[3]); if (b[4] || dt > 400) return [a[1], a[2], a[3]];
    let f = (t - a[0]) / (dt || 1); if (d / (dt || 1) > 14) f = f < .5 ? 0 : 1;   // further than anybody runs: they were sent somewhere, not walking
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f]; }
  /* the shadow somebody left: from their last logout to its death or their return */
  const left = {}; function shadowOf(n, t) { const s = SES[n]; if (!s) return null; let out = null; for (const q of s) { if (q[0] > t) break; out = q[1] <= t ? q[1] : null; } if (out == null) return null;
    if (DEATHS.some(d => d.shadow && d.victim === n && d.t > out && d.t <= t)) return null; const key = n + out; if (left[key] === undefined) { const p = (POS[n] || []).filter(q => q[0] <= out + 1 && q[5] !== 1), l = p[p.length - 1]; left[key] = l && !l[4] && out - l[0] < 200 ? [l[1], l[2], l[3]] : null; } return left[key]; }
  function people(def, t) { const r = []; for (const n of def.cast || []) { if (online(n, t)) { const p = where(n, t, def.keys && def.keys[n]); if (p) r.push({ n, x: p[0], y: p[1], z: p[2], sh: false }); } else { const p = shadowOf(n, t); if (p) r.push({ n, x: p[0], y: p[1], z: p[2], sh: true }); } } return r; }

  /* ---------- pictures ---------- */
  const img = {}; function load(k, src) { if (img[k] !== undefined) return img[k]; img[k] = null; const i = new Image(); i.onload = () => { img[k] = i; wake(); }; i.src = src; return null; }
  const heads = {}, bodies = {};
  function headOf(n) { if (heads[n] !== undefined) return heads[n]; heads[n] = null; const src = n === '#' ? new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'textures/shadow-skin.png'; }) : RES.skin(n);
    src.then(i => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(i, 8, 8, 8, 8, 0, 0, 8, 8); if (n !== '#') x.drawImage(i, 40, 8, 8, 8, 0, 0, 8, 8); heads[n] = c; wake(); }); return null; }
  /* somebody standing, seen from the front, 16x32 with a one pixel edge in their faction's colour */
  function bodyOf(n, sh) { const key = (sh ? '#' : '') + n; if (bodies[key] !== undefined) return bodies[key]; bodies[key] = null;
    const src = sh ? new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'textures/shadow-skin.png'; }) : RES.skin(n);
    src.then(i => { const c = document.createElement('canvas'); c.width = 18; c.height = 34; const x = c.getContext('2d'), old = i.naturalHeight < 64, slim = !sh && SKINS[n] && SKINS[n].slim && !old, a = slim ? 3 : 4;
      const d = (u, v, w, H, X, Y) => x.drawImage(i, u, v, w, H, X + 1, Y + 1, w, H), flip = (u, v, w, H, X, Y) => { x.save(); x.translate(X + 1 + w, Y + 1); x.scale(-1, 1); x.drawImage(i, u, v, w, H, 0, 0, w, H); x.restore(); };
      d(8, 8, 8, 8, 4, 0); d(20, 20, 8, 12, 4, 8); d(44, 20, a, 12, 4 - a, 8); d(4, 20, 4, 12, 4, 20);
      if (old) { flip(44, 20, 4, 12, 12, 8); flip(4, 20, 4, 12, 8, 20); } else { d(36, 52, a, 12, 12, 8); d(20, 52, 4, 12, 8, 20); if (!sh) { d(20, 36, 8, 12, 4, 8); d(44, 36, a, 12, 4 - a, 8); d(52, 52, a, 12, 12, 8); d(4, 36, 4, 12, 4, 20); d(4, 52, 4, 12, 8, 20); } }
      if (!sh) d(40, 8, 8, 8, 4, 0);
      bodies[key] = c; wake(); }); return null; }
  const edged = {}; function withEdge(n, sh) { const b = bodyOf(n, sh); if (!b) return null; const key = (sh ? '#' : '') + n; if (edged[key]) return edged[key];
    const c = document.createElement('canvas'); c.width = 18; c.height = 34; const x = c.getContext('2d'); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.drawImage(b, i, j);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(' + RES.facRgb(RES.faction(n)).join() + ')'; x.fillRect(0, 0, 18, 34); x.globalCompositeOperation = 'source-over'; x.drawImage(b, 0, 0); return (edged[key] = c); }
  function rim(key, b, w, hh, c) { if (edged[key]) return edged[key]; const o = document.createElement('canvas'); o.width = w + 2; o.height = hh + 2; const x = o.getContext('2d'); for (const [i, j] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(b, i, j); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, w + 2, hh + 2); x.globalCompositeOperation = 'source-over'; x.drawImage(b, 1, 1); return (edged[key] = o); }
  const icons = {}; function iconOf(id) { if (icons[id] !== undefined) return icons[id]; icons[id] = null; ITEMS.bitmap(id, {}, 2).then(b => { icons[id] = b; wake(); }); return null; }
  const stamps = new Map(); let ticks = null, col = {}; function colours() { for (const k of ['bg', 'bg-2', 'panel', 'text', 'muted', 'faint', 'blood', 'gold', 'edge', 'pumpkin']) col[k] = 'rgb(' + UI.rgb('--' + k).join() + ')'; for (const k in edged) delete edged[k]; stamps.clear(); ticks = null; }
  colours(); const facCol = n => 'rgb(' + RES.facRgb(RES.faction(n)).join() + ')';

  /* ---------- the stage's state ---------- */
  let T = NIGHTS[0].from, want = T, cur = 0, beat = null, on = false, raf = 0, lastT = T, fx = [], stageName = '', cutCam = null, W = 1, H = 1, dpr = 1, lastNow = 0;
  const NAME = '600 12px ' + (UI.cssv('--font-body') || 'sans-serif');

  /* ---------- the map's layer ---------- */
  const PIX = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [4, 0], [3, 1], [1, 3], [0, 4]];
  function stamp(key, w, hh, draw) { let c = stamps.get(key); if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(hh * dpr); c.w = w; c.h = hh; const x = c.getContext('2d'); x.scale(dpr, dpr); draw(x); stamps.set(key, c); } return c; }
  function mark(x, px, py, s) { const c = stamp('x' + s, 5 * s + 4, 5 * s + 4, q => { if (s > 1) { q.fillStyle = col.bg; q.globalAlpha = .7; cross(q, 2.5 * s + 3, 2.5 * s + 3, s + 1); q.globalAlpha = 1; } q.fillStyle = col.blood; cross(q, 2.5 * s + 2, 2.5 * s + 2, s); }); x.drawImage(c, Math.round(px - 2.5 * s) - 2, Math.round(py - 2.5 * s) - 2, c.w, c.h); }
  function cross(x, px, py, s) { const X = Math.round(px - 2.5 * s), Y = Math.round(py - 2.5 * s); for (const [i, j] of PIX) x.fillRect(X + i * s, Y + j * s, s, s); }
  const widths = {}; function wide(s) { if (widths[s]) return widths[s]; ctx.save(); ctx.font = NAME; const w = ctx.measureText(s).width; ctx.restore(); return (widths[s] = w); }
  function tag(x, s, px, py, c) { const w = Math.ceil(wide(s)) + 8, b = stamp('n' + s + c, w, 20, q => { q.font = NAME; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.lineJoin = 'round'; q.lineWidth = 4; q.strokeStyle = col.bg; q.strokeText(s, w / 2, 14); q.fillStyle = c; q.fillText(s, w / 2, 14); }); const sm = x.imageSmoothingEnabled; x.imageSmoothingEnabled = true; x.drawImage(b, Math.round((px - w / 2) * dpr) / dpr, Math.round((py - 14) * dpr) / dpr, w, 20); x.imageSmoothingEnabled = sm; }
  function layer(x, v) { const sc = scenes[cur]; if (!sc) return; const def = sc.def, t = T, n = def.night;
    x.fillStyle = col.blood; for (const d of DEATHS) { if (d.dim || d.t > t || !(def.all || inNight(d.t, n))) continue; const px = v.X(d.x), py = v.Z(d.z); if (px < -9 || py < -9 || px > v.w + 9 || py > v.h + 9) continue; mark(x, px, py, v.k > 1 ? 2 : 1); } x.globalAlpha = 1;
    if (def.mark && t >= anchorsFrom(def)) { const b = iconOf(def.mark[2]), px = Math.round(v.X(def.mark[0])), py = Math.round(v.Z(def.mark[1])); x.imageSmoothingEnabled = false; if (b) x.drawImage(b, px - 16, py - 16, 32, 32); }
    const ps = people(def, t).map(p => ({ ...p, rx: v.X(p.x), ry: v.Z(p.z), px: v.X(p.x), py: v.Z(p.z) })).filter(p => p.rx > -20 && p.ry > -20 && p.rx < v.w + 20 && p.ry < v.h + 20);
    for (const p of ps) p.w = Math.max(28, wide(p.n) + 8);
    for (let i = 0; i < 24; i++) { let hit = false; for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) { const A = ps[a], B = ps[b], ox = (A.w + B.w) / 2 - Math.abs(A.px - B.px), oy = 44 - Math.abs(A.py - B.py); if (ox <= 0 || oy <= 0) continue; hit = true;
      if (ox < oy * 1.4) { const s = (A.px < B.px || (A.px === B.px && a < b) ? -1 : 1) * ox / 2; A.px += s; B.px -= s; } else { const s = (A.py < B.py || (A.py === B.py && a < b) ? -1 : 1) * oy / 2; A.py += s; B.py -= s; } } if (!hit) break; }
    for (const p of ps) { p.px = clamp(p.px, p.w / 2 + 2, v.w - p.w / 2 - 2); p.py = clamp(p.py, 74, v.h - 60); }
    const by = {}; for (const p of ps) by[p.n] = p;
    if (def.tether) { const [a, b, t0, t1] = def.tether; if (by[a] && by[b] && t >= t0 && t < t1) { x.strokeStyle = col.blood; x.lineWidth = 3; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(by[a].px, by[a].py); x.lineTo(by[b].px, by[b].py); x.stroke(); x.setLineDash([]); } }
    const now = performance.now();
    for (const f of fx) { const e = (now - f.t0) / 700; if (e >= 1 || !f.d) continue; const px = v.X(f.d.x), py = v.Z(f.d.z), k = by[f.d.killer]; x.globalAlpha = 1 - e; if (k) { x.strokeStyle = col.blood; x.lineWidth = 3; x.beginPath(); x.moveTo(k.px, k.py); x.lineTo(px, py); x.stroke(); }
      const hd = headOf(f.d.shadow ? '#' : f.d.victim); x.imageSmoothingEnabled = false; if (hd) { const s = 24; x.drawImage(hd, px - 12, py - 12, s, s); x.fillStyle = col.blood; x.globalAlpha = (1 - e) * .55; x.fillRect(px - 12, py - 12, s, s); } x.globalAlpha = 1 - e; x.fillStyle = col.blood; cross(x, px, py, 2 + Math.round(3 * e)); x.globalAlpha = 1; }
    for (const p of ps) { const X = Math.round(p.px), Y = Math.round(p.py), c = facCol(p.n); if (Math.hypot(p.px - p.rx, p.py - p.ry) > 12) { x.strokeStyle = c; x.globalAlpha = .7; x.lineWidth = 1; x.beginPath(); x.moveTo(p.rx, p.ry); x.lineTo(X, Y); x.stroke(); x.fillStyle = c; x.fillRect(Math.round(p.rx) - 2, Math.round(p.ry) - 2, 4, 4); x.globalAlpha = 1; }
      x.fillStyle = c; x.fillRect(X - 14, Y - 14, 28, 28); const hd = headOf(p.sh ? '#' : p.n); x.imageSmoothingEnabled = false; if (hd) x.drawImage(hd, X - 12, Y - 12, 24, 24);
      tag(x, p.n, X, Y + 27, c); const it = holds(p.n, t); if (it && !p.sh) { const b = iconOf(it); if (b) x.drawImage(b, X + 5, Y - 24, 20, 20); } } }
  const anchorsFrom = def => def.from;
  /* who had each relic (relics.json, and the first equip and the drop from the log) */
  const HELD = [['auyamaland:berserker', 'cntaodpana', 99974, 181084], ['auyamaland:berserker', 'ZekyMC', 181113, 1e9], ['auyamaland:blood_pact', 'JuAndres08', 180007, 180267], ['auyamaland:blood_pact', 'mojonpei', 180267, 180995]];
  const holds = (n, t) => { const r = HELD.find(q => q[1] === n && t >= q[2] && t < q[3]); return r && r[0]; };
  const map = RES.basemap(mapBox, { height: '100%', layers: [layer], dim: .42 });

  /* ---------- the cuts of the world ---------- */
  const ctx = cv.getContext('2d');
  function size() { stamps.clear(); ticks = null; dpr = Math.min(3, devicePixelRatio || 1); W = view.clientWidth || 1; H = view.clientHeight || 1; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const r = strip.getBoundingClientRect(); strip.width = Math.round(r.width * dpr); strip.height = Math.round(r.height * dpr); wake(); }
  const scale = () => Math.max(1, Math.round(clamp(W / 416, 1, 2.4) * dpr));   // device pixels a texture pixel: about 26 blocks across, whole numbers only
  const art = (c, q, y) => [(c.d === 'n' || c.d === 'e' ? q - c.a0 : c.a1 + 1 - q) * 16, (c.y1 + 1 - y) * 16], along = (c, p) => c.d === 'n' || c.d === 's' ? p.x : p.z, near = (c, p) => Math.abs((c.d === 'n' || c.d === 's' ? p.z : p.x) - c.p) <= 30;   // further from the cut than this, they are not in the picture
  const face = (c, q) => c.d === 'n' || c.d === 'e' ? q + .5 : q - .5 + 1 - .5;
  function drawCut(name, now, dt) { const c = S.cuts[name], k = scale(), im = load(name, 'data/season3/cronica/' + name + '.webp'), sc = scenes[cur], def = sc.def, w = cv.width, hh = cv.height, iw = (c.a1 - c.a0 + 1) * 16, ih = (c.y1 - c.y0 + 1) * 16;
    let aim = beat && beat.cut || def.cut; if (beat && beat.f) { let q = null; for (const d of DEATHS) if (d.killer && d.t >= beat.k[0] && d.t <= beat.k[1] && (d.t <= T + 3 || !q)) q = d; if (q) aim = [along(c, q), q.y + 3]; }
    const target = art(c, aim[0], aim[1]);
    if (!cutCam || cutCam.name !== name || still()) cutCam = { name, x: target[0], y: target[1] }; else { const f = 1 - Math.exp(-dt / 260); cutCam.x += (target[0] - cutCam.x) * f; cutCam.y += (target[1] - cutCam.y) * f; }
    const lim = (v, span, size) => size * k <= span ? null : clamp(v, span / 2 / k, size - span / 2 / k);
    const lx = lim(cutCam.x, w, iw), ly = lim(cutCam.y, hh, ih), ox = Math.round(lx == null ? (w - iw * k) / 2 : w / 2 - lx * k), oy = Math.round(ly == null ? hh - ih * k : hh / 2 - ly * k);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.fillStyle = col['bg-2']; ctx.fillRect(0, 0, w, hh); if (im) ctx.drawImage(im, ox, oy, iw * k, ih * k);
    const list = people(def, T).filter(p => near(c, p)).map(p => { const [X, Y] = art(c, along(c, p) + .5 * (c.d === 'n' || c.d === 'e' ? 1 : 1), p.y); return { ...p, X, Y }; }).filter(p => p.X > 0 && p.X < iw && p.Y > 8 && p.Y <= ih + 16);
    list.sort((a, b) => a.X - b.X || (a.n < b.n ? -1 : 1)); for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) if (Math.abs(list[i].Y - list[j].Y) < 28 && list[i].X - list[j].X < 15) list[i].X = list[j].X + 15;
    if (def.mob) { const m = load('mob', 'data/season3/cronica/' + def.mob.img + '.png'), [X, Y] = art(c, along(c, def.mob) + .5, def.mob.y), dead = T >= def.mob.to; if (m && !dead) ctx.drawImage(rim('mob', m, 24, 16, col.text), ox + Math.round(X - 13) * k, oy + Math.round(Y - 17) * k, 26 * k, 18 * k); if (m && dead) { const f = fx.find(q => q.mob); if (f) fall(m, X, Y, 24, 16, (now - f.t0) / 700, ox, oy, k); }
      if (!dead) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); tag(ctx, 'Mamawebo', (ox + X * k) / dpr, (oy + (Y - 20) * k) / dpr, col.text); ctx.setTransform(1, 0, 0, 1, 0, 0); } }
    for (const p of list) { const b = withEdge(p.n, p.sh); if (b) ctx.drawImage(b, ox + Math.round(p.X - 9) * k, oy + Math.round(p.Y - 33) * k, 18 * k, 34 * k); }
    for (const f of fx) { if (!f.d || !near(c, f.d)) continue; const [X, Y] = art(c, along(c, f.d) + .5, f.d.y), b = withEdge(f.d.victim, f.d.shadow); if (b && X > 0 && X < iw) fall(b, X, Y + 1, 18, 34, (now - f.t0) / 700, ox, oy, k); }
    /* names over the heads, lifted when they would touch */
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const set = [];
    for (const p of list) { const at = (ox + p.X * k) / dpr, up = (oy + p.Y * k) / dpr; if (at < -4 || at > W + 4 || up < 0 || up > H + 40) continue; const w2 = wide(p.n) / 2 + 4, x = clamp((ox + p.X * k) / dpr, w2 + 4, W - w2 - 4); let y = (oy + (p.Y - 36) * k) / dpr; for (let g = 0; g < 8; g++) { const o = set.find(q => Math.abs(q.x - x) < q.w + w2 && Math.abs(q.y - y) < 14); if (!o) break; y = o.y - 14; } set.push({ x, y, w: w2 }); tag(ctx, p.n, x, y, facCol(p.n)); const it = holds(p.n, T); if (it && !p.sh) { const b = iconOf(it); if (b) { ctx.imageSmoothingEnabled = false; ctx.drawImage(b, x - w2 - 16, y - 13, 16, 16); } } }
    return Math.abs(target[0] - cutCam.x) + Math.abs(target[1] - cutCam.y) > .3; }
  /* dying as the game shows it: red, over on its side, gone */
  function fall(b, X, Y, w, hh, e, ox, oy, k) { if (e >= 1) return; const s = document.createElement('canvas'); s.width = w; s.height = hh; const x = s.getContext('2d'); x.drawImage(b, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .45; x.fillStyle = col.blood; x.fillRect(0, 0, w, hh);
    ctx.save(); ctx.globalAlpha = e < .7 ? 1 : (1 - e) / .3; ctx.translate(ox + X * k, oy + Y * k); ctx.rotate(Math.min(1, e / .45) * Math.PI / 2); ctx.drawImage(s, -w / 2 * k, -hh * k, w * k, hh * k); ctx.restore(); }

  /* ---------- the factions, each under its flag as people join ---------- */
  const FACS = [['ELB52', [['mojonpei', 214], ['JuAndres08', 223], ['cntaodpana', 3607]]], ['NIGARE', [['Granluk29', 1171], ['jirimyyy', 2939], ['TH3KYAN', 3807]]], ['R67', [['Erg0i', 1236], ['ELCHICHERO', 1343], ['ErSebaz', 1351], ['prepuman666', 1761]]], ['ELPEPE', [['luciendd', 2441], ['edwardlol123', 4996]]], ['B02', [['SXB333', 3718]]]];
  function drawFactions(now) { const k = scale(), w = cv.width, hh = cv.height, grass = load('grass', 'textures/minecraft/block/grass_block_side.png'), dirt = load('dirt', 'textures/minecraft/block/dirt.png'); let busy = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.fillStyle = col['bg-2']; ctx.fillRect(0, 0, w, hh);
    const rows = W < 560 ? [[0, 1, 2], [3, 4]] : [[0, 1, 2, 3, 4]], top = 74 * dpr, free = hh - top - 52 * dpr, rh = Math.min(free / rows.length, 150 * k), y0 = top + (free - rh * rows.length) / 2;
    rows.forEach((r, ri) => { const ground = Math.round(y0 + rh * (ri + 1) - 18 * k), tile = 16 * k; if (grass) for (let x = 0; x < w; x += tile) ctx.drawImage(grass, 0, 0, 16, 16, x, ground, tile, tile); if (dirt && ri === rows.length - 1) for (let y = ground + tile; y < hh; y += tile) for (let x = 0; x < w; x += tile) ctx.drawImage(dirt, x, y, tile, tile);
      const wide = r.map(f => Math.max(FACS[f][1].length * 18 + 8, FACS[f][0].length * 6 * (16 / 8) * dpr / k + 4)), sum = wide.reduce((a, b) => a + b, 0), gap = (w / k - sum) / (r.length + 1); let x = gap;
      r.forEach((f, j) => { const [name, ms] = FACS[f], cx = x + wide[j] / 2; x += wide[j] + gap; if (T < ms[0][1]) return; const c = 'rgb(' + RES.facRgb(name).join() + ')', px = (a, b, W2, H2) => ctx.fillRect(Math.round(a) * k, ground - b * k, W2 * k, H2 * k);
        ctx.fillStyle = col.faint; px(cx - 1, 74, 2, 74); ctx.fillStyle = c; px(cx + 1, 73, 18, 13); px(cx + 1, 60, 6, 2); px(cx + 13, 60, 6, 2);
        const inn = ms.filter(m => T >= m[1]), x0 = cx - (inn.length * 18 - 2) / 2; inn.forEach((m, q) => { let up = 0; const f2 = fx.find(z => z.join === m[0]); if (f2) { const e = clamp((now - f2.t0) / 260, 0, 1); up = Math.round((1 - e) * (1 - e) * 22); busy = busy || e < 1; } const b = withEdge(m[0], false); if (b) ctx.drawImage(b, Math.round(x0 + q * 18 - 1) * k, ground - (33 + up) * k, 18 * k, 34 * k); });
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = '400 16px ' + UI.cssv('--font-display'); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; const X = Math.round(cx * k / dpr), Y = Math.round((ground - 80 * k) / dpr); ctx.fillStyle = col.bg; ctx.fillText(name, X + 2, Y + 2); ctx.fillStyle = c; ctx.fillText(name, X, Y); ctx.setTransform(1, 0, 0, 1, 0, 0); }); });
    return busy; }

  /* ---------- the season in one line: three nights, a tick for each death, and where the reader is ---------- */
  const sx = strip.getContext('2d'), total = NIGHTS.reduce((a, n) => a + n.to - n.from, 0);
  function drawStrip() { const w = strip.width, hh = strip.height, gap = 6 * dpr, u = (w - gap * 2) / total; if (w < 10) return; if (!ticks || ticks.width !== w) { ticks = document.createElement('canvas'); ticks.width = w; ticks.height = hh; const q = ticks.getContext('2d'); let x = 0; for (const n of NIGHTS) { const L = (n.to - n.from) * u; q.fillStyle = col.edge; q.fillRect(x, hh - 2 * dpr, L, 2 * dpr); q.globalAlpha = .75; q.fillStyle = col.blood; for (const d of DEATHS) if (d.t >= n.from && d.t < n.to) q.fillRect(Math.round(x + (d.t - n.from) * u), hh - 8 * dpr, Math.max(1, dpr | 0), 5 * dpr); q.globalAlpha = 1; x += L + gap; } }
    sx.clearRect(0, 0, w, hh); sx.drawImage(ticks, 0, 0); let x = 0; NIGHTS.forEach((n, i) => { const L = (n.to - n.from) * u; 
      if (T >= n.from - 1) { sx.fillStyle = col.gold; const p = clamp(T - n.from, 0, n.to - n.from) * u; sx.fillRect(x, hh - 2 * dpr, p, 2 * dpr); if (inNight(T, i + 1)) sx.fillRect(Math.round(x + p) - dpr, hh - 14 * dpr, 2 * dpr, 14 * dpr); } x += L + gap; }); }

  /* ---------- scroll -> clock ---------- */
  let line = 0, rectTop = 0;
  function measure() { place(); const r = text.getBoundingClientRect(); for (const a of anchors) { const b = a.el.getBoundingClientRect(); a.y = b.top - r.top + Math.min(b.height / 2, 60); } read(); }
  let lineY = 0; function readLine() { return lineY; }   // where the eye reads: the middle of the window, or a third of the way down what the stage leaves on a phone
  function place() { const s = stage.getBoundingClientRect(), r = text.getBoundingClientRect(), b = (parseFloat(getComputedStyle(stage).top) || 0) + stage.offsetHeight; lineY = Math.abs(s.left - r.left) > r.width * .6 ? innerHeight * .52 : b + (innerHeight - b) * .38; }
  function read() { rectTop = text.getBoundingClientRect().top; line = readLine(); const y = line - rectTop; let i = -1; for (let k = 0; k < anchors.length && anchors[k].y <= y; k++) i = k;
    const a = anchors[Math.max(0, i)], b = anchors[i + 1]; want = i < 0 ? anchors[0].t : !b || still() ? a.t : a.t + (b.t - a.t) * clamp((y - a.y) / (b.y - a.y || 1), 0, 1);
    if (b && i >= 0 && a.s !== b.s && !still()) { const f = clamp((y - a.y) / (b.y - a.y || 1), 0, 1), hold = .45; want = f < hold ? a.t : a.t + (b.t - a.t) * (f - hold) / (1 - hold); if (scenes[b.s].def.night !== scenes[a.s].def.night) want = f < .9 ? Math.min(a.t + (f / .9) * (NIGHTS[scenes[a.s].def.night - 1].to - a.t), NIGHTS[scenes[a.s].def.night - 1].to - 1) : b.t; }
    /* the next scene's stage comes in half way through the gap */
    let s = a.s, bt = a.b; if (b && i >= 0 && a.s !== b.s && (y - a.y) / (b.y - a.y || 1) > .62) { s = b.s; bt = null; }
    if (s !== cur || bt !== beat) { const ch = s !== cur; cur = s; beat = bt; show(ch); }
    let n = 0; for (const q of anchors) { const past = q.y <= y + 1; if (q.past !== past) { q.past = past; q.el.classList.toggle('is-past', past); } }
    for (const q of scenes) if (q.tally) { n = q.tally.list.filter(d => d.t <= want + .5).length; const v = String(y > 0 ? n : 0); if (q.tally.num.textContent !== v) q.tally.num.textContent = v; }
    wake(); }
  let camKey = '';
  function show(changed) { const def = scenes[cur].def, name = beat && beat.cam ? 'map' : def.stage || 'map';   // a moment with a camera of its own leaves the cut for the map
    if (name !== stageName) { stageName = name; view.classList.toggle('is-cut', name !== 'map'); }
    if (name === 'map') { const c = (beat && beat.cam || def.cam).slice(), key = c.join(); if (c[2] >= 1700) { const r = mapBox.getBoundingClientRect(); c[2] = 1700 * Math.min(r.width, r.height) / (Math.max(r.width, r.height) || 1); }
      if (key !== camKey || changed) { camKey = key; map.fly(c[0], c[1], c[2], still() ? 0 : 900); } } else camKey = '';
    for (const q of [cur, cur + 1, cur + 2]) { const d = scenes[q] && scenes[q].def; if (d && d.stage && S.cuts[d.stage]) load(d.stage, 'data/season3/cronica/' + d.stage + '.webp'); }
    prev.disabled = cur <= 0 && !beat; next.disabled = cur >= scenes.length - 1; }
  function jump(d) { const i = clamp(cur + d, 0, scenes.length - 1), a = anchors.find(q => q.s === i); if (!a) return; scrollTo({ top: scrollY + text.getBoundingClientRect().top + a.y - readLine() + 6, behavior: still() ? 'auto' : 'smooth' }); }

  /* ---------- one frame ---------- */
  const [cSpan, cAp] = [hud.querySelector('.cr-clock span'), hud.querySelector('.cr-clock i')], dayEl = hud.querySelector('.cr-day'); let shown = '';
  function wake() { if (on && !raf) raf = requestAnimationFrame(frame); }
  function frame(now) { raf = 0; const dt = Math.min(60, now - lastNow || 16); lastNow = now; let busy = false;
    const d = want - T; if (still() || Math.abs(d) < .4 || !inNight(want, Math.floor(T / 86400) + 1)) T = want; else { T += d * (1 - Math.exp(-dt / 110)); busy = true; }
    const def = scenes[cur].def; if (T > lastT && !still()) { const cs = def.cast || []; let hits = DEATHS.filter(q => q.killer && q.t > lastT && q.t <= T && cs.includes(q.victim)); if (hits.length <= 4) for (const q of hits) fx.push({ d: q, t0: now });
      if (def.mob && lastT < def.mob.to && T >= def.mob.to) fx.push({ mob: 1, t0: now }); if (stageName === 'facciones') for (const f of FACS) for (const m of f[1]) if (m[1] > lastT && m[1] <= T) fx.push({ join: m[0], t0: now }); }
    lastT = T; fx = fx.filter(f => now - f.t0 < 700); if (fx.length) busy = true;
    if (stageName === 'map') map.redraw(); else if (stageName === 'facciones') busy = drawFactions(now) || busy; else if (S.cuts[stageName]) busy = drawCut(stageName, now, dt) || busy;
    const [c, ap] = hms(T); if (c + ap !== shown) { shown = c + ap; cSpan.textContent = c; cAp.textContent = ap; const n = Math.min(3, Math.floor(T / 86400) + 1), s = 'Noche ' + n + ', ' + S.nights[n - 1].date.replace(' de diciembre', ''); if (dayEl.textContent !== s) dayEl.textContent = s; drawStrip(); }
    if (busy) wake(); }

  new ResizeObserver(size).observe(view); new ResizeObserver(measure).observe(text); addEventListener('resize', measure, { passive: true });
  addEventListener('scroll', () => { if (on) read(); }, { passive: true });
  document.addEventListener('auy:theme', () => { colours(); shown = ''; wake(); });
  RES.visible(root, v => { on = v; root.classList.toggle('is-on', v); if (v) { shown = ''; read(); } });
  size(); show(true); measure(); frame(performance.now()); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { shown = ''; measure(); });
} });
