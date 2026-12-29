const A = Analise, { nf, mmss, net } = A, $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const day = (s, o = { day: 'numeric', month: 'short' }) => new Date(s + 'T12:00').toLocaleDateString('pt-PT', o).replace('.', '');
const long = s => day(s, { day: 'numeric', month: 'long' }), r5 = x => Math.round(x / 5) * 5, sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + nf(Math.abs(x));
let st, shown, charts = [];

const tip = $('tip');
document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); tip.hidden = !t; if (t) { tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px'; } });
const redraw = () => charts.forEach(f => f());
new ResizeObserver(redraw).observe(document.body);
function chart(s, fn) { let last; const f = () => { const w = s.clientWidth; if (w && w !== last) { last = w; s.innerHTML = fn(w, s.height.baseVal.value); } }; charts.push(f); f(); }

function bars(d, get, neg) { return (w, h) => {
  const mx = Math.max(1, ...d.map(get)), mn = neg ? Math.max(...d.map(neg)) : 0, top = 22, bot = h - 26, k = (bot - top) / (mx + mn), z = top + mx * k, c = w / d.length, b = Math.min(44, c - 8);
  return d.map((x, i) => { const X = i * c + (c - b) / 2, a = get(x) * k, n = neg ? neg(x) * k : 0, r = Math.min(4, a), v = get(x);
    return `<path d="M${X} ${z}v${-(a - r)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${a - r}z" fill="var(--blue)"/><text x="${X + b / 2}" y="${z - a - 6}" text-anchor="middle">${neg && v ? '+' : ''}${c < 52 && v > 999 ? nf(v / 1000, 1) + 'k' : nf(v)}</text>${n ? `<rect x="${X}" y="${z + 2}" width="${b}" height="${Math.max(0, n - 2)}" rx="3" fill="light-dark(#e8730c,#ff9a3d)"/>` : ''}<text x="${X + b / 2}" y="${h - 6}" text-anchor="middle" style="fill:var(--mut)">${day(x.d)}</text><rect x="${i * c}" y="0" width="${c}" height="${h}" fill="transparent" data-tip="${day(x.d, { weekday: 'long', day: 'numeric', month: 'long' })}\n${nf(x.views)} visualizações\n${x.gain} ganhos, ${x.lost} perdidos"/>`; }).join('') + `<path d="M0 ${z + .5}H${w}" stroke="var(--line)"/>`; }; }

function retention(v, avg) { return (w, h) => {
  const mx = Math.max(120, ...v.ret), L = 40, W = w - L - 4, y = p => 8 + (h - 34) * (1 - p / mx), x = i => L + W * Math.min(i * 4, 99) / 99, P = a => a.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p).toFixed(1)).join('');
  return [0, 50, 100].map(p => `<path d="M${L} ${y(p)}H${w}" stroke="var(--line)"/><text x="0" y="${y(p) + 4}" style="fill:var(--mut)">${p}%</text>`).join('') + (avg ? `<path d="${P(avg)}" fill="none" stroke="var(--mut)" stroke-width="2" opacity=".6"/>` : '') + `<path d="${P(v.ret)}" fill="none" stroke="var(--blue)" stroke-width="3" stroke-linejoin="round"/>` + [0, 12.5, 25].map((i, j) => `<text x="${x(i)}" y="${h - 4}" text-anchor="${['start', 'middle', 'end'][j]}" style="fill:var(--mut)">${mmss(v.dur * i / 25)}</text>`).join('') + v.ret.map((p, i) => `<rect x="${x(i) - W / 50}" y="0" width="${W / 25}" height="${h - 20}" fill="transparent" data-tip="${mmss(v.dur * Math.min(i * 4, 99) / 100)}\nEste vídeo: ${p}%${avg ? '\nO teu normal: ' + nf(avg[i]) + '%' : ''}"/>`).join(''); }; }

