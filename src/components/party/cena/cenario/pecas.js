import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Kit de construção do cenário. Cada peça é uma geometria com cor por vértice:
// tudo que fica parado vira duas ou três malhas, e o que se repete é instanciado.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color()

export function matriz(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0) {
  return M.clone().compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, rz)), S.set(sx, sy, sz))
}

// `cor` é uma cor ou uma função do centro do triângulo (listras sem textura).
export function pintar(geo, cor) {
  const g = geo.index ? geo.toNonIndexed() : geo
  g.deleteAttribute('uv')
  const p = g.attributes.position, cores = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i += 3) {
    const media = eixo => (eixo.call(p, i) + eixo.call(p, i + 1) + eixo.call(p, i + 2)) / 3
    C.set(typeof cor === 'function' ? cor(media(p.getX), media(p.getY), media(p.getZ)) : cor)
    for (let j = 0; j < 3; j++) C.toArray(cores, (i + j) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  return g
}

// Folhagem: cor por vértice, escura embaixo e clara no alto, para o volume aparecer sem triângulo a mais.
function folhagem(geo, baixo, alto) {
  const p = geo.attributes.position, cores = new Float32Array(p.count * 3), b = new THREE.Color(baixo), a = new THREE.Color(alto)
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox
  for (let i = 0; i < p.count; i++) C.copy(b).lerp(a, THREE.MathUtils.smoothstep(p.getY(i), min.y, max.y)).toArray(cores, i * 3)
  geo.deleteAttribute('uv'); geo.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  return geo
}

const unir = partes => mergeGeometries(partes)
export const caixa = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const macia = (w, h, d, r = .1) => new RoundedBoxGeometry(w, h, d, 1, r)
export const tubo = (r0, r1, h, lados = 8, andares = 1, aberto = false) => new THREE.CylinderGeometry(r0, r1, h, lados, andares, aberto)
export const placaReta = (w, h) => new THREE.PlaneGeometry(w, h)
export const bola = (r, detalhe = 1) => new THREE.IcosahedronGeometry(r, detalhe)

// Canteiro de obra: junta as peças paradas por tipo de sombra e de oclusão.
export function criarObra() {
  const lotes = new Map()
  return {
    poe(geo, cor, onde, { sombra = true, oclusor = true } = {}) {
      const g = (cor ? pintar(geo, cor) : geo.clone()).applyMatrix4(Array.isArray(onde) ? matriz(...onde) : onde)
      const chave = `${sombra}|${oclusor}`
      if (!lotes.has(chave)) lotes.set(chave, { sombra, oclusor, partes: [] })
      lotes.get(chave).partes.push(g)
    },
    fechar(pai, mat) {
      for (const { sombra, oclusor, partes } of lotes.values()) {
        const m = new THREE.Mesh(unir(partes), mat)
        m.castShadow = sombra; m.receiveShadow = true; m.userData.oclusor = oclusor
        partes.forEach(p => p.dispose()); pai.add(m)
      }
    },
  }
}

export function repetir(pai, geo, mat, poses, { sombra = true, oclusor = true, cores } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, poses.length)
  poses.forEach((p, i) => im.setMatrixAt(i, p))
  cores?.forEach((c, i) => im.setColorAt(i, C.set(c)))
  im.castShadow = sombra; im.receiveShadow = true; im.userData.oclusor = oclusor
  im.computeBoundingSphere(); pai.add(im)
  return im
}

// ── vegetação ────────────────────────────────────────────────────────────────

