/* El resumen: everybody's card. A wall of the 21 players as the game draws them (their own skins on the player model, turned
   in 3D on a 2D canvas), and under it the card of whoever is picked: numbers, the three nights minute by minute with their
   map, what they did with the others and with the world; two people side by side; and a picture to keep or share.
   Data: data/season3/jugadores.json (FIN/jugadores/build.mjs) and core, deaths, positions, sessions.
   Address: resumen.html#jugadores/<name> and #jugadores/<name>/<other>. */
(function () {
  'use strict';
  const h = RES.h, esc = RES.esc, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  const num = (n, d) => d ? new Intl.NumberFormat('es-VE', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n) : RES.num(Math.round(n));
  const km = m => m < 1000 ? num(m) + ' m' : num(m / 1000, 1) + ' km';
  const ns = id => id.includes(':') ? id : 'minecraft:' + id;
  const svg = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const I = { prev: svg('<path d="M15 5l-7 7 7 7"/>'), next: svg('<path d="M9 5l7 7-7 7"/>'), save: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), vs: svg('<path d="M8 7H3m0 0 3-3M3 7l3 3M16 17h5m0 0-3-3m3 3-3 3M9 17H3M15 7h6"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'), share: svg('<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>') };

  /* ====================================================================================================================
     The figure: a player's model on a 2D canvas. With no perspective every face of a box is a parallelogram, which a canvas
     draws exactly, so the skin stays in whole texels at any angle. x: the viewer's right, y: up, z: toward the viewer.
     ==================================================================================================================== */
  const TONES = 7, skins = {}, blocks = {}, items = {};
  /* the same picture in seven lights, from .55 to 1 */
  function lit(src, w, hh, cut) { const out = []; for (let i = 0; i < TONES; i++) { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, w, hh, 0, 0, w, hh); (cut || []).forEach(r => x.clearRect(...r));
    const k = 1 - (.55 + .45 * i / (TONES - 1)); if (k > .002) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(8,4,10,' + k + ')'; x.fillRect(0, 0, w, hh); } out.push(c); } return out; }
  function boxes(slim, old) { const a = slim ? 3 : 4, L = old ? [40, 16] : [32, 48], K = old ? [0, 16] : [16, 48];
    return [
      { k: 'head', p: [0, 24, 0], a: [-4, 0, -4], b: [4, 8, 4], uv: [0, 0], over: [32, 0], i: .5 },
      { k: 'body', p: [0, 12, 0], a: [-4, 0, -2], b: [4, 12, 2], uv: [16, 16], over: old ? null : [16, 32], i: .25 },
      { k: 'armR', p: [-5, 22, 0], a: [1 - a, -10, -2], b: [1, 2, 2], uv: [40, 16], over: old ? null : [40, 32], i: .25 },
      { k: 'armL', p: [5, 22, 0], a: [-1, -10, -2], b: [a - 1, 2, 2], uv: L, over: old ? null : [48, 48], i: .25 },
      { k: 'legR', p: [-2, 12, 0], a: [-2, -12, -2], b: [2, 0, 2], uv: [0, 16], over: old ? null : [0, 32], i: .25 },
      { k: 'legL', p: [2, 12, 0], a: [-2, -12, -2], b: [2, 0, 2], uv: K, over: old ? null : [0, 48], i: .25 }]; }
  /* the two layers apart, so no edge of one ever picks up a texel of the other */
  const INNER = [[0, 0, 32, 16], [0, 16, 64, 16], [16, 48, 32, 16]], OUTER = [[32, 0, 32, 16], [0, 32, 64, 16], [0, 48, 16, 16], [48, 48, 16, 16]];
  let meta = null;
  const skinOf = name => skins[name] || (skins[name] = Promise.all([RES.skin(name), meta || (meta = RES.data('skins/skins.json').catch(() => ({})))]).then(([img, m]) => { const old = img.naturalHeight < 64; return { t: lit(img, 64, old ? 32 : 64, OUTER), o: lit(img, 64, old ? 32 : 64, INNER), boxes: boxes(!!(m[name] || {}).slim && !old, old) }; }));
  const blockOf = tex => blocks[tex] || (blocks[tex] = UI.loadImg('minecraft/block/' + tex).then(i => i ? lit(i, 16, 16) : null));
  /* what somebody has in their hand: the item's own picture, given thickness by drawing it several times */
  const itemOf = id => items[id] || (items[id] = ITEMS.bitmap(ns(id), {}, /shield|_bed$|chest|door/.test(id) ? 2 : 1).then(c => c ? { t: lit(c, c.width, c.height), n: c.width, id } : null).catch(() => null));

  const rot = (v, rx, rz) => { let [x, y, z] = v; if (rx) { const c = Math.cos(rx), s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; } if (rz) { const c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; } return [x, y, z]; };
  const turn = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const TOOL = /sword|axe|rod|shovel|hoe|bow$|scythe|bone$/;
  const LIGHT = [-.34, .55, .76];

  /* o: { sk, x, y: where the feet stand, s: pixels a texel, yaw, pitch, hy, hp: the head's own turn, t: seconds for the
     breathing, item, lift: 0-1 the arm with the item raised, block: the cube under the feet, bh: its height } */
  function draw(ctx, o) { const s = o.s, cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), swing = o.t == null ? 0 : o.t;
    ctx.imageSmoothingEnabled = false;
    const cam = v => { const w = turn(v, o.yaw); return [w[0], w[1] * cp - w[2] * sp, w[1] * sp + w[2] * cp]; };
    const quad = (t, O, U, V, sx, sy, sw, sh, want) => { const u = cam(U), v = cam(V), cr = -(u[0] * v[1]) + u[1] * v[0]; if ((cr > 0) !== want) return;
      const p = cam(O), l = Math.hypot(...u) * Math.hypot(...v) || 1; let n = [(u[1] * v[2] - u[2] * v[1]) / l, (u[2] * v[0] - u[0] * v[2]) / l, (u[0] * v[1] - u[1] * v[0]) / l]; if (n[2] < 0) n = n.map(q => -q);
      const b = clamp((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * .62 + .5, 0, 1), e = .035;
      ctx.setTransform(u[0] * s, -u[1] * s, v[0] * s, -v[1] * s, o.x + p[0] * s, o.y - p[1] * s); ctx.drawImage(t[Math.round(b * (TONES - 1))], sx, sy, sw, sh, -e, -e, sw + 2 * e, sh + 2 * e); };
    /* a box: its six faces, the ones looking at us (front) or the ones behind (for the hollow outer layer) */
    const box = (t, L, a, b, uv, tw, front) => { const [w, hh, d] = tw, [u, v] = uv, W = (b[0] - a[0]) / w, H = (b[1] - a[1]) / hh, D = (b[2] - a[2]) / d, q = (O, U, V, ...r) => quad(t, L.at(O), L.dir(U), L.dir(V), ...r, front);
      q([b[0], b[1], a[2]], [-W, 0, 0], [0, -H, 0], u + 2 * d + w, v + d, w, hh); q([a[0], a[1], b[2]], [W, 0, 0], [0, 0, -D], u + d + w, v, w, d);
      q([a[0], b[1], a[2]], [0, 0, D], [0, -H, 0], u, v + d, d, hh); q([b[0], b[1], b[2]], [0, 0, -D], [0, -H, 0], u + d + w, v + d, d, hh);
      q([a[0], b[1], a[2]], [W, 0, 0], [0, 0, D], u + d, v, w, d); q([a[0], b[1], b[2]], [W, 0, 0], [0, -H, 0], u + d, v + d, w, hh); };
    const raise = o.item ? -.32 - .9 * (o.lift || 0) : 0, br = Math.sin(swing * 1.35) * .035, bx = Math.sin(swing * .9) * .045;
    const list = []; let arm = null;
    if (o.block) { const H = o.bh || 16, t = o.block, L = { at: v => v, dir: v => v }; const q = (O, U, V, sh) => quad(t, O, U, V, 0, 0, 16, sh, true);
      q([-8, 0, -8], [1, 0, 0], [0, 0, 1], 16); q([-8, 0, 8], [1, 0, 0], [0, -1, 0], H); q([8, 0, -8], [-1, 0, 0], [0, -1, 0], H); q([-8, 0, -8], [0, 0, 1], [0, -1, 0], H); q([8, 0, 8], [0, 0, -1], [0, -1, 0], H); void L;
      /* the shadow at the feet */
      const c = cam([0, 0, 0]), u = cam([1, 0, 0]), v = cam([0, 0, 1]); ctx.setTransform(u[0] * s, -u[1] * s, v[0] * s, -v[1] * s, o.x + c[0] * s, o.y - c[1] * s); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-5, -3, 10, 6); }
    for (const B of o.sk.boxes) { let rx = 0, rz = 0; if (B.k === 'armR') { rx = raise + (o.item ? 0 : bx); rz = -.05 - br; } if (B.k === 'armL') { rx = -bx; rz = .05 + br; }
      const hd = B.k === 'head', loc = v => { let w = v; if (hd) { w = rot(w, -(o.hp || 0), 0); w = turn(w, o.hy || 0); } else w = rot(w, rx, rz); return w; }, L = { dir: loc, at: v => add(B.p, loc(v)) };
      if (B.k === 'armR') arm = L; const mid = L.at([(B.a[0] + B.b[0]) / 2, (B.a[1] + B.b[1]) / 2, (B.a[2] + B.b[2]) / 2]), tw = [B.b[0] - B.a[0], B.b[1] - B.a[1], B.b[2] - B.a[2]], i = B.i, A2 = B.a.map(v => v - i), B2 = B.b.map(v => v + i);
      list.push({ z: cam(mid)[2], f: () => { if (B.over) box(o.sk.o, L, A2, B2, B.over, tw, false); box(o.sk.t, L, B.a, B.b, B.uv, tw, true); if (B.over) box(o.sk.o, L, A2, B2, B.over, tw, true); } }); }
    if (o.item && arm) { const it = o.item, tool = TOOL.test(it.id), k = (tool ? 13.6 : /shield|bed|door|chest/.test(it.id) ? 11 : 8.4) / it.n, hand = arm.at([-1, -9.4, 1.4]);
      /* a tool is held by its lower left corner and points up and out; anything else is held in front of the hand */
      const U = tool ? turn([-.76 * k, 0, .65 * k], -(o.aim || 0)) : [.94 * k, 0, .34 * k], V = [0, -k, 0], g = tool ? [3 / 16 * it.n, 13 / 16 * it.n] : [it.n / 2, it.n * .62], O = [0, 1, 2].map(j => hand[j] - U[j] * g[0] - V[j] * g[1] + (j === 2 ? 1.2 : 0)), N = [U[2] / k, 0, -U[0] / k].map(v => tool ? v : v);
      const back = cam(N)[2] > 0 ? -1 : 1, c = add(O, [0, 1, 2].map(j => U[j] * it.n / 2 + V[j] * it.n / 2)), th = tool ? .95 : .7, lay = 5;
      list.push({ z: cam(c)[2] + 1.5, f: () => { for (let j = lay; j >= 0; j--) { const d = back * th * j / lay, p = cam(add(O, N.map(v => v * d))), u = cam(U), v = cam(V); ctx.setTransform(u[0] * s, -u[1] * s, v[0] * s, -v[1] * s, o.x + p[0] * s, o.y - p[1] * s); ctx.drawImage(it.t[j ? 1 : TONES - 1], 0, 0, it.n, it.n, 0, 0, it.n, it.n); } } }); }
    list.sort((a, b) => a.z - b.z).forEach(p => p.f()); ctx.setTransform(1, 0, 0, 1, 0, 0); }

  /* ====================================================================================================================
     Words
     ==================================================================================================================== */
  const CON = { air: 'a mano limpia', wheat_seeds: 'con semillas de trigo en la mano', wooden_axe: 'con un hacha de madera', stone_axe: 'con un hacha de piedra', iron_axe: 'con un hacha de hierro', diamond_axe: 'con un hacha de diamante', iron_sword: 'con una espada de hierro', diamond_sword: 'con una espada de diamante',
    bow: 'con un arco', flint_and_steel: 'con un mechero', lava_bucket: 'con un cubo de lava', oak_planks: 'con un tablón de roble en la mano', spruce_planks: 'con un tablón de abeto en la mano', 'auyamaland:consecutive_sword': 'con la Espada dentada antigua', 'auyamaland:raiders_axe': 'con el Hacha voraz antigua' };
  const DIED = { mob: 'Murió a manos de una criatura', fall: 'Murió de una caída', fire: 'Murió en el fuego', lava: 'Murió en la lava', drowning: 'Murió bajo el agua', starvation: 'Murió de hambre', other: 'Murió' };
  const CAUSE = { fall: ['caída', 'caídas'], fire: ['fuego', 'fuego'], lava: ['lava', 'lava'], drowning: ['agua', 'agua'], starvation: ['hambre', 'hambre'], other: ['otra causa', 'otras causas'] };
  const MOB = { zombie: ['zombi', 'zombis'], skeleton: ['esqueleto', 'esqueletos'], creeper: ['creeper', 'creepers'], spider: ['araña', 'arañas'], cave_spider: ['araña de cueva', 'arañas de cueva'], husk: ['zombi momificado', 'zombis momificados'], drowned: ['ahogado', 'ahogados'], zombie_villager: ['aldeano zombi', 'aldeanos zombi'], vindicator: ['vindicador', 'vindicadores'], pillager: ['saqueador', 'saqueadores'], evoker: ['invocador', 'invocadores'], vex: ['vex', 'vex'], witch: ['bruja', 'brujas'], enderman: ['enderman', 'enderman'], iron_golem: ['gólem de hierro', 'gólems de hierro'], villager: ['aldeano', 'aldeanos'], silverfish: ['lepisma', 'lepismas'], slime: ['slime', 'slimes'], pig: ['cerdo', 'cerdos'], cow: ['vaca', 'vacas'], sheep: ['oveja', 'ovejas'], chicken: ['gallina', 'gallinas'], salmon: ['salmón', 'salmones'], llama: ['llama', 'llamas'], wolf: ['lobo', 'lobos'], phantom: ['fantasma', 'fantasmas'] };
  const FACES = 'zombie husk drowned skeleton creeper spider cave_spider zombie_villager villager vindicator pillager evoker witch vex enderman iron_golem pig cow sheep chicken wolf phantom slime'.split(' ');
  const WOOL = { ELB52: 'red_wool', R67: 'purple_wool', NIGARE: 'orange_wool', ELPEPE: 'yellow_wool', B02: 'cyan_wool' };
  const wool = f => WOOL[f] || 'light_gray_wool';
  const RELNAME = { berserker: 'Berserker', blood_pact: 'Pacto de sangre' };
  const ico = (id, cls) => { const b = h('span', 'jg-ic' + (cls ? ' ' + cls : '')); if (FACES.includes(id)) { const f = h('i', 'jg-face'); f.style.setProperty('--i', FACES.indexOf(id)); b.appendChild(f); return b; }
    const c = ITEMS.icon(ns(id), { fill: 1 }); c.addEventListener('iconerror', () => { c.remove(); }); b.appendChild(c); return b; };
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  const plural = (n, one, many) => num(n) + ' ' + (n === 1 ? one : many);

  RES.part('jugadores', { async mount(el) {
    const [core, J, deaths, pos, ses] = await Promise.all([RES.data('core'), RES.data('jugadores'), RES.data('deaths'), RES.data('positions'), RES.data('sessions'), ITEMS.ready, UI.langReady]);
    const P = {}; core.players.forEach(p => { P[p.name] = Object.assign({}, p, J.players[p.name]); });
    const spawn = core.places.find(p => p.id === 'spawn');
    const nights = name => core.nights.map(n => (ses[name] || []).reduce((a, [s, e]) => a + Math.max(0, Math.min(e, n.to) - Math.max(s, n.from)), 0));
    const total = p => p.move.foot + p.move.horse + p.move.water + p.move.boat + p.move.climb + p.move.cart;
    const itemName = id => id === 'air' ? 'Las manos' : UI.itemName({ id: ns(id) });

    const root = h('div', 'jg'); el.appendChild(root);
    const groups = core.factions.slice().sort((a, b) => (b.name === core.winner.faction) - (a.name === core.winner.faction) || b.members.length - a.members.length).map(f => ({ name: f.name, who: f.members.slice().sort((a, b) => P[b].seconds - P[a].seconds) }));
    groups.push({ name: null, who: core.players.filter(p => !p.faction).map(p => p.name) });
    const ORDER = groups.flatMap(g => g.who);

    /* ---------- the wall ---------- */
    const wall = h('div', 'jg-wall'), figs = []; root.appendChild(wall);
    for (const g of groups) { const box = h('section', 'jg-group'); box.style.setProperty('--fc', RES.facVar(g.name)); box.style.setProperty('--n', g.who.length); box.style.setProperty('--wool', 'url("' + new URL('textures/minecraft/block/' + wool(g.name) + '.png', document.baseURI).href + '")');
      box.innerHTML = '<h3 class="jg-gn">' + (g.name ? esc(g.name) : 'Sin facción') + '</h3>'; const row = h('div', 'jg-row'); box.appendChild(row); wall.appendChild(box);
      for (const name of g.who) { const b = h('button', 'jg-p'); b.type = 'button'; b.setAttribute('aria-label', 'Ver la ficha de ' + name + ', ' + P[name].type.name); b.setAttribute('aria-expanded', 'false');
        const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); b.append(cv, h('i', 'jg-floor'), h('b', null, esc(name)), h('span', null, esc(P[name].type.name))); row.appendChild(b);
        const f = { name, b, cv, yaw: -.42, hy: 0, hp: 0, ty: -.42, thy: 0, thp: 0, hop: 0, sk: null, item: null, r: 0 }; figs.push(f); b.addEventListener('click', () => open(name, true));
        Promise.all([skinOf(name), itemOf(P[name].type.icon)]).then(([sk, it]) => { f.sk = sk; f.item = it; paint(f); }); } }
    const hint = h('p', 'jg-hint', 'Toca a alguien para abrir su ficha.'); root.appendChild(hint);
    function paint(f) { if (!f.sk) return; const w = f.cv.clientWidth, H = f.cv.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w) return; const W2 = Math.round(w * d), H2 = Math.round(H * d); if (f.cv.width !== W2 || f.cv.height !== H2) { f.cv.width = W2; f.cv.height = H2; } const x = f.cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W2, H2);
      const s = H2 / 37.5; draw(x, { sk: f.sk, item: f.item, x: W2 / 2 + 3.4 * s, y: H2 - .9 * s - f.hop * s, s, yaw: f.yaw, pitch: .13, hy: f.hy, hp: f.hp, t: 0 }); }
    new ResizeObserver(() => figs.forEach(paint)).observe(wall);
    /* they look at the pointer; on a phone they turn as the page goes by. One loop, and only until everybody has turned. */
    let wallOn = false, run = 0; RES.visible(wall, v => { wallOn = v; if (v) aim(null); });
    function aim(px, py) { if (RES.still()) return; const vh = innerHeight; for (const f of figs) { const r = f.cv.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .25;
        if (px != null) { const dx = px - cx, dy = py - cy; f.ty = clamp(dx / 420, -1, 1) * .62; f.thy = clamp(dx / 260, -1, 1) * .55; f.thp = clamp(dy / 420, -1, 1) * -.42; } else { f.ty = -.42 + clamp((cy - vh / 2) / vh, -1, 1) * .75; f.thy = 0; f.thp = 0; } }
      if (!run && wallOn) { run = 1; requestAnimationFrame(step); } }
    let lt = 0; function step(now) { const dt = Math.min(.05, (now - lt) / 1000 || .016); lt = now; const k = 1 - Math.exp(-dt * 9); let moving = false;
      for (const f of figs) { const a = f.ty - f.yaw, b = f.thy - f.hy, c = f.thp - f.hp; if (Math.abs(a) + Math.abs(b) + Math.abs(c) > .004 || f.r > 0) { moving = true; f.yaw += a * k; f.hy += b * k; f.hp += c * k; if (f.r > 0) { f.r = Math.max(0, f.r - dt / .42); f.hop = Math.sin(f.r * Math.PI) * 3.2; } else f.hop = 0; paint(f); } }
      if (moving && wallOn) requestAnimationFrame(step); else run = 0; }
    wall.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') aim(e.clientX, e.clientY); }, { passive: true }); wall.addEventListener('pointerleave', () => aim(null));
    if (matchMedia('(hover: none)').matches) addEventListener('scroll', () => { if (wallOn) aim(null); }, { passive: true });

    /* ====================================================================================================================
       The card
       ==================================================================================================================== */
    const card = h('article', 'jg-card'); card.hidden = true; root.appendChild(card);
    card.innerHTML = '<div class="jg-pager"><button type="button" class="jg-prev"></button><button type="button" class="jg-next"></button></div><div class="jg-top"><div class="jg-stage"><canvas class="jg-fig" role="img"></canvas></div>' +
      '<header class="jg-who"><h3 class="jg-name" tabindex="-1"></h3><p class="jg-fac"></p></header><dl class="jg-nums"></dl><div class="jg-type"><b></b><p></p></div>' +
      '<div class="jg-acts"><button type="button" class="btn primary jg-bsave">' + I.save + 'Guardar mi ficha</button><button type="button" class="btn jg-bvs" aria-expanded="false">' + I.vs + 'Comparar</button></div></div>' +
      '<div class="jg-save" hidden></div><div class="jg-pick" hidden></div><div class="jg-vs" hidden></div>' +
      '<div class="jg-body"><section class="jg-nights"><h4>Sus tres noches</h4><div class="jg-tl"></div><p class="jg-leg"><i class="k"></i>mató<i class="d"></i>murió<i class="m"></i>otra cosa</p><div class="jg-ev"><button type="button" class="btn icon jg-ep" aria-label="Momento anterior">' + I.prev + '</button><div class="jg-et" aria-live="polite"></div><button type="button" class="btn icon jg-en" aria-label="Momento siguiente">' + I.next + '</button></div></section>' +
      '<section class="jg-map"><h4>Por dónde anduvo</h4><div class="jg-mapbox"></div><p class="jg-small">El servidor apuntó dónde estaba cada 2 minutos. Entre dos puntos la línea es recta.</p></section><div class="jg-facts"></div><p class="jg-small jg-note"></p></div>';
    const $ = q => card.querySelector(q);
    let cur = null, other = null, evs = [], ei = -1, nightOn = [true, true, true], map = null, marker = null;

    /* the big figure: drag it round; it breathes while it is on screen */
    const F = { cv: $('.jg-fig'), yaw: -.45, v: 0, hy: 0, hp: 0, thy: 0, thp: 0, sk: null, item: null, block: null, on: false, raf: 0, lift: 0 };
    function paintF(t) { const c = F.cv, d = Math.min(3, devicePixelRatio || 1), W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d); if (!W || !F.sk) return; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
      const s = Math.min(H / 46, W / 32.5); draw(x, { sk: F.sk, item: F.item, block: F.block, bh: 8, x: W / 2 + (F.item && TOOL.test(F.item.id) ? 3.6 : 1.4) * s, y: H - 11.2 * s, s, yaw: F.yaw, pitch: .2, hy: F.hy, hp: F.hp, t: t / 1000, lift: F.lift }); }
    let fl = 0; function loopF(now) { F.raf = 0; if (!F.on) return; const dt = Math.min(.05, (now - fl) / 1000 || .016); if (now - fl > 24 || F.drag) { fl = now; if (!F.drag) { F.yaw += F.v * dt; F.v *= Math.exp(-dt * 3); } const k = 1 - Math.exp(-dt * 8); F.hy += (F.thy - F.hy) * k; F.hp += (F.thp - F.hp) * k; F.lift = Math.max(0, F.lift - dt * 1.6); paintF(now); } F.raf = requestAnimationFrame(loopF); }
    const goF = () => { if (RES.still()) { paintF(0); return; } if (F.on && !F.raf) F.raf = requestAnimationFrame(loopF); };
    RES.visible(F.cv, v => { F.on = v; goF(); }); new ResizeObserver(() => paintF(0)).observe(F.cv);
    F.cv.addEventListener('pointerdown', e => { F.drag = { x: e.clientX, t: performance.now() }; F.v = 0; try { F.cv.setPointerCapture(e.pointerId); } catch (x) {} });
    F.cv.addEventListener('pointermove', e => { if (!F.drag) return; const dx = e.clientX - F.drag.x, t = performance.now(); F.yaw += dx * .012; F.v = clamp(dx * .012 / Math.max(.008, (t - F.drag.t) / 1000), -9, 9); F.drag = { x: e.clientX, t }; if (RES.still()) { F.v = 0; paintF(0); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => F.cv.addEventListener(n, () => { F.drag = null; }));
    card.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || F.drag || RES.still()) return; const r = F.cv.getBoundingClientRect(); F.thy = clamp((e.clientX - r.left - r.width / 2) / 380, -1, 1) * .6; F.thp = clamp((e.clientY - r.top - r.height * .25) / 480, -1, 1) * -.4; }, { passive: true });
    card.addEventListener('pointerleave', () => { F.thy = F.thp = 0; });

    /* ---------- their moments: deaths, kills and the rest, in order ---------- */
    function moments(name) { const o = []; for (const d of deaths) { const at = d.dim === 0 ? { x: d.x, z: d.z } : {};
        if (d.victim === name) o.push(Object.assign({ t: d.t, k: 'd', shadow: d.shadow, who: d.killer && d.killer !== name ? d.killer : null, txt: d.shadow ? (d.killer ? ['Cayó su sombra, sin nadie dentro. Fue ', ', ' + (CON[d.weapon] || '') + '.'] : ['Cayó su sombra, sin nadie dentro.']) : d.cause === 'player' && d.killer ? ['Murió a manos de ', ', ' + (CON[d.weapon] || '') + '.'] : [(DIED[d.cause] || 'Murió') + '.'], lost: d.levels }, at));
        else if (d.killer === name) o.push(Object.assign({ t: d.t, k: 'k', who: d.victim, txt: [d.shadow ? 'Mató a la sombra de ' : 'Mató a ', ' ' + (CON[d.weapon] || '') + '.'] }, at)); }
      for (const m of P[name].moments) o.push({ t: m[0], k: 'm', txt: [m[1] + '.'], icon: m[2], x: m[3], z: m[4] }); return o.sort((a, b) => a.t - b.t); }

    /* ---------- the three nights ---------- */
    const tl = $('.jg-tl'), HOUR = 3600, SPAN = 8 * HOUR, rows = [];
    core.nights.forEach((n, i) => { const r = h('div', 'jg-n'); r.innerHTML = '<button type="button" class="jg-nb" aria-pressed="true"><b>Noche ' + n.day + '</b><span></span></button><div class="jg-tr"><div class="jg-seg"></div><div class="jg-marks"></div><i class="jg-cur" hidden></i></div>'; tl.appendChild(r);
      if (n.to - n.from < SPAN) { const c = h('i', 'jg-cut'); c.style.left = (n.to - n.from) / SPAN * 100 + '%'; c.dataset.t = 'Fin, ' + RES.clock(n.to); r.querySelector('.jg-tr').appendChild(c); }
      rows.push({ r, b: r.querySelector('.jg-nb'), h: r.querySelector('.jg-nb span'), seg: r.querySelector('.jg-seg'), marks: r.querySelector('.jg-marks'), cur: r.querySelector('.jg-cur'), tr: r.querySelector('.jg-tr') });
      rows[i].b.addEventListener('click', () => { const only = nightOn[i] && nightOn.filter(Boolean).length === 1; nightOn = only ? [true, true, true] : nightOn.map((v, j) => j === i); showNights(); if (map) { map.redraw(); fitMap(); } });
      const pickAt = e => { const q = rows[i].tr.getBoundingClientRect(), t = n.from + (e.clientX - q.left) / q.width * SPAN; let b = -1; evs.forEach((v, j) => { if (RES.night(v.t) === n.day && (b < 0 || Math.abs(v.t - t) < Math.abs(evs[b].t - t))) b = j; }); if (b >= 0 && b !== ei) goEv(b); };
      rows[i].tr.addEventListener('click', pickAt); rows[i].tr.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.buttons) pickAt(e); }); });
    const ax = h('div', 'jg-axis'); ax.setAttribute('aria-hidden', 'true'); ['7pm', '9pm', '11pm', '1am', '3am'].forEach(t => ax.appendChild(h('span', null, t))); tl.appendChild(ax);
    function showNights() { rows.forEach((r, i) => { r.b.setAttribute('aria-pressed', nightOn[i]); r.r.classList.toggle('off', !nightOn[i]); }); }
    function fillNights(name) { const hs = nights(name); core.nights.forEach((n, i) => { const r = rows[i]; r.h.textContent = hs[i] ? RES.span(hs[i]) : 'no entró'; r.b.setAttribute('aria-label', 'Noche ' + n.day + ', ' + (hs[i] ? RES.span(hs[i]) + ' jugadas' : 'no entró') + '. Ver solo esta noche en el mapa'); r.seg.textContent = ''; r.marks.textContent = '';
        for (const [s, e] of ses[name] || []) { const a = Math.max(s, n.from), b = Math.min(e, n.to); if (b <= a) continue; const d = h('i'); d.style.left = (a - n.from) / SPAN * 100 + '%'; d.style.width = 'max(1px, ' + (b - a) / SPAN * 100 + '%)'; r.seg.appendChild(d); }
        for (const v of evs) if (RES.night(v.t) === n.day) { const d = h('i', v.k + (v.shadow ? ' s' : '')); d.style.left = (v.t - n.from) / SPAN * 100 + '%'; r.marks.appendChild(d); } r.cur.hidden = true; }); }
    const et = $('.jg-et');
    function goEv(i) { if (!evs.length) return; ei = (i + evs.length) % evs.length; const v = evs[ei], n = RES.night(v.t); if (!nightOn[n - 1]) { nightOn = [true, true, true]; showNights(); } et.textContent = ''; const a = h('p', 'jg-ew', RES.when(v.t).replace(/^n/, 'N') + '<span>' + (ei + 1) + ' de ' + evs.length + '</span>'), b = h('p', 'jg-el'); if (v.icon && v.icon !== 'banner') b.appendChild(ico(v.icon, 'sm')); b.appendChild(document.createTextNode(v.txt[0])); if (v.who) { b.appendChild(RES.who(v.who, 16)); b.appendChild(document.createTextNode(v.txt[1] || '')); } if (v.lost >= 5) b.appendChild(document.createTextNode(' Perdió ' + v.lost + ' niveles.')); et.append(a, b);
      rows.forEach((r, j) => { r.cur.hidden = j !== n - 1; }); rows[n - 1].cur.style.left = (v.t - core.nights[n - 1].from) / SPAN * 100 + '%';
      marker = v.x != null ? { x: v.x, z: v.z, k: v.k, t0: performance.now() } : null; if (map) { if (marker) { const X = map.view.X(v.x), Z = map.view.Z(v.z); if (map.view.k < 1 || X < 40 || Z < 40 || X > map.view.w - 40 || Z > map.view.h - 40) map.fly(v.x, v.z, 260, 700); } pulse(); } }
    $('.jg-ep').addEventListener('click', () => goEv(ei < 0 ? evs.length - 1 : ei - 1)); $('.jg-en').addEventListener('click', () => goEv(ei + 1));
    let pr = 0; function pulse() { if (!map) return; map.redraw(); if (marker && !RES.still() && performance.now() - marker.t0 < 1500) { if (!pr) pr = requestAnimationFrame(() => { pr = 0; pulse(); }); } }

    /* ---------- the map: their steps, their deaths, their kills ---------- */
    const okNight = t => nightOn[RES.night(t) - 1];
    function trail(ctx, X, Z, name, col, w, filter) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); let last = null; for (const q of pos[name]) { if (q[4] !== 0 || (filter && !filter(q[0]))) { last = null; continue; }
        if (last && q[0] - last[0] <= 130 && last[5] !== 1 && last[5] !== 3 && Math.hypot(q[1] - last[1], q[3] - last[3]) < 420) ctx.lineTo(X(q[1]), Z(q[3])); else ctx.moveTo(X(q[1]), Z(q[3])); last = q; } ctx.stroke(); }
    function layer(ctx, v) { if (!cur) return; const X = v.X, Z = v.Z, bg = UI.cssv('--bg'), col = 'rgb(' + RES.facRgb(P[cur].faction).join() + ')'; ctx.globalAlpha = .55; trail(ctx, X, Z, cur, bg, 4, okNight); ctx.globalAlpha = .95; trail(ctx, X, Z, cur, col, 1.8, okNight); ctx.globalAlpha = 1;
      const px = clamp(Math.round(v.k * 1.4), 2, 3), dot = (x, z, k, big) => { const s = big ? px + 1 : px, a = Math.round(X(x)), b = Math.round(Z(z)); ctx.fillStyle = bg; if (k === 'd') { for (const [i, j] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) ctx.fillRect(a + i * s - s / 2 - 1, b + j * s - s / 2 - 1, s + 2, s + 2); ctx.fillStyle = UI.cssv('--blood'); for (const [i, j] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) ctx.fillRect(a + i * s - s / 2, b + j * s - s / 2, s, s); }
        else { const r = s * 1.5; ctx.fillRect(a - r - 1, b - r - 1, 2 * r + 2, 2 * r + 2); ctx.fillStyle = UI.cssv(k === 'k' ? '--gold' : '--text'); ctx.fillRect(a - r, b - r, 2 * r, 2 * r); } };
      for (const e of evs) if (e.x != null && !e.shadow && okNight(e.t)) dot(e.x, e.z, e.k);
      ctx.font = '500 12px ' + UI.cssv('--font-body'); ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = bg; ctx.fillStyle = UI.cssv('--text'); const sx = X(spawn.x), sz = Z(spawn.z); ctx.beginPath(); ctx.arc(sx, sz, 3, 0, TAU); ctx.stroke(); ctx.fill(); ctx.strokeText('Spawn', sx, sz - 9); ctx.fillText('Spawn', sx, sz - 9);
      if (marker) { const age = (performance.now() - marker.t0) / 1000, a = X(marker.x), b = Z(marker.z); if (age < 1.5 && !RES.still()) { const q = (age % .75) / .75; ctx.globalAlpha = 1 - q; ctx.strokeStyle = UI.cssv('--text'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a, b, 8 + q * 22, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } dot(marker.x, marker.z, marker.k, true); ctx.strokeStyle = bg; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(a, b, 11, 0, TAU); ctx.stroke(); ctx.strokeStyle = UI.cssv('--text'); ctx.lineWidth = 2; ctx.stroke(); } }
    function fitMap(now) { const q = pos[cur].filter(a => a[4] === 0 && okNight(a[0])); if (!q.length || !map) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const a of q) { x0 = Math.min(x0, a[1]); x1 = Math.max(x1, a[1]); z0 = Math.min(z0, a[3]); z1 = Math.max(z1, a[3]); } const m = 60, v = map.view, a = v.w / v.h, w = clamp(Math.max(300, x1 - x0 + 2 * m, (z1 - z0 + 2 * m) * a), 0, 1700 * Math.min(1, a)), d = w / a, cx = clamp((x0 + x1) / 2, w / 2 - 850, 850 - w / 2), cz = clamp((z0 + z1) / 2, d / 2 - 850, 850 - d / 2); map.fit(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, now); }

    /* ---------- what they did ---------- */
    const sec = (t, cls) => { const s = h('section', 'jg-f' + (cls ? ' ' + cls : ''), '<h4>' + t + '</h4>'); return s; };
    const line = (label, body, n) => { const d = h('div', 'jg-l'); d.appendChild(h('span', 'l', esc(label))); const v = h('div', 'v'); [].concat(body).forEach(x => v.append(x)); if (n) v.appendChild(h('span', 'n', esc(n))); d.appendChild(v); return d; };
    function facts(p) { const box = $('.jg-facts'); box.textContent = ''; const T = document.createTextNode.bind(document), people = a => a.slice(0, 3).map(n => RES.who(n, 20));
      /* with the others */
      const a = sec('Con los demás'); if (p.weapon) a.appendChild(line(p.weapon.who.length > 1 ? 'Sus armas' : 'Su arma', p.weapon.who.slice(0, 3).map(w => { const s = h('span', 'jg-it'); if (w !== 'air') s.appendChild(ico(w)); s.append(itemName(w)); return s; }), plural(p.weapon.n, 'vez', 'veces') + (p.weapon.who.length > 1 ? ' cada una' : '')));
      if (p.victim) a.appendChild(line('A quien más mató', people(p.victim.who), plural(p.victim.n, 'vez', 'veces') + (p.victim.who.length > 1 ? ' cada uno' : '')));
      if (p.enemy) a.appendChild(line('Quien más le ganó', people(p.enemy.who), plural(p.enemy.n, 'vez', 'veces') + (p.enemy.who.length > 1 ? ' cada uno' : '')));
      if (!p.victim && !p.enemy) a.appendChild(h('p', 'jg-t', 'No mató a otro jugador ni otro jugador le mató.')); else if (!p.victim) a.appendChild(h('p', 'jg-t', 'No mató a ningún jugador.')); else if (!p.enemy) a.appendChild(h('p', 'jg-t', 'Ningún jugador le mató.'));
      if (p.shadow_kills) a.appendChild(h('p', 'jg-t', 'Además mató ' + plural(p.shadow_kills, 'sombra', 'sombras') + ' de gente que ya no estaba.')); if (p.shadow) a.appendChild(h('p', 'jg-t', 'A su sombra la mataron ' + plural(p.shadow, 'vez', 'veces') + '.')); box.appendChild(a);
      /* what killed them */
      const w = sec('De qué murió'); if (p.why.length) { const ul = h('ul', 'jg-rows'), mx = p.why[0][1]; for (const [k, n] of p.why) { const t = k[0], id = k.slice(2), li = h('li'), nm = t === 'p' ? ['otro jugador', 'otros jugadores'] : t === 'm' ? MOB[id] || [id, id] : CAUSE[id] || [id, id]; li.style.setProperty('--p', n / mx); li.append(t === 'm' && FACES.includes(id) ? ico(id) : ico(t === 'p' ? 'iron_sword' : { fall: 'feather', fire: 'flint_and_steel', lava: 'lava_bucket', drowning: 'water_bucket', starvation: 'bowl' }[id] || 'bone'), h('span', 'g', esc(nm[n === 1 ? 0 : 1])), h('b', null, num(n))); ul.appendChild(li); } w.appendChild(ul); const left = p.deaths - p.why.reduce((q, y) => q + y[1], 0); if (left > 0) w.appendChild(h('p', 'jg-t', left === 1 ? 'Y una vez más, de otra cosa.' : 'Y otras ' + num(left) + ' veces, de otras cosas.')); }
      const hp = []; if (p.taken) hp.push('perdió ' + num(p.taken)); if (p.dealt) hp.push('quitó ' + num(p.dealt)); if (p.blocked) hp.push('paró ' + num(p.blocked) + ' con el escudo'); if (hp.length) w.appendChild(h('p', 'jg-t', 'En corazones: ' + list(hp) + '.')); box.appendChild(w);
      /* the way */
      const tot = total(p), m = sec('Lo que anduvo'); m.appendChild(h('p', 'jg-big', '<b>' + num(tot / 1000, 1) + ' km</b>')); const ways = [['A pie', p.move.foot, 'leather_boots'], ['A caballo', p.move.horse, 'saddle'], ['Por el agua', p.move.water, 'cod'], ['En bote', p.move.boat, 'oak_boat'], ['Trepando', p.move.climb, 'ladder']].filter(x => x[1] >= 20), ul = h('ul', 'jg-rows'), mx = Math.max(...ways.map(x => x[1]));
      for (const [l, v, ic] of ways) { const li = h('li'); li.style.setProperty('--p', v / mx); li.append(ico(ic), h('span', 'g', l), h('b', null, km(v))); ul.appendChild(li); } m.appendChild(ul);
      const s = []; if (tot >= 3400) s.push('Es cruzar el mapa de lado a lado ' + num(tot / 1700) + ' veces.'); if (p.far) s.push('Lo más lejos del spawn: ' + num(p.far) + ' bloques.'); if (p.fall >= 100) s.push('Sumando sus caídas, cayó ' + km(p.fall) + '.'); if (p.zone && p.zone.x != null && p.zone.pct >= 10) s.push('Donde más estuvo fue cerca de ' + (p.zone.near ? 'la ' + p.zone.near : p.zone.x + ', ' + p.zone.z) + ' (' + p.zone.pct + '% del tiempo).'); if (s.length) m.appendChild(h('p', 'jg-t', esc(s.join(' ')))); box.appendChild(m);
      /* blocks: each bar is made of its own block */
      const b = sec('Bloques picados'); b.appendChild(h('p', 'jg-big', '<b>' + num(p.mined.total) + '</b>')); const bl = h('ul', 'jg-bars'), bm = Math.max(1, ...p.mined.top.map(x => x[1])); for (const [id, n, tex] of p.mined.top) { const li = h('li'); li.innerHTML = '<span class="g">' + esc(itemName(id)) + '</span><b>' + num(n) + '</b><i style="--w:' + (Math.sqrt(n / bm) * 100).toFixed(1) + '%;background-image:url(textures/minecraft/block/' + tex + '.png)"></i>'; bl.appendChild(li); } b.appendChild(bl); if (p.mined.top.length > 2) b.appendChild(h('p', 'jg-t', 'Las barras están comprimidas para que quepan todas.')); box.appendChild(b);
      /* creatures */
      if (p.mobs[0]) { const c = sec('Criaturas muertas'); c.appendChild(h('p', 'jg-big', '<b>' + num(p.mobs[0]) + '</b>')); const u = h('ul', 'jg-rows'), mm = p.mobs[1][0][1]; for (const [id, n] of p.mobs[1]) { const li = h('li'); li.style.setProperty('--p', n / mm); li.append(FACES.includes(id) ? ico(id) : id === 'salmon' ? ico('salmon') : ico('bone'), h('span', 'g', esc((MOB[id] || [id, id])[n === 1 ? 0 : 1])), h('b', null, num(n))); u.appendChild(li); } c.appendChild(u); box.appendChild(c); }
      /* made */
      if (p.made.length) { const c = sec('Lo que fabricó'), u = h('ul', 'jg-made'); for (const [id, n, t] of p.made) { const li = h('li'); li.append(ico(id, 'lg'), h('b', null, num(n)), h('span', null, esc(t))); u.appendChild(li); } c.appendChild(u); box.appendChild(c); }
      /* odd things */
      if (p.found.length || p.had.length || p.relics.length) { const c = sec('Reliquias y malditos'); const put = (l, ids, cls) => { if (!ids.length) return; const n = {}; ids.forEach(i => { n[i] = (n[i] || 0) + 1; }); c.appendChild(line(l, Object.keys(n).map(i => { const s = h('span', 'jg-it ' + cls); s.append(ico(i), itemName(i) + (n[i] > 1 ? ' ×' + n[i] : '')); return s; }))); }; put('Tuvo en la mano', p.relics.map(r => 'auyamaland:' + r), 'rel'); put('Encontró', p.found, 'mal'); put('También llevó', p.had, 'mal'); box.appendChild(c); }
      /* and the rest */
      const r = sec('Y además'), g = h('dl', 'jg-misc'); for (const [n, one, many] of [[p.jumps, 'salto', 'saltos'], [Math.round(p.sneak / 60), 'minuto agachado', 'minutos agachado'], [p.chests, 'cofre o barril abierto', 'cofres y barriles abiertos'], [p.diamonds, 'diamante picado', 'diamantes picados'], [p.fish, 'cosa pescada', 'cosas pescadas'], [p.beds, 'vez en la cama', 'veces en la cama'], [p.bred, 'cría', 'crías'], [p.bell, 'campanada', 'campanadas'], [p.sessions, 'entrada al servidor', 'entradas al servidor']]) if (n) { const d = h('div'); d.append(h('dd', null, num(n)), h('dt', null, n === 1 ? one : many)); g.appendChild(d); } r.appendChild(g); box.appendChild(r);
      $('.jg-note').textContent = 'Los totales son las estadísticas del propio juego.' + (J.note.includes(p.name) ? ' Las de ' + p.name + ' se guardaron a las 10:47pm, un cuarto de hora después del final: falta el daño que hizo, y lo demás puede llevar algo de ese rato.' : '') + ' Los saltos no suman distancia: el juego los apunta aparte.'; }

    /* ====================================================================================================================
       Opening one
       ==================================================================================================================== */
    const hash = () => { history.replaceState(history.state, '', '#jugadores/' + encodeURIComponent(cur) + (other ? '/' + encodeURIComponent(other) : '')); };
    const FIVE = p => [[num(p.seconds / 3600, 1), 'horas jugadas'], [num(p.kills), p.kills === 1 ? 'jugador matado' : 'jugadores matados'], [num(p.deaths), p.deaths === 1 ? 'muerte' : 'muertes'], [num(total(p) / 1000, 1), 'km recorridos'], [num(p.mined.total), 'bloques picados']];
    function open(name, scroll) { if (!P[name]) return; const p = P[name], first = card.hidden, f = figs.find(q => q.name === name); if (name === other) other = null; cur = name; card.hidden = false; hint.hidden = true; root.style.setProperty('--fc', RES.facVar(p.faction));
      figs.forEach(q => { const on = q === f; q.b.classList.toggle('on', on); q.b.setAttribute('aria-expanded', on); }); if (!RES.still()) { f.r = 1; if (!run && wallOn) { run = 1; requestAnimationFrame(step); } }
      $('.jg-name').textContent = name; $('.jg-name').classList.toggle('long', name.length > 11); const won = core.winner.names.includes(name); $('.jg-fac').innerHTML = p.faction ? 'De <b>' + esc(p.faction) + '</b>' + (won ? ', que ganó la temporada' : '') : 'Sin facción'; F.cv.setAttribute('aria-label', 'La figura de ' + name + ' con su skin. Arrástrala para girarla.');
      [['.jg-prev', -1, 'Anterior'], ['.jg-next', 1, 'Siguiente']].forEach(([q, d, l]) => { const b = $(q), n = nextTo(d); b.textContent = ''; b.setAttribute('aria-label', l + ': ' + n); b.style.setProperty('--fc', RES.facVar(RES.faction(n))); const i = h('span', null, d < 0 ? I.prev : I.next), t = h('b', null, esc(n)), hd = RES.head(n, 16); if (d < 0) b.append(i, hd, t); else b.append(t, hd, i); });
      $('.jg-nums').innerHTML = FIVE(p).map(([n, l]) => '<div><dd>' + n + '</dd><dt>' + l + '</dt></div>').join(''); $('.jg-type b').textContent = p.type.name; $('.jg-type p').textContent = p.type.reason + (p.type.times ? ' Son ' + num(p.type.times, 1) + ' veces el promedio de todos por hora jugada.' : '');
      F.sk = null; F.yaw = -.45; F.v = 0; F.lift = RES.still() ? 0 : 1; const my = name; Promise.all([skinOf(name), itemOf(p.type.icon), blockOf(wool(p.faction))]).then(([sk, it, bl]) => { if (cur !== my) return; F.sk = sk; F.item = it; F.block = bl; paintF(0); goF(); });
      evs = moments(name); ei = -1; marker = null; nightOn = [true, true, true]; showNights(); fillNights(name); $('.jg-ev').hidden = !evs.length; et.innerHTML = '<p class="jg-ew">' + plural(evs.length, 'momento anotado', 'momentos anotados') + '</p><p class="jg-el">Toca la línea o usa las flechas.</p>'; facts(p);
      if (!map && RES.basemap) map = RES.basemap($('.jg-mapbox'), { height: 'auto', dim: .42, layers: [layer] }); if (map) { map.redraw(); requestAnimationFrame(() => fitMap(!first || RES.still())); }
      closeSave(); if (other) versus(); else { $('.jg-vs').hidden = true; card.classList.remove('vs'); $('.jg-body').hidden = false; $('.jg-bvs').lastChild.data = 'Comparar'; } $('.jg-pick').hidden = true; $('.jg-bvs').setAttribute('aria-expanded', 'false'); hash();
      if (scroll) requestAnimationFrame(() => { card.scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'start' }); $('.jg-name').focus({ preventScroll: true }); }); }
    const nextTo = d => ORDER[(ORDER.indexOf(cur) + d + ORDER.length) % ORDER.length], near = d => { const n = nextTo(d); open(n === other ? ORDER[(ORDER.indexOf(n) + d + ORDER.length) % ORDER.length] : n); }; $('.jg-prev').addEventListener('click', () => near(-1)); $('.jg-next').addEventListener('click', () => near(1));

    /* ====================================================================================================================
       Two of them
       ==================================================================================================================== */
    const pick = $('.jg-pick'), vs = $('.jg-vs');
    $('.jg-bvs').addEventListener('click', () => { if (other) { other = null; vs.hidden = true; card.classList.remove('vs'); $('.jg-body').hidden = false; hash(); if (map) map.redraw(); $('.jg-bvs').lastChild.data = 'Comparar'; pick.hidden = true; return; } const on = pick.hidden; pick.hidden = !on; $('.jg-bvs').setAttribute('aria-expanded', on); if (on) { closeSave(); choose(); } });
    function choose() { pick.innerHTML = '<p>¿Con quién?</p>'; const g = h('div', 'jg-heads'); for (const n of ORDER) if (n !== cur) { const b = h('button'); b.type = 'button'; b.setAttribute('aria-label', 'Comparar con ' + n); b.style.setProperty('--fc', RES.facVar(RES.faction(n))); b.append(RES.head(n, 24), h('span', null, esc(n))); b.addEventListener('click', () => { other = n; pick.hidden = true; versus(); hash(); card.scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'start' }); }); g.appendChild(b); } pick.appendChild(g); }
    function versus() { const A = P[cur], B = P[other]; vs.hidden = false; card.classList.add('vs'); $('.jg-body').hidden = true; $('.jg-bvs').lastChild.data = 'Quitar comparación'; $('.jg-bvs').setAttribute('aria-expanded', 'false'); closeSave();
      const met = (a, b) => deaths.filter(d => !d.shadow && d.killer === a && d.victim === b).length, ab = met(cur, other), ba = met(other, cur);
      vs.innerHTML = '<div class="jg-duo"><div style="--fc:' + RES.facVar(A.faction) + '"><canvas aria-hidden="true"></canvas><b>' + esc(cur) + '</b><span>' + esc(A.type.name) + '</span></div><div style="--fc:' + RES.facVar(B.faction) + '"><canvas aria-hidden="true"></canvas><b>' + esc(other) + '</b><span>' + esc(B.type.name) + '</span></div></div><div class="jg-cmp"></div><p class="jg-t"></p>';
      [[cur, A, .5], [other, B, -.5]].forEach(([n, p, yaw], i) => { const c = vs.querySelectorAll('canvas')[i]; Promise.all([skinOf(n), itemOf(p.type.icon), blockOf(wool(p.faction))]).then(([sk, it, bl]) => { const go = () => { const d = Math.min(3, devicePixelRatio || 1), W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d); if (!W) return; c.width = W; c.height = H; const s = Math.min(H / 46, W / 32.5); draw(c.getContext('2d'), { sk, item: it, block: bl, bh: 8, x: W / 2 + (yaw > 0 ? 0 : TOOL.test(p.type.icon) ? 3.4 : 1) * s, y: H - 11.2 * s, s, yaw, aim: i ? 0 : .95, pitch: .2, hy: 0, hp: 0, t: 0 }); }; go(); new ResizeObserver(go).observe(c); }); });
      const cmp = vs.querySelector('.jg-cmp'), hrs = v => num(v / 3600, 1), R = [['Se mataron entre ellos', ab, ba], ['Horas jugadas', A.seconds, B.seconds, hrs], ['Jugadores matados', A.kills, B.kills], ['Muertes', A.deaths, B.deaths], ['Recorrido', total(A), total(B), km], ['Bloques picados', A.mined.total, B.mined.total], ['Diamantes picados', A.diamonds, B.diamonds], ['Criaturas muertas', A.mobs[0], B.mobs[0]], ['Cofres y barriles abiertos', A.chests, B.chests], ['Cosas pescadas', A.fish, B.fish], ['Saltos', A.jumps, B.jumps], ['Corazones perdidos', A.taken, B.taken]]; if (A.dealt != null && B.dealt != null) R.push(['Corazones quitados', A.dealt, B.dealt]);
      for (const [l, a, b, f] of R) { if (!a && !b) continue; const mx = Math.max(a, b), d = h('div', 'jg-c'); d.innerHTML = '<span class="l">' + l + '</span><b>' + (f || num)(a) + '</b><i class="a" style="--fc:' + RES.facVar(A.faction) + ';--p:' + a / mx + (a < b ? ';opacity:.5' : '') + '"></i><i class="b" style="--fc:' + RES.facVar(B.faction) + ';--p:' + b / mx + (b < a ? ';opacity:.5' : '') + '"></i><b>' + (f || num)(b) + '</b>'; cmp.appendChild(d); }
      vs.querySelector('.jg-t').textContent = ab || ba ? '' : 'Entre ellos no hubo ninguna muerte.'; const go = () => cmp.classList.add('in'); if (RES.still()) go(); else { cmp.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(go)); } }

    /* ====================================================================================================================
       The picture to keep: their figure over the map they walked, always in the dark look
       ==================================================================================================================== */
    const save = $('.jg-save'), probe = h('div'); probe.dataset.theme = 'dark'; probe.hidden = true; root.appendChild(probe); let fmt = 0, blob = null, url = null;
    const tok = n => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillStyle = getComputedStyle(probe).getPropertyValue(n).trim() || '#000'; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
    const FMT = [['Historia', 1080, 1920], ['Publicación', 1080, 1350]];
    const pic = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    async function poster(name, W, H) { const p = P[name], c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), rgb = n => 'rgb(' + tok(n).join() + ')', rgba = (n, a) => 'rgba(' + tok(n).join() + ',' + a + ')', FV = '--f-' + (p.faction ? p.faction.toLowerCase() : 'none');
      const [sk, it, bl, logo, ground] = await Promise.all([skinOf(name), itemOf(p.type.icon), blockOf(wool(p.faction)), pic('logo.png'), pic('data/season3/map/end.webp').then(i => i || pic('textures/map/biomes.png')), document.fonts.load('64px MC'), document.fonts.load('600 32px Geist').catch(() => 0), document.fonts.load('500 32px Geist').catch(() => 0)]);
      const tall = H > 1600, body = 'Geist, system-ui, sans-serif'; x.fillStyle = rgb('--bg'); x.fillRect(0, 0, W, H);
      /* the ground they walked, big pixels, and their steps on it */
      const q = pos[name].filter(a => a[4] === 0), xs = q.map(a => a[1]), zs = q.map(a => a[3]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = clamp(Math.min(W * .94 / Math.max(120, x1 - x0), H * .8 / Math.max(120, z1 - z0)), Math.max(W, H) / 1700, 4), cx = clamp((x0 + x1) / 2, -850 + W / 2 / k, 850 - W / 2 / k), cz = clamp((z0 + z1) / 2, -850 + H / 2 / k, 850 - H / 2 / k), X = v => (v - cx) * k + W / 2, Z = v => (v - cz) * k + H / 2;
      if (ground) { x.imageSmoothingEnabled = false; x.drawImage(ground, X(-850), Z(-850), 1700 * k, 1700 * k); } x.fillStyle = rgba('--bg', .72); x.fillRect(0, 0, W, H);
      x.globalAlpha = .5; trail(x, X, Z, name, rgb(FV), 4); x.globalAlpha = 1;
      let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgba('--bg', .8)); g.addColorStop(.22, rgba('--bg', .1)); g.addColorStop(.5, rgba('--bg', .35)); g.addColorStop(.62, rgba('--bg', .9)); g.addColorStop(1, rgba('--bg', .96)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const Y = tall ? { logo: 150, lw: 520, s: 18, feet: 948, name: 1272, fac: 1326, type: 1428, why: 1486, nums: 1622, foot: 1808 } : { logo: 38, lw: 360, s: 13, feet: 572, name: 826, fac: 874, type: 966, why: 1020, nums: 1138, foot: 1308 };
      if (logo) { x.imageSmoothingEnabled = true; const lh = Y.lw * logo.naturalHeight / logo.naturalWidth; x.drawImage(logo, (W - Y.lw) / 2, Y.logo, Y.lw, lh); }
      draw(x, { sk, item: it, block: bl, bh: 8, x: W / 2 + 2 * Y.s, y: Y.feet, s: Y.s, yaw: -.5, pitch: .2, hy: .18, hp: 0, t: 0, lift: .12 });
      const px = (t, y, size, col, sh, at, al) => { x.font = '400 ' + size + 'px MC'; x.textAlign = al || 'center'; x.textBaseline = 'alphabetic'; const d = size / 8; if (sh !== false) { x.fillStyle = rgb('--mc-shadow'); x.fillText(t, (at == null ? W / 2 : at) + d, y + d); } x.fillStyle = col; x.fillText(t, at == null ? W / 2 : at, y); };
      let size = 128; for (; size > 48; size -= 8) { x.font = '400 ' + size + 'px MC'; if (x.measureText(name).width <= W - 120) break; } px(name, Y.name, size, rgb(FV));
      x.font = '500 34px ' + body; x.textAlign = 'center'; x.fillStyle = rgb('--muted'); x.fillText(p.faction ? (core.winner.names.includes(name) ? 'Ganó la temporada con ' + p.faction : 'De ' + p.faction) : 'Sin facción', W / 2, Y.fac);
      px(p.type.name, Y.type, tall ? 64 : 56, rgb('--gold')); x.font = '500 34px ' + body; x.fillStyle = rgb('--text'); x.fillText(p.type.reason, W / 2, Y.why, W - 100);
      const five = FIVE(p), cw = (W - 96) / 5; let s = 64; for (; s > 40; s -= 8) { x.font = '400 ' + s + 'px MC'; if (five.every(q => x.measureText(q[0]).width <= cw - 34)) break; } five.forEach(([n, l], i) => { const mx = 48 + cw * (i + .5); px(n, Y.nums, s, rgb('--gold'), true, mx); x.font = '500 28px ' + body; x.fillStyle = rgb('--muted'); const ws = l.split(' '); ws.forEach((t, j) => x.fillText(t, mx, Y.nums + 44 + j * 34)); });
      x.font = '500 28px ' + body; x.fillStyle = rgb('--faint'); x.fillText('Tres noches, del 20 al 22 de diciembre de 2026', W / 2, Y.foot); return c; }
    function closeSave() { save.hidden = true; if (url) { URL.revokeObjectURL(url); url = null; } }
    $('.jg-bsave').addEventListener('click', () => { if (!save.hidden) { closeSave(); return; } save.hidden = false; pick.hidden = true; $('.jg-bvs').setAttribute('aria-expanded', 'false');
      save.innerHTML = '<div class="jg-prev-img"><img alt=""></div><div class="jg-sopt"><p class="jg-t">Elige la forma y guárdala o compártela.</p><div class="filters"></div><div class="jg-sact"></div></div>'; const fl = save.querySelector('.filters'); FMT.forEach((f, i) => { const b = h('button', 'btn sm', f[0]); b.type = 'button'; b.setAttribute('aria-pressed', i === fmt); b.addEventListener('click', () => { fmt = i; [...fl.children].forEach((q, j) => q.setAttribute('aria-pressed', j === i)); make(); }); fl.appendChild(b); });
      const act = save.querySelector('.jg-sact'), down = h('button', 'btn', I.save + 'Descargar'), sh = h('button', 'btn', I.share + 'Compartir'), cl = h('button', 'btn icon', I.x); [down, sh, cl].forEach(b => { b.type = 'button'; }); cl.setAttribute('aria-label', 'Cerrar'); sh.hidden = true; act.append(sh, down, cl); cl.addEventListener('click', closeSave);
      const file = () => new File([blob], 'auyamaland-' + cur + '.png', { type: 'image/png' }); down.addEventListener('click', () => { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = 'auyamaland-' + cur + '.png'; document.body.appendChild(a); a.click(); a.remove(); });
      sh.addEventListener('click', () => { if (blob) navigator.share({ files: [file()], title: cur + ' en Auyamaland 3' }).catch(() => {}); });
      async function make() { const im = save.querySelector('img'), box = save.querySelector('.jg-prev-img'), who = cur, f = fmt; box.style.aspectRatio = FMT[f][1] + ' / ' + FMT[f][2]; box.classList.add('is-wait'); try { const c = await poster(who, FMT[f][1], FMT[f][2]), b = await new Promise(r => c.toBlob(r, 'image/png')); if (who !== cur || f !== fmt || save.hidden) return; blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); im.src = url; im.alt = 'La ficha de ' + who; box.classList.remove('is-wait'); let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [file()] })); } catch (e) {} sh.hidden = !can; } catch (e) { console.error('ficha', e); box.classList.remove('is-wait'); save.querySelector('.jg-t').textContent = 'No se pudo dibujar la ficha en este navegador.'; } }
      make(); save.scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'center' }); });

    /* ---------- who asks for a card ---------- */
    RES.bus.addEventListener('player', e => { other = null; open(e.detail, true); });
    const fromHash = () => { const m = /^#jugadores\/([^/]+)(?:\/([^/]+))?$/.exec(location.hash); if (!m) return false; const find = q => ORDER.find(n => n.toLowerCase() === decodeURIComponent(q).toLowerCase()); const a = find(m[1]), b = m[2] && find(m[2]); if (!a) return false; other = b && b !== a ? b : null; open(a, true); return true; };
    addEventListener('hashchange', fromHash); document.addEventListener('auy:theme', () => { if (map) map.redraw(); });
    if (!fromHash() && RES.lastPlayer) open(RES.lastPlayer, true);
  } });
})();
