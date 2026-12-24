import * as THREE from 'three'
import { pontoEm } from '../motor/pista.js'
import { nivelDrift } from '../motor/fisica.js'
import { medidasKart } from './karts.js'
import { geoCapsula, geoChama, geoItem, geoPoca, IDS_ITEM, materialChama } from './itens3d.js'

const MAX = 1400, MAX_CHAMA = 96
const cor = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), o = {}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
const CORES_DRIFT = ['#fff2c4', '#39f2ff', '#ffd23a', '#ff4fd8']

export class Efeitos {
  constructor(grupo, corrida, vivo) {
    this.c = corrida
    this.folhas = { praia: ['#3fae4e', '#59c45a'], canyon: ['#a9ad55', '#d9a273'], neve: ['#ffffff', '#dcebf7'], outono: ['#e8622c', '#ffb13d'] }[corrida.pista.def.tema] ?? ['#29e6ff', '#ff3fb4']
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

    const inst = (g, m, n) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) i.setMatrixAt(k, ZERO); grupo.add(i); return i }
    this.caixas = inst(geoCapsula(), vivo, corrida.caixas.length || 1)
    this.oleos = inst(geoPoca(), vivo, 30)
    this.boliche = inst(geoItem('boliche').clone(), vivo, 12)
    this.missil = inst(geoItem('missil').clone(), vivo, 12)
    this.ovni = inst(geoItem('ovni').clone(), vivo, 6)
    this.gelo = inst(geoItem('gelo').clone(), vivo, 12)
    this.tornado = inst(geoItem('tornado').clone(), vivo, 6)
    this.chicletes = inst(geoPoca('#ff5fb0', '#ff9ad2'), vivo, 30)
    // jato montado no kart e ímã aceso na frente dele
    this.jatos = inst(geoItem('jato').clone(), vivo, 8)
    this.imas = inst(geoItem('ima').clone(), vivo, 8)
    this.som = inst(new THREE.TorusGeometry(1, 0.045, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5fe0', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), 9)
    this.graves = []
    for (const m of [this.gelo, this.tornado, this.jatos, this.boliche, this.missil, this.ovni, this.caixas]) m.castShadow = true
    // item guardado flutua atrás do kart: dá pra ver o que o adversário tem
    this.naMao = Object.fromEntries(IDS_ITEM.map((id) => [id, inst(geoItem(id).clone(), vivo, corrida.karts.length)]))
    this.matChama = materialChama()
    const gc = geoChama()
    this.tons = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CHAMA * 3), 3)
    gc.setAttribute('tom', this.tons)
    this.chamas = inst(gc, this.matChama, MAX_CHAMA)
    this.chamas.renderOrder = 7
    this.aneis = []
    this.anel = inst(new THREE.TorusGeometry(1, 0.07, 8, 36), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }), 16)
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
    if (e.tipo === 'turbo') this.aneis.push({ id: e.id, t: 0 })
    if (e.tipo === 'usar' && e.item === 'grave') this.graves.push({ x: e.x, y: e.y, z: e.z, t: 0 })
    if (e.tipo === 'mato') this.explode(e.x, e.y + 0.3, e.z, this.folhas, 34, 6)
    if (e.tipo === 'congelou' || (e.tipo === 'solta' && this.c.porId[e.id].congelado > 0)) this.explode(e.x, e.y + 0.4, e.z, ['#d9f6ff', '#7fd4ff', '#ffffff'], e.tipo === 'solta' ? 8 : 26, 6)
    if (e.tipo === 'grudou' || (e.tipo === 'solta' && this.c.porId[e.id].grudado > 0)) this.explode(e.x, e.y, e.z, ['#ff5fb0', '#ff9ad2'], e.tipo === 'solta' ? 6 : 20, 4)
    if (e.tipo === 'roubou') this.explode(e.x, e.y + 0.6, e.z, ['#ff2438', '#ffe14a', '#ffffff'], 24, 7)
    if (e.tipo === 'usar') this.explode(e.x, e.y + 0.8, e.z, ['#ffffff', '#ffe45e'], 12, 5)
    if (e.tipo === 'largada' && e.como === 'perfeita') this.explode(e.x, e.y, e.z, ['#ffd23a', '#ff8a1f', '#39f2ff'], 30, 8)
    if (e.tipo === 'caixa') this.explode(e.x, e.y + 0.4, e.z, ['#ffe45e', '#39f2ff', '#ffffff'], 16, 5)
    if (e.tipo === 'golpe') this.explode(e.x, e.y, e.z, ['#ffd23a', '#ff8a1f', '#ffffff'], 34, 10)
    if (e.tipo === 'escudo') this.explode(e.x, e.y, e.z, ['#5fe3ff', '#ffffff'], 26, 8)
    if (e.tipo === 'choque') this.explode(e.x, e.y, e.z, ['#7fd4ff', '#ffffff'], 16, 6)
    if (e.tipo === 'batida') this.explode(e.x, e.y, e.z, ['#fff2c4'], 7, 5)
    if (e.tipo === 'manobra') this.explode(e.x, e.y, e.z, ['#ff4fd8', '#39f2ff', '#ffe45e'], 24, 6)
    if (e.tipo === 'eliminado') this.explode(e.x, e.y, e.z, ['#ff3b4e', '#ffffff', '#5a6070'], 40, 9)
    if (e.tipo === 'chegou') this.explode(e.x, e.y + 1, e.z, ['#ffd23a', '#ff4fd8', '#39f2ff', '#7dff9a'], 60, 13)
  }

  // Labaredas nos escapes: turbo acende grande, motor girando na largada solta fogo curto
  chama(k, p, s, c, dt) {
    const alvo = k.turbo > 0 ? 0.75 + Math.min(1, k.turbo) * 0.55 : k.jato > 0 ? 1.4 : k.invencivel > 0 ? 1.1 : k.giro > 0.5 && Math.sin(k.giro * 90 + this.t * 40) > 0.2 ? 0.35 : 0
    k.fogo = (k.fogo ?? 0) + (alvo - (k.fogo ?? 0)) * Math.min(1, dt * (alvo > (k.fogo ?? 0) ? 22 : 9))
    if (k.fogo < 0.04) return
    for (const [x, y, z] of medidasKart(k.kart).escapes) for (const [tom, larg, comp] of [[k.invencivel > 0 ? '#b03bff' : '#ff5a08', 1.2, 1.3], ['#1f8cff', 0.8, 0.6]]) {
      if (this.nChamas >= MAX_CHAMA) return
      E.set(-(p.rampa ?? 0) * -1, p.ang + (k.vis?.inclina ?? 0), 0, 'YXZ')
      this.chamas.setMatrixAt(this.nChamas, M.compose(V.set(p.x + s * z * 1.06 + c * x, p.y + y * 1.06, p.z + c * z * 1.06 - s * x), Q.setFromEuler(E), S.set(larg * (0.75 + k.fogo * 0.45), larg * (0.75 + k.fogo * 0.45), comp * k.fogo * 1.05)))
      cor.set(tom).toArray(this.tons.array, this.nChamas * 3)
      this.nChamas++
    }
  }
  atualizar(pose, dt, tempo, poeira) {
    this.t = tempo
    this.nChamas = 0
    this.matChama.uniforms.t.value = tempo % 100
    const guardando = {}, jatos = [], imas = []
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
      this.chama(k, p, s, c, dt)
      if (k.jato > 0) jatos.push(M.compose(V.set(...em(0, -0.2, 0.62)), Q.setFromEuler(E.set(p.rampa ?? 0, p.ang, k.volante * 0.25, 'YXZ')), S.setScalar(2.3)).clone())
      if (k.ima > 0) {
        imas.push(M.compose(V.set(...em(0, 0.5, 2.9 + Math.sin(tempo * 14) * 0.05)), Q.setFromEuler(E.set(0.5, p.ang, 0, 'YXZ')), S.setScalar(0.85)).clone())
        const a = this.c.porId[k.imaAlvo]
        if (a) { const q = pose(a), f = Math.random(); this.solta(p.x + (q.x - p.x) * f, p.y + 1 + (q.y - p.y) * f, p.z + (q.z - p.z) * f, (p.x - q.x) * 0.8, 0, (p.z - q.z) * 0.8, f > 0.5 ? '#ff5a6a' : '#ffe14a', 0.4, 0.3) }
      }
      if (k.grudado > 0 && Math.random() < 0.5) this.solta(...em((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 2, 0.15), 0, 1.2, 0, '#ff5fb0', 0.35, 0.4, { luz: false, grav: 5 })
      if (k.item) {
        const n = guardando[k.item] ?? 0, bal = Math.sin(tempo * 3 + (k.vis?.i ?? 0)) * 0.08
        this.naMao[k.item].setMatrixAt(n, M.compose(V.set(...em(0, -2.35, 1.15 + bal)), Q.setFromEuler(E.set(0, tempo * 2.2, 0, 'YXZ')), S.setScalar(0.46)))
        guardando[k.item] = n + 1
      }
      if (k.giro > 0 && Math.random() < 0.3 + k.giro * 0.5) this.solta(...em((Math.random() - 0.5) * 1.6, -1, 0.15), -s * 4, 0.7 + Math.random(), -c * 4, '#eef1f5', 0.35 + k.giro * 0.3, 0.5, { luz: false, cresce: 2, alfa: 0.12 + k.giro * 0.25 })
      if (k.afogado > 0 && Math.random() < 0.8) this.solta(...em((Math.random() - 0.5) * 0.8, -1.4, 0.7), (Math.random() - 0.5) * 2 - s, 2 + Math.random(), (Math.random() - 0.5) * 2 - c, '#2a2a30', 0.6, 0.9, { luz: false, cresce: 1.8, alfa: 0.6 })
      if (k.fora && k.v > 6 && Math.random() < 0.5) this.solta(...em((Math.random() - 0.5) * 1.6, -1, 0.15), (Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2, poeira, 0.5, 0.6, { luz: false, cresce: 1.6, alfa: 0.5 })
      if (k.rodando > 0 && Math.random() < 0.5) this.solta(...em(Math.random() - 0.5, 0, 1.9), (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, '#ffe45e', 0.4, 0.4)
      if (k.vacuo > 0.5 && Math.random() < 0.6) this.solta(...em((Math.random() - 0.5) * 3, 2, 0.6 + Math.random()), -s * 22, 0, -c * 22, '#ffffff', 0.16, 0.25, { alfa: 0.6 })
      if (k.lento > 0 && Math.random() < 0.3) this.solta(...em(Math.random() - 0.5, 0, 1.2), 0, 1.6, 0, '#7fd4ff', 0.35, 0.4)
    }
    this.chamas.count = this.nChamas
    this.chamas.instanceMatrix.needsUpdate = this.tons.needsUpdate = true
    this.aneis = this.aneis.filter((q) => (q.t += dt) < 0.38).slice(-16)
    for (let i = 0; i < 16; i++) {
      const q = this.aneis[i], k = q && this.c.porId[q.id]
      if (!k) { this.anel.setMatrixAt(i, ZERO); continue }
      const p = pose(k), f = q.t / 0.38
      this.anel.setMatrixAt(i, M.compose(V.set(p.x - Math.sin(p.ang) * (1.6 + f * 2.4), p.y + 0.75, p.z - Math.cos(p.ang) * (1.6 + f * 2.4)), Q.setFromEuler(E.set(0, p.ang, 0, 'YXZ')), S.set(0.5 + f * 1.7, 0.5 + f * 1.7, 1 - f)))
    }
    this.anel.instanceMatrix.needsUpdate = true
    for (const [id, malha] of Object.entries(this.naMao)) {
      malha.count = guardando[id] ?? 0
      malha.instanceMatrix.needsUpdate = true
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
      this.caixas.setMatrixAt(i, M.compose(V.set(o.x, o.y + 1.25 + Math.sin(tempo * 2.4 + i) * 0.14, o.z), Q.setFromEuler(E.set(0, tempo * 1.9 + i, 0)), S.setScalar(0.95 * (falta > 0 ? 1 - falta * 4 : 1))))
    })
    this.caixas.instanceMatrix.needsUpdate = true
    const pontas = (malha, lista, f) => { for (let i = 0; i < malha.count; i++) malha.setMatrixAt(i, lista[i] ? f(lista[i]) : ZERO); malha.instanceMatrix.needsUpdate = true }
    const poca = (q) => { pontoEm(pista, q.s, q.d, o); return M.compose(V.set(o.x, o.y + 0.04, o.z), Q.setFromEuler(E.set(0, q.id, 0)), S.setScalar(Math.min(1, (this.c.tempo - q.nasceu) * 4))) }
    pontas(this.oleos, this.c.oleos.filter((q) => q.tipo !== 'chiclete'), poca)
    pontas(this.chicletes, this.c.oleos.filter((q) => q.tipo === 'chiclete'), poca)
    pontas(this.jatos, jatos, (m) => m)
    pontas(this.imas, imas, (m) => m)
    this.graves = this.graves.filter((q) => (q.t += dt) < 0.55).slice(-3)
    pontas(this.som, this.graves.flatMap((q) => [0, 0.12, 0.24].map((a) => ({ ...q, r: Math.max(0.01, q.t - a) * 34 }))), (q) => M.compose(V.set(q.x, q.y + 0.6, q.z), Q.identity(), S.set(q.r, 12, q.r)))
    const tipo = (t) => this.c.projeteis.filter((q) => q.tipo === t)
    pontas(this.boliche, tipo('boliche'), (q) => { pontoEm(pista, q.prog, q.d, o); return M.compose(V.set(o.x, o.y + 1.05, o.z), Q.setFromEuler(E.set(q.prog, o.ang, 0, 'YXZ')), S.setScalar(1.3)) })
    pontas(this.missil, tipo('missil'), (q) => { pontoEm(pista, q.prog, q.d, o); this.solta(o.x, o.y + 0.9, o.z, 0, 0.6, 0, '#ff9a3d', 0.7, 0.3, { cresce: -1 }); this.solta(o.x, o.y + 0.9, o.z, 0, 0.8, 0, '#c9ced8', 0.5, 0.6, { luz: false, cresce: 1.4, alfa: 0.35 }); return M.compose(V.set(o.x, o.y + 0.9, o.z), Q.setFromEuler(E.set(0, o.ang, 0)), S.setScalar(0.95)) })
    pontas(this.gelo, tipo('gelo'), (q) => { pontoEm(pista, q.prog, q.d, o); this.solta(o.x, o.y + 0.9, o.z, (Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2, '#bdeeff', 0.45, 0.4); return M.compose(V.set(o.x, o.y + 0.95, o.z), Q.setFromEuler(E.set(q.prog, o.ang, 0, 'YXZ')), S.setScalar(0.9)) })
    pontas(this.tornado, tipo('tornado'), (q) => { pontoEm(pista, q.prog, q.d, o); const a = Math.random() * 6.28; this.solta(o.x + Math.cos(a) * 2, o.y + 0.3, o.z + Math.sin(a) * 2, -Math.sin(a) * 7, 3, Math.cos(a) * 7, poeira, 0.7, 0.7, { luz: false, cresce: 1.5, alfa: 0.4 }); return M.compose(V.set(o.x, o.y + 2.5, o.z), Q.setFromEuler(E.set(Math.sin(tempo * 4) * 0.12, -tempo * 13, Math.cos(tempo * 5) * 0.12)), S.set(2.7, 3.2, 2.7)) })
    const naves = tipo('ovni')
    const nave = (q, dy) => { pontoEm(pista, q.prog, q.d, o); return M.compose(V.set(o.x, o.y + 6.2 + dy + Math.sin(tempo * 3) * 0.2, o.z), Q.setFromEuler(E.set(Math.sin(tempo * 2.3) * 0.12, tempo * 1.6, Math.cos(tempo * 2) * 0.12)), S.setScalar(2.1)) }
    pontas(this.ovni, naves, (q) => nave(q, 0))
    pontas(this.feixe, naves.filter((q) => q.preso), (q) => nave(q, -0.3))
    pontas(this.onda, tipo('pulso'), (q) => { pontoEm(pista, q.prog, 0, o); return M.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.ang, 0, 'YXZ')), S.set(pista.limite, 7, 8)) })
  }
}
