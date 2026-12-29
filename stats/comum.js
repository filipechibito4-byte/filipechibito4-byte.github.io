// Criado por iphone/construir.js a partir de lib/
const lib = (() => { const M = {
"./analise": (module, exports, require) => {
// Toda a análise: funções puras, usadas pela janela e pelos testes.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Analise = make(); })(this, () => {
  const median = a => { if (!a.length) return null; a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const sum = (a, k) => a.reduce((t, x) => t + x[k], 0);
  const net = x => x.gain - x.lost;
  const mmss = s => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
  const nf = (x, d = 0) => x.toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' });
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  // t de Student, intervalo de 80%, por graus de liberdade
  const T80 = [0, 3.08, 1.89, 1.64, 1.53, 1.48, 1.44, 1.41, 1.40, 1.38, 1.37, 1.36, 1.36, 1.35, 1.35];
  const HORIZON = 30;

  function forecast(data, methodStart) {
    const w = data.days.filter(x => !methodStart || x.d >= methodStart).slice(-28);
    if (w.length < 3) return null;
    const n = w.map(net), m = n.reduce((a, b) => a + b, 0) / n.length;
    const sd = Math.sqrt(n.reduce((a, b) => a + (b - m) ** 2, 0) / (n.length - 1));
    const e = (T80[n.length - 1] || 1.31) * sd / Math.sqrt(n.length);
    const best = [...w].sort((a, b) => net(b) - net(a))[0];
    const gain = sum(w, 'gain'), lost = sum(w, 'lost');
    return { days: w.length, from: w[0].d, perDay: m, low: (m - e) * HORIZON, mid: m * HORIZON, high: (m + e) * HORIZON,
      best, withoutBest: (gain - lost - net(best)) / (w.length - 1) * HORIZON, halfLoss: (gain - lost / 2) / w.length * HORIZON };
  }

  function week(data) {
    const cur = data.days.slice(-7), prev = data.days.slice(-14, -7);
    const tot = a => ({ views: sum(a, 'views'), gain: sum(a, 'gain'), lost: sum(a, 'lost'), net: sum(a, 'gain') - sum(a, 'lost') });
    return { days: cur, now: tot(cur), before: prev.length === 7 ? tot(prev) : null, best: [...cur].sort((a, b) => b.views - a.views)[0] };
  }

  const engaged = v => v.views ? v.engaged / v.views * 100 : 0;
  function reference(data) {
    const shorts = data.videos.filter(v => !v.long);
    let g = shorts.filter(v => v.views >= 500);
    if (g.length < 4) g = shorts.filter(v => v.views >= 50);
    if (g.length < 4) return null;
    const r = g.filter(v => v.ret);
    return { group: g, eng: median(g.map(engaged)), pct: median(g.map(v => v.pct)), subs: median(g.map(v => v.subs / v.views * 1000)),
      ret: r.length >= 3 ? r[0].ret.map((_, i) => median(r.map(v => v.ret[i]))) : null };
  }

  const FAULTS = { gancho: 'Param logo no arranque', inicio: 'Perde gente no início', meio: 'Quebra a meio', subs: 'Veem mas não subscrevem', fim: 'Saem antes do fecho', alcance: 'Quase não foi mostrado', ok: 'Dentro ou acima do normal', poucos: 'Ainda sem comparação' };
  // ret tem 26 pontos: 0%, 4%, … 96% e 99% do vídeo
  function diagnose(v, ref) {
    const at = i => mmss(v.dur * Math.min(i * 4, 99) / 100), o = [];
    if (v.views < 50) return [{ k: 'alcance', s: 9, w: `Teve ${v.views} visualizações. Com tão poucas, as percentagens não dizem quase nada: o problema foi o alcance.`, d: v.long ? 'Se o teu público chega pelos Shorts, corta este vídeo em 2 ou 3 Shorts.' : 'Volta a publicar a ideia com outro primeiro plano e outro título, num dia com menos vídeos teus.' }];
    if (!ref) return [{ k: 'poucos', s: 0, w: 'O canal ainda não tem Shorts que cheguem para saber qual é o teu normal.', d: 'Continua a publicar: são precisos pelo menos 4 Shorts com 50 visualizações.' }];
    const e = engaged(v), k = v.subs / v.views * 1000;
    if (e < ref.eng * .95) o.push({ k: 'gancho', s: (ref.eng - e) / ref.eng * 1.5, w: `Só ${nf(e)}% das visualizações passaram do primeiro instante; o teu normal é ${nf(ref.eng)}%.`, d: 'Abre logo com a imagem mais absurda da história, já em movimento e com texto grande no ecrã. A explicação vem depois.' });
    if (v.ret && ref.ret) {
      const q = v.ret[6], rq = ref.ret[6];
      if (q < rq * .93) o.push({ k: 'inicio', s: (rq - q) / rq * 1.3, w: `Aos ${at(6)} restam ${nf(q)}% da audiência; o teu normal nesse ponto é ${nf(rq)}%.`, d: `Corta o que está entre ${at(2)} e ${at(6)}: a primeira reviravolta tem de chegar antes disso.` });
      let b = 0, bi = 7; for (let i = 7; i <= 20; i++) { const x = v.ret[i] - v.ret[i + 3]; if (x > b) { b = x; bi = i; } }
      if (b >= 9) o.push({ k: 'meio', s: b / v.ret[bi] * 1.1, w: `Entre ${at(bi)} e ${at(bi + 3)} a retenção cai ${nf(b)} pontos, a maior quebra depois do arranque.`, d: 'Vê esse trecho. Se é uma pausa ou uma explicação, encurta-o ou mete lá uma surpresa.' });
      const z = v.ret[24] - v.ret[25];
      if (z >= 10) o.push({ k: 'fim', s: z / v.ret[24] * .35, w: `Nos últimos segundos a retenção cai de ${nf(v.ret[24])}% para ${nf(v.ret[25])}%.`, d: 'Acaba na piada, sem despedida, e liga a última imagem à primeira para o vídeo voltar a rodar.' });
    } else if (v.pct < ref.pct * .93) o.push({ k: 'inicio', s: (ref.pct - v.pct) / ref.pct * 1.3, w: `Em média veem ${nf(v.pct)}% do vídeo; o teu normal é ${nf(ref.pct)}%.`, d: 'Encurta o vídeo e tira tudo o que não faz avançar a história.' });
    if (k < ref.subs * .75) o.push({ k: 'subs', s: (ref.subs - k) / ref.subs * .5, w: `Deu ${v.subs} ${v.subs === 1 ? 'subscritor' : 'subscritores'} em ${nf(v.views)} visualizações. Ao teu ritmo normal teria dado ${Math.max(1, Math.round(ref.subs * v.views / 1000))}.`, d: 'Anuncia no fim a próxima história da mesma série, em vez de pedires só um comentário.' });
    o.sort((a, b) => b.s - a.s);
    return o.length ? o : [{ k: 'ok', s: 0, w: 'Nada fica abaixo do teu normal.', d: 'Usa este como modelo e muda só uma coisa no próximo, para saberes o que resultou.' }];
  }

  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
  const plural = (n, um, varios) => `${nf(n)} ${n === 1 ? um : varios}`;
  // Porque é que o canal não cresce mais depressa. "gain" é uma estimativa de subscritores a mais em 30 dias, só para ordenar e dar escala.
  function growth(data, methodStart) {
    const ref = reference(data), W = week(data), f = forecast(data, methodStart), reasons = [];
    let days = data.days.filter(x => !methodStart || x.d >= methodStart).slice(-28); if (days.length < 3) days = data.days.slice(-7);
    const inW = data.videos.filter(v => !v.long && v.date >= days[0].d), k30 = HORIZON / days.length, views = sum(days, 'views'), gain = sum(days, 'gain'), lost = sum(days, 'lost');
    const now = W.now.net, was = W.before?.net;
    const verdict = was == null ? 'Ainda não há duas semanas completas para dizer se o canal acelerou ou abrandou.'
      : now > was ? `O crescimento não abrandou: passou de ${nf(was)} para ${nf(now)} subscritores por semana. Mesmo assim, há coisas a travá-lo.`
      : now === was ? `O crescimento está parado no mesmo ritmo: ${nf(now)} subscritores por semana.`
      : `O crescimento abrandou: passou de ${nf(was)} para ${nf(now)} subscritores por semana.`;
    if (W.before && now < was) {
      const c = x => x.views ? x.gain / x.views * 1000 : 0, dv = W.before.views ? 1 - W.now.views / W.before.views : 0, dc = c(W.before) ? 1 - c(W.now) / c(W.before) : 0, dl = W.now.lost - W.before.lost;
      const why = [dv >= .1 && `tiveste menos ${nf(dv * 100)}% de visualizações`, dc >= .1 && `cada 1000 visualizações deram menos ${nf(dc * 100)}% de subscritores`, dl > 0 && `saíram mais ${nf(dl)} pessoas`].filter(Boolean);
      if (why.length) reasons.push({ k: 'queda', t: 'O que mudou de uma semana para a outra', why: `Face à semana anterior, ${why.join(', ')}.`, how: dv >= dc ? 'Volta ao tipo de ideia que te deu mais visualizações na semana anterior.' : 'Compara os vídeos das duas semanas: os que deram subscritores prometiam mais histórias iguais?', gain: null, first: true, viz: { type: 'pair', unit: ' subs', bad: ['Esta semana', now], good: ['Semana anterior', was] } });
    }
    if (ref) {
      const g = ref.group.filter(v => v.date >= days[0].d), G = g.length >= 4 ? g : ref.group, conv = v => v.subs / v.views * 1000, n = Math.max(2, Math.round(G.length / 3));
      const all = sum(G, 'subs') / sum(G, 'views') * 1000, best = [...G].sort((a, b) => conv(b) - conv(a)).slice(0, n), top = sum(best, 'subs') / sum(best, 'views') * 1000;
      if (all >= 0 && top > all * 1.25) reasons.push({ k: 'subs', t: 'Muita gente vê e não subscreve', why: `Em média ganhas ${nf(all, 1)} subscritores por cada 1000 visualizações. Nos teus ${nf(n)} vídeos que melhor convertem ganhas ${nf(top, 1)}.`, how: 'Faz mais histórias do género desses vídeos e termina a anunciar a próxima, para haver uma razão para subscrever.', gain: views * k30 / 1000 * (top - all) / 2, ids: best.map(v => v.id), viz: { type: 'pair', d: 1, unit: ' por 1000', bad: ['A tua média', all], good: ['Os teus melhores', top] } });
      const eng = [...G].sort((a, b) => engaged(b) - engaged(a)), te = median(eng.slice(0, n).map(engaged)), me = median(G.map(engaged));
      if (me && te > me * 1.08) reasons.push({ k: 'gancho', t: 'Muita gente passa à frente no arranque', why: `Num vídeo normal teu, ${nf(100 - me)}% das visualizações não passam do primeiro instante. Nos teus melhores arranques são ${nf(100 - te)}%.`, how: 'Copia a abertura desses vídeos: a imagem mais estranha logo no primeiro segundo, já em movimento e com pouco texto.', gain: gain * k30 * (te / me - 1) / 2, ids: eng.slice(0, n).map(v => v.id), viz: { type: 'dots', stay: me, best: te } });
      if (ref.ret) { let b = 0, bi = 0; for (let i = 0; i <= 20; i++) { const x = ref.ret[i] - ref.ret[i + 3]; if (x > b) { b = x; bi = i; } }
        if (b >= 8) { const dur = median(G.map(v => v.dur)), at = i => mmss(dur * i * 4 / 100); reasons.push({ k: 'retencao', t: 'Há um ponto onde os teus vídeos perdem sempre gente', why: `Num vídeo normal teu, a audiência cai ${nf(b)} pontos entre ${at(bi)} e ${at(bi + 3)}. É a maior quebra, e repete-se de vídeo para vídeo.`, how: `Põe uma reviravolta antes de ${at(bi + 1)}, em vez de explicares a situação.`, gain: null, viz: { type: 'curve', ret: ref.ret, dur, i: bi, j: bi + 3 } }); } }
    }
    if (gain && lost / gain >= .15) reasons.push({ k: 'saidas', t: 'Parte dos que entram sai logo', why: `Desde ${days[0].d.slice(8)}/${days[0].d.slice(5, 7)} entraram ${nf(gain)} e saíram ${nf(lost)}: perdes ${nf(lost / gain * 10, 1)} em cada 10.`, how: 'Mantém o mesmo estilo e a mesma promessa em todos os vídeos. Quem subscreve por uma história e recebe outra coisa vai-se embora.', gain: lost * k30 / 2, viz: { type: 'people', out: Math.round(lost / gain * 10) } });
    if (inW.length >= 6) {
      const s = [...inW].sort((a, b) => b.views - a.views), t = Math.max(1, Math.round(s.length / 4)), share = sum(s.slice(0, t), 'views') / (sum(s, 'views') || 1);
      if (share >= .5) reasons.push({ k: 'alcance', t: 'Poucos vídeos fazem quase tudo', why: `${plural(t, 'vídeo trouxe', 'vídeos trouxeram')} ${nf(share * 100)}% das visualizações dos ${nf(s.length)} Shorts deste período. Os outros quase não foram mostrados.`, how: 'Faz variações dos que resultaram, em vez de uma ideia nova todos os dias.', gain: null, ids: s.slice(0, t).map(v => v.id), viz: { type: 'share', few: t, rest: s.length - t, pct: share * 100 } });
      // Só conta vídeos com pelo menos 2 dias de dados, para os recentes não parecerem fracos.
      const old = inW.filter(v => daysBetween(v.date, data.end) >= 2), per = {}; for (const v of inW) per[v.date] = (per[v.date] || 0) + 1;
      const m = median(Object.values(per)), many = old.filter(v => per[v.date] > m), few = old.filter(v => per[v.date] <= m);
      if (many.length >= 4 && few.length >= 4) { const a = median(many.map(v => v.views)), b = median(few.map(v => v.views)); if (a < b * .7) reasons.push({ k: 'ritmo', t: 'Nos dias com muitos vídeos, cada um rende menos', why: `Nos dias com mais de ${nf(m)} vídeos, um vídeo normal fez ${nf(a)} visualizações; nos outros dias fez ${nf(b)}.`, how: `Experimenta uma semana com ${nf(Math.max(1, Math.floor(m)))} por dia e compara.`, gain: null, viz: { type: 'pair', unit: ' visualiz.', bad: [`Mais de ${nf(m)} por dia`, a], good: [`Até ${nf(m)} por dia`, b] } }); }
    }
    for (const r of reasons) if (r.gain != null) { r.gain = Math.round(r.gain / 5) * 5; if (r.gain < 5) r.gain = null; }
    reasons.sort((a, b) => !!b.first - !!a.first || (b.gain || 0) - (a.gain || 0));
    return { verdict, reasons: reasons.map(({ first, ...r }) => r), note: `Contas feitas com ${days.length} dias e ${plural(inW.length, 'Short', 'Shorts')}.${days.length < 14 ? ' É pouco: trata isto como pistas, não como certezas.' : ''} Os ganhos são estimativas, partindo do princípio de que chegas a meio caminho dos teus melhores vídeos, e não se somam.${f ? '' : ' Ainda não há dias que cheguem para uma previsão.'}` };
  }

  // Os números de um vídeo ao lado do normal do canal. "bad" quando fica claramente abaixo.
  const proofs = (v, ref, normal) => [['Visualizações', v.views, normal, 0, ''], ['Passaram do arranque', engaged(v), ref.eng, 0, '%'], ['Visto em média', v.pct, ref.pct, 0, '%'], ['Subscritores por 1000', v.views ? v.subs / v.views * 1000 : 0, ref.subs, 1, '']]
    .map(([n, a, b, d, u]) => ({ n, v: a, ref: b, d, u, bad: a < b * .85 })).slice(0, v.views < 50 ? 1 : 4); // com tão poucas visualizações, as percentagens enganam
  // Que vídeos puxam o canal para baixo, com a prova, e quais puxam para cima. null se ainda não há Shorts que cheguem.
  function harm(data, methodStart) {
    const ref = reference(data); if (!ref) return null;
    const inP = data.videos.filter(v => !v.long && (!methodStart || v.date >= methodStart)), old = inP.filter(v => daysBetween(v.date, data.end) >= 2);
    const pool = old.length >= 4 ? old : inP.length >= 4 ? inP : data.videos.filter(v => !v.long); if (pool.length < 4) return null;
    const normal = median(pool.map(v => v.views)), rel = (a, b) => b > 0 ? a / b - 1 : 0;
    const all = pool.map(v => ({ v, x: Math.min(1.5, rel(v.views, normal)) + (v.views >= 50 ? .7 * rel(engaged(v), ref.eng) + .5 * rel(v.pct, ref.pct) : 0) })).sort((a, b) => a.x - b.x);
    const drop = v => { if (!v.ret || !ref.ret) return null; let b = 0, i = 0; for (let k = 0; k <= 22; k++) { const g = (v.ret[k] - v.ret[k + 3]) - (ref.ret[k] - ref.ret[k + 3]); if (g > b) { b = g; i = k; } } return b >= 4 ? { i, j: i + 3, lost: v.ret[i] - v.ret[i + 3], normal: ref.ret[i] - ref.ret[i + 3] } : null; };
    // Primeiro os que têm números que cheguem para explicar a causa; depois os que quase não foram mostrados.
    const low = all.filter(o => o.x < -.15), bad = [...low.filter(o => o.v.views >= 50), ...low.filter(o => o.v.views < 50)].slice(0, 4).map(({ v }) => {
      const c = diagnose(v, ref).filter(o => o.k !== 'ok'), less = Math.round(normal - v.views);
      const main = c[0] || { k: 'alcance', w: 'Quem o viu reagiu como nos outros vídeos. O YouTube é que o mostrou a menos gente, e isso costuma vir do tema ou do momento.', d: 'Repete a ideia com outra abertura e outro título antes de desistires dela.' };
      return { v, title: FAULTS[main.k], less, impact: less > 0 ? `Fez ${nf(v.views)} visualizações, menos ${nf(less)} do que um vídeo normal teu (${nf(normal)}).` : `Fez ${nf(v.views)} visualizações, dentro do normal, mas prendeu menos gente do que costumas prender.`, why: (c.length ? c : [main]).slice(0, 3).map(o => o.w), todo: main.d, proofs: proofs(v, ref, normal), drop: drop(v) };
    });
    const good = [...all].reverse().filter(o => o.x > .15).slice(0, 3).map(({ v }) => {
      const p = proofs(v, ref, normal), up = p.filter(q => q.ref > 0 && q.v >= q.ref * 1.1).sort((a, b) => b.v / b.ref - a.v / a.ref).slice(0, 2);
      return { v, why: up.map(q => `${q.n}: ${nf(q.v, q.d)}${q.u}, o normal é ${nf(q.ref, q.d)}${q.u}.`), proofs: p };
    });
    return { normal, bad, good, ref, rank: [...pool].sort((a, b) => b.views - a.views).map(v => ({ v, bad: bad.some(o => o.v === v) })), skipped: inP.length - (pool === old ? old.length : inP.length), lost: bad.reduce((t, o) => t + Math.max(0, o.less), 0) };
  }

  // Porque é que um vídeo rendeu menos do que outro. Só usa o que os números mostram; o tema fica como hipótese.
  function compare(a, b, data) {
    if (a.views > b.views) [a, b] = [b, a];
    const r = [], add = (k, s, w, d) => r.push({ k, s, w, d }), age = v => Math.max(1, daysBetween(v.date, data.end) + 1), per = v => data.videos.filter(x => x.date === v.date).length;
    const ea = engaged(a), eb = engaged(b), ca = a.subs / (a.views || 1) * 1000, cb = b.subs / (b.views || 1) * 1000;
    const times = a.views ? b.views / a.views : null, close = times && times < 1.15;
    const summary = close ? `Renderam quase o mesmo: ${nf(a.views)} e ${nf(b.views)} visualizações.` : `Teve ${nf(a.views)} visualizações contra ${nf(b.views)}${times >= 2 ? `, ${nf(times, times < 10 ? 1 : 0)} vezes menos` : ''}. Em subscritores, ${nf(a.subs)} contra ${nf(b.subs)}.`;
    if (age(a) < age(b) && age(a) <= 7) add('tempo', 3, `Tem menos tempo: ${plural(age(a), 'dia', 'dias')} de dados contra ${nf(age(b))}. Ainda pode subir.`, 'Espera uma semana antes de o dares como falhado.');
    if (a.long !== b.long) add('formato', 2.5, `São formatos diferentes: ${a.long ? 'este é um vídeo longo e o outro um Short' : 'este é um Short e o outro um vídeo longo'}. O YouTube mostra-os a pessoas diferentes.`, 'Compara Shorts com Shorts para tirares conclusões.');
    if (a.views >= 50) {
      if (eb - ea >= 4) add('gancho', (eb - ea) / eb * 2, `Prendeu menos no arranque: ${nf(ea)}% passaram do primeiro instante, contra ${nf(eb)}%. Quando muita gente passa à frente, o YouTube tende a mostrar menos o vídeo.`, 'Abre o próximo como abriste o outro vídeo: a mesma rapidez e uma imagem tão estranha como aquela.');
      let gap = 0, gi = 0; if (a.ret && b.ret) for (let i = 1; i <= 23; i++) { const x = b.ret[i] - a.ret[i]; if (x > gap) { gap = x; gi = i; } }
      if (gap >= 8) add('retencao', gap / b.ret[gi] * 1.5, `Perdeu mais gente pelo caminho: aos ${mmss(a.dur * gi * 4 / 100)} restavam ${nf(a.ret[gi])}% da audiência. No mesmo ponto da história, o outro tinha ${nf(b.ret[gi])}%.`, `Revê o trecho até aos ${mmss(a.dur * gi * 4 / 100)} e corta o que não avança a história.`);
      else if (b.pct - a.pct >= 5) add('retencao', (b.pct - a.pct) / b.pct * 1.5, `Viram uma parte menor: ${nf(a.pct)}% do vídeo em média, contra ${nf(b.pct)}%.`, 'Encurta a história e chega mais cedo à reviravolta.');
      if (a.dur > b.dur * 1.25 && a.pct < b.pct) add('duracao', .3, `É mais comprido: ${mmss(a.dur)} contra ${mmss(b.dur)}, e viram uma parte menor.`, `Experimenta a mesma ideia em cerca de ${mmss(b.dur)}.`);
      const la = a.likes / a.views * 100, lb = b.likes / b.views * 100; if (lb >= 1 && la < lb * .7) add('gostos', .2, `Agradou menos a quem o viu: ${nf(la, 1)} gostos por cada 100 visualizações, contra ${nf(lb, 1)}.`, 'A ideia tocou menos as pessoas: repete o tema do outro.');
      if (a.views >= 200 && cb > 0 && ca < cb * .6) add('subs', .15, `Convenceu menos a subscrever: ${nf(ca, 1)} subscritores por cada 1000 visualizações, contra ${nf(cb, 1)}.`, 'Anuncia no fim a próxima história da mesma série.');
    }
    if (per(a) >= per(b) + 2) add('ritmo', .25, `Saiu num dia com ${nf(per(a))} vídeos teus; o outro saiu num dia com ${nf(per(b))}.`, 'Publica menos no mesmo dia e vê se cada um rende mais.');
    r.sort((x, y) => y.s - x.s);
    const inside = r.some(x => ['gancho', 'retencao', 'duracao', 'gostos', 'tempo', 'formato'].includes(x.k));
    if (!close && a.views < 50) r.push({ k: 'alcance', w: 'Quase não foi mostrado, por isso não há números que cheguem para julgar o vídeo em si.', d: 'Volta a publicar a ideia com outro primeiro plano e outro título.' });
    else if (!close && !inside) r.push({ k: 'tema', w: 'Quem o viu reagiu tão bem como no outro. A diferença esteve em quantas pessoas o YouTube o mostrou, e isso costuma vir do tema, do momento ou da sorte dos primeiros espectadores.', d: 'Não deites a ideia fora: repete-a com outra abertura.' });
    return { worse: a, better: b, close: !!close, summary, reasons: r.map(({ k, w }) => ({ k, w })), todo: (r.find(x => !['tempo', 'formato'].includes(x.k)) || r[0])?.d || 'Não há nada claro a corrigir entre estes dois.', caution: Math.min(a.views, b.views) < 200 ? 'Um deles tem menos de 200 visualizações, por isso as percentagens podem enganar.' : null };
  }
  return { median, sum, net, mmss, nf, addDays, forecast, week, engaged, reference, diagnose, growth, harm, compare, FAULTS, HORIZON };
});

},
"./recolha": (module, exports, require) => {
// Vai buscar tudo o que a análise precisa e devolve um único objeto.
const { addDays } = require('./analise');
const seconds = iso => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
const rows = r => (r.rows || []).map(x => Object.fromEntries(r.columnHeaders.map((h, i) => [h.name, x[i]])));

async function collect(api, { now = new Date(), progress = () => {} } = {}) {
  progress('A ler o canal');
  const ch = (await api('data', 'channels', { part: 'snippet,statistics,contentDetails', mine: 'true' })).items?.[0];
  if (!ch) throw new Error('Esta conta Google não tem nenhum canal de YouTube. Liga a conta (ou o perfil) do canal.');
  const today = now.toISOString().slice(0, 10), born = ch.snippet.publishedAt.slice(0, 10);

  const ids = []; let page = '';
  do {
    const r = await api('data', 'playlistItems', { part: 'contentDetails', playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: '50', ...(page && { pageToken: page }) })
      .catch(e => { if (e.status === 404) return { items: [] }; throw e; });
    ids.push(...r.items.map(i => i.contentDetails.videoId)); page = r.nextPageToken;
  } while (page && ids.length < 500);
  const info = [];
  for (let i = 0; i < ids.length; i += 50) info.push(...(await api('data', 'videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join(','), maxResults: '50' })).items);

  progress('A ler os números de cada dia');
  const q = p => api('analytics', 'reports', { ids: 'channel==MINE', endDate: today, ...p }).then(rows);
  const from90 = addDays(today, -90), dayRows = await q({ startDate: born > from90 ? born : from90, dimensions: 'day', sort: 'day', metrics: 'views,engagedViews,averageViewPercentage,subscribersGained,subscribersLost' });
  const byDay = Object.fromEntries(dayRows.map(r => [r.day, r])), days = [];
  if (dayRows.length) for (let d = dayRows[0].day; d <= dayRows.at(-1).day; d = addDays(d, 1)) { const r = byDay[d]; days.push({ d, views: r?.views || 0, engaged: r?.engagedViews || 0, pct: r?.averageViewPercentage || 0, gain: r?.subscribersGained || 0, lost: r?.subscribersLost || 0 }); }
  if (!days.length) throw new Error('O YouTube ainda não tem estatísticas para este canal.');

  progress('A ler os números de cada vídeo');
  const stats = Object.fromEntries((await q({ startDate: born, dimensions: 'video', sort: '-views', maxResults: '200', metrics: 'views,engagedViews,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments' })).map(r => [r.video, r]));
  const videos = info.filter(v => v.status.privacyStatus === 'public' && stats[v.id]).map(v => {
    const s = stats[v.id], dur = seconds(v.contentDetails.duration);
    return { id: v.id, t: v.snippet.title, date: v.snippet.publishedAt.slice(0, 10), dur, long: dur > 180, views: s.views, engaged: s.engagedViews, avg: s.averageViewDuration, pct: s.averageViewPercentage, subs: s.subscribersGained - s.subscribersLost, likes: s.likes, com: s.comments, ret: null };
  }).sort((a, b) => b.date.localeCompare(a.date));

  const want = videos.filter(v => v.views >= 50).slice(0, 60);
  for (let i = 0; i < want.length; i += 4) {
    progress(`A ler a retenção dos vídeos (${Math.min(i + 4, want.length)} de ${want.length})`);
    await Promise.all(want.slice(i, i + 4).map(async v => {
      const r = await q({ startDate: v.date, dimensions: 'elapsedVideoTimeRatio', filters: 'video==' + v.id, metrics: 'audienceWatchRatio' }).catch(e => { if (e.status === 400) return []; throw e; });
      const c = r.sort((a, b) => a.elapsedVideoTimeRatio - b.elapsedVideoTimeRatio).map(x => x.audienceWatchRatio * 100);
      if (c.length === 100) v.ret = [...Array(25).keys()].map(k => Math.round(c[k * 4])).concat(Math.round(c[99]));
    }));
  }
  const planned = info.map(v => v.status.publishAt).filter(p => p && p > now.toISOString()).sort();
  return { channel: ch.snippet.title, subs: +ch.statistics.subscriberCount, fetched: now.toISOString(), end: days.at(-1).d, scheduledUntil: planned.at(-1)?.slice(0, 10) || null, days, videos };
}
module.exports = { collect, seconds };

},
"./agenda": (module, exports, require) => {
// Quando é que a análise semanal está em falta.
// Última hora marcada (dia da semana 0-6, hora local) que já passou.
function lastSlot(now, weekday, hour) {
  const d = new Date(now); d.setHours(hour, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() - weekday + 7) % 7));
  if (d > now) d.setDate(d.getDate() - 7);
  return d;
}
const isDue = (now, cfg) => !cfg.lastRun || new Date(cfg.lastRun) < lastSlot(now, cfg.weekday, cfg.hour);
function nextSlot(now, weekday, hour) { const d = lastSlot(now, weekday, hour); d.setDate(d.getDate() + 7); return d; }
module.exports = { lastSlot, isDue, nextSlot };

}
}, C = {}; const r = n => { if (!C[n]) { const m = C[n] = { exports: {} }; M[n](m, m.exports, r); } return C[n].exports; }; return r; })();
window.Analise = lib('./analise');
window.STATS_CONFIG = {"client_id":"848036700320-ilmq18r3smltot3bb0pr21gnufuai543.apps.googleusercontent.com","version":"1.2.0"};
