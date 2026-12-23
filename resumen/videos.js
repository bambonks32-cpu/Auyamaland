/* Videos: one player and a list under it, and the pictures of what the season did not get to. data/season3/videos.json says which files
   there are (resumen/video/), how long they last and what they weigh. A video plays muted once it is seen and stops when it
   leaves; with less motion asked for, or data saving on, only when somebody presses play. */
RES.part('videos', { async mount(el, RES) {
  'use strict';
  const h = RES.h, esc = RES.esc, DIR = 'resumen/video/', D = await RES.data('videos');
  const icon = (d, fill) => '<svg viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const IC = { play: icon('M7 4.5v15l12-7.5z', true), save: icon('M12 4v11M7 11l5 5 5-5M5 20h14'), left: icon('M15 5l-7 7 7 7'), right: icon('M9 5l7 7-7 7'), x: icon('M6 6l12 12M18 6L6 18') };
  const mb = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',').replace(',0', '') + ' MB';
  const time = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const calm = () => RES.still() || !!(navigator.connection && navigator.connection.saveData);
  const button = (cls, html, label) => { const b = h('button', cls, html); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };

  /* ---------- the player ---------- */
  const root = h('div', 'vd'); el.appendChild(root);
  const stage = h('div', 'vd-stage'), frame = h('div', 'vd-frame'), video = document.createElement('video'), go = button('vd-go', IC.play, 'Reproducir');
  video.playsInline = true; video.muted = true; video.preload = 'none'; video.controls = true; video.setAttribute('controlslist', 'nodownload'); video.setAttribute('playsinline', '');
  frame.append(video, go); stage.appendChild(frame);
  const info = h('div', 'vd-info'), title = h('h3', 'vd-title'), text = h('p', 'vd-text'), acts = h('div', 'vd-acts'), shapes = h('div', 'vd-shapes'), save = h('a', 'btn');
  shapes.setAttribute('role', 'group'); shapes.setAttribute('aria-label', 'Forma del video'); save.setAttribute('download', '');
  acts.append(save, shapes); info.append(title, text, acts); const list = h('ul', 'vd-list'); list.setAttribute('aria-label', 'Más videos');
  root.append(stage, info, list);

  let cur = null, file = null, seen = false, held = false, byUs = false;
  const narrow = () => matchMedia('(max-width: 759px)').matches;
  const pick = v => v.files.find(f => (f.h > f.w) === narrow()) || v.files[0];
  function play() { byUs = true; const p = video.play(); if (p) p.catch(() => { byUs = false; }); }
  function show(v, f, start) {
    const same = v === cur; cur = v; file = f || pick(v); byUs = true; video.pause(); frame.style.setProperty('--w', file.w); frame.style.setProperty('--h', file.h); frame.classList.toggle('is-tall', file.h > file.w); root.classList.toggle('is-tall', file.h > file.w); frame.classList.remove('is-on');
    video.poster = DIR + file.poster; video.src = DIR + file.src; video.setAttribute('aria-label', v.title + '. ' + v.text); go.setAttribute('aria-label', 'Reproducir ' + v.title);
    title.textContent = v.title; text.textContent = v.text; save.href = DIR + file.src; save.setAttribute('download', 'auyamaland-' + file.src); save.innerHTML = IC.save + '<span>Descargar, ' + mb(file.bytes) + '</span>';
    shapes.textContent = ''; shapes.hidden = v.files.length < 2; if (v.files.length > 1) for (const q of v.files) { const b = button('btn', '<i class="vd-shape' + (q.h > q.w ? ' tall' : '') + '" aria-hidden="true"></i><span>' + (q.h > q.w ? 'Vertical' : 'Horizontal') + '</span>'); b.setAttribute('aria-pressed', q === file); b.addEventListener('click', () => { if (q !== file) { held = false; show(v, q, true); } }); shapes.appendChild(b); }
    for (const b of list.querySelectorAll('button')) { const on = b.dataset.id === v.id; b.setAttribute('aria-current', on ? 'true' : 'false'); }
    if (start && !(same && held)) play(); }
  video.addEventListener('play', () => { frame.classList.add('is-on'); byUs = false; });
  /* a pause somebody asked for is kept: scrolling back does not start it again */
  video.addEventListener('pause', () => { if (byUs) byUs = false; else if (!video.ended) held = true; });
  video.addEventListener('ended', () => { held = true; });
  go.addEventListener('click', () => { held = false; play(); video.focus({ preventScroll: true }); });

  D.videos.forEach(v => { const f = v.files.find(q => q.w > q.h) || v.files[0], li = h('li'), b = button('vd-item', '<span class="vd-thumb"><img src="' + DIR + f.thumb + '" alt="" loading="lazy" decoding="async" width="320" height="180"><i>' + time(f.seconds) + '</i></span><b>' + esc(v.title) + '</b>'); b.dataset.id = v.id;
    b.addEventListener('click', () => { held = false; show(v, null, true); const r = stage.getBoundingClientRect(); if (r.top < 56 || r.bottom > innerHeight + r.height * .5) stage.scrollIntoView({ behavior: RES.still() ? 'auto' : 'smooth', block: 'start' }); }); li.appendChild(b); list.appendChild(li); });
  show(D.videos[0], null, false);
  new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on === seen) return; seen = on; if (on) { if (!calm() && !held && !document.hidden) play(); } else if (!video.paused) { byUs = true; video.pause(); } }, { threshold: .55 }).observe(frame);
  document.addEventListener('visibilitychange', () => { if (document.hidden && !video.paused) { byUs = true; video.pause(); } else if (!document.hidden && seen && !held && !calm()) play(); });
  root.appendChild(h('p', 'vd-note', esc(D.note)));

  /* ---------- what the season did not get to ---------- */
  const G = D.unseen, sec = h('div', 'vd-un'), head = h('div', 'vd-unhead'), nav = h('div', 'vd-unnav'), strip = h('ul', 'vd-strip'); strip.setAttribute('aria-label', G.title);
  head.append(h('div', null, '<h3 class="vd-title">' + esc(G.title) + '</h3><p class="muted">' + esc(G.text) + '</p>'), nav); sec.append(head, strip); el.appendChild(sec);
  const back = button('btn icon', IC.left, 'Anteriores'), next = button('btn icon', IC.right, 'Siguientes'); nav.append(back, next);
  const step = d => strip.scrollBy({ left: d * strip.clientWidth * .85, behavior: RES.still() ? 'auto' : 'smooth' }); back.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  const ends = () => { back.disabled = strip.scrollLeft < 8; next.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8; }; strip.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(ends).observe(strip);
  G.items.forEach((q, i) => { const li = h('li'), b = button('vd-pic', '<span class="vd-shot"><img src="' + DIR + (q.small || q.poster) + '" alt="' + esc(q.alt || '') + '" loading="lazy" decoding="async">' + (q.clip ? '<i class="vd-mark">' + IC.play + time(q.seconds) + '</i>' : '') + '</span><span class="vd-cap">' + esc(q.text) + '</span>'); b.addEventListener('click', () => open(i, b)); li.appendChild(b); strip.appendChild(li); });

  /* the big view: arrows, swipe, Escape; focus stays in it and goes back to the picture */
  let box = null, at = 0, from = null;
  function open(i, b) { from = b; box = h('div', 'vd-box'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', G.title);
    const big = h('div', 'vd-big'), cap = h('div', 'vd-bigcap'), p = h('p'), n = h('span', 'vd-n'); p.setAttribute('aria-live', 'polite'); const prev = button('btn icon', IC.left, 'Anterior'), nx = button('btn icon', IC.right, 'Siguiente'), shut = button('btn icon vd-shut', IC.x, 'Cerrar');
    cap.append(prev, h('div', 'vd-bigtext'), nx); cap.children[1].append(p, n); box.append(big, cap, shut); document.body.appendChild(box); const was = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; byUs = true; video.pause();
    const put = k => { at = (k + G.items.length) % G.items.length; const q = G.items[at]; big.textContent = ''; let m; if (q.clip) { m = document.createElement('video'); m.muted = true; m.loop = true; m.playsInline = true; m.setAttribute('playsinline', ''); m.controls = true; m.preload = 'none'; m.poster = DIR + q.poster; m.src = DIR + q.clip; if (!calm()) m.play().catch(() => {}); } else { m = new Image(); m.src = DIR + q.src; m.alt = q.alt || ''; } big.appendChild(m); p.textContent = q.text; n.textContent = (at + 1) + ' de ' + G.items.length; };
    const close = () => { box.remove(); box = null; document.documentElement.style.overflow = was; removeEventListener('keydown', key, true); byUs = false; if (from) from.focus({ preventScroll: true }); if (seen && !held && !calm()) play(); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowLeft' && e.target.tagName !== 'VIDEO') put(at - 1); else if (e.key === 'ArrowRight' && e.target.tagName !== 'VIDEO') put(at + 1); else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button, video')], k = f.indexOf(document.activeElement), d = e.shiftKey ? -1 : 1; e.preventDefault(); f[(k + d + f.length) % f.length].focus(); } };
    addEventListener('keydown', key, true); prev.addEventListener('click', () => put(at - 1)); nx.addEventListener('click', () => put(at + 1)); shut.addEventListener('click', close); box.addEventListener('click', e => { if (e.target === box || e.target === big) close(); });
    let sx = null, sy = 0; big.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true }); big.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) put(at + (dx < 0 ? 1 : -1)); else if (dy > 90 && dy > Math.abs(dx) * 1.5) close(); sx = null; }, { passive: true });
    put(i); shut.focus({ preventScroll: true }); }
} });
