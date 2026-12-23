/* La repetición: the three nights played back on the real map. data/season3/repeticion.json (made by FIN/repeticion/build.mjs from
   the server's log) holds, per player, the stretches they walked (a point every 2 minutes plus every death, kill and logout), where
   their shadow stood while they were away, and every event of the feed. Between two points the way is a straight line; a death or a
   logout breaks it. T is the season's clock in seconds, u the same without the hours the server was closed. The heads, trails and
   bursts are drawn on a canvas of their own over RES.basemap, so the ground is only repainted when the camera moves. */
RES.part('repeticion', { async mount(el, RES) {
  'use strict';
  const h = RES.h, esc = RES.esc, still = RES.still, [R, SES] = await Promise.all([RES.data('repeticion'), RES.data('sessions')]), C = RES.core;
  const NM = R.names, N = NM.length, E = R.events, ET = E.map(e => e[0]), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const relicName = { berserker: 'Berserker', blood_pact: 'Pacto de sangre' };

  /* ---------- time ---------- */
  let acc = 0; const NG = C.nights.map(n => { const o = { from: n.from, to: n.to, day: n.day, date: n.date, u0: acc, len: n.to - n.from }; acc += o.len; return o; }), U = acc;
  const nightAt = u => { let i = NG.length - 1; while (i && u < NG[i].u0) i--; return i; };
  const tOf = u => { const n = NG[nightAt(u)]; return n.from + Math.min(n.len, u - n.u0); };
  const uOf = t => { for (const n of NG) { if (t < n.from) return n.u0; if (t <= n.to) return n.u0 + t - n.from; } return U; };
  /* how many were connected, and how many were killed by another player, each open minute */
  const MIN = Math.ceil(U / 60), on1 = new Uint8Array(MIN), kill1 = new Uint8Array(MIN);
  for (const n in SES) for (const [a, b] of SES[n]) for (let m = Math.floor(uOf(a) / 60), z = Math.min(MIN - 1, Math.floor((uOf(b) - 1) / 60)); m <= z; m++) on1[m]++;
  for (const e of E) if (e[1] === 'k' || e[1] === 'z') kill1[Math.min(MIN - 1, Math.floor(uOf(e[0]) / 60))]++;
  const MO = R.moments.map(m => Object.assign({ u: uOf(m.t) }, m));
  /* the automatic pace: the three nights in about 90 seconds, slower where things happen, faster while hardly anybody is on */
  const pace = new Float32Array(MIN); { const f = new Float32Array(MIN); for (let m = 0; m < MIN; m++) { let k = 0; for (let d = -3; d <= 3; d++) k += kill1[m + d] || 0; f[m] = k > 2 ? .6 : k ? .85 : on1[m] <= 2 ? 2.2 : on1[m] <= 4 ? 1.5 : 1.1; }
    for (const m of MO) for (let i = Math.floor((m.u - (m.lead || 180)) / 60); i <= Math.floor((m.u + m.to - m.t) / 60); i++) if (f[i]) f[i] = Math.min(f[i], .38);
    let s = 0; for (let m = 0; m < MIN; m++) { let a = 0, c = 0; for (let d = -4; d <= 4; d++) if (f[m + d]) { a += f[m + d]; c++; } pace[m] = a / c; s += 60 / pace[m]; } for (let m = 0; m < MIN; m++) pace[m] *= s / 86; }

  /* ---------- where everybody is at T ---------- */
  const P = R.legs.map(L => { let n = 0; for (const l of L) n += l.length / 3; const t = new Int32Array(n), x = new Float32Array(n), z = new Float32Array(n), g = new Int16Array(n); let i = 0;
    L.forEach((l, li) => { let a = 0, b = 0, c = 0; for (let j = 0; j < l.length; j += 3) { a += l[j]; b += l[j + 1]; c += l[j + 2]; t[i] = a; x[i] = b; z[i] = c; g[i++] = li; } }); return { t, x, z, g, n }; });
  const last = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m + 1; else hi = m; } return lo - 1; };
  const SH = R.shadows, st = new Uint8Array(N), wx = new Float32Array(N), wz = new Float32Array(N), at = new Int32Array(N), born = new Float32Array(N);
  function states(T) { for (let i = 0; i < N; i++) { const p = P[i], k = last(p.t, T); at[i] = k; let s = 0;
      if (k >= 0 && (k + 1 < p.n && p.g[k + 1] === p.g[k])) { const f = (T - p.t[k]) / ((p.t[k + 1] - p.t[k]) || 1); wx[i] = p.x[k] + (p.x[k + 1] - p.x[k]) * f; wz[i] = p.z[k] + (p.z[k + 1] - p.z[k]) * f; s = 1; let b = k; while (b && p.g[b - 1] === p.g[k] && T - p.t[b] < 900) b--; born[i] = T - p.t[b]; }
      else if (k >= 0 && p.t[k] === T) { wx[i] = p.x[k]; wz[i] = p.z[k]; s = 1; born[i] = 1e4; }
      if (!s) { const S = SH[i]; for (let j = 0; j < S.length; j += 5) { if (S[j] > T) break; if (T < S[j + 1]) { wx[i] = S[j + 2]; wz[i] = S[j + 3]; s = 2; } } }
      st[i] = s; } }

  /* ---------- the page ---------- */
  const svg = (d, fill) => '<svg viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const btn = (cls, html, label, fn) => { const b = h('button', 'btn sm ' + cls, html); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };
  const root = h('div', 'rp'), now = h('div', 'rp-now'), mapBox = h('div', 'rp-map'), feed = h('div', 'rp-feed'), ctl = h('div', 'rp-ctl'), line = h('div', 'rp-line'), moms = h('div', 'rp-moms'), ppl = h('div', 'rp-ppl');
  now.innerHTML = '<b class="rp-clock">7:00pm</b><div class="rp-when"><span class="rp-night">Noche 1</span><span class="rp-on"></span></div>';
  const clockEl = now.querySelector('.rp-clock'), nightEl = now.querySelector('.rp-night'), onEl = now.querySelector('.rp-on');
  root.append(now, mapBox, line, ctl, moms, feed, ppl, h('p', 'rp-note muted', 'El servidor anota dónde está cada jugador cada 2 minutos. Entre una anotación y la siguiente el camino es una línea recta. Las cabezas apagadas son las sombras que dejan al desconectarse.'));
  el.appendChild(root);

  const icons = {}; const dprI = Math.max(1, Math.round(devicePixelRatio || 1));
  const MAMA = ['..dd....', '.dbbd...', 'dbbbbbbd', 'kbbbbbbb', 'bbbbbbbb', '.bbbbbbb', '.b.b.b.b', '........'], MC = { d: '#5d3a20', b: '#93623a', k: '#241710' };
  function pixels(rows, col, s) { const c = document.createElement('canvas'), w = rows[0].length; c.width = w * s; c.height = rows.length * s; const x = c.getContext('2d'); rows.forEach((r, j) => { for (let i = 0; i < w; i++) { const f = typeof col === 'string' ? (r[i] === '#' ? col : null) : col[r[i]]; if (f) { x.fillStyle = f; x.fillRect(i * s, j * s, s, s); } } }); return c; }
  const TEX = { airship: 'immersive_aircraft/item/airship', tripwire_hook: 'minecraft/block/tripwire_hook' };
  function bitmap(id) { if (icons[id]) return icons[id]; const o = icons[id] = { c: null, p: null };
    o.p = (id === 'mamawebo' ? Promise.resolve(pixels(MAMA, MC, 2 * dprI)) : ITEMS.bitmap((/^(berserker|blood_pact|nightstalker_helmet|raiders_axe|reapers_scythe|consecutive_sword|breach_sword)$/.test(id) ? 'auyamaland:' : 'minecraft:') + id, TEX[id] ? { tex: TEX[id] } : { fallback: 'chest' }, dprI)).then(c => (o.c = c)).catch(() => null); return o; }
  function icon(id) { const c = document.createElement('canvas'); c.className = 'px rp-ic'; c.width = c.height = 16 * dprI; c.setAttribute('aria-hidden', 'true'); bitmap(id).p.then(b => { if (b) c.getContext('2d').drawImage(b, 0, 0); }); return c; }

  /* ---------- the facts, in words ---------- */
  const W = { air: 'a puñetazos', iron_axe: 'con un hacha de hierro', stone_axe: 'con un hacha de piedra', wooden_axe: 'con un hacha de madera', diamond_axe: 'con un hacha de diamante', iron_sword: 'con una espada de hierro', diamond_sword: 'con una espada de diamante', bow: 'con un arco',
    wheat_seeds: 'con semillas de trigo en la mano', oak_planks: 'con tablones de roble en la mano', spruce_planks: 'con tablones de abeto en la mano', flint_and_steel: 'con un mechero', lava_bucket: 'con un cubo de lava', 'auyamaland:consecutive_sword': 'con una Espada dentada antigua', 'auyamaland:raiders_axe': 'con un Hacha voraz antigua' };
  const FOUND = { nightstalker_helmet: 'una Careta del acechador nocturno', raiders_axe: 'un Hacha voraz antigua', reapers_scythe: 'la Guadaña del segador', consecutive_sword: 'una Espada dentada antigua', breach_sword: 'una Espada rota antigua' };
  const DIED = { mob: ['zombie_head', b => 'Un mob mató a ' + b], fall: ['feather', b => b + ' murió por una caída'], fire: ['fire_charge', b => b + ' murió en el fuego'], lava: ['lava_bucket', b => b + ' murió en la lava'], drowning: ['water_bucket', b => b + ' se ahogó'], starvation: ['bowl', b => b + ' murió de hambre'], other: ['skeleton_skull', b => b + ' murió y el registro no dice de qué'] };
  const BAN = { ELB52: 'red', NIGARE: 'orange', R67: 'purple', ELPEPE: 'yellow', B02: 'cyan', FPA: 'green' };
  const who = i => RES.whoHTML(NM[i]), fac = f => '<b class="rp-fac" style="--fc:' + RES.facVar(C.factions.some(x => x.name === f) ? f : null) + '">' + esc(f) + '</b>', rel = r => '<b class="rp-gold">' + relicName[r] + '</b>';
  const weaponIcon = w => w === 'air' ? 'skeleton_skull' : w.replace('auyamaland:', '');
  function fact(e) { switch (e[1]) {   // [icon, html]
    case 'k': return [weaponIcon(e[4]), who(e[2]) + ' mató a ' + who(e[3]) + ' ' + (W[e[4]] || '')];
    case 'z': return [weaponIcon(e[4]), who(e[2]) + ' mató a la sombra de ' + who(e[3]) + ' ' + (W[e[4]] || '')];
    case 'd': { const d = DIED[e[3]] || DIED.other; return [d[0], d[1](who(e[2]))]; }
    case 'n': return [null, 'Llega ' + who(e[2]), e[2]];
    case 'f': return [BAN[e[3]] + '_banner', who(e[2]) + ' fundó ' + fac(e[3])];
    case 'j': return [BAN[e[3]] + '_banner', who(e[2]) + ' se unió a ' + fac(e[3])];
    case 'x': return [BAN[e[3]] + '_banner', who(e[2]) + ' dejó ' + fac(e[3]) + ' y la facción desapareció'];
    case 'c': return [e[3], who(e[2]) + ' encontró ' + FOUND[e[3]]];
    case 'v': return ['airship', who(e[2]) + ' encontró un dirigible'];
    case 't': return ['tripwire_hook', who(e[2]) + ' activó una trampa'];
    case 'q': return ['spawner', 'Las mazmorras grandes se llenaron de nuevo'];
    case 'm': return ['mamawebo', who(e[2]) + ' mató a Mamawebo'];
    case 'h': return ['diamond_chestplate', who(e[2]) + ' completa la primera armadura de diamante'];
    case 'a': return ['chest', 'Anuncian un airdrop para las ' + RES.clock(e[4])];
    case 'l': return ['chest', 'Cae el airdrop'];
    case 'o': return ['chest', who(e[2]) + ' abrió el airdrop'];
    case 's': return ['mossy_stone_bricks', who(e[2]) + ' rompió el sello de una estructura. Se abre a las ' + RES.clock(e[5])];
    case 'S': return ['mossy_stone_bricks', 'Se abrió la estructura sellada'];
    case 'r': return [e[3], 'El ' + rel(e[3]) + (e[4] < 0 ? ' queda en manos de ' + who(e[2]) : ' pasa de ' + who(e[4]) + ' a ' + who(e[2]))];
    case 'A': return ['clock', 'Abre la noche ' + e[2]];
    case 'B': return ['clock', 'Cierra la noche ' + e[2]];
    default: return ['clock', 'Se acabó la temporada']; } }
  /* where an event happened, or null: [x, z] (somebody's own place at that moment when the log has none) */
  function place(e) { const k = e[1]; if (k === 'k' || k === 'z') return [e[5], e[6]]; if (k === 'd') return [e[4], e[5]]; if (k === 'a' || k === 'l' || k === 'S') return [e[2], e[3]]; if (k === 's' || k === 'o' || k === 'm') return [e[3], e[4]];
    if ('rcvthf'.includes(k)) { const p = P[e[2]], i = last(p.t, e[0]); if (i >= 0) return [p.x[i], p.z[i]]; } return null; }

  /* ---------- the map and its camera ---------- */
  const m = RES.basemap(mapBox, { height: 'auto', dim: .42, layers: [() => draw()], onTap: tap }), v = m.view, cv = document.createElement('canvas'), ctx = cv.getContext('2d'); cv.className = 'rp-cv'; cv.setAttribute('aria-hidden', 'true'); m.el.appendChild(cv);
  m.canvas.setAttribute('role', 'img'); m.canvas.setAttribute('aria-label', 'Mapa del mundo con la cabeza de cada jugador moviéndose. La lista de sucesos cuenta lo mismo en texto.');
  const card = h('div', 'rp-card'), cap = h('div', 'rp-cap'), chip = h('div', 'rp-chip'); chip.hidden = true;
  const allBtn = btn('rp-all', 'Ver todo el mapa', '', () => { follow(-1); whole(); }); allBtn.hidden = true; m.el.append(card, cap, chip, allBtn);
  let dpr = 1, less = 1, slow = 0; function size() { dpr = Math.max(1, Math.min(2, devicePixelRatio || 1) * less); const w = m.el.clientWidth, hh = m.el.clientHeight; if (!w) return; cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); const nm = w >= 520; if (nm !== wide) { wide = nm; if (!namesSet) { names = nm; nameB && nameB.setAttribute('aria-pressed', names); } } kick(); }
  let cam = 'all', fol = -1, spot = null, folK = 0, wide = null, names = false, namesSet = false, trails = true, nameB = null;
  const setCam = c => { cam = c; allBtn.hidden = c === 'all'; };
  const edge = (c, side, k) => { const q = side / 2 / k; return q >= 850 ? 0 : clamp(c, q - 850, 850 - q); };   // the camera stops at the edge of the world
  function flyTo(x, z, across) { const k = Math.min(v.w, v.h) / across; m.fly(edge(x, v.w, k), edge(z, v.h, k), across); }
  function whole() { setCam('all'); spot = null; m.fit(-850, -850, 850, 850); kick(); }
  function free() { if (cam === 'free') return; if (fol >= 0) follow(-1, true); spot = null; setCam('free'); }
  m.canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && e.buttons && m.el.classList.contains('is-drag')) free(); });
  m.canvas.addEventListener('touchmove', e => { if (e.touches.length === 2) zoomed(); }, { passive: true });
  m.canvas.addEventListener('wheel', () => { const k = v.k; requestAnimationFrame(() => { if (v.k !== k) zoomed(); }); }, { passive: true });
  m.el.querySelector('.bm-zoom').addEventListener('click', () => zoomed(true));
  function zoomed(b) { if (cam === 'follow') { folK = 0; if (b) setTimeout(kick, 300); } else free(); kick(); }

  /* ---------- colours and small pictures ---------- */
  let COL = {}, sprites = {}, labels = {}; const heads = []; NM.forEach((n, i) => RES.skin(n).then(im => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 8, 8, 8, 8, 0, 0, 8, 8); x.drawImage(im, 40, 8, 8, 8, 0, 0, 8, 8); heads[i] = c; kick(); }));
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  const SKULL = ['.#####.', '#######', '#..#..#', '#..#..#', '###.###', '.#####.', '.#.#.#.'];
  function colours() { COL = { f: NM.map(n => RES.facRgb(RES.faction(n))), bg: UI.rgb('--bg'), text: UI.rgb('--text'), muted: UI.rgb('--muted'), gold: UI.rgb('--gold'), blood: UI.rgb('--blood'), drop: UI.rgb('--pumpkin-hi') }; sprites = {}; labels = {}; bars = null;
    const s = Math.max(1, Math.round(dpr)); COL.skull = pixels(SKULL, rgba(COL.text, 1), s); COL.skull2 = pixels(SKULL, rgba(COL.text, 1), 2 * s); COL.skullR = pixels(SKULL, rgba(COL.blood, 1), 2 * s); COL.halo = pixels(SKULL.map(r => r.replace(/\./g, '#')), rgba(COL.bg, 1), s); }
  function sprite(i, s, mode) { const key = i + '|' + s + '|' + mode; if (sprites[key]) return sprites[key]; if (!heads[i]) return null; const b = mode === 2 ? 1 : 2, c = document.createElement('canvas'), D = Math.round((s + 2 * b) * dpr), q = Math.round(b * dpr), x = (c.width = c.height = D, c.getContext('2d')); x.imageSmoothingEnabled = false;
    if (mode === 1) { x.fillStyle = rgba(COL.f[i], 1); x.fillRect(0, 0, D, D); } else if (mode === 3) { x.fillStyle = rgba(COL.gold, 1); x.fillRect(0, 0, D, D); }
    x.drawImage(heads[i], q, q, D - 2 * q, D - 2 * q); if (mode === 2) { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(q, q, D - 2 * q, D - 2 * q); x.globalCompositeOperation = 'source-over'; x.fillStyle = rgba(COL.bg, .45); x.fillRect(0, 0, D, D); x.strokeStyle = rgba(COL.bg, .9); x.lineWidth = q; x.strokeRect(q / 2, q / 2, D - q, D - q); }
    return (sprites[key] = c); }
  function label(i) { if (labels[i]) return labels[i]; const c = document.createElement('canvas'), x = c.getContext('2d'), F = '600 ' + 12 * dpr + 'px Geist, system-ui, sans-serif'; x.font = F; const w = Math.ceil(x.measureText(NM[i]).width + 8 * dpr); c.width = w; c.height = Math.round(17 * dpr); x.font = F; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 3.5 * dpr; x.strokeStyle = rgba(COL.bg, .85); x.strokeText(NM[i], 4 * dpr, c.height / 2); x.fillStyle = rgba(COL.f[i], 1); x.fillText(NM[i], 4 * dpr, c.height / 2); return (labels[i] = c); }
  const mini = {}; function tag(s) { const key = s + dpr; if (mini[key] && mini[key].v === COL) return mini[key].c; const c = document.createElement('canvas'), x = c.getContext('2d'), F = '600 ' + 12 * dpr + 'px Geist, system-ui, sans-serif'; x.font = F; c.width = Math.ceil(x.measureText(s).width + 8 * dpr); c.height = Math.round(17 * dpr); x.font = F; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 3.5 * dpr; x.strokeStyle = rgba(COL.bg, .85); x.strokeText(s, 4 * dpr, c.height / 2); x.fillStyle = rgba(COL.text, 1); x.fillText(s, 4 * dpr, c.height / 2); mini[key] = { c, v: COL }; return c; }

  /* ---------- drawing ---------- */
  const px = new Float32Array(N), py = new Float32Array(N), ox = new Float32Array(N), oy = new Float32Array(N), la = new Float32Array(N);
  const MARK = E.filter(e => 'kzd'.includes(e[1])), MT = MARK.map(e => e[0]), MX = MARK.map(place);
  const DROPS = E.filter(e => e[1] === 'a').map(e => { const o = E.find(q => q[1] === 'o' && q[0] >= e[4] && q[0] < e[4] + 40000); return { x: e[2], z: e[3], ta: e[0], tl: e[4], to: o ? o[0] : 1e9, end: NG.find(n => e[0] <= n.to).to }; });
  const SEAL = E.find(e => e[1] === 's'), MAM = E.find(e => e[1] === 'm');
  let T = 0, u = 0, fx = 600, dt = 0, settle = 0;
  const snap = a => Math.round(a * dpr) / dpr, put = (c, x, y, a) => { ctx.globalAlpha = a; ctx.drawImage(c, snap(x - c.width / dpr / 2), snap(y - c.height / dpr / 2), c.width / dpr, c.height / dpr); };
  const seen = (x, y, r) => x > -r && y > -r && x < v.w + r && y < v.h + r;
  function draw() { if (!cv.width || !COL.f) return; const k = v.k, hs = k < .55 ? (v.w >= 520 ? 24 : 16) : k < 1.3 ? 24 : 32; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, v.w, v.h); ctx.imageSmoothingEnabled = false; ctx.lineCap = ctx.lineJoin = 'round';
    /* the places everybody was told about */
    for (const p of C.places) if (!p.t) { const x = v.X(p.x), y = v.Z(p.z); if (!seen(x, y, 40)) continue; ctx.globalAlpha = .9; ctx.fillStyle = rgba(COL.bg, .8); ctx.fillRect(snap(x) - 4, snap(y) - 4, 8, 8); ctx.fillStyle = rgba(COL.muted, 1); ctx.fillRect(snap(x) - 2, snap(y) - 2, 4, 4); if (k > .5 || p.id === 'spawn') { const c = tag(p.name); put(c, x, y - 14, .8); } }
    /* every death so far leaves a faint skull */
    const n = last(MT, T), big = k > 1; for (let i = 0; i <= n; i++) { const x = v.X(MX[i][0]), y = v.Z(MX[i][1]); if (!seen(x, y, 10)) continue; const c = big ? COL.skull2 : COL.skull; ctx.globalAlpha = MARK[i][1] === 'd' ? .26 : .5; ctx.drawImage(c, snap(x) - c.width / dpr / 2, snap(y) - c.height / dpr / 2, c.width / dpr, c.height / dpr); }
    /* Mamawebo, near where it appeared until it was killed */
    if (T < MAM[0] && T >= R.mamawebo[0]) { const b = bitmap('mamawebo').c; if (b) put(b, v.X(R.mamawebo[1]), v.Z(R.mamawebo[2]), .95); }
    /* trails */
    if (trails) { const len = clamp(fx * 2.2, 300, 1500), B = 5; for (let i = 0; i < N; i++) { const p = P[i], a = at[i]; if (a < 0) continue; const dimd = fol >= 0 && fol !== i ? .45 : 1;
        if (fol === i) { /* the followed one's whole night, thin */ ctx.globalAlpha = .4; ctx.strokeStyle = rgba(COL.f[i], 1); ctx.lineWidth = 1.5; ctx.beginPath(); const from = NG[nightAt(u)].from; let j = a; while (j > 0 && p.t[j - 1] >= from) j--; for (let g = -1; j <= a; j++) { const x = v.X(p.x[j]), y = v.Z(p.z[j]); if (p.g[j] !== g) ctx.moveTo(x, y); else ctx.lineTo(x, y); g = p.g[j]; } if (st[i] === 1) ctx.lineTo(v.X(wx[i]), v.Z(wz[i])); ctx.stroke(); }
        ctx.strokeStyle = rgba(COL.f[i], 1); let t1 = T, x1 = v.X(wx[i]), y1 = v.Z(wz[i]), live = st[i] === 1, bk = -1; if (!live) { t1 = p.t[a]; x1 = v.X(p.x[a]); y1 = v.Z(p.z[a]); }
        for (let j = live ? a : a - 1; j >= 0; j--) { const age = T - t1; if (age > len) break; const x0 = v.X(p.x[j]), y0 = v.Z(p.z[j]), joined = live || p.g[j] === p.g[j + 1]; live = false;
          if (joined) { const b = Math.min(B - 1, Math.floor(age / len * B)); if (b !== bk) { if (bk >= 0) ctx.stroke(); bk = b; ctx.globalAlpha = (.85 - b * .17) * dimd; ctx.lineWidth = 3.2 - b * .45; ctx.beginPath(); ctx.moveTo(x1, y1); } ctx.lineTo(x0, y0); } else if (bk >= 0) { ctx.stroke(); bk = -1; }
          t1 = p.t[j]; x1 = x0; y1 = y0; } if (bk >= 0) ctx.stroke(); } }
    /* nobody covers anybody: heads that share a place lean away from each other, and from a fresh skull */
    const ev0 = last(ET, T), burst = 1.15 * fx, fresh = []; for (let j = ev0; j >= 0 && T - ET[j] < burst; j--) if ('kzd'.includes(E[j][1])) fresh.push(E[j]);
    const fix = fresh.map(e => { const q = place(e); return [v.X(q[0]), v.Z(q[1]), e[1] === 'd' ? 9 : 8 + hs * .4]; }); for (const d of DROPS) if (T >= d.tl && T < d.end) fix.push([v.X(d.x), v.Z(d.z), 9]); if (T >= SEAL[0] && T < NG[1].to) fix.push([v.X(SEAL[3]), v.Z(SEAL[4]), T < SEAL[5] ? 16 : 9]);
    const ease = settle || dt ? Math.exp(-dt * 7) : 1; for (let i = 0; i < N; i++) { if (!st[i]) { ox[i] = oy[i] = 0; continue; } px[i] = v.X(wx[i]); py[i] = v.Z(wz[i]); ox[i] *= ease; oy[i] *= ease; }
    const vy = names ? hs / (hs + 13) : 1; for (let it = 0; it < 4; it++) { for (let i = 0; i < N; i++) if (st[i]) { const ri = st[i] === 1 ? hs * .64 : hs * .42;
          for (let j = i + 1; j < N; j++) if (st[j]) { const rj = st[j] === 1 ? hs * .64 : hs * .42, need = ri + rj; let dx = px[j] + ox[j] - px[i] - ox[i], dy = (py[j] + oy[j] - py[i] - oy[i]) * vy; if (dx > need || dx < -need || dy > need || dy < -need) continue; let d = Math.hypot(dx, dy); if (d >= need) continue; if (d < .5) { const a = (i * 7 + j * 3) * .9; dx = Math.cos(a); dy = Math.sin(a); d = 1; } const f = (need - d) / d * .45, a = st[i] === 1 && st[j] === 2 ? .5 : 1, b = st[j] === 1 && st[i] === 2 ? .5 : 1; ox[i] -= dx * f * a; oy[i] -= dy * f * a; ox[j] += dx * f * b; oy[j] += dy * f * b; }
          for (const q of fix) { const need = hs * .56 + q[2]; let dx = px[i] + ox[i] - q[0], dy = py[i] + oy[i] - q[1], d = Math.hypot(dx, dy); if (d >= need) continue; if (d < .5) { dx = i % 2 ? 1 : -1; dy = -.4; d = 1.1; } const f = (need - d) / d * .6; ox[i] += dx * f; oy[i] += dy * f; } }
      } for (let i = 0; i < N; i++) { const o = Math.hypot(ox[i], oy[i]), mx = hs * 2.4; if (o > mx) { ox[i] *= mx / o; oy[i] *= mx / o; }
      /* nobody is cut by the frame while the place itself is in it */
      if (st[i] && px[i] > 0 && px[i] < v.w && py[i] > 0 && py[i] < v.h) { const e = hs / 2 + 3; ox[i] = clamp(px[i] + ox[i], e, v.w - e) - px[i]; oy[i] = clamp(py[i] + oy[i], e, v.h - e) - py[i]; } }
    /* shadows: who logged out and is still standing there */
    const ss = hs === 16 ? 12 : hs === 24 ? 16 : 24; for (let i = 0; i < N; i++) if (st[i] === 2) { const x = px[i] + ox[i], y = py[i] + oy[i]; if (!seen(x, y, 30)) continue; const c = sprite(i, ss, fol === i ? 3 : 2); if (c) put(c, x, y, fol === i ? .95 : .8); }
    /* airdrops: their beam from the announcement, the chest coming down it, and the chest left there until the close */
    for (const d of DROPS) if (T >= d.ta && T < d.end) { const x = v.X(d.x), y = v.Z(d.z); if (!seen(x, y, 200)) continue; const c = bitmap('chest').c, p = (T - d.ta) / (d.tl - d.ta), H = clamp(v.h * .3, 90, 180);
        if (p < 1) beam(x, y, H, .55 + .45 * p); if (c) { if (p < 1) { put(c, x, y - 6 - (1 - p) * (H - 14), 1); put(tag(RES.clock(d.tl)), x, y + 13, .95); } else { put(c, x, y, T > d.to ? .55 : 1); ring(x, y, (T - d.tl) / fx, COL.drop, 60); } } }
    /* the sealed structure: five minutes from the seal broken to the opening */
    if (T >= SEAL[0] && T < NG[1].to) { const x = v.X(SEAL[3]), y = v.Z(SEAL[4]), c = bitmap('mossy_stone_bricks').c, o = SEAL[5], p = clamp((T - SEAL[0]) / (o - SEAL[0]), 0, 1); if (p < 1) { beam(x, y, clamp(v.h * .3, 90, 180), .4 + .6 * p); ctx.globalAlpha = 1; ctx.strokeStyle = rgba(COL.drop, 1); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke(); } else ring(x, y, (T - o) / fx, COL.drop, 80); if (c) put(c, x, y, p < 1 ? 1 : .6); }
    /* heads */
    for (let i = 0; i < N; i++) if (st[i] === 1 && i !== fol) headAt(i, hs, 1); if (fol >= 0 && st[fol] === 1) headAt(fol, hs, 3);
    /* relics over whoever has one on */
    for (const r of R.held) if (T >= r[2] && T < r[3] && st[r[0]]) { const c = bitmap(r[1]).c, i = r[0]; if (c) { const x = px[i] + ox[i], y = py[i] + oy[i] - hs / 2 - 9; put(c, x, y, st[i] === 1 ? 1 : .5); ring(px[i] + ox[i], py[i] + oy[i], (T - r[2]) / fx, COL.gold, 44); } }
    /* deaths: the killer's stroke, then the skull bursting */
    for (const e of fresh) { const q = place(e), x = v.X(q[0]), y = v.Z(q[1]); if (!seen(x, y, 300)) continue; const a = clamp((T - e[0]) / burst, 0, 1), pvp = e[1] !== 'd'; if (pvp && a < .6 && st[e[2]] === 1) { const kx = px[e[2]] + ox[e[2]], ky = py[e[2]] + oy[e[2]], g = clamp(a / .12, 0, 1); ctx.globalAlpha = 1 - a / .6; ctx.lineWidth = 6; ctx.strokeStyle = rgba(COL.bg, .7); ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + (x - kx) * g, ky + (y - ky) * g); ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = rgba(COL.f[e[2]], 1); ctx.stroke(); }
      const s = pvp ? 1 : .6, o = 1 - Math.pow(1 - a, 3), sz = pvp ? 4 : 3; ctx.fillStyle = rgba(pvp ? COL.blood : COL.muted, 1); ctx.globalAlpha = (1 - a) * s; for (let j = 0; j < 8; j++) { const w = j * Math.PI / 4 + e[0], r = (7 + (hs + (j % 3) * 7) * o) * (pvp ? 1 : .7); ctx.fillRect(snap(x + Math.cos(w) * r) - sz / 2, snap(y + Math.sin(w) * r) - sz / 2, sz, sz); }
      const c = pvp ? COL.skullR : COL.skull2, z = (a < .12 ? 1.5 - a * 4 : 1) * (pvp ? Math.max(1.15, hs / 22) : .85), w = c.width / dpr * z; ctx.globalAlpha = a < .55 ? 1 : 1 - (a - .55) / .45 * .8; ctx.drawImage(c, snap(x - w / 2), snap(y - w / 2 - o * 3), w, w); }
    /* names: the followed one always, the rest where they don't cover another */
    const boxes = fix.map(q => [q[0], q[1], 16]); const name = i => { const c = label(i), w = c.width / dpr, hh = c.height / dpr, x = px[i] + ox[i], y = py[i] + oy[i] + (st[i] === 2 ? ss : hs) / 2 + 10; let ok = ((names && st[i] === 1) || i === fol) && x > -8 && x < v.w + 8 && y > 0 && y < v.h + 20; if (ok) { for (const b of boxes) if (Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < 13) { ok = false; break; } if (ok) boxes.push([x, y, w]); } la[i] += ((ok ? 1 : 0) - la[i]) * (dt ? 1 - Math.exp(-dt * 9) : 1); if (la[i] > .03 && st[i]) put(c, clamp(x, w / 2, v.w - w / 2), y, la[i]); };
    if (fol >= 0) name(fol); for (let i = 0; i < N; i++) if (i !== fol) name(i); ctx.globalAlpha = 1; }
  function headAt(i, hs, mode) { const x = px[i] + ox[i], y = py[i] + oy[i]; if (!seen(x, y, 40)) return; const c = sprite(i, hs, mode); if (!c) return; const b = born[i] / fx, z = b < .25 ? .5 + 2 * b : 1, w = c.width / dpr * z; ctx.globalAlpha = fol >= 0 && fol !== i ? .8 : 1; if (z === 1) ctx.drawImage(c, snap(x - w / 2), snap(y - w / 2), w, w); else ctx.drawImage(c, x - w / 2, y - w / 2, w, w); }
  function beam(x, y, H, a) { x = snap(x); const g = ctx.createLinearGradient(0, y - H, 0, y); g.addColorStop(0, rgba(COL.drop, 0)); g.addColorStop(1, rgba(COL.drop, 1)); ctx.fillStyle = g; ctx.globalAlpha = .22 * a; ctx.fillRect(x - 7, y - H, 14, H); ctx.globalAlpha = .8 * a; ctx.fillRect(x - 2, y - H, 4, H); }
  function ring(x, y, a, col, r) { if (a < 0 || a > 1.1) return; const p = a / 1.1, e = 1 - Math.pow(1 - p, 3); ctx.globalAlpha = (1 - p) * .9; ctx.strokeStyle = rgba(col, 1); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 8 + r * e, 0, 7); ctx.stroke(); }

  /* ---------- the line of the three nights ---------- */
  const lcv = document.createElement('canvas'), lx = lcv.getContext('2d'), marks = h('div', 'rp-marks'), tip = h('div', 'rp-tip'); marks.setAttribute('aria-hidden', 'true'); tip.hidden = true; line.append(lcv, marks, tip);
  line.tabIndex = 0; line.setAttribute('role', 'slider'); line.setAttribute('aria-label', 'Momento de la temporada'); line.setAttribute('aria-valuemin', 0); line.setAttribute('aria-valuemax', Math.round(U / 60));
  let bars = null, LW = 0; const LH = 72, GAP = 12, base = 58; const lk = () => (LW - GAP * (NG.length - 1)) / U, xOf = q => { const i = nightAt(q); return q * lk() + i * GAP; };
  const uAt = x => { for (let i = 0; i < NG.length; i++) { const a = NG[i].u0 * lk() + i * GAP, b = a + NG[i].len * lk(); if (x < b + GAP / 2 || i === NG.length - 1) return clamp(NG[i].u0 + (x - a) / lk(), NG[i].u0, NG[i].u0 + NG[i].len - (i < NG.length - 1 ? 1 : 0)); } };
  function drawBars() { const make = playedNow => { const c = document.createElement('canvas'); c.width = lcv.width; c.height = lcv.height; const x = c.getContext('2d'); x.scale(dpr, dpr);
      for (const n of NG) { const a = xOf(n.u0), w = n.len * lk(), nb = Math.floor((w + 1) / 4), per = n.len / nb / 60, m0 = n.u0 / 60;
        for (let i = 0; i < nb; i++) { let o = 0, k = 0, c2 = 0; for (let q = Math.floor(m0 + i * per); q < Math.min(MIN, Math.max(Math.floor(m0 + i * per) + 1, Math.floor(m0 + (i + 1) * per))); q++) { o += on1[q]; k += kill1[q]; c2++; } o = c2 ? o / c2 : 0; const bx = Math.round(a + i * 4), bh = o ? Math.max(2, Math.round(o * 2.3)) : 1;
          x.fillStyle = playedNow ? rgba(COL.drop, .95) : rgba(COL.muted, .38); x.fillRect(bx, base - bh, 3, bh); if (k) { x.fillStyle = rgba(COL.blood, playedNow ? 1 : .6); for (let q = 0; q < Math.min(3, k); q++) x.fillRect(bx, base + 2 + q * 4, 3, 3); } } } return c; }; bars = [make(false), make(true)]; }
  function sizeLine() { LW = line.clientWidth; if (!LW) return; lcv.width = Math.round(LW * dpr); lcv.height = LH * dpr; bars = null; marks.textContent = ''; const put = []; [...MO].sort((a, b) => b.pri - a.pri).forEach(q => { const x = xOf(q.u); if (put.some(p => Math.abs(p - x) < 20)) return; put.push(x); const s = h('span'); s.style.left = clamp(x, 8, LW - 8) + 'px'; s.appendChild(icon(q.icon)); marks.appendChild(s); }); drawLine(); }
  let lineAt = -1; function drawLine() { if (!LW || !COL.f) return; const X = clamp(xOf(u), 1, LW - 1), at = Math.round(X * dpr); if (bars && at === lineAt) return; lineAt = at; if (!bars) drawBars(); lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, lcv.width, lcv.height); const c = Math.round(X * dpr); lx.drawImage(bars[0], 0, 0); lx.clearRect(0, 0, c, lcv.height); if (c > 0) lx.drawImage(bars[1], 0, 0, c, lcv.height, 0, 0, c, lcv.height); lx.scale(dpr, dpr); lx.fillStyle = rgba(COL.text, 1); lx.fillRect(Math.round(X) - 1, 20, 2, LH - 20); lx.fillRect(Math.round(X) - 4, 18, 8, 5); }
  const nearMoment = x => { let b = null, d = 11; for (const q of MO) { const e = Math.abs(xOf(q.u) - x); if (e < d) { d = e; b = q; } } return b; };
  let drag = null; const lineX = e => e.clientX - line.getBoundingClientRect().left;
  line.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, on: e.pointerType !== 'touch' }; line.setPointerCapture(e.pointerId); if (drag.on) scrub(lineX(e)); });
  line.addEventListener('pointermove', e => { const x = lineX(e); if (drag) { if (!drag.on && Math.abs(e.clientX - drag.x) > 6) drag.on = true; if (drag.on && (drag.moved || Math.abs(e.clientX - drag.x) > 3)) { drag.moved = true; scrub(x); } return; } if (e.pointerType === 'touch') return; const q = nearMoment(x), t = tOf(uAt(x)); tip.textContent = q ? RES.clock(q.t) + ', ' + q.title : RES.clock(t); tip.hidden = false; tip.style.left = clamp(x, tip.offsetWidth / 2, LW - tip.offsetWidth / 2) + 'px'; });
  line.addEventListener('pointerup', e => { if (!drag) return; const mv = drag.moved, x = lineX(e); drag = null; if (!mv) { const q = nearMoment(x); if (q) moment(q); else scrub(x); } }); line.addEventListener('pointercancel', () => { drag = null; }); line.addEventListener('pointerleave', () => { tip.hidden = true; });
  function scrub(x) { touched = true; if (cam === 'spot') whole(); seek(uAt(x)); }
  line.addEventListener('keydown', e => { const s = { ArrowRight: 300, ArrowUp: 300, ArrowLeft: -300, ArrowDown: -300, PageUp: 1800, PageDown: -1800 }[e.key]; if (s) { e.preventDefault(); touched = true; seek(clamp(u + s, 0, U)); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); touched = true; seek(e.key === 'Home' ? 0 : U); } else if (e.key === ' ') { e.preventDefault(); toggle(); } });

  /* ---------- controls ---------- */
  const PLAY = svg('<path d="M7 4.5v15l12-7.5z"/>', 1), PAUSE = svg('<path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/>', 1);
  let playing = false, touched = false, speed = 0, hold = 0, vis = false;
  const playB = btn('icon rp-play', PLAY, 'Reproducir', () => toggle()), prevB = btn('icon', svg('<path d="M18 5v14L8 12zM5 5h2.4v14H5z"/>', 1), 'Suceso anterior', () => step(-1)), nextB = btn('icon', svg('<path d="M6 5v14l10-7zM16.6 5H19v14h-2.4z"/>', 1), 'Suceso siguiente', () => step(1));
  const sp = h('div', 'rp-speed'); sp.setAttribute('role', 'group'); sp.setAttribute('aria-label', 'Velocidad'); const spB = [[0, 'Auto', 'Automática: las tres noches en 90 segundos'], [60, '1 min/s', '1 minuto por segundo'], [300, '5 min/s', '5 minutos por segundo'], [1200, '20 min/s', '20 minutos por segundo']].map(([s, t, l]) => { const b = btn('', t, l, () => { speed = s; spB.forEach(q => q.setAttribute('aria-pressed', q === b)); if (!playing) toggle(true); }); b.setAttribute('aria-pressed', s === 0); sp.appendChild(b); return b; });
  const trB = btn('', 'Rastros', '', () => { trails = !trails; trB.setAttribute('aria-pressed', trails); kick(); }); trB.setAttribute('aria-pressed', true);
  nameB = btn('', 'Nombres', '', () => { namesSet = true; names = !names; nameB.setAttribute('aria-pressed', names); kick(); }); nameB.setAttribute('aria-pressed', false);
  const tp = h('div', 'rp-tp'), tg = h('div', 'rp-tg'); tp.append(prevB, playB, nextB); tg.append(trB, nameB); ctl.append(tp, sp, tg);
  function toggle(on) { touched = true; const p = on == null ? !playing : on; if (p && u >= U) { seek(0, true); hold = 1.5; } setPlay(p); }
  let steps = 0; function setPlay(p) { playing = p; clearInterval(steps); if (p && still()) { showCard(null); steps = setInterval(() => { if (!vis) return; if (u >= U) return setPlay(false); seek(u + (speed || (cam === 'all' ? 600 : 120)), true); if (u >= U) setPlay(false); }, 1000); } playB.innerHTML = p ? PAUSE : PLAY; playB.setAttribute('aria-label', p ? 'Pausar' : 'Reproducir'); if (p) kick(); }

  /* ---------- moments ---------- */
  const moB = MO.map(q => { const b = h('button', 'rp-mo'); b.type = 'button'; b.append(icon(q.icon), h('span', null, '<b>' + esc(q.title) + '</b><i>Noche ' + RES.night(q.t) + ', ' + RES.clock(q.t) + '</i>')); b.addEventListener('click', () => moment(q)); moms.appendChild(b); return b; });
  function moment(q) { touched = true; follow(-1, true); if (!inView()) toMap(); fx = 80; seek(Math.max(NG[nightAt(q.u)].u0, q.u - (q.lead || 100)), true); spot = q; setCam('spot'); flyTo(q.x, q.z, 300); caption(q, true); if (!still()) setPlay(true); }
  let capQ = null, capT = 0; function caption(q, keep) { if (capQ === q) return; capQ = q; if (!q) { cap.classList.remove('on'); return; } cap.innerHTML = '<b>' + esc(q.title) + '</b><span>' + esc(q.text) + '</span>'; cap.classList.add('on'); capT = keep ? 1e9 : 3.6; const b = moB[MO.indexOf(q)]; if (b) moms.scrollTo({ left: b.offsetLeft - moms.clientWidth / 2 + b.offsetWidth / 2, behavior: still() ? 'auto' : 'smooth' }); }
  const inView = () => { const r = m.el.getBoundingClientRect(); return r.top > 0 && r.top < innerHeight * .55; }, toMap = () => scrollTo({ top: scrollY + now.getBoundingClientRect().top - 72, behavior: still() ? 'auto' : 'smooth' });

  /* ---------- the feed ---------- */
  let all = false, FE = [], FT = [], fi = -1; const list = h('div', 'rp-list'), fh = h('div', 'rp-fh', '<h3>Lo que pasa</h3>'), fB = btn('', 'Ver también mobs y llegadas', '', () => { all = !all; fB.setAttribute('aria-pressed', all); filter(); }); fB.setAttribute('aria-pressed', false); fh.appendChild(fB); feed.append(fh, list);
  function filter() { FE = all ? E : E.filter(e => e[1] !== 'd' && e[1] !== 'n'); FT = FE.map(e => e[0]); fi = -2; feedTo(); }
  function row(e) { const f = fact(e), b = h('button', 'rp-row' + ('rmSloZ'.includes(e[1]) ? ' hi' : '')); b.type = 'button'; b.append(h('time', null, RES.clock(e[0])), f[0] ? icon(f[0]) : RES.head(NM[f[2]], 16), h('span', null, f[1])); b.addEventListener('click', () => { touched = true; const p = place(e); follow(-1, true); fx = 80; setPlay(false); seek(uOf(e[0])); T = e[0] + 18; if (p) { spot = { u: uOf(e[0]), t: e[0], to: e[0] + 60 }; setCam('spot'); flyTo(p[0], p[1], 260); } if (!inView()) toMap(); kick(); }); return b; }
  function feedTo() { const n = last(FT, T); if (n === fi) return; const MAX = 16, add = n - fi; if (fi < -1 || add < 0 || add > 6) { list.textContent = ''; for (let i = n; i > n - MAX && i >= 0; i--) list.appendChild(row(FE[i])); if (n < 0) list.appendChild(h('p', 'muted', 'Todavía no ha pasado nada.')); }
    else { if (fi < 0) list.textContent = ''; const a = list.offsetHeight ? 1 : 0; let hh = 0; for (let i = fi + 1; i <= n; i++) { const r = row(FE[i]); list.prepend(r); if (a && !still()) { r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); hh += r.offsetHeight; } } while (list.childElementCount > MAX) list.lastChild.remove(); if (hh) list.animate([{ transform: 'translateY(' + -hh + 'px)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' }); }
    fi = n; }
  function step(d) { touched = true; setPlay(false); const n = last(FT, T); let i = d > 0 ? n + 1 : n; if (d < 0) while (i >= 0 && T - FT[i] < 25) i--; if (i < 0 || i >= FE.length) { seek(d < 0 ? 0 : U); return; } fx = Math.min(fx, 80); seek(uOf(FT[i]), true); T = Math.min(FT[i] + 18, tOf(U)); const p = place(FE[i]); if (cam === 'spot' && p) { spot = { t: FT[i], to: FT[i] + 60 }; flyTo(p[0], p[1], 260); } caption(null); kick(); }

  /* ---------- the people ---------- */
  const pb = []; { const G = [...C.factions.map(f => [f.name, f.members]), [null, NM.filter(n => !RES.faction(n))]]; for (const [f, ms] of G) { const g = h('div', 'rp-g'); g.style.setProperty('--fc', RES.facVar(f)); g.appendChild(h('span', 'rp-gn', f ? esc(f) : 'Sin facción')); const r = h('div', 'rp-gr'); for (const n of ms) { const i = NM.indexOf(n); if (i < 0) continue; const b = h('button', 'rp-p'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.append(RES.head(n, 32), h('span', null, esc(n))); b.setAttribute('aria-label', 'Seguir a ' + n); b.addEventListener('click', () => { touched = true; const on = fol !== i; follow(on ? i : -1); if (on) { if (!inView()) toMap(); if (!playing && !still()) toggle(true); } else whole(); }); pb[i] = b; r.appendChild(b); } g.appendChild(r); ppl.appendChild(g); } }
  const pst = new Int8Array(N).fill(-1); let moOn = -1; function people() { let mi = capQ ? MO.indexOf(capQ) : -1; if (!capQ) for (let i = 0; i < MO.length; i++) if (MO[i].t <= T && (mi < 0 || MO[i].t >= MO[mi].t)) mi = i; if (mi !== moOn) { if (moOn >= 0) moB[moOn].classList.remove('on'); if (mi >= 0) moB[mi].classList.add('on'); moOn = mi; }
    for (let i = 0; i < N; i++) if (pst[i] !== st[i]) { pst[i] = st[i]; pb[i].classList.toggle('on', st[i] === 1); pb[i].classList.toggle('sh', st[i] === 2); } }
  function follow(i, quiet) { if (i === fol) return; fol = i; pb.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); chipE = -9; if (i < 0) { chip.hidden = true; if (!quiet) setCam('free'); kick(); return; }
    chip.hidden = false; chip.textContent = ''; const x = btn('icon', svg('<path d="M6 6l12 12M18 6L6 18"/>'), 'Dejar de seguir', () => { follow(-1); whole(); }); chip.append(RES.who(NM[i], 24), h('span', 'rp-cs'), x); chip.querySelector('.res-who').setAttribute('aria-label', 'Ver la ficha de ' + NM[i]); folK = Math.min(v.w, v.h) / 480; spot = null; caption(null); setCam('follow'); kick(); }
  let chipE = -9, chipS = -1; function chipText() { if (fol < 0) return; const n = last(ET, T); if (n === chipE && st[fol] === chipS) return; chipE = n; chipS = st[fol]; let k = 0, d = 0; for (let j = 0; j <= n; j++) { const e = E[j]; if ((e[1] === 'k' || e[1] === 'z') && e[2] === fol) k++; if (e[1] === 'k' && e[3] === fol || e[1] === 'd' && e[2] === fol) d++; }
    const seenYet = P[fol].n && P[fol].t[0] <= T; chip.querySelector('.rp-cs').textContent = !seenYet ? 'Aún no ha llegado' : (k === 1 ? '1 kill' : k + ' kills') + ', ' + (d === 1 ? '1 muerte' : d + ' muertes') + (chipS === 2 ? '. Desconectado' : ''); }

  /* ---------- the loop ---------- */
  function hud() { const t = T, c = RES.clock(t), i = nightAt(u); if (clockEl.textContent !== c) { clockEl.textContent = c; line.setAttribute('aria-valuenow', Math.round(u / 60)); line.setAttribute('aria-valuetext', 'Noche ' + NG[i].day + ', ' + c); } const n = 'Noche ' + NG[i].day; if (nightEl.textContent !== n) nightEl.textContent = n; const o = on1[Math.min(MIN - 1, Math.floor(u / 60))], s = o === 1 ? '1 conectado' : o + ' conectados'; if (onEl.textContent !== s) onEl.textContent = s; }
  let cardN = null; function showCard(k) { if (cardN === k) return; cardN = k; if (k === null) { card.classList.remove('on'); return; } if (k === 'fin') { card.innerHTML = '<b>Fin</b><span>Ganó ' + fac(C.winner.faction) + '</span>'; card.appendChild(btn('primary', 'Ver otra vez', '', () => toggle(true))); }
    else { const n = NG[k]; card.innerHTML = '<b>Noche ' + n.day + '</b><span>' + new Date(n.date + 'T12:00:00Z').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '') + '</span>'; } card.classList.toggle('fin', k === 'fin'); card.classList.add('on'); }
  function seek(q, quiet) { u = clamp(q, 0, U); T = tOf(u); hold = 0; showCard(u >= U ? 'fin' : null); settle = 1.2; if (!quiet) caption(null); if (cam !== 'spot') capT = 0; kick(); }
  const auto = () => { if (cam === 'spot' && spot) return 75; if (cam === 'follow') return st[fol] === 1 ? 130 : st[fol] === 2 || !P[fol].n || P[fol].t[0] > T ? 1500 : 130; return pace[Math.min(MIN - 1, Math.floor(u / 60))]; };
  let raf = 0, lt = 0, sp1 = 0; function kick() { settle = Math.max(settle, .5); if (!raf) { lt = 0; raf = requestAnimationFrame(frame); } }
  function frame(ts) { raf = 0; const go = playing && vis && !still(); if (go || settle > 0) raf = requestAnimationFrame(frame); const real = lt ? ts - lt : 16; dt = lt ? Math.min(.05, real / 1000) : 1 / 60; lt = ts;
    /* a phone that can't keep up draws the heads at a lower resolution */ if (go && real < 400) { slow += (real - slow) * .02; if (slow > 27 && dpr > 1 && less > .5) { less -= .25; slow = 16; size(); colours(); LW = 0; sizeLine(); } } settle = Math.max(0, settle - dt);
    if (go) { if (hold > 0) { hold -= dt; if (hold <= 0) showCard(null); } else { const want = speed || auto(); sp1 = sp1 ? sp1 + (want - sp1) * (1 - Math.exp(-dt * 5)) : want; fx = sp1; const a = nightAt(u), nu = Math.min(U, u + sp1 * dt); u = nu; T = tOf(u); if (nightAt(u) !== a && u < U) { u = NG[nightAt(u)].u0; T = tOf(u); hold = 1.5; showCard(nightAt(u)); }
        if (u >= U) { setPlay(false); showCard('fin'); caption(null); settle = 1.2; }
        if (cam === 'spot' && spot && T > spot.to + 30 && !speed) { whole(); capT = 1.5; }
        if (cam !== 'spot') { const q = MO.find(q => u >= q.u && u < q.u + sp1 * .5); if (q && q !== capQ && cam === 'all') caption(q); } } }
    if (capQ && (capT -= go || !playing ? dt : 0) <= 0) caption(null);
    states(T); let moved = false;
    if (cam === 'follow' && fol >= 0) { const tx = edge(wx[fol], v.w, folK || v.k), tz = edge(wz[fol], v.h, folK || v.k), far = Math.hypot(tx - v.cx, tz - v.cz) * v.k, f = 1 - Math.exp(-dt * (far > 500 ? 5 : 8)); if (st[fol]) { const dx = tx - v.cx, dz = tz - v.cz; if (Math.abs(dx) + Math.abs(dz) > .05) { v.cx += still() ? dx : dx * f; v.cz += still() ? dz : dz * f; moved = true; settle = Math.max(settle, .1); } } if (folK) { const d = Math.log(folK / v.k); if (Math.abs(d) > .002) { v.k *= Math.exp(still() ? d : d * (1 - Math.exp(-dt * 4))); moved = true; settle = Math.max(settle, .1); } else folK = 0; } }
    if (moved) m.redraw(); else draw(); drawLine(); hud(); feedTo(); people(); chipText(); }

  function tap(x, z, X, Y) { let b = -1, d = 24; for (let i = 0; i < N; i++) if (st[i]) { const e = Math.hypot(px[i] + ox[i] - X, py[i] + oy[i] - Y); if (e < d) { d = e; b = i; } } if (b >= 0) { touched = true; follow(b === fol ? -1 : b); if (fol < 0) whole(); else if (!playing && !still()) toggle(true); return; }
    let q = null; d = 14; for (let i = last(MT, T); i >= 0; i--) { const e = Math.hypot(v.X(MX[i][0]) - X, v.Z(MX[i][1]) - Y); if (e < d) { d = e; q = MARK[i]; } } if (q) { capQ = null; cap.innerHTML = '<b>Noche ' + RES.night(q[0]) + ', ' + RES.clock(q[0]) + '</b><span>' + fact(q)[1] + '</span>'; cap.classList.add('on'); capQ = q; capT = 4; kick(); } }

  colours(); filter(); size(); sizeLine(); states(0); hud(); showCard(0); hold = 1.5;
  document.addEventListener('auy:theme', () => { colours(); drawLine(); kick(); });
  new ResizeObserver(() => { size(); }).observe(m.el); new ResizeObserver(() => { if (line.clientWidth !== LW) sizeLine(); }).observe(line);
  document.fonts && document.fonts.ready.then(() => { labels = {}; for (const k in mini) delete mini[k]; kick(); });
  RES.visible(m.el, on => { vis = on; if (on) kick(); });
  const first = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { first.disconnect(); if (!touched && !still()) setPlay(true); else if (still()) { showCard(null); hold = 0; } } }, { threshold: .4 }); first.observe(m.el);
  kick();
} });
