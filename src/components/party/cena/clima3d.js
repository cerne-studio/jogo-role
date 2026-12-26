import * as THREE from 'three'
import { acaso } from './fisica.js'

// Tempo ruim (todo mundo perde) e visitas (quem caiu ganha) nos eventos do mapa Brasil. Uma malha só, reaproveitada.
const N = 64, DURA = 1900
const TIPO = { chuva: { cor: ['#7cc7ff', '#4aa3e8'], s: [.07, .62, .07], cai: 15 }, neve: { cor: ['#ffffff', '#dff0ff'], s: [.2, .2, .2], cai: 6 }, confete: { cor: ['#ffd23f', '#ff5a3c', '#2bb673', '#38b6e0', '#ff7ac0'], s: [.26, .05, .18], cai: 5 } }
export function criarClima() {
  const malha = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9 }), N)
  malha.name = 'clima'; malha.visible = false; malha.frustumCulled = false; malha.userData.oclusor = false
  const cor = new THREE.Color(); for (let i = 0; i < N; i++) malha.setColorAt(i, cor.set('#ffffff'))
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3()
  let antes = null
  return {
    malha,
    // onde: { x, z, raio }; t em ms desde o começo do evento
    atualizar(tipo, onde, t) {
      malha.visible = !!tipo && !!onde && t >= 0 && t < DURA
      if (!malha.visible) return
      const d = TIPO[tipo]
      if (antes !== tipo) { antes = tipo; for (let i = 0; i < N; i++) malha.setColorAt(i, cor.set(d.cor[i % d.cor.length])); malha.instanceColor.needsUpdate = true }
      const some = Math.min(1, (DURA - t) / 300, t / 150)
      for (let i = 0; i < N; i++) {
        const alto = 9, y = alto - ((acaso(i + 70) * alto + t / 1000 * d.cai) % alto), a = acaso(i) * 6.283, r = Math.sqrt(acaso(i + 31)) * onde.raio, gira = tipo === 'chuva' ? 0 : t / 300 + i
        malha.setMatrixAt(i, m.compose(v.set(onde.x + Math.cos(a) * r, y + .2, onde.z + Math.sin(a) * r), q.setFromEuler(e.set(gira, gira * .7, tipo === 'chuva' ? .12 : gira)), s.set(...d.s).multiplyScalar(some)))
      }
      malha.instanceMatrix.needsUpdate = true
    },
  }
}
