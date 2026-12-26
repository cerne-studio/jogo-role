import * as THREE from 'three'
import { material } from './base.js'
import { CANAL, ESTADIO, FAIXA, RUA, canalEm, costa, materialContato } from './chao.js'
import { ELIPSE, MAPAS } from '../layout.js'
import { LADO_DADO, ladoDoDado } from '../camera.js'
import { criarBalanco } from '../fisica.js'
import {
  bola, caixa, criarObra, geoArbusto, geoArvore, geoBarco, geoBonde, geoCadeira, geoCarro, geoGaivota, geoGuardaSol,
  geoPalmeira, geoTuristaCabeca, geoTuristaCorpo, macia, matriz, pintar, placaReta, repetir, tubo,
} from './pecas.js'

const CASAS = MAPAS.santos
const BONDE = { x: 3.6, z: -4.7, curso: 6.2 }
// onde o pandeiro do dado aparece em cada casa: poste ou banco ali atravessaria a mesa
const MESAS = Object.keys(CASAS).map(id => { const l = ladoDoDado(id); return { x: CASAS[id].x + l.x * LADO_DADO, z: CASAS[id].z + l.z * LADO_DADO } })
const FUNDO = { sombra: false, oclusor: false }
const DISCRETO = { sombra: false }

// ── onde pode construir ──────────────────────────────────────────────────────
// Mesmas contas do shader do chão: distância até a beira do calçadão (negativo = em cima dele).
const RAMOS = [[17, 18, 19, 20, 25], [17, 21, 22, 23, 24, 25]]
function passeio(x, z) {
  const f = Math.hypot(x / ELIPSE.a, z / ELIPSE.b)
  const anel = (f - 1) * f / Math.max(1e-4, Math.hypot(x / ELIPSE.a ** 2, z / ELIPSE.b ** 2))
  let galho = Infinity
  for (const ids of RAMOS) for (let i = 1; i < ids.length; i++) {
    const a = CASAS[ids[i - 1]], b = CASAS[ids[i]], dx = b.x - a.x, dz = b.z - a.z
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    galho = Math.min(galho, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
  }
  return Math.min(Math.abs(anel) - FAIXA, galho - 1.75)
}
function livre(x, z, folga = .6) {
  return passeio(x, z) > folga && Math.abs(z - RUA.z) > RUA.meia + folga && Math.abs(x - canalEm(z)) > CANAL.meia + folga
    && costa(x) - z > 1.6 + folga && Math.hypot((x - ESTADIO.x) / (ESTADIO.rx + folga), (z - ESTADIO.z) / (ESTADIO.rz + folga)) > 1
    && !(Math.abs(z - BONDE.z) < .8 + folga && Math.abs(x - BONDE.x) < BONDE.curso + 2.4 + folga)
}

// ── canal ────────────────────────────────────────────────────────────────────

function guarda(obra, a, b) {
  const comp = Math.hypot(b.x - a.x, b.z - a.z), giro = -Math.atan2(b.z - a.z, b.x - a.x)
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, n = Math.max(2, Math.round(comp / .62))
  for (const [y, h, d] of [[.68, .11, .2], [.36, .07, .1]]) obra.poe(macia(comp, h, d, .03), '#ffffff', [mx, y, mz, 1, 1, 1, giro], DISCRETO)
  for (let i = 0; i <= n; i++) {
    const t = i / n, ponta = i === 0 || i === n
    obra.poe(ponta ? macia(.26, .92, .26, .04) : caixa(.12, .66, .12), '#ffffff', [a.x + (b.x - a.x) * t, ponta ? .44 : .33, a.z + (b.z - a.z) * t, 1, 1, 1, giro])
  }
  // testeira da ponte, por cima da água
  obra.poe(caixa(comp, .42, .16), '#d9d2c4', [mx, -.2, mz, 1, 1, 1, giro], FUNDO)
}

function canal(obra, g) {
  const passo = .25, fim = 20, comeco = -46, tampado = (x, z) => passeio(x, z) < .1 || Math.abs(z - RUA.z) - RUA.meia < .3
  const cortes = { [-1]: [], 1: [] }
  for (const lado of [-1, 1]) {
    const x = z => canalEm(z) + lado * (CANAL.meia + .02)
    let abre = null
    const murar = (z0, z1) => {
      const comp = Math.hypot(z1 - z0, x(z1) - x(z0)), giro = Math.atan2(x(z1) - x(z0), z1 - z0), mz = (z0 + z1) / 2
      obra.poe(caixa(.34, .2, comp), '#e6dfd1', [x(mz) + lado * .15, .06, mz, 1, 1, 1, giro], DISCRETO)
      obra.poe(caixa(.2, .8, comp), '#a9a59c', [x(mz) + lado * .1, -.4, mz, 1, 1, 1, giro], FUNDO)
    }
    for (let z = comeco; z <= fim; z += passo) {
      const molhado = costa(x(z)) - z < 1.4, coberto = molhado || tampado(x(z), z)
      if (!coberto && abre === null) { abre = z; if (z > comeco) cortes[lado].push({ x: x(z), z }) }
      if (coberto && abre !== null) { murar(abre, z); if (!molhado) cortes[lado].push({ x: x(z), z }); abre = null }
    }
    if (abre !== null) murar(abre, fim)
  }
  // Guarda-corpo branco onde o calçadão e a avenida passam por cima.
  for (let i = 0; i < Math.min(cortes[-1].length, cortes[1].length); i++) guarda(obra, cortes[-1][i], cortes[1][i])

  // Passarela branca em arco, dentro do jardim.
  const z0 = .4, xc = canalEm(z0)
  for (let i = -3; i <= 3; i++) {
    const y = .34 - .035 * i * i, x = xc + i * .5
    obra.poe(caixa(.52, .14, 1.3), i % 2 ? '#f4ead6' : '#e8dcc3', [x, y, z0])
    for (const s of [-1, 1]) {
      obra.poe(tubo(.05, .05, .6, 6), '#ffffff', [x, y + .32, z0 + s * .62], DISCRETO)
      obra.poe(caixa(.56, .08, .1), '#ffffff', [x, y + .62, z0 + s * .62, 1, 1, 1, 0, -.07 * i], DISCRETO)
    }
  }

  const agua = new THREE.Mesh(new THREE.PlaneGeometry(CANAL.meia * 2 + .1, fim - comeco, 1, 1).rotateX(-Math.PI / 2), material(g, '#17a3b0', { roughness: .22 }))
  agua.position.set(canalEm((fim + comeco) / 2), CANAL.agua, (fim + comeco) / 2)
  agua.rotation.y = Math.atan(CANAL.inclina)
  agua.receiveShadow = true; agua.userData.oclusor = false; g.add(agua)
}

// ── cidade ───────────────────────────────────────────────────────────────────

function predio(obra, { x, z, l = 3, h = 5, p = 2.6, cor, beira = '#ffffff', varanda = true, toldo = '#ff5a4e', giro = 0, longe = false }) {
  const base = matriz(x, 0, z, 1, 1, 1, giro), op = longe ? FUNDO : {}
  const poe = (geo, c, y, dx = 0, dz = 0, o = FUNDO) => obra.poe(geo, c, base.clone().multiply(matriz(dx, y, dz)), o)
  poe(longe ? caixa(l, h, p) : macia(l, h, p, .14), cor, h / 2, 0, 0, op)
  poe(caixa(l + .26, .26, p + .26), beira, h + .02)
  poe(caixa(l * .34, .6, p * .4), beira, h + .4, l * .18, -p * .1)
  const andares = Math.max(1, Math.floor((h - 1.5) / 1.05)), cols = Math.max(2, Math.round(l / .95)), vao = (l - .3) / cols
  for (let a = 0; a < andares; a++) {
    const y = 1.98 + a * 1.05
    for (let c = 0; c < cols; c++) {
      const dx = (c - (cols - 1) / 2) * vao
      poe(placaReta(vao * .66, .62), '#ffffff', y, dx, p / 2 + .03)
      poe(placaReta(vao * .54, .52), '#2f5d7c', y, dx, p / 2 + .06)
    }
    if (varanda && !longe) {
      poe(caixa(l * .94, .1, .42), beira, y - .4, 0, p / 2 + .2)
      poe(caixa(l * .94, .24, .05), beira, y - .24, 0, p / 2 + .39)
    }
  }
  if (longe) return
  // térreo: vitrine e toldo listrado
  poe(caixa(l * .8, .74, .08), '#2f5d7c', .5, 0, p / 2 + .02)
  const n = 6
  for (let i = 0; i < n; i++) poe(caixa(l * .9 / n, .09, .62).rotateX(.35), i % 2 ? '#ffffff' : toldo, 1.08, (i - (n - 1) / 2) * l * .9 / n, p / 2 + .3)
}

function cidade(obra) {
  const cores = ['#fff3dc', '#e98a62', '#8fd0ea', '#ffd98a', '#f4f0e6', '#f3a7a0', '#9fdcc0']
  const toldos = ['#ff5a4e', '#1f9ed1', '#ffb52e', '#2bb673']
  const frente = [4.4, 6.4, 5, 7.6, 4.2, 6.2, 8.2, 4.6, 6.8, 5.2, 7.2, 4.4]
  frente.forEach((h, i) => {
    const x = -24.4 + i * 4.15 + (i > 3 ? 1.6 : 0)
    predio(obra, { x, z: -20.2 - (i % 3) * .35, l: 3.3, h, cor: cores[i % 7], beira: i % 7 === 4 ? '#e98a62' : '#ffffff', toldo: toldos[i % 4] })
  })
  for (let i = 0; i < 12; i++) predio(obra, { x: -31 + i * 5.6, z: -25.5 - (i % 2) * 1.6, l: 3.8, p: 3, h: 7.5 + (i * 37 % 5) * 1.05, cor: cores[(i * 3 + 2) % 7], longe: true })
  // casarões baixos nas laterais e no jardim
  const casas = [[-27, -8.5, '#ffd98a'], [-28.2, -3.5, '#f3a7a0'], [27, -9, '#8fd0ea'], [28, -4, '#fff3dc'], [-13.6, -2.4, '#8fd0ea'], [-13.4, 1.6, '#ffd98a']]
  for (const [x, z, cor] of casas) {
    const s = Math.abs(x) > 20 ? 1.35 : 1
    const m = matriz(x, 0, z, s, s, s, x < 0 ? .35 : -.35), poe = (geo, c, y, dx = 0, dz = 0, o = FUNDO) => obra.poe(geo, c, m.clone().multiply(matriz(dx, y, dz)), o)
    poe(macia(2.1, 1.3, 1.6, .08), cor, .65, 0, 0, {})
    poe(new THREE.ConeGeometry(1.62, .72, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, .9), '#d9653f', 1.64, 0, 0, {})
    poe(caixa(.38, .78, .06), '#8a4b2a', .42, 0, .81)
    for (const dx of [-.64, .64]) { poe(caixa(.46, .52, .06), '#ffffff', .76, dx, .8); poe(caixa(.34, .4, .06), '#2f5d7c', .76, dx, .82) }
  }
}

// ── Vila Belmiro ─────────────────────────────────────────────────────────────

function placa(texto) {
  if (typeof document === 'undefined') return null
  const tela = document.createElement('canvas'); tela.width = 1024; tela.height = 200
  const c = tela.getContext('2d')
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1024, 200)
  c.fillStyle = '#20242e'; c.fillRect(14, 14, 996, 172)
  c.fillStyle = '#ffffff'; c.font = '900 118px "Arial Black", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.fillText(texto, 512, 106, 940)
  const tex = new THREE.CanvasTexture(tela); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  return tex
}

