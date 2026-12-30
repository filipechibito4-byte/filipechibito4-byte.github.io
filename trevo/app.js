import { LINHAS, PARAGENS } from './dados.js'
import * as T from './trevo.js'

const app = document.getElementById('app'), esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const id = (p) => PARAGENS[p][0], RECOLHA = 'dezembro de 2026'
const ler = (k) => { try { const v = JSON.parse(localStorage.getItem('trevo-' + k)); return Array.isArray(v) ? v : [] } catch { return [] } }
const gravar = (k, v) => { try { localStorage.setItem('trevo-' + k, JSON.stringify(v)) } catch {} }
const guardadas = (k) => ler(k).map(T.idx).filter((p) => p >= 0)

// Cores das linhas: letra escura nas claras, e um tom mais claro das escuras para o traço sobre preto
const rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255], luz = (c) => { const [r, g, b] = rgb(c); return (r * 299 + g * 587 + b * 114) / 1000 }
const css = (a) => `rgb(${a.join()})`, cor = (l) => css(rgb(LINHAS[l][2])), letra = (l) => (luz(LINHAS[l][2]) > 135 ? '#101316' : '#fff')
const traco = (l) => (luz(LINHAS[l][2]) < 85 ? css(rgb(LINHAS[l][2]).map((x) => Math.round(x * 0.7 + 76))) : cor(l))
const pinta = (l) => `style="background:${cor(l)};color:${letra(l)}"`
const comprido = (l) => LINHAS[l][0].replace(/ N$/, ' Norte').replace(/ S$/, ' Sul')
const tag = (l, c = '') => `<span class="tag ${c}" ${pinta(l)}>${esc(LINHAS[l][0])}</span>`

