// Contas dos horários, sem nada do relógio, para se poderem testar fora dele.
import { LINHAS, PARAGENS, PERCURSOS } from './dados.js'

// Lugares conhecidos: servem para dizer o destino e por onde o autocarro passa. A chave é o id da paragem na Trevo.
const LUGAR = {
  287: 'Luís de Camões', 105: 'Pç. do Giraldo', 106: 'Pç. do Giraldo', 87: 'Pç. do Giraldo', 205: 'Terminal', 306: 'Terminal',
  190: 'Parque Industrial', 298: 'Parque Industrial', 189: 'Parque Industrial', 282: 'Parque Industrial', 77: 'Almeirim', 327: 'Parque Aeronáutico',
  288: 'Canaviais', 71: 'Canaviais', 239: 'Canaviais', 240: 'Frei Aleixo', 185: 'Frei Aleixo', 300: 'Corunheiras', 301: 'Corunheiras', 37: 'Cemitério do Espinheiro',
  228: 'Louredo', 8: 'Granito', 142: 'Granito', 339: 'Granito', 120: 'B.º 25 de Abril', 169: 'B.º 25 de Abril', 271: 'Sr.ª da Saúde', 265: 'St.ª Luzia',
  294: 'Cruz da Picada', 293: 'Cruz da Picada', 291: 'Fontanas', 292: 'Fontanas', 101: 'Malagueira', 103: 'Malagueira', 122: 'Cartuxa',
  334: 'Casinha', 307: 'Esc. Gabriel Pereira', 302: 'Esc. André Gouveia', 303: 'Esc. André Gouveia', 115: 'Liceu', 208: 'Estação de comboios',
  165: 'Hospitais', 269: 'Hospitais', 279: 'Hospitais', 33: 'Hospital Patrocínio', 44: 'Hospital Patrocínio', 284: 'Porta de Aviz'
}
const lugar = (p) => LUGAR[PARAGENS[p][0]]
export const nome = (p) => PARAGENS[p][1]
export const idx = (id) => { for (let i = 0; i < PARAGENS.length; i++) if (PARAGENS[i][0] === id) return i; return -1 }
export const hora = (m) => Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2)
export const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

function pascoa(a) {
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, h = (19 * b + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (c % 4) + 2 * Math.floor(d / 4) - h - (d % 4)) % 7, m = Math.floor((b + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114
  return new Date(a, Math.floor(n / 31) - 1, (n % 31) + 1)
}
const FIXOS = ['1-1', '4-25', '5-1', '6-10', '8-15', '10-5', '11-1', '12-1', '12-8', '12-25']
export const mais = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const chaveDia = (d) => (d.getMonth() + 1) + '-' + d.getDate()
export function feriado(d) {
  const p = pascoa(d.getFullYear()), k = chaveDia(d)
  return FIXOS.indexOf(k) >= 0 || k === chaveDia(mais(p, -2)) || k === chaveDia(mais(p, 60))
}
// 0 dias úteis, 1 sábado, 2 domingo e feriado
export const tipoDia = (d) => (d.getDay() === 0 || feriado(d) ? 2 : d.getDay() === 6 ? 1 : 0)

// Passagens numa paragem: { m: minuto, c: percurso, v: viagem, i: posição da paragem }. A última paragem não conta, porque ali já ninguém entra.
export function passagens(p, tipo) {
  const r = []
  PERCURSOS.forEach((q, c) => {
    const pos = []
    for (let i = 0; i < q[1].length - 1; i++) if (q[1][i] === p) pos.push(i)
    if (pos.length) q[2].forEach((t, v) => {
      if (t[0] !== tipo) return
      let m = t[1], k = 0
      pos.forEach((i) => { for (; k < i; k++) m += parseInt(t[2][k], 36); r.push({ m, c, v, i, linha: q[0] }) })
    })
  })
  return r.sort((a, b) => a.m - b.m || a.linha - b.linha)
}
// As próximas n a partir de agora; se hoje já não houver que chegue, continua nos dias seguintes.
export function proximas(p, agora, n) {
  const r = [], min = agora.getHours() * 60 + agora.getMinutes()
  for (let d = 0; d < 8 && r.length < n; d++) {
    passagens(p, tipoDia(mais(agora, d))).forEach((x) => { if ((d || x.m >= min) && r.length < n) { x.d = d; r.push(x) } })
  }
  return r
}
export const quando = (d, agora) => (d === 0 ? 'Hoje' : d === 1 ? 'Amanhã' : SEMANA[mais(agora, d).getDay()].replace(/^./, (c) => c.toUpperCase()))

// Destino e por onde passa a partir da posição i
export function rumo(c, i) {
  const s = PERCURSOS[c][1], fim = lugar(s[s.length - 1]) || nome(s[s.length - 1]), por = [], aqui = lugar(s[i])
  for (let k = i + 1; k < s.length - 1; k++) {
    const l = lugar(s[k])
    if (l && l !== fim && l !== aqui && por.indexOf(l) < 0) por.push(l)
  }
  return { fim, por }
}
export function viagem(c, v, i) {
  const q = PERCURSOS[c], t = q[2][v], r = []
  let m = t[1]
  q[1].forEach((p, k) => { if (k) m += parseInt(t[2][k - 1], 36); if (k >= i) r.push({ p, m }) })
  return r
}

let LP
export function linhasDe(p) {
  if (!LP) { LP = PARAGENS.map(() => []); PERCURSOS.forEach((q) => q[1].forEach((s) => { if (LP[s].indexOf(q[0]) < 0) LP[s].push(q[0]) })); LP.forEach((l) => l.sort((a, b) => a - b)) }
  return LP[p]
}
// Há paragens com o mesmo nome dos dois lados da rua: distinguem-se pela que vem a seguir na maioria das viagens.
export function seguinte(p) {
  const n = {}
  let r = -1
  PERCURSOS.forEach((q) => q[1].forEach((s, i) => { if (s === p && i < q[1].length - 1) { const k = q[1][i + 1]; n[k] = (n[k] || 0) + q[2].length; if (r < 0 || n[k] > n[r]) r = k } }))
  return r < 0 ? '' : nome(r)
}

// Procura pelo início de qualquer palavra do nome. Devolve as paragens e as letras que ainda fazem sentido a seguir.
export function procurar(t) {
  const r = [], letras = {}
  PARAGENS.forEach((x, i) => {
    let ok = false
    ;(' ' + x[2]).split(' ').forEach((w) => { if (w && w.indexOf(t) === 0) { ok = true; if (w[t.length]) letras[w[t.length]] = 1 } })
    if (ok) r.push(i)
  })
  return { r, letras }
}
// Paragens de uma linha pela ordem do percurso mais comprido; a partir de «corte» são as que só aparecem noutros percursos.
export function paragensDaLinha(l) {
  const r = []
  let corte = 0
  PERCURSOS.filter((q) => q[0] === l).sort((a, b) => b[1].length - a[1].length).forEach((q, i) => { q[1].forEach((p) => { if (r.indexOf(p) < 0) r.push(p) }); if (!i) corte = r.length })
  return { r, corte }
}
export const linhaDe = (c) => PERCURSOS[c][0]
export const existe = (c, v, i) => !!(PERCURSOS[c] && PERCURSOS[c][2][v] && i < PERCURSOS[c][1].length - 1)
