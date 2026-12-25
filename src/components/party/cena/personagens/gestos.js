// Atuação própria de cada personagem: como fica parado e como comemora. Função pura do tempo, como em poses.js.
// Toda comemoração tem três batidas: prepara (agacha), age e SEGURA a pose final; depois relaxa e recomeça.
import { DOIS_PI, J, CAMPOS, LADOS, PERNA, PI, amassar, escalar, girarJunta, limitar, mover, perna, plantar, rosto, suave, trilha } from './juntas.js'

const VOLTA = 4.4
const somarEm = (o, junta, campo, v) => { o[J[junta] * CAMPOS + campo] += v }
// abre: afasta do corpo; gira: para onde o cotovelo dobra (0 = para a frente, 1.57 = para fora); torce: vira a palma
const gestoDoBraco = (o, l, s, { abre = 0.1, gira = 0, dobra = 0.25, torce = 0, frente = 0 }) => {
  girarJunta(o, 'braco' + s, -frente, l * gira, l * abre)
  girarJunta(o, 'ante' + s, -dobra, l * torce, 0)
}
const entreBracos = (a, b, k) => { const r = {}; for (const c of ['abre', 'gira', 'dobra', 'torce', 'frente']) { const x = a[c] ?? 0, y = b[c] ?? 0; r[c] = x + (y - x) * k } return r }
function batidas(t) {
  const u = t % VOLTA, chega = limitar((u - 1.3) / 0.45, 0, 1)
  return {
    u, prepara: trilha(u, [[0, 0], [0.3, 1], [0.44, 0]]), acao: limitar((u - 0.42) / 0.86, 0, 1), pouso: trilha(u, [[1.24, 0], [1.34, 1], [1.6, 0]]),
    // passa um pouco do ponto e assenta
    fim: u < 1.3 ? 0 : u > 3.95 ? 1 - suave((u - 3.95) / 0.42) : suave(chega) + Math.sin(chega * PI) * 0.12,
    vivo: Math.sin(t * 5.2),
  }
}
const salto = (o, k, altura) => { const h = 4 * altura * k * (1 - k); mover(o, 'corpo', 0, h, 0); return Math.sin(PI * k) }