function fan(d, f) { const act = []; let c = d.subs - d.days.reduce((a, x) => a + net(x), 0); for (const x of d.days) act.push(c += net(x)); const past = act.slice(-28), first = d.days.slice(-28)[0].d, H = A.HORIZON;
  return (w, h) => { const n = Math.max(1, past.length - 1), top = Math.max(d.subs + f.high, ...past), bot = Math.min(d.subs + f.low, ...past), base = bot < top * .6 ? Math.min(0, bot) : bot - (top - bot) * .15, R = w < 560 ? 64 : 160, x = i => 2 + (w - R - 4) * i / (n + H), y = v => 14 + (h - 44) * (1 - (v - base) / (top - base || 1)), X = x(n), Z = x(n + H), T = d.subs;
    const step = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 50000, 100000].find(s => (top - base) / s <= 4) || 1e6, grid = []; for (let v = Math.ceil(base / step) * step; v < top; v += step) if (v > base) grid.push(v);
    let ly = -99; const labs = [[T + f.high, 'se correr bem'], [T + f.mid, 'ao ritmo atual'], [T + f.low, 'se abrandar']].map(([v, t]) => { ly = Math.max(ly + 17, y(v) + 5); return `<text x="${Z + 8}" y="${ly}">${nf(r5(v))}${w < 560 ? '' : ' ' + t}</text>`; }).join('');
    return grid.map(v => `<path d="M0 ${y(v)}H${Z}" stroke="#fff" opacity=".18"/><text x="0" y="${y(v) - 5}" opacity=".8">${nf(v)}</text>`).join('') + `<path d="M0 ${h - 30}H${Z}" stroke="#fff" opacity=".5"/><path d="M${X} ${y(T)}L${Z} ${y(T + f.high)}V${y(T + f.low)}Z" fill="#ffd21f" opacity=".3"/><path d="M${X} ${y(T)}L${Z} ${y(T + f.mid)}" stroke="#ffd21f" stroke-width="4" stroke-linecap="round"/><path d="${past.map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v)).join('')}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="${X}" cy="${y(T)}" r="6" fill="#fff"/><text x="${X - 2}" y="${y(T) - 14}" text-anchor="end">${nf(T)} hoje</text>${labs}<text x="0" y="${h - 6}">${day(first)}</text><text x="${Z}" y="${h - 6}" text-anchor="end">${day(A.addDays(d.end, H))}</text>`; }; }

