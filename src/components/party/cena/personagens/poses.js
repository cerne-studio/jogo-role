import { J, PERNA } from './esqueleto.js'

// Poses como função pura do tempo, da distância ou do progresso: sem three, sem estado, sem sorteio.
// Uma pose é um vetor com 9 números por junta: rotação (rad), deslocamento e escala em relação ao descanso.
// Toda pose escreve em `o` (reaproveitado a cada quadro) e devolve o mesmo vetor.
import { CAMPOS, DOIS_PI, LADOS, PI, RX, RY, RZ, SY, acaso, amassar, escalar, fracao, girarJunta, limitar, misto, mover, neutra, perna, plantar, rosto, suave, trilha } from './juntas.js'
import { atuarParado, festejar, temFesta, temParado } from './gestos.js'

export { CAMPOS, neutra, suave }

export function piscar(o, t, semente = 0) {
  const vez = 2.7, n = Math.floor(t / vez), comeco = 0.3 + acaso(n + semente * 17) * 1.9, u = (t - n * vez - comeco) / 0.17
  if (u > 0 && u < 1) o[J.olhos * CAMPOS + SY] *= 1 - 0.92 * Math.sin(PI * u)
  return o
}
// Direção do olhar: escolhe um ponto, segura, troca. Os olhos vão antes da cabeça.
function olhar(t, semente) {
  const vez = 2.3, n = Math.floor(t / vez), alvo = (i) => { const r = acaso(i + semente * 31); return r < 0.35 ? 0 : (r - 0.675) * 1.9 }
  return misto(alvo(n - 1), alvo(n), suave((t - n * vez) / 0.42))
}

export function parado(o, t, semente = 0, estilo) {
  neutra(o)
  const ar = Math.sin(t * DOIS_PI / 3.1 + semente), peso = Math.sin(t * DOIS_PI / 6.7 + semente * 2)
  mover(o, 'quadril', peso * 0.022, -0.014 + ar * 0.007, 0)
  plantar(o, 0.012)
  girarJunta(o, 'tronco', 0.012 - ar * 0.018, 0, peso * 0.035)
  escalar(o, 'tronco', 1 + ar * 0.012, 1 + ar * 0.016, 1 + ar * 0.026)
  const cabeca = olhar(t, semente), olhosAntes = olhar(t + 0.16, semente)
  girarJunta(o, 'cabeca', -0.02 + ar * 0.02 + Math.abs(cabeca) * 0.06, cabeca, -peso * 0.05 + cabeca * 0.1)
  mover(o, 'pupilas', limitar(olhosAntes - cabeca * 0.55, -1, 1) * 0.026, 0, 0)
  for (const [l, s] of LADOS) { girarJunta(o, 'braco' + s, 0.03 + ar * 0.03, 0, l * (0.07 + ar * 0.03)); girarJunta(o, 'ante' + s, -0.24 - ar * 0.04) }
  rosto(o, { sorriso: 1, sobe: ar * 0.004 })
  if (temParado(estilo)) atuarParado(o, t, estilo)
  return piscar(o, t, semente)
}

// Andar: a fase vem da DISTÂNCIA percorrida. No apoio, o pé recua exatamente o que o corpo avança e por isso não patina.
const PASSO = 0.19, APOIO = 0.56
export const CICLO = 2 * PASSO / APOIO // distância de um ciclo (dois passos), em unidades do boneco
export function peAndando(fase) {
  const f = fracao(fase)
  if (f < APOIO) return { z: PASSO - f * CICLO, y: PERNA.tornozelo, ponta: 0, apoio: true }
  // no ar: Hermite com a velocidade do apoio nas duas pontas, então o pé chega ao chão sem tranco
  const u = (f - APOIO) / (1 - APOIO), m = -CICLO * (1 - APOIO), u2 = u * u, u3 = u2 * u
  const z = (2 * u3 - 3 * u2 + 1) * -PASSO + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * PASSO + (u3 - u2) * m
  const arco = Math.sin(PI * u)
  return { z, y: PERNA.tornozelo + 0.115 * arco, ponta: arco * (0.8 * (1 - u) - 0.35 * u), apoio: false }
}
export function andar(o, distancia) {
  neutra(o)
  const f = fracao(distancia / CICLO), g = f * DOIS_PI, meio = (f - APOIO / 2) * DOIS_PI
  mover(o, 'quadril', Math.cos(meio) * 0.026, -0.058 + 0.02 * Math.cos(meio * 2), 0)
  LADOS.forEach(([l, s], i) => { const p = peAndando(f + i * 0.5); perna(o, l, s, l * (PERNA.x - 0.012), p.y, p.z, p.ponta) })
  const giro = Math.cos(g) * 0.17, quique = Math.cos(meio * 2 - 0.5)
  girarJunta(o, 'tronco', 0.085, giro, -Math.cos(meio) * 0.055)
  amassar(o, 'tronco', 1 + quique * 0.022)
  girarJunta(o, 'cabeca', -0.05 + Math.cos(meio * 2 - 1.3) * 0.035, -giro * 0.85, Math.cos(meio) * 0.045)
  for (const [l, s] of LADOS) {
    const vai = Math.cos(g - 0.15) * l
    girarJunta(o, 'braco' + s, vai * 0.72, 0, l * 0.13)
    girarJunta(o, 'ante' + s, -0.62 + Math.cos(g - 0.75) * l * 0.34)
  }
  rosto(o, { sorriso: 1, sobe: 0.006 })
  return o
}

