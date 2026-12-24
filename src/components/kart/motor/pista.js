// Geometria da pista: transforma os pontos de controle numa volta amostrada a cada ~2 m.
// Convenção: frente = (sin ang, cos ang); d = distância lateral até o centro, positiva pra DIREITA.
const ACOSTAMENTO = 4 // faixa fora do asfalto até a barreira
const PASSO = 2

export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v)
export function angDif(a) {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}

// Traçado: retas ligadas por arcos do raio pedido. No fim passa um alisamento curto pra curva entrar aos poucos.
function tracar(def) {
  const P = def.cantos, m = P.length, pts = []
  const lados = P.map((p, i) => {
    const a = P[(i + m - 1) % m], b = P[(i + 1) % m]
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v)
    const cos = limitar((u[0] * v[0] + u[1] * v[1]) / (lu * lv), -1, 1), meio = Math.acos(cos) / 2
    const t = Math.min(p[3] / Math.tan(meio), lu * 0.5, lv * 0.5) // recuo até onde o arco começa
    return { p, t, r: t * Math.tan(meio), meio, u: [u[0] / lu, u[1] / lu], v: [v[0] / lv, v[1] / lv] }
  })
  lados.forEach(({ p, t, r, meio, u, v }, i) => {
    const bis = [u[0] + v[0], u[1] + v[1]], lb = Math.hypot(...bis) || 1, dist = r / Math.sin(meio)
    const cx = p[0] + (bis[0] / lb) * dist, cz = p[1] + (bis[1] / lb) * dist
    const a0 = Math.atan2(p[1] + u[1] * t - cz, p[0] + u[0] * t - cx), da = angDif(Math.atan2(p[1] + v[1] * t - cz, p[0] + v[0] * t - cx) - a0)
    const n = Math.max(4, Math.ceil(Math.abs(da) * r))
    for (let k = 0; k <= n; k++) { const a = a0 + (da * k) / n; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, p[2]]) }
    const q = lados[(i + 1) % m], fim = [q.p[0] + q.u[0] * q.t, q.p[1] + q.u[1] * q.t], ini = [p[0] + v[0] * t, p[1] + v[1] * t], l = Math.hypot(fim[0] - ini[0], fim[1] - ini[1]), passos = Math.floor(l)
    for (let k = 1; k < passos; k++) { const f = k / passos; pts.push([ini[0] + (fim[0] - ini[0]) * f, ini[1] + (fim[1] - ini[1]) * f, p[2] + (q.p[2] - p[2]) * f]) }
  })
  let d = pts
  for (let r = 0; r < 26; r++) d = d.map((q, i) => { const a = d[(i + d.length - 1) % d.length], b = d[(i + 1) % d.length]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4, (a[2] + b[2]) / 2] })
  // altura alisada bem mais que o traçado: ladeira, não degrau
  let y = d.map((q) => q[2])
  for (let r = 0; r < 380; r++) y = y.map((v, i) => (y[(i + y.length - 1) % y.length] + 2 * v + y[(i + 1) % y.length]) / 4)
  d.forEach((q, i) => { q[2] = y[i] })
  const [lx, lz] = def.largada
  let zero = 0, perto = Infinity
  d.forEach((q, i) => { const e = Math.hypot(q[0] - lx, q[1] - lz); if (e < perto) { perto = e; zero = i } })
  return [...d.slice(zero), ...d.slice(0, zero)]
}

export function montarPista(def) {
  const denso = tracar(def)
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
  pista.limiteCurva = velocidadeDeCurva(pista)
  pista.itens = def.itens.map((f) => f * L)
  pista.turbos = def.turbos.map(([f, lado]) => ({ s: f * L, d: lado * def.largura * 0.5 }))
  pista.rampas = def.rampas.map(([f, lado]) => ({ s: f * L, d: lado * def.largura * 0.5, meia: def.largura * 0.5, comp: 7 }))
  if (def.atalho) pista.atalho = montarAtalho(pista, def.atalho)
  return pista
}

