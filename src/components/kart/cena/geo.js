import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { economia } from './escultura.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Segmentos de uma peça redonda; a versão leve do modelo (vista de longe) usa bem menos
const seg_ = (n, min) => Math.max(min, Math.round(n / (economia > 1 ? 2 : 1)))
// Peças low-poly com cor por vértice. Tudo vira uma geometria só no fim (poucas chamadas de desenho).
const cor = new THREE.Color()
// aspereza e metal de cada cor com significado; o resto é plástico/tecido
const ACABAMENTO = { '#c9d1db': [0.16, 1], '#17191f': [0.5, 0.1], '#33373f': [0.42, 0.7], '#23262d': [0.7, 0], '#1b1d22': [0.86, 0], '#fff6cf': [0.08, 0], '#ff2a3a': [0.15, 0], '#e3e8ef': [0.2, 0.95], '#7b8593': [0.3, 0.9], '#59616d': [0.35, 0.8], '#1c3f78': [0.06, 0.3], '#10141c': [0.12, 0.2] }
export function pintar(g, hex) {
  const q = g.index ? g.toNonIndexed() : g
  if (q !== g) g.dispose()
  for (const a of ['uv', 'uv1', 'tangent']) q.deleteAttribute(a)
  cor.set(hex)
  const n = q.attributes.position.count
  const c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) cor.toArray(c, i * 3)
  q.setAttribute('color', new THREE.BufferAttribute(c, 3))
  const [asp, met] = ACABAMENTO[hex] ?? [0.55, 0]
  q.setAttribute('mat', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [asp, met, 0][i % 3]), 3))
  return q
}
export function pos(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  return g.translate(x, y, z)
}
export const caixa = (w, h, d, c, r = 0.06) => pintar(r && economia === 1 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), c)
export const bola = (r, c, sx = 1, sy = 1, sz = 1, seg = 12) => pintar(new THREE.SphereGeometry(r, seg_(seg, 5), Math.max(4, Math.round(seg_(seg, 5) * 0.7))).scale(sx, sy, sz), c)
export const tubo = (r1, r2, h, c, seg = 12) => pintar(new THREE.CylinderGeometry(r1, r2, h, seg_(seg, 4)), c)
export const cone = (r, h, c, seg = 10) => pintar(new THREE.ConeGeometry(r, h, seg), c)
export const aro = (r, t, c, seg = 18, arco = Math.PI * 2) => pintar(new THREE.TorusGeometry(r, t, seg_(6, 3), seg_(seg, 7), arco), c)
export const pedra = (r, c, det = 0) => pintar(new THREE.IcosahedronGeometry(r, det), c)
// perfil lateral [z, y] extrudado na largura: dá carenagem com cara de carro
export function perfil(pontos, largura, c, chanfro = 0.05) {
  const s = new THREE.Shape(pontos.map(([z, y]) => new THREE.Vector2(z, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth: largura - chanfro * 2, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 1, curveSegments: 4 })
  g.translate(0, 0, -(largura - chanfro * 2) / 2)
  g.rotateY(-Math.PI / 2)
  return pintar(g, c)
}
// Para-lama: chapa curva lisa por cima da roda (raio, largura, centro da roda)
export function paralama(r, larg, x, y, z) {
  const s = new THREE.Shape(), de = 0.5, ate = 2.75
  s.absarc(0, 0, r + 0.045, de, ate, false)
  s.absarc(0, 0, r, ate, de, true)
  const g = new THREE.ExtrudeGeometry(s, { depth: larg - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.022, bevelSegments: 2, curveSegments: seg_(14, 6) })
  g.translate(0, 0, -(larg - 0.06) / 2).rotateY(-Math.PI / 2).translate(x, y, z)
  return pintar(g, '#ffffff')
}
export function juntar(lista) {
  const g = mergeGeometries(lista.flat(Infinity).filter(Boolean), false)
  lista.flat(Infinity).forEach((x) => x?.dispose())
  g.computeBoundingSphere()
  return g
}
// Marca a geometria como pintura do kart: recebe a cor do piloto e brilha.
export function comTinta(g) {
  const a = g.attributes.mat
  for (let i = 0; i < a.count; i++) a.setXYZ(i, 0.2, 0.08, 1)
  return g
}
// Acessório do piloto: recebe a cor de acento
export function comAcento(g, asp = 0.6) {
  const a = g.attributes.mat
  for (let i = 0; i < a.count; i++) a.setXYZ(i, asp, 0, 2)
  return g
}
// Peças do cenário usam material simples: sem o atributo extra
export const semAcabamento = (g) => { g.deleteAttribute('mat'); return g }
export function tela(w, h, desenhar) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  desenhar(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
