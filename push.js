/* Auyamaland: death notices (docs/website-contract.md, 8). A signed-in player turns them on for this browser: the
   browser asks for permission, sw.js is registered, the browser subscribes with the server's public VAPID key
   (config.js) and supabase.rpc('push_subscribe') files this browser under the signed-in player (taking it over from
   any account that had it before; never written to push_subscriptions directly). It is on while this browser's
   subscription is among the player's own rows; each signed-in visit calls push_subscribe again so a renewed
   subscription is kept. Turning it off, or signing out, deletes the row and unsubscribes. iPhones get notices only
   from the site added to the home screen, so there the switch explains that instead.
   app.js calls Push.mount(element, { sb, session, demo }) and Push.forget() before signing out. */
(function () {
  const C = window.AUY_CONFIG || {}, KEY = C.vapid_public_key || window.VAPID_PUBLIC_KEY || '';
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!KEY && isSecureContext;
  const els = new Set(); let ctx = null, on = false, busy = false, note = '', bad = false, demoOn = false;

  function key(b64) { const p = '='.repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(s, c => c.charCodeAt(0)); }
  async function reg() { const r = await navigator.serviceWorker.getRegistration('./'); return r || null; }
  async function sub() { if (!can) return null; const r = await reg(); return r ? r.pushManager.getSubscription() : null; }
  const user = () => { const s = ctx && ctx.session && ctx.session(); return s && s.user ? s.user : null; };

  /* which player this browser's subscription was turned on for, so a visit by another player never takes it over */
  const OWNER = 'auy-push-user';
  const mark = id => { try { if (id) localStorage.setItem(OWNER, id); else localStorage.removeItem(OWNER); } catch (e) {} };
  const marked = () => { try { return localStorage.getItem(OWNER); } catch (e) { return null; } };
  /* files this browser under the signed-in player; the errors are the contract's */
  async function save(s) { const j = s.toJSON(), k = j.keys || {};
    const { error } = await ctx.sb.rpc('push_subscribe', { p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth });
    if (error) throw new Error(/not signed in/i.test(error.message || '') ? 'signed-out' : /bad push subscription/i.test(error.message || '') ? 'bad' : 'save'); }
  /* the player's own browsers: is this one of them? */
  async function mine(s) { const { data, error } = await ctx.sb.from('push_subscriptions').select('endpoint'); if (error) return null;
    return (data || []).some(r => r.endpoint === s.endpoint); }

  async function enable() {
    if (ctx.demo) { demoOn = true; return; }
    const u = user(); if (!u) throw new Error('signed-out');
    /* asked first, straight from the click: some browsers refuse a request that comes after other waiting */
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'dismissed');
    const r = await navigator.serviceWorker.register('sw.js', { scope: './' }); await navigator.serviceWorker.ready;
    let s = await r.pushManager.getSubscription();
    if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(KEY) });
    try { await save(s); } catch (err) { await s.unsubscribe().catch(() => {}); throw err; }
    mark(u.id); }
  async function disable() {
    if (ctx.demo) { demoOn = false; return; }
    const s = await sub(); if (!s) { mark(null); return; }
    const { error } = await ctx.sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
    if (error) throw new Error('save');
    await s.unsubscribe(); mark(null); }
  /* before signing out: this browser stops getting that player's notices */
  async function forget() { demoOn = false; on = false; renewed = null;
    try { const s = await sub(); if (!s) return; if (ctx && ctx.sb && !ctx.demo) await ctx.sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); } catch (e) {}
    mark(null); }

  /* on while this browser's subscription is the player's; once a visit, push_subscribe again so a renewed one is kept */
  let renewed = null;
  async function refresh() { if (!ctx) return;
    if (ctx.demo) on = demoOn;
    else { const u = user(), s = u && Notification.permission === 'granted' ? await sub().catch(() => null) : null; on = false;
      if (u && s) { const own = await mine(s).catch(() => null);
        if (own || marked() === u.id) { on = true;
          if (renewed !== u.id) { renewed = u.id; try { await save(s); mark(u.id); } catch (e) { if (!own) on = false; } } } } }
    render(); }

  const MSG = {
    denied: 'Bloqueaste los avisos para esta página. Permítelos en los ajustes del navegador y vuelve a intentarlo.',
    dismissed: 'No se activó: el navegador no recibió permiso.',
    save: 'No se pudo guardar. Inténtalo de nuevo en un momento.',
    bad: 'Este navegador no dio una dirección de avisos válida. Prueba en otro navegador.',
    'signed-out': 'Entra con tu cuenta para activarlo.' };
  function render() {
    const u = user();
    els.forEach(el => { if (!el.isConnected && el.id !== 'push') { els.delete(el); return; }
      if (!u) { el.hidden = true; el.innerHTML = ''; return; }
      el.hidden = false;
      if (!can && !ctx.demo) {
        el.innerHTML = '<p><b>Avisarme cuando muera</b></p><p class="hint">' + (ios && !installed
          ? 'En iPhone y iPad los avisos llegan solo desde el ícono en la pantalla de inicio. Toca <b>Compartir</b>, luego <b>Agregar a inicio</b>, abre Auyamaland desde ese ícono y actívalo aquí.'
          : 'Este navegador no puede mostrar avisos.') + '</p>';
        return; }
      const id = 'push-' + Math.random().toString(36).slice(2, 8);
      el.innerHTML = '<label class="switch" for="' + id + '"><input type="checkbox" role="switch" id="' + id + '"' + (on ? ' checked' : '') + (busy ? ' disabled' : '') + '>' +
        '<span class="txt"><b>Avisarme cuando muera</b><small>Un aviso en este dispositivo cuando mueras, también si matan a tu sombra mientras no estás.' +
        (ctx.demo ? ' En la vista de ejemplo no se guarda nada.' : '') + '</small></span></label>' +
        '<p class="msg' + (bad ? ' bad' : '') + '" role="status">' + (busy ? (on ? 'Desactivando…' : 'Activando…') : note) + '</p>';
      el.querySelector('input').addEventListener('change', toggle); }); }
  async function toggle(e) { if (busy) return; const want = e.target.checked; busy = true; note = ''; bad = false; render();
    try { if (want) await enable(); else await disable(); note = want ? 'Listo. Te avisaremos aquí.' : ''; }
    catch (err) { note = MSG[err.message] || MSG.save; bad = true; }
    busy = false; await refresh(); }

  function mount(el, c) { if (!el) return; if (c) ctx = c; els.add(el); refresh(); }
  window.Push = { mount, forget, refresh, supported: can };
})();
