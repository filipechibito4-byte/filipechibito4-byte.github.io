const A = Analise, { nf, mmss, net } = A, $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const day = (s, o = { day: 'numeric', month: 'short' }) => new Date(s + 'T12:00').toLocaleDateString('pt-PT', o).replace('.', '');
const long = s => day(s, { day: 'numeric', month: 'long' }), r5 = x => Math.round(x / 5) * 5, sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + nf(Math.abs(x));
let st, shown, charts = [];

const tip = $('tip');
const point = e => { const t = e.target.closest?.('[data-tip]'); tip.hidden = !t; if (t) { tip.textContent = t.dataset.tip; tip.style.left = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px'; } };
document.addEventListener('pointermove', point); document.addEventListener('pointerdown', point);
const redraw = () => charts.forEach(f => f());
new ResizeObserver(redraw).observe(document.body);
function chart(s, fn) { let last; const f = () => { const w = s.clientWidth; if (w && w !== last) { last = w; s.innerHTML = fn(w, s.height.baseVal.value); } }; charts.push(f); f(); }

function bars(d, get, neg, suf = '') { return (w, h) => {
  const mx = Math.max(1, ...d.map(get)), mn = neg ? Math.max(...d.map(neg)) : 0, top = 22, bot = h - 26, k = (bot - top) / (mx + mn), z = top + mx * k, c = w / d.length, b = Math.min(44, c - 8);
  return d.map((x, i) => { const X = i * c + (c - b) / 2, a = get(x) * k, n = neg ? neg(x) * k : 0, r = Math.min(4, a), v = get(x);
    return `<path d="M${X} ${z}v${-(a - r)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${a - r}z" fill="var(--blue)"/><text x="${X + b / 2}" y="${z - a - 6}" text-anchor="middle">${neg && v ? '+' : ''}${c < 52 && v > 999 ? nf(v / 1000, 1) + 'k' : nf(v) + suf}</text>${n ? `<rect x="${X}" y="${z + 2}" width="${b}" height="${Math.max(0, n - 2)}" rx="3" fill="var(--bad)"/>` : ''}<text x="${X + b / 2}" y="${h - 6}" text-anchor="middle" style="fill:var(--mut)">${day(x.d)}</text><rect x="${i * c}" y="0" width="${c}" height="${h}" fill="transparent" data-tip="${day(x.d, { weekday: 'long', day: 'numeric', month: 'long' })}\n${nf(x.views)} visualizações\n${x.gain} ganhos, ${x.lost} perdidos"/>`; }).join('') + `<path d="M0 ${z + .5}H${w}" stroke="var(--line)"/>`; }; }

// A curva de um vídeo. avg: cinzento, o normal. other: segunda curva a azul (a primeira passa a laranja). zone: trecho a destacar.
function retention(v, avg, { zone, other } = {}) { return (w, h) => {
  const mx = Math.max(110, ...v.ret, ...(other?.ret || [])), L = 40, W = w - L - 4, y = p => 20 + (h - 46) * (1 - p / mx), x = i => L + W * Math.min(i * 4, 99) / 99, P = a => a.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p).toFixed(1)).join('');
  const main = zone || other ? 'var(--bad)' : 'var(--blue)', mid = zone ? (x(zone.i) + x(zone.j)) / 2 : 0, left = mid < L + 90;
  return (zone ? `<rect x="${x(zone.i)}" y="20" width="${x(zone.j) - x(zone.i)}" height="${h - 46}" fill="var(--bad)" opacity=".16"/><text x="${left ? x(zone.i) : mid}" y="12" text-anchor="${left ? 'start' : mid > w - 90 ? 'end' : 'middle'}" style="fill:var(--badt)">${zone.label}</text>` : '')
    + [0, 50, 100].map(p => `<path d="M${L} ${y(p)}H${w}" stroke="var(--line)"/><text x="0" y="${y(p) + 4}" style="fill:var(--mut)">${p}%</text>`).join('') + (avg ? `<path d="${P(avg)}" fill="none" stroke="var(--mut)" stroke-width="2" stroke-dasharray="5 4"/>` : '') + (other ? `<path d="${P(other.ret)}" fill="none" stroke="var(--blue)" stroke-width="3" stroke-linejoin="round"/>` : '') + `<path d="${P(v.ret)}" fill="none" stroke="${main}" stroke-width="3" stroke-linejoin="round"/>`
    + (zone ? [zone.i, zone.j].map(i => `<circle cx="${x(i)}" cy="${y(v.ret[i])}" r="5" fill="${main}" stroke="var(--bg)" stroke-width="2"/>`).join('') : '')
    + [0, 12.5, 25].map((i, j) => `<text x="${x(i)}" y="${h - 4}" text-anchor="${['start', 'middle', 'end'][j]}" style="fill:var(--mut)">${other ? ['início', 'meio', 'fim'][j] : mmss(v.dur * i / 25)}</text>`).join('')
    + v.ret.map((p, i) => `<rect x="${x(i) - W / 50}" y="0" width="${W / 25}" height="${h - 20}" fill="transparent" data-tip="${other ? `${Math.min(i * 4, 99)}% do vídeo\nO que rendeu menos: ${nf(p)}%\nO outro: ${nf(other.ret[i])}%` : `${mmss(v.dur * Math.min(i * 4, 99) / 100)}\nEste vídeo: ${nf(p)}%${avg ? '\nO teu normal: ' + nf(avg[i]) + '%' : ''}`}"/>`).join(''); }; }