function estadio(obra, g) {
  const { x, z, rx, rz } = ESTADIO, oval = (geo, cor, op) => obra.poe(geo, cor, [x, 0, z, rx, 1, rz], op)
  const torno = pontos => new THREE.LatheGeometry(pontos.map(p => new THREE.Vector2(...p)), 64)
  const setor = (px, pz) => Math.floor((Math.atan2(pz, px) + Math.PI) / (Math.PI / 32) + .001)
  oval(torno([[1.05, 0], [1.05, .1], [.97, .1]]), '#d9d2c4', FUNDO)
  oval(torno([[.96, 0], [1, 1.42]]), (a, b, c) => (setor(a, c) % 4 === 0 ? '#22262f' : '#ffffff'))
  oval(torno([[1.02, 1.42], [1.02, 1.62], [.93, 1.62], [.93, 1.42]]), '#ffffff')
  // arquibancada em degraus
  const degraus = [[.93, 1.45]]
  for (let i = 0; i < 4; i++) { const r = .87 - i * .07, y = 1.45 - i * .27; degraus.push([r, y], [r, y - .27]) }
  degraus.push([.62, .37])
  oval(torno(degraus), (a, b, c) => (setor(a, c) % 8 < 1 ? '#22262f' : '#e9ecef'), DISCRETO)
  const camisas = ['#ffffff', '#ffd23f', '#ff5a4e', '#30343d', '#48b5e5']
  const peles = ['#8a5533', '#c98a5e', '#f0bd95', '#5f3a24']
  // torcida sentada nos degraus: tronco e cabeça, com alguns lugares vazios
  for (let fila = 0; fila < 4; fila++) for (let i = 0, n = 50 - fila * 4; i < n; i++) {
    const s = i * 7 + fila * 13
    if (s % 9 === 0) continue
    const a = (i + (fila % 2) * .5) / n * Math.PI * 2, r = .9 - fila * .07, y = 1.45 - fila * .27, px = x + Math.cos(a) * rx * r, pz = z + Math.sin(a) * rz * r
    obra.poe(tubo(.08, .14, .3, 5, 1, true), camisas[s % 5], [px, y + .15, pz], FUNDO)
    obra.poe(bola(.115, 0), peles[(s >> 1) % 4], [px, y + .39, pz], FUNDO)
  }
  oval(new THREE.CircleGeometry(.68, 40).rotateX(-Math.PI / 2).translate(0, .3, 0), '#c98f5b', FUNDO)
  for (let i = 0; i < 8; i++) obra.poe(caixa(.6, .06, 2.9), i % 2 ? '#45ad3c' : '#5fc84a', [x + (i - 3.5) * .6, .32, z], FUNDO)
  for (const [dx, dz, w, d] of [[0, 0, .06, 2.7], [-2.25, 0, .06, 2.7], [2.25, 0, .06, 2.7], [0, -1.32, 4.5, .06], [0, 1.32, 4.5, .06], [-1.6, 0, .05, 1.3], [1.6, 0, .05, 1.3], [-1.92, -.65, .65, .05], [-1.92, .65, .65, .05], [1.92, -.65, .65, .05], [1.92, .65, .65, .05]])
    obra.poe(caixa(w, .02, d), '#ffffff', [x + dx, .365, z + dz], FUNDO)
  obra.poe(new THREE.RingGeometry(.4, .46, 24).rotateX(-Math.PI / 2), '#ffffff', [x, .378, z], FUNDO)
  // torres de refletor
  for (const s of [-1, 1]) {
    const tx = x + s * 3.9, tz = z - 2.75
    obra.poe(tubo(.08, .14, 3.5, 6), '#ffffff', [tx, 1.75, tz])
    obra.poe(macia(1.15, .74, .16, .05), '#3a4150', [tx, 3.6, tz])
    for (let i = 0; i < 6; i++) obra.poe(tubo(.13, .13, .08, 10).rotateX(Math.PI / 2), '#fffbe0', [tx - .35 + (i % 3) * .35, 3.43 + Math.floor(i / 3) * .33, tz + .1], FUNDO)
  }
  const tex = placa('VILA BELMIRO')
  const letreiro = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .7), new THREE.MeshStandardMaterial({ color: tex ? '#ffffff' : '#20242e', map: tex, roughness: .7 }))
  letreiro.position.set(x, 1.12, z + rz + .1); letreiro.rotation.x = -.06; letreiro.userData.oclusor = false
  g.add(letreiro)
  obra.poe(macia(3.8, .9, .16, .05), '#ffffff', [x, 1.12, z + rz - .02])
}

