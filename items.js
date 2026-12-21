/* Auyamaland: item icons drawn the way Minecraft 1.16.5 draws them in an inventory slot.
   textures/items.json (made from the game's own item and block models, the mod's and the bundled mods') says, per item id,
   either which flat texture layers it has or which 3D model: faces with their textures, tints and the model's GUI transform.
   Flat items are their texture; blocks and other 3D items are cast pixel by pixel through the game's GUI transform
   (rotation, scale, translation) with its GUI lighting (two lights, 0.4 ambient + 0.6 each), back faces culled, cutout
   texels dropped, so a cube shows its top bright and its two sides darker as in the game. Each icon is drawn once per
   size at a whole multiple of 16 device pixels (the game's GUI scale), cached, and copied into every slot that shows it.
   Enchanted items get the game's glint, scrolling. */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let DB = null;
  const ready = fetch('textures/items.json').then(r => r.ok ? r.json() : null).then(j => { DB = j; }).catch(() => {});

  /* ---------- maths: the game's GUI transform and lighting ---------- */
  const rad = a => a * Math.PI / 180;
  const mul = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const app = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2], A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2], A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2]];
  const Rx = a => { const c = Math.cos(rad(a)), s = Math.sin(rad(a)); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
  const Ry = a => { const c = Math.cos(rad(a)), s = Math.sin(rad(a)); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
  const Rz = a => { const c = Math.cos(rad(a)), s = Math.sin(rad(a)); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
  const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const FLIP = [[1, 0, 0], [0, -1, 0], [0, 0, 1]];
  /* Lighting.DIFFUSE_LIGHT_0/1 as GlStateManager.setupGui3DDiffuseLighting and setupGuiFlatDiffuseLighting put them in eye space */
  const L0 = unit([0.2, 1, -0.7]), L1 = unit([-0.2, 1, 0.7]);
  const M3D = [Ry(62), Rx(185.5), FLIP, Ry(-22.5), Rx(135)].reduce(mul), MFLAT = [FLIP, Ry(-22.5), Rx(135)].reduce(mul);
  const LIGHTS = [[app(M3D, L0), app(M3D, L1)], [app(MFLAT, L0), app(MFLAT, L1)]];
  const shade = (n, front) => { const [a, b] = LIGHTS[front ? 1 : 0], d = x => Math.max(0, n[0] * x[0] + n[1] * x[1] + n[2] * x[2]); return Math.min(1, 0.4 + 0.6 * (d(a) + d(b))); };

  /* ---------- tints the game gives items held outside the world (ItemColors with no level) ---------- */
  const DYE = { white: 'f9fffe', orange: 'f9801d', magenta: 'c74ebd', light_blue: '3ab3da', yellow: 'fed83d', lime: '80c71f', pink: 'f38baa', gray: '474f52',
    light_gray: '9d9d97', cyan: '169c9c', purple: '8932b8', blue: '3c44aa', brown: '835432', green: '5e7c16', red: 'b02e26', black: '1d1d21' };
  const rgb = h => [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  function tints(id, map) { const p = id.split(':').pop(), t = {};
    if (/^(grass_block|grass|fern|tall_grass|large_fern)$/.test(p)) t[0] = DB.grass || '7cbd6b';
    else if (/^(oak|jungle|acacia|dark_oak)_leaves$|^vine$/.test(p)) t[0] = '48b518';
    else if (p === 'spruce_leaves') t[0] = '619961'; else if (p === 'birch_leaves') t[0] = '80a755'; else if (p === 'lily_pad') t[0] = '71c35c';
    else if (/^leather_(helmet|chestplate|leggings|boots|horse_armor)$/.test(p)) t[0] = 'a06540';
    else if (/^(potion|splash_potion|lingering_potion|tipped_arrow)$/.test(p)) t[0] = '385dc6';   // PotionUtils' colour for no effects: the site isn't told which
    else if (p === 'firework_star') t[1] = '8a8a8a'; else if (p === 'filled_map') t[1] = '46402e';
    else if (map && map.c && DYE[map.c]) t[0] = DYE[map.c];
    for (const k in t) t[k] = rgb(t[k]); return t; }
  /* items the game draws with a glint whatever their enchantments (isFoil); the Breach and Consecutive swords glint while ready */
  const FOIL = /^minecraft:(enchanted_book|enchanted_golden_apple|nether_star|written_book|experience_bottle|potion|splash_potion|lingering_potion|end_crystal|debug_stick)$|^auyamaland:(breach_sword|consecutive_sword)$/;

  /* ---------- textures as pixels ---------- */
  const texCache = {};
  function tex(path) { if (texCache[path]) return texCache[path];
    return (texCache[path] = new Promise(res => { const i = new Image(); i.onload = () => { const w = i.naturalWidth, h = i.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.drawImage(i, 0, 0); let data = null; try { data = x.getImageData(0, 0, w, h).data; } catch (e) { return res(null); }
        res({ w, h, fh: h > w && h % w === 0 ? w : h, data }); };   // a strip of animation frames: the first
      i.onerror = () => res(null); i.src = 'textures/' + path + '.png'; })); }

  /* ---------- drawing one icon at 16·k pixels ---------- */
  function defaultFlat(id) { const [ns, p] = id.includes(':') ? id.split(':') : ['minecraft', id]; return (ns === 'minecraft' ? 'minecraft/item/' : ns === 'auyamaland' ? 'item/' : ns + '/item/') + p; }
  function spec(id, o) { if (o && o.tex) return { flat: [].concat(o.tex) };
    const e = DB && DB.items[id]; if (e == null) return { flat: [defaultFlat(id)] };
    if (typeof e === 'string') return { flat: [e] }; if (typeof e[0] === 'string') return { flat: e };
    return { tpl: DB.tpl[e[0]], map: e[1], gui: e[2] || DB.gui, front: !!e[3] }; }

  async function renderFlat(id, layers, k) { const ts = await Promise.all(layers.map(tex)); if (!ts[0]) return null; const tn = tints(id), N = 16 * k;
    const out = new ImageData(N, N), d = out.data;
    ts.forEach((t, li) => { if (!t) return; const tint = tn[li];
      for (let y = 0; y < N; y++) { const ty = Math.min(t.fh - 1, Math.floor(y * t.fh / N)); for (let x = 0; x < N; x++) { const tx = Math.min(t.w - 1, Math.floor(x * t.w / N)), s = (ty * t.w + tx) * 4, a = t.data[s + 3] / 255; if (a <= 0.1) continue;
        let r = t.data[s], g = t.data[s + 1], b = t.data[s + 2]; if (tint) { r *= tint[0]; g *= tint[1]; b *= tint[2]; }
        const q = (y * N + x) * 4, da = d[q + 3] / 255, oa = a + da * (1 - a);   // over what lower layers left
        d[q] = (r * a + d[q] * da * (1 - a)) / oa; d[q + 1] = (g * a + d[q + 1] * da * (1 - a)) / oa; d[q + 2] = (b * a + d[q + 2] * da * (1 - a)) / oa; d[q + 3] = oa * 255; } } });
    return out; }

  async function render3D(id, s, k) { const N = 16 * k, faces = s.tpl, map = s.map || {}, tn = tints(id, map);
    const paths = faces.map(f => f[0].includes('/') ? f[0] : map[f[0]]); const ts = await Promise.all(paths.map(p => p ? tex(p) : null));
    const g = s.gui, R = [Rx(g[0]), Ry(g[1]), Rz(g[2])].reduce(mul), sc = [g[6], g[7], g[8]], T = [g[3] / 16, g[4] / 16, g[5] / 16];
    const toScreen = p => { const q = app(R, [(p[0] / 16 - 0.5) * sc[0], (p[1] / 16 - 0.5) * sc[1], (p[2] / 16 - 0.5) * sc[2]]); return [(8 + 16 * (q[0] + T[0])) * k, (8 - 16 * (q[1] + T[1])) * k, q[2] + T[2]]; };
    const list = [];
    faces.forEach((f, i) => { const t = ts[i]; if (!t) return;
      const nm = unit(app(R, [f[2] / sc[0], f[3] / sc[1], f[4] / sc[2]])); if (nm[2] <= 1e-4) return;   // facing away: culled
      const P0 = toScreen([f[5], f[6], f[7]]), P1 = toScreen([f[8], f[9], f[10]]), P3 = toScreen([f[11], f[12], f[13]]);
      const ax = P1[0] - P0[0], ay = P1[1] - P0[1], bx = P3[0] - P0[0], by = P3[1] - P0[1], det = ax * by - ay * bx; if (Math.abs(det) < 1e-9) return;
      const eye = [nm[0], -nm[1], nm[2]], tint = f[1] >= 0 ? tn[f[1]] : null, sh = shade(eye, s.front);
      const xs = [P0[0], P1[0], P3[0], P1[0] + bx], ys = [P0[1], P1[1], P3[1], P1[1] + by];
      list.push({ i, t, P0, ax, ay, bx, by, det, dz1: P1[2] - P0[2], dz3: P3[2] - P0[2], u0: f[14], v0: f[15], du1: f[16] - f[14], dv1: f[17] - f[15], du3: f[18] - f[14], dv3: f[19] - f[15],
        mul: tint ? [sh * tint[0], sh * tint[1], sh * tint[2]] : [sh, sh, sh], x0: Math.floor(Math.min(...xs)), x1: Math.ceil(Math.max(...xs)), y0: Math.floor(Math.min(...ys)), y1: Math.ceil(Math.max(...ys)) }); });
    if (!list.length) return null;
    const out = new ImageData(N, N), d = out.data, hits = [];
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) { const sx = px + 0.5, sy = py + 0.5; hits.length = 0;
      for (const F of list) { if (sx < F.x0 || sx > F.x1 || sy < F.y0 || sy > F.y1) continue;
        const rx = sx - F.P0[0], ry = sy - F.P0[1], a = (rx * F.by - ry * F.bx) / F.det, b = (F.ax * ry - F.ay * rx) / F.det;
        if (a < 0 || a > 1 || b < 0 || b > 1) continue;
        const u = F.u0 + a * F.du1 + b * F.du3, v = F.v0 + a * F.dv1 + b * F.dv3, t = F.t;
        const tx = Math.max(0, Math.min(t.w - 1, Math.floor(u / 16 * t.w))), ty = Math.max(0, Math.min(t.fh - 1, Math.floor(v / 16 * t.fh))), q = (ty * t.w + tx) * 4;
        const al = t.data[q + 3] / 255; if (al <= 0.1) continue;   // the alpha test: cutout texels let what is behind show
        hits.push([F.P0[2] + a * F.dz1 + b * F.dz3, F.i, t.data[q] * F.mul[0], t.data[q + 1] * F.mul[1], t.data[q + 2] * F.mul[2], al]); }
      if (!hits.length) continue;
      hits.sort((A, B) => Math.abs(B[0] - A[0]) > 1e-5 ? B[0] - A[0] : B[1] - A[1]);   // nearest first; a later face wins a tie, as an overlay drawn after
      let r = 0, gg = 0, b = 0, A = 0; for (const H of hits) { const w = (1 - A) * H[5]; r += w * H[2]; gg += w * H[3]; b += w * H[4]; A += w; if (A > 0.995) break; }
      const o = (py * N + px) * 4; d[o] = r / A; d[o + 1] = gg / A; d[o + 2] = b / A; d[o + 3] = A * 255; }
    return out; }

  const drawn = {};
  function bitmap(id, o, k) { const key = id + '|' + ((o && o.tex) || '') + '|' + k; if (drawn[key]) return drawn[key];
    return (drawn[key] = ready.then(async () => { const s = spec(id, o); let img = s.flat ? await renderFlat(id, s.flat, k) : await render3D(id, s, k);
      if (!img && s.flat && o && o.fallback && window.SPR) img = await new Promise(res => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
        texCache['spr:' + o.fallback] = Promise.resolve({ w: 16, h: 16, fh: 16, data: x.getImageData(0, 0, 16, 16).data }); renderFlat('', ['spr:' + o.fallback], k).then(res); }; i.onerror = () => res(null); i.src = SPR.url(o.fallback); });
      if (!img) return null; const c = document.createElement('canvas'); c.width = c.height = 16 * k; c.getContext('2d').putImageData(img, 0, 0); return c; })); }

  /* ---------- the glint: Minecraft's enchanted_item_glint.png, its colour squared (blend SRC_COLOR, ONE), added over the item's own pixels ---------- */
  let glintTex = null;
  const glintReady = new Promise(res => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height); for (let p = 0; p < im.data.length; p += 4) { im.data[p] = im.data[p] * im.data[p] / 255; im.data[p + 1] = im.data[p + 1] * im.data[p + 1] / 255; im.data[p + 2] = im.data[p + 2] * im.data[p + 2] / 255; im.data[p + 3] = 255; }
    x.putImageData(im, 0, 0); glintTex = c; res(); }; i.onerror = () => res(); i.src = 'textures/minecraft/misc/enchanted_item_glint.png'; });
  const glinting = new Set(), scratch = document.createElement('canvas');
  function paintGlint(c, t) { const base = c._base; if (!base) return; const N = base.width, x = c.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(base, 0, 0);
    if (!glintTex) return; scratch.width = scratch.height = N; const s = scratch.getContext('2d'); s.imageSmoothingEnabled = false; s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, N, N);
    /* the game's texture matrix: translate(-g, h) · rotate 10° · scale 8, with g a 13.75 s cycle and h a 3.75 s one; across one item the glint shows about an eighth of its texture */
    const ms = t * 8, g = (ms % 110000) / 110000, h = (ms % 30000) / 30000, span = 8 * N, Wt = glintTex.width;
    s.save(); s.translate(N / 2, N / 2); s.rotate(rad(-10)); s.scale(span / Wt, span / Wt); const ox = (g * Wt) % Wt, oy = (-h * Wt) % Wt;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s.drawImage(glintTex, ox + i * Wt - Wt / 2, oy + j * Wt - Wt / 2);
    s.restore(); s.globalCompositeOperation = 'destination-in'; s.drawImage(base, 0, 0);
    x.globalCompositeOperation = 'lighter'; x.drawImage(scratch, 0, 0); x.globalCompositeOperation = 'source-over'; }
  let last = 0;
  function tick(now) { if (glinting.size) requestAnimationFrame(tick); else { running = false; return; }
    if (now - last < 40) return; last = now;
    for (const c of glinting) { if (!c.isConnected) { glinting.delete(c); continue; } if (c._seen !== false) paintGlint(c, now); } }
  let running = false; const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { e.target._seen = e.isIntersecting; })) : null;
  function startGlint(c) { glinting.add(c); if (io) io.observe(c); glintReady.then(() => { paintGlint(c, reduce ? 2500 : performance.now()); if (!reduce && !running) { running = true; requestAnimationFrame(tick); } }); }

  /* ---------- sizing: the icon takes `fill` of its box, snapped to 16·k device pixels ---------- */
  const watched = new Map();
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => { for (const e of es) { const cs = watched.get(e.target); if (cs) cs.forEach(c => fit(c, e.contentRect.width)); } }) : null;
  function fit(c, boxW) { if (!boxW) return; const dpr = devicePixelRatio || 1, k = Math.max(1, Math.round(boxW * c._fill * dpr / 16)); if (k === c._k) return; c._k = k;
    const css = 16 * k / dpr + 'px'; c.style.width = c.style.height = css;
    bitmap(c._id, c._o, k).then(bm => { if (c._k !== k) return; if (!bm) { c.dispatchEvent(new Event('iconerror')); return; }
      c.width = c.height = bm.width; c._base = bm; const x = c.getContext('2d'); x.clearRect(0, 0, bm.width, bm.height); x.drawImage(bm, 0, 0); if (c._glint) startGlint(c); }); }
  function attach(c) { const box = c.parentElement; if (!box) return; if (ro) { if (!watched.has(box)) { watched.set(box, new Set()); ro.observe(box); } watched.get(box).add(c); }
    else fit(c, box.clientWidth); }

  /* An icon for an item id: a canvas that sizes itself to `fill` (0.7) of the box it is put in, once it is in the page.
     o: { enchanted, tex: a flat texture path to show instead, fallback: a sprites.js name if nothing else draws, fill } */
  function icon(id, o) { o = o || {}; const c = document.createElement('canvas'); c.className = 'px ic'; c.setAttribute('aria-hidden', 'true'); c.width = c.height = 16;
    c._id = id; c._o = o; c._fill = o.fill || 0.7; c._glint = !!o.enchanted || FOIL.test(id);
    let tries = 0; const go = () => c.isConnected ? attach(c) : ++tries < 300 && requestAnimationFrame(go); requestAnimationFrame(go); return c; }

  window.ITEMS = { ready, icon, bitmap, spec };
})();