// ---------- parados ----------
const PARADOS = {
  // Troca o peso de perna, solta os ombros e estala os dedos das mãos abertas
  ginga(o, t) {
    const g = Math.sin(t * DOIS_PI / 2.2), q = Math.abs(Math.cos(t * DOIS_PI / 2.2))
    mover(o, 'quadril', g * 0.045, -0.035 - q * 0.012, 0)
    plantar(o, 0.055)
    girarJunta(o, 'tronco', 0.02, g * 0.1, -g * 0.05)
    somarEm(o, 'cabeca', 2, g * 0.05)
    for (const [l, s] of LADOS) gestoDoBraco(o, l, s, { abre: 0.42 + g * l * 0.08, gira: 0.5, dobra: 0.55 + g * l * 0.14, torce: 0.2 })
    rosto(o, { sorriso: 1, sobe: 0.006 + g * 0.006, pena: -0.1 })
  },
  // Mãos na cintura e a saia rodando de um lado para o outro
  cintura(o, t) {
    const g = Math.sin(t * DOIS_PI / 2.8), sereno = suave(Math.sin(t * DOIS_PI / 7.6 + 0.6) * 3 + 0.9)
    mover(o, 'quadril', g * 0.04, -0.018, 0)
    plantar(o, 0.03)
    girarJunta(o, 'tronco', -0.02, g * 0.08, -g * 0.07)
    girarJunta(o, 'cabeca', -0.03, g * 0.12, g * 0.1)
    for (const [l, s] of LADOS) gestoDoBraco(o, l, s, { abre: 0.92 + g * 0.03, gira: -1.35, dobra: 1.62 })
    rosto(o, { sorriso: 1, sobe: sereno * 0.01, fecha: sereno > 0.5 ? 1 : 0 })
  },
  // Balança como se ainda estivesse na prancha, com o hang loose no alto
  prancha(o, t) {
    const g = Math.sin(t * DOIS_PI / 2.9), chama = Math.sin(t * DOIS_PI / 0.55) * suave(Math.sin(t * DOIS_PI / 5) * 2)
    mover(o, 'quadril', g * 0.03, -0.045 + Math.cos(t * DOIS_PI / 1.45) * 0.012, 0)
    plantar(o, 0.06)
    girarJunta(o, 'tronco', -0.05, -0.08, -g * 0.06)
    girarJunta(o, 'cabeca', -0.05, 0.1 + g * 0.08, 0.09)
    gestoDoBraco(o, 1, 'E', { abre: 0.72, gira: 1.1, dobra: 2.05 + chama * 0.08, torce: 1.2 + chama * 0.3 })
    gestoDoBraco(o, -1, 'D', { abre: 0.3 + g * 0.05, gira: 0.4, dobra: 0.4 })
    rosto(o, { sorriso: 1, sobe: 0.008 })
  },
  // Confere o celular batendo o pé e volta e meia olha em volta
  celular(o, t) {
    const olha = suave(Math.sin(t * DOIS_PI / 6.4) * 3 + 0.8), bate = Math.max(0, Math.sin(t * DOIS_PI / 0.5)) * olha
    mover(o, 'quadril', -0.03, -0.02, 0)
    plantar(o, 0.03)
    girarJunta(o, 'peE', o[J.peE * CAMPOS] - bate * 0.3, 0, o[J.peE * CAMPOS + 2])
    girarJunta(o, 'tronco', 0.03, 0, 0.04)
    girarJunta(o, 'cabeca', 0.14 * olha - 0.03, -0.2 * olha + 0.2 * (1 - olha), 0.07)
    mover(o, 'pupilas', -0.014 * olha, -0.016 * olha, 0)
    gestoDoBraco(o, -1, 'D', { frente: 0.5, abre: 0.35, gira: -0.1, dobra: 1.65, torce: 0.35 })
    gestoDoBraco(o, 1, 'E', { abre: 0.86, gira: -1.35, dobra: 1.6 })
    rosto(o, { sorriso: 1, sobe: (1 - olha) * 0.014, olho: 1 - olha * 0.12 })
  },
}
export const temParado = (nome) => nome in PARADOS
// Escreve por cima do parado comum: respiração, olhar e piscada continuam os dele.
export const atuarParado = (o, t, nome) => { const ar = Math.sin(t * DOIS_PI / 3.1); PARADOS[nome](o, t); escalar(o, 'tronco', 1 + ar * 0.012, 1 + ar * 0.016, 1 + ar * 0.026); return o }

