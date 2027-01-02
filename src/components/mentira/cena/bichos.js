// Os oito marujos, modelados por código: corpo, cabeça, olhos que piscam, braços que se mexem e o traço de cada bicho.
import * as THREE from 'three'

export const CORES = { polvo: '#9b5de5', tubarao: '#5b8fb9', caranguejo: '#e4572e', pinguim: '#2b2d42', morsa: '#a9714b', papagaio: '#2fbf71', sapo: '#8ac926', gato: '#f4a340' }
export const ROTULOS = { polvo: 'Polvo', tubarao: 'Tubarão', caranguejo: 'Caranguejo', pinguim: 'Pinguim', morsa: 'Morsa', papagaio: 'Papagaio', sapo: 'Sapo', gato: 'Gato' }

const ESFERA = new THREE.SphereGeometry(1, 28, 20)
const CONE = new THREE.ConeGeometry(1, 1, 16)
const CILINDRO = new THREE.CylinderGeometry(1, 1, 1, 16)
const CAPSULA = new THREE.CapsuleGeometry(1, 2, 6, 14)
const TORO = new THREE.TorusGeometry(1, 0.16, 8, 28, Math.PI)

export function fabricaDeMateriais() {
  const cache = new Map()
  const todos = []
  const mat = (cor, extra = {}) => {
    const chave = cor + JSON.stringify(extra)
    let m = cache.get(chave)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.62, ...extra })
      m.userData.original = new THREE.Color(cor)
      cache.set(chave, m)
      todos.push(m)
    }
    return m
  }
  mat.todos = todos
  return mat
}

export function peca(pai, geo, material, [x, y, z] = [0, 0, 0], escala = 1, rot) {
  const m = new THREE.Mesh(geo, material)
  m.position.set(x, y, z)
  if (Array.isArray(escala)) m.scale.set(...escala)
  else m.scale.setScalar(escala)
  if (rot) m.rotation.set(...rot)
  m.castShadow = true
  pai.add(m)
  return m
}

const grupo = (pai, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  pai.add(g)
  return g
}

function olho(cabeca, mat, x, y, z, r) {
  const g = grupo(cabeca, x, y, z)
  peca(g, ESFERA, mat('#fffaf0', { roughness: 0.25 }), [0, 0, 0], r)
  const pupila = grupo(g)
  peca(pupila, ESFERA, mat('#17121f', { roughness: 0.15 }), [0, 0, r * 0.74], r * 0.48)
  peca(pupila, ESFERA, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), [r * 0.18, r * 0.2, r * 1.17], r * 0.13)
  return { g, pupila }
}

function chapeu(cabeca, mat, tipo, cor, y) {
  if (tipo === 'tricorne') {
    const g = grupo(cabeca, 0, y, -0.02)
    peca(g, CILINDRO, mat(cor), [0, 0, 0], [0.52, 0.04, 0.52])
    peca(g, ESFERA, mat(cor), [0, 0.06, 0], [0.33, 0.24, 0.33])
    for (const a of [0, 2.09, 4.19]) peca(g, CAPSULA, mat(cor), [Math.sin(a) * 0.4, 0.08, Math.cos(a) * 0.4], [0.06, 0.16, 0.06], [0, a, Math.PI / 2])
    peca(g, ESFERA, mat('#ffd166', { metalness: 0.6, roughness: 0.3 }), [0, 0.12, 0.32], 0.07)
  } else if (tipo === 'bandana') {
    const g = grupo(cabeca, 0, y - 0.06, 0)
    peca(g, ESFERA, mat(cor), [0, 0, -0.02], [0.44, 0.22, 0.44])
    peca(g, CONE, mat(cor), [0.38, -0.08, -0.22], [0.09, 0.3, 0.09], [0.4, 0, -2.2])
    peca(g, CONE, mat(cor), [0.34, -0.2, -0.26], [0.07, 0.24, 0.07], [0.6, 0, -2.7])
    for (const [x, z] of [[-0.2, 0.34], [0.1, 0.38], [0.28, 0.2]]) peca(g, ESFERA, mat('#fffaf0'), [x, 0.08, z], 0.035)
  }
}

