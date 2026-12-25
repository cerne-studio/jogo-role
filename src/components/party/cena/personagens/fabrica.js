// Peças de escultura do elenco com cara de brinquedo: cabeça grande, mãos de cinco dedos, tênis gordo e
// rosto desenhado por cima da superfície. Boneco de frente para +z, sola em y = 0; "l" é +1 no lado E e -1 no D.
import * as THREE from 'three'
import { bola, caixa, pintar, pos } from '../../../kart/cena/geo.js'
import { esculpir } from '../../../kart/cena/escultura.js'
import { cap, elip, par } from '../../../kart/cena/pilotos.js'

const DOIS_PI = Math.PI * 2
const entre = (v, a, b) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }
const lado = (l) => (l > 0 ? 'E' : 'D')
// Dobra macia: o vértice passa de um osso para o outro entre y0 e y1
export const dobra = (a, b, y0, y1) => (x, y) => [a, b, 1 - entre(y, y0, y1)]

const comMaterial = (g, m) => {
  const a = g.attributes.mat
  for (let i = 0; i < a.count; i++) a.setXYZ(i, m[0], m[1], m[2])
  return g
}

// ---------- desenho por cima da superfície ----------
export const oval = (x, y, rx, ry, giro = 0, n = 22) => Array.from({ length: n }, (_, i) => {
  const a = i / n * DOIS_PI, u = Math.cos(a) * rx, v = Math.sin(a) * ry
  return [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
})
const retangulo = (x, y, w, h, n = 4) => {
  const c = [[-w, -h], [w, -h], [w, h], [-w, h]], lista = []
  c.forEach(([ax, ay], i) => { const [bx, by] = c[(i + 1) % 4]; for (let k = 0; k < n; k++) lista.push([x + ax + (bx - ax) * k / n, y + ay + (by - ay) * k / n]) })
  return lista
}
const miolo = (c) => c.reduce(([a, b], [x, y]) => [a + x / c.length, b + y / c.length], [0, 0])

/**
 * Adesivo: projeta o contorno [[x, y]...] na frente (ou nas costas) de uma superfície já esculpida.
 * `dentro` é o contorno interno, com o mesmo número de pontos; sem ele, a figura é cheia.
 */
export function adesivo(base, fora, cor, { dentro, alto = 0.006, costas = false, material = [0.6, 0, 0], aneis = 4 } = {}) {
  const P = base.attributes.position, N = base.attributes.normal, sinal = costas ? -1 : 1, centro = miolo(fora)
  let [x0, x1, y0, y1] = [9, -9, 9, -9]
  for (const [x, y] of fora) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const perto = []
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i)
    if (N.getZ(i) * sinal > 0.12 && x > x0 - 0.05 && x < x1 + 0.05 && y > y0 - 0.05 && y < y1 + 0.05) perto.push(i)
  }
  // Média dos planos tangentes dos vértices vizinhos: segue a curva sem copiar os degraus da malha
  const projetar = (x, y) => {
    let s = 0, z = 0, nx = 0, ny = 0, nz = 0
    for (const i of perto) {
      const dx = x - P.getX(i), dy = y - P.getY(i), d = dx * dx + dy * dy
      if (d > 0.0032) continue
      const p = 1 / (d + 0.00012) ** 2, a = N.getX(i), b = N.getY(i), c = N.getZ(i)
      s += p; z += p * (P.getZ(i) - (a * dx + b * dy) / c); nx += p * a; ny += p * b; nz += p * c
    }
    const h = Math.hypot(nx, ny, nz) || 1
    return s ? [z / s, nx / h, ny / h, nz / h] : [0, 0, 0, sinal]
  }
  const pos3 = [], nor = [], idx = [], n = fora.length
  for (let r = 0; r <= aneis; r++) for (let i = 0; i < n; i++) {
    const k = r / aneis, [ax, ay] = dentro ? dentro[i] : centro, x = ax + (fora[i][0] - ax) * k, y = ay + (fora[i][1] - ay) * k
    const [z, a, b, c] = projetar(x, y), sobe = alto * (r === aneis || (dentro && r === 0) ? 0.35 : 1)
    pos3.push(x + a * sobe, y + b * sobe, z + c * sobe); nor.push(a, b, c)
    if (r < aneis) {
      const p = r * n + i, q = r * n + (i + 1) % n
      if (costas) idx.push(p, q, p + n, q, q + n, p + n)
      else idx.push(p, p + n, q, q, p + n, q + n)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos3, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return comMaterial(pintar(g, cor), material)
}

// Número 10 de camisa; h é a meia altura
export function dez(base, x, y, h, cor, extra) {
  const s = extra?.costas ? -1 : 1, e = h * 0.3
  return [
    adesivo(base, retangulo(x - s * h * 0.62, y, e, h), cor, { aneis: 2, ...extra }),
    adesivo(base, oval(x + s * h * 0.42, y, h * 0.62, h), cor, { dentro: oval(x + s * h * 0.42, y, h * 0.62 - e * 1.5, h - e * 1.6), aneis: 2, ...extra }),
  ]
}

// Cordão que afina nas pontas: sobrancelha, cílio, risco de cabelo, alça
export function traco(pontos, r, cor, { afina = 0.8, passos = 12, voltas = 6, material = [0.65, 0, 0], fechado = false } = {}) {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)), fechado)
  const g = new THREE.TubeGeometry(curva, passos, r, voltas, fechado), P = g.attributes.position, c = new THREE.Vector3()
  if (!fechado) for (let i = 0; i <= passos; i++) {
    const k = 1 - afina * Math.abs(i / passos * 2 - 1) ** 2.4
    curva.getPointAt(i / passos, c)
    for (let j = 0; j <= voltas; j++) { const n = i * (voltas + 1) + j; P.setXYZ(n, c.x + (P.getX(n) - c.x) * k, c.y + (P.getY(n) - c.y) * k, c.z + (P.getZ(n) - c.z) * k) }
  }
  return comMaterial(pintar(g, cor), material)
}