// ── morro, nuvens, jardins ───────────────────────────────────────────────────

function morroENuvens(obra, g, mat) {
  const poses = [], cores = [], verdes = ['#4fb344', '#5fc44e', '#43a43d', '#6ace55']
  const morro = (cx, cz, l, h, n) => {
    poses.push(matriz(cx, -1, cz, l, h, l * .62)); cores.push(verdes[2])
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, a = i * 2.39996, r = Math.sqrt(t), alto = Math.sqrt(1 - t * .92)
      const e = l * (.2 + .06 * Math.sin(i * 5.1))
      poses.push(matriz(cx + Math.cos(a) * r * l * .92, h * alto * .9 - 1, cz + Math.abs(Math.sin(a)) * r * l * .56, e, e * .86, e)); cores.push(verdes[i % 4])
    }
  }
  morro(-19, -37, 13, 10, 22); morro(3, -40, 14, 13.5, 24); morro(24, -37, 12, 8.5, 20)
  for (const [x, y, z, s] of [[-30, 21, -62, 3.4], [-8, 27, -68, 4], [16, 23, -64, 3.6], [38, 27, -66, 4.2], [-52, 25, -56, 3.8]])
    for (const [dx, dy, e] of [[0, 0, 1], [1.05, -.12, .74], [-1.08, -.15, .7], [.5, .42, .7], [-.5, .34, .62], [1.8, -.3, .45], [-1.8, -.3, .45]]) {
      poses.push(matriz(x + dx * s, y + dy * s, z, e * s, e * s * .82, e * s * .8)); cores.push('#ffffff')
    }
  repetir(g, pintar(bola(1, 1), '#ffffff'), mat, poses, { ...FUNDO, cores })
  // igrejinha do Monte Serrat no alto do morro
  obra.poe(macia(2.2, 1.9, 2, .08), '#ffffff', [3, 13, -36.5], FUNDO)
  obra.poe(new THREE.ConeGeometry(1.75, 1, 4).rotateY(Math.PI / 4), '#d9653f', [3, 14.4, -36.5], FUNDO)
  obra.poe(macia(.9, 3.2, .9, .06), '#ffffff', [1.6, 13.6, -35.9], FUNDO)
  obra.poe(new THREE.ConeGeometry(.75, 1, 4).rotateY(Math.PI / 4), '#d9653f', [1.6, 15.6, -35.9], FUNDO)
}