// ---------- comemorações ----------
const FESTAS = {
  // Salto de peito aberto e careta: mãos nas orelhas, olhos apertados, língua de fora
  careta(o, b) {
    const voa = salto(o, b.acao, 0.55), a = b.prepara + b.pouso * 0.7
    girarJunta(o, 'corpo', 0, suave(b.acao) * DOIS_PI * (b.acao < 1 ? 1 : 0), 0)
    amassar(o, 'corpo', 1 - a * 0.14 + voa * 0.06)
    mover(o, 'quadril', b.vivo * 0.012 * b.fim, -0.02 - a * 0.1 - b.fim * 0.045, 0)
    for (const [l, s] of LADOS) perna(o, l, s, l * (PERNA.x + 0.03 + b.fim * 0.07), PERNA.tornozelo + voa * 0.12, -voa * 0.12, voa * 0.6)
    girarJunta(o, 'tronco', a * 0.25 + b.fim * 0.1, 0, b.vivo * 0.03 * b.fim)
    girarJunta(o, 'cabeca', -a * 0.1 - 0.04 * b.fim, 0, b.fim * (0.13 + b.vivo * 0.03))
    const baixo = { abre: 0.35 + voa * 1.9, gira: 0.4, dobra: 0.4 }, orelha = { abre: 1.95, gira: 1.45, dobra: 1.18 + b.vivo * 0.06, torce: 1.3 }
    for (const [l, s] of LADOS) gestoDoBraco(o, l, s, { ...entreBracos(baixo, orelha, b.fim), frente: -b.prepara * 0.7 })
    const careta = b.fim > 0.45
    rosto(o, careta ? { aberta: 1, fecha: 1, sobe: 0.012, pena: -0.22 } : { sorriso: 1, sobe: voa * 0.03 })
  },
  // Gira a saia e abre os braços para receber todo mundo
  saia(o, b) {
    const giro = suave(b.acao), roda = Math.sin(PI * b.acao), a = b.prepara
    girarJunta(o, 'corpo', 0, -a * 0.5 + giro * DOIS_PI * (b.acao < 1 ? 1 : 0), 0)
    mover(o, 'corpo', 0, roda * 0.09, 0)
    amassar(o, 'corpo', 1 - a * 0.1 + roda * 0.04)
    mover(o, 'quadril', b.vivo * 0.02 * b.fim, -0.02 - a * 0.06, 0)
    for (const [l, s] of LADOS) perna(o, l, s, l * (PERNA.x + 0.03), PERNA.tornozelo + roda * 0.03, l * roda * 0.06, roda * 0.35)
    escalar(o, 'pende', 1 + roda * 0.22, 1 - roda * 0.12, 1 + roda * 0.22)
    girarJunta(o, 'tronco', a * 0.12 - b.fim * 0.1, 0, b.vivo * 0.04 * b.fim)
    girarJunta(o, 'cabeca', -b.fim * 0.12, 0, b.fim * 0.1)
    for (const [l, s] of LADOS) gestoDoBraco(o, l, s, entreBracos({ abre: 0.7 + roda * 0.7, gira: -0.9 + roda * 0.9, dobra: 1.1 - roda * 0.7 }, { abre: 1.95 + b.vivo * 0.06, gira: 1.2, dobra: 0.5, torce: 1.1 }, b.fim))
    rosto(o, b.fim > 0.45 ? { aberta: 1, fecha: 1, sobe: 0.024 } : { sorriso: 1, sobe: 0.012 })
  },
  // Desce a onda de lado e termina com o hang loose lá em cima
  onda(o, b) {
    const desce = Math.sin(PI * b.acao), a = b.prepara
    girarJunta(o, 'corpo', 0, -desce * 1.15, Math.sin(b.acao * DOIS_PI) * 0.13)
    mover(o, 'corpo', Math.sin(b.acao * DOIS_PI) * 0.34, desce * 0.05, 0)
    mover(o, 'quadril', 0, -0.03 - a * 0.1 - desce * 0.13 - b.pouso * 0.05, 0)
    for (const [l, s] of LADOS) perna(o, l, s, l * (PERNA.x + 0.05 + desce * 0.13 + b.fim * 0.04), PERNA.tornozelo, 0)
    girarJunta(o, 'tronco', a * 0.2 + desce * 0.24 - b.fim * 0.08, 0, b.fim * 0.1)
    girarJunta(o, 'cabeca', -desce * 0.2 - b.fim * 0.08, desce * 0.8, -b.fim * 0.12)
    const balanca = Math.sin(b.acao * PI * 5) * desce * 0.25
    gestoDoBraco(o, 1, 'E', entreBracos({ abre: 0.4 + desce * 1.25 + balanca, gira: 0.4, dobra: 0.4 }, { abre: 2.25, gira: 1.4, dobra: 0.7 + b.vivo * 0.07, torce: 1.25 + b.vivo * 0.25 }, b.fim))
    gestoDoBraco(o, -1, 'D', entreBracos({ abre: 0.4 + desce * 1.25 - balanca, gira: 0.4, dobra: 0.4 }, { abre: 0.9, gira: -1.3, dobra: 1.6 }, b.fim))
    rosto(o, b.fim > 0.45 ? { aberta: 1, fecha: 1, sobe: 0.02 } : { sorriso: 1, sobe: desce * 0.03, olho: 1 + desce * 0.06 })
  },
  // Pulo de alegria e selfie da vitória
  selfie(o, b) {
    const voa = salto(o, b.acao, 0.62), a = b.prepara + b.pouso * 0.6
    amassar(o, 'corpo', 1 - a * 0.14 + voa * 0.07)
    girarJunta(o, 'corpo', 0, b.fim * 0.32, 0)
    mover(o, 'quadril', -b.fim * 0.03, -0.02 - a * 0.1, 0)
    perna(o, 1, 'E', PERNA.x + 0.03, PERNA.tornozelo + voa * 0.2 + b.fim * 0.1, -voa * 0.2 - b.fim * 0.16, voa * 0.9 + b.fim * 0.85)
    perna(o, -1, 'D', -PERNA.x - 0.01, PERNA.tornozelo + voa * 0.06, 0, voa * 0.6)
    girarJunta(o, 'tronco', a * 0.22 - voa * 0.1, 0, -b.fim * 0.1)
    girarJunta(o, 'cabeca', -voa * 0.16 - b.fim * 0.1, -b.fim * 0.2, b.fim * (0.16 + b.vivo * 0.02))
    const alto = { abre: 0.35 + voa * 2, gira: 0.4, dobra: 0.5 }
    gestoDoBraco(o, -1, 'D', entreBracos(alto, { frente: 1.95, abre: 0.55, gira: 0, dobra: 0.3 }, b.fim))
    gestoDoBraco(o, 1, 'E', entreBracos(alto, { abre: 1.95, gira: 1.4, dobra: 1.1 + b.vivo * 0.08, torce: 1.3 }, b.fim))
    rosto(o, b.fim > 0.45 ? { aberta: 1, sobe: 0.028, olho: 1.04 } : { sorriso: 1 - voa * 0.999, aberta: voa, sobe: voa * 0.03 })
  },
  // Pula alto e soca o ar; termina com o punho lá em cima, o outro braço dobrado e um joelho no ar
  soco(o, b) {
    const voa = salto(o, b.acao, 0.75), a = b.prepara + b.pouso * 0.6, bate = b.vivo * 0.07 * b.fim
    amassar(o, 'corpo', 1 - a * 0.15 + voa * 0.08)
    girarJunta(o, 'corpo', 0, b.fim * 0.22, 0)
    mover(o, 'quadril', -b.fim * 0.03, -0.02 - a * 0.1, 0)
    perna(o, 1, 'E', PERNA.x + 0.03, PERNA.tornozelo + voa * 0.24 + b.fim * 0.2, voa * 0.08 + b.fim * 0.12, voa * 0.5 + b.fim * 0.3)
    perna(o, -1, 'D', -PERNA.x - 0.01, PERNA.tornozelo + voa * 0.05, -voa * 0.12, voa * 0.7)
    girarJunta(o, 'tronco', a * 0.24 - voa * 0.1 - b.fim * 0.06, 0, b.fim * 0.09)
    girarJunta(o, 'cabeca', -voa * 0.14 - b.fim * 0.1, 0, -Math.max(voa, b.fim) * 0.12) // sai da frente do punho
    gestoDoBraco(o, -1, 'D', { ...entreBracos({ abre: 0.35 + voa * 1.8, gira: 0.6, dobra: 0.9 - voa * 0.5 }, { abre: 2.2 + bate, gira: 1.2, dobra: 0.12 }, b.fim), frente: Math.max(voa, b.fim) * 0.5 - b.prepara * 0.6 })
    gestoDoBraco(o, 1, 'E', entreBracos({ abre: 0.45 + voa * 0.4, gira: 0.3, dobra: 1.1 }, { abre: 0.55, gira: 0.35, dobra: 1.75 + bate }, b.fim))
    rosto(o, b.fim > 0.45 ? { aberta: 1, fecha: 1, sobe: 0.024 } : { sorriso: 1 - voa * 0.999, aberta: voa, sobe: voa * 0.03 })
  },
}
export const temFesta = (nome) => nome in FESTAS
export const festejar = (o, t, nome) => { FESTAS[nome](o, batidas(t)); return o }
