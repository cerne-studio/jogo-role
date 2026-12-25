// Ferramentas das poses: mexem num vetor de números (9 por junta), sem three.
import { J, JUNTAS, PERNA } from './esqueleto.js'

export { J, PERNA }
export const CAMPOS = 9
export const RX = 0, RY = 1, RZ = 2, PX = 3, PY = 4, PZ = 5, SX = 6, SY = 7, SZ = 8

export const PI = Math.PI, DOIS_PI = PI * 2, QUASE_ZERO = 0.001
export const LADOS = [[1, 'E'], [-1, 'D']]

export const limitar = (v, a, b) => Math.max(a, Math.min(b, v))
export const misto = (a, b, k) => a + (b - a) * k
export const suave = (k) => { k = limitar(k, 0, 1); return k * k * (3 - 2 * k) }
export const fracao = (v) => v - Math.floor(v)
export const acaso = (n) => fracao(Math.sin(n * 127.1 + 11.7) * 43758.5453)

// Trilha de quadros-chave [momento, valor], com entrada e saída suaves em cada trecho.
export function trilha(k, q) {
  if (k <= q[0][0]) return q[0][1]
  for (let i = 1; i < q.length; i++) if (k <= q[i][0]) return misto(q[i - 1][1], q[i][1], suave((k - q[i - 1][0]) / (q[i][0] - q[i - 1][0])))
  return q[q.length - 1][1]
}

export function neutra(o = new Float64Array(JUNTAS.length * CAMPOS)) {
  o.fill(0)
  for (let i = 0; i < o.length; i += CAMPOS) o[i + SX] = o[i + SY] = o[i + SZ] = 1
  return o
}
export const girarJunta = (o, junta, x = 0, y = 0, z = 0) => { const i = J[junta] * CAMPOS; o[i] = x; o[i + 1] = y; o[i + 2] = z }
export const mover = (o, junta, x = 0, y = 0, z = 0) => { const i = J[junta] * CAMPOS + PX; o[i] = x; o[i + 1] = y; o[i + 2] = z }
export const escalar = (o, junta, x, y = x, z = x) => { const i = J[junta] * CAMPOS + SX; o[i] = x; o[i + 1] = y; o[i + 2] = z }
// Achata ou estica mantendo o volume
export const amassar = (o, junta, s) => { const l = 1 / Math.sqrt(s); escalar(o, junta, l, s, l) }

// Cinemática inversa de duas peças: leva o tornozelo ao ponto pedido (coordenadas do corpo).
// `ponta` inclina o pé: positivo aponta os dedos para baixo. O quadril só se desloca, nunca gira.
export function perna(o, l, s, x, y, z, ponta = 0) {
  const q = J.quadril * CAMPOS
  const dx = x - l * PERNA.x - o[q + PX], dy = y - PERNA.quadril - o[q + PY], dz = z - o[q + PZ]
  const lado = Math.atan2(dx, -dy), h = Math.hypot(dx, dy)
  const d = limitar(Math.hypot(h, dz), 0.12, PERNA.coxa + PERNA.canela - 1e-4)
  const joelho = Math.acos(limitar((d * d - PERNA.coxa ** 2 - PERNA.canela ** 2) / (2 * PERNA.coxa * PERNA.canela), -1, 1))
  const coxa = Math.atan2(-dz, h) - Math.atan2(PERNA.canela * Math.sin(joelho), PERNA.coxa + PERNA.canela * Math.cos(joelho))
  girarJunta(o, 'coxa' + s, coxa, 0, lado)
  girarJunta(o, 'canela' + s, joelho)
  girarJunta(o, 'pe' + s, ponta - coxa - joelho, 0, -lado)
}
export const plantar = (o, abertura = 0) => { for (const [l, s] of LADOS) perna(o, l, s, l * (PERNA.x + abertura), PERNA.tornozelo, 0) }

// Rosto: três bocas que crescem e somem, sobrancelhas (altura e inclinação) e abertura dos olhos.
export function rosto(o, { sorriso = 0, aberta = 0, triste = 0, sobe = 0, pena = 0, olho = 1, fecha = 0 } = {}) {
  for (const [nome, v] of [['sorriso', sorriso], ['aberta', aberta], ['triste', triste]]) escalar(o, nome, Math.max(QUASE_ZERO, v))
  for (const [l, s] of LADOS) { girarJunta(o, 'sobr' + s, 0, 0, -l * pena); mover(o, 'sobr' + s, 0, sobe, 0) }
  escalar(o, 'olhos', ...(fecha ? [QUASE_ZERO] : [1, olho, 1]))
  escalar(o, 'fecha', Math.max(QUASE_ZERO, fecha))
}