const svg = (d, n = 24, x = '') => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}>${d}</svg>`
const I = { lupa: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', 24, 'style="color:#a4adb7"'), x: svg('<path d="m7 7 10 10M17 7 7 17"/>', 22), volta: svg('<path d="m15 5-7 7 7 7"/>'), seta: svg('<path d="m9 6 6 6-6 6"/>', 20, 'style="color:#a4adb7"') }
const estrela = (on) => svg('<path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 3 1.1-6.1-4.5-4.3 6.1-.8z"/>', 25, on ? 'style="fill:#3ddc84;color:#3ddc84"' : '')
const volta = `<button class="ic" data-a="volta" aria-label="Voltar">${I.volta}</button>`

const falta = (x, d) => { const k = x.m - d.getHours() * 60 - d.getMinutes(); return x.d || k >= 60 ? '' : k <= 0 ? 'agora' : k + ' min' }
const seguintes = (p, d) => { const x = T.proximas(p, d, 3); return (x[0].d ? T.quando(x[0].d, d) + ': ' : '') + x.filter((k) => k.d === x[0].d).map((k) => LINHAS[k.linha][0] + ' às ' + T.hora(k.m)).join(', ') }
const cartao = (p, nota) => `<a class="card" href="#p${id(p)}"><b>${esc(T.nome(p))}</b><span class="tags">${T.linhasDe(p).map((l) => tag(l)).join('')}</span><p class="soft sm">${esc(nota)}</p></a>`
const semAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[ºª]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim()

let texto = '', quantos = 8, tipo = null, aba = 'prox', minuto = -1
const vistas = {
  inicio() {
    const inst = navigator.standalone || matchMedia('(display-mode: standalone)').matches ? '' : `<section class="inst"><b>Põe a app no ecrã principal</b><ol><li>No Safari, toca em <b>Partilhar</b>, o quadrado com a seta para cima.</li><li>Escolhe <b>Adicionar ao ecrã principal</b>.</li><li>Toca em <b>Adicionar</b>.</li></ol></section>`
    app.innerHTML = `<h1>Autocarros</h1><label class="search">${I.lupa}<input id="q" type="search" placeholder="Procurar paragem" aria-label="Procurar paragem" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><button type="button" data-a="limpar" aria-label="Limpar" hidden>${I.x}</button></label><div id="r"></div>`
    const q = document.getElementById('q'), r = document.getElementById('r'), limpar = app.querySelector('[data-a=limpar]')
    q.value = texto
    const lista = () => {
      const t = semAcentos(texto), d = new Date(); limpar.hidden = !texto
      if (t) {
        const ps = PARAGENS.map((_, i) => i).filter((i) => t.split(' ').every((w) => (' ' + semAcentos(PARAGENS[i][1])).includes(' ' + w)))
        r.innerHTML = `<h2>${ps.length === 1 ? '1 paragem' : ps.length ? ps.length + ' paragens' : 'Nenhuma paragem com esse nome'}</h2>` + ps.slice(0, 60).map((p) => cartao(p, 'Antes de ' + T.seguinte(p))).join('') + (ps.length > 60 ? '<p class="soft sm">Escreve mais letras para ver as restantes.</p>' : '')
        return
      }
      const fav = guardadas('fav'), rec = guardadas('rec').filter((p) => !fav.includes(p)), n = LINHAS.filter((l) => l[0].length < 3).length
      r.innerHTML = [['Favoritas', fav], ['Recentes', rec]].map(([h, ps]) => (ps.length ? `<h2>${h}</h2>` + ps.map((p) => cartao(p, seguintes(p, d))).join('') : '')).join('')
        + `<h2>Linhas</h2><nav class="lines">${LINHAS.map((l, i) => `<a href="#l${i}" class="${l[0].length > 2 ? 'm' : i >= n - (n % 4) ? 't' : ''}" ${pinta(i)}>${esc(comprido(i))}</a>`).join('')}</nav>${inst}`
        + `<p class="foot">Horários previstos, retirados de trevo.com.pt em ${RECOLHA}. App não oficial.</p>`
    }
    q.oninput = () => { texto = q.value; lista() }
    q.onkeydown = (e) => { if (e.key === 'Enter') q.blur() }
    lista()
    return lista
  },
  paragem(p) {
    const d = new Date(), on = ler('fav').includes(id(p))
    let c
    if (aba === 'prox') {
      const xs = T.proximas(p, d, quantos), x = xs[0], r = T.rumo(x.c, x.i), f = falta(x, d), href = (k) => `#v${k.c}-${k.v}-${k.i}`
      let dia = -1
      c = `<a class="hero" href="${href(x)}" ${pinta(x.linha)}><span class="hd"><span>${esc(comprido(x.linha))}</span><span class="num">${f ? T.hora(x.m) : x.d ? T.quando(x.d, d) : 'Hoje'}</span></span><p class="n num">${f || T.hora(x.m)}</p><p class="d">${esc(r.fim)}</p>${r.por.length ? `<p class="por">por ${esc(r.por.join(', '))}</p>` : ''}</a>`
        + xs.slice(1).map((k) => { const s = T.rumo(k.c, k.i), t = k.d !== dia ? `<h2>${k.d === x.d ? 'A seguir' : esc(T.quando(k.d, d))}</h2>` : ''; dia = k.d
          return t + `<a class="row" href="${href(k)}">${tag(k.linha, 'big')}<span><p class="h num">${T.hora(k.m)}</p><p class="soft sm one">${esc(s.fim)}${s.por.length ? ', por ' + esc(s.por.join(', ')) : ''}</p></span><span class="min">${falta(k, d)}</span></a>` }).join('')
        + '<button class="more" data-a="mais">Ver mais</button>'
    } else {
      const t = tipo === null ? T.tipoDia(d) : tipo, ps = T.passagens(p, t)
      c = `<div class="seg">${['Seg–Sex', 'Sábado', 'Domingo'].map((n, i) => `<button data-t="${i}" aria-pressed="${i === t}">${n}</button>`).join('')}</div>${t === 2 ? '<p class="soft sm" style="margin:-6px 4px 14px">Também nos feriados.</p>' : ''}`
        + T.linhasDe(p).map((l) => {
          const hs = new Map(); ps.filter((x) => x.linha === l).forEach((x) => { const h = Math.floor(x.m / 60); hs.set(h, (hs.get(h) || []).concat(String(x.m % 60).padStart(2, '0'))) })
          return `<section class="tab"><header>${tag(l, 'big')}<span>${esc(LINHAS[l][1])}</span></header>${hs.size ? [...hs].map(([h, m]) => `<div class="num"><b>${h}h</b><span>${m.join(' ')}</span></div>`).join('') : '<p>Não passa neste dia.</p>'}</section>`
        }).join('')
    }
    app.innerHTML = `<div class="top">${volta}<button class="ic" data-a="fav" aria-pressed="${on}" aria-label="Guardar nas favoritas">${estrela(on)}</button></div><div class="stop"><h1>${esc(T.nome(p))}</h1><p class="soft">Antes de ${esc(T.seguinte(p))}</p></div><div class="seg"><button data-b="prox" aria-pressed="${aba === 'prox'}">Próximos</button><button data-b="hor" aria-pressed="${aba !== 'prox'}">Horário</button></div>${c}`
  },
  viagem(c, v, i, l) {
    const r = T.rumo(c, i), ps = T.viagem(c, v, i), n = ps.length - 1
    app.innerHTML = `<div class="band" ${pinta(l)}>${volta}<p class="n">${esc(comprido(l))}</p><h1>${esc(r.fim)}</h1>${r.por.length ? `<p>por ${esc(r.por.join(', '))}</p>` : ''}</div><ol class="path fio" style="--c:${traco(l)}">${ps.map((x, k) => `<li class="${k === 0 || k === n ? 'on' : ''}"><a href="#p${id(x.p)}"><i></i><span>${esc(T.nome(x.p))}</span><span class="num">${T.hora(x.m)}</span></a></li>`).join('')}</ol>`
  },
  linha(l) {
    const { r, corte } = T.paragensDaLinha(l), li = (ps) => ps.map((p) => `<li><a href="#p${id(p)}"><i></i><span>${esc(T.nome(p))}</span>${I.seta}</a></li>`).join('')
    app.innerHTML = `<div class="band" ${pinta(l)}>${volta}<p class="n">${esc(comprido(l))}</p>${comprido(l).length < 3 ? `<p>${esc(LINHAS[l][1])}</p>` : ''}</div><ol class="path fio" style="--c:${traco(l)}">${li(r.slice(0, corte))}</ol>${r.length > corte ? `<h2>Noutros percursos</h2><ul class="path" style="--c:${traco(l)}">${li(r.slice(corte))}</ul>` : ''}`
  }
}