// ---------- cabeça ----------
export function cabeca(pele, { tintas = [], queixo = [0.2, 0.13, 0.2], bochecha = 1, passo = 0.047 } = {}) {
  return esculpir([
    elip([0, 1.38, 0], [0.365, 0.36, 0.33], pele, { k: 0.06 }),
    ...par((l) => elip([l * 0.15, 1.235, 0.095], [0.175 * bochecha, 0.14 * bochecha, 0.185], pele, { k: 0.1 })),
    elip([0, 1.15, 0.07], queixo, pele, { k: 0.1 }),
    ...par((l) => elip([l * 0.36, 1.32, -0.015], [0.055, 0.09, 0.055], pele, { k: 0.02 })),
    cap([0, 0.94, -0.01], [0, 1.1, 0], 0.105, pele, { k: 0.03 }),
  ], { passo, tintas, material: [0.62, 0, 0] })
}
export const nariz = (cor, r = 0.052, y = 1.29, z = 0.325) => pos(bola(r, cor, 1.12, 0.92, 0.95, 12), 0, y, z)
export const corado = (base, cor, x = 0.225, y = 1.225) => par((l) => adesivo(base, oval(l * x, y, 0.06, 0.042), cor, { alto: 0.003 }))

// Olho grande: branco, íris, pupila e brilho, com a pálpebra marcada em cima
export function olhos(iris, { x = 0.135, y = 1.385, r = 0.085, cilio = 0.013, cilios = false } = {}) {
  return [
    ['olhos', ...par((l) => pos(bola(r, '#fffdf8', 1, 1.16, 0.5, 14), l * x, y, 0.292, -0.08, l * 0.3)),
      ...par((l) => traco([[l * (x - r * 0.95), y + r * 0.55, 0.322], [l * x, y + r * 1.17, 0.325], [l * (x + r * 0.98), y + r * 0.55, 0.285]], cilio, '#24140f', { afina: 0.5 })),
      ...(cilios ? par((l) => [0.25, 0.62, 1].map((k) => traco([[l * (x + r * (0.5 + k * 0.42)), y + r * (1.12 - k * 0.45), 0.318 - k * 0.028], [l * (x + r * (0.72 + k * 0.62)), y + r * (1.5 - k * 0.42), 0.325 - k * 0.03]], 0.009, '#24140f', { passos: 2, voltas: 4 }))).flat() : [])],
    ['pupilas',
      ...par((l) => pos(bola(r * 0.67, iris, 1, 1.08, 0.36, 12), l * (x - 0.008), y - 0.004, 0.319, -0.08, l * 0.26)),
      ...par((l) => pos(bola(r * 0.42, '#160d0b', 1, 1.08, 0.36, 10), l * (x - 0.01), y - 0.004, 0.334, -0.08, l * 0.26)),
      ...par((l) => pos(bola(r * 0.2, '#ffffff', 1, 1, 0.5, 6), l * x + 0.016, y + 0.028, 0.349))],
  ]
}
// Olho fechado de tanto rir (arco para cima)
export const olhosFechados = (x = 0.135, y = 1.37, r = 0.08, cor = '#24140f') => ['fecha', ...par((l) => traco([[l * (x - r), y - 0.02, 0.325], [l * (x - r * 0.5), y + 0.032, 0.336], [l * (x + r * 0.35), y + 0.034, 0.326], [l * (x + r), y - 0.024, 0.284]], 0.015, cor, { afina: 0.55 }))]
export const sobrancelhas = (cor, { x = 0.135, y = 1.515, larg = 0.09, r = 0.022, cai = 0.012 } = {}) => par((l) => ['sobr' + lado(l), traco([[l * (x - larg), y - cai, 0.318], [l * (x - larg * 0.1), y + 0.018, 0.314], [l * (x + larg), y - 0.012, 0.262]], r, cor, { afina: 0.62 })])