// Folha larga e arqueada, com a borda recortada e a nervura mais alta.
function folha(comprimento, largura, giro, queda) {
  const n = 6, pos = []
  const ponto = (t, lado, recorte) => {
    const w = largura * Math.sin(Math.PI * Math.min(1, .16 + t * .84)) * recorte
    const y = .34 * Math.sin(t * 2.2) - queda * t * t
    return [t * comprimento * (1 - .16 * t), y - Math.abs(lado) * w * .5, lado * w]
  }
  for (let i = 0; i < n; i++) for (const lado of [-1, 1]) {
    const a = ponto(i / n, 0, 1), b = ponto((i + 1) / n, 0, 1), c = ponto((i + .25) / n, lado, 1), d = ponto((i + 1.12) / n, lado, .8)
    if (lado > 0) pos.push(...a, ...c, ...b, ...c, ...d, ...b)
    else pos.push(...a, ...b, ...c, ...c, ...b, ...d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g.rotateY(giro)
}

export function geoPalmeira() {
  const partes = [], gomos = 5, topo = 3
  const curva = y => .3 * (y / topo) ** 2
  for (let i = 0; i < gomos; i++) {
    const h = topo / gomos, y = h * (i + .5), r = .25 - .1 * i / gomos
    partes.push(pintar(tubo(r * 1.12, r * .86, h * 1.06, 7, 1, true), i % 2 ? '#a8713f' : '#8f5a31').translate(curva(y), y, 0))
  }
  const x = curva(topo)
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + .2, baixa = i % 2
    partes.push(pintar(folha(baixa ? 1.55 : 1.75, .36, a, baixa ? 1.15 : .72), (px, py, pz) => (Math.floor(Math.hypot(px, pz) * 4) % 2 ? '#3f9a3f' : '#66b94a')).translate(x, topo - .02, 0))
  }
  for (const [cx, cz] of [[.17, .05], [-.12, .15], [-.03, -.17]]) partes.push(pintar(bola(.15, 0), '#6d4225').translate(x + cx, topo - .12, cz))
  return unir(partes)
}

export function geoArvore() {
  return unir([
    pintar(tubo(.12, .18, 1, 7), '#8a5a36').translate(0, .5, 0),
    ...[[0, 1.62, 0, .66], [.52, 1.28, .12, .48], [-.5, 1.32, .14, .5], [.06, 1.2, .5, .46], [0, 1.3, -.45, .5], [.22, 1.86, .24, .38]]
      .map(([x, y, z, r], i) => folhagem(bola(r, 1), '#2c7a35', i % 2 ? '#7cc24a' : '#92cf55').translate(x, y, z)),
  ])
}

export function geoArbusto() {
  const flores = [[.1, .52, .3], [-.38, .4, .26], [.46, .36, .22], [-.1, .62, -.02], [.3, .5, -.16]]
  return unir([
    ...[[0, .28, 0, .42], [.4, .2, .04, .3], [-.38, .2, .02, .32]].map(([x, y, z, r]) => folhagem(bola(r, 1), '#2c7a35', '#86c84f').translate(x, y, z)),
    ...flores.map(([x, y, z]) => pintar(bola(.095, 0), '#ff4a57').translate(x, y, z)),
  ])
}

// ── gente, praia e trânsito ──────────────────────────────────────────────────

export function geoGuardaSol() {
  const gomo = (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 4) + .001) % 2 ? '#ff4b4b' : '#ffffff')
  return unir([
    pintar(tubo(.045, .045, 1.9, 6), '#ffffff').translate(0, .95, 0),
    pintar(new THREE.ConeGeometry(1.12, .5, 16, 1, true), gomo).translate(0, 1.86, 0),
    pintar(new THREE.CylinderGeometry(1.12, 1.1, .15, 16, 1, true), gomo).translate(0, 1.54, 0),
    pintar(bola(.08, 1), '#ffd23f').translate(0, 2.13, 0),
  ])
}

export function geoCadeira() {
  return unir([
    pintar(caixa(.62, .12, 1.2), '#ffffff').translate(0, .3, 0),
    pintar(caixa(.62, .12, .72), '#ffffff').rotateX(.75).translate(0, .52, -.78),
    pintar(caixa(.5, .06, 1.05), '#58c7e8').translate(0, .37, .02),
    ...[[-.24, .45], [.24, .45], [-.24, -.45], [.24, -.45]].map(([x, z]) => pintar(caixa(.07, .28, .07), '#e4ddd0').translate(x, .14, z)),
  ])
}

