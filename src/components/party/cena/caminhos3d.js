import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { tabuleiros } from '../dados/tabuleiros.js'
import { CASAS, CORES_ROTA } from './layout.js'

// Escolha de caminho: uma seta grande por saída e um anel em cada casa daquele lado, na cor da letra (A, B, C) da TV e do celular.
const SAIDAS = Object.fromEntries(Object.values(tabuleiros).flatMap(t => t.casas.map(c => [c.id, c.saidas])))
const MAX_ANEIS = 27, PASSOS = 9

export function trilhas(opcoes) {
  const t = opcoes.map(id => { const l = [id]; while (l.length < PASSOS && SAIDAS[l.at(-1)].length === 1) l.push(SAIDAS[l.at(-1)][0]); return l })
  return t.map((l, i) => { const fim = l.findIndex(c => t.some((o, k) => k !== i && o.includes(c))); return fim < 0 ? l : l.slice(0, Math.max(1, fim)) })
}

export function criarCaminhos() {
  const grupo = new THREE.Group(); grupo.visible = false; grupo.name = 'caminhos'
  const forma = new THREE.Shape([[-.42, -.9], [.42, -.9], [.42, .1], [.95, .1], [0, 1.15], [-.95, .1], [-.42, .1]].map(p => new THREE.Vector2(...p)))
  const seta = f => new THREE.ExtrudeGeometry(f, { depth: .26, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 2 }).rotateX(-Math.PI / 2).rotateY(Math.PI)
  const geo = seta(forma), borda = seta(forma).scale(1.2, .6, 1.17).translate(0, -.1, 0)
  const setas = CORES_ROTA.map(cor => {
    const g = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: .45, roughness: .5 })), b = new THREE.Mesh(borda, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 }))
    m.castShadow = true; m.userData.oclusor = b.userData.oclusor = false; g.add(b, m); grupo.add(g); return g
  })
  const aneis = new THREE.InstancedMesh(mergeGeometries([new THREE.RingGeometry(1.46, 1.82, 32).rotateX(-Math.PI / 2)]), new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false }), MAX_ANEIS)
  aneis.userData.oclusor = false; aneis.frustumCulled = false; for (let i = 0; i < MAX_ANEIS; i++) aneis.setColorAt(i, new THREE.Color('#ffffff')); grupo.add(aneis)
  const m = new THREE.Matrix4(), cor = new THREE.Color()
  let chave = null, lista = []
  return {
    grupo,
    atualizar(casa, opcoes, tempo) {
      grupo.visible = !!opcoes
      if (!opcoes) { chave = null; return }
      const nova = `${casa}:${opcoes}`
      if (nova !== chave) { chave = nova; lista = trilhas(opcoes) }
      const de = CASAS[casa]
      setas.forEach((s, i) => {
        s.visible = i < opcoes.length
        if (!s.visible) return
        const p = CASAS[opcoes[i]], dx = p.x - de.x, dz = p.z - de.z, d = Math.hypot(dx, dz), k = .52 + .07 * Math.sin(tempo * 5)
        s.position.set(de.x + dx * k, .7 + .1 * Math.sin(tempo * 5), de.z + dz * k); s.rotation.y = Math.atan2(dx, dz); s.scale.setScalar(Math.min(1.15, d / 3.4))
      })
      let n = 0
      lista.forEach((l, i) => l.forEach((c, k) => {
        if (n >= MAX_ANEIS) return
        // a luz corre pelo caminho, no sentido em que se anda
        const pulso = 1 + .13 * Math.max(0, Math.sin(tempo * 5 - k * .9))
        aneis.setMatrixAt(n, m.makeScale(pulso, 1, pulso).setPosition(CASAS[c].x, .06 + i * .004, CASAS[c].z)); aneis.setColorAt(n++, cor.set(CORES_ROTA[i]))
      }))
      aneis.count = n; aneis.instanceMatrix.needsUpdate = true; aneis.instanceColor.needsUpdate = true
    },
  }
}