function jardins(obra, g, mat) {
  const vaso = (x, z, r = .72) => {
    obra.poe(tubo(r, r + .05, .2, 14), '#d5cfc3', [x, .08, z], FUNDO)
    obra.poe(tubo(r - .13, r - .13, .06, 12), '#5fbf45', [x, .18, z], FUNDO)
  }
  const lugar = lista => lista.filter(([x, z, , folga]) => livre(x, z, folga ?? .6))
  const palmas = [
    ...Array.from({ length: 10 }, (_, i) => [-26.6 + i * 6.1, -18.05, .92, .2]),
    [-6.7, -7, .74], [-7, 4.6, .72], [-1.8, 6.2, .62], [11.2, -7, .72], [13.6, -2.2, .74], [13.2, 1.4, .72], [-11.8, 5, .7], [-12.6, -3.2, .74],
    [22.8, -2, 1], [23, 3.2, 1], [21.8, 7.6, .95], [-23, -1.4, 1], [-22.9, 3.6, 1], [-21.6, 8, .95], [23.6, -12.5, 1], [-23.6, -12.5, 1],
    [16.2, 12.2, .8], [-15.8, 12.6, .8], [12.6, 14.4, .72], [-13, 14.8, .72],
  ]
  const palmeiras = lugar(palmas).map(([x, z, escala], i) => ({ x, z, escala, giro: i * 2.1 }))
  for (const { x, z, escala } of palmeiras) if (z < 9) vaso(x, z, .78 * escala)
  const poses = palmeiras.map(({ x, z, escala, giro }) => matriz(x, .02, z, escala, escala, escala, giro))
  const copa = repetir(g, geoPalmeira(), material(g, '#ffffff', { vertexColors: true, roughness: .78, side: THREE.DoubleSide }), poses)

  const arvores = [], arbustos = []
  for (let z = -8; z <= 8; z += 3.4) { arbustos.push([canalEm(z) + 1.95, z, .95, .1]); arvores.push([canalEm(z + 1.3) - 2.3, z + 1.3, .85, .4]) }
  arvores.push([-4.6, -7.6, .95], [-3.6, .6, 1], [-4.8, 3.2, .85], [1.5, -8.2, .9], [6.4, -8, 1], [11.6, 4.6, .9], [13, -5, .9], [-24.6, -6, 1.3], [-25.6, 1.4, 1.2], [25, -6.4, 1.3], [25.6, .4, 1.2], [-32, -6, 1.5], [32.4, -7.4, 1.5], [-26.6, -13, 1.4], [27, -13.2, 1.4])
  arbustos.push([-2.8, -7.8, 1], [3.8, -8.1, 1], [8.8, -7.4, 1], [-2.2, 3.8, 1], [10.6, -2, 1], [11.4, 2.2, 1], [-4.4, 5.6, .9], [22.2, .6, 1.2], [22, -5, 1.2], [-22.2, 1.2, 1.2], [-22, -5, 1.2], [21.4, -10, 1.2], [-21.4, -10, 1.2])
  const planta = ([x, z, s], i) => matriz(x, 0, z, s, s, s, i * 1.3)
  repetir(g, geoArvore(), mat, lugar(arvores).map(planta))
  repetir(g, geoArbusto(), mat, lugar(arbustos).map(planta), DISCRETO)

  // mancha macia no pé de cada planta: assenta no gramado sem custar sombra
  const pes = [...lugar(arvores).map(([x, z, s]) => [x, z, s * 1.25]), ...lugar(arbustos).map(([x, z, s]) => [x, z, s]), ...palmeiras.map(({ x, z, escala }) => [x, z, escala * 1.3])]
  repetir(g, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), materialContato(.6), pes.map(([x, z, s]) => matriz(x, .012, z, s, 1, s)), FUNDO).receiveShadow = false

  const banco = (x, z, giro) => {
    const m = matriz(x, 0, z, 1, 1, 1, giro), poe = (geo, cor, y, dx, dz) => obra.poe(geo, cor, m.clone().multiply(matriz(dx, y, dz)), DISCRETO)
    for (const dz of [-.16, .06, .28]) poe(caixa(1.4, .08, .17), '#c07a42', .4, 0, dz)
    for (const dy of [.62, .8]) poe(caixa(1.4, .13, .07), '#c07a42', dy, 0, -.3)
    for (const dx of [-.55, .55]) poe(caixa(.08, .38, .5), '#3a4150', .19, dx, 0)
  }
  const poste = (x, z) => {
    obra.poe(tubo(.05, .08, 1.9, 6), '#2b303b', [x, .95, z]); obra.poe(tubo(.15, .18, .16, 8), '#2b303b', [x, .08, z], FUNDO)
    obra.poe(bola(.22, 1), '#ffffff', [x, 2.02, z], DISCRETO)
  }
  // canteiro de borda branca, terra coberta de verde e flores
  const canteiro = (x, z, giro, flor) => {
    const m = matriz(x, 0, z, 1, 1, 1, giro), poe = (geo, cor, dx, y, dz) => obra.poe(geo, cor, m.clone().multiply(matriz(dx, y, dz)), DISCRETO)
    poe(macia(2, .3, .9, .08), '#ffffff', 0, .13, 0); poe(caixa(1.76, .1, .66), '#4f9a3f', 0, .26, 0)
    for (let i = 0; i < 12; i++) poe(new THREE.OctahedronGeometry(.15), i % 3 ? flor : '#fff1c9', -.75 + (i % 6) * .3, .38 + (i % 2) * .05, i < 6 ? -.17 : .17)
  }
  // em volta do passeio do estádio
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) / 12 * Math.PI * 2, x = ESTADIO.x + Math.cos(a) * (ESTADIO.rx + 1.5), z = ESTADIO.z + Math.sin(a) * (ESTADIO.rz + 1.5), giro = Math.atan2(Math.cos(a), Math.sin(a))
    if (!livre(x, z, .5) || [...arvores, ...arbustos, ...palmas].some(p => Math.hypot(p[0] - x, p[1] - z) < 1)) continue
    if (i % 3 === 0) banco(x, z, giro + Math.PI)
    else if (i % 3 === 1) canteiro(x, z, giro, ['#ff5a7a', '#ffb52e', '#b06ce0'][i % 4 % 3])
    else poste(x, z)
  }

  // postes de globo branco na beira do calçadão e bancos de madeira
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + .14, r = 1 + (i % 2 ? 1 : -1) * .001
    const x = Math.cos(a) * (ELIPSE.a - 2.75) * r, z = Math.sin(a) * (ELIPSE.b - 2.75) * r
    if (!livre(x, z, .15) || MESAS.some(m => Math.hypot(m.x - x, m.z - z) < 2.1)) continue
    if (i % 3 === 0) banco(x, z, Math.atan2(x, z) + Math.PI)
    else poste(x, z)
  }
  return { copa, palmeiras, poses }
}

