// O mesmo `window.stats` que o preload.js dá à janela do Windows, mas a correr no browser do iPhone.
// Tudo fica no localStorage deste aparelho. O acesso do Google dura cerca de uma hora e nunca sai daqui.
(() => {
  const { collect } = lib('./recolha'), { isDue, nextSlot } = lib('./agenda'), CFG = window.STATS_CONFIG;
  const SCOPES = ['https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly'];
  const U = { auth: 'https://accounts.google.com/o/oauth2/v2/auth', data: 'https://www.googleapis.com/youtube/v3', analytics: 'https://youtubeanalytics.googleapis.com/v2', ...CFG.urls };
  const DEFAULTS = { weekday: 1, hour: 10, methodStart: '2026-12-24', lastRun: null }, KEEP = 26;
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('stats.' + k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem('stats.' + k, JSON.stringify(v)), del = k => localStorage.removeItem('stats.' + k);
  const cfg = () => ({ ...DEFAULTS, ...get('cfg', {}) }), ids = () => get('ids', []);
  const on = {}, push = (n, v) => (on[n] || []).forEach(f => f(v));
  let running = null, error = null;

  const token = () => { const t = get('token'); return t && t.exp > Date.now() + 60000 ? t.value : null; };
  // Vai ao Google e volta a esta página. `pick` obriga a escolher a conta (primeira ligação).
  function signIn(pick) {
    if (!CFG.client_id) throw new Error('Esta versão ainda não está ligada ao Google.');
    const state = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
    set('oauth', { state, at: Date.now() });
    location.assign(U.auth + '?' + new URLSearchParams({ client_id: CFG.client_id, redirect_uri: location.origin + location.pathname, response_type: 'token', scope: SCOPES.join(' '), state, ...(pick && { prompt: 'select_account' }) }));
    return new Promise(() => {}); // a página vai mudar
  }
  // Regresso do Google: a resposta vem depois do # e é apagada logo do endereço.
  function comeBack() {
    if (!/[#&](access_token|error)=/.test(location.hash)) return false;
    const p = new URLSearchParams(location.hash.slice(1)), o = get('oauth'); del('oauth');
    history.replaceState(null, '', location.pathname);
    try {
      if (!o || o.state !== p.get('state') || Date.now() - o.at > 15 * 60000) throw new Error('A ligação não terminou nesta app. Abre-a pelo ícone e tenta outra vez.');
      if (p.get('error')) throw new Error('Não deste autorização no Google. Tenta outra vez.');
      const given = (p.get('scope') || '').split(' ');
      if (SCOPES.some(s => !given.includes(s))) throw new Error('Faltou autorizar uma das permissões. Liga outra vez e marca as duas caixas.');
      set('token', { value: p.get('access_token'), exp: Date.now() + (+p.get('expires_in') || 0) * 1000 }); set('connected', true); return true;
    } catch (e) { error = { message: e.message }; return false; }
  }

  async function api(base, path, params) {
    for (let i = 0; ; i++) {
      const t = token(); if (!t) throw new Error('O acesso ao Google terminou a meio. Toca em Analisar agora.');
      const r = await fetch(`${U[base]}/${path}?${new URLSearchParams(params)}`, { headers: { authorization: 'Bearer ' + t }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return r.json();
      const j = await r.json().catch(() => ({})), reason = j.error?.errors?.[0]?.reason || '';
      if ((r.status >= 500 || r.status === 429) && i < 3) { await new Promise(x => setTimeout(x, 800 * 2 ** i)); continue; }
      if (r.status === 401) { del('token'); throw new Error('O Google recusou o acesso. Toca em Analisar agora para entrares outra vez.'); }
      if (reason === 'quotaExceeded') throw new Error('O limite diário da API do YouTube foi atingido. Tenta amanhã.');
      const e = new Error('O YouTube devolveu um erro (' + r.status + (reason ? ', ' + reason : '') + ').'); e.status = r.status; throw e;
    }
  }

  // Guarda a análise; se faltar espaço, apaga as mais antigas primeiro.
  function save(id, data) {
    let list = [id, ...ids().filter(x => x !== id)].sort().reverse();
    for (const old of list.splice(KEEP)) del('r.' + old);
    for (;;) try { set('r.' + id, data); set('ids', list); return; }
    catch (e) { const old = list.at(-1); if (old === id) throw new Error('O iPhone não tem espaço para guardar a análise.'); del('r.' + old); list.pop(); }
  }
  const state = () => { const c = cfg(); return { hasClient: !!CFG.client_id, connected: get('connected', false), reports: ids(), cfg: { weekday: c.weekday, hour: c.hour, methodStart: c.methodStart, openAtLogin: false }, next: nextSlot(new Date(), c.weekday, c.hour).toISOString(), running: !!running, error, version: CFG.version }; };
  const today = () => { const n = new Date(); return [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-'); };

  function run() {
    if (!running && !token()) return Promise.resolve().then(() => signIn(false));
    return running ||= (async () => {
      error = null; push('state', { ...state(), running: true });
      try { const data = await collect(api, { progress: m => push('progress', m) }), id = today(); save(id, data); set('cfg', { ...cfg(), lastRun: new Date().toISOString() }); return id; }
      catch (e) { error = { message: e.name === 'TimeoutError' || e instanceof TypeError ? 'Sem ligação ao YouTube. Confirma a internet e toca em Analisar agora.' : e.message }; throw new Error(error.message); }
      finally { running = null; push('state', state()); }
    })();
  }

  window.stats = {
    state: async () => state(), run, login: async () => signIn(true), client: async () => state(),
    report: async id => { const d = get('r.' + id); if (!d) throw new Error('Não encontrei essa análise.'); return d; },
    // Só esquece o acesso neste iPhone: revogá-lo no Google desligava também a app do computador.
    logout: async () => { del('token'); del('connected'); error = null; return state(); },
    settings: async a => { set('cfg', { ...cfg(), weekday: a.weekday, hour: a.hour, methodStart: a.methodStart }); return state(); },
    on: (n, f) => { (on[n] ||= []).push(f); }
  };

  const back = comeBack(), standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const late = () => get('connected', false) && isDue(new Date(), cfg());
  const auto = () => run().then(id => push('new-report', id)).catch(() => {});
  function check() { // o iPhone não deixa uma app web trabalhar fechada: a análise em atraso é feita ao abrir
    if (running || !late()) return;
    if (token()) auto(); else if (!error) { error = { message: 'A análise desta semana está por fazer. Toca em Analisar agora.' }; push('state', state()); }
  }
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // voltou para trás a partir do Google
  addEventListener('load', () => {
    const inst = document.getElementById('install'), ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    if (ios && !standalone && !get('connected', false)) { inst.hidden = false; document.getElementById('setup').style.display = 'none'; document.getElementById('cfg').hidden = true; }
    document.getElementById('noclient').hidden = !!CFG.client_id;
    if (back) auto(); else check();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    // Versão nova: mostra-a logo, a não ser que haja uma análise a correr (nesse caso fica para a próxima abertura)
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!running) location.reload(); }, { once: true });
    if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
  });
})();
