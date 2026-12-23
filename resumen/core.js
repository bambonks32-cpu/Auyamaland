/* Auyamaland 3, el resumen: the shell. Lists the parts, loads each one's script and style when it is about to be seen, and
   gives them what they share: data, players' heads, faction colours, the season's clock. Each part is resumen/<id>.js, which
   calls RES.part('<id>', { mount(el, RES) {} }). */
window.RES = (function () {
  'use strict';
  const h = UI.h, esc = UI.esc, reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const PARTS = [
    { id: 'cronica', nav: 'Crónica', title: 'Lo que pasó', sub: 'Las tres noches, en orden.' },
    { id: 'premios', nav: 'Premios', title: 'Los premios', sub: 'Salen del registro del servidor. Nadie votó.' },
    { id: 'videos', nav: 'Videos', title: 'Videos', sub: 'La temporada en movimiento.' },
    { id: 'repeticion', nav: 'Repetición', title: 'La repetición', sub: 'Todos los jugadores sobre el mapa, minuto a minuto.' },
    { id: 'calor', nav: 'Calor', title: 'Mapas de calor', sub: 'Dónde estuvo la gente y dónde murió.' },
    { id: 'bases', nav: 'Bases', title: 'Las bases', sub: 'Copiadas bloque por bloque del mundo real. Gíralas.' },
    { id: 'peleas', nav: 'Peleas', title: 'Las peleas', sub: 'Recreadas donde ocurrieron.' },
    { id: 'rivalidades', nav: 'Rivalidades', title: 'Quién mató a quién', sub: '113 muertes entre jugadores en tres noches.' },
    { id: 'jugadores', nav: 'Jugadores', title: 'Los jugadores', sub: 'La ficha de cada uno, para compararla o llevártela.' },
    { id: 'curiosidades', nav: 'Datos', title: 'Curiosidades', sub: 'Números que nadie pidió.' },
    { id: 'antes', nav: 'Antes', title: 'El mundo, antes y después', sub: 'Lo que tres noches le hicieron al mapa.' },
    { id: 'trivia', nav: 'Trivia', title: '¿Estuviste ahí?', sub: 'Tres juegos con los datos de la temporada.' }
  ];
  /* parts not ready yet are left out of the page (add ?todo to the address to see them) */
  const LISTAS = ['cronica', 'premios', 'videos', 'repeticion', 'calor', 'bases', 'peleas', 'rivalidades', 'jugadores', 'curiosidades', 'antes', 'trivia'];
  if (!/[?&]todo/.test(location.search)) PARTS.splice(0, PARTS.length, ...PARTS.filter(p => LISTAS.includes(p.id)));
  const parts = {}, waiting = {}, cache = {};
  const V = '1';
  function data(name) { return cache[name] || (cache[name] = fetch('data/season3/' + name + (name.includes('.') ? '' : '.json') + '?v=' + V).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return /\.(bin|vox)$/.test(name) ? r.arrayBuffer() : r.json(); })); }

  /* ---------- the season's clock: t is seconds since the first opening, Dec 20 at 7:00pm ---------- */
  const night = t => Math.min(3, Math.floor(t / 86400) + 1);
  function clock(t) { let m = Math.floor(((t % 86400) + 86400) % 86400 / 60) + 19 * 60; m %= 1440; const H = Math.floor(m / 60), M = m % 60; return (H % 12 || 12) + ':' + String(M).padStart(2, '0') + (H < 12 ? 'am' : 'pm'); }
  const when = t => 'noche ' + night(t) + ', ' + clock(t);
  function span(s) { s = Math.round(s); const H = Math.floor(s / 3600), M = Math.floor(s % 3600 / 60); return H ? H + ' h' + (M ? ' ' + M + ' min' : '') : M ? M + ' min' : s + ' s'; }
  const num = n => new Intl.NumberFormat('es-VE').format(n);

  /* ---------- people ---------- */
  let core = null; const facOf = {};
  const facVar = f => f ? 'var(--f-' + f.toLowerCase() + ')' : 'var(--f-none)';
  const facRgb = f => UI.rgb('--f-' + (f ? f.toLowerCase() : 'none'));
  const faction = name => facOf[name] || null;
  /* an 8x8 head from the player's own skin, scaled with CSS (class px); size in pixels */
  const skins = {};
  function skin(name) { return skins[name] || (skins[name] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { const s = new Image(); s.onload = () => res(s); s.src = 'textures/minecraft/entity/steve.png'; }; i.src = 'data/season3/skins/' + encodeURIComponent(name) + '.png'; })); }
  function head(name, size) { const c = document.createElement('canvas'); c.width = c.height = 8; c.className = 'px res-head'; c.style.width = c.style.height = (size || 24) + 'px'; c.setAttribute('aria-hidden', 'true');
    skin(name).then(i => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(i, 8, 8, 8, 8, 0, 0, 8, 8); x.drawImage(i, 40, 8, 8, 8, 0, 0, 8, 8); }); return c; }
  /* a name with its head, in its faction's colour; a tap opens the player's card */
  function who(name, size) { const b = h('button', 'res-who'); b.type = 'button'; b.style.setProperty('--fc', facVar(faction(name))); b.append(head(name, size || 20), h('span', null, esc(name))); b.addEventListener('click', () => openPlayer(name)); return b; }
  const whoHTML = name => '<b class="res-name" style="--fc:' + facVar(faction(name)) + '">' + esc(name) + '</b>';
  function openPlayer(name) { goTo('jugadores'); bus.dispatchEvent(new CustomEvent('player', { detail: name })); lastPlayer = name; }
  let lastPlayer = null;
  const bus = new EventTarget();

  /* ---------- the parts ---------- */
  function part(id, def) { parts[id] = def; if (waiting[id]) { waiting[id](def); delete waiting[id]; } }
  const def = id => parts[id] ? Promise.resolve(parts[id]) : new Promise(r => { waiting[id] = r; });
  const loaded = {};
  function script(src) { return loaded[src] || (loaded[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src + '?v=' + V; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); })); }
  function style(href) { return loaded[href] || (loaded[href] = new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href + '?v=' + V; l.onload = l.onerror = ok; document.head.appendChild(l); })); }
  async function mountPart(p) { if (p.on) return p.on; return (p.on = (async () => { const box = p.el.querySelector('.res-body');
    try { await Promise.all([style('resumen/' + p.id + '.css'), script('resumen/' + p.id + '.js'), ready]); const d = await def(p.id); box.textContent = ''; box.classList.remove('is-loading'); await d.mount(box, api); }
    catch (e) { console.error(p.id, e); box.classList.remove('is-loading'); box.innerHTML = '<p class="muted">Esta parte no cargó. Recarga la página.</p>'; } })()); }
  /* scrolls to a part and keeps it there while the parts above it load and push it down, until the reader takes over */
  let hold = null;
  function letGo() { if (hold) { hold.ro.disconnect(); clearTimeout(hold.t); hold = null; } }
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(e => addEventListener(e, letGo, { passive: true, capture: true }));
  function goTo(id, now) { const el = document.getElementById(id); if (!el) return; letGo(); const p = PARTS.find(q => q.el === el);
    const smooth = !now && !reduce.matches; el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }); if (p) mountPart(p);
    const t0 = performance.now(), fix = () => { if (performance.now() - t0 > (smooth ? 900 : 0)) el.scrollIntoView({ behavior: 'auto', block: 'start' }); };
    const ro = new ResizeObserver(fix); ro.observe(main); if (smooth) setTimeout(() => { if (hold && hold.ro === ro) fix(); }, 1000); hold = { ro, t: setTimeout(letGo, 6000) }; }

  const main = document.getElementById('main'), nav = document.getElementById('resnav');
  for (const p of PARTS) { const s = h('section', 'wrap sec res-part'); s.id = p.id;
    s.innerHTML = '<div class="sec-head" data-reveal><div class="t"><h2>' + esc(p.title) + '</h2><p class="muted">' + esc(p.sub) + '</p></div></div><div class="res-body is-loading"></div>';
    main.appendChild(s); p.el = s; const a = h('a', null, esc(p.nav)); a.href = '#' + p.id; nav.appendChild(a); p.a = a; a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', '#' + p.id); goTo(p.id); }); }
  const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); mountPart(PARTS.find(p => p.el === e.target)); } }), { rootMargin: '700px 0px' });
  const seen = new IntersectionObserver(es => es.forEach(e => { const p = PARTS.find(q => q.el === e.target); p.a.classList.toggle('on', e.isIntersecting); if (e.isIntersecting) nav.scrollTo({ left: p.a.offsetLeft - nav.clientWidth / 2 + p.a.offsetWidth / 2, behavior: reduce.matches ? 'auto' : 'smooth' }); }), { rootMargin: '-45% 0px -50% 0px' });

  /* pauses loops: cb(true) while el is on screen and the tab is shown */
  function visible(el, cb) { let on = false, last = null; const tell = () => { const v = on && !document.hidden; if (v !== last) cb(last = v); }; new IntersectionObserver(es => { on = es[es.length - 1].isIntersecting; tell(); }, { threshold: .05 }).observe(el); document.addEventListener('visibilitychange', tell); }

  const ready = data('core').then(c => { core = api.core = c; for (const f of c.factions) for (const m of f.members) facOf[m] = f.name; });
  const api = { PARTS, part, data, script, style, night, clock, when, span, num, faction, facVar, facRgb, skin, head, who, whoHTML, openPlayer, get lastPlayer() { return lastPlayer; }, bus, goTo, visible, still: () => reduce.matches, h, esc, core: null, ready };

  /* ---------- the look button (as on the main page) ---------- */
  const tb = document.getElementById('theme'), root = document.documentElement;
  const label = () => tb.setAttribute('aria-label', root.dataset.theme === 'light' ? 'Usar el modo oscuro' : 'Usar el modo claro');
  /* fx.js turns the look over; this follows it, whoever changed it */
  document.addEventListener('auy:theme', label);
  label();

  /* ---------- the top: who won, and the season in numbers ---------- */
  ready.then(async () => { const w = document.getElementById('ganador'), t = document.getElementById('totales'), c = core;
    w.style.setProperty('--fc', facVar(c.winner.faction));
    const row = h('div', 'res-winners'); c.winner.names.forEach(n => row.appendChild(who(n, 40)));
    w.append(h('p', 'res-won', 'Ganó <b>' + esc(c.winner.faction) + '</b>'), row);
    const deaths = await data('deaths'); const kills = deaths.filter(d => d.cause === 'player');
    const hours = c.players.reduce((a, p) => a + p.seconds, 0) / 3600;
    for (const [n, l] of [[c.players.length, 'jugadores'], [Math.round(hours), 'horas jugadas'], [deaths.length, 'muertes'], [kills.length, 'a manos de otro jugador']]) { const d = h('div'); const b = h('b'); b.textContent = num(n); d.append(b, h('span', null, l)); t.appendChild(d); if (window.FX && FX.tick) FX.tick(b, n); }
  }).catch(e => console.error(e));
  document.addEventListener('DOMContentLoaded', start); if (document.readyState !== 'loading') start();
  let started = false; function start() { if (started) return; started = true; if (window.FX && FX.scan) FX.scan(main); PARTS.forEach(p => { near.observe(p.el); seen.observe(p.el); }); const id = location.hash.slice(1).split('/')[0]; if (id && document.getElementById(id)) setTimeout(() => goTo(id, true), 60); }
  return api;
})();