// Boca aberta com dentes e língua. w: meia largura; h: abertura; curva: quanto os cantos sobem
export function bocona(base, { y = 1.2, w = 0.13, h = 0.1, curva = 0.03, lingua = true } = {}) {
  const n = 12, borda = (inicio, fim, f) => Array.from({ length: n }, (_, i) => { const u = inicio + (fim - inicio) * i / (n - 1); return [u * w, f(u)] })
  const cima = (u) => y + curva * u * u, baixo = (u) => cima(u) - h * (1 - u * u) ** 0.62
  return [
    adesivo(base, [...borda(-1, 1, baixo), ...borda(0.96, -0.96, cima)], '#4d1016', { alto: 0.005 }),
    adesivo(base, [...borda(-0.88, 0.88, (u) => cima(u) - h * 0.44 * (1 - u ** 4) ** 0.6 - 0.004), ...borda(0.86, -0.86, (u) => cima(u) - 0.006)], '#fffdf6', { alto: 0.009, aneis: 3 }),
    ...(lingua ? [adesivo(base, oval(0, y - h * 0.76, w * 0.48, h * 0.17), '#ee6f73', { alto: 0.009, aneis: 3 })] : []),
  ]
}
export const bocaTriste = (cor = '#4d1016', y = 1.165) => ['triste', traco([[-0.085, y - 0.032, 0.292], [0, y + 0.012, 0.318], [0.085, y - 0.032, 0.292]], 0.014, cor)]