// Pulo de casa em casa: função só do progresso k (0 a 1), que vem do relógio da apresentação e pode pausar.
// Começa e termina na mesma pose agachada, então casas seguidas emendam sem tranco.
const SAI = 0.17, CHEGA = 0.8
export const avancoSalto = (k) => limitar((k - SAI) / (CHEGA - SAI), 0, 1)
export const alturaSalto = (k, altura = 1.1) => { const u = avancoSalto(k); return 4 * altura * u * (1 - u) }
export function saltar(o, k, altura = 1.1) {
  neutra(o)
  k = limitar(k, 0, 1)
  const u = avancoSalto(k), voa = Math.sin(PI * u)
  const agacha = trilha(k, [[0, 0.45], [0.09, 1], [SAI, 0], [CHEGA, 0], [0.88, 1], [1, 0.45]])
  const estica = trilha(k, [[0.1, 0], [SAI + 0.03, 1], [0.45, 0], [0.62, 0], [CHEGA - 0.02, 0.8], [CHEGA + 0.05, 0]])
  mover(o, 'corpo', 0, alturaSalto(k, altura), 0)
  amassar(o, 'corpo', 1 - agacha * 0.17 + estica * 0.13)
  mover(o, 'quadril', 0, -0.012 - agacha * 0.13 , -agacha * 0.03)
  // no ar as pernas recolhem em tesoura e reabrem para o pouso
  for (const [l, s] of LADOS) perna(o, l, s, l * (PERNA.x + 0.02 * agacha), PERNA.tornozelo + voa * (l > 0 ? 0.17 : 0.1), voa * (l > 0 ? 0.16 : -0.14), voa * (l > 0 ? 0.1 : 0.65))
  girarJunta(o, 'tronco', trilha(k, [[0, 0.16], [0.09, 0.32], [SAI, 0.02], [0.45, 0.08], [CHEGA, 0.06], [0.88, 0.3], [1, 0.16]]), voa * 0.12, 0)
  girarJunta(o, 'cabeca', trilha(k, [[0, -0.08], [0.09, -0.16], [0.25, -0.16], [0.5, 0.05], [0.7, 0.16], [CHEGA, 0.1], [0.9, -0.02], [1, -0.08]]), -voa * 0.1, 0)
  const tras = trilha(k, [[0, 0.35], [0.09, 0.95], [SAI + 0.03, -0.5], [0.5, -0.35], [CHEGA, -0.25], [0.9, -0.5], [1, 0.35]])
  const abre = trilha(k, [[0, 0.2], [0.09, 0.3], [0.3, 2.15], [0.55, 1.75], [CHEGA, 1.45], [0.92, 0.55], [1, 0.2]])
  for (const [l, s] of LADOS) { girarJunta(o, 'braco' + s, tras, 0, l * abre); girarJunta(o, 'ante' + s, -0.35 - agacha * 0.3) }
  const alegre = trilha(k, [[0.1, 0], [0.24, 1], [0.76, 1], [0.86, 0]])
  rosto(o, { sorriso: 1 - alegre, aberta: alegre * 0.9, sobe: alegre * 0.028, olho: 1 + estica * 0.08 - agacha * 0.22 })
  return o
}