export function geoCarro() {
  return unir([
    pintar(macia(1.9, .46, .92, .16), '#ffffff').translate(0, .42, 0),
    pintar(macia(1.1, .44, .8, .16), '#ffffff').translate(-.08, .8, 0),
    pintar(caixa(.96, .25, .83), '#2b4258').translate(-.08, .8, 0),
    pintar(caixa(1.12, .22, .62), '#2b4258').translate(-.08, .8, 0),
    ...[[-.58, .42], [.58, .42], [-.58, -.42], [.58, -.42]].map(([x, z]) => pintar(tubo(.21, .21, .16, 10), '#262a33').rotateX(Math.PI / 2).translate(x, .21, z)),
  ])
}

export function geoGaivota() {
  const asa = lado => {
    const g = new THREE.BufferGeometry()
    const p = [[0, 0, -.16], [0, 0, .16], [lado * .5, .22, .05], [lado * .5, .22, -.12], [lado * 1.02, .1, .16]]
    const f = lado > 0 ? [0, 1, 2, 0, 2, 3, 3, 2, 4] : [0, 2, 1, 0, 3, 2, 3, 4, 2]
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => p[i]), 3)); g.computeVertexNormals()
    return pintar(g, x => (Math.abs(x) > .6 ? '#5c6673' : '#ffffff'))
  }
  return unir([asa(-1), asa(1), pintar(bola(.15, 1), '#ffffff').scale(.8, .7, 2)])
}

export function geoTuristaCorpo() {
  return pintar(new THREE.CapsuleGeometry(.2, .34, 3, 9), '#ffffff').translate(0, .5, 0)
}

export function geoTuristaCabeca() {
  return unir([
    pintar(bola(.23, 1), '#e8ae86').translate(0, 1.06, 0),
    pintar(tubo(.17, .22, .16, 12), '#fff2cf').translate(0, 1.27, 0),
    pintar(tubo(.36, .36, .04, 14), '#fff2cf').translate(0, 1.2, 0),
    pintar(caixa(.12, .2, .14), '#40475a').translate(-.1, .1, 0),
    pintar(caixa(.12, .2, .14), '#40475a').translate(.1, .1, 0),
  ])
}

export function geoBarco() {
  const casco = new THREE.SphereGeometry(1, 12, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(.8, .75, 2.1)
  const vela = (alto, base, lado) => {
    const g = new THREE.BufferGeometry()
    const a = [0, .75, 0], b = [0, .75 + alto, 0], c = [0, .8, lado * base], bojo = [.28, .75 + alto * .34, lado * base * .4]
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...bojo, ...b, ...b, ...bojo, ...c, ...c, ...bojo, ...a], 3)); g.computeVertexNormals()
    return g
  }
  return unir([
    pintar(casco, (x, y) => (y > -.3 ? '#ffffff' : '#2f7fd6')).translate(0, .5, 0),
    pintar(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2).scale(.8, 1, 2.1), '#d79a5c').translate(0, .5, 0),
    pintar(tubo(.05, .06, 3.4, 6), '#8a5a36').translate(0, 2.1, 0),
    pintar(vela(2.8, 1.75, -1), '#ffffff'), pintar(vela(2.2, 1.5, 1), '#ff5a4e'),
  ])
}

export function geoBonde() {
  const janelas = [-1.2, -.6, 0, .6, 1.2]
  return unir([
    pintar(macia(3.7, .62, 1.3, .14), '#e23b3b').translate(0, .62, 0),
    pintar(macia(3.6, .74, 1.2, .08), '#fff3d9').translate(0, 1.24, 0),
    pintar(caixa(3.74, .09, 1.34), '#ffd23f').translate(0, .9, 0),
    pintar(macia(4.1, .2, 1.5, .09), '#e23b3b').translate(0, 1.7, 0),
    pintar(macia(2.5, .18, .8, .07), '#fff3d9').translate(0, 1.86, 0),
    ...janelas.map(x => pintar(caixa(.42, .46, 1.24), '#2c5570').translate(x, 1.28, 0)),
    ...[-1, 1].flatMap(s => [pintar(caixa(.04, .4, .8), '#2c5570').translate(s * 1.8, 1.3, 0), pintar(bola(.13, 1), '#fff6c9').translate(s * 1.86, .66, 0)]),
    ...[-1.1, 1.1].flatMap(x => [-.5, .5].map(z => pintar(tubo(.25, .25, .14, 12), '#30343d').rotateX(Math.PI / 2).translate(x, .25, z))),
  ])
}