// ---------- mãos ----------
// Em repouso os dedos apontam para baixo e a palma para trás: com o cotovelo dobrado, a palma fica de frente.
const DEDOS = {
  aberta: { giro: [0.5, 0.17, -0.14, -0.46], dobra: [0, 0, 0, 0], polegar: [-0.14, -0.045, -0.005] },
  solta: { giro: [0.2, 0.07, -0.05, -0.17], dobra: [0.5, 0.42, 0.42, 0.36], polegar: [-0.105, -0.085, -0.03] },
  shaka: { giro: [0.78, 0, 0, 0], dobra: [0, 9, 9, 9], polegar: [-0.175, -0.05, 0.005] },
  segura: { giro: [0.1, 0.04, -0.04, -0.1], dobra: [1.1, 1.1, 1.1, 1.1], polegar: [-0.09, -0.075, -0.075] },
  punho: { giro: [0, 0, 0, 0], dobra: [9, 9, 9, 9], polegar: [-0.05, -0.095, -0.06] },
}
export function mao(l, pele, gesto = 'solta', { t = 1, passo = 0.0285 } = {}) {
  const d = DEDOS[gesto], c = [0.374, 0.5, 0.018], em = (x, y, z) => [c[0] * l + x * l * t, c[1] + y * t, c[2] + z * t]
  const dedos = d.giro.map((g, i) => {
    const x = 0.06 - i * 0.04, dob = d.dobra[i], comp = [0.074, 0.092, 0.095, 0.086][i]
    if (dob === 9) return cap(em(x, -0.062, 0), em(x * 0.92, -0.07, -0.052), 0.0275 * t, pele, { k: 0.008 })
    return cap(em(x, -0.05, 0), em(x + Math.sin(g) * comp, -0.05 - Math.cos(g) * comp * Math.cos(dob * 0.7), -Math.sin(dob * 0.9) * comp), [0.0285 * t, 0.0255 * t], pele, { k: 0.008 })
  })
  return esculpir([
    elip(em(0, -0.005, 0), [0.083 * t, 0.077 * t, 0.045 * t], pele, { k: 0.015 }),
    cap(em(0, 0.1, -0.004), em(0, 0.03, 0), 0.055 * t, pele, { k: 0.03 }),
    ...dedos, cap(em(-0.055, 0.02, -0.005), em(...d.polegar), [0.032 * t, 0.028 * t], pele, { k: 0.014 }),
  ], { passo, material: [0.62, 0, 0] })
}

