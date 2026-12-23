import * as THREE from 'three'
import { pontoEm } from '../motor/pista.js'
import { nivelDrift } from '../motor/fisica.js'
import { aro, bola, caixa, cone, juntar, pos, tela, tubo } from './geo.js'

const MAX = 1400
const cor = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), o = {}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
const CORES_DRIFT = ['#fff2c4', '#39f2ff', '#ffd23a', '#ff4fd8']

export class Efeitos {
  constructor(grupo, corrida) {
    this.c = corrida
    this.n = 0
    this.p = Array.from({ length: MAX }, () => ({ vida: 0 }))
    const geo = new THREE.BufferGeometry()
    for (const [nome, t] of [['position', 3], ['cor', 3], ['dado', 2]]) geo.setAttribute(nome, new THREE.BufferAttribute(new Float32Array(MAX * t), t).setUsage(THREE.DynamicDrawUsage))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { alt: { value: 800 } },
      vertexShader: 'attribute vec3 cor; attribute vec2 dado; varying vec3 vc; varying float va; uniform float alt; void main(){ vc = cor; va = dado.y; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(dado.x * alt / max(.5, -m.z), 0., 180.); }',
      // alfa negativo = partícula que soma luz (fogo, faísca); positivo = fumaça/poeira
      fragmentShader: 'varying vec3 vc; varying float va; void main(){ float d = length(gl_PointCoord - .5); float f = smoothstep(.5, .08, d) * abs(va); if (f < .01) discard; gl_FragColor = vec4(vc * f, va < 0. ? 0. : f); }',
    })
    this.pontos = new THREE.Points(geo, mat)
    this.pontos.frustumCulled = false
    this.pontos.renderOrder = 6
    grupo.add(this.pontos)

    const basico = new THREE.MeshBasicMaterial({ vertexColors: true })
    const luz = new THREE.MeshLambertMaterial({ vertexColors: true })
    const inst = (g, m, n) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) i.setMatrixAt(k, ZERO); grupo.add(i); return i }
    // cápsula de item: gema facetada dentro de um anel
    this.caixas = inst(juntar([pos(cone(0.62, 0.75, '#ffe45e', 6), 0, 0.37, 0), pos(cone(0.62, 0.75, '#ff8a1f', 6), 0, -0.37, 0, Math.PI), aro(1.0, 0.09, '#ffffff', 26), pos(aro(0.86, 0.05, '#39f2ff', 24), 0, 0, 0, Math.PI / 2)]), basico, corrida.caixas.length || 1)
    this.oleos = inst(new THREE.CircleGeometry(1.6, 22).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#1a1030', specular: '#c78bff', shininess: 90, polygonOffset: true, polygonOffsetFactor: -5 }), 30)
    const listra = tela(128, 64, (c) => { c.fillStyle = '#7a2bff'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#c69bff'; c.fillRect(0, 26, 128, 12); c.fillStyle = '#12081f'; for (const [x, y] of [[30, 12], [38, 12], [34, 19]]) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill() } })
    this.boliche = inst(new THREE.SphereGeometry(1.05, 20, 14), new THREE.MeshPhongMaterial({ map: listra, shininess: 100 }), 12)
    this.missil = inst(juntar([pos(tubo(0.24, 0.24, 1.5, '#f4f6fa', 12), 0, 0, 0, Math.PI / 2), pos(cone(0.24, 0.55, '#ff3b4e', 12), 0, 0, 1.02, Math.PI / 2), ...[0, 1, 2, 3].map((i) => pos(pos(caixa(0.06, 0.4, 0.5, '#ff3b4e', 0), 0, 0.36, -0.6), 0, 0, 0, 0, 0, (i * Math.PI) / 2)), pos(bola(0.1, '#39f2ff'), 0, 0.2, 0.4)]), luz, 12)
    this.ovni = inst(juntar([pos(tubo(1.0, 2.1, 0.4, '#b9c4d6', 24), 0, 0.2, 0), pos(tubo(2.1, 1.2, 0.4, '#8793a8', 24), 0, -0.2, 0), pos(bola(0.95, '#7ff2c0', 1, 0.85, 1, 18), 0, 0.42, 0), ...Array.from({ length: 10 }, (_, i) => pos(bola(0.15, i % 2 ? '#ffe45e' : '#ff4fd8'), Math.cos(i * 0.628) * 1.9, 0, Math.sin(i * 0.628) * 1.9))]), luz, 6)
    this.feixe = inst(new THREE.CylinderGeometry(0.9, 2.6, 6, 20, 1, true).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: '#8affc9', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 6)
    this.onda = inst(new THREE.TorusGeometry(1, 0.05, 8, 40, Math.PI), new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }), 6)
  }

  solta(x, y, z, vx, vy, vz, c, tam, vida, { luz = true, grav = 0, cresce = 0, alfa = 0.9 } = {}) {
    const q = this.p[this.n = (this.n + 1) % MAX]
    cor.set(c)
    Object.assign(q, { x, y, z, vx, vy, vz, r: cor.r, g: cor.g, b: cor.b, tam, vida, total: vida, luz, grav, cresce, alfa })
  }
  explode(x, y, z, cores, n = 26, forca = 9) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, f = forca * (0.4 + Math.random()); this.solta(x, y + 0.7, z, Math.cos(a) * f, 3 + Math.random() * forca, Math.sin(a) * f, cores[i % cores.length], 0.28 + Math.random() * 0.3, 0.5 + Math.random() * 0.4, { grav: 16 }) }
  }
  evento(e) {
    if (e.tipo === 'caixa') this.explode(e.x, e.y + 0.4, e.z, ['#ffe45e', '#39f2ff', '#ffffff'], 16, 5)
    if (e.tipo === 'golpe') this.explode(e.x, e.y, e.z, ['#ffd23a', '#ff8a1f', '#ffffff'], 34, 10)
    if (e.tipo === 'escudo') this.explode(e.x, e.y, e.z, ['#5fe3ff', '#ffffff'], 26, 8)
    if (e.tipo === 'choque') this.explode(e.x, e.y, e.z, ['#7fd4ff', '#ffffff'], 16, 6)
    if (e.tipo === 'batida') this.explode(e.x, e.y, e.z, ['#fff2c4'], 7, 5)
    if (e.tipo === 'manobra') this.explode(e.x, e.y, e.z, ['#ff4fd8', '#39f2ff', '#ffe45e'], 24, 6)
    if (e.tipo === 'eliminado') this.explode(e.x, e.y, e.z, ['#ff3b4e', '#ffffff', '#5a6070'], 40, 9)
    if (e.tipo === 'chegou') this.explode(e.x, e.y + 1, e.z, ['#ffd23a', '#ff4fd8', '#39f2ff', '#7dff9a'], 60, 13)
  }

  atualizar(pose, dt, tempo, poeira) {
    for (const k of this.c.karts) {
      if (k.eliminado) continue
      const p = pose(k), s = Math.sin(p.ang + (k.vis?.inclina ?? 0)), c = Math.cos(p.ang + (k.vis?.inclina ?? 0))
      const em = (lado, tras, alt) => [p.x + s * tras + c * lado, p.y + alt, p.z + c * tras - s * lado]
      if (k.drift && !k.noAr) {
        const n = nivelDrift(k)
        for (const l of [-0.85, 0.85]) {
          if (n) this.solta(...em(l, -1, 0.22), 0, 0.2, 0, CORES_DRIFT[n], 0.7 + n * 0.18, 0.07, { alfa: 0.55 }) // clarão na roda
          if (Math.random() < 0.4) this.solta(...em(l, -1.2, 0.2), -s * 2 + (Math.random() - 0.5), 0.9, -c * 2 + (Math.random() - 0.5), '#e9edf2', 0.4, 0.5, { luz: false, cresce: 2, alfa: 0.28 })
        }
        for (const l of [-0.85, 0.85]) if (Math.random() < 0.75) this.solta(...em(l, -1, 0.12), (Math.random() - 0.5) * 4 - s * 3, 1.5 + Math.random() * 3.5, (Math.random() - 0.5) * 4 - c * 3, CORES_DRIFT[n], n ? 0.2 + n * 0.05 : 0.12, 0.28, { grav: 10 })
      }
      if (k.turbo > 0 || k.invencivel > 0) for (const l of [-0.36, 0.36]) {
        this.solta(...em(l, -1.9, 0.6), 0, 0, 0, '#7fd8ff', 0.34, 0.06, { alfa: 0.7 }) // miolo azul da chama
        this.solta(...em(l, -1.55, 0.5), -s * 5 + (Math.random() - 0.5), 0.6, -c * 5 + (Math.random() - 0.5), Math.random() < 0.5 ? '#ff8a1f' : '#ffdf6b', 0.55, 0.2, { cresce: -2 })
      }
      if (k.fora && k.v > 6 && Math.random() < 0.5) this.solta(...em((Math.random() - 0.5) * 1.6, -1, 0.15), (Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2, poeira, 0.5, 0.6, { luz: false, cresce: 1.6, alfa: 0.5 })
      if (k.rodando > 0 && Math.random() < 0.5) this.solta(...em(Math.random() - 0.5, 0, 1.9), (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, '#ffe45e', 0.4, 0.4)
      if (k.vacuo > 0.5 && Math.random() < 0.6) this.solta(...em((Math.random() - 0.5) * 3, 2, 0.6 + Math.random()), -s * 22, 0, -c * 22, '#ffffff', 0.16, 0.25, { alfa: 0.6 })
      if (k.lento > 0 && Math.random() < 0.3) this.solta(...em(Math.random() - 0.5, 0, 1.2), 0, 1.6, 0, '#7fd4ff', 0.35, 0.4)
    }
    const at = this.pontos.geometry.attributes
    let i = 0
    for (const q of this.p) {
      if (q.vida <= 0) continue
      q.vida -= dt
      q.vy -= q.grav * dt
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt
      q.tam = Math.max(0.02, q.tam + q.cresce * dt)
      const f = Math.max(0, q.vida / q.total)
      at.position.array.set([q.x, q.y, q.z], i * 3)
      at.cor.array.set([q.r, q.g, q.b], i * 3)
      at.dado.array[i * 2] = q.tam
      at.dado.array[i * 2 + 1] = q.alfa * f * (q.luz ? -1 : 1)
      i++
    }
    this.pontos.geometry.setDrawRange(0, i)
    for (const a of Object.values(at)) { a.clearUpdateRanges(); a.addUpdateRange(0, i * a.itemSize); a.needsUpdate = true }

    const pista = this.c.pista
    this.c.caixas.forEach((b, i) => {
      const falta = b.volta - this.c.tempo
      if (falta > 0.25) { this.caixas.setMatrixAt(i, ZERO); return }
      pontoEm(pista, b.s, b.d, o)
      this.caixas.setMatrixAt(i, M.compose(V.set(o.x, o.y + 1.25 + Math.sin(tempo * 2.4 + i) * 0.14, o.z), Q.setFromEuler(E.set(0, tempo * 1.9 + i, 0)), S.setScalar(falta > 0 ? 1 - falta * 4 : 1)))
    })
    this.caixas.instanceMatrix.needsUpdate = true
    const pontas = (malha, lista, f) => { for (let i = 0; i < malha.count; i++) malha.setMatrixAt(i, lista[i] ? f(lista[i]) : ZERO); malha.instanceMatrix.needsUpdate = true }
    pontas(this.oleos, this.c.oleos, (q) => { pontoEm(pista, q.s, q.d, o); return M.compose(V.set(o.x, o.y + 0.07, o.z), Q.setFromEuler(E.set(0, q.id, 0)), S.setScalar(Math.min(1, (this.c.tempo - q.nasceu) * 4))) })
    const tipo = (t) => this.c.projeteis.filter((q) => q.tipo === t)
    pontas(this.boliche, tipo('boliche'), (q) => { pontoEm(pista, q.prog, q.d, o); return M.compose(V.set(o.x, o.y + 1.05, o.z), Q.setFromEuler(E.set(q.prog, o.ang, 0, 'YXZ')), S.setScalar(1)) })
    pontas(this.missil, tipo('missil'), (q) => { pontoEm(pista, q.prog, q.d, o); this.solta(o.x, o.y + 0.9, o.z, 0, 0.6, 0, '#ff9a3d', 0.7, 0.3, { cresce: -1 }); this.solta(o.x, o.y + 0.9, o.z, 0, 0.8, 0, '#c9ced8', 0.5, 0.6, { luz: false, cresce: 1.4, alfa: 0.35 }); return M.compose(V.set(o.x, o.y + 0.9, o.z), Q.setFromEuler(E.set(0, o.ang, 0)), S.setScalar(1.1)) })
    const naves = tipo('ovni')
    const nave = (q, dy) => { pontoEm(pista, q.prog, q.d, o); return M.compose(V.set(o.x, o.y + 6.2 + dy + Math.sin(tempo * 3) * 0.2, o.z), Q.setFromEuler(E.set(0, tempo * 3, 0)), S.setScalar(1)) }
    pontas(this.ovni, naves, (q) => nave(q, 0))
    pontas(this.feixe, naves.filter((q) => q.preso), (q) => nave(q, -0.3))
    pontas(this.onda, tipo('pulso'), (q) => { pontoEm(pista, q.prog, 0, o); return M.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.ang, 0, 'YXZ')), S.set(pista.limite, 7, 8)) })
  }
}
