import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { montarTabuleiro } from '../tabuleiro3d.js'
import { ELIPSE, MAPAS } from '../layout.js'
import { montarSantos } from './santos.js'

test('cenário não encobre nenhuma das 32 casas nas câmeras geral e de acompanhamento', () => {
  const cena = new THREE.Scene(), cenario = montarSantos(cena)
  cena.updateMatrixWorld(true)
  const objetos = []
  cenario.grupo.traverse(o => { if (o.isMesh && o.userData.oclusor !== false) objetos.push(o) })

  const fov = 40, aspecto = 1280 / 720, tan = Math.tan(THREE.MathUtils.degToRad(fov / 2))
  const d = Math.max((ELIPSE.b + 7) * .9 / tan, (ELIPSE.a + 6) / (tan * aspecto))
  const geral = new THREE.Vector3(0, .68, .73).normalize().multiplyScalar(d).add(new THREE.Vector3(0, 0, 1.5))
  const ray = new THREE.Raycaster(), alvo = new THREE.Vector3(), direção = new THREE.Vector3()

  for (const [id, p] of Object.entries(MAPAS.santos)) {
    alvo.set(p.x, .55, p.z)
    const câmeras = { geral, acompanhamento: new THREE.Vector3(p.x, 10, p.z + 14) }
    for (const [nome, câmera] of Object.entries(câmeras)) {
      const distância = câmera.distanceTo(alvo)
      ray.set(câmera, direção.copy(alvo).sub(câmera).normalize())
      const bloqueio = ray.intersectObjects(objetos, false).find(hit => hit.distance < distância - .45)
      assert.equal(bloqueio, undefined, `casa ${id} encoberta na câmera ${nome}`)
    }
  }
})

test('tabuleiro permanece abaixo de 150 chamadas de desenho estáticas', () => {
  const { cena } = montarTabuleiro()
  let malhas = 0
  cena.traverse(o => { if (o.isMesh) malhas++ })
  assert.ok(malhas <= 150, `${malhas} malhas visíveis`)
})