// Comemorar "pulo": saltinhos de punho no alto; um a cada quatro é giro completo.
function festaPulo(o, t) {
  const vez = 0.62, n = Math.floor(t / vez), k = t / vez - n
  const u = limitar((k - 0.2) / 0.62, 0, 1), voa = Math.sin(PI * u), agacha = trilha(k, [[0, 0.8], [0.2, 0], [0.82, 0], [1, 0.8]])
  const giro = n % 4 === 3 ? suave(u) * DOIS_PI : 0
  mover(o, 'corpo', 0, 4 * 0.42 * u * (1 - u), 0)
  girarJunta(o, 'corpo', 0, giro, 0)
  amassar(o, 'corpo', 1 - agacha * 0.13 + voa * 0.05)
  mover(o, 'quadril', 0, -0.012 - agacha * 0.09, 0)
  for (const [l, s] of LADOS) perna(o, l, s, l * (PERNA.x + 0.02 + voa * 0.03), PERNA.tornozelo + voa * 0.12, -voa * 0.13, voa * 0.6)
  const lado = n % 2 ? 1 : -1, bomba = Math.cos(k * DOIS_PI)
  girarJunta(o, 'tronco', -0.06 + agacha * 0.12, 0, lado * voa * 0.1)
  girarJunta(o, 'cabeca', -0.14 + agacha * 0.12, 0, -lado * voa * 0.14)
  for (const [l, s] of LADOS) { girarJunta(o, 'braco' + s, -0.12, 0, l * (2.42 - bomba * 0.2)); girarJunta(o, 'ante' + s, -0.45 - bomba * 0.4) }
}
// Comemorar "samba": pés miúdos, quadril solto e braços alternados.
function festaSamba(o, t) {
  const g = t * DOIS_PI / 0.92, s2 = Math.sin(g), quique = Math.abs(Math.cos(g))
  girarJunta(o, 'corpo', 0, Math.sin(g / 4) * 0.5, 0)
  mover(o, 'quadril', s2 * 0.05, -0.07 + quique * 0.035, 0)
  for (const [l, s] of LADOS) { const sobe = Math.max(0, -l * s2); perna(o, l, s, l * (PERNA.x + 0.015), PERNA.tornozelo + sobe * 0.085, Math.cos(g) * l * 0.07, sobe * 0.5) }
  girarJunta(o, 'tronco', 0.03, Math.cos(g) * 0.2, -s2 * 0.15)
  amassar(o, 'tronco', 1 + (quique - 0.5) * 0.05)
  girarJunta(o, 'cabeca', -0.08, -Math.cos(g) * 0.16, s2 * 0.17)
  for (const [l, s] of LADOS) { const v = Math.sin(g + l * PI / 2); girarJunta(o, 'braco' + s, -0.35 + v * 0.25, 0, l * (1.5 + v * 0.62)); girarJunta(o, 'ante' + s, -0.95 - v * 0.35) }
}
export function comemorar(o, t, estilo = 'pulo') {
  neutra(o)
  if (temFesta(estilo)) return piscar(festejar(o, t, estilo), t, 3)
  if (estilo === 'samba') festaSamba(o, t)
  else festaPulo(o, t)
  rosto(o, { aberta: 1 + Math.sin(t * 10) * 0.08, sobe: 0.032, pena: 0.1 })
  return piscar(o, t, 3)
}

export function triste(o, t) {
  neutra(o)
  const suspiro = Math.sin(t * DOIS_PI / 3.6), chuta = suave(Math.max(0, Math.sin(t * DOIS_PI / 4.4)) * 1.4 - 0.2)
  mover(o, 'quadril', -0.02 * chuta, -0.045 + suspiro * 0.006, -0.02)
  perna(o, 1, 'E', PERNA.x, PERNA.tornozelo, 0)
  perna(o, -1, 'D', -PERNA.x, PERNA.tornozelo + chuta * 0.03, chuta * 0.11 * (0.7 + 0.3 * Math.sin(t * 7)), chuta * 0.3) // remói o chão com a ponta do pé
  girarJunta(o, 'tronco', 0.25 - suspiro * 0.03, 0, 0.03)
  escalar(o, 'tronco', 1, 0.965 + suspiro * 0.018, 1)
  girarJunta(o, 'cabeca', 0.3 - suspiro * 0.03, Math.sin(t * DOIS_PI / 2.9) * 0.17, -0.07)
  for (const [l, s] of LADOS) { girarJunta(o, 'braco' + s, -0.3 + suspiro * 0.03, 0, -l * 0.02); girarJunta(o, 'ante' + s, -0.1) }
  mover(o, 'pupilas', 0, -0.016, 0)
  rosto(o, { triste: 1, sobe: 0.014, pena: 0.42, olho: 0.76 })
  return piscar(o, t, 5)
}

// o = a → b
export function misturar(o, a, b, k) {
  for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * k
  return o
}
// Jeito próprio de cada personagem: { junta: [rx, ry, rz] } somado à pose.
export function somar(o, jeito, k = 1) {
  for (const nome in jeito) { const i = J[nome] * CAMPOS; o[i + RX] += jeito[nome][0] * k; o[i + RY] += jeito[nome][1] * k; o[i + RZ] += jeito[nome][2] * k }
  return o
}

// Menor arco de `de` até `para`, entre -π e π
export const arco = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de))
export const rumoDe = (dx, dz) => Math.atan2(dx, dz) // a frente do boneco é +z
export const virar = (atual, alvo, segundos, rapidez = 13) => arco(0, atual + arco(atual, alvo) * (1 - Math.exp(-rapidez * segundos)))

// Mola amortecida para o que balança com atraso. e = { v: valor, d: velocidade }
export function mola(e, alvo, segundos, rigidez = 130, atrito = 11) {
  const n = Math.max(1, Math.ceil(segundos * 120)), h = segundos / n
  for (let i = 0; i < n; i++) { e.d += ((alvo - e.v) * rigidez - e.d * atrito) * h; e.v += e.d * h }
  return e.v
}
