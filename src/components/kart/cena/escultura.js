import * as THREE from 'three'

// Escultor: junta formas simples numa superfície só, com emenda suave (campo de distância + surface nets).
// Peça: { t: 'bola'|'capsula'|'bloco', p, r, ... , cor, k: suavidade da emenda, corta: true pra escavar }
// material: [aspereza, metal, tinta], por peça ou da escultura toda. Tinta: { p, r, cor } pinta a superfície dentro do elipsoide, sem mudar a forma.
const V = new THREE.Vector3(), C = new THREE.Color(), COR2 = new THREE.Color()

// 1 = modelo cheio; maior = malha mais leve (telas divididas em 3 ou 4)
export let economia = 1
export const definirEconomia = (v) => { economia = v }

// Math.hypot é bem mais lento e isto roda milhões de vezes
const norma = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c)

function preparar(o) {
  const inv = o.rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot)).invert() : null
  // esfera que envolve a peça: descarta rápido quem está longe demais pra influir
  const e = o.t === 'capsula' ? { cx: (o.a[0] + o.b[0]) / 2, cy: (o.a[1] + o.b[1]) / 2, cz: (o.a[2] + o.b[2]) / 2, raio: norma(o.a[0] - o.b[0], o.a[1] - o.b[1], o.a[2] - o.b[2]) / 2 + Math.max(...[o.r].flat()) } : { cx: o.p[0], cy: o.p[1], cz: o.p[2], raio: o.t === 'bloco' ? norma(...o.r) : Math.max(...[o.r].flat()) }
  return { ...o, ...e, inv, c: new THREE.Color(o.cor ?? '#ffffff').toArray(), r: Array.isArray(o.r) || o.t === 'capsula' ? o.r : [o.r, o.r, o.r] }
}
function distancia(o, x, y, z) {
  if (o.t === 'capsula') {
    const [ax, ay, az] = o.a, bx = o.b[0] - ax, by = o.b[1] - ay, bz = o.b[2] - az
    const h = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz)))
    const r = Array.isArray(o.r) ? o.r[0] + (o.r[1] - o.r[0]) * h : o.r
    return norma(x - ax - bx * h, y - ay - by * h, z - az - bz * h) - r
  }
  let dx = x - o.p[0], dy = y - o.p[1], dz = z - o.p[2]
  if (o.inv) { V.set(dx, dy, dz).applyQuaternion(o.inv); dx = V.x; dy = V.y; dz = V.z }
  const [a, b, c] = o.r
  if (o.t === 'bloco') {
    const e = o.canto ?? 0.05, qx = Math.abs(dx) - a + e, qy = Math.abs(dy) - b + e, qz = Math.abs(dz) - c + e
    return norma(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - e
  }
  const k0 = norma(dx / a, dy / b, dz / c), k1 = norma(dx / (a * a), dy / (b * b), dz / (c * c))
  return k1 === 0 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1
}