// ---------- membros ----------
// Tubo macio de raio variável por uma lista de anéis [x, y, z, raio, cor?]. Cada peça de roupa é um tubo
// próprio, então a troca de cor é uma linha nítida, não um borrão. ponta: quanto cada fim arredonda.
export function cano(aneis, cor, { voltas = 11, passos = 6, ponta = [1, 1], oval: chato = 1, material = [0.62, 0, 0] } = {}) {
  const curva = new THREE.CatmullRomCurve3(aneis.map((a) => new THREE.Vector3(a[0], a[1], a[2]))), n = aneis.length - 1
  const cores = aneis.map((a) => new THREE.Color(a[4] ?? cor)), seq = [], T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1)
  const em = (k) => { const f = Math.min(k * n, n - 1e-6), i = Math.floor(f), u = f - i; return { p: curva.getPoint(k), t: curva.getTangent(k), r: aneis[i][3] + (aneis[i + 1][3] - aneis[i][3]) * u, c: cores[i].clone().lerp(cores[i + 1], u) } }
  const domo = (e, l, forca) => [0.02, 0.5, 0.85].map((q) => ({ ...e, p: e.p.clone().addScaledVector(e.t, l * e.r * forca * Math.sqrt(1 - q * q)), r: e.r * q }))
  const meio = Array.from({ length: passos + 1 }, (_, i) => em(i / passos))
  seq.push(...domo(meio[0], -1, ponta[0]), ...meio, ...domo(meio[passos], 1, ponta[1]).reverse())
  const pos3 = [], cor3 = [], ind = []
  for (const [j, e] of seq.entries()) {
    T.copy(e.t); A.crossVectors(Math.abs(T.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : Z, T).normalize(); B.crossVectors(T, A)
    for (let i = 0; i < voltas; i++) {
      const g = i / voltas * Math.PI * 2, c = Math.cos(g) * e.r, d = Math.sin(g) * e.r * chato
      pos3.push(e.p.x + A.x * c + B.x * d, e.p.y + A.y * c + B.y * d, e.p.z + A.z * c + B.z * d); cor3.push(e.c.r, e.c.g, e.c.b)
      if (j) { const m = (i + 1) % voltas, x = (j - 1) * voltas, y = j * voltas; ind.push(x + i, x + m, y + i, x + m, y + m, y + i) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos3, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor3, 3)); g.setIndex(ind); g.computeVertexNormals()
  const s = g.toNonIndexed(), k = s.attributes.position.count
  s.setAttribute('mat', new THREE.Float32BufferAttribute(Array.from({ length: k * 3 }, (_, i) => material[i % 3]), 3))
  return s
}
const PANO = [0.82, 0, 0]
// Anel de tecido (punho, barra, faixa) em volta de um ponto, no rumo dado
export const aba = (p, rumo, r, alt, cor, extra = {}) => cano([[p[0] - rumo[0] * alt, p[1] - rumo[1] * alt, p[2] - (rumo[2] ?? 0) * alt, r], [p[0] + rumo[0] * alt, p[1] + rumo[1] * alt, p[2] + (rumo[2] ?? 0) * alt, r]], cor, { passos: 1, ponta: [0.18, 0.18], material: PANO, voltas: 16, ...extra })

export const braco = (l, pele, { manga, punho, longa = false, r = 0.078, extra = [] } = {}) => [dobra('braco' + lado(l), 'ante' + lado(l), 0.66, 0.78),
  cano([[l * 0.2, 0.9, 0, r + 0.008], [l * 0.285, 0.8, 0, r + 0.004], [l * 0.335, 0.7, 0.002, r], [l * 0.362, 0.62, 0.008, r * 0.92], [l * 0.374, 0.545, 0.014, r * 0.76]], pele, { passos: 10 }),
  ...(manga ? [longa ? cano([[l * 0.18, 0.905, 0, 0.1], [l * 0.28, 0.8, 0, 0.102], [l * 0.335, 0.7, 0.002, 0.096], [l * 0.364, 0.61, 0.01, 0.086]], manga, { passos: 10, ponta: [1, 0.2], material: PANO })
    : cano([[l * 0.175, 0.905, 0, 0.1], [l * 0.24, 0.85, 0, 0.114], [l * 0.293, 0.775, 0, 0.124]], manga, { passos: 5, ponta: [1, 0.18], material: PANO, voltas: 16 })] : []),
  ...(punho ? [longa ? aba([l * 0.364, 0.612, 0.01], [l * 0.1, -0.99], 0.09, 0.014, punho) : aba([l * 0.289, 0.782, 0], [l * 0.5, -0.86], 0.129, 0.014, punho)] : []), ...extra]

// Perna: pele, calça (até a bainha) e meia (até `alto`), cada uma no seu tubo
export const perna = (l, pele, { calca, bainha = 0.34, folga = 0.122, barra, meia, alto = 0.24, faixa, r = 0.086 } = {}) => {
  const x = l * 0.112
  return [dobra('coxa' + lado(l), 'canela' + lado(l), 0.27, 0.39),
    cano([[x, 0.5, 0, r + 0.014], [x, 0.36, 0, r + 0.006], [x, 0.24, -0.004, r], [x, 0.1, 0, r - 0.014]], pele, { passos: 5 }),
    ...(calca ? [cano([[x * 0.94, 0.54, 0, folga - 0.012], [x, 0.44, 0, folga], [x * 1.03, bainha, 0, folga + 0.012]], calca, { passos: bainha < 0.25 ? 10 : 5, ponta: [0.7, 0.14], voltas: 16, material: PANO })] : []),
    ...(barra ? [aba([x * 1.03, bainha + 0.004, 0], [0, 1], folga + 0.018, 0.015, barra)] : []),
    ...(meia ? [cano([[x, alto, 0, r + 0.014], [x, 0.17, 0, r + 0.008], [x, 0.09, 0, r + 0.006]], meia, { passos: 4, ponta: [0.16, 0.3], material: PANO })] : []),
    ...(faixa ? [aba([x, alto - 0.026, 0], [0, 1], r + 0.0185, 0.009, faixa)] : [])]
}

// Calçado gordo com sola alta e biqueira
export const calcado = (l, cor, { sola = '#ffffff', bico = cor, extra = [] } = {}) => {
  const x = l * 0.124
  return ['pe' + lado(l), esculpir([
    elip([x, 0.095, 0.07], [0.108, 0.084, 0.165], cor, { k: 0.03 }),
    elip([x, 0.135, -0.03], [0.1, 0.085, 0.1], cor, { k: 0.04 }),
  ], { passo: 0.0381, material: [0.5, 0, 0] }),
  pos(bola(0.1, bico, 1.05, 0.66, 0.94, 12), x, 0.082, 0.152), pos(caixa(0.226, 0.062, 0.386, sola, 0.03), x, 0.034, 0.052), ...extra]
}

// Tronco com ombros; `barriga` engorda. Devolve só a geometria: ela também serve de base para adesivos.
export const tronco = (cor, { barriga = 1, quadril, extra = [], tintas = [], material = [0.8, 0, 0], passo = 0.0485 } = {}) => esculpir([
  elip([0, 0.79, 0], [0.225 * barriga, 0.235, 0.18 * barriga], cor, { k: 0.06 }),
  ...par((l) => elip([l * 0.15, 0.895, 0], [0.105, 0.09, 0.1], cor, { k: 0.05 })),
  elip([0, 0.655, 0.005], [0.222 * barriga, 0.13, 0.185 * barriga], quadril ?? cor, { k: 0.05 }), ...extra,
], { passo, tintas, material })
export const bacia = (cor, r = 1) => ['quadril', esculpir([elip([0, 0.55, 0], [0.225 * r, 0.115, 0.18 * r], cor, { k: 0.05 }), ...par((l) => elip([l * 0.112, 0.5, 0], [0.118 * r, 0.08, 0.125 * r], cor, { k: 0.03 }))], { passo: 0.0462, material: [0.82, 0, 0] })]

// Babado: pano de revolução que abre de (y0, r0) até (y1, r1), com a beira ondulada e fechada por dentro
export function babado([y0, r0], [y1, r1], cor, { beira = cor, ondas = 10, amp = 0.022, voltas = 40, fundo = 0.92, x = 0, z = 0 } = {}) {
  const niveis = [[0, 0, 0], [0.35, 0.16, 0.2], [0.75, 0.7, 0.7], [0.93, 0.93, 0.95], [1, 1, 1], [0.95, 0.9, 1], [0.6, 0.25, 0]], P = [], K = [], ind = [], c = new THREE.Color(cor), b = new THREE.Color(beira)
  niveis.forEach(([ky, kr, ka], j) => {
    for (let i = 0; i < voltas; i++) {
      const a = i / voltas * DOIS_PI, o = Math.cos(a * ondas) * amp * ka, r = r0 + (r1 - r0) * kr + o
      P.push(x + Math.sin(a) * r, y0 + (y1 - y0) * ky - o * 0.5, z + Math.cos(a) * r * fundo); K.push(...(j === 3 || j === 4 ? b : c).toArray())
      if (j) { const m = (i + 1) % voltas, p = (j - 1) * voltas, q = j * voltas; ind.push(p + i, q + i, p + m, p + m, q + i, q + m) }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ind); g.computeVertexNormals()
  const s = g.toNonIndexed(), n = s.attributes.position.count
  s.setAttribute('mat', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => PANO[i % 3]), 3))
  return s
}

// Pé descalço, com os dedos
export const descalco = (l, pele, extra = []) => {
  const x = l * 0.122
  return ['pe' + lado(l), esculpir([
    elip([x, 0.06, 0.05], [0.082, 0.056, 0.145], pele, { k: 0.03 }), elip([x, 0.095, -0.035], [0.074, 0.08, 0.074], pele, { k: 0.04 }),
    ...[-0.056, -0.018, 0.016, 0.046, 0.07].map((d, i) => elip([x + l * d, 0.042, 0.19 - i * i * 0.0035], [i ? 0.02 : 0.03, 0.028, 0.034], pele, { k: 0.008 })),
  ], { passo: 0.0277, material: [0.62, 0, 0] }), ...extra]
}
// Cabelo: casco que cobre o crânio e deixa o rosto livre. testa: altura da linha do cabelo
export const casco = (cor, { testa = 1.56, largo = 0.29, r = [0.395, 0.365, 0.35], tintas } = {}) => esculpir([
  elip([0, 1.415, -0.05], r, cor), elip([0, testa - 0.29, 0.36], [largo, 0.29, 0.3], null, { k: 0.03, corta: true }),
  elip([0, 1.0, 0.1], [0.5, 0.17, 0.5], null, { k: 0.03, corta: true }),
], { passo: 0.055, tintas, material: [0.7, 0, 0] })
