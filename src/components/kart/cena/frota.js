import * as THREE from 'three'
import { KARTS, PILOTOS, pilotoPorId } from '../dados/garagem.js'
import { geoKart, geoRoda, medidasKart } from './karts.js'
import { geoPiloto } from './pilotos.js'
import { definirEconomia } from './escultura.js'
import { materialVivo } from './material.js'
import { tela } from './geo.js'
import { geoCubo } from './itens3d.js'

const M = new THREE.Matrix4(), L = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), COR = new THREE.Color()
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)

// Esculpir custa tempo: cada modelo é feito uma vez e reaproveitado entre as corridas.
const LEVE = 2.3
const guardados = {}
function modelo(nome, fazer, economia) {
  return (guardados[`${nome}:${economia}`] ??= (definirEconomia(economia), fazer()))
}
// Cópia rasa: mesmos dados, mas cada malha tem as suas cores por instância.
function copia(g, n) {
  const c = new THREE.BufferGeometry()
  for (const [nome, a] of Object.entries(g.attributes)) c.setAttribute(nome, a)
  c.boundingSphere = g.boundingSphere
  c.setAttribute('acento', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3))
  return c
}

// Um modelo (kart ou piloto) em duas versões. Quem está perto de alguma câmera usa a cheia, o resto a leve, e quem ninguém vê não é desenhado.
class Modelo {
  constructor(criar, nome, fazer, n, material) {
    this.itens = Array.from({ length: n }, () => ({ m: new THREE.Matrix4(), cor: new THREE.Color(1, 1, 1), acento: new THREE.Color(1, 1, 1), x: 0, z: 0, some: false }))
    this.malhas = [1, LEVE].map((e) => { const g = copia(modelo(nome, fazer, e), n), m = criar(g, material, n); m.setColorAt(0, COR.set('#fff')); return m })
  }
  repartir(cams, raio) {
    const usado = [0, 0]
    for (const o of this.itens) {
      if (o.some) continue
      let v = -1
      for (const { position: c, frente, colado = 17 } of cams) {
        const dx = o.x - c.x, dz = o.z - c.z
        if (dx * frente.x + dz * frente.z < -5) continue // atrás desta câmera
        const q = dx * dx + dz * dz
        if (o.bot && q < colado) { v = -1; break } // bot colado na câmera taparia a tela
        v = q < raio * raio ? 0 : 1
        if (v === 0) break
      }
      if (v < 0) continue
      const malha = this.malhas[v], i = usado[v]++
      malha.setMatrixAt(i, o.m)
      malha.setColorAt(i, o.cor)
      o.acento.toArray(malha.geometry.attributes.acento.array, i * 3)
    }
    this.malhas.forEach((m, v) => { m.count = usado[v]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.acento.needsUpdate = true })
  }
}