/** Monta um bicho sentado, olhando para +z. Devolve os pontos que a cena anima. */
export function criarBicho(tipo) {
  const mat = fabricaDeMateriais()
  const cor = CORES[tipo]
  const pele = mat(cor)
  const clara = (c) => mat(c)
  const raiz = new THREE.Group()
  const tronco = grupo(raiz, 0, 0.9, 0)
  const cabeca = grupo(tronco, 0, 0.98, 0.04)

  const largura = { morsa: 1.18, caranguejo: 1.22, sapo: 1.05, tubarao: 1.02 }[tipo] ?? 0.94
  peca(tronco, ESFERA, pele, [0, 0.2, 0], [0.56 * largura, 0.68, 0.47])
  const barriga = { tubarao: '#eef3f7', pinguim: '#f7f4ea', morsa: '#c99a73', sapo: '#f3e37c', gato: '#ffe3b8', papagaio: '#ffd23f', polvo: '#c8a2ff', caranguejo: '#ff9b73' }[tipo]
  peca(tronco, ESFERA, clara(barriga), [0, 0.14, 0.17], [0.4 * largura, 0.52, 0.34])
  // cinto de marujo
  peca(tronco, CILINDRO, mat('#4a2c1a'), [0, -0.14, 0.02], [0.54 * largura, 0.11, 0.46])
  peca(tronco, new THREE.BoxGeometry(1, 1, 1), mat('#ffd166', { metalness: 0.65, roughness: 0.3 }), [0, -0.14, 0.48], [0.14, 0.13, 0.05])

  let olhos
  let boca = null
  if (tipo === 'polvo') {
    peca(cabeca, ESFERA, pele, [0, 0.14, -0.04], [0.52, 0.62, 0.5])
    for (const [x, y, z] of [[-0.3, 0.5, 0.18], [0.22, 0.6, 0.16], [0.36, 0.3, 0.26]]) peca(cabeca, ESFERA, clara('#c8a2ff'), [x, y, z], 0.07)
    olhos = [olho(cabeca, mat, -0.19, 0.06, 0.4, 0.15), olho(cabeca, mat, 0.19, 0.06, 0.4, 0.15)]
    boca = peca(cabeca, ESFERA, mat('#4b1d6b'), [0, -0.2, 0.44], [0.09, 0.05, 0.05])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const t = grupo(tronco, Math.sin(a) * 0.42, -0.25, Math.cos(a) * 0.36)
      t.rotation.y = a
      peca(t, CAPSULA, pele, [0, -0.1, 0.18], [0.09, 0.16, 0.09], [-0.9, 0, 0])
      peca(t, ESFERA, pele, [0, -0.26, 0.42], 0.085)
    }
    chapeu(cabeca, mat, 'bandana', '#e63946', 0.62)
  } else if (tipo === 'tubarao') {
    peca(cabeca, ESFERA, pele, [0, 0.08, 0], [0.47, 0.48, 0.5])
    peca(cabeca, CONE, pele, [0, 0.14, 0.52], [0.3, 0.52, 0.22], [Math.PI / 2, 0, 0])
    peca(cabeca, ESFERA, clara('#eef3f7'), [0, -0.13, 0.22], [0.4, 0.24, 0.4])
    boca = peca(cabeca, ESFERA, mat('#5a1220'), [0, -0.14, 0.53], [0.22, 0.06, 0.1])
    for (let i = -3; i <= 3; i++) peca(cabeca, CONE, mat('#ffffff'), [i * 0.062, -0.105, 0.6 - Math.abs(i) * 0.02], [0.028, 0.08, 0.028], [Math.PI, 0, 0])
    peca(cabeca, CONE, pele, [0, 0.6, -0.14], [0.08, 0.46, 0.22], [-0.45, 0, 0])
    olhos = [olho(cabeca, mat, -0.27, 0.22, 0.34, 0.1), olho(cabeca, mat, 0.27, 0.22, 0.34, 0.1)]
    peca(cabeca, new THREE.BoxGeometry(1, 1, 1), mat('#17121f'), [0.27, 0.22, 0.45], [0.2, 0.17, 0.03])
    peca(cabeca, CILINDRO, mat('#17121f'), [0.02, 0.3, 0.2], [0.44, 0.02, 0.42], [0, 0, -0.25])
  } else if (tipo === 'caranguejo') {
    peca(cabeca, ESFERA, pele, [0, -0.08, 0], [0.62, 0.38, 0.42])
    olhos = []
    for (const x of [-0.24, 0.24]) {
      peca(cabeca, CILINDRO, pele, [x, 0.28, 0.06], [0.055, 0.34, 0.055], [0, 0, -x * 0.5])
      olhos.push(olho(cabeca, mat, x * 1.16, 0.5, 0.08, 0.15))
    }
    boca = peca(cabeca, TORO, mat('#5a1220'), [0, -0.08, 0.41], [0.16, 0.1, 0.1], [0, 0, Math.PI])
    for (const x of [-0.34, 0.34]) peca(cabeca, ESFERA, clara('#ff9b73'), [x, -0.1, 0.34], [0.09, 0.07, 0.05])
    chapeu(cabeca, mat, 'tricorne', '#1d3557', 0.22)
  } else if (tipo === 'pinguim') {
    peca(cabeca, ESFERA, pele, [0, 0.06, 0], [0.45, 0.46, 0.43])
    for (const x of [-0.16, 0.16]) peca(cabeca, ESFERA, mat('#f7f4ea'), [x, 0.05, 0.25], [0.22, 0.27, 0.2])
    peca(cabeca, CONE, mat('#ff9f1c'), [0, -0.07, 0.55], [0.13, 0.3, 0.09], [Math.PI / 2, 0, 0])
    boca = peca(cabeca, CONE, mat('#e07a00'), [0, -0.15, 0.5], [0.09, 0.18, 0.05], [Math.PI / 2, 0, 0])
    olhos = [olho(cabeca, mat, -0.15, 0.13, 0.39, 0.1), olho(cabeca, mat, 0.15, 0.13, 0.39, 0.1)]
    chapeu(cabeca, mat, 'bandana', '#2a9d8f', 0.46)
  } else if (tipo === 'morsa') {
    peca(cabeca, ESFERA, pele, [0, 0.06, 0], [0.48, 0.45, 0.45])
    for (const x of [-0.16, 0.16]) {
      peca(cabeca, ESFERA, clara('#d9a878'), [x, -0.12, 0.38], [0.2, 0.15, 0.16])
      for (const [dx, dy] of [[-0.06, 0.02], [0.03, -0.03], [0.07, 0.04]]) peca(cabeca, ESFERA, mat('#5c3a24'), [x + dx, -0.12 + dy, 0.535], 0.016)
      peca(cabeca, CONE, mat('#fffaf0', { roughness: 0.3 }), [x * 0.85, -0.4, 0.42], [0.055, 0.38, 0.055], [Math.PI - 0.12, 0, 0])
    }
    peca(cabeca, ESFERA, mat('#3d2415'), [0, 0, 0.5], [0.1, 0.07, 0.07])
    boca = peca(cabeca, ESFERA, mat('#5a1220'), [0, -0.27, 0.34], [0.12, 0.05, 0.08])
    olhos = [olho(cabeca, mat, -0.18, 0.18, 0.37, 0.085), olho(cabeca, mat, 0.18, 0.18, 0.37, 0.085)]
    chapeu(cabeca, mat, 'tricorne', '#6a040f', 0.42)
  } else if (tipo === 'papagaio') {
    peca(cabeca, ESFERA, pele, [0, 0.07, 0], [0.43, 0.46, 0.42])
    for (const x of [-0.2, 0.2]) peca(cabeca, ESFERA, mat('#f7f4ea'), [x, 0.1, 0.28], [0.17, 0.18, 0.14])
    peca(cabeca, CONE, mat('#ffb703'), [0, -0.01, 0.52], [0.17, 0.34, 0.17], [2.15, 0, 0])
    boca = peca(cabeca, CONE, mat('#333333'), [0, -0.2, 0.4], [0.09, 0.14, 0.09], [1.5, 0, 0])
    olhos = [olho(cabeca, mat, -0.19, 0.13, 0.37, 0.095), olho(cabeca, mat, 0.19, 0.13, 0.37, 0.095)]
    for (const [i, c] of ['#e63946', '#ffb703', '#e63946'].entries()) peca(cabeca, CAPSULA, mat(c), [(i - 1) * 0.1, 0.58, -0.08], [0.045, 0.13, 0.045], [-0.5, 0, (1 - i) * 0.35])
  } else if (tipo === 'sapo') {
    peca(cabeca, ESFERA, pele, [0, -0.03, 0.02], [0.55, 0.36, 0.45])
    olhos = []
    for (const x of [-0.27, 0.27]) {
      peca(cabeca, ESFERA, pele, [x, 0.25, 0.1], 0.2)
      olhos.push(olho(cabeca, mat, x, 0.3, 0.23, 0.14))
    }
    boca = peca(cabeca, TORO, mat('#2f5d0b'), [0, -0.04, 0.46], [0.3, 0.14, 0.14], [0, 0, Math.PI])
    for (const x of [-0.08, 0.08]) peca(cabeca, ESFERA, mat('#2f5d0b'), [x, 0.08, 0.46], 0.025)
    chapeu(cabeca, mat, 'tricorne', '#3a0ca3', 0.44)
  } else {
    peca(cabeca, ESFERA, pele, [0, 0.07, 0], [0.48, 0.43, 0.43])
    for (const x of [-0.28, 0.28]) {
      peca(cabeca, CONE, pele, [x, 0.47, 0], [0.17, 0.32, 0.12], [0, 0, -x])
      peca(cabeca, CONE, mat('#ff8fa3'), [x, 0.45, 0.06], [0.09, 0.2, 0.05], [0, 0, -x])
    }
    for (const x of [-0.1, 0.1]) peca(cabeca, ESFERA, mat('#ffe3b8'), [x, -0.09, 0.37], [0.14, 0.1, 0.1])
    peca(cabeca, ESFERA, mat('#e5566d'), [0, -0.01, 0.46], [0.06, 0.045, 0.045])
    boca = peca(cabeca, ESFERA, mat('#5a1220'), [0, -0.18, 0.39], [0.07, 0.035, 0.05])
    for (const s of [-1, 1]) for (const dy of [-0.06, -0.12]) peca(cabeca, CILINDRO, mat('#fffaf0'), [s * 0.38, dy, 0.34], [0.006, 0.34, 0.006], [0, 0, Math.PI / 2 + s * (dy + 0.09) * 2])
    olhos = [olho(cabeca, mat, -0.18, 0.12, 0.35, 0.12), olho(cabeca, mat, 0.18, 0.12, 0.35, 0.12)]
    chapeu(cabeca, mat, 'bandana', '#1d3557', 0.44)
  }

  // sobrancelhas: é delas que sai a cara de desconfiado
  const sobrancelhas = olhos.map((o, i) => {
    const b = peca(o.g.parent, CAPSULA, mat('#241616'), [o.g.position.x, o.g.position.y + 0.17, o.g.position.z + 0.08], [0.022, 0.055, 0.022], [0, 0, Math.PI / 2])
    b.userData.lado = i ? 1 : -1
    b.userData.y = b.position.y
    return b
  })

  const braco = (lado) => {
    const ombro = grupo(tronco, lado * 0.52 * largura, 0.42, 0.06)
    peca(ombro, CAPSULA, pele, [lado * 0.04, -0.24, 0.02], [0.11, 0.15, 0.11], [0, 0, lado * 0.14])
    const mao = grupo(ombro, lado * 0.09, -0.52, 0.03)
    if (tipo === 'caranguejo') {
      peca(mao, ESFERA, pele, [0, 0, 0.02], [0.17, 0.2, 0.14])
      peca(mao, CONE, pele, [lado * 0.08, -0.22, 0.04], [0.07, 0.24, 0.07], [Math.PI, 0, lado * 0.25])
      peca(mao, CONE, pele, [-lado * 0.08, -0.2, 0.04], [0.055, 0.2, 0.055], [Math.PI, 0, -lado * 0.3])
    } else peca(mao, ESFERA, pele, [0, 0, 0], 0.15)
    return { ombro, mao }
  }

  return { tipo, raiz, tronco, cabeca, olhos, boca, sobrancelhas, bracoE: braco(-1), bracoD: braco(1), materiais: mat.todos }
}
