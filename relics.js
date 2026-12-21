/* Auyamaland: the relic board (docs/website-contract.md, board). Ten niches in a row of arches. A relic lights its niche
   once someone has equipped it; every undiscovered slot stays dark and looks exactly like the others, so nothing tells
   which relic it holds or that any slot is different. A tap opens the relic: who holds it and every hand it passed through.
   app.js calls Relics.render(board, { relDay, t12 }) whenever the board document changes, or Relics.render(null) while
   it has never been published. */
(function () {
  const U = window.UI, T = window.TXT || {}, h = U.h, esc = U.esc;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const SLOTS = 10, FEED = 8;

  let root, caseEl, feedEl, movesEl, emptyEl, countEl, hintEl, dlg, panel, stage, info, navPrev, navNext;
  let opts = {}, board = null, slots = [], sigs = null, lit = false, settled = false, openSlot = null, returnTo = null, busy = false;

  const defOf = rid => U.RELIC[rid] || { a: ['item/' + rid], b: [], g: '#f0b03c' };
  const holderOf = s => (s.holder && s.holder.name) || ((s.custody || []).slice(-1)[0] || {}).name || '';
  const found = () => slots.filter(s => s.discovered);
  /* the same numbers every time for one slot, so a re-render never reshuffles the motes */
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function setup() {
    if (root) return;
    root = document.getElementById('relics'); countEl = document.getElementById('relic-count'); hintEl = document.getElementById('relic-hint');
    root.classList.add('rq');
    root.innerHTML = '<p class="rq-empty" hidden>El tablero todavía no se ha publicado.</p>' +
      '<ol class="rq-case" aria-label="Las diez reliquias"></ol>' +
      '<div class="rq-feed"><h3>Últimos movimientos</h3><ol class="rq-moves"></ol></div>';
    emptyEl = root.querySelector('.rq-empty'); caseEl = root.querySelector('.rq-case'); feedEl = root.querySelector('.rq-feed'); movesEl = root.querySelector('.rq-moves');
    if (countEl) countEl.setAttribute('aria-live', 'polite');
    /* the lights come on once, the first time the case is seen; loops pause while it is off screen */
    if ('IntersectionObserver' in window && !still.matches) {
      new IntersectionObserver(es => es.forEach(e => {
        caseEl.classList.toggle('is-away', !e.isIntersecting);
        if (e.isIntersecting && e.intersectionRatio > .15 && !lit) light();
      }), { threshold: [0, .15, .4] }).observe(caseEl);
    } else light(true);
    buildDialog();
  }

  /* ---------- the case ---------- */
  function light(now) {
    lit = true; caseEl.classList.add('is-lit');
    if (now) return settle();
    const n = found().length;
    setTimeout(settle, Math.max(n * 220 + 1600, 2600));
  }
  function settle() { settled = true; caseEl.classList.add('is-settled'); }

  function render(b, o) {
    if (o) opts = o;
    setup();
    if (!b) { if (!board) { emptyEl.hidden = false; caseEl.hidden = feedEl.hidden = true; if (countEl) countEl.textContent = ''; } return; }
    board = b; emptyEl.hidden = true; caseEl.hidden = feedEl.hidden = false;
    const by = {}; (b.slots || []).forEach(s => { if (s && s.slot) by[s.slot] = s; });
    const n = Math.max(SLOTS, ...Object.keys(by).map(Number));
    slots = [];
    for (let k = 1; k <= n; k++) { const s = by[k]; slots.push(s && s.discovered && s.relic ? s : { slot: k, discovered: false }); }

    const next = slots.map(s => s.discovered ? [s.relic, holderOf(s), (s.custody || []).length].join('|') : '');
    caseEl.innerHTML = ''; let order = 0;
    slots.forEach((s, i) => {
      const li = h('li', 'rq-slot');
      li.appendChild(s.discovered ? niche(s, order++) : veiled(i));
      caseEl.appendChild(li);
      if (sigs && settled && s.discovered && sigs[i] !== next[i]) flare(li);
    });
    sigs = next;

    const f = found().length;
    caseEl.style.setProperty('--found', (f / n).toFixed(3));
    if (countEl) { const t = f + ' de ' + n + ' descubiertas'; if (countEl.dataset.t !== t) { countEl.dataset.t = t; countEl.innerHTML = '<b>' + f + '</b> de ' + n + ' descubiertas'; } }
    if (hintEl) hintEl.textContent = f ? ' Abre una para ver quién la ha tenido.' : '';
    renderFeed();
    if (dlg && dlg.open) { const s = slots.find(x => x.slot === openSlot && x.discovered); if (s) fill(s, true); else close(); }
  }

  function motes(seed, count, cls) {
    const r = rnd(seed * 7919 + 13); let out = '<span class="' + cls + '" aria-hidden="true">';
    for (let i = 0; i < count; i++) out += '<i style="--x:' + (18 + r() * 64).toFixed(1) + '%;--dx:' + ((r() - .5) * 24).toFixed(1) + 'px;--d:' + (5 + r() * 5).toFixed(2) + 's;--dl:-' + (r() * 10).toFixed(2) + 's"></i>';
    return out + '</span>';
  }

  function arch(s, def, big) {
    const a = h('span', 'rq-arch');
    a.innerHTML = '<span class="rq-light" aria-hidden="true"><span class="rq-glow"></span><span class="rq-pool"></span>' + motes(s.slot + (big ? 50 : 0), big ? 9 : 6, 'rq-motes') + '</span>';
    const relic = h('span', 'rq-relic'), fl = h('span', 'rq-float'), im = U.animTex(big && def.b && def.b.length ? def.b.concat(def.a) : def.a, s.relic);
    im.setAttribute('aria-hidden', 'true'); fl.appendChild(im); relic.appendChild(fl); a.appendChild(relic);
    return { a, im };
  }

  function niche(s, k) {
    const def = defOf(s.relic), who = holderOf(s), b = h('button', 'rq-niche is-found');
    b.type = 'button'; b.dataset.slot = s.slot; b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-label', s.name + (who ? ', la tiene ' + who : ''));
    b.style.setProperty('--c', def.g); b.style.setProperty('--o', k); b.style.setProperty('--ph', '-' + ((s.slot * 1.37) % 7).toFixed(2) + 's');
    const { a, im } = arch(s, def);
    b.appendChild(a);
    b.insertAdjacentHTML('beforeend', '<span class="rq-plate"><span class="rq-name">' + esc(s.name) + '</span><span class="rq-holder" translate="no">' + esc(who) + '</span></span>');
    /* the relic's working look (its offhand sprite) while pointed at or focused */
    if (def.b && def.b.length) { const on = () => im.set(def.b.concat(def.a)), off = () => im.set(def.a);
      b.addEventListener('mouseenter', on); b.addEventListener('mouseleave', off); b.addEventListener('focus', on); b.addEventListener('blur', off); }
    /* a slight lean toward the pointer */
    b.addEventListener('pointermove', e => { if (!fine.matches || still.matches || e.pointerType !== 'mouse') return; const r = a.getBoundingClientRect();
      b.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3)); b.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3)); });
    b.addEventListener('pointerleave', () => { b.style.setProperty('--px', 0); b.style.setProperty('--py', 0); });
    b.addEventListener('click', () => open(s.slot, im, b));
    return b; }

  /* every undiscovered slot gets exactly this: darkness, smoke and ash, and the same words */
  function veiled(i) {
    const d = h('div', 'rq-niche is-veiled');
    d.style.setProperty('--o', i); d.style.setProperty('--ph', '-' + ((i * 2.9) % 23).toFixed(2) + 's');
    d.innerHTML = '<span class="rq-arch" aria-hidden="true"><span class="rq-smoke"></span>' + motes(i + 101, 5, 'rq-ash') + '</span>' +
      '<span class="rq-plate"><span class="rq-name">Sin descubrir</span><span class="rq-holder">&nbsp;</span></span>';
    return d; }

  function flare(li) { const a = li.querySelector('.rq-arch'); if (!a || still.matches) return; const f = h('span', 'rq-flare'); f.setAttribute('aria-hidden', 'true'); a.appendChild(f); setTimeout(() => f.remove(), 2200); }

  /* ---------- the latest hand-overs across every relic ---------- */
  const mins = c => { const m = String(c.time || '').match(/(\d+):(\d+)\s*(am|pm)/i); if (!m) return 0; const hh = (+m[1] % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0); return ((hh + 5) % 24) * 60 + +m[2]; };
  function act(c) {
    const n = '<b translate="no">' + esc(c.name) + '</b>', f = '<b translate="no">' + esc(c.from_name || '') + '</b>';
    return c.action === 'found' ? n + ' la encontró' : c.action === 'recovered' ? n + ' la recuperó de ' + f : n + ' se la quitó a ' + f; }
  const when = c => [c.day != null ? 'Día ' + esc(String(c.day)) : '', esc(c.time || '')].filter(Boolean).join(', ');
  function renderFeed() {
    const all = []; found().forEach(s => (s.custody || []).forEach((c, i) => all.push({ s, c, i })));
    const byTs = all.length && all.every(x => x.c.ts && !isNaN(Date.parse(x.c.ts)));
    all.sort((x, y) => byTs ? Date.parse(y.c.ts) - Date.parse(x.c.ts) : (y.c.day * 1440 + mins(y.c)) - (x.c.day * 1440 + mins(x.c)) || y.i - x.i);
    movesEl.innerHTML = '';
    if (!all.length) { movesEl.innerHTML = '<li class="rq-none">Nadie ha equipado una reliquia todavía.</li>'; return; }
    all.slice(0, FEED).forEach(({ s, c }) => {
      const def = defOf(s.relic), li = h('li'), b = h('button', 'rq-move'); b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog');
      const ic = h('span', 'rq-mini'), im = U.animTex(def.a, s.relic); im.setAttribute('aria-hidden', 'true'); ic.style.setProperty('--c', def.g); ic.appendChild(im);
      b.appendChild(ic);
      b.insertAdjacentHTML('beforeend', '<span class="rq-move-t"><span class="rq-move-r">' + esc(s.name) + '</span> <span class="rq-move-a">' + act(c) + '</span></span><span class="rq-move-w">' + when(c) + '</span>');
      b.addEventListener('click', () => open(s.slot, im, b));
      li.appendChild(b); movesEl.appendChild(li); }); }

  /* ---------- the relic, open ---------- */
  function buildDialog() {
    dlg = h('dialog', 'rq-dialog'); dlg.setAttribute('aria-labelledby', 'rq-d-name');
    dlg.innerHTML = '<div class="rq-d"><div class="rq-d-stage"><div class="rq-d-art"></div>' +
      '<button class="rq-d-btn rq-d-prev" type="button" aria-label="Reliquia anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>' +
      '<button class="rq-d-btn rq-d-next" type="button" aria-label="Reliquia siguiente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div>' +
      '<div class="rq-d-info" tabindex="-1" autofocus></div>' +
      '<button class="rq-d-btn rq-d-close" type="button" aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
    document.body.appendChild(dlg);
    panel = dlg.querySelector('.rq-d'); stage = dlg.querySelector('.rq-d-art'); info = dlg.querySelector('.rq-d-info');
    navPrev = dlg.querySelector('.rq-d-prev'); navNext = dlg.querySelector('.rq-d-next');
    dlg.querySelector('.rq-d-close').addEventListener('click', close);
    navPrev.addEventListener('click', () => step(-1)); navNext.addEventListener('click', () => step(1));
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } });
  }

  function fill(s, quiet) {
    openSlot = s.slot;
    const def = defOf(s.relic), who = holderOf(s), desc = (T.reliquias || {})[s.relic] || '', chain = s.custody || [];
    panel.style.setProperty('--c', def.g);
    stage.innerHTML = ''; const { a } = arch(s, def, true); stage.appendChild(a);
    let at = '';
    if (s.last_equipped && opts.relDay && opts.t12) { const t = opts.t12(s.last_equipped); if (t) at = 'Equipada por última vez ' + opts.relDay(s.last_equipped) + ' a las ' + t; }
    info.innerHTML = '<h2 class="rq-d-name" id="rq-d-name">' + esc(s.name) + '</h2>' + (desc ? '<p class="rq-d-desc">' + esc(desc) + '</p>' : '') +
      (who ? '<div class="rq-d-holder"><span class="rq-d-lab">La tiene</span><span class="rq-d-who" translate="no">' + esc(who) + '</span>' + (at ? '<span class="rq-d-at">' + esc(at) + '</span>' : '') + '</div>' : '') +
      (chain.length ? '<h3 class="rq-d-h">Historial</h3><ol class="rq-chain">' + chain.map((c, i) =>
        '<li class="act-' + esc(c.action) + (i === chain.length - 1 ? ' is-now' : '') + '" style="--k:' + Math.min(i, 10) + '"><span class="rq-node" aria-hidden="true"></span>' +
        '<p class="rq-act">' + act(c) + '</p><p class="rq-when">' + when(c) + '</p></li>').join('') + '</ol>' : '');
    panel.classList.toggle('is-quiet', !!quiet);
    const many = found().length > 1; navPrev.hidden = navNext.hidden = !many;
  }

  function scrollLock(on) { const d = document.documentElement;
    if (on) { d.style.setProperty('--rq-sbw', (innerWidth - d.clientWidth) + 'px'); d.classList.add('rq-lock'); } else d.classList.remove('rq-lock'); }

  function open(slot, from, trigger) {
    const s = slots.find(x => x.slot === slot && x.discovered); if (!s || busy) return;
    fill(s);
    if (!dlg.open) { returnTo = trigger || document.activeElement; scrollLock(true); dlg.classList.remove('is-closing'); dlg.showModal(); }
    info.scrollTop = 0;
    if (still.matches) { panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); return; }
    /* measured before the panel starts moving, so the relic lands exactly where it rests */
    if (from) fly(from);
    const sheet = matchMedia('(max-width: 640px)').matches;
    panel.animate(sheet ? [{ transform: 'translateY(32px)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: sheet ? 450 : 400, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }

  /* the relic leaves its niche and grows into the open view */
  function fly(from) {
    const to = stage.querySelector('canvas'); if (!to || !from.isConnected) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(); if (!a.width || !b.width) return;
    const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.className = 'rq-fly px'; c.setAttribute('aria-hidden', 'true');
    try { c.getContext('2d').drawImage(from, 0, 0); } catch (e) { return; }
    c.style.cssText = 'left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px;--c:' + (panel.style.getPropertyValue('--c') || '');
    dlg.appendChild(c); to.style.visibility = 'hidden';
    const sx = a.width / b.width, dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    const run = c.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ')' }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.65, 0, .35, 1)' });
    const done = () => { to.style.visibility = ''; c.remove(); }; run.onfinish = done; run.oncancel = done;
  }

  function step(dir) {
    const list = found(); if (list.length < 2 || busy) return;
    const i = list.findIndex(s => s.slot === openSlot), s = list[(i + dir + list.length) % list.length];
    fill(s); info.scrollTop = 0;
    if (still.matches) return;
    const r = stage.querySelector('.rq-relic');
    if (r) r.animate([{ transform: 'translateX(' + dir * 24 + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    info.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }

  function close() {
    if (!dlg.open || busy) return;
    const end = () => { busy = false; dlg.classList.remove('is-closing'); dlg.close(); scrollLock(false); openSlot = null;
      const t = returnTo && returnTo.isConnected ? returnTo : caseEl.querySelector('.is-found'); if (t) t.focus({ preventScroll: true }); returnTo = null; };
    if (still.matches) return end();
    busy = true; dlg.classList.add('is-closing');
    const sheet = matchMedia('(max-width: 640px)').matches;
    const run = panel.animate(sheet ? [{ transform: 'none', opacity: 1 }, { transform: 'translateY(48px)', opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.99) translateY(-8px)', opacity: 0 }],
      { duration: sheet ? 240 : 160, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' });
    run.onfinish = () => { end(); run.cancel(); };
  }

  window.Relics = { render };
})();