const zoneOf = z => z && { i: z.i, j: z.j, label: `Aqui cai ${nf(z.lost)} pontos (normal: ${nf(z.normal)})` };

// Barras horizontais em HTML: rows = [nome, valor, texto, classe]; mark desenha a linha do normal.
const hbars = (rows, { max, mark } = {}) => { const m = max || Math.max(1e-9, mark || 0, ...rows.map(r => r[1])); return `<div class="hb">${rows.map(r => `<div><span class="l">${E(r[0])}</span><b>${E(r[2])}</b><span class="t"><i class="${r[3] || ''}" style="width:${Math.max(.8, Math.max(0, r[1]) / m * 100).toFixed(1)}%"></i>${mark ? `<u style="left:${(mark / m * 100).toFixed(1)}%"></u>` : ''}</span></div>`).join('')}</div>`; };
const proof = p => `<div class="pf"><h4>${p.bad ? '<em>Abaixo</em> ' : ''}${E(p.n)}</h4>${hbars([['Este vídeo', p.v, nf(p.v, p.d) + p.u, p.bad ? 'bad' : ''], ['O teu normal', p.ref, nf(p.ref, p.d) + p.u, 'mut']])}</div>`;
const person = (x, bad) => `<g transform="translate(${x} 0)" fill="${bad ? 'none' : 'var(--blue)'}" stroke="${bad ? 'var(--bad)' : 'none'}" stroke-width="2"${bad ? ' stroke-dasharray="3 2"' : ''}><circle cx="11" cy="8" r="6"/><path d="M2 34v-9a9 9 0 0 1 18 0v9z"/></g>`;
const dots = (n, t) => `<figure><svg viewBox="0 0 100 100" role="img" aria-label="${n} em cada 100">${[...Array(100).keys()].map(i => `<circle cx="${i % 10 * 10 + 5}" cy="${(i / 10 | 0) * 10 + 5}" r="3.6" fill="${i < n ? 'var(--blue)' : 'none'}" stroke="${i < n ? 'var(--blue)' : 'var(--bad)'}" stroke-width="1"/>`).join('')}</svg><figcaption><b>${n} em 100</b> ficam<br>${t}</figcaption></figure>`;
function viz(z) {
  if (z.type === 'pair') return hbars([[z.bad[0], z.bad[1], nf(z.bad[1], z.d || 0) + z.unit, 'bad'], [z.good[0], z.good[1], nf(z.good[1], z.d || 0) + z.unit]]);
  if (z.type === 'dots') return `<div class="dots">${dots(Math.round(z.stay), 'num vídeo normal teu')}${dots(Math.round(z.best), 'nos teus melhores arranques')}</div>`;
  if (z.type === 'people') { const o = Math.min(10, z.out); return `<svg class="ppl" viewBox="0 0 260 38" role="img" aria-label="${o} em cada 10 saem">${[...Array(10).keys()].map(i => person(i * 26, i >= 10 - o)).join('')}</svg><p class="cap">De cada 10 que entram, cerca de <b>${o}</b> ${o === 1 ? 'sai' : 'saem'} (a tracejado).</p>`; }
  if (z.type === 'share') return `<div class="share"><i style="flex:${z.pct}">${nf(z.pct)}%</i><i class="mut" style="flex:${100 - z.pct}">${nf(100 - z.pct)}%</i></div><p class="cap"><b>${nf(z.few)}</b> ${z.few === 1 ? 'vídeo' : 'vídeos'} à esquerda, os outros <b>${nf(z.rest)}</b> à direita.</p>`;
  return '<svg class="cv" height="190"></svg><p class="cap">A curva do teu vídeo normal. A zona marcada é onde sai mais gente.</p>';
}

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
  chart($('de'), bars(w.days, x => x.views ? x.engaged / x.views * 100 : 0, null, '%')); chart($('dp'), bars(w.days, x => d.videos.filter(v => v.date === x.d).length));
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
  $('gr').innerHTML = gr.reasons.map(r => `<li><div><h3>${E(r.t)}</h3><p>${E(r.why)}</p><p><b>O que fazer:</b> ${E(r.how)}</p>${r.gain ? `<p class="gain"><b class="big">+${nf(r.gain)}</b> subscritores em 30 dias, estimativa</p>` : ''}</div><div class="vz">${r.viz ? viz(r.viz) : ''}</div></li>`).join('') || '<li><p>Ainda não há dados que cheguem para apontar um travão.</p></li>';
  gr.reasons.forEach((r, i) => { if (r.viz?.type === 'curve') chart($('gr').children[i].querySelector('.cv'), retention({ ret: r.viz.ret, dur: r.viz.dur }, null, { zone: { i: r.viz.i, j: r.viz.j, label: `Aqui cai ${nf(r.viz.ret[r.viz.i] - r.viz.ret[r.viz.j])} pontos` } })); });

  // Vídeos que prejudicam: a lista toda, e depois a prova de cada um.
  const H = A.harm(d, ms), card = (o, n) => `<article class="hurt"><header><span class="tag">${E(o.title)}</span><h3>${n ? n + '. ' : ''}${E(o.v.t)}</h3><p>${E(o.impact)}</p></header><div class="two"><div><h4>Porquê</h4><ul>${o.why.map(x => `<li>${E(x)}</li>`).join('')}</ul><h4>O que fazer</h4><p>${E(o.todo)}</p>${o.v.ret ? '<h4>Onde as pessoas saem</h4><svg class="cv" height="200"></svg><p class="cap">Laranja: este vídeo. Tracejado: o teu normal.</p>' : ''}</div><div><h4>A prova, ao lado do teu normal</h4>${o.proofs.map(proof).join('')}</div></div></article>`;
  const curve = (el, o) => { const s = el?.querySelector('.cv'); if (s) chart(s, retention(o.v, H.ref.ret, { zone: zoneOf(o.drop) || { i: 0, j: 0, label: '' } })); };
  if (H) {
    $('hv').textContent = H.bad.length ? `${H.bad.length === 1 ? 'Este vídeo ficou' : `Estes ${nf(H.bad.length)} vídeos ficaram`} abaixo do teu normal${H.lost ? ` e, juntos, fizeram menos ${nf(H.lost)} visualizações do que vídeos normais teus` : ''}. Só entram Shorts com pelo menos 2 dias de dados.` : 'Nenhum vídeo com pelo menos 2 dias de dados fica claramente abaixo do teu normal.';
    $('rank').innerHTML = `<h3>Visualizações de cada Short</h3>${hbars(H.rank.slice(0, 14).concat(H.rank.slice(14).filter(r => r.bad)).map(r => [r.v.t, r.v.views, nf(r.v.views), r.bad ? 'bad' : '']), { mark: H.normal })}<p class="cap">Laranja: os que te prejudicam. A linha vertical é o teu vídeo normal, ${nf(H.normal)} visualizações.</p>`;
    $('bad').innerHTML = H.bad.map((o, i) => card(o, i + 1)).join(''); H.bad.forEach((o, i) => curve($('bad').children[i], o));
    $('good').innerHTML = H.good.map(o => `<article><h3>${E(o.v.t)}</h3>${o.why.map(x => `<p>${E(x)}</p>`).join('')}${o.proofs.filter(p => p.v >= p.ref).slice(0, 2).map(proof).join('')}</article>`).join('') || '<p>Ainda nenhum vídeo se destaca do teu normal.</p>';
    $('worst').innerHTML = H.bad.length ? card(H.bad[0]) + '<button class="main" data-go="travoes">Ver todos os travões</button>' : `<p>${E($('hv').textContent)}</p>`; if (H.bad.length) curve($('worst'), H.bad[0]);
  } else { $('hv').textContent = $('worst').textContent = 'São precisos pelo menos 4 Shorts com 50 visualizações para saber qual é o teu normal.'; $('rank').innerHTML = $('bad').innerHTML = $('good').innerHTML = ''; }

  const opts = [...d.videos].sort((a, b) => b.date.localeCompare(a.date)), ca = $('ca'), cb = $('cb');
  ca.innerHTML = cb.innerHTML = opts.map(v => `<option value="${E(v.id)}">${E(v.t)} (${nf(v.views)}, ${day(v.date)})</option>`).join('');
  const sh = opts.filter(v => !v.long && v.views >= 200 && (!ms || v.date >= ms)), pool = (sh.length >= 2 ? sh : opts).slice().sort((a, b) => a.views - b.views);
  if (pool.length > 1) { ca.value = pool[0].id; cb.value = pool.at(-1).id; }
  const cmpv = () => { const a = d.videos.find(v => v.id === ca.value), b = d.videos.find(v => v.id === cb.value); if (!a || !b || a === b) { $('cr').textContent = a ? 'Escolhe dois vídeos diferentes.' : 'Ainda não há vídeos para comparar.'; return; }
    const c = A.compare(a, b, d), x = c.worse, y = c.better, per = (v, k) => v.views ? v[k] / v.views : 0, two = x.ret && y.ret;
    const m = [['Visualizações', x.views, y.views, 0, ''], ['Passaram do arranque', A.engaged(x), A.engaged(y), 0, '%'], ['Visto em média', x.pct, y.pct, 0, '%'], ['Subscritores por 1000', per(x, 'subs') * 1000, per(y, 'subs') * 1000, 1, ''], ['Gostos por 100', per(x, 'likes') * 100, per(y, 'likes') * 100, 1, '']];
    $('cr').innerHTML = `<h3>${c.close ? 'Ficaram quase iguais' : `“${E(x.t)}” rendeu menos`}</h3><p>${E(c.summary)}</p><p class="key"><span><i class="bad"></i>${E(x.t)}</span><span><i></i>${E(y.t)}</span></p><div class="two"><div>${c.reasons.length ? `<h4>O que os separou</h4><ul>${c.reasons.map(r => `<li>${E(r.w)}</li>`).join('')}</ul>` : ''}<h4>O que fazer</h4><p>${E(c.todo)}</p>${two ? '<h4>Quem ainda está a ver, do início ao fim</h4><svg class="cv" height="210"></svg>' : ''}</div><div>${m.map(([n, p, q, dd, u]) => `<div class="pf"><h4>${n}</h4>${hbars([['O que rendeu menos', p, nf(p, dd) + u, 'bad'], ['O outro', q, nf(q, dd) + u]])}</div>`).join('')}</div></div>${c.caution ? `<p class="note">${E(c.caution)}</p>` : ''}`;
    if (two) chart($('cr').querySelector('.cv'), retention(x, null, { other: y })); };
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

