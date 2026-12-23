/* Los premios: the awards as a ceremony. The four who won stand on their blocks first; then 23 sealed cards that turn over
   one at a time or all at once. On a phone they are a deck to swipe with a chest of slots under it; from 700px a grid.
   Every number and sentence comes ready from data/season3/premios.json, computed from the server's log. */
RES.part('premios', { async mount(el, RES) {
  'use strict';
  const { h, esc, still } = RES, D = await RES.data('premios'), wide = matchMedia('(min-width: 700px)');
  const SVG = { save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' };
  /* {name} in a sentence is a player, [FACTION] a faction */
  const rich = s => esc(s).replace(/\{([\w]+)\}/g, (_, n) => RES.whoHTML(n)).replace(/\[([A-Z0-9]+)\]/g, (_, f) => '<b class="res-name" style="--fc:' + RES.facVar(f) + '">' + f + '</b>');
  const plain = s => s.replace(/[{}\[\]]/g, '');
  const clockS = t => { const c = RES.clock(t); return c.slice(0, -2) + ':' + String(t % 60).padStart(2, '0') + c.slice(-2); };
  const button = (cls, html, fn, label) => { const b = h('button', cls, html); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };

  /* ---------- a player standing, seen from the front, 16x32, from their skin ---------- */
  function drawBody(x, img, ox, oy, k) { const p = (sx, sy, w, hh, dx, dy) => x.drawImage(img, sx, sy, w, hh, ox + dx * k, oy + dy * k, w * k, hh * k);
    if (drawBody.slim.get(img) === undefined) { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(img, 54, 24, 1, 1, 0, 0, 1, 1); drawBody.slim.set(img, g.getImageData(0, 0, 1, 1).data[3] === 0); }
    const a = drawBody.slim.get(img) ? 3 : 4;
    p(4, 20, 4, 12, 4, 20); p(4, 36, 4, 12, 4, 20); p(20, 52, 4, 12, 8, 20); p(4, 52, 4, 12, 8, 20);
    p(20, 20, 8, 12, 4, 8); p(20, 36, 8, 12, 4, 8);
    p(44, 20, a, 12, 4 - a, 8); p(44, 36, a, 12, 4 - a, 8); p(36, 52, a, 12, 12, 8); p(52, 52, a, 12, 12, 8);
    p(8, 8, 8, 8, 4, 0); p(40, 8, 8, 8, 4, 0); }
  drawBody.slim = new WeakMap();
  function body(name) { const c = document.createElement('canvas'); c.width = 16; c.height = 32; c.className = 'px pm-body'; c.setAttribute('aria-hidden', 'true');
    RES.skin(name).then(i => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; drawBody(x, i, 0, 0, 1); }); return c; }

  /* ---------- the winner ---------- */
  const W = D.winner, stage = h('div', 'pm-win'); stage.style.setProperty('--fc', RES.facVar(W.faction));
  const four = h('ul', 'pm-four');
  W.players.forEach((p, i) => { const li = h('li'); li.style.setProperty('--i', i); const b = button('pm-stand', '', () => RES.openPlayer(p.name), 'Ver la ficha de ' + p.name); b.append(body(p.name)); li.append(b, h('b', 'pm-name', esc(p.name)), h('p', null, esc(p.line))); four.append(li); });
  const lines = h('ul', 'pm-lines', W.players.map(p => '<li>' + RES.whoHTML(p.name) + ' ' + esc(p.line[0].toLowerCase() + p.line.slice(1)) + '</li>').join(''));
  stage.append(h('h3', 'pm-won', 'Ganó <b>' + esc(W.faction) + '</b>'), h('p', 'pm-wonline', esc(W.line)), four, lines,
    button('btn sm pm-winsave', SVG.save + '<span>Guardar imagen</span>', e => save(winCard(), e.currentTarget)));
  const winCard = () => ({ id: 'ganadores', title: 'Ganó ' + W.faction, winners: W.players.map(p => p.name), value: '', unit: '', line: W.line, fac: W.faction });
  /* pixel confetti, once, the first time the four are on screen */
  let thrown = false;
  function confetti() { if (thrown) return; thrown = true; stage.classList.add('is-on'); if (still()) return;
    const c = document.createElement('canvas'), r = stage.getBoundingClientRect(), S = 6; c.className = 'pm-confetti'; c.setAttribute('aria-hidden', 'true'); c.width = Math.ceil(r.width / S); c.height = Math.ceil(r.height / S); stage.append(c);
    const x = c.getContext('2d'), cols = [RES.facRgb(W.faction), RES.facRgb(W.faction), UI.rgb('--gold'), UI.rgb('--text')].map(v => 'rgb(' + v + ')'), bits = [];
    for (let i = 0; i < 150; i++) { const left = i % 2; bits.push({ x: left ? 0 : c.width, y: c.height * .55, vx: (left ? 1 : -1) * (.12 + Math.random() * .75) * Math.sqrt(c.width / 60), vy: -(.5 + Math.random() * .85) * Math.sqrt(c.height / 60), c: cols[i % cols.length], d: Math.random() * 350, w: 1 + (i % 5 === 0), f: Math.random() * 9 }); }
    let last = performance.now(); const t0 = last;
    (function step(now) { const dt = Math.min(50, now - last) / 16.7; last = now; x.clearRect(0, 0, c.width, c.height); let live = 0;
      for (const b of bits) { if (now - t0 < b.d) { live++; continue; } b.vy += .022 * dt; b.vx *= Math.pow(.985, dt); if (b.vy > .32) b.vy = .32; b.x += (b.vx + Math.sin(now / 260 + b.f) * .08) * dt; b.y += b.vy * dt; if (b.y > c.height) continue; live++; x.fillStyle = b.c; x.fillRect(Math.round(b.x), Math.round(b.y), b.w, Math.sin(now / 130 + b.f) > 0 ? 1 : b.w); }
      if (live && now - t0 < 9000 && c.isConnected) requestAnimationFrame(step); else c.remove(); })(last); }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); confetti(); } }, { threshold: .6 }); io.observe(four);

  /* ---------- the cards ---------- */
  const bar = h('div', 'pm-bar'), count = h('p', 'pm-count'); count.setAttribute('aria-live', 'polite');
  const all = button('btn sm', '', () => { const open = cards.every(c => c.open); if (open) cards.forEach(c => turn(c, false)); else { let i = 0; const here = wide.matches ? 0 : at; for (const c of [...cards.slice(here), ...cards.slice(0, here)]) if (!c.open) { const k = still() ? 0 : i++ * 55; setTimeout(() => turn(c, true, true), k); } } });
  bar.append(count, all);
  const deck = h('div', 'pm-deck'), chest = h('div', 'pm-chest'); deck.setAttribute('role', 'list');
  const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); e.target.append(ITEMS.icon(e.target._icon, { fill: 1 })); } }), { rootMargin: '400px 400px' });
  const cards = D.awards.map((a, i) => { const li = h('div', 'pm-card'); li.setAttribute('role', 'listitem'); const inn = h('div', 'pm-in');
    const front = button('pm-face pm-front', '', () => turn(c, true), a.title + '. Voltear la carta'); const ic = h('span', 'pm-ic'); near.observe(ic); ic._icon = a.icon; front.append(ic, h('b', null, esc(a.title)));
    const back = h('div', 'pm-face pm-back'), val = h('b', 'pm-val', esc(a.value)); if (a.value.length > 7) val.classList.add('long');
    const who = h('div', 'pm-who n' + a.winners.length); who.append(...(a.faction ? [h('b', 'pm-fac', esc(a.faction))] : []), ...a.winners.map(n => RES.who(n, a.winners.length > 1 ? 24 : 40))); if (a.faction) who.style.setProperty('--fc', RES.facVar(a.faction));
    const acts = h('div', 'pm-acts'); acts.append(button('btn sm', 'Ver el registro', () => evidence(a)), button('btn sm icon', SVG.save, e => save(a, e.currentTarget), 'Guardar imagen: ' + a.title));
    back.append(h('h3', null, esc(a.title)), who, h('p', 'pm-num', ''), h('p', 'pm-line', rich(a.line)), acts); back.querySelector('.pm-num').append(val, h('span', null, esc(a.unit))); back.tabIndex = -1;
    inn.append(front, back); li.append(inn); deck.append(li);
    const s = button('slot pm-slot', '', () => { go(i); if (!c.open) setTimeout(() => turn(c, true), still() ? 0 : 320); }, a.title); s.append(ITEMS.icon(a.icon, { fill: .7 })); chest.append(s);
    const c = { a, li, front, back, val, slot: s, open: false }; return c; });
  function turn(c, open, quiet) { if (c.open === open) return; c.open = open; c.li.classList.toggle('is-open', open); c.slot.classList.toggle('is-open', open);
    const old = c.slot.querySelector('.res-head'); if (old) old.remove(); if (open) c.slot.append(RES.head(c.a.winners[0], 28)); c.slot.setAttribute('aria-label', c.a.title + (open ? ': ' + c.a.winners.join(', ') : ''));
    if (open && /^\d\d+$/.test(c.a.value) && window.FX && FX.tick) { delete c.val.dataset.v; FX.tick(c.val, +c.a.value, { duration: 900 }); }
    if (open && !quiet) c.back.focus({ preventScroll: true }); tell(); }
  function tell() { const n = cards.filter(c => c.open).length; count.textContent = n ? n + ' de ' + cards.length + ' abiertos' : cards.length + ' premios cerrados. ' + (matchMedia('(pointer: coarse)').matches ? 'Toca' : 'Haz clic en') + ' uno para voltearlo.'; all.textContent = n === cards.length ? 'Cerrar todos' : 'Voltear todos'; }
  /* the deck on a phone: which card is in the middle */
  let at = 0; const pitch = () => cards[1].li.offsetLeft - cards[0].li.offsetLeft;
  function go(i) { deck.scrollTo({ left: i * pitch(), behavior: still() ? 'auto' : 'smooth' }); }
  function mark() { const i = Math.max(0, Math.min(cards.length - 1, Math.round(deck.scrollLeft / (pitch() || 1)) || 0)); cards[at].slot.classList.remove('sel'); cards[at].slot.removeAttribute('aria-current'); at = i; cards[at].slot.classList.add('sel'); cards[at].slot.setAttribute('aria-current', 'true'); }
  let raf = 0; deck.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; mark(); }); }, { passive: true });
  el.append(stage, bar, deck, chest); tell(); if (!wide.matches) requestAnimationFrame(mark);

  /* ---------- the evidence: what the log says, in plain words ---------- */
  let dlg = null;
  function evidence(a) { if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'pm-dlg'; el.append(dlg); dlg.addEventListener('click', e => { if (e.target === dlg) close(); }); }
    const box = h('div', 'pm-ev'), head = h('header'), scroll = h('div', 'pm-evs'); dlg.setAttribute('aria-label', a.title);
    head.append(h('h3', null, esc(a.title)), button('btn sm icon', SVG.x, close, 'Cerrar'));
    const who = h('div', 'pm-who'); who.append(...a.winners.map(n => RES.who(n, 24))); who.addEventListener('click', e => { if (e.target.closest('.res-who')) close(); });
    scroll.append(who, h('p', 'pm-line', rich(a.line))); if (a.note) scroll.append(h('p', 'pm-note', rich(a.note)));
    if (a.rest) { const t = h('dl', 'pm-rest'); for (const [k, v] of a.rest.rows) t.append(h('dt', null, rich(k)), h('dd', null, esc(String(v)))); scroll.append(h('h4', null, esc(a.rest.title)), t); }
    if (a.log) { scroll.append(h('h4', null, 'Lo que anotó el servidor')); let night = 0, ol;
      for (const [t, s] of a.log) { const n = RES.night(t); if (!a.plain && n !== night) { night = n; scroll.append(h('p', 'pm-night', 'Noche ' + n)); ol = null; } if (!ol) { ol = h('ol', 'pm-log' + (a.plain ? ' plain' : a.sec ? ' sec' : '')); scroll.append(ol); }
        ol.append(h('li', null, (a.plain ? '' : '<time>' + (a.sec ? clockS(t) : RES.clock(t)) + '</time>') + '<span>' + rich(s) + '</span>')); } }
    if (a.game) scroll.append(h('p', 'pm-note', 'Este premio lo calcula el propio juego.'));
    const foot = h('footer'); foot.append(button('btn sm', SVG.save + '<span>Guardar imagen</span>', e => save(a, e.currentTarget)));
    box.append(head, scroll, foot); dlg.textContent = ''; dlg.append(box); dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', ''); scroll.scrollTop = 0; }
  function close() { dlg.close ? dlg.close() : dlg.removeAttribute('open'); }

  /* ---------- an award as a picture for WhatsApp: 1080x1350, always the dark look ---------- */
  const tok = (() => { const c = document.createElement('canvas').getContext('2d'); return n => { const i = h('i'); i.dataset.theme = 'dark'; i.style.color = 'var(' + n + ')'; i.hidden = true; el.append(i); const v = getComputedStyle(i).color; i.remove(); c.canvas.width = c.canvas.height = 1; c.fillStyle = v; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; }; })();
  async function picture(a) { const Wd = 1080, H = 1350, P = 72, c = document.createElement('canvas'); c.width = Wd; c.height = H; const x = c.getContext('2d');
    await Promise.all([document.fonts.load('64px MC', 'Aá'), document.fonts.load('600 40px Geist', 'Aá'), document.fonts.load('400 40px Geist', 'Aá')]).catch(() => {});
    const [skins, ground, wall, pumpkin] = await Promise.all([Promise.all(a.winners.map(RES.skin)), UI.loadImg('minecraft/block/gold_block'), UI.loadImg('minecraft/block/polished_blackstone_bricks'), UI.loadImg('item/pumpkin_small')]);
    const C = { bg: tok('--bg'), text: tok('--text'), muted: tok('--muted'), gold: tok('--gold'), sh: tok('--mc-shadow') }, fcol = n => tok('--f-' + (RES.faction(n) || 'none').toLowerCase());
    x.imageSmoothingEnabled = false; x.fillStyle = C.bg; x.fillRect(0, 0, Wd, H);
    const G = a.fac ? 984 : 912, B = 72, solo = a.winners.length === 1, big = solo ? 18 : a.fac ? 15 : a.winners.length === 2 ? 13 : 12;
    if (wall) { x.globalAlpha = .13; for (let yy = G - B; yy > -B; yy -= B) for (let xx = 0; xx < Wd; xx += B) x.drawImage(wall, 0, 0, 16, 16, xx, yy, B, B); x.globalAlpha = 1; }
    const mc = (s, px, X, Y, col, al) => { x.font = '400 ' + px + 'px MC'; x.textAlign = al || 'left'; x.textBaseline = 'alphabetic'; const d = Math.max(4, Math.round(px / 12)); x.fillStyle = C.sh; x.fillText(s, X + d, Y + d); x.fillStyle = col; x.fillText(s, X, Y); };
    const wrap = (parts, w) => { const out = []; let line = [], lw = 0; const sp = x.measureText(' ').width; for (const p of parts) { const pw = x.measureText(p.s).width; if (line.length && lw + sp + pw > w) { out.push(line); line = []; lw = 0; } line.push(p); lw += (line.length > 1 ? sp : 0) + pw; } if (line.length) out.push(line); return out; };
    const fit = (s, sizes, w) => { for (const px of sizes) { x.font = '400 ' + px + 'px MC'; if (x.measureText(s).width <= w) return px; } return sizes[sizes.length - 1]; };
    /* the title, at most three lines */
    let y = P, tpx = 80, lines; for (tpx of a.fac ? [160, 144, 128] : [80, 64, 56]) { x.font = '400 ' + tpx + 'px MC'; lines = wrap(a.title.split(' ').map(s => ({ s })), Wd - 2 * P); if (lines.length <= (solo ? 3 : 2)) break; }
    for (const l of lines) { y += tpx; mc(l.map(p => p.s).join(' '), tpx, P, y, a.fac ? tok('--f-' + a.fac.toLowerCase()) : C.text); y += Math.round(tpx * .2); }
    /* who, standing on gold */
    if (ground) for (let xx = 0; xx < Wd; xx += B) x.drawImage(ground, 0, 0, 16, 16, xx, G, B, B);
    const bw = 16 * big, bh = 32 * big; const xs = solo ? [Wd - P - bw] : a.winners.map((_, i) => Math.round(Wd * (i + .5) / a.winners.length - bw / 2));
    skins.forEach((s, i) => drawBody(x, s, xs[i], G - bh, big));
    /* the number */
    if (a.value) { const nw = solo ? Wd - 2 * P - bw - 40 : Wd - 2 * P, px = fit(a.value, solo ? [288, 256, 224, 192, 160, 128, 112, 96, 80] : [160, 144, 128, 112, 96], nw); x.font = '500 44px Geist, sans-serif'; const u = wrap(a.unit.split(' ').map(s => ({ s })), nw);
      let ny = solo ? Math.max(y + px * .9 + 30, G - 120 - u.length * 56) : y + px * .95 + (lines.length === 1 ? 56 : 20); mc(a.value, px, P, ny, C.gold); const vw = x.measureText(a.value).width; x.font = '500 44px Geist, sans-serif'; x.fillStyle = C.muted; if (!solo && vw + 28 + x.measureText(a.unit).width <= nw) x.fillText(a.unit, P + vw + 28, ny); else for (const l of u) { ny += 58; x.fillText(l.map(p => p.s).join(' '), P, ny); } }
    /* the names under their feet, and the sentence */
    let ty = G + B + 74; const npx = solo ? 64 : fit(a.winners.reduce((m, n) => n.length > m.length ? n : m, ''), [48, 40, 32], Wd / a.winners.length - 24);
    a.winners.forEach((n, i) => solo ? mc(n, npx, P, ty, fcol(n)) : mc(n, npx, Math.round(Wd * (i + .5) / a.winners.length), ty - 8, fcol(n), 'center'));
    const words = []; a.line.split(' ').forEach(w => { const m = /^(.*?)\{(\w+)\}(.*)$/.exec(w); words.push(m ? { s: m[1] + m[2] + m[3], n: m[2], a: m[1], z: m[3] } : { s: w }); });
    ty += solo ? 66 : a.fac ? 78 : 62; let lp = 40, ls; for (lp of a.fac ? [56, 48] : [42, 38, 34]) { x.font = '500 ' + lp + 'px Geist, sans-serif'; ls = wrap(words, Wd - 2 * P); if (ty + (ls.length - 1) * lp * 1.32 < H - 100) break; }
    x.textAlign = 'left'; const sp = x.measureText(' ').width; ls.forEach((l, i) => { let X = P; for (const p of l) { for (const [s, col] of p.n ? [[p.a, C.text], [p.n, fcol(p.n)], [p.z, C.text]] : [[p.s, C.text]]) { x.fillStyle = col; x.fillText(s, X, ty + i * lp * 1.32); X += x.measureText(s).width; } X += sp; } });
    /* the server, small, in the corner */
    const f = 'Auyamaland 3'; x.font = '400 32px MC'; const fw = x.measureText(f).width; if (pumpkin) x.drawImage(pumpkin, P, H - 58, 30, 32); mc(f, 32, P + 42, H - 32, C.muted);
    return c; }
  async function save(a, btn) { if (btn.disabled) return; btn.disabled = true; try { const c = await picture(a), blob = await new Promise(r => c.toBlob(r, 'image/png')), name = 'auyamaland-' + a.id + '.png';
      const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
      if (matchMedia('(pointer: coarse)').matches && file && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; el.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 20000);
    } finally { btn.disabled = false; } }
} });