function render(d) {
  charts = []; const ms = st.cfg.methodStart, f = A.forecast(d, ms), w = A.week(d), ref = A.reference(d);
  $('ch').textContent = d.channel; $('heroBody').hidden = $('main').hidden = false;
  $('h1').textContent = !f ? 'Ainda faltam dias para fazer uma previsão' : f.mid < 0 ? `A este ritmo perdes cerca de ${nf(r5(-f.mid))} subscritores nos próximos 30 dias` : `A este ritmo ganhas cerca de ${nf(r5(f.mid))} subscritores nos próximos 30 dias`;
  $('figs').innerHTML = [[nf(d.subs), 'subscritores hoje'], [sg(w.now.net), 'na última semana com dados'], f ? [nf(r5(f.low)) + ' a ' + nf(r5(f.high)), 'em 30 dias, intervalo provável'] : ['–', 'previsão a 30 dias']].map(x => `<div><b class="big">${x[0]}</b><span>${x[1]}</span></div>`).join('');
  $('fan').innerHTML = ''; $('fan').style.display = f ? '' : 'none'; if (f) chart($('fan'), fan(d, f));
  $('fn').textContent = f ? `Conta feita com ${f.days} dias, desde ${long(f.from)}: média de ${nf(f.perDay, 1)} subscritores por dia, já sem os que saíram.${f.days < 14 ? ' É pouco tempo, por isso o intervalo é largo.' : ''} Sem o melhor dia (${day(f.best.d)}, ${sg(net(f.best))}) a previsão seria ${nf(r5(f.withoutBest))}. Só vale se continuares a publicar ao mesmo ritmo${d.scheduledUntil ? `; os vídeos agendados acabam a ${long(d.scheduledUntil)}` : ', e neste momento não tens vídeos agendados'}.` : 'São precisos pelo menos 3 dias de dados desde a data em que começaste o método atual. Podes mudar essa data nas Definições.';
  const cmp = (a, b) => b ? `${a >= b ? 'mais' : 'menos'} ${nf(Math.abs(a / b - 1) * 100)}%` : 'sem comparação';
  $('wk').textContent = `${nf(w.now.views)} visualizações e ${sg(w.now.net)} subscritores de ${day(w.days[0].d)} a ${day(w.days.at(-1).d)}. ${w.before ? `Face à semana anterior, ${cmp(w.now.views, w.before.views)} de visualizações; em subscritores passaste de ${sg(w.before.net)} para ${sg(w.now.net)}.` : 'Ainda não há uma semana anterior completa para comparar.'} O melhor dia foi ${day(w.best.d, { weekday: 'long', day: 'numeric' })}, com ${nf(w.best.views)} visualizações.`;
  chart($('dv'), bars(w.days, x => x.views)); chart($('ds'), bars(w.days, x => x.gain, x => x.lost));
  const wv = d.videos.filter(v => v.date >= w.days[0].d && v.date <= w.days.at(-1).d), en = w.now.views ? A.sum(w.days, 'engaged') / w.now.views * 100 : 0;
  $('facts').innerHTML = [[w.now.lost ? '−' + nf(w.now.lost) : '0', `subscritores cancelaram na semana, contra ${nf(w.now.gain)} que entraram.`], [nf(en) + '%', 'das visualizações passaram do primeiro instante.'], [nf(wv.length), wv.length === 1 ? 'vídeo publicado nesses 7 dias.' : 'vídeos publicados nesses 7 dias.']].map(x => `<li><b class="big">${x[0]}</b>${x[1]}</li>`).join('');

  const vs = d.videos.map(v => ({ ...v, o: A.diagnose(v, ref) })), fix = [];
  if (ref) {
    const g = ref.group.filter(v => !ms || v.date >= ms), G = g.length >= 3 ? g : ref.group, by = k => [...G].sort((a, b) => k(b) - k(a))[0], op = [...ref.group].sort((a, b) => A.engaged(b) - A.engaged(a))[0], cv = by(v => v.subs / v.views), pc = by(v => v.pct), c = {};
    for (const v of vs) if (!['ok', 'alcance', 'poucos'].includes(v.o[0].k)) c[v.o[0].k] = (c[v.o[0].k] || 0) + 1;
    const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    if (top) fix.push([A.FAULTS[top[0]], `É o problema principal em ${top[1]} dos ${vs.length} vídeos. ${vs.filter(v => v.o[0].k === top[0]).sort((a, b) => b.o[0].s - a.o[0].s)[0].o[0].d}`]);
    fix.push(['Copia a melhor abertura', `“${E(op.t)}”: ${nf(A.engaged(op))}% passaram do primeiro instante. O teu normal é ${nf(ref.eng)}%.`]);
    fix.push(['Repete o que converte', `“${E(cv.t)}” deu ${cv.subs} subscritores em ${nf(cv.views)} visualizações. “${E(pc.t)}” foi o que melhor prendeu as pessoas (${nf(pc.pct)}% visto).`]);
  }
  if (f && f.halfLoss - f.mid >= 5) fix.push(['Segura quem subscreve', `Se metade dos que saem ficasse, a previsão a 30 dias passava de ${nf(r5(f.mid))} para ${nf(r5(f.halfLoss))}. Faz séries com a mesma promessa.`]);
  $('fix').innerHTML = fix.map(x => `<li><h3>${x[0]}</h3>${x[1]}</li>`).join('') || '<li>Ainda não há vídeos que cheguem para tirar conclusões.</li>';

  const gr = A.growth(d, ms); $('gv').textContent = gr.verdict; $('gn').textContent = gr.note;
  $('gr').innerHTML = gr.reasons.map(r => `<li><div><h3>${E(r.t)}</h3><p>${E(r.why)}</p><p><b>O que fazer:</b> ${E(r.how)}</p></div>${r.gain ? `<div class="gain"><b class="big">+${nf(r.gain)}</b>subscritores em 30 dias, estimativa</div>` : ''}</li>`).join('') || '<li><p>Ainda não há dados que cheguem para apontar um travão.</p></li>';
  const opts = [...d.videos].sort((a, b) => b.date.localeCompare(a.date)), ca = $('ca'), cb = $('cb');
  ca.innerHTML = cb.innerHTML = opts.map(v => `<option value="${E(v.id)}">${E(v.t)} (${nf(v.views)}, ${day(v.date)})</option>`).join('');
  const sh = opts.filter(v => !v.long && v.views >= 200 && (!ms || v.date >= ms)), pool = (sh.length >= 2 ? sh : opts).slice().sort((a, b) => a.views - b.views);
  if (pool.length > 1) { ca.value = pool[0].id; cb.value = pool.at(-1).id; }
  const cmpv = () => { const a = d.videos.find(v => v.id === ca.value), b = d.videos.find(v => v.id === cb.value); if (!a || !b || a === b) { $('cr').textContent = a ? 'Escolhe dois vídeos diferentes.' : 'Ainda não há vídeos para comparar.'; return; }
    const c = A.compare(a, b, d); $('cr').innerHTML = `<h3>${c.close ? 'Ficaram quase iguais' : `“${E(c.worse.t)}” rendeu menos`}</h3><p>${E(c.summary)}</p>${c.reasons.length ? `<ul>${c.reasons.map(r => `<li>${E(r.w)}</li>`).join('')}</ul>` : ''}<p><b>O que fazer:</b> ${E(c.todo)}</p>${c.caution ? `<p class="note">${E(c.caution)}</p>` : ''}`; };
  ca.onchange = cb.onchange = cmpv; cmpv();

  let fil = 'todos', ord = 'date'; const ks = Object.keys(A.FAULTS).filter(k => vs.some(v => v.o[0].k === k));
  $('ctl').innerHTML = ['todos', ...ks].map(k => `<button data-k="${k}" aria-pressed="${k === fil}">${k === 'todos' ? 'Todos' : A.FAULTS[k]} ${k === 'todos' ? vs.length : vs.filter(v => v.o[0].k === k).length}</button>`).join('') + '<select id="ord" aria-label="Ordenar"><option value="date">Mais recentes</option><option value="views">Mais vistos</option><option value="subs">Mais subscritores</option><option value="sev">Pior primeiro</option></select>';
  const val = v => ord === 'sev' ? v.o[0].s : v[ord];
  const list = () => { $('list').innerHTML = vs.filter(v => fil === 'todos' || v.o[0].k === fil).sort((x, y) => val(x) < val(y) ? 1 : val(x) > val(y) ? -1 : y.views - x.views).map(v => `<details data-i="${vs.indexOf(v)}"><summary><span><b>${E(v.t)}</b><span class="f">${A.FAULTS[v.o[0].k]}, ${day(v.date)}</span></span><span class="n">${nf(v.views)}<small>visualiz.</small></span><span class="n s">${sg(v.subs)}<small>subs</small></span></summary><div class="body"></div></details>`).join(''); };
  $('ctl').onclick = e => { const k = e.target.dataset.k; if (!k) return; fil = k; for (const b of $('ctl').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === k); list(); };
  $('ord').onchange = e => { ord = e.target.value; list(); };
  open_ = (t, b, v) => { b.innerHTML = `<div><h3>O que falha</h3><ul>${v.o.map(x => `<li>${x.w}</li>`).join('')}</ul><h3 style="margin-top:14px">O que fazer</h3><ul>${v.o.slice(0, 2).map(x => `<li>${x.d}</li>`).join('')}</ul></div><div>${v.ret ? `<h3>Quem ainda está a ver, segundo a segundo</h3><svg height="190"></svg><p class="note">Azul: este vídeo.${ref?.ret ? ' Cinzento: o teu normal.' : ''} Acima de 100% há quem veja mais do que uma vez.</p>` : v.views >= 50 ? '<p class="note">O YouTube ainda não tem a curva de retenção deste vídeo.</p>' : ''}<div class="kv"><span><b>${nf(A.engaged(v))}%</b> passaram do início</span><span><b>${nf(v.pct)}%</b> visto em média</span><span><b>${mmss(v.avg)}</b> de ${mmss(v.dur)}</span><span><b>${nf(v.likes)}</b> gostos</span><span><b>${nf(v.com)}</b> comentários</span><a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank">Ver no YouTube</a></div></div>`; const s = b.querySelector('svg'); if (s) chart(s, retention(v, ref?.ret)); };
  vids = vs; list();
}
let open_, vids = [];
$('list').addEventListener('toggle', e => { const t = e.target, b = t.querySelector?.('.body'); if (b && t.open && !b.innerHTML) open_(t, b, vids[t.dataset.i]); }, true);

