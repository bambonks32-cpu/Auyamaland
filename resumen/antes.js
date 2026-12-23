/* Antes y después (part "antes"): twelve places drawn from the real blocks of both worlds, one over the other under a line you
   drag, what people did in each, and the whole map with every 4x4 cell somebody changed.
   Data: data/season3/antes.json (places, numbers), antes/<id>-0.webp (before) and -1.webp (after), antes/tiras.webp (the small
   pictures of the buttons, one beside the other), antes/cambios.webp (425x425: red = placed, green = broken, on a log scale). */
RES.part('antes', {
  async mount(el, RES) {
    'use strict';
    const { h, esc, num, whoHTML, who, still } = RES, D = await RES.data('antes'), P = D.places, DIR = 'data/season3/antes/', V = '?v=1';
    const bySelf = s => esc(s).replace(/\{(\w+)\}/g, (m, n) => whoHTML(n)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const root = h('div', 'an'); el.appendChild(root);
    let M = null, grid = null, spot = null;

    /* ---------- the picture with the line ---------- */
    const view = h('div', 'an-view'), stage = h('div', 'an-stage'), after = h('img', 'an-img'), before = h('img', 'an-img an-before');
    for (const i of [after, before]) { i.width = D.size[0]; i.height = D.size[1]; i.draggable = false; i.decoding = 'async'; }
    const line = h('div', 'an-line'), grip = h('button', 'an-grip', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg>');
    grip.type = 'button'; grip.setAttribute('role', 'slider'); grip.setAttribute('aria-label', 'Línea entre el antes y el después'); grip.setAttribute('aria-valuemin', '0'); grip.setAttribute('aria-valuemax', '100');
    const tagA = h('span', 'an-tag is-a', 'Antes'), tagB = h('span', 'an-tag is-b', 'Después'); line.appendChild(grip); stage.append(after, before, tagA, tagB, line);
    const arrow = (l, d, by) => { const b = h('button', 'btn icon', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'); b.type = 'button'; b.setAttribute('aria-label', l); b.addEventListener('click', () => pick((at + by + P.length) % P.length)); return b; };
    const bar = h('div', 'an-bar'), count = h('span', 'an-count'), hint = h('span', 'an-hint', 'Arrastra la línea'); bar.append(arrow('Lugar anterior', 'M15 5l-7 7 7 7', -1), count, arrow('Lugar siguiente', 'M9 5l7 7-7 7', 1), hint);
    view.append(stage, bar);

    let p = 50, anim = 0;
    function set(v) { p = clamp(v, 0, 100); stage.style.setProperty('--p', p + '%'); const n = Math.round(p); grip.setAttribute('aria-valuenow', n); grip.setAttribute('aria-valuetext', n >= 99 ? 'Solo el antes' : n <= 1 ? 'Solo el después' : n + ' % antes, ' + (100 - n) + ' % después'); tagA.classList.toggle('off', p < 14); tagB.classList.toggle('off', p > 84); }
    function glide(to, ms) { cancelAnimationFrame(anim); if (still()) return set(to); const a = p, t0 = performance.now(); const f = now => { const k = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - k, 4); set(a + (to - a) * e); if (k < 1) anim = requestAnimationFrame(f); }; anim = requestAnimationFrame(f); }
    const pc = e => { const r = stage.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
    /* A mouse takes the line where it is pressed. A finger only takes it once it moves sideways, so the page still scrolls over the
       picture (touch-action: pan-y); a tap sends the line there. */
    let d = null;
    const used = () => hint.classList.add('off');
    stage.addEventListener('pointerdown', e => { if (e.button) return; cancelAnimationFrame(anim); const touch = e.pointerType !== 'mouse'; d = { id: e.pointerId, x: e.clientX, y: e.clientY, off: e.target.closest('.an-grip') ? p - pc(e) : 0, live: !touch }; if (!touch) { try { stage.setPointerCapture(e.pointerId); } catch (x) {} stage.classList.add('is-drag'); if (d.off) set(pc(e) + d.off); else glide(pc(e), 160); used(); } });
    stage.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; if (!d.live) { if (Math.abs(e.clientX - d.x) < 5) return; d.live = true; d.off = p - pc(e); try { stage.setPointerCapture(e.pointerId); } catch (x) {} stage.classList.add('is-drag'); used(); } cancelAnimationFrame(anim); set(pc(e) + d.off); });
    const drop = e => { if (!d || e.pointerId !== d.id) return; if (e.type === 'pointerup' && !d.live && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) { glide(pc(e), 320); used(); } d = null; stage.classList.remove('is-drag'); };
    stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop); stage.addEventListener('dragstart', e => e.preventDefault());
    grip.addEventListener('keydown', e => { const s = e.shiftKey ? 10 : 2, k = { ArrowLeft: p - s, ArrowDown: p - s, ArrowRight: p + s, ArrowUp: p + s, PageDown: p - 20, PageUp: p + 20, Home: 0, End: 100 }[e.key]; if (k === undefined) return; e.preventDefault(); cancelAnimationFrame(anim); set(k); used(); });
    grip.addEventListener('click', e => e.preventDefault());

    /* ---------- the facts beside it ---------- */
    const info = h('div', 'an-info'); info.setAttribute('aria-live', 'polite');
    const items = (L, word) => { const r = h('div', 'an-items'); for (const [id, n] of L.slice(0, 4)) { const c = h('div', 'an-it'), s = UI.slot({ id: 'minecraft:' + id }); s.tabIndex = -1; s.setAttribute('aria-label', UI.itemName({ id: 'minecraft:' + id }) + ', ' + num(n) + ' ' + word); c.title = UI.itemName({ id: 'minecraft:' + id }); c.append(s, h('span', null, num(n))); r.appendChild(c); } return r; };
    const side = (n, word, L, cls) => { const b = h('div', 'an-side ' + cls); b.append(h('p', 'an-n', '<b>' + num(n) + '</b> <span>' + word + '</span>')); if (L.length) b.appendChild(items(L, word)); return b; };
    function facts(q) { info.textContent = ''; const top = h('div', 'an-top'); top.append(h('h3', null, esc(q.name)), h('p', 'an-at', esc(q.at) + (q.cut ? '. Se ve sin el techo.' : ''))); info.append(top, h('p', 'an-text', bySelf(q.text)));
      const nums = h('div', 'an-nums'); nums.append(side(q.placed, q.placed === 1 ? 'bloque puesto' : 'bloques puestos', q.put, 'is-put'), side(q.broken, 'bloques rotos', q.took, 'is-took')); info.appendChild(nums);
      if (q.who.length) { const w = h('div', 'an-who'); w.appendChild(h('p', 'an-lab', 'Quién estuvo más tiempo')); for (const [n, m] of q.who) { const r = h('div', 'an-wr'); r.append(who(n, 20), h('span', null, RES.span(m * 60))); w.appendChild(r); } info.appendChild(w); }
      const go = h('button', 'btn sm an-go', 'Ver en el mapa'); go.type = 'button'; go.addEventListener('click', () => { if (!M) return; M.el.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' }); M.fly(q.x, q.z, 220, 1100); say(q.name, num(q.placed) + ' puestos, ' + num(q.broken) + ' rotos'); }); info.appendChild(go); }

    /* ---------- the twelve buttons ---------- */
    const rail = h('div', 'an-rail'); rail.setAttribute('role', 'group'); rail.setAttribute('aria-label', 'Lugares');
    P.forEach((q, i) => { const b = h('button', 'an-th'); b.type = 'button'; const t = h('span', 'an-pic'); t.style.backgroundPosition = (i / (P.length - 1) * 100) + '% 0'; b.append(t, h('span', 'an-nm', esc(q.name))); b.addEventListener('click', () => pick(i)); rail.appendChild(b); q.b = b; });

    /* ---------- choosing one ---------- */
    let at = -1, turn = 0; const kept = {};
    const get = i => kept[i] || (kept[i] = Promise.all([0, 1].map(k => new Promise((ok, no) => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ok(im.src)); im.onerror = () => no(new Error(im.src)); im.src = DIR + P[i].id + '-' + k + '.webp' + V; }))).catch(e => { delete kept[i]; throw e; }));
    async function pick(i, first) { if (i === at) return; at = i; const q = P[i], me = ++turn; P.forEach((o, k) => o.b.setAttribute('aria-pressed', k === i)); count.textContent = (i + 1) + ' de ' + P.length; facts(q); if (M) M.redraw();
      if (!first || rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: q.b.offsetLeft - (rail.clientWidth - q.b.offsetWidth) / 2, behavior: still() || first ? 'auto' : 'smooth' });
      stage.classList.add('is-wait'); stage.classList.remove('is-bad');
      try { const [a, b] = await get(i); if (me !== turn) return; before.src = a; after.src = b; before.alt = 'Antes: ' + q.before + '.'; after.alt = 'Después: ' + q.after + '.'; stage.classList.remove('is-wait'); cancelAnimationFrame(anim); if (still()) set(50); else { set(100); setTimeout(() => { if (me === turn && !d) glide(50, 1100); }, 260); }
        get((i + 1) % P.length).catch(() => {}); }
      catch (e) { if (me === turn) { stage.classList.remove('is-wait'); stage.classList.add('is-bad'); at = -1; } } }
    const bad = h('button', 'an-bad', 'La imagen no cargó. Toca para probar otra vez.'); bad.type = 'button'; bad.addEventListener('pointerdown', e => e.stopPropagation()); bad.addEventListener('click', () => pick(Math.max(0, P.findIndex(q => q.b.getAttribute('aria-pressed') === 'true')))); stage.appendChild(bad);

    const main = h('div', 'an-main'); main.append(view, info); root.append(rail, main);
    root.appendChild(h('p', 'an-note', 'El antes es el mundo recién creado. El después es el que quedó al terminar la noche 3, sin lo que se puso tras el final. Se comparan solo esos dos momentos: lo que alguien puso y otro quitó no aparece. Las cuentas son de lo que cabe en cada imagen, sin agua, hojas, nieve ni cráteres. El tiempo de cada uno sale de una muestra cada dos minutos.'));
    set(50); pick(0, true);

    /* ---------- the whole map ---------- */
    const T = D.total, world = h('div', 'an-world'), head = h('div', 'an-wh'); head.append(h('h3', null, 'Todo el mapa'), h('p', 'muted', 'Los cuadros de color son los pedazos donde alguien puso o rompió algo. De cada 100 columnas de bloques, ' + Math.round(100 - T.share) + ' siguen intactas.'));
    const cols = h('div', 'an-cols'), mapbox = h('div', 'an-map'), tot = h('div', 'an-tot'); tot.append(side(T.placed, 'bloques puestos', T.put, 'is-put'), side(T.broken, 'bloques rotos', T.took, 'is-took'));
    const kinds = h('div', 'filters an-kinds'); let kind = 'todo'; for (const [k, l] of [['todo', 'Todo'], ['puesto', '<i class="is-put"></i>Puesto'], ['roto', '<i class="is-took"></i>Roto']]) { const b = h('button', 'btn sm', l); b.type = 'button'; b.setAttribute('aria-pressed', k === kind); b.addEventListener('click', () => { kind = k; [...kinds.children].forEach(c => c.setAttribute('aria-pressed', c === b)); ink(); M.redraw(); }); kinds.appendChild(b); }
    cols.append(mapbox, tot); world.append(head, kinds, cols); root.appendChild(world);

    const N = D.grid.n, H = Math.ceil(N / 2), mk = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, sheet = mk(N), far = mk(H);
    const chip = h('div', 'an-chip'); chip.setAttribute('role', 'status');
    function say(a, b) { chip.innerHTML = '<b>' + esc(a) + '</b><span>' + esc(b) + '</span>'; chip.classList.add('on'); }
    const un = v => v ? Math.round(Math.expm1(v / 255 * Math.log1p(D.grid.max))) || 1 : 0;
    /* one pixel a cell, and a second sheet where the fuller of each 2x2 answers, so a lone cell still shows with the whole map in view */
    function ink() { if (!grid) return; const A = UI.rgb('--tier-table'), B = UI.rgb('--blood');
      const lay = (cv, n, at) => { const x = cv.getContext('2d'), im = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [a, b] = at(i, j), v = Math.max(a, b); if (!v) continue; const c = a > b ? A : B, o = (j * n + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = Math.min(255, 140 + v * .6); } x.putImageData(im, 0, 0); };
      const cell = (i, j) => { if (i >= N || j >= N) return [0, 0]; const o = (j * N + i) * 4; return [kind === 'roto' ? 0 : grid[o], kind === 'puesto' ? 0 : grid[o + 1]]; };
      lay(sheet, N, cell); lay(far, H, (i, j) => { let m = [0, 0]; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const c = cell(i * 2 + a, j * 2 + b); if (Math.max(...c) > Math.max(...m)) m = c; } return m; }); }
    const cells = (c, v) => { if (!grid) return; const wide = v.k * 4 < 2.2, s = wide ? far : sheet, w = s.width * (wide ? 8 : 4) * v.k; c.imageSmoothingEnabled = false; c.drawImage(s, v.X(-850), v.Z(-850), w, w); };
    const pins = (c, v) => { const gold = UI.cssv('--gold'), ink2 = UI.cssv('--mc-shadow'), txt = UI.cssv('--text');
      if (spot && !spot.pin) { c.strokeStyle = txt; c.lineWidth = 2; const s = Math.max(10, 4 * v.k); c.strokeRect(v.X(spot.x + 2) - s / 2, v.Z(spot.z + 2) - s / 2, s, s); }
      const dot = (q, on) => { const x = Math.round(v.X(q.x)), y = Math.round(v.Z(q.z)), s = on ? 7 : 5; c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = ink2; c.fillRect(-s - 2, -s - 2, 2 * s + 4, 2 * s + 4); c.fillStyle = on ? gold : txt; c.fillRect(-s, -s, 2 * s, 2 * s); c.restore(); };
      P.forEach((q, i) => { if (i !== at) dot(q, false); }); if (at >= 0) dot(P[at], true); };
    function tap(x, z, px, py) { if (x === null) return; let best = null, bd = 24; for (const q of P) { const t = Math.hypot(M.view.X(q.x) - px, M.view.Z(q.z) - py); if (t < bd) { bd = t; best = q; } }
      if (best) { spot = { pin: 1 }; pick(P.indexOf(best)); say(best.name, num(best.placed) + ' puestos, ' + num(best.broken) + ' rotos'); return; }
      const i = Math.floor((x + 850) / 4), j = Math.floor((z + 850) / 4); if (!grid || i < 0 || j < 0 || i >= N || j >= N) return;
      /* a fingertip covers several cells far out: the fullest one near it answers */
      const r = Math.min(4, Math.ceil(8 / (4 * M.view.k))); let q = null, m = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= N || J >= N) continue; const o = (J * N + I) * 4, w = grid[o] + grid[o + 1] - (Math.abs(a) + Math.abs(b)) * 4; if ((grid[o] || grid[o + 1]) && w > m) { m = w; q = [I, J, un(grid[o]), un(grid[o + 1])]; } }
      if (!q) { spot = null; say('Nada por aquí', 'No hay cambios que mostrar.'); } else { spot = { x: q[0] * 4 - 850, z: q[1] * 4 - 850 }; say('Cerca de ' + (spot.x + 2) + ', ' + (spot.z + 2), 'Unos ' + num(q[2]) + ' puestos y ' + num(q[3]) + ' rotos'); } M.redraw(); }
    M = RES.basemap(mapbox, { height: 'auto', dim: .58, layers: [cells, pins], onTap: tap }); M.el.appendChild(chip); M.canvas.setAttribute('role', 'img'); M.canvas.setAttribute('aria-label', 'Mapa del mundo con los pedazos donde alguien puso o rompió bloques: ' + num(T.placed) + ' puestos y ' + num(T.broken) + ' rotos.');
    document.addEventListener('auy:theme', () => { ink(); M.redraw(); });
    const im = new Image(); im.onerror = () => say('El mapa de cambios no cargó', 'Recarga la página.'); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); grid = x.getImageData(0, 0, N, N).data; ink(); M.redraw(); }; im.src = DIR + 'cambios.webp' + V;
  }
});