// Cada ecrã tem o seu endereço (#p218, #v3-1-20, #l0), por isso o gesto de voltar do iPhone funciona.
let atual = '', repetir = null, nivel = -1 // nivel: quantos ecrãs há para trás dentro da app
const rolar = {}
function mostrar() {
  const h = location.hash, m = h.match(/^#(p|l)(\d+)$/), v = h.match(/^#v(\d+)-(\d+)-(\d+)$/)
  minuto = new Date().getMinutes(); repetir = null
  const p = m && m[1] === 'p' ? T.idx(+m[2]) : -1
  if (p >= 0) { if (h !== atual) { quantos = 8; tipo = null; aba = 'prox'; gravar('rec', [id(p), ...ler('rec').filter((x) => x !== id(p))].slice(0, 6)) } vistas.paragem(p); repetir = () => vistas.paragem(p) }
  else if (m && m[1] === 'l' && LINHAS[m[2]]) vistas.linha(+m[2])
  else if (v && T.existe(+v[1], +v[2], +v[3])) vistas.viagem(+v[1], +v[2], +v[3], T.linhaDe(+v[1]))
  else repetir = vistas.inicio()
  if (history.state && history.state.n >= 0) nivel = history.state.n; else history.replaceState({ n: ++nivel }, '')
  if (h !== atual) { atual = h; scrollTo(0, rolar[h] || 0); delete rolar[h] }
}
history.scrollRestoration = 'manual'
addEventListener('hashchange', mostrar)
app.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]'), b = e.target.closest('button')
  if (link) { rolar[atual] = scrollY; delete rolar[link.hash]; return }
  if (!b) return
  const a = b.dataset.a, p = T.idx(+location.hash.slice(2))
  if (a === 'volta') { if (nivel > 0) history.back(); else location.hash = '' }
  else if (a === 'limpar') { texto = ''; const q = document.getElementById('q'); q.value = ''; repetir(); q.focus() }
  else if (a === 'mais') { quantos += 10; repetir() }
  else if (a === 'fav') { const f = ler('fav'); gravar('fav', f.includes(id(p)) ? f.filter((x) => x !== id(p)) : [...f, id(p)]); repetir() }
  else if (b.dataset.b) { aba = b.dataset.b; repetir() }
  else if (b.dataset.t) { tipo = +b.dataset.t; repetir() }
})
const atualizar = () => { if (!document.hidden && repetir && new Date().getMinutes() !== minuto) { minuto = new Date().getMinutes(); repetir() } }
setInterval(atualizar, 5000)
document.addEventListener('visibilitychange', atualizar)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})
mostrar()