const msg = t => { $('msg').hidden = !t; $('msg').textContent = t || ''; };
function apply(s) {
  st = s; $('run').hidden = !s.connected; $('run').disabled = s.running; $('run').textContent = s.running ? 'A analisar…' : 'Analisar agora';
  $('setup').hidden = s.connected; $('cok').textContent = s.hasClient ? 'Ficheiro guardado.' : ''; $('login').disabled = !s.hasClient;
  $('hist').hidden = !s.reports.length; $('hist').innerHTML = s.reports.map(r => `<option value="${r}">Análise de ${day(r, { day: 'numeric', month: 'long', year: 'numeric' })}</option>`).join(''); if (shown) $('hist').value = shown;
  $('hist').disabled = !s.connected;
  if (!s.reports.length || !s.connected) { shown = null; $('ch').textContent = 'Stats do canal'; $('heroBody').hidden = false; $('h1').textContent = s.connected ? 'Conta ligada. Falta fazer a primeira análise.' : 'Todas as semanas, o que falhou e quanto vais crescer'; $('figs').innerHTML = ''; $('fan').style.display = 'none'; $('fn').textContent = ''; $('main').hidden = true; }
  if (s.error) msg(s.error.message); else if (!s.running) msg('');
  $('logout').hidden = !s.connected; $('ver').textContent = `Versão ${s.version}. Próxima análise: ${new Date(s.next).toLocaleString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`;
}
async function open(id) { const d = await stats.report(id); shown = id; $('hist').value = id; render(d); scrollTo(0, 0); }
const guard = f => async () => { try { await f(); } catch (e) { msg(e.message); } };
const analyse = guard(async () => { const id = await stats.run(); apply(await stats.state()); await open(id); });
$('run').onclick = analyse;
$('hist').onchange = guard(() => open($('hist').value));
$('client').onclick = guard(async () => apply(await stats.client()));
$('login').onclick = guard(async () => { $('login').disabled = true; msg('Continua no browser. Esta janela espera por ti.'); try { apply(await stats.login()); } finally { $('login').disabled = false; } await analyse(); });
$('logout').onclick = guard(async () => { apply(await stats.logout()); $('dlg').close(); });
$('sHour').innerHTML = [...Array(24).keys()].map(h => `<option value="${h}">${h}:00</option>`).join('');
$('cfg').onclick = () => { const c = st.cfg; $('sDay').value = c.weekday; $('sHour').value = c.hour; $('sMethod').value = c.methodStart || ''; $('sLogin').checked = c.openAtLogin; $('dlg').returnValue = ''; $('dlg').showModal(); };
$('dlg').addEventListener('close', guard(async () => { if ($('dlg').returnValue !== 'save') return; apply(await stats.settings({ weekday: +$('sDay').value, hour: +$('sHour').value, methodStart: $('sMethod').value || null, openAtLogin: $('sLogin').checked })); if (shown) await open(shown); }));
stats.on('state', apply); stats.on('progress', m => msg(m + '…')); stats.on('new-report', guard2);
function guard2(id) { guard(async () => { apply(await stats.state()); await open(id); })(); }
guard(async () => { apply(await stats.state()); if (st.connected && st.reports[0]) await open(st.reports[0]); })();
