import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bola, caixa, macia, tubo } from './pecas.js'

// Monta geometria a partir das linhas de texto de docs/REGIOES.md: `forma medidas @x,y,z;x,y,z #cor opções`.
const plana = pos => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g }
const contorno = pontos => new THREE.Shape(pontos.map(p => new THREE.Vector2(...p)))
const V3 = (...a) => new THREE.Vector3(...a)

function cabo(x0, y0, z0, x1, y1, z1, e) {
  const a = V3(x0, y0, z0), b = V3(x1, y1, z1), d = b.clone().sub(a), g = new THREE.BoxGeometry(e, d.length(), e)
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())).translate(...a.add(b).multiplyScalar(.5).toArray())
}
const FORMAS = {
  caixa, macia, tubo, bola,
  cone: (r, h, l) => new THREE.ConeGeometry(r, h, l),
  meia: r => new THREE.SphereGeometry(r, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  prisma: (w, h, d) => new THREE.ExtrudeGeometry(contorno([[-w / 2, 0], [w / 2, 0], [0, h]]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2),
  abobada: (r, w, l) => new THREE.CylinderGeometry(r, r, w, l, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
  arcada(n, w, h, e) {
    const s = contorno([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]), v = w / n
    for (let i = 0; i < n; i++) {
      const c = -w / 2 + v * (i + .5), r = v * .33, o = new THREE.Path()
      o.moveTo(c - r, .02); o.lineTo(c + r, .02); o.lineTo(c + r, h * .5); o.absarc(c, h * .5, r, 0, Math.PI, false); o.lineTo(c - r, .02); s.holes.push(o)
    }
    return new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -e / 2)
  },
  vela(w, h, e) {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w * .1, h * .55, w / 2, h); s.lineTo(-w / 2, h); s.quadraticCurveTo(-w * .1, h * .55, 0, 0)
    return new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false, curveSegments: 5 })
  },
  costelas(n, r, rc, h, e) {
    const g = [], p = [[r, 0], [rc + .12, h * .55], [rc, h * .78], [rc + .35, h]]
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 3; k++) g.push(cabo(c * p[k][0], p[k][1], s * p[k][0], c * p[k + 1][0], p[k + 1][1], s * p[k + 1][0], e)) }
    return mergeGeometries(g)
  },
  queda: (w, h) => new THREE.PlaneGeometry(w, h, 4, 4).translate(0, h / 2, .02),
  triangulo: (h, b) => plana([0, 0, 0, 0, h, 0, 0, 0, -b, 0, 0, 0, 0, 0, -b, 0, h, 0]),
  triangulo2: (w, d) => plana([0, 0, -d / 2, 0, 0, d / 2, -w, .15, 0, 0, 0, -d / 2, w, .15, 0, 0, 0, d / 2]),
  folhas(n, c, l, q) {
    const p = []
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283, f = (t, s) => { const w = l * Math.sin(Math.PI * (.15 + .85 * t)) * s, x = t * c, y = .34 * Math.sin(t * 2.2) - q * t * t - Math.abs(w) * .5; return [x * Math.cos(a) - w * Math.sin(a), y, x * Math.sin(a) + w * Math.cos(a)] }
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const A = f(k / 4, 0), B = f((k + 1) / 4, 0), D = f(k / 4, s), F = f((k + 1) / 4, s); p.push(...(s < 0 ? [...A, ...D, ...B, ...D, ...F, ...B] : [...A, ...B, ...D, ...D, ...B, ...F])) }
    }
    return plana(p)
  },
}

const COR = new THREE.Color()
// Devolve { geo, quedas }: `queda` (cachoeira) fica separada porque se mexe.
export function montarPecas(linhas) {
  const partes = [], quedas = []
  for (const linha of linhas) {
    const cor = linha.match(/#\w{6}/)[0], [forma, ...resto] = linha.slice(0, linha.indexOf('#')).trim().split(/\s+/), opcoes = linha.slice(linha.indexOf('#') + 7).trim()
    const giro = e => Number(opcoes.match(new RegExp(`${e}=([-\\d.]+)`))?.[1] ?? 0), s = opcoes.match(/s=([-\d.,]+)/)?.[1].split(',').map(Number) ?? [1, 1, 1]
    const onde = resto.find(r => r.startsWith('@')), medidas = resto.filter(r => !r.startsWith('@')).flatMap(r => r.split(',').map(Number))
    if (!FORMAS[forma] && forma !== 'cabo') throw new Error(`forma desconhecida: ${linha}`)
    for (const p of onde ? onde.slice(1).split(';').map(t => t.split(',').map(Number)) : [[0, 0, 0]]) {
      let g = forma === 'cabo' ? cabo(...medidas) : FORMAS[forma](...medidas)
      if (g.index) g = g.toNonIndexed()
      g.applyMatrix4(new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(giro('rx'), giro('ry'), giro('rz'))), V3(...s)))
      const n = g.attributes.position.count, cores = new Float32Array(n * 3), tinge = new Float32Array(n).fill(cor.toLowerCase() === '#ffffff' ? 1 : 0)
      COR.set(cor); for (let i = 0; i < n; i++) COR.toArray(cores, i * 3)
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a)
      g.setAttribute('color', new THREE.BufferAttribute(cores, 3)); g.setAttribute('tinge', new THREE.BufferAttribute(tinge, 1))
      ;(forma === 'queda' ? quedas : partes).push(g)
    }
  }
  return { geo: partes.length ? mergeGeometries(partes) : null, quedas }
}

// Cor da instância só nas partes brancas do molde: uma árvore de copa rosa continua com tronco marrom.
export function materialMolde(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, side: THREE.DoubleSide, ...extra })
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tinge;')
      .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace(/vColor\.(?:xyz|rgb) \*= instanceColor\.(?:xyz|rgb);/, 'vColor.rgb *= mix(vec3(1.), instanceColor.rgb, tinge);'))
  }
  return m
}
