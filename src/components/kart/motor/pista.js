// Geometria da pista: transforma os pontos de controle numa volta amostrada a cada ~2 m.
// Convenção: frente = (sin ang, cos ang); d = distância lateral até o centro, positiva pra DIREITA.
const ACOSTAMENTO = 5 // faixa fora do asfalto até a barreira
const PASSO = 2

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v)
export function angDif(a) {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}

export function montarPista(def) {
  const P = def.pontos
  const m = P.length
  const denso = []
  for (let i = 0; i < m; i++) {
    const [a, b, c, d] = [P[(i + m - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]]
    for (let j = 0; j < 60; j++) denso.push([0, 1, 2].map((e) => cr(a[e], b[e], c[e], d[e], j / 60)))
  }
  const acum = [0]
  for (let i = 1; i <= denso.length; i++) {
    const a = denso[i - 1]
    const b = denso[i % denso.length]
    acum.push(acum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const L = acum[denso.length]
  const n = Math.round(L / PASSO)
  const h = L / n
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n)
  let j = 0
  for (let i = 0; i < n; i++) {
    const s = i * h
    while (acum[j + 1] < s) j++
    const t = (s - acum[j]) / (acum[j + 1] - acum[j] || 1)
    const a = denso[j], b = denso[(j + 1) % denso.length]
    x[i] = a[0] + (b[0] - a[0]) * t
    z[i] = a[1] + (b[1] - a[1]) * t
    y[i] = a[2] + (b[2] - a[2]) * t
  }
  const tx = new Float32Array(n), tz = new Float32Array(n), ang = new Float32Array(n), curva = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n
    const dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz)
    tx[i] = dx / l
    tz[i] = dz / l
    ang[i] = Math.atan2(tx[i], tz[i])
  }
  // curvatura suavizada; positiva = curva pra esquerda (ângulo crescendo)
  for (let i = 0; i < n; i++) curva[i] = angDif(ang[(i + 3) % n] - ang[(i + n - 3) % n]) / (6 * h)

  const pista = { def, id: def.id, n, h, L, x, y, z, tx, tz, ang, curva, w: def.largura, limite: def.largura + ACOSTAMENTO, aderencia: def.aderencia }
  pista.linha = linhaIdeal(pista)
  pista.itens = def.itens.map((f) => f * L)
  pista.turbos = def.turbos.map(([f, lado]) => ({ s: f * L, d: lado * def.largura * 0.5 }))
  pista.rampas = def.rampas.map(([f, lado]) => ({ s: f * L, d: lado * def.largura * 0.5, meia: def.largura * 0.5, comp: 7 }))
  return pista
}

// Traçado dos bots: relaxa o caminho (corta por dentro) sem encostar na borda.
function linhaIdeal(p) {
  const { n } = p
  const d = new Float32Array(n)
  const lim = p.w - 3
  const px = (i) => p.x[i] - p.tz[i] * d[i]
  const pz = (i) => p.z[i] + p.tx[i] * d[i]
  for (const salto of [12, 8, 5]) {
    for (let r = 0; r < 90; r++) {
      for (let i = 0; i < n; i++) {
        const a = (i + n - salto) % n, b = (i + salto) % n
        const ex = (px(a) + px(b)) / 2 - px(i), ez = (pz(a) + pz(b)) / 2 - pz(i)
        d[i] = limitar(d[i] + (ex * -p.tz[i] + ez * p.tx[i]) * 0.6, -lim, lim)
      }
    }
  }
  return d
}

export const voltaIdx = (p, i) => ((i % p.n) + p.n) % p.n

// Projeta (x,z) na pista procurando só perto do índice anterior: assim ponte e cruzamento não confundem.
export function projetar(p, x, z, idx, saida) {
  let melhor = idx, dist = Infinity
  for (let k = -7; k <= 7; k++) {
    const i = voltaIdx(p, idx + k)
    const dx = x - p.x[i], dz = z - p.z[i], q = dx * dx + dz * dz
    if (q < dist) { dist = q; melhor = i }
  }
  const dx = x - p.x[melhor], dz = z - p.z[melhor]
  const along = limitar(dx * p.tx[melhor] + dz * p.tz[melhor], -p.h, p.h)
  saida.idx = melhor
  saida.s = melhor * p.h + along
  saida.d = dx * -p.tz[melhor] + dz * p.tx[melhor]
  saida.y = alturaEm(p, saida.s)
  return saida
}

export function alturaEm(p, s) {
  const f = s / p.h, i = Math.floor(f), t = f - i
  const a = p.y[voltaIdx(p, i)], b = p.y[voltaIdx(p, i + 1)]
  return a + (b - a) * t
}

// Ponto no mundo a partir de (s, d)
export function pontoEm(p, s, d, saida = {}) {
  const f = s / p.h, i0 = Math.floor(f), t = f - i0
  const i = voltaIdx(p, i0), k = voltaIdx(p, i0 + 1)
  const tx = p.tx[i] + (p.tx[k] - p.tx[i]) * t, tz = p.tz[i] + (p.tz[k] - p.tz[i]) * t
  saida.x = p.x[i] + (p.x[k] - p.x[i]) * t - tz * d
  saida.z = p.z[i] + (p.z[k] - p.z[i]) * t + tx * d
  saida.y = p.y[i] + (p.y[k] - p.y[i]) * t
  saida.ang = Math.atan2(tx, tz)
  saida.idx = i
  return saida
}