export function esculpir(pecas, { passo: passoBase = 0.05, tintas = [], material = [0.6, 0, 0] } = {}) {
  const passo = passoBase * economia
  const P = pecas.flat(Infinity).filter(Boolean).map(preparar), T = tintas.flat(Infinity).map(preparar)
  const campo = (x, y, z) => {
    let d = 1e3
    for (const o of P) {
      const k = o.k ?? 0.06, minimo = norma(x - o.cx, y - o.cy, z - o.cz) - o.raio
      if (o.corta ? minimo > k - d : minimo > d + k) continue
      const e = distancia(o, x, y, z)
      if (o.corta) { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * 0.25 } else { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25 }
    }
    return d
  }
  const caixa = new THREE.Box3()
  for (const o of P) {
    if (o.corta) continue
    const r = o.t === 'capsula' ? Math.max(...[o.r].flat()) : Math.max(...o.r) * (o.inv ? 1.2 : 1)
    for (const q of o.t === 'capsula' ? [o.a, o.b] : [o.p]) { caixa.expandByPoint(new THREE.Vector3(q[0] - r, q[1] - r, q[2] - r)); caixa.expandByPoint(new THREE.Vector3(q[0] + r, q[1] + r, q[2] + r)) }
  }
  caixa.expandByScalar(passo * 2)
  const t = caixa.getSize(new THREE.Vector3()), nx = Math.ceil(t.x / passo) + 1, ny = Math.ceil(t.y / passo) + 1, nz = Math.ceil(t.z / passo) + 1
  const o0 = caixa.min, val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k)
  // só calcula fino perto da superfície: bloco cujo centro está longe dela é preenchido de uma vez
  const L = 4, folga = passo * L * 0.87 * 1.7
  for (let k = 0; k < nz; k += L) for (let j = 0; j < ny; j += L) for (let i = 0; i < nx; i += L) {
    const meio = campo(o0.x + (i + 1.5) * passo, o0.y + (j + 1.5) * passo, o0.z + (k + 1.5) * passo), longe = Math.abs(meio) > folga
    for (let c = k; c < Math.min(k + L, nz); c++) for (let b = j; b < Math.min(j + L, ny); b++) for (let a = i; a < Math.min(i + L, nx); a++) val[id(a, b, c)] = longe ? meio : campo(o0.x + a * passo, o0.y + b * passo, o0.z + c * passo)
  }

  const pos = [], idx = [], vert = new Int32Array(val.length).fill(-1)
  const cantos = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const arestas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0
    for (const [a, b] of arestas) {
      const A = cantos[a], B = cantos[b], va = val[id(i + A[0], j + A[1], k + A[2])], vb = val[id(i + B[0], j + B[1], k + B[2])]
      if (va < 0 === vb < 0) continue
      const f = va / (va - vb)
      sx += A[0] + (B[0] - A[0]) * f; sy += A[1] + (B[1] - A[1]) * f; sz += A[2] + (B[2] - A[2]) * f; n++
    }
    if (!n) continue
    vert[id(i, j, k)] = pos.length / 3
    pos.push(o0.x + (i + sx / n) * passo, o0.y + (j + sy / n) * passo, o0.z + (k + sz / n) * passo)
  }
  const face = (a, b, c, d, vira) => { if (vira) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[id(i, j, k)] < 0
    if (v !== val[id(i + 1, j, k)] < 0) face(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !v)
    if (v !== val[id(i, j + 1, k)] < 0) face(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !v)
    if (v !== val[id(i, j, k + 1)] < 0) face(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !v)
  }
  const n = pos.length / 3, nor = new Float32Array(n * 3), cor = new Float32Array(n * 3), mat = new Float32Array(n * 3), e = passo * 0.6
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    V.set(campo(x + e, y, z) - campo(x - e, y, z), campo(x, y + e, z) - campo(x, y - e, z), campo(x, y, z + e) - campo(x, y, z - e)).normalize()
    const d = campo(x, y, z) // encosta o ponto na superfície exata
    x = pos[i * 3] -= V.x * d; y = pos[i * 3 + 1] -= V.y * d; z = pos[i * 3 + 2] -= V.z * d
    V.toArray(nor, i * 3)
    let r = 0, g = 0, b = 0, soma = 0, menor = 1e3, m = material
    const perto = P.map((o) => { if (o.corta) return 1e3; const dist = distancia(o, x, y, z); if (dist < menor) { menor = dist; m = o.material ?? material } return dist })
    for (let q = 0; q < P.length; q++) {
      // peça tingida não mistura cor com peça de cor fixa: evita borda clara entre luva e macacão
      const o = P[q], dist = perto[q]
      if (o.corta || (o.material ?? material)[2] !== m[2]) continue
      const w = Math.exp(-Math.max(0, dist) / 0.014); r += o.c[0] * w; g += o.c[1] * w; b += o.c[2] * w; soma += w
    }
    C.setRGB(r / (soma || 1), g / (soma || 1), b / (soma || 1))
    // a borda da pintura é suavizada na largura de uma malha, senão sai serrilhada
    for (const q of T) { const f = Math.max(0, Math.min(1, 0.5 - distancia(q, x, y, z) / passo)); if (f > 0) { C.lerp(COR2.fromArray(q.c), f); if (q.material) m = m.map((v, z2) => v + (q.material[z2] - v) * f) } }
    C.toArray(cor, i * 3)
    mat.set(m, i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3))
  g.setAttribute('mat', new THREE.BufferAttribute(mat, 3))
  g.setIndex(idx)
  return g.toNonIndexed()
}