// ── orla ─────────────────────────────────────────────────────────────────────

function praia(obra, g, mat) {
  const sois = [], cadeiras = []
  for (const s of [-1, 1]) for (const [x, z] of [[6.4, 18.6], [9.4, 17.6], [8.6, 20], [12.2, 16.8], [15.2, 14.9], [18.4, 12.4], [21.2, 9.8]]) {
    if (costa(x) - z < 1) continue
    const px = s * x + (s > 0 ? .5 : 0)
    if (Math.abs(px - canalEm(z)) < CANAL.meia + 1.5) continue // boca do canal
    sois.push(matriz(px, 0, z, 1, 1, 1, x, s * .1))
    cadeiras.push(matriz(px - .75, 0, z + .5, 1, 1, 1, .15), matriz(px + .75, 0, z + .5, 1, 1, 1, -.12))
  }
  repetir(g, geoGuardaSol(), material(g, '#ffffff', { vertexColors: true, roughness: .8, side: THREE.DoubleSide }), sois)
  repetir(g, geoCadeira(), mat, cadeiras, DISCRETO)
  for (const [x, z, cor, faixa] of [[4.9, 20.4, '#ffd23f', '#ffffff'], [5.7, 20.6, '#2fb4d8', '#ffffff'], [-5, 20.5, '#ff5a4e', '#ffffff'], [13.6, 14.2, '#ff8a3d', '#ffffff'], [-14.4, 13.8, '#2bb673', '#ffffff']])
    obra.poe(bola(1, 2).scale(.27, .95, .06), px => (Math.abs(px) < .05 ? faixa : cor), [x, .8, z, 1, 1, 1, .1, .12], DISCRETO)
  obra.poe(bola(.28, 2), (x, y, z) => ['#ffffff', '#ff5a4e', '#ffffff', '#2fb4d8', '#ffffff', '#ffd23f'][Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 3)) % 6], [-7.4, .27, 20.3], DISCRETO)
  // cargueiro entrando no porto
  const m = matriz(35, -.1, 7, 1, 1, 1, .5), poe = (geo, cor, x, y, z) => obra.poe(geo, cor, m.clone().multiply(matriz(x, y, z)), FUNDO)
  poe(macia(3, 1.5, 11, .3), '#d8433f', 0, .5, 0); poe(caixa(3.1, .2, 11.1), '#ffffff', 0, 1.2, 0)
  poe(macia(2.5, 2.4, 1.8, .15), '#ffffff', 0, 2.4, -4.2); poe(caixa(2.6, .4, 1.9), '#2f5d7c', 0, 3, -4.2); poe(tubo(.35, .4, 1.4, 10), '#ffb52e', 0, 4.1, -4.4)
  const cont = ['#ffb52e', '#2fb4d8', '#2bb673', '#ff8a3d', '#5c78d6']
  for (let i = 0; i < 18; i++) poe(caixa(.82, .74, 2.1), cont[(i * 3) % 5], -.86 + (i % 3) * .86, 1.65 + Math.floor(i / 9) * .76, -1.9 + Math.floor((i % 9) / 3) * 2.2)
}

