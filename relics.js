/* Auyamaland: the relic board (docs/website-contract.md, board), as ten cards on an altar. Phones first: a rail of tall
   cards to swipe through; the one in the middle stands on the altar, awake. A found relic's card shows its face (the
   relic in its own light, a ring of enchanting glyphs turning behind it); every undiscovered slot shows the same sealed
   back (the black silhouette of a relic not found yet, dealt at random, never the slot's own, red light leaking round
   it), so nothing tells which relic it holds or that any slot is different. Under the cards a hotbar of the ten slots;
   under the altar the middle card's reading (who has it, what it does, every hand it passed through) and the latest
   hand-overs across the board. app.js calls Relics.render(board, { relDay, t12 }) whenever the board document changes,
   or Relics.render(null) while it has never been published. */
(function () {
  const U = window.UI, T = window.TXT || {}, h = U.h, esc = U.esc, ROMAN = U.ROMAN || [];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const SLOTS = 10, FEED = 8;

  let root, stage, rail, dock, cap, belowEl, movesEl, emptyEl, countEl, hintEl, prevB, nextB;
  let opts = {}, board = null, slots = [], cards = [], sigs = null, act = -1, centers = [], step = 1, raf = 0, dealt = false, settled = false;

  const defOf = rid => U.RELIC[rid] || { a: ['item/' + rid], b: [], g: '#f0b03c' };
  const holderOf = s => (s.holder && s.holder.name) || ((s.custody || []).slice(-1)[0] || {}).name || '';
  const found = () => slots.filter(s => s.discovered);
  const num = k => ROMAN[k - 1] || String(k);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /* the same numbers every time for one slot, so a re-render never reshuffles the motes */
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SEED = 1 + Math.floor(Math.random() * 2147483000);

  /* ---------- rings of the enchanting table's glyphs, white on clear, used as masks (4 screen pixels a texel) ---------- */
  let glyphs = null;
  const glyphsReady = () => glyphs || (glyphs = Promise.all('abcdefghijklmnopqrstuvwxyz'.split('').map(g => U.loadImg('minecraft/particle/sga_' + g))));
  function ring(n, seed, wide) {
    return glyphsReady().then(ims => {
      const S = 512, P = 4, m = S / 2, c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#fff';
      const snap = v => Math.round(v / P) * P;
      const circle = (r, gap) => { const k = Math.ceil(2 * Math.PI * r / P); for (let i = 0; i < k; i++) { if (gap && i % gap > gap / 2) continue;
        const a = i / k * 2 * Math.PI; x.fillRect(snap(m + r * Math.cos(a)) - P / 2, snap(m + r * Math.sin(a)) - P / 2, P, P); } };
      const R = wide ? 200 : 196, r = rnd(seed);
      circle(R + 30); circle(R - 30);
      if (wide) { circle(R + 46, 6); circle(R - 50, 4); }
      for (let i = 0; i < n; i++) { const im = ims[Math.floor(r() * 26)]; if (!im) continue; const a = i / n * 2 * Math.PI - Math.PI / 2;
        x.drawImage(im, snap(m + R * Math.cos(a)) - 16, snap(m + R * Math.sin(a)) - 16, 32, 32); }
      if (wide) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, px = snap(m + (R + 46) * Math.cos(a)), py = snap(m + (R + 46) * Math.sin(a));
        x.fillRect(px - P * 2, py - P / 2, P * 4, P); x.fillRect(px - P / 2, py - P * 2, P, P * 4); }
      return 'url("' + c.toDataURL('image/png') + '")';
    }).catch(() => '');
  }

  function setup() {
    if (root) return;
    root = document.getElementById('relics'); countEl = document.getElementById('relic-count'); hintEl = document.getElementById('relic-hint');
    root.classList.add('rq');
    root.innerHTML = '<p class="rq-empty" hidden>El tablero todavía no se ha publicado.</p>' +
      '<div class="rq-stage"><span class="rq-halo" aria-hidden="true"></span>' + motes(7, 16, 'rq-embers') +
      '<ol class="rq-rail" aria-label="Las diez reliquias"></ol>' +
      '<button class="rq-nav rq-prev" type="button" aria-label="Reliquia anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>' +
      '<button class="rq-nav rq-next" type="button" aria-label="Reliquia siguiente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>' +
      '<div class="rq-dock" role="group" aria-label="Ir a una reliquia"></div></div>' +
      '<div class="rq-below"><div class="rq-cap" aria-live="polite"></div><div class="rq-feed"><h3>Últimos movimientos</h3><ol class="rq-moves"></ol></div></div>';
    emptyEl = root.querySelector('.rq-empty'); stage = root.querySelector('.rq-stage'); rail = root.querySelector('.rq-rail'); dock = root.querySelector('.rq-dock');
    cap = root.querySelector('.rq-cap'); belowEl = root.querySelector('.rq-below'); movesEl = root.querySelector('.rq-moves');
    prevB = root.querySelector('.rq-prev'); nextB = root.querySelector('.rq-next');
    if (countEl) countEl.setAttribute('aria-live', 'polite');
    ring(14, 3).then(u => { if (u) root.style.setProperty('--rq-ring', u); });
    ring(30, 11, true).then(u => { if (u) root.style.setProperty('--rq-halo', u); });

    rail.addEventListener('scroll', sched, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(() => { const k = act; measure(); if (k >= 0) go(k, true); sched(); }).observe(rail);
    prevB.addEventListener('click', () => go(act - 1)); nextB.addEventListener('click', () => go(act + 1));
    rail.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
      const k = Math.max(0, Math.min(cards.length - 1, act + (e.key === 'ArrowLeft' ? -1 : 1))); go(k); cards[k].b.focus({ preventScroll: true }); });
    rail.addEventListener('focusin', e => { const c = cards.findIndex(x => x.b === e.target); if (c >= 0 && c !== act) go(c); });
    grab();

    /* dealt the first time the altar is seen; every loop pauses while it is off screen */
    if ('IntersectionObserver' in window && !still.matches) {
      new IntersectionObserver(es => es.forEach(e => {
        stage.classList.toggle('is-away', !e.isIntersecting);
        if (e.isIntersecting && e.intersectionRatio > .2 && !dealt && cards.length) deal();
      }), { threshold: [0, .2, .5] }).observe(stage);
    } else { dealt = settled = true; stage.classList.add('is-dealt', 'is-lit', 'is-settled'); }
  }

  /* ---------- the deal: cards rise into place, then the found ones turn over one after another ---------- */
  async function deal() {
    dealt = true; stage.classList.add('is-dealt');
    await wait(650 + Math.min(cards.length, 6) * 70);
    stage.classList.add('is-lit');
    await wait(found().length * 170 + 1300);
    settled = true; stage.classList.add('is-settled');
  }

  /* ---------- render ---------- */
  function render(b, o) {
    if (o) opts = o;
    setup();
    if (!b) { if (!board) { emptyEl.hidden = false; stage.hidden = belowEl.hidden = true; if (countEl) countEl.textContent = ''; } return; }
    board = b; emptyEl.hidden = true; stage.hidden = belowEl.hidden = false;
    const by = {}; (b.slots || []).forEach(s => { if (s && s.slot) by[s.slot] = s; });
    const n = Math.max(SLOTS, ...Object.keys(by).map(Number));
    slots = [];
    for (let k = 1; k <= n; k++) { const s = by[k]; slots.push(s && s.discovered && s.relic ? s : { slot: k, discovered: false }); }
    /* every sealed card shows the silhouette of a relic nobody has found yet, dealt at random once a visit (never the slot's
       own: the board doesn't say it); the sealed cards beyond the relics left (the last-numbered: X while it is sealed) show a
       shape of no relic (VOID) and nine question marks for a name; a found card's back shows its own */
    const ids = Object.keys(U.RELIC), gone = new Set(slots.filter(s => s.discovered).map(s => s.relic)), deal = rnd(SEED + gone.size * 31);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(deal() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const left = mix(ids.filter(id => !gone.has(id))), sealed = slots.filter(s => !s.discovered);
    sealed.forEach((s, k) => { s.shape = k < left.length ? left[k] : '?'; });
    slots.forEach(s => { if (s.discovered) s.shape = s.relic; });

    const keep = act >= 0 && cards[act] ? cards[act].s.slot : null;
    const next = slots.map(s => s.discovered ? [s.relic, holderOf(s), (s.custody || []).length].join('|') : '');
    let start = 0;
    if (keep) start = Math.max(0, slots.findIndex(s => s.slot === keep));
    else { const last = latest()[0]; if (last) start = slots.indexOf(last.s); }

    rail.innerHTML = ''; dock.innerHTML = ''; cards = []; act = -1; capFor = '';
    /* turn order: the middle card first, then outward */
    const order = slots.map((s, i) => i).filter(i => slots[i].discovered).sort((a, b) => Math.abs(a - start) - Math.abs(b - start) || a - b);
    slots.forEach((s, i) => {
      const c = card(s, i, order.indexOf(i), Math.abs(i - start)); cards.push(c); rail.appendChild(c.li); dock.appendChild(sock(s, i));
      if (sigs && settled) { if (s.discovered && !sigs[i]) c.fresh = true; else if (s.discovered && sigs[i] !== next[i]) c.burst = true; }
    });
    sigs = next;
    measure(); go(start, true); frame();
    /* a relic found or passed on while you watch: it turns over, or flares */
    cards.forEach(c => {
      if (c.fresh && !still.matches) { c.b.classList.add('is-turned'); c.b.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => { c.b.classList.remove('is-turned'); flare(c, 450); })); }
      else if (c.burst) flare(c, 0);
    });

    const f = found().length;
    stage.style.setProperty('--found', (f / n).toFixed(3));
    if (countEl) { const t = f + ' de ' + n + ' descubiertas'; if (countEl.dataset.t !== t) { countEl.dataset.t = t; countEl.innerHTML = '<b>' + f + '</b> de ' + n + ' descubiertas'; } }
    if (hintEl) hintEl.textContent = f ? ' Desliza las cartas para ver quién tiene cada una.' : '';
    prevB.hidden = nextB.hidden = n < 2;
    renderFeed();
  }

  function motes(seed, count, cls) {
    const r = rnd(seed * 7919 + 13); let out = '<span class="' + cls + '" aria-hidden="true">';
    for (let i = 0; i < count; i++) out += '<i style="--x:' + (8 + r() * 84).toFixed(1) + '%;--dx:' + ((r() - .5) * 28).toFixed(1) + 'px;--d:' + (5 + r() * 6).toFixed(2) + 's;--dl:-' + (r() * 11).toFixed(2) + 's;--s:' + (r() < .3 ? 3 : 2) + 'px"></i>';
    return out + '</span>';
  }

  /* every undiscovered slot gets exactly this back: a relic's black silhouette sealed in a circle and a
     diamond, red light leaking round it, smoke and ash, the same words */
  const SIGIL = '<svg class="rq-sigil" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="22"/><path d="M50 15 85 50 50 85 15 50Z"/>' +
    '</svg>';
  const SHAPE = '<span class="rq-shape"></span>';
  /* the silhouette, the black shape of the relic's own texture */
  /* the card past the relics left gets a shape of no relic in the game, pixel by pixel: a horned demon's head, solid as every
     silhouette is (a hole would say the texture has one) */
  const VOID = ['#..............#', '##............##', '.##..........##.', '.###........###.', '..####....####..', '..############..', '.##############.', '.##############.', '.##############.', '.##############.', '..############..', '..############..', '...##########...', '...##########...', '....########....', '.....######.....'];
  /* a silhouette is centred by what it draws, not by its 16x16 square (a texture's drawing sits off its middle): its first
     frame cut to its opaque pixels and laid in the middle of a canvas at twice its size, so every shape keeps one scale */
  function centred(c, src, w) {
    const t = document.createElement('canvas'); t.width = t.height = w; const tx = t.getContext('2d'); tx.drawImage(src, 0, 0, w, w, 0, 0, w, w);
    const d = tx.getImageData(0, 0, w, w).data; let x0 = w, y0 = w, x1 = -1, y1 = -1;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return; const S = 2 * w, bw = x1 - x0 + 1, bh = y1 - y0 + 1; c.width = c.height = S; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(t, x0, y0, bw, bh, S / 2 - bw, S / 2 - bh, 2 * bw, 2 * bh);
  }
  function shape(el, id) { if (!el) return;
    const c = h('canvas'); c.width = c.height = 32; c.setAttribute('aria-hidden', 'true'); el.appendChild(c);
    if (id === '?') { const v = document.createElement('canvas'); v.width = v.height = 16; const vx = v.getContext('2d'); vx.fillStyle = '#fff';
      VOID.forEach((row, y) => [...row].forEach((p, xx) => { if (p === '#') vx.fillRect(xx, y, 1, 1); })); centred(c, v, 16); return; }
    // its own loader, not U.loadImg: a phone on a weak connection can lose one picture, and a card must never stay blank, so
    // a failed load is asked again (three times, further apart, past any cache) instead of remembered
    const def = U.RELIC[id]; if (!def) return; const paths = [].concat(def.a);
    const load = k => { const im = new Image(); let p = 0; const src = n => 'textures/' + paths[n] + '.png' + (k ? '?r=' + k : '');
      im.onload = () => centred(c, im, im.naturalWidth);
      im.onerror = () => { if (++p < paths.length) im.src = src(p); else if (k < 3) setTimeout(() => load(k + 1), 1500 * (k + 1)); };
      im.src = src(0); };
    load(0);
  }
  function back(s) {
    const dark = s.shape === '?';
    return '<span class="rq-face rq-back" aria-hidden="true"><span class="rq-num">' + num(s.slot) + '</span>' +
      '<span class="rq-seal">' + (dark ? '<span class="rq-vrays"></span>' : '') + '<span class="rq-ring"></span><span class="rq-leak"></span>' + SIGIL + SHAPE + '</span>' +
      '<span class="rq-smoke"></span>' + motes(s.slot + 101, dark ? 9 : 5, 'rq-ash') + (dark ? motes(s.slot + 303, 16, 'rq-embers') : '') +
      '<span class="rq-plate"><span class="rq-name">' + (dark ? '?????????' : 'Sin descubrir') + '</span></span><span class="rq-shade"></span></span>';
  }

  function card(s, i, o, k) {
    const li = h('li', 'rq-slot'), deal = h('div', 'rq-deal'), tilt = h('div', 'rq-tilt'), b = h('button', 'rq-card ' + (s.discovered ? 'is-found' : 'is-veiled') + (s.shape === '?' ? ' is-void' : ''));
    b.type = 'button'; li.style.setProperty('--k', Math.min(k, 6)); li.style.setProperty('--rz', ((i % 2 ? 1 : -1) * (3 + (i * 7) % 5)) + 'deg');
    b.style.setProperty('--o', Math.max(0, o)); b.style.setProperty('--ph', '-' + ((s.slot * 1.37) % 7).toFixed(2) + 's');
    b.innerHTML = back(s);
    shape(b.querySelector('.rq-shape'), s.shape);
    const c = { li, b, s, im: null, def: null };
    if (s.discovered) {
      const def = defOf(s.relic), who = holderOf(s); c.def = def;
      b.style.setProperty('--c', def.g);
      b.setAttribute('aria-label', 'Reliquia ' + num(s.slot) + ': ' + s.name + (who ? ', la tiene ' + who : ''));
      const face = h('span', 'rq-face rq-front'); face.setAttribute('aria-hidden', 'true');
      face.innerHTML = '<span class="rq-num">' + num(s.slot) + '</span><span class="rq-light"><span class="rq-rays"></span><span class="rq-glow"></span><span class="rq-pool"></span></span>' +
        '<span class="rq-ring"></span>' + motes(s.slot, 9, 'rq-motes');
      const relic = h('span', 'rq-relic'), fl = h('span', 'rq-float'), im = U.animTex(def.a, s.relic); im.setAttribute('aria-hidden', 'true');
      fl.appendChild(im); relic.appendChild(fl); face.appendChild(relic); c.im = im;
      face.insertAdjacentHTML('beforeend', '<span class="rq-sheen"></span><span class="rq-burst"></span><span class="rq-plate"><span class="rq-name">' + esc(s.name) + '</span>' +
        '<span class="rq-holder" translate="no">' + esc(who) + '</span></span><span class="rq-shade"></span>');
      b.appendChild(face);
    } else b.setAttribute('aria-label', 'Reliquia ' + num(s.slot) + ': sin descubrir');
    b.addEventListener('click', () => press(i));
    /* the card in the middle leans toward a mouse and its sheen follows it */
    b.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !fine.matches || still.matches || i !== act) return; const r = b.getBoundingClientRect();
      tilt.style.setProperty('--tx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3)); tilt.style.setProperty('--ty', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3)); });
    b.addEventListener('pointerleave', () => { tilt.style.setProperty('--tx', 0); tilt.style.setProperty('--ty', 0); });
    tilt.appendChild(b); deal.appendChild(tilt); li.appendChild(deal);
    return c;
  }

  function sock(s, i) {
    const b = h('button', 'rq-sock' + (s.discovered ? ' is-found' : '') + (s.shape === '?' ? ' is-void' : '')); b.type = 'button';
    b.setAttribute('aria-label', 'Reliquia ' + num(s.slot) + (s.discovered ? ': ' + s.name : ': sin descubrir'));
    if (s.discovered) { const def = defOf(s.relic), im = U.animTex(def.a, s.relic); im.setAttribute('aria-hidden', 'true'); b.style.setProperty('--c', def.g); b.appendChild(im); }
    else { b.insertAdjacentHTML('beforeend', SHAPE); shape(b.lastChild, s.shape); }
    b.addEventListener('click', () => go(i));
    return b;
  }

  function flare(c, delay) { if (still.matches) return; setTimeout(() => { c.b.classList.remove('is-flare'); void c.b.offsetWidth; c.b.classList.add('is-flare'); setTimeout(() => c.b.classList.remove('is-flare'), 1500); }, delay); }

  /* ---------- the rail: where each card stands against the middle ---------- */
  function measure() { if (!cards.length) return; centers = cards.map(c => c.li.offsetLeft + c.li.offsetWidth / 2); step = cards.length > 1 ? (centers[1] - centers[0]) || 1 : 1; }
  function sched() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0; if (!cards.length) return;
    const mid = rail.scrollLeft + rail.clientWidth / 2; let best = 0, bd = Infinity;
    cards.forEach((c, i) => {
      const d = (centers[i] - mid) / step, a = Math.abs(d); if (a < bd) { bd = a; best = i; }
      const st = c.li.style; st.setProperty('--d', Math.max(-3, Math.min(3, d)).toFixed(3)); st.setProperty('--ad', Math.min(a, 3).toFixed(3));
      st.setProperty('--dc', Math.max(-1, Math.min(1, d)).toFixed(3)); st.zIndex = String(40 - Math.round(Math.min(a, 3) * 10));
    });
    if (best !== act) activate(best);
  }
  function go(i, now) {
    if (!cards.length) return; i = Math.max(0, Math.min(cards.length - 1, i));
    const left = centers[i] - rail.clientWidth / 2;
    if (now || still.matches) rail.scrollLeft = left; else rail.scrollTo({ left, behavior: 'smooth' });
  }

  function activate(i) {
    const prev = cards[act]; if (prev) { prev.li.classList.remove('is-active'); if (prev.im) prev.im.set(prev.def.a); }
    act = i; const c = cards[i]; c.li.classList.add('is-active');
    if (c.im && c.def.b && c.def.b.length) c.im.set(c.def.b.concat(c.def.a));
    if (c.def) stage.style.setProperty('--amb', c.def.g); else stage.style.removeProperty('--amb');
    [...dock.children].forEach((d, k) => { d.classList.toggle('is-on', k === i); if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    prevB.disabled = i === 0; nextB.disabled = i === cards.length - 1;
    reading(c.s);
  }

  /* a tap: another card comes to the middle; the middle one answers */
  function press(i) {
    if (i !== act) return go(i);
    const c = cards[i]; if (still.matches) return;
    const cls = c.s.discovered ? 'is-pulse' : 'is-shake';
    c.b.classList.remove(cls); void c.b.offsetWidth; c.b.classList.add(cls); setTimeout(() => c.b.classList.remove(cls), 900);
    if (c.s.discovered) flare(c, 0);
  }

  /* mouse drag on the rail (touch scrolls natively) */
  function grab() {
    let g = null, moved = false;
    rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; g = { x: e.clientX, l: rail.scrollLeft, k: act, dx: 0 }; moved = false; });
    addEventListener('pointermove', e => { if (!g) return; const dx = e.clientX - g.x;
      if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add('is-drag'); }
      if (moved) { g.dx = dx; rail.scrollLeft = g.l - dx; } });
    addEventListener('pointerup', () => { if (!g) return; const was = moved, s = g; g = null; if (!was) return;
      rail.classList.remove('is-drag'); frame();
      let k = act; if (k === s.k && Math.abs(s.dx) > step * .12) k += s.dx < 0 ? 1 : -1; go(k); });
    rail.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    rail.addEventListener('dragstart', e => e.preventDefault());
  }

  /* ---------- the middle card's reading ---------- */
  function deed(c) {
    const n = '<b translate="no">' + esc(c.name) + '</b>', f = '<b translate="no">' + esc(c.from_name || '') + '</b>';
    return c.action === 'found' ? n + ' la encontró' : c.action === 'recovered' ? n + ' la recuperó de ' + f : n + ' se la quitó a ' + f; }
  const when = c => [c.day != null ? 'Día ' + esc(String(c.day)) : '', esc(c.time || '')].filter(Boolean).join(', ');
  let capFor = '';
  function reading(s) {
    const key = s.discovered ? [s.slot, s.relic, holderOf(s), (s.custody || []).length, s.last_equipped].join('|') : s.shape === '?' ? 'void' : 'veiled';
    if (key === capFor) return; capFor = key;
    if (!s.discovered) {
      cap.style.removeProperty('--c');
      cap.innerHTML = '<h3 class="rq-cap-name is-veiled">' + (s.shape === '?' ? '?????????' : 'Sin descubrir') + '</h3><p class="rq-cap-desc">Sellada. Nadie la ha equipado todavía.</p>';
    } else {
      const def = defOf(s.relic), who = holderOf(s), desc = (T.reliquias || {})[s.relic] || [], chain = s.custody || [];
      cap.style.setProperty('--c', def.g);
      let at = '';
      if (s.last_equipped && opts.relDay && opts.t12) { const t = opts.t12(s.last_equipped); if (t) at = 'Equipada por última vez ' + opts.relDay(s.last_equipped) + ' a las ' + t; }
      cap.innerHTML = '<h3 class="rq-cap-name">' + esc(s.name) + '</h3>' + ((T.reliquias_resumen || {})[s.relic] ? '<p class="rq-cap-desc">' + esc(T.reliquias_resumen[s.relic]) + '</p>' : '') + (desc.length ? '<div class="rq-fx">' + desc.map(([when, time, list]) => '<div class="rq-fx-b"><p class="rq-fx-h">' + esc(when) + (time ? ' <span class="rq-fx-t">' + esc(time) + '</span>' : '') + '</p>' + (list.length ? '<ul>' + list.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</div>').join('') + '</div>' : '') +
        (who ? '<div class="rq-cap-who"><span class="rq-lab">La tiene</span><span class="rq-who" translate="no">' + esc(who) + '</span>' + (at ? '<span class="rq-at">' + esc(at) + '</span>' : '') + '</div>' : '') +
        (chain.length ? '<h4 class="rq-cap-h">Historial</h4><ol class="rq-chain">' + chain.slice().reverse().map((c, i) =>
          '<li class="act-' + esc(c.action) + (i === 0 ? ' is-now' : '') + '" style="--k:' + Math.min(i, 10) + '"><span class="rq-node" aria-hidden="true"></span>' +
          '<p class="rq-act">' + deed(c) + '</p><p class="rq-when">' + when(c) + '</p></li>').join('') + '</ol>' : '');
    }
    if (!still.matches && dealt) cap.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }

  /* ---------- the latest hand-overs across every relic ---------- */
  const mins = c => { const m = String(c.time || '').match(/(\d+):(\d+)\s*(am|pm)/i); if (!m) return 0; const hh = (+m[1] % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0); return ((hh + 5) % 24) * 60 + +m[2]; };
  function latest() {
    const all = []; found().forEach(s => (s.custody || []).forEach((c, i) => all.push({ s, c, i })));
    const byTs = all.length && all.every(x => x.c.ts && !isNaN(Date.parse(x.c.ts)));
    return all.sort((x, y) => byTs ? Date.parse(y.c.ts) - Date.parse(x.c.ts) : (y.c.day * 1440 + mins(y.c)) - (x.c.day * 1440 + mins(x.c)) || y.i - x.i);
  }
  function renderFeed() {
    const all = latest();
    movesEl.innerHTML = '';
    if (!all.length) { movesEl.innerHTML = '<li class="rq-none">Nadie ha equipado una reliquia todavía.</li>'; return; }
    all.slice(0, FEED).forEach(({ s, c }, k) => {
      const def = defOf(s.relic), li = h('li'), b = h('button', 'rq-move act-' + c.action); b.type = 'button'; li.style.setProperty('--k', k);
      const ic = h('span', 'rq-mini'), im = U.animTex(def.a, s.relic); im.setAttribute('aria-hidden', 'true'); ic.style.setProperty('--c', def.g); ic.appendChild(im);
      b.appendChild(ic);
      b.insertAdjacentHTML('beforeend', '<span class="rq-move-t"><span class="rq-move-r">' + esc(s.name) + '</span> <span class="rq-move-a">' + deed(c) + '</span></span><span class="rq-move-w">' + when(c) + '</span>');
      b.addEventListener('click', () => { const i = slots.indexOf(s), r = stage.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) stage.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' });
        go(i); });
      li.appendChild(b); movesEl.appendChild(li); });
  }

  window.Relics = { render };
})();