// Atalho: corredor estreito que sai por uma abertura no muro e volta mais à frente.
// Tem o próprio traçado (mesmo formato da pista, só que aberto), então quem está dentro anda por ele.
// def = [entrada, saída (frações da volta), lado, ângulo de saída e de volta em graus, abertura da curva]
export function montarAtalho(p, [fa, fb, lado, ga, gb, forca]) {
  const sa = fa * p.L, sb = fb * p.L, limite = 3.8, borda = p.limite - 1
  const ponta = (s, giro) => { const o = pontoEm(p, s, lado * (p.w - 2.5)), a = o.ang - (lado * giro * Math.PI) / 180; return [o.x, o.z, Math.sin(a), Math.cos(a)] }
  const A = ponta(sa, ga), B = ponta(sb, -gb), m = Math.hypot(B[0] - A[0], B[1] - A[1]) * forca
  const curva = (t) => {
    const t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2]
    return [h[0] * A[0] + h[1] * A[2] * m + h[2] * B[0] + h[3] * B[2] * m, h[0] * A[1] + h[1] * A[3] * m + h[2] * B[1] + h[3] * B[3] * m]
  }
  const denso = Array.from({ length: 601 }, (_, i) => curva(i / 600)), acum = [0]
  for (let i = 1; i <= 600; i++) acum.push(acum[i - 1] + Math.hypot(denso[i][0] - denso[i - 1][0], denso[i][1] - denso[i - 1][1]))
  const n = Math.round(acum[600]) + 1, h = acum[600] / (n - 1), c = (N) => new Float32Array(N)
  const q = { n, h, L: n * h, x: c(n), y: c(n), z: c(n), tx: c(n), tz: c(n), ang: c(n), limite, w: limite, lado, entrada: sa }
  for (let i = 0, j = 0; i < n; i++) {
    while (j < 599 && acum[j + 1] < i * h) j++
    const t = Math.min(1, (i * h - acum[j]) / (acum[j + 1] - acum[j]))
    q.x[i] = denso[j][0] + (denso[j + 1][0] - denso[j][0]) * t
    q.z[i] = denso[j][1] + (denso[j + 1][1] - denso[j][1]) * t
  }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = q.x[b] - q.x[a], dz = q.z[b] - q.z[a], l = Math.hypot(dx, dz); q.tx[i] = dx / l; q.tz[i] = dz / l; q.ang[i] = Math.atan2(dx, dz) }
  // ponto da pista mais perto, só no trecho que o atalho corta
  const ia = Math.floor(sa / p.h) - 12, ib = Math.ceil(sb / p.h) + 12
  q.naPista = (x, z) => {
    let i = ia, dist = Infinity
    for (let k = ia; k <= ib; k++) { const e = Math.hypot(x - p.x[voltaIdx(p, k)], z - p.z[voltaIdx(p, k)]); if (e < dist) { dist = e; i = voltaIdx(p, k) } }
    return { idx: i, dist }
  }
  const perto = Array.from({ length: n }, (_, i) => q.naPista(q.x[i], q.z[i]))
  if (!perto.some((o) => o.dist > p.limite + 2)) return { i0: -1 } // nem chega a sair da pista
  q.i0 = perto.findIndex((o) => o.dist > borda)
  q.i1 = n - 1 - [...perto].reverse().findIndex((o) => o.dist > borda)
  q.turbo = q.i0 + 14 // placa de turbo logo depois da entrada
  q.s0 = perto[q.i0]?.idx * p.h
  q.s1 = perto[q.i1]?.idx * p.h
  // altura: acompanha a pista nas bocas e vira uma ladeira suave no meio
  const j0 = perto.findIndex((o) => o.dist > p.limite + 2), j1 = n - 1 - [...perto].reverse().findIndex((o) => o.dist > p.limite + 2)
  for (let i = 0; i < n; i++) {
    if (i <= j0 || i >= j1) q.y[i] = p.y[perto[i].idx]
    else { const t = (i - j0) / (j1 - j0), a = p.y[perto[j0].idx], b = p.y[perto[j1].idx]; q.y[i] = a + (b - a) * t * t * (3 - 2 * t) }
  }
  for (let r = 0; r < 6; r++) for (let i = 1; i < n - 1; i++) q.y[i] = (q.y[i - 1] + 2 * q.y[i] + q.y[i + 1]) / 4
  return q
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

// Velocidade máxima (m/s) pra fazer cada ponto do traçado ideal; quem dirige sozinho usa pra saber quando frear.
function velocidadeDeCurva(p) {
  const q = (i) => { const k = ((i % p.n) + p.n) % p.n; return [p.x[k] - p.tz[k] * p.linha[k], p.z[k] + p.tx[k] * p.linha[k]] }
  return Float32Array.from({ length: p.n }, (_, i) => {
    const a = q(i - 4), b = q(i), c = q(i + 4)
    const dif = Math.abs(angDif(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])))
    return Math.min(80, 1.62 / Math.max(0.001, dif / Math.hypot(c[0] - b[0], c[1] - b[1])))
  })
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
