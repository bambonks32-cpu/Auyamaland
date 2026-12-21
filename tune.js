/* The colour panel. Open the site with ?colores at the end of the address, or type the word colores anywhere on the page
   (outside a text box). Every colour of theme.css for the look on screen (dark or light: switch with the sun/moon button
   and the panel follows) gets a picker; changes show at once (drawn pieces such as the map follow on the next redraw).
   "Copiar" copies a whole new theme.css to paste over the old one, its OKLCH values and the hex fallback lines both
   rewritten; "Descargar" saves it as a file. */
(function () {
  let typed = '', opened = false;
  addEventListener('keydown', e => { if (opened || /INPUT|TEXTAREA/.test(e.target.tagName) || e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-7); if (typed === 'colores') open(); });
  if (/colores/.test(location.search + location.hash)) open();

  /* ---------- OKLCH <-> hex (the picker speaks hex) ---------- */
  const enc = v => { v = Math.max(0, Math.min(1, v)); return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  const dec = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  function lin(L, C, H) { const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]; }
  const inside = c => c.every(v => v >= -1e-4 && v <= 1 + 1e-4);
  function toHex(L, C, H) { let c = lin(L, C, H);
    if (!inside(c)) { let lo = 0, hi = C; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inside(lin(L, mid, H))) lo = mid; else hi = mid; } c = lin(L, lo, H); }
    return '#' + c.map(v => Math.round(enc(v) * 255).toString(16).padStart(2, '0')).join(''); }
  function toOklch(hex) { const [r, g, b] = [1, 3, 5].map(i => dec(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    let H = Math.atan2(bb, a) * 180 / Math.PI; if (H < 0) H += 360; const C = Math.hypot(a, bb);
    const n = (v, d) => String(+v.toFixed(d)); return 'oklch(' + n(L, 3) + ' ' + n(C, 3) + ' ' + (C < 0.002 ? '0' : n(H, 1)) + ')'; }
  const parse = v => { const m = v.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/); return m ? [+m[1], +m[2], +m[3]] : null; };
  const DARK = /^\s*:root, \[data-theme="dark"\]\s*\{\s*$/, LIGHT = /^\s*\[data-theme="light"\]\s*\{\s*$/, OTHER = /^\s*:root\s*\{|^@supports/;

  function open() { opened = true;
  const st = document.createElement('style');
  st.textContent = `.tune{position:fixed;z-index:250;right:16px;top:16px;bottom:16px;width:320px;max-width:calc(100vw - 32px);display:flex;flex-direction:column;
    background:#100a10;color:#ece0c6;font-family:MC,monospace;font-size:16px;line-height:20px;box-shadow:0 0 0 2px #000,inset 0 0 0 2px #3b2a3b,8px 8px 0 rgba(0,0,0,.5)}
    .tune header{display:flex;justify-content:space-between;align-items:center;padding:16px;gap:8px}
    .tune .list{flex:1;overflow:auto;padding:0 16px}
    .tune .grp{color:#e2b65e;margin:16px 0 8px}
    .tune label{display:grid;grid-template-columns:32px 1fr;gap:8px;align-items:center;margin-bottom:8px;cursor:pointer}
    .tune input[type=color]{width:32px;height:32px;padding:0;border:0;background:none;cursor:pointer}
    .tune small{display:block;color:#9a8a7a;font-size:16px}
    .tune .bar{display:flex;gap:8px;flex-wrap:wrap;padding:16px;box-shadow:inset 0 2px 0 #3b2a3b}
    .tune button{font:inherit;color:#ece0c6;background:#3b2a3b;border:0;padding:8px;cursor:pointer}
    .tune button:hover{background:#563d56}
    .tune .msg{color:#5fdba9;min-height:20px;padding:0 16px 16px}
    .tune.min .list,.tune.min .bar,.tune.min .msg{display:none}.tune.min{bottom:auto}`;
  document.head.appendChild(st);
  const root = document.documentElement, live = document.createElement('style'); document.head.appendChild(live);
  fetch('theme.css').then(r => r.text()).catch(() => '').then(text => {
    /* the two looks' blocks: each colour row with its group heading and note */
    const rows = []; let look = null, grp = '';
    text.split('\n').forEach(l => {
      if (DARK.test(l)) look = 'dark'; else if (LIGHT.test(l)) look = 'light'; else if (OTHER.test(l)) look = null;
      const g = l.match(/^\s*\/\*\s*([^*]+?)\s*\*\/\s*$/); if (g && !/^-|^Auyamaland/.test(g[1])) grp = g[1];
      const m = l.match(/^\s*(--[\w-]+)\s*:\s*(oklch\([^)]*\))\s*;\s*(?:\/\*\s*(.*?)\s*\*\/)?/);
      if (m && look && parse(m[2])) rows.push({ look, name: m[1], value: m[2], note: m[3] || '', grp }); });
    if (!rows.length) return;
    const p = document.createElement('div'); p.className = 'tune'; p.innerHTML = '<header><span>Colores</span><button type="button" data-a="min">_</button></header><div class="list"></div><div class="bar">' +
      '<button type="button" data-a="copy">Copiar theme.css</button><button type="button" data-a="save">Descargar</button><button type="button" data-a="reset">Deshacer todo</button></div><div class="msg" role="status"></div>';
    document.body.appendChild(p); const list = p.querySelector('.list'), msg = p.querySelector('.msg');
    const cur = () => root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    function apply() { const block = k => rows.filter(r => r.look === k && r.now).map(r => r.name + ':' + r.now).join(';');
      live.textContent = ':root,[data-theme="dark"]{' + block('dark') + '}[data-theme="light"]{' + block('light') + '}'; }
    function draw() { list.innerHTML = '<div class="grp">' + (cur() === 'light' ? 'Modo claro' : 'Modo oscuro') + '</div>'; let last = '';
      rows.filter(r => r.look === cur()).forEach(r => { if (r.grp !== last) { last = r.grp; list.insertAdjacentHTML('beforeend', '<div class="grp">' + r.grp + '</div>'); }
        const lab = document.createElement('label'), v = parse(r.now || r.value);
        lab.innerHTML = '<input type="color" value="' + toHex(v[0], v[1], v[2]) + '"><span>' + r.name.slice(2) + (r.note ? '<small>' + r.note + '</small>' : '') + '</span>';
        const inp = lab.querySelector('input'); inp.oninput = () => { r.now = toOklch(inp.value); apply(); }; list.appendChild(lab); }); }
    draw(); document.addEventListener('auy:theme', draw);
    /* theme.css with the new values: each OKLCH line in its own look's block, and the same colour in hex on that look's fallback line */
    const out = () => { let look = null;
      return text.split('\n').map(l => {
        const fb = l.match(/^\s*(:root, \[data-theme="dark"\]|\[data-theme="light"\])\s*\{.*--/);
        if (fb) { const k = /light/.test(fb[1]) ? 'light' : 'dark'; rows.filter(r => r.look === k && r.now).forEach(r => { const v = parse(r.now);
          l = l.replace(new RegExp('(' + r.name + ':\\s*)#[0-9a-fA-F]{6}'), '$1' + toHex(v[0], v[1], v[2])); }); return l; }
        if (DARK.test(l)) look = 'dark'; else if (LIGHT.test(l)) look = 'light'; else if (OTHER.test(l)) look = null;
        if (!look) return l;
        const r = rows.find(x => x.look === look && x.now && new RegExp('^\\s*' + x.name + '\\s*:').test(l));
        return r ? l.replace(/oklch\([^)]*\)/, r.now) : l; }).join('\n'); };
    p.querySelector('header').onclick = e => { if (e.target.dataset.a === 'min') p.classList.toggle('min'); };
    p.querySelector('.bar').onclick = async e => { const a = e.target.dataset.a; if (!a) return;
      if (a === 'copy') { try { await navigator.clipboard.writeText(out()); msg.textContent = 'Copiado. Pégalo sobre theme.css.'; }
        catch (_) { const ta = document.createElement('textarea'); ta.value = out(); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); msg.textContent = 'Copiado. Pégalo sobre theme.css.'; } catch (__) { msg.textContent = 'No se pudo copiar: usa Descargar.'; } ta.remove(); } }
      if (a === 'save') { const u = URL.createObjectURL(new Blob([out()], { type: 'text/css' })), l = document.createElement('a'); l.href = u; l.download = 'theme.css'; document.body.appendChild(l); l.click(); l.remove(); msg.textContent = 'Guardado como theme.css.'; }
      if (a === 'reset') { rows.forEach(r => { r.now = null; }); apply(); draw(); msg.textContent = 'Como estaba.'; } };
  });
}
})();
