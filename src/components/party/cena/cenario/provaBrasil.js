import * as THREE from 'three'
import { brasil } from '../../dados/brasil.js'
import { criarCamera } from '../camera.js'
import { DADO_PARA } from '../fisica.js'
import { ALTO, CASAS } from '../layout.js'
import { montarTabuleiro } from '../tabuleiro3d.js'

const base = { mapa: 'brasil', trofeu: '103', salto: null, ativo: 'j1', evento: null, agora: 0, decisao: null, caminho: null, vencedores: null }
// O que encobre quem joga em cada casa, nas câmeras do dado, da loja, do prêmio e do pulo.
export function encobertos(casas) {
  const t = montarTabuleiro('brasil'), ray = new THREE.Raycaster(), alvo = new THREE.Vector3(), dir = new THREE.Vector3(), olho = new THREE.Vector3(), problemas = [], fixos = []
  t.atualizar({ ...base, casas: {}, ativo: null }, 0, 0); t.cena.updateMatrixWorld(true)
  const cenario = t.cena.getObjectByName('cenario-brasil'); cenario.traverse(o => { if (o.isMesh && o.userData.oclusor !== false) fixos.push(o) })
  const ver = (vista, p, y, nome) => {
    const c = criarCamera().atualizar({ vista, posicao: () => p, aspecto: 16 / 9, dt: 16 }); olho.copy(c.olho)
    for (const h of [ALTO * .5, ALTO * .86]) {
      alvo.set(p.x, .36 + y + h, p.z); const d = olho.distanceTo(alvo); ray.set(olho, dir.copy(alvo).sub(olho).normalize()); ray.far = d - .5
      const hit = ray.intersectObjects(fixos, false)[0]
      if (hit) problemas.push(`${nome} ← ${hit.object.name} em ${hit.point.x.toFixed(1)},${hit.point.z.toFixed(1)}`)
    }
  }
  for (const { id, saidas } of casas) {
    const p = { x: CASAS[id].x - .45, y: .36, z: CASAS[id].z }, casa = { casas: { j1: id } }
    ver({ ...base, ...casa, evento: { tipo: 'dado', jogador: 'j1', valor: 3, inicio: 0, fim: 3000 }, agora: DADO_PARA }, p, 0, `dado ${id}`)
    ver({ ...base, ...casa, decisao: 'loja' }, p, 0, `frente ${id}`)
    if (saidas.length > 1) ver({ ...base, ...casa, decisao: 'caminho', caminho: saidas }, p, 0, `bifurcação ${id}`)
    for (const para of saidas) { const q = CASAS[para], a = CASAS[id]; ver({ ...base, ...casa, evento: { tipo: 'passo', jogador: 'j1', de: id, para, inicio: 0, fim: 600 }, agora: 300, salto: { jogador: 'j1', de: id, para, k: .5 } }, { x: (a.x + q.x) / 2, y: .36, z: (a.z + q.z) / 2 }, 1.1, `pulo ${id}>${para}`) }
  }
  t.dispose()
  return [...new Set(problemas)]
}
export const parte = (i, n) => brasil.filter((_, k) => k % n === i)
