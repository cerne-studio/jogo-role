import * as THREE from 'three'
import { KARTS, PILOTOS } from '../dados/garagem.js'
import { geoKart, geoPiloto, geoRoda } from './modelos.js'
import { tela } from './geo.js'

const M = new THREE.Matrix4(), L = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), COR = new THREE.Color()
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)

// Desenha todos os karts com poucas chamadas: uma malha instanciada por modelo (pintura, detalhe), por piloto, e uma só de rodas.
export class Frota {
  constructor(grupo, lista) {
    this.lista = lista
    const pintura = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.12, envMapIntensity: 0.9 })
    const fosco = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05, envMapIntensity: 0.6 })
    const nova = (geo, mat, n, sombra = true) => {
      const m = new THREE.InstancedMesh(geo, mat, n)
      m.frustumCulled = false
      m.castShadow = sombra
      grupo.add(m)
      return m
    }
    this.kart = {}
    this.piloto = {}
    for (const { id } of KARTS) {
      const n = lista.filter((k) => k.kart === id).length
      if (n) { const g = geoKart(id); this.kart[id] = { ...g, tinta: nova(g.pintura, pintura, n), resto: nova(g.fixo, fosco, n) } }
    }
    for (const { id } of PILOTOS) {
      const n = lista.filter((k) => k.piloto === id).length
      if (n) this.piloto[id] = nova(geoPiloto(id), fosco, n)
    }
    this.rodas = nova(geoRoda(), fosco, lista.length * 4)
    const texSombra = tela(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.6, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) })
    this.sombra = nova(new THREE.PlaneGeometry(2.9, 3.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), lista.length, false)
    this.bolha = nova(new THREE.IcosahedronGeometry(1.95, 2), new THREE.MeshPhongMaterial({ color: '#5fe3ff', transparent: true, opacity: 0.28, shininess: 120, specular: '#ffffff', depthWrite: false }), lista.length, false)
    const conta = {}
    lista.forEach((k, i) => {
      k.vis = { i, ik: (conta['k' + k.kart] = (conta['k' + k.kart] ?? -1) + 1), ip: (conta['p' + k.piloto] = (conta['p' + k.piloto] ?? -1) + 1), giro: 0, inclina: 0, rola: 0, danca: 0, some: 1 }
      this.kart[k.kart].tinta.setColorAt(k.vis.ik, COR.set(k.cor))
    })
  }

  // pose(k) devolve { x, y, z, ang } já interpolado; rampa = inclinação do chão
  atualizar(pose, dt, tempo) {
    for (const k of this.lista) {
      const v = k.vis, mk = this.kart[k.kart], mp = this.piloto[k.piloto]
      v.some = k.eliminado ? Math.max(0, v.some - dt * 1.6) : 1
      const p = pose(k)
      const deriva = k.drift ? k.drift * -0.42 : 0
      v.inclina += (deriva - v.inclina) * Math.min(1, dt * 9)
      v.rola += ((k.drift ? k.drift * 0.1 : k.volante * 0.07) - v.rola) * Math.min(1, dt * 10)
      if (k.manobra > 0) v.danca = 1 - k.manobra / 0.7
      else if (v.danca) v.danca = 0
      const giroGolpe = k.rodando > 0 ? k.rodando * 13 : 0
      const giroManobra = v.danca ? v.danca * Math.PI * 2 : 0
      E.set(p.rampa, p.ang + v.inclina + giroGolpe + giroManobra, v.rola + (v.danca ? Math.sin(v.danca * Math.PI) * 0.45 : 0))
      const pulsa = v.some * (k.invencivel > 0 ? 1 + Math.sin(tempo * 18) * 0.05 : 1)
      const tremor = k.v > 1 ? Math.sin(tempo * 41 + v.i) * 0.012 : Math.sin(tempo * 60 + v.i) * 0.01
      M.compose(V.set(p.x, p.y + tremor, p.z), Q.setFromEuler(E), S.setScalar(Math.max(0.0001, pulsa * 1.06)))
      mk.tinta.setMatrixAt(v.ik, M)
      mk.resto.setMatrixAt(v.ik, M)
      if (k.invencivel > 0) mk.tinta.setColorAt(v.ik, COR.setHSL((tempo * 1.4 + v.i * 0.1) % 1, 1, 0.6))
      else if (v.arco) mk.tinta.setColorAt(v.ik, COR.set(k.cor))
      if (k.invencivel > 0 || v.arco) mk.tinta.instanceColor.needsUpdate = true
      v.arco = k.invencivel > 0
      // piloto: inclina pra dentro da curva; na manobra levanta e gira os braços pra cima
      const [ax, ay, az] = mk.assento, pula = v.danca ? Math.sin(v.danca * Math.PI) : 0
      E.set(-0.05 - pula * 0.3, k.volante * -0.18 + pula * 0.6, k.volante * 0.2 + (k.comemora ? Math.sin(tempo * 9) * 0.25 : 0))
      L.compose(V.set(ax, ay + pula * 0.45 + (k.comemora ? Math.abs(Math.sin(tempo * 7)) * 0.3 : 0), az), Q.setFromEuler(E), S.setScalar(1.12))
      mp.setMatrixAt(v.ip, L.premultiply(M))
      v.giro += k.v * dt * 2.4
      mk.rodas.forEach((r, a) => [-1, 1].forEach((lado, b) => {
        E.set(v.giro, a === 0 ? k.volante * -0.42 : 0, 0)
        L.compose(V.set(lado * r.x, r.r, r.z), Q.setFromEuler(E), S.set(r.l, r.r, r.r))
        this.rodas.setMatrixAt(v.i * 4 + a * 2 + b, L.premultiply(M))
      }))
      if (v.some > 0) { E.set(p.rampa, p.ang + v.inclina, 0); const e = v.some / (1 + (p.y - p.chao) * 0.12); this.sombra.setMatrixAt(v.i, R.compose(V.set(p.x, p.chao + 0.09, p.z), Q.setFromEuler(E), S.set(e, 1, e))) } else this.sombra.setMatrixAt(v.i, ZERO)
      if (k.escudo > 0) this.bolha.setMatrixAt(v.i, R.compose(V.set(p.x, p.y + 0.85, p.z), Q.identity(), S.setScalar((k.escudo < 3 && Math.sin(tempo * 20) > 0 ? 0.86 : 1) + Math.sin(tempo * 5) * 0.03)))
      else this.bolha.setMatrixAt(v.i, ZERO)
    }
    for (const m of [this.rodas, this.sombra, this.bolha, ...Object.values(this.piloto), ...Object.values(this.kart).flatMap((q) => [q.tinta, q.resto])]) m.instanceMatrix.needsUpdate = true
  }
}