const TABS = ['resumo', 'semana', 'travoes', 'videos', 'comparar'];
function tab(t, focus) {
  for (const k of TABS) { const b = $('tab-' + k), on = k === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('p-' + k).hidden = !on; if (on && focus) b.focus({ preventScroll: true }); }
  document.body.dataset.tab = t; tip.hidden = true; redraw(); scrollTo(0, 0);
}
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) tab(b.dataset.t); };
$('tabs').onkeydown = e => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); tab(TABS[(TABS.indexOf(document.body.dataset.tab) + n + TABS.length) % TABS.length], true); } };
$('main').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) tab(g.dataset.go); });

const msg = t => { $('msg').hidden = !t; $('msg').textContent = t || ''; };
function apply(s) {
  st = s; $('run').hidden = !s.connected; $('run').disabled = s.running; $('run').textContent = s.running ? 'A analisar…' : 'Analisar agora';
  $('setup').hidden = s.connected; $('cok').textContent = s.hasClient ? 'Ficheiro guardado.' : ''; $('login').disabled = !s.hasClient;
  $('hist').hidden = !s.reports.length; $('hist').innerHTML = s.reports.map(r => `<option value="${r}">Análise de ${day(r, { day: 'numeric', month: 'long', year: 'numeric' })}</option>`).join(''); if (shown) $('hist').value = shown;
  $('hist').disabled = !s.connected;
  if (!s.reports.length || !s.connected) { shown = null; $('tabs').hidden = true; delete document.body.dataset.tab; $('ch').textContent = 'Stats do canal'; $('heroBody').hidden = false; $('h1').textContent = s.connected ? 'Conta ligada. Falta fazer a primeira análise.' : 'Todas as semanas, o que falhou e quanto vais crescer'; $('figs').innerHTML = ''; $('fan').style.display = 'none'; $('fn').textContent = ''; $('main').hidden = true; }
  if (s.error) msg(s.error.message); else if (!s.running) msg('');
  $('logout').hidden = !s.connected; $('ver').textContent = `Versão ${s.version}. Próxima análise: ${new Date(s.next).toLocaleString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`;
}
async function open(id) { const d = await stats.report(id); shown = id; $('hist').value = id; $('tabs').hidden = false; render(d); tab(document.body.dataset.tab || 'resumo'); }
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