export function montarSantos(cena) {
  const g = new THREE.Group(); g.name = 'cenario-santos'; cena.add(g)
  const mat = material(g, '#ffffff', { vertexColors: true, roughness: .74 }), obra = criarObra()
  canal(obra, g); cidade(obra); estadio(obra, g); morroENuvens(obra, g, mat); praia(obra, g, mat)
  const { copa, palmeiras, poses } = jardins(obra, g, mat)

  // trilhos do bonde, com dormentes
  const meio = BONDE.curso + 2.2
  obra.poe(caixa(meio * 2, .05, 1.5), '#d9cfba', [BONDE.x, .02, BONDE.z], FUNDO)
  for (let i = 0; i < 24; i++) obra.poe(caixa(.2, .05, 1.3), '#a5784f', [BONDE.x - meio + .35 + i * (meio * 2 - .7) / 23, .055, BONDE.z], FUNDO)
  for (const s of [-1, 1]) obra.poe(caixa(meio * 2, .07, .1), '#6b7280', [BONDE.x, .1, BONDE.z + s * .5], FUNDO)
  obra.fechar(g, mat)

  const bonde = new THREE.Mesh(geoBonde(), mat)
  bonde.name = 'bonde'; bonde.position.set(BONDE.x, .06, BONDE.z); bonde.castShadow = bonde.receiveShadow = true; g.add(bonde)

  // Tudo que se mexe atualiza só matrizes de instância.
  const solto = (geo, n, op) => {
    const im = repetir(g, geo, mat, Array.from({ length: n }, () => matriz(0, 0, 0)), { sombra: false, oclusor: false, ...op })
    im.frustumCulled = false
    return im
  }
  const carros = solto(geoCarro(), 6, { cores: ['#ffd23f', '#ff5a4e', '#ffffff', '#38b6e0', '#2bb673', '#ff8a3d'] })
  const barcos = solto(geoBarco(), 5), gaivotas = solto(geoGaivota(), 9)
  const camisas = ['#ff5a4e', '#38b6e0', '#ffd23f', '#2bb673', '#b06ce0', '#ff8a3d', '#ffffff', '#ff7fb0']
  const corpos = solto(geoTuristaCorpo(), 8, { cores: camisas }), cabecas = solto(geoTuristaCabeca(), 8)
  const ancoras = [[27.5, 12.5, .9], [-28, 11.5, 1], [-34, 4, 1.2], [-24, 19, .8], [22.5, 19.5, .85]]
  const balanco = criarBalanco(palmeiras), eixo = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3(), m = new THREE.Matrix4(), pe = new THREE.Matrix4()
  const por = (im, i, x, y, z, ry = 0, rx = 0, rz = 0, s = 1, sy = s) => im.setMatrixAt(i, m.compose(v.set(x, y, z), q.setFromEuler(eixo.set(rx, ry, rz)), e.set(s, sy, s)))
  const volta = (n, largo) => ((n % largo) + largo) % largo - largo / 2

  function atualizar(tempo, dt = 0) {
    balanco.atualizar(tempo, dt).forEach(({ lado, frente }, i) => {
      const { x, z } = palmeiras[i]
      m.makeRotationFromEuler(eixo.set(frente, 0, -lado)).setPosition(x, 0, z).multiply(pe.makeTranslation(-x, 0, -z)).multiply(poses[i])
      copa.setMatrixAt(i, m)
    })
    bonde.position.x = BONDE.x + Math.sin(tempo * .32) * BONDE.curso
    bonde.rotation.z = Math.sin(tempo * 5) * .006
    for (let i = 0; i < 6; i++) {
      const ida = i % 2 ? 1 : -1
      por(carros, i, volta(i * 17 + ida * tempo * (2.6 + i * .12), 84), .02 + .012 * Math.sin(tempo * 11 + i), RUA.z + ida * .62, ida > 0 ? 0 : Math.PI)
    }
    ancoras.forEach(([x, z, s], i) => por(barcos, i, x + Math.sin(tempo * .12 + i) * 1.4, -.12 + .09 * Math.sin(tempo * 1.1 + i * 2), z, .7 + i, .05 * Math.sin(tempo * .9 + i), .07 * Math.sin(tempo * 1.3 + i), s))
    for (let i = 0; i < 9; i++) {
      const a = tempo * (.13 + (i % 3) * .02) + i * .7, r = 17 + (i % 4) * 4, bate = .35 + .9 * Math.sin(tempo * 7 + i * 1.7)
      por(gaivotas, i, Math.cos(a) * r, 9.5 + (i % 3) * 1.3, Math.sin(a) * r * .7 - 9, -a, 0, .25, .8, bate)
    }
    for (let i = 0; i < 8; i++) {
      const ida = i % 2 ? 1 : -1, x = volta(i * 7.3 + ida * tempo * (.5 + (i % 3) * .1), 54), y = .07 * Math.abs(Math.sin(tempo * 5 + i)), giro = .06 * Math.sin(tempo * 5 + i)
      por(corpos, i, x, y, -17.75 - (i % 2) * .4, ida * 1.2, 0, giro); por(cabecas, i, x, y, -17.75 - (i % 2) * .4, ida * 1.2, 0, giro)
    }
    for (const im of [copa, carros, barcos, gaivotas, corpos, cabecas]) im.instanceMatrix.needsUpdate = true
  }
  atualizar(0)
  return { grupo: g, empurrar: balanco.empurrar, atualizar } // empurrar: alguém caiu perto e as palmeiras sentem
}
