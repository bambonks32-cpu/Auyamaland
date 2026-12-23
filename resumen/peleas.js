/* Las peleas: eight fights played again where they happened. data/season3/peleas.json lists them; data/season3/peleas/<id>.json holds
   one: its ground (a voxel.js volume), every fighter's steps ten times a second, the blows, the camera. The page only plays them back:
   everything is worked out from the scene's clock, so the line of time can be dragged either way. Without WebGL 2 the same steps are
   drawn from above on the season's map. */
RES.part('peleas', { async mount(el, RES) {
  'use strict';
  const h = RES.h, esc = RES.esc, HZ = 10, SKY = 1.41, FAR = 26;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * k * (k * (k * 6 - 15) + 10);
  /* what is told of each one; the numbers are the log's */
  const TXT = {
    lago: { t: 'Siete muertes en el lago', p: ['ErSebaz mató a cntaodpana a unos cien bloques de la base de R67. Minuto y medio después JuAndres08 mató a ELCHICHERO en el agua y se puso su casco. Nueve segundos más tarde murió con él puesto: ErSebaz venía detrás.', 'JuAndres08 volvió cuatro veces más y murió las cuatro. En la última llevaba una azada de piedra.'] },
    base: { t: 'R67 contra R67', p: ['Once muertes en quince minutos, todas entre miembros de la misma facción y dentro de su propia base. prepuman666 murió siete veces y Erg0i cuatro.', 'ELCHICHERO aprovechó dos. ErSebaz andaba por ahí todo el rato y no mató a nadie.'] },
    escondite: { t: 'Tres sombras en un hueco', p: ['Cuatro minutos después de matarse entre ellos, los de R67 fueron saliendo del juego en el mismo hueco de su base. Quien se desconecta deja su sombra parada ahí, con todo encima.', 'Erg0i volvió a entrar y mató a cntaodpana, que había dado con el hueco. JuAndres08 llegó unos segundos después: Erg0i y las tres sombras cayeron en 71 segundos.'] },
    airdrop: { t: 'El airdrop de las 10', p: ['R67 esperaba en lo alto del risco. mojonpei mató a dos con el arco en seis segundos y JuAndres08 alcanzó al tercero.', 'curry414 murió dos veces ahí mismo y una más ya desconectado. Al final cntaodpana mató a JuAndres08, de su propia facción, que cargaba 29 diamantes y 376 lingotes de hierro.'] },
    mesa: { t: 'Siete veces el mismo', p: ['Erg0i mató a prepuman666 siete veces en media hora, junto a la mesa de encantar de la isla. Los dos eran de R67.', 'ZekyMC estuvo parado a unos pasos en casi todas.'] },
    pacto: { t: 'Cuatro muertes en 43 segundos', p: ['mojonpei mató a prepuman666 y veinte segundos después le pegó a cntaodpana. Los unía el Pacto de sangre, que se rompe si uno golpea al otro. Se rompió, y un segundo más tarde ZekyMC mató a cntaodpana.', 'ErSebaz mató a mojonpei y ZekyMC a JuAndres08. En el suelo quedaron dos reliquias: el Berserker y el Pacto de sangre.'] },
    huida: { t: 'Once muertes en doce minutos', p: ['JuAndres08 volvió una y otra vez, casi siempre sin nada encima. ZekyMC lo mató cinco veces, una con tablas de abeto en la mano. Erg0i cuatro, ELCHICHERO una y un monstruo otra.', 'Solo en la tercera llevaba más de dos cosas: lo que acababa de sacarle a la sombra de prepuman666.'] },
    hacha: { t: 'Un hacha de piedra', p: ['saurio0818 llevaba 18 minutos en R67 cuando mató a cuatro de su facción en 46 segundos, con un hacha de piedra. A prepuman666 ya lo había matado antes, con el diamante completo puesto.', 'Casi nadie llevaba nada, menos ZekyMC: 52 niveles y 28 manzanas doradas. Los cuatro se fueron del juego en menos de un minuto.', 'saurio0818 también salió. SrGuasacaca le sacó 27 manzanas doradas a su sombra, JuAndres08 le sacó 10 lingotes de hierro, y después SrGuasacaca la mató.'] }
  };
  const secs = t => { const c = RES.clock(t), s = String(Math.floor(((t % 60) + 60) % 60)).padStart(2, '0'); return c.replace(/(am|pm)$/, ':' + s + '$1'); };
  const wid = w => !w ? null : w.includes(':') ? w : 'minecraft:' + w;
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

  const [index] = await Promise.all([RES.data('peleas'), UI.langReady]);
  const F = index.fights.filter(f => TXT[f.id]); if (!F.length) { el.innerHTML = '<p class="muted">Las peleas no están publicadas todavía.</p>'; return; }

  /* ---------- the page ---------- */
  const SVG = { play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', again: '<path d="M12 5V1.8L6.6 6.2 12 10.6V7.2a5.4 5.4 0 1 1-5.4 5.4H4.4A7.6 7.6 0 1 0 12 5z"/>', prev: '<path d="M6 5h2.4v14H6zM19 5v14L9 12z"/>', next: '<path d="M15.6 5H18v14h-2.4zM5 5l10 7-10 7z"/>', cam: '<path d="M4 7h10v3l5-3v10l-5-3v3H4z"/>' };
  const svg = k => '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SVG[k] + '</svg>';
  const root = h('div', 'pl'); el.appendChild(root);
  const rail = h('div', 'pl-rail'); rail.setAttribute('role', 'tablist'); rail.setAttribute('aria-label', 'Peleas');
  const stage = h('div', 'pl-stage'), view = h('div', 'pl-view'), over = h('div', 'pl-over');
  const fx = h('canvas', 'pl-fx'); fx.setAttribute('aria-hidden', 'true');
  const now = h('div', 'pl-now'); now.setAttribute('aria-hidden', 'true'); const clk = h('b'), nig = h('span'); now.append(clk, nig);
  const cap = h('div', 'pl-cap'); cap.setAttribute('aria-hidden', 'true');
  const back = h('button', 'btn sm pl-back', svg('cam') + 'Volver a la cámara'); back.type = 'button'; back.hidden = true;
  const start = h('button', 'btn primary pl-start', svg('play') + '<span>Ver la pelea</span>'); start.type = 'button';
  const veil = h('div', 'pl-veil'), shade = h('div', 'pl-shade'); over.append(now, cap); stage.append(view, fx, shade, veil, over, back, start);
  const ctl = h('div', 'pl-ctl');
  const mk = (k, label, cls) => { const b = h('button', 'btn icon ' + (cls || ''), svg(k)); b.type = 'button'; b.setAttribute('aria-label', label); return b; };
  const bPrev = mk('prev', 'Pelea anterior'), bPlay = mk('play', 'Reproducir', 'pl-play'), bNext = mk('next', 'Pelea siguiente'), bSpeed = h('button', 'btn pl-speed', '1x'); bSpeed.type = 'button';
  const line = h('div', 'pl-line'), bar = h('i', 'pl-bar'), fill = h('i', 'pl-fill'), knob = h('i', 'pl-knob'), marks = h('div', 'pl-marks'); line.append(bar, fill, marks, knob);
  line.setAttribute('role', 'slider'); line.tabIndex = 0; line.setAttribute('aria-label', 'Momento de la pelea'); line.setAttribute('aria-valuemin', '0');
  const tim = h('span', 'pl-tim'); tim.setAttribute('aria-hidden', 'true');
  ctl.append(bPrev, bPlay, bNext, line, tim, bSpeed);
  const info = h('div', 'pl-info'), story = h('div', 'pl-story'), list = h('div', 'pl-list'); info.append(story, list);
  const note = h('p', 'pl-note', 'Los lugares, las horas, las armas y los resultados salen del registro del servidor. Los pasos y los golpes entre una muerte y otra están rellenados. El terreno es el de la última noche, y a quien no murió se le ve la armadura solo si quedó anotada.');
  root.append(rail, stage, ctl, info, note);

  /* a small skull, drawn once */
  const SK = ['.######.', '########', '#..##..#', '#..##..#', '########', '.##..##.', '.######.', '.#.##.#.'];
  function inkSkull(c) { const x = c.getContext('2d'); x.clearRect(0, 0, 8, 8); x.fillStyle = 'rgb(' + UI.rgb('--text').join() + ')'; SK.forEach((r, j) => [...r].forEach((v, i) => { if (v === '#') x.fillRect(i, j, 1, 1); })); }
  function skull(size) { const c = document.createElement('canvas'); c.width = c.height = 8; c.className = 'px pl-sk'; c.style.width = c.style.height = size + 'px'; inkSkull(c); c.setAttribute('aria-hidden', 'true'); return c; }

  const tabs = F.map((f, i) => { const b = h('button', 'pl-tab'); b.type = 'button'; b.setAttribute('role', 'tab');
    const s = h('span', 'pl-tm', 'Noche ' + f.night + ', ' + RES.clock(f.t)); const n = h('span', 'pl-tn', esc(TXT[f.id].t)); const k = h('span', 'pl-td'); k.append(skull(12), h('span', null, String(f.marks.length))); k.setAttribute('aria-label', plural(f.marks.length, 'muerte', 'muertes'));
    b.append(n, s, k); b.addEventListener('click', () => pick(i, true)); rail.appendChild(b); return b; });
  rail.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); pick((cur + d + F.length) % F.length); tabs[cur].focus(); });

  /* ---------- the armour somebody wore, painted on the outer layer of their skin ---------- */
  const pics = {}; const pic = src => pics[src] || (pics[src] = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }));
  let slims = null; const slimOf = n => (slims || (slims = RES.data('skins/skins').catch(() => ({})))).then(s => !!(s[n] && s[n].slim));
  const layer = (piece, n) => { const m = /^(diamond|iron|nightstalker)_/.exec(piece || ''); return m ? pic('data/season3/peleas/' + m[1] + '_layer_' + n + '.png') : Promise.resolve(null); };
  /* one box of the texture (w x h x d, its corner at u, v) onto another; to 3 pixels wide for thin arms, or mirrored for the left limbs */
  function box(x, im, su, sv, du, dv, w, H, d, dw, flip) { const sx = [d, d + w, 0, d, d + w, d * 2 + w], sy = [0, 0, d, d, d, d], sw = [w, w, d, w, d, w], sh = [d, d, H, H, H, H], dx = [d, d + dw, 0, d, d + dw, d * 2 + dw], ow = [dw, dw, d, dw, d, dw];
    for (let i = 0; i < 6; i++) { const j = flip ? (i === 2 ? 4 : i === 4 ? 2 : i) : i; x.save(); x.translate(du + dx[i], dv + sy[i]); if (flip) { x.translate(ow[i], 0); x.scale(-1, 1); } x.drawImage(im, su + sx[j], sv + sy[j], sw[j], sh[j], 0, 0, ow[i], sh[i]); x.restore(); } }
  const looks = {};
  function look(name, gear, shadow) { const key = name + '|' + (gear || '') + '|' + (shadow ? 1 : 0); return looks[key] || (looks[key] = (async () => { const [im, slim] = await Promise.all([shadow ? pic('textures/shadow-skin.png').then(i => i || RES.skin(name)) : RES.skin(name), shadow ? false : slimOf(name)]);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0);
    if (im.height === 32) { box(x, im, 40, 16, 32, 48, 4, 12, 4, 4, true); box(x, im, 0, 16, 16, 48, 4, 12, 4, 4, true); }
    const [he, ch, le, bo] = (gear || ',,,').split(','); const [h1, c1, l2, b1] = await Promise.all([layer(he, 1), layer(ch, 1), layer(le, 2), layer(bo, 1)]); const aw = slim ? 3 : 4;
    if (h1) { x.clearRect(32, 0, 32, 16); x.drawImage(h1, 0, 0, 32, 16, 32, 0, 32, 16); }
    if (l2 || c1) x.clearRect(16, 32, 24, 16); if (l2) x.drawImage(l2, 16, 16, 24, 16, 16, 32, 24, 16);
    if (c1) { x.drawImage(c1, 16, 16, 24, 16, 16, 32, 24, 16); x.clearRect(40, 32, 16, 16); x.clearRect(48, 48, 16, 16); box(x, c1, 40, 16, 40, 32, 4, 12, 4, aw); box(x, c1, 40, 16, 48, 48, 4, 12, 4, aw, true); }
    if (l2 || b1) { x.clearRect(0, 32, 16, 16); x.clearRect(0, 48, 16, 16); } for (const b of [l2, b1]) if (b) { box(x, b, 0, 16, 0, 32, 4, 12, 4, 4); box(x, b, 0, 16, 0, 48, 4, 12, 4, 4, true); }
    if (shadow) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(9,7,11,.62)'; x.fillRect(0, 0, 64, 64); }
    return { canvas: c, slim }; })()); }
  /* the skull a death leaves on the ground: a head and nothing under it */
  let boneSkin = null; const bone = () => boneSkin || (boneSkin = pic('data/season3/peleas/skeleton.png').then(i => { const c = document.createElement('canvas'); c.width = c.height = 64; if (i) { const x = c.getContext('2d'); x.drawImage(i, 0, 0, 32, 16, 0, 0, 32, 16); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .7; x.drawImage(i, 0, 0, 32, 16, 0, 0, 32, 16); } return c; }));

  /* ---------- a fight, unpacked ---------- */
  const undelta = (a, k) => { const r = new Float32Array(a.length); let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; r[i] = s / k; } return r; };
  function unpack(d) { if (d.ok) return d; d.ok = true; d.list = [];
    for (const key in d.actors) { const a = d.actors[key]; a.key = key; d.list.push(a); for (const i in a.segs) { const e = a.segs[i]; e.X = undelta(e.x, 50); e.Y = undelta(e.y, 50); e.Z = undelta(e.z, 50); e.W = undelta(e.w, 1); e.P = e.p ? undelta(e.p, 1) : null; e.D = new Float32Array(e.X.length); for (let k = 1; k < e.X.length; k++) { const q = Math.hypot(e.X[k] - e.X[k - 1], e.Z[k] - e.Z[k - 1]); e.D[k] = e.D[k - 1] + (q > 1.2 ? 0 : q); } } }
    d.cams = d.cam.map(c => c.map((a, i) => undelta(a, i < 2 ? 10 : 50))); return d; }
  /* which stretch the scene is in, and how far through the jump to the next one */
  function place(d, t) { const S = d.segs; for (let i = 0; i < S.length; i++) { if (t <= S[i].s[1] || i === S.length - 1) { if (t >= S[i].s[0] || i === 0) return { i, u: clamp(t, S[i].s[0], S[i].s[1]), j: 0 }; const a = S[i - 1].s[1], b = S[i].s[0]; return { i: i - 1, u: a, j: (t - a) / (b - a), n: i }; } } }
  function real(d, t) { const p = place(d, t), S = d.segs; if (!p.j) return S[p.i].r[0] + (p.u - S[p.i].s[0]); return lerp(S[p.i].r[1], S[p.n].r[0], ease(p.j)); }
  const cub = (a, i, k) => { const n = a.length - 1, p1 = a[Math.min(n, i)], p2 = a[Math.min(n, i + 1)], p0 = i > 0 ? a[i - 1] : p1, p3 = a[Math.min(n, i + 2)]; const m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * p1 + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * p2 + (k3 - k2) * m2; };
  /* where somebody is at scene time t of stretch i: null when they are not in it */
  function pose(a, i, t, d) { const e = a.segs[i]; if (!e) return null; const n = e.X.length; let f = (t - d.segs[i].s[0]) * HZ - e.f; if (f < -.5 && !a.shadow) return null; if (!a.shadow && e.die === undefined && f > n + .5) return null; f = clamp(f, 0, n - 1); const k = Math.floor(f), q = f - k;
    const y0 = e.Y[k], y1 = e.Y[Math.min(n - 1, k + 1)]; const r = { e, x: cub(e.X, k, q), z: cub(e.Z, k, q), y: clamp(cub(e.Y, k, q), Math.min(y0, y1) - .02, Math.max(y0, y1) + .06), yaw: lerp(e.W[k], e.W[Math.min(n - 1, k + 1)], q), pitch: e.P ? lerp(e.P[k], e.P[Math.min(n - 1, k + 1)], q) : 0, dist: lerp(e.D[k], e.D[Math.min(n - 1, k + 1)], q) };
    r.sp = k < n - 1 ? (e.D[k + 1] - e.D[k]) * HZ : 0; r.fallen = e.die !== undefined ? clamp((t - e.die) / .55, 0, 1) : 0; r.gone = e.die !== undefined && t > e.die + .95; if (e.die !== undefined && t > e.die) r.sp = 0;
    r.swing = 0; if (e.sw) for (const s of e.sw) if (t >= s && t < s + .3) r.swing = (t - s) / .3; r.hurt = 0; if (e.hu) for (const s of e.hu) if (t >= s && t < s + .45) r.hurt = Math.max(r.hurt, 1 - (t - s) / .45); if (r.fallen > 0) r.hurt = Math.max(r.hurt, .75);
    r.guard = 0; if (e.gd) for (const [p, q2] of e.gd) if (t >= p - .1 && t <= q2 + .1) r.guard = 1; r.item = null; if (e.it) for (const [s, v] of e.it) if (t >= s - .01) r.item = v;
    r.aim = 0; if (r.item && /bow$/.test(r.item)) { r.aim = .12; for (const s of d.ev) if (s[1] === 'arrow' && s[2] === a.n && t > s[0] - 1.05 && t < s[0] + .3) r.aim = Math.max(r.aim, t < s[0] ? clamp((t - s[0] + 1.05) / .45, 0, 1) : 1 - (t - s[0]) / .3); } return r; }

  /* ---------- playing ---------- */
  const v = window.WebGL2RenderingContext && !/[?&]plano/.test(location.search) ? await RES.script('resumen/voxel.js').then(() => RES.voxel(view, { height: 'fill', orbit: true, idle: false, label: 'La pelea en 3D' })).catch(() => null) : null;
  let flat = !v || v.ok === false, bm = null, cur = -1, d = null, t = 0, playing = false, speed = 1, seen = false, free = false, evAt = 0, raf = 0, last = 0, turn = 0, folk = {}, skullsUp = [], started = false, lastSeg = -1, drops = [], lit = '';
  const SPEEDS = [1, 2, .5];
  const camAt = (i, u) => { const c = d.cams[i], S = d.segs[i], n = c[0].length; const f = clamp((u - S.s[0]) / Math.max(.01, S.s[1] - S.s[0]), 0, 1) * (n - 1), k = Math.min(n - 1, Math.floor(f)), q = f - k; return c.map(a => cub(a, k, q)); };
  function camera(tt) { const p = place(d, tt); let c = camAt(p.i, p.u); if (p.j) { const e = camAt(p.n, d.segs[p.n].s[0]), k = ease(p.j); const a = wide(p.i, p.u), b = wide(p.n, d.segs[p.n].s[0]); if (leap(p, c, e)) return shake(p.j < .5 ? c : e, tt, p.j < .5 ? a : b); return shake(glide(c, e, k), tt, lerp(a, b, k)); }
    return shake(c, tt, wide(p.i, p.u)); }
  function glide(c, e, k) { const dy = ((e[0] - c[0]) % 360 + 540) % 360 - 180, far = Math.hypot(e[3] - c[3], e[5] - c[5]), hump = Math.sin(Math.PI * k); return [c[0] + dy * k, lerp(c[1], e[1], k) + hump * Math.min(18, far * .5), lerp(c[2], e[2], k) + hump * Math.min(26, far * .4), lerp(c[3], e[3], k), lerp(c[4], e[4], k), lerp(c[5], e[5], k)]; }
  /* a cut in place of a glide: too far, or something would pass right before the lens on the way */
  const RD = Math.PI / 180, eyeOf = c => [c[3] + Math.sin(c[0] * RD) * Math.cos(c[1] * RD) * c[2], c[4] + Math.sin(c[1] * RD) * c[2], c[5] + Math.cos(c[0] * RD) * Math.cos(c[1] * RD) * c[2]];
  const thick = (x, y, z) => { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); return v.solid(x, y, z) || /slab|stairs|leaves|_wall|trapdoor|lantern|bookshelf/.test(v.get(x, y, z)); };
  function shut(c, D) { const e = eyeOf([c[0], c[1], D, c[3], c[4], c[5]]), f = [(c[3] - e[0]) / D, (c[4] - e[1]) / D, (c[5] - e[2]) / D], r = [Math.cos(c[0] * RD), -Math.sin(c[0] * RD)]; let hit = 0; for (const s of [0, .9, 1.8]) for (const u of [-.5, 0, .5]) for (const w of [-.3, .1, .3]) if (thick(e[0] + (f[0] + r[0] * u) * s, e[1] + (f[1] + w) * s, e[2] + (f[2] + r[1] * u) * s)) hit++; return hit > 2; }
  function walled(p, a, b) { const m = d.cuts || (d.cuts = {}); if (flat || !v.solid) return false; if (m[p.i] !== undefined) return m[p.i]; let hit = false; for (let n = 0; n <= 30 && !hit; n++) { const c = glide(a, b, ease(n / 30)); hit = shut(c, c[2] * wide(p.i, 1)); } return m[p.i] = hit; }
  /* on a tall screen the camera stands farther back, as far as the blocks behind it let it */
  function wide(i, u) { const full = clamp(1.5 / (view.clientWidth / Math.max(1, view.clientHeight)), 1, 1.45); if (full === 1 || flat || !v.solid) return full; if (d.full !== full) { d.full = full; d.wides = {}; d.cuts = null; }
    const W = d.wides[i] || (d.wides[i] = (() => { const c = d.cams[i], S = d.segs[i], n = c[0].length, raw = []; for (let k = 0; k < n; k++) { const q = camAt(i, S.s[0] + (S.s[1] - S.s[0]) * k / Math.max(1, n - 1)), at = [q[3], q[4], q[5]], e = eyeOf(q); let free = 1; for (let s = 1; s <= full; s += .3 / q[2]) { if (thick(at[0] + (e[0] - at[0]) * s, at[1] + (e[1] - at[1]) * s, at[2] + (e[2] - at[2]) * s)) break; free = s; } let m = Math.min(full, free); while (m > 1 && shut(q, q[2] * m)) m -= .05; raw.push(Math.max(1, m)); }
      const low = raw.map((_, k) => Math.min(...raw.slice(Math.max(0, k - 2), k + 3))); return low.map((_, k) => { const s = low.slice(Math.max(0, k - 2), k + 3); return s.reduce((a, b) => a + b) / s.length; }); })()); const S = d.segs[i], f = clamp((u - S.s[0]) / Math.max(.01, S.s[1] - S.s[0]), 0, 1) * (W.length - 1), k = Math.floor(f); return lerp(W[k], W[Math.min(W.length - 1, k + 1)], f - k); }
  const leap = (p, a, b) => RES.still() || Math.hypot(b[3] - a[3], b[5] - a[5]) > FAR || walled(p, a, b);
  function shake(c, tt, m) { c = c.slice(); if (!RES.still()) { c[0] += Math.sin(tt * .83) * .5 + Math.sin(tt * 2.1 + 1) * .16; c[1] += Math.sin(tt * .71 + 2) * .35 + Math.sin(tt * 1.7) * .12; }
    c[2] *= m; return c; }

  /* what fell off somebody: the best of what they carried, thrown out of the body as the game does */
  const hash = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  function setDrops() { drops = []; d.deaths.forEach((q, i) => { const L = q.loot.slice(0, 7); const p = q.p.map(c => c / 50); const seg = place(d, q.s).i; L.forEach((it, k) => { const an = hash(i, k) * 6.283, sp = 1.1 + hash(k, i + 9) * 1.5; const q2 = {}; ITEMS.bitmap(it.id, {}, 2).then(b => { q2.ic = b; if (!playing) draw(false); }).catch(() => {}); drops.push(Object.assign(q2, { s: q.s + .06 * k, end: d.segs[seg].s[1], x: p[0], y: p[1] + 1, z: p[2], vx: Math.cos(an) * sp, vz: Math.sin(an) * sp, vy: 3.2 + hash(i + 3, k) * 1.6, g: null, ph: hash(k, i) * 6 })); }); }); }
  let dip = 0, fw = 0, fh = 0, fr = 1; function sizeFx() { fr = Math.min(2, devicePixelRatio || 1); fw = stage.clientWidth; fh = stage.clientHeight; const w = Math.round(fw * fr), H = Math.round(fh * fr); if (fx.width !== w || fx.height !== H) { fx.width = w; fx.height = H; } }
  function drawDrops(tt) { const x = fx.getContext('2d'); x.setTransform(fr, 0, 0, fr, 0, 0); x.clearRect(0, 0, fw, fh); if (flat) return; x.imageSmoothingEnabled = false;
    for (const q of drops) { const a = tt - q.s; if (!q.ic || a < 0 || tt > q.end + .5) continue; if (q.g === null) { const T = .55; q.fx = q.x + q.vx * T; q.fz = q.z + q.vz * T; const g = v.ground ? v.ground(q.fx, q.fz, q.y + .6) : null; q.g = g === null || g < q.y - 4 ? q.y - 1 : g; q.T = (q.vy + Math.sqrt(q.vy * q.vy + 2 * 14 * Math.max(0, q.y - q.g))) / 14; }
      const u = Math.min(a, q.T), X = q.x + q.vx * u * .8, Z = q.z + q.vz * u * .8; let Y = q.y + q.vy * u - 7 * u * u; if (a >= q.T) Y = q.g + .08 + Math.sin(tt * 2.4 + q.ph) * .05; Y += .22; const p = v.project(X, Y, Z); if (!p[2]) continue; if (a > q.T && !v.sees(X, Y + .1, Z)) continue; const pp = v.project(X, Y + 1, Z), s = clamp(Math.abs(pp[1] - p[1]) * .5, 9, 40); x.globalAlpha = tt > q.end ? 1 - (tt - q.end) / .5 : Math.min(1, a / .08); x.drawImage(q.ic, p[0] - s / 2, p[1] - s / 2, s, s); } x.globalAlpha = 1; }

  /* the kill line, as the server writes it */
  let capOf = -1; function caption(tt) { let k = -1; d.deaths.forEach((q, i) => { if (tt >= q.s && tt < q.s + 2.8) k = i; }); if (k === capOf) return; capOf = k; if (k < 0) { cap.classList.remove('on'); return; } const q = d.deaths[k]; cap.textContent = ''; const w = wid(q.w);
    const a = h('div', 'pl-kill'); if (q.k) a.append(RES.head(q.k, 24), h('span', null, RES.whoHTML(q.k)));
    if (w) a.append(iconOf(w)); else a.append(h('span', 'pl-by', q.k ? 'mató a' : 'Un monstruo mató a')); a.append(RES.head(q.v, 24), h('span', null, RES.whoHTML(q.v))); cap.append(a);
    const bits = []; if (w) bits.push(UI.itemName({ id: w })); if (q.lv) bits.push(plural(q.lv, 'nivel perdido', 'niveles perdidos')); const say = [bits.join(', '), q.shadow ? 'Estaba desconectado' : ''].filter(Boolean); if (say.length) cap.append(h('p', null, esc(say.length > 1 ? say.join('. ') + '.' : say[0]))); cap.classList.add('on'); }
  const iconOf = id => { const b = h('span', 'pl-ic'); b.append(ITEMS.icon(id, { fill: 1 })); return b; };

  /* everything on screen for scene time t; fire: the bursts between the last frame and this one */
  function draw(fire) { if (!d) return; const p = place(d, t), seg = p.j > .5 ? p.n : p.i, u = p.j ? (p.j > .5 ? d.segs[p.n].s[0] : p.u) : t, fade = p.j ? Math.abs(p.j - .5) * 2 : 1, tm = p.j && p.j <= .5 ? t : u;
    if (!flat) { for (const a of d.list) { const e = a.segs[seg]; const q = e ? pose(a, seg, p.j && p.j <= .5 ? t : u, d) : null; for (const g in folk[a.key]) { const m = folk[a.key][g]; if (!q || q.gone || (e.g || '') !== g) { if (m.on !== false) { m.set({ visible: false }); m.on = false; } continue; } m.on = true;
          const al = (a.shadow ? 1 : fade) * (q.fallen >= 1 ? clamp((e.die + .95 - tm) / .3, 0, 1) : 1);
          m.set({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: clamp(q.pitch, -60, 60), walk: q.sp, phase: q.dist, swing: q.swing, hurt: q.hurt, fallen: q.fallen, block: q.guard, aim: q.aim, item: q.item, shield: !!e.sh, alpha: al, visible: true }); } }
      skullsUp.forEach((m, i) => { const q = d.deaths[i], on = !!q.sk && t > q.s + 1; if (m && m.on !== on) { m.on = on; m.set({ visible: on }); } });
      const wl = d.segs[seg].l ? 'noche' : 'dia'; if (wl !== lit) { lit = wl; v.light(wl); stage.classList.toggle('is-night', wl === 'noche'); }
      const c = camera(t); if (!free) v.camera({ yaw: c[0], pitch: c[1], dist: c[2], target: [c[3], c[4], c[5]] }, 0); else v.camera({ target: [c[3] + free[0], c[4] + free[1], c[5] + free[2]] }, 0);
    } else map2d(p, seg, u, fade);
    if (fire) { while (evAt < d.fire.length && d.fire[evAt][0] <= t) burst(d.fire[evAt++]); }
    drawDrops(t); caption(t); const R = real(d, t); const s = secs(R); if (clk.textContent !== s) clk.textContent = s; now.classList.toggle('jump', !!p.j); const cut = p.j && leap(p, camAt(p.i, p.u), camAt(p.n, d.segs[p.n].s[0])) ? 1 - Math.abs(p.j * 2 - 1) : 0; if (cut !== dip) { dip = cut; shade.style.opacity = Math.min(1, cut * 1.6).toFixed(2); }
    const k = t / d.dur; fill.style.transform = 'scaleX(' + k + ')'; knob.style.left = k * 100 + '%'; if (seg !== lastSeg || Math.abs((line._v || 0) - t) > .45 || t >= d.dur) { line._v = t; line.setAttribute('aria-valuenow', t.toFixed(0)); line.setAttribute('aria-valuetext', s); tim.textContent = Math.round(t) + ' / ' + Math.round(d.dur) + ' s'; }
    if (seg !== lastSeg || fire) { lastSeg = seg; let on = -1; d.deaths.forEach((q, i) => { if (place(d, q.s).i === seg && (on < 0 || t >= q.s)) on = i; }); rowOn(on); } }
  function burst(e) { if (flat) return; const [s, k] = e; if (k === 'arrow') { const c = e.slice(4, 10).map(q => q / 50); v.burst('arrow', { at: c.slice(0, 3), to: c.slice(3, 6), speed: Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]) / (e[10] / 20) }); return; }
    if (k === 'poof' || k === 'xp') { v.burst(k, { at: e[2], n: e[3] }); return; }
    const a = d.actors[e[2]], q = a && pose(a, place(d, s).i, s, d); if (!q) return; const at = [q.x, q.y + 1.15, q.z]; if (k === 'block') v.burst('smoke', { at, n: 3 }); else if (k === 'death') { v.burst('blood', { at }); } else v.burst(k, { at }); }

  /* ---------- from above, where there is no WebGL ---------- */
  const heads = {}; const headOf = n => heads[n] || (heads[n] = RES.head(n, 8));
  let flatNow = null, flatSeg = -1; function map2d(p, seg, u, fade) { if (!bm) return; flatNow = { p, seg, u, fade }; if (seg !== flatSeg) { flatSeg = seg; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const o = d.segs[seg].o || [0, 0, 0]; for (const a of d.list) { const e = a.segs[seg]; if (!e) continue; for (let i = 0; i < e.X.length; i += 3) { x0 = Math.min(x0, e.X[i]); x1 = Math.max(x1, e.X[i]); z0 = Math.min(z0, e.Z[i]); z1 = Math.max(z1, e.Z[i]); } } const cx = (x0 + x1) / 2 - o[0], cz = (z0 + z1) / 2 - o[2], w = Math.max(26, (x1 - x0) * 1.7, (z1 - z0) * 1.7); bm.fly(cx, cz, w, playing && !RES.still() ? 500 : 0); } bm.redraw(); }
  function layer2d(x, view2) { if (!flatNow || !d) return; const { seg, u, fade, p } = flatNow, o = d.segs[seg].o || [0, 0, 0], tt = p.j && p.j <= .5 ? t : u; const text = 'rgb(' + UI.rgb('--text').join() + ')', bg = 'rgba(' + UI.rgb('--bg').join() + ',.8)'; x.imageSmoothingEnabled = false; x.textAlign = 'center';
    for (const q of d.ev) if (q[1] === 'arrow' && tt >= q[0] && tt < q[0] + q[10] / 20) { const k = (tt - q[0]) / (q[10] / 20), X = i => view2.X(lerp(q[4], q[7], i) / 50 - o[0]), Z = i => view2.Z(lerp(q[6], q[9], i) / 50 - o[2]); x.strokeStyle = text; x.lineWidth = 2; x.beginPath(); x.moveTo(X(Math.max(0, k - .12)), Z(Math.max(0, k - .12))); x.lineTo(X(k), Z(k)); x.stroke(); }
    for (const a of d.list) { const q = pose(a, seg, tt, d); if (!q || !a.segs[seg]) continue; const X = view2.X(q.x - o[0]), Z = view2.Z(q.z - o[2]), S = 26; x.globalAlpha = fade * (a.shadow ? .75 : 1); if (q.gone) { const sk = skulls(); x.drawImage(sk, X - 9, Z - 9, 18, 18); x.globalAlpha = 1; continue; }
      x.save(); x.translate(X, Z); if (q.swing > 0) { x.strokeStyle = text; x.lineWidth = 2; const an = (q.yaw + 90) * Math.PI / 180; x.beginPath(); x.arc(0, 0, S * .85, an - .9, an - .9 + 1.8 * q.swing); x.stroke(); } x.rotate(q.fallen * 1.5); x.fillStyle = RES.facVar ? 'rgb(' + RES.facRgb(RES.faction(a.n)).join() + ')' : text; x.fillRect(-S / 2 - 2, -S / 2 - 2, S + 4, S + 4); x.drawImage(headOf(a.n), -S / 2, -S / 2, S, S); if (a.shadow) { x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(-S / 2, -S / 2, S, S); } if (q.hurt) { x.fillStyle = 'rgba(220,30,20,' + q.hurt * .6 + ')'; x.fillRect(-S / 2, -S / 2, S, S); } x.restore();
      x.font = '600 12px Geist, sans-serif'; const nm = a.n, w = x.measureText(nm).width + 8; x.fillStyle = bg; x.fillRect(X - w / 2, Z - S / 2 - 21, w, 16); x.fillStyle = text; x.fillText(nm, X, Z - S / 2 - 9); x.globalAlpha = 1; } }
  let skc = null; const skulls = () => skc || (skc = skull(8));

  /* with the scene stopped the viewer draws only while somebody moves it: a still picture costs nothing */
  let restAt = 0; function rest(ms) { if (flat || !v.play) return; clearTimeout(restAt); v.play(); if (!playing) restAt = setTimeout(() => { if (!playing && !flat && !stage.classList.contains('is-loading')) v.pause(); }, ms || 1500); }

  /* ---------- choosing and moving ---------- */
  function setPlay(on) { playing = on; if (on && t >= d.dur - .05) seek(0); bPlay.innerHTML = svg(on ? 'pause' : t >= (d ? d.dur : 1) - .05 ? 'again' : 'play'); bPlay.setAttribute('aria-label', on ? 'Pausar' : 'Reproducir'); if (on) { started = true; start.hidden = true; veil.classList.remove('on'); } root.classList.toggle('is-play', on); rest(); if (on && seen && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(n) { raf = 0; if (!playing || !seen || !d) return; const dt = Math.min(.08, (n - last) / 1000); last = n; t = Math.min(d.dur, t + dt * speed); draw(true); if (t >= d.dur) { setPlay(false); finish(); return; } raf = requestAnimationFrame(tick); }
  function finish() { const nx = F[(cur + 1) % F.length]; start.innerHTML = svg('next') + '<span>Siguiente: ' + esc(TXT[nx.id].t) + '</span>'; start._next = true; start.hidden = false; veil.classList.add('on'); }
  function seek(s) { t = clamp(s, 0, d.dur); evAt = d.fire.findIndex(e => e[0] > t); if (evAt < 0) evAt = d.fire.length; if (start._next || t > .05) { start._next = false; start.hidden = true; veil.classList.remove("on"); } draw(false); rest(); if (!playing) bPlay.innerHTML = svg(t >= d.dur - .05 ? 'again' : 'play'); }
  async function pick(i, user) { if (i === cur) { if (user && !playing) setPlay(true); return; } cur = i; const my = ++turn, f = F[i]; const go = user && (playing || started); playing = false; if (raf) { cancelAnimationFrame(raf); raf = 0; }
    tabs.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; }); const b = tabs[i]; rail.scrollTo({ left: b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2, behavior: !user || RES.still() ? 'auto' : 'smooth' });
    start.hidden = true; start._next = false; veil.classList.remove('on'); stage.classList.add('is-loading'); rest(); cap.classList.remove('on'); capOf = -1; words(f, null);
    let nd; try { nd = unpack(await RES.data('peleas/' + f.id)); } catch (e) { console.error(e); if (my === turn) { stage.classList.remove('is-loading'); cap.innerHTML = '<p>Esta pelea no cargó. Prueba con otra.</p>'; cap.classList.add('on'); } return; } if (my !== turn) return;
    d = nd; t = 0; evAt = 0; lastSeg = -1; flatSeg = -1; free = false; back.hidden = true; d.fire = d.fire || events(d); words(f, d); line.setAttribute('aria-valuemax', Math.round(d.dur)); marks.textContent = ''; d.deaths.forEach(q => { const m = h('span'); m.style.left = q.s / d.dur * 100 + '%'; m.appendChild(skull(12)); marks.appendChild(m); });
    nig.textContent = 'Noche ' + f.night;
    if (!flat) { try { v.clearActors(); folk = {}; for (const a of d.list) { const by = folk[a.key] = {}; for (const s in a.segs) { const g = a.segs[s].g || ''; if (by[g]) continue; const k = await look(a.n, g, a.shadow); if (my !== turn) return; by[g] = v.actor(a.key + '#' + g, { skin: k.canvas, slim: k.slim, tag: a.n, who: a.n }); by[g].set({ visible: false }); } }
        skullsUp = []; const bs = await bone(); if (my !== turn) return; d.deaths.forEach((q, k) => { if (!q.sk) return; const m = skullsUp[k] = v.actor('+' + k, { skin: bs, slim: false, tag: false }); m.set({ x: q.sk[0] / 50, y: q.sk[1] / 50 - SKY, z: q.sk[2] / 50, yaw: q.sk[3] * 22.5 - 180, walk: 0, visible: false }); m.on = false; });
        lit = d.segs[0].l ? 'noche' : 'dia'; v.light(lit); stage.classList.toggle('is-night', lit === 'noche'); if (v.sky) v.sky(true); const c = camera(0); v.camera({ yaw: c[0], pitch: c[1], dist: c[2], target: [c[3], c[4], c[5]] }, 0); await v.load(d.vol); if (my !== turn) return; } catch (e) { console.error(e); if (my !== turn) return; flat = true; view.textContent = ''; } }
    if (flat && !bm && RES.basemap) { stage.classList.add('is-flat'); bm = RES.basemap(view, { height: stage.clientHeight, layers: [layer2d] }); }
    d.cuts = null; d.full = 0; setDrops(); sizeFx(); stage.classList.remove('is-loading'); draw(false); rest(3000);
    if (go) setPlay(true); else { start.innerHTML = svg('play') + '<span>Ver la pelea</span>'; start.hidden = false; } }
  /* the log's moments plus what follows from them: the experience and the smoke of a death */
  function events(q) { const E = q.ev.slice(); for (const k of q.deaths) { const p = k.p.map(c => c / 50), key = k.v + (k.shadow ? '*' : ''); E.push([k.s, 'death', key]); if (k.lv) E.push([k.s + .25, 'xp', [p[0], p[1] + .5, p[2]], Math.round(6 + Math.min(34, k.lv * .8))]); E.push([k.s + .9, 'poof', [p[0], p[1] + .4, p[2]]]); } return E.sort((a, b) => a[0] - b[0]); }

  /* ---------- the words ---------- */
  let rows = [], openRow = -1;
  function words(f, q) { const T = TXT[f.id]; story.textContent = ''; const ppl = h('div', 'pl-ppl'); f.people.forEach(n => ppl.appendChild(RES.who(n, 20)));
    const span = f.end - f.t; story.append(h('h3', null, esc(T.t)), h('p', 'pl-meta', 'Noche ' + f.night + ', ' + (RES.clock(f.t) === RES.clock(f.end) ? RES.clock(f.t) : 'de ' + RES.clock(f.t) + ' a ' + RES.clock(f.end)) + (span < 200 ? ' (' + span + ' segundos)' : '') + ', cerca de x ' + f.x + ', z ' + f.z + '.'), ...T.p.map(s => h('p', null, names(s, f.people))), ppl);
    if (!q) return; list.textContent = ''; const ol = h('ol'); rows = q.deaths.map((k, i) => { const li = h('li', 'pl-row'), b = h('button', 'pl-go'); b.type = 'button'; const w = wid(k.w); const kn = h('span', 'pl-kn'); if (k.k) kn.append(RES.head(k.k, 20), h('span', null, RES.whoHTML(k.k))); else kn.append(h('span', 'pl-mob', 'Un monstruo')); const ic = h('span', 'pl-w'); if (w) ic.append(iconOf(w)); else ic.append(skull(12)); const vn = h('span', 'pl-vn'); vn.append(RES.head(k.v, 20), h('span', null, RES.whoHTML(k.v)));
        b.append(h('span', 'pl-t', secs(k.t)), kn, ic, vn); b.setAttribute('aria-label', secs(k.t) + ': ' + (k.k || 'un monstruo') + ' mató a ' + (k.shadow ? 'la sombra de ' : '') + k.v + (w ? ' con ' + UI.itemName({ id: w }) : '') + '. Ver el momento.'); b.addEventListener('click', () => { const S = d.segs[place(d, k.s).i].s[0]; seek(Math.max(S, k.s - 2.6)); setPlay(true); if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'center' }); });
        const more = h('div', 'pl-more'); const lv = k.lv ? plural(k.lv, 'nivel', 'niveles') : '', sp = k.n === 1 ? 'una sola cosa' : k.n + ' espacios del inventario llenos'; more.append(h('p', null, (k.shadow ? 'Estaba desconectado. ' : '') + (k.n === 0 ? 'No llevaba nada' + (k.lv ? ', solo ' + lv : '') : 'Llevaba ' + (lv ? lv + ' y ' : '') + sp) + '.')); if (k.n) { const it = h('div', 'pl-it'); k.loot.forEach(x => it.appendChild(UI.slot(x, null))); more.append(it); } li.append(b, more); ol.appendChild(li); return li; }); list.append(ol); openRow = -1; }
  const names = (s, who) => esc(s).replace(new RegExp('\\b(' + who.concat(RES.core ? RES.core.players.map(p => p.name) : []).filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => b.length - a.length).join('|') + ')\\b', 'g'), n => RES.whoHTML(n));
  function rowOn(i) { if (i === openRow) return; openRow = i; rows.forEach((r, k) => r.classList.toggle('on', k === i)); const r = rows[i]; if (r && list.scrollHeight > list.clientHeight + 4) list.scrollTo({ top: r.offsetTop - list.clientHeight / 2 + r.offsetHeight / 2, behavior: playing && !RES.still() ? 'smooth' : 'auto' }); }

  /* ---------- the hands ---------- */
  start.addEventListener('click', () => { if (start._next) { pick((cur + 1) % F.length, true); } else setPlay(true); });
  bPlay.addEventListener('click', () => { if (d) setPlay(!playing); }); bPrev.addEventListener('click', () => pick((cur + F.length - 1) % F.length, true)); bNext.addEventListener('click', () => pick((cur + 1) % F.length, true));
  const spd = () => { bSpeed.textContent = String(speed).replace('.', ',') + 'x'; bSpeed.setAttribute('aria-label', 'Velocidad: ' + String(speed).replace('.', ',') + 'x. Cambiar.'); }; bSpeed.addEventListener('click', () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; spd(); }); spd();
  let was = false; const toLine = e => { const r = line.getBoundingClientRect(), q = clamp((e.clientX - r.left) / r.width, 0, 1) * d.dur; const near = d.deaths.find(k => Math.abs(k.s - q) / d.dur * r.width < 7); seek(near && e.type === 'pointerdown' ? Math.max(0, near.s - 1.6) : q); };
  line.addEventListener('pointerdown', e => { if (!d) return; line.setPointerCapture(e.pointerId); was = playing; playing = false; line._on = true; toLine(e); }); line.addEventListener('pointermove', e => { if (line._on) toLine(e); });
  const up = () => { if (!line._on) return; line._on = false; if (was) setPlay(true); }; line.addEventListener('pointerup', up); line.addEventListener('pointercancel', up);
  line.addEventListener('keydown', e => { if (!d) return; const k = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2 }[e.key]; if (k) { e.preventDefault(); seek(t + k); } else if (e.key === 'Home') { e.preventDefault(); seek(0); } else if (e.key === 'End') { e.preventDefault(); seek(d.dur - .06); } else if (e.key === ' ') { e.preventDefault(); setPlay(!playing); } });
  back.addEventListener('click', () => { free = false; back.hidden = true; draw(false); rest(); });
  if (!flat) { v.onUser(() => { rest(6000); if (!d || free) return; free = [0, 0, 0]; back.hidden = false; }); ['pointerdown', 'pointermove', 'wheel', 'keydown'].forEach(e => view.addEventListener(e, () => { if (!playing) rest(4000); }, { passive: true, capture: true })); }
  RES.visible(stage, on => { seen = on; if (on) rest(); if (on && playing && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } });
  new ResizeObserver(() => { sizeFx(); if (d && !playing) { draw(false); rest(); } }).observe(stage);
  document.addEventListener('auy:theme', () => { skc = null; root.querySelectorAll('canvas.pl-sk').forEach(inkSkull); if (d) draw(false); });
  root._pl = { pick, seek, setPlay, get t() { return t; }, get d() { return d; }, v };
  await pick(0);
} });
