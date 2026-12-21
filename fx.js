/* Auyamaland: the page's motion and the light/dark switch. Scroll reveals, the countdown's rolling digits, number
   tickers, the top bar's section marker, the hero drifting away as you scroll, the lamp that follows the pointer on
   cards. Every moving thing checks prefers-reduced-motion; without motion everything is simply in place. */
(function () {
  const root = document.documentElement, $ = s => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => still.matches;

  /* ---------- light and dark ---------- */
  const THEME_KEY = 'auy-theme', btn = $('#theme'), meta = document.querySelector('meta[name="theme-color"]');
  const sysLight = matchMedia('(prefers-color-scheme: light)');
  const theme = () => root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  function paint() { const t = theme();
    if (btn) btn.setAttribute('aria-label', t === 'light' ? 'Usar el modo oscuro' : 'Usar el modo claro');
    if (meta) { const c = window.UI && UI.rgb ? UI.rgb('--bg') : null; meta.setAttribute('content', c ? '#' + c.map(v => v.toString(16).padStart(2, '0')).join('') : t === 'light' ? '#ebe5e0' : '#0f0907'); } }
  function apply(t) {
    root.classList.add('theme-swap'); root.setAttribute('data-theme', t); paint();
    document.dispatchEvent(new CustomEvent('auy:theme', { detail: { theme: t } }));
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-swap'))); }
  function set(t, from) {
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    if (!document.startViewTransition || calm() || !from) { apply(t); return; }
    /* the new look spreads out in a circle from the button */
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(t));
    vt.ready.then(() => root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + far + 'px at ' + x + 'px ' + y + 'px)'] },
      { duration: 650, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {}); }
  if (btn) btn.addEventListener('click', () => set(theme() === 'light' ? 'dark' : 'light', btn));
  sysLight.addEventListener('change', e => { let saved = null; try { saved = localStorage.getItem(THEME_KEY); } catch (_) {} if (!saved) apply(e.matches ? 'light' : 'dark'); });
  paint();

  /* ---------- things arriving as they scroll into view ---------- */
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }),
    { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  function reveal(el) { if (!el || el.classList.contains('in')) return; if (!('IntersectionObserver' in window)) { el.classList.add('in'); return; } seen.observe(el); }
  function scan(scope) { (scope || document).querySelectorAll('[data-reveal], [data-reveal-list]').forEach(reveal); }
  scan();

  /* ---------- a number counting to its value ---------- */
  function tick(el, to, opt) { if (!el) return; opt = opt || {}; to = Number(to) || 0;
    const from = Number(el.dataset.v || (opt.from != null ? opt.from : 0)), fmt = opt.format || (n => String(n));
    el.dataset.v = to; if (el._raf) cancelAnimationFrame(el._raf);
    if (calm() || from === to || document.hidden) { el.textContent = fmt(to); return; }
    const dur = opt.duration || Math.min(1400, 500 + Math.abs(to - from) * 40), t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) el._raf = requestAnimationFrame(step); };
    el._raf = requestAnimationFrame(step); }

  /* ---------- the countdown: units of pixel digits; a digit that changes rolls in ---------- */
  function countdown(el) { let shape = '';
    function draw(units) {
      const key = units.map(u => u.l + u.v.length).join('|');
      if (key !== shape) { shape = key;
        el.innerHTML = units.map((u, i) => (i ? '<span class="sep" aria-hidden="true">:</span>' : '') +
          '<span class="u"><span class="v">' + u.v.split('').map(() => '<span class="d"><span></span></span>').join('') + '</span><span class="l">' + u.l + '</span></span>').join(''); }
      const ds = el.querySelectorAll('.d'); let i = 0;
      units.forEach(u => u.v.split('').forEach(ch => { const box = ds[i++], cur = box.firstChild;
        if (cur.textContent === ch) return;
        if (cur.textContent === '' || calm()) { cur.textContent = ch; return; }
        const n = document.createElement('span'); n.className = 'roll'; n.textContent = ch; box.replaceChild(n, cur); })); }
    return {
      set(ms) { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
        const p = n => String(n).padStart(2, '0');
        draw(d ? [{ v: String(d), l: d === 1 ? 'día' : 'días' }, { v: p(hh), l: 'horas' }, { v: p(mm), l: 'min' }]
          : [{ v: p(hh), l: 'horas' }, { v: p(mm), l: 'min' }, { v: p(ss), l: 'seg' }]); },
      clear() { shape = ''; el.innerHTML = ''; } }; }

  /* ---------- the top bar: a shadow once you scroll, and a line under the section you're in ---------- */
  const bar = $('.bar'), nav = $('#nav'), ink = nav && nav.querySelector('.nav-ink'), hero = $('.hero-in');
  const links = nav ? [...nav.querySelectorAll('a[href^="#"]')] : [];
  let current = null;
  function moveInk() { if (!ink) return; const a = current && links.find(l => l.getAttribute('href') === '#' + current);
    links.forEach(l => { l.classList.toggle('on', l === a); if (l === a) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    if (!a || !a.offsetWidth) { ink.classList.remove('on'); return; }
    ink.style.translate = (a.offsetLeft + 10) + 'px 0'; ink.style.scale = ((a.offsetWidth - 20) / 100) + ' 1'; ink.classList.add('on'); }
  if ('IntersectionObserver' in window) {
    const vis = new Map(); const spy = new IntersectionObserver(es => { es.forEach(e => vis.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
      let best = null, r = 0; vis.forEach((v, k) => { if (v > r) { r = v; best = k; } }); if (best !== current) { current = best; moveInk(); } },
      { rootMargin: '-35% 0px -50% 0px', threshold: [0, .01, .25, .5, 1] });
    ['temporada', 'reliquias', 'mapa', 'encantamientos'].forEach(id => { const s = document.getElementById(id); if (s) spy.observe(s); }); }
  addEventListener('resize', moveInk, { passive: true });
  let queued = false;
  function onScroll() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; const y = scrollY;
    if (bar) bar.classList.toggle('scrolled', y > 4);
    if (hero && !calm()) { const k = Math.max(0, Math.min(1, y / (innerHeight * .9))); hero.style.setProperty('--hs', k.toFixed(3)); } }); }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- a faint lamp following the pointer across cards ---------- */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.book'); if (!c) return; const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true });

  window.FX = { reveal, scan, tick, countdown, theme, setTheme: t => set(t, null), still: calm };
})();
