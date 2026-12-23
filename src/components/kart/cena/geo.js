import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Peças low-poly com cor por vértice. Tudo vira uma geometria só no fim (poucas chamadas de desenho).
const cor = new THREE.Color()
export function pintar(g, hex) {
  const q = g.index ? g.toNonIndexed() : g
  if (q !== g) g.dispose()
  for (const a of ['uv', 'uv1', 'tangent']) q.deleteAttribute(a)
  cor.set(hex)
  const n = q.attributes.position.count
  const c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) cor.toArray(c, i * 3)
  q.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return q
}
export function pos(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) g.rotateX(rx)
  if (ry) g.rotateY(ry)
  if (rz) g.rotateZ(rz)
  return g.translate(x, y, z)
}
export const caixa = (w, h, d, c, r = 0.06) => pintar(r ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), c)
export const bola = (r, c, sx = 1, sy = 1, sz = 1, seg = 12) => pintar(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))).scale(sx, sy, sz), c)
export const tubo = (r1, r2, h, c, seg = 12) => pintar(new THREE.CylinderGeometry(r1, r2, h, seg), c)
export const cone = (r, h, c, seg = 10) => pintar(new THREE.ConeGeometry(r, h, seg), c)
export const aro = (r, t, c, seg = 18, arco = Math.PI * 2) => pintar(new THREE.TorusGeometry(r, t, 5, seg, arco), c)
export const pedra = (r, c, det = 0) => pintar(new THREE.IcosahedronGeometry(r, det), c)
// perfil lateral [z, y] extrudado na largura: dá carenagem com cara de carro
export function perfil(pontos, largura, c, chanfro = 0.05) {
  const s = new THREE.Shape(pontos.map(([z, y]) => new THREE.Vector2(z, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth: largura - chanfro * 2, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: 1, curveSegments: 4 })
  g.translate(0, 0, -(largura - chanfro * 2) / 2)
  g.rotateY(-Math.PI / 2)
  return pintar(g, c)
}
export function juntar(lista) {
  const g = mergeGeometries(lista.flat(Infinity).filter(Boolean), false)
  lista.flat(Infinity).forEach((x) => x?.dispose())
  g.computeBoundingSphere()
  return g
}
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