// Desenha a frota com poucas chamadas: malhas instanciadas por modelo de kart, por piloto, e uma só de rodas.
export class Frota {
  constructor(grupo, lista, contorno) {
    this.lista = lista
    const vivo = (this.material = materialVivo(contorno))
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
      if (n) this.kart[id] = Object.assign(new Modelo(nova, 'kart-' + id, () => geoKart(id), n, vivo), medidasKart(id))
    }
    for (const { id } of PILOTOS) {
      const n = lista.filter((k) => k.piloto === id).length
      if (n) this.piloto[id] = new Modelo(nova, 'piloto-' + id, () => geoPiloto(id), n, vivo)
    }
    this.rodas = new Modelo(nova, 'roda', geoRoda, lista.length * 4, vivo)
    this.modelos = [...Object.values(this.kart), ...Object.values(this.piloto), this.rodas]
    const texSombra = tela(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.6, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) })
    this.sombra = nova(new THREE.PlaneGeometry(2.9, 3.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), lista.length, false)
    this.bolha = nova(new THREE.IcosahedronGeometry(1.95, 2), new THREE.MeshPhongMaterial({ color: '#5fe3ff', transparent: true, opacity: 0.28, shininess: 120, specular: '#ffffff', depthWrite: false }), lista.length, false)
    this.gelo = nova(geoCubo(), new THREE.MeshPhongMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.62, shininess: 160, specular: '#ffffff', flatShading: true, depthWrite: false }), lista.length, false)
    const conta = {}
    lista.forEach((k, i) => {
      k.vis = { i, ik: (conta['k' + k.kart] = (conta['k' + k.kart] ?? -1) + 1), ip: (conta['p' + k.piloto] = (conta['p' + k.piloto] ?? -1) + 1), giro: 0, tam: 1, chato: 1, inclina: 0, rola: 0, danca: 0, some: 1 }
      this.kart[k.kart].itens[k.vis.ik].cor.set(k.cor)
      this.kart[k.kart].itens[k.vis.ik].bot = this.piloto[k.piloto].itens[k.vis.ip].bot = !k.humano
      for (let r = 0; r < 4; r++) this.rodas.itens[i * 4 + r].bot = !k.humano
      // roupa: a do personagem, ou a sorteada pro bot
      const roupa = k.roupa ?? pilotoPorId(k.piloto), p = this.piloto[k.piloto].itens[k.vis.ip]
      p.cor.set(roupa.traje)
      p.acento.set(roupa.acento)
    })
  }

  // pose(k) devolve { x, y, z, ang } já interpolado; rampa = inclinação do chão
  atualizar(pose, dt, tempo) {
    for (const k of this.lista) {
      const v = k.vis, mk = this.kart[k.kart], ik = mk.itens[v.ik], ip = this.piloto[k.piloto].itens[v.ip]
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
      // gigante cresce, atropelado fica achatado por um tempo
      v.tam += ((k.gigante > 0 ? (k.gigante < 1.2 && Math.sin(tempo * 22) > 0 ? 1.5 : 1.85) : 1) - v.tam) * Math.min(1, dt * 7)
      v.chato += ((k.achatado > 0 ? 0.36 : 1) - v.chato) * Math.min(1, dt * (k.achatado > 0 ? 20 : 8))
      const pulsa = v.some * v.tam * (k.invencivel > 0 ? 1 + Math.sin(tempo * 18) * 0.05 : 1)
      const tremor = k.v > 1 ? Math.sin(tempo * 41 + v.i) * 0.012 : Math.sin(tempo * 60 + v.i) * (0.01 + k.giro * 0.03)
      M.compose(V.set(p.x, p.y + tremor, p.z), Q.setFromEuler(E), S.set(pulsa * (1.38 - v.chato * 0.32), pulsa * 1.06 * v.chato, pulsa * (1.38 - v.chato * 0.32)).clampScalar(0.0001, 9))
      ik.m.copy(M)
      ik.x = ip.x = p.x
      ik.z = ip.z = p.z
      ik.some = ip.some = v.some <= 0
      if (k.invencivel > 0) ik.cor.setHSL((tempo * 1.4 + v.i * 0.1) % 1, 1, 0.6)
      else if (v.arco) ik.cor.set(k.cor)
      v.arco = k.invencivel > 0
      // piloto: inclina pra dentro da curva; na manobra levanta e gira os braços pra cima
      const [ax, ay, az] = mk.assento, pula = v.danca ? Math.sin(v.danca * Math.PI) : 0
      E.set(-0.05 - pula * 0.3, k.volante * -0.18 + pula * 0.6, k.volante * 0.2 + (k.comemora ? Math.sin(tempo * 9) * 0.25 : 0))
      L.compose(V.set(ax, ay + pula * 0.45 + (k.comemora ? Math.abs(Math.sin(tempo * 7)) * 0.3 : 0), az), Q.setFromEuler(E), S.setScalar(1.12))
      ip.m.copy(L.premultiply(M))
      v.giro += k.v * dt * 2.4
      mk.rodas.forEach((r, a) => [-1, 1].forEach((lado, b) => {
        E.set(v.giro, a === 0 ? k.volante * -0.42 : 0, 0)
        L.compose(V.set(lado * r.x, r.r, r.z), Q.setFromEuler(E), S.set(r.l, r.r, r.r))
        const roda = this.rodas.itens[v.i * 4 + a * 2 + b]
        roda.m.copy(L.premultiply(M))
        roda.x = p.x
        roda.z = p.z
        roda.some = ik.some
      }))
      if (v.some > 0) { E.set(p.rampa, p.ang + v.inclina, 0); const e = (v.some * v.tam) / (1 + (p.y - p.chao) * 0.12); this.sombra.setMatrixAt(v.i, R.compose(V.set(p.x, p.chao + 0.09, p.z), Q.setFromEuler(E), S.set(e, 1, e))) } else this.sombra.setMatrixAt(v.i, ZERO)
      if (k.escudo > 0) this.bolha.setMatrixAt(v.i, R.compose(V.set(p.x, p.y + 0.85, p.z), Q.identity(), S.setScalar((k.escudo < 3 && Math.sin(tempo * 20) > 0 ? 0.86 : 1) + Math.sin(tempo * 5) * 0.03)))
      else this.bolha.setMatrixAt(v.i, ZERO)
      if (k.congelado > 0) this.gelo.setMatrixAt(v.i, R.compose(V.set(p.x + Math.sin(tempo * 50) * (k.congelado < 0.7 ? 0.06 : 0), p.y + 0.9, p.z), Q.setFromEuler(E.set(0, p.ang, 0)), S.setScalar(Math.min(1, 0.5 + (2.2 - k.congelado) * 5))))
      else this.gelo.setMatrixAt(v.i, ZERO)
    }
    for (const m of [this.sombra, this.bolha, this.gelo]) m.instanceMatrix.needsUpdate = true
  }
  // Uma vez por quadro, valendo pra todas as telas: reenviar os dados a cada tela trava a placa de vídeo.
  paraCameras(cams, raio) {
    for (const c of cams) c.getWorldDirection((c.frente ??= new THREE.Vector3()))
    for (const m of this.modelos) m.repartir(cams, raio)
  }
}
