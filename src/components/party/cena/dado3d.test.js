import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { criarDados, FACES, pintasDo, pose, valoresDo } from './dado3d.js'
import { DADO_PARA } from './fisica.js'

const OLHARES = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(Math.sin(i * .55) * .82, .56, Math.cos(i * .55) * .82))
const evento = (valor, duplo = false, inicio = 3000) => ({ tipo: 'dado', jogador: 'j1', valor, duplo, inicio, fim: inicio + 3000 })

// Conta as pintas desenhadas em cada face da malha: 18 lados por disco, 18 triângulos na tampa de fora.
function pintasNaMalha(geo, normal) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, claro = new THREE.Color('#fffaf0')
  let tampas = 0
  for (let i = 0; i < p.count; i += 3) {
    if (Math.abs(c.getX(i) - claro.r) < 1e-4) continue
    const fora = [0, 1, 2].every(k => new THREE.Vector3().fromBufferAttribute(n, i + k).dot(normal) > .99 && new THREE.Vector3().fromBufferAttribute(p, i + k).dot(normal) > .505)
    if (fora) tampas++
  }
  return tampas / 18
}

test('cada face da malha tem as pintas do seu valor e lados opostos somam 7', () => {
  const geo = criarDados().dados[0].geometry
  for (let valor = 1; valor <= 6; valor++) {
    const normal = new THREE.Vector3(...FACES[valor].n)
    assert.equal(pintasNaMalha(geo, normal), valor)
    assert.equal(pintasDo(valor).length, valor)
    assert.equal(pintasNaMalha(geo, normal.clone().negate()), 7 - valor)
  }
})

const faceVista = (dado, olhar) => {
  const de = n => new THREE.Vector3(...n).applyQuaternion(dado.quaternion).dot(olhar.clone().normalize())
  const ordem = Object.entries(FACES).map(([valor, { n }]) => [Number(valor), de(n)]).sort((a, b) => b[1] - a[1])
  return { valor: ordem[0][0], folga: ordem[0][1] - ordem[1][1], frente: ordem[0][1] }
}

test('o dado 3D sempre para em ev.valor, de frente para a câmera, e fica parado', () => {
  const d = criarDados(), centro = { x: 4, z: -2 }
  for (let valor = 1; valor <= 6; valor++) for (const olhar of OLHARES) for (const inicio of [0, 3000, 7421]) {
    const ev = evento(valor, false, inicio)
    d.atualizar(ev, inicio + DADO_PARA, centro, olhar)
    const vista = faceVista(d.dados[0], olhar)
    assert.equal(vista.valor, valor)
    assert.ok(vista.frente > .95 && vista.folga > .5)
    assert.equal(d.dados[1].visible, false)
    const giro = d.dados[0].quaternion.clone(), lugar = d.dados[0].position.clone()
    d.atualizar(ev, inicio + 2700, centro, olhar)
    assert.ok(giro.angleTo(d.dados[0].quaternion) < 1e-6 && lugar.distanceTo(d.dados[0].position) < 1e-6)
  }
})

test('dado duplo: dois dados válidos, somam ev.valor e param certos', () => {
  const d = criarDados()
  for (let valor = 2; valor <= 12; valor++) for (const inicio of [0, 1800, 3000, 9600]) {
    const ev = evento(valor, true, inicio), partes = valoresDo(ev)
    assert.equal(partes[0] + partes[1], valor)
    assert.ok(partes.every(x => Number.isInteger(x) && x >= 1 && x <= 6))
    d.atualizar(ev, inicio + DADO_PARA, { x: 0, z: 0 }, OLHARES[0])
    assert.deepEqual(d.dados.map(m => faceVista(m, OLHARES[0]).valor), partes)
    assert.ok(d.dados.every(m => m.visible))
    assert.ok(d.dados[0].position.distanceTo(d.dados[1].position) > 1.4, 'não se atravessam')
  }
})

test('rola antes de parar, nunca fura o pandeiro e some fora do evento', () => {
  const d = criarDados(), ev = evento(4), olhar = OLHARES[2], final = pose(4, olhar), p = new THREE.Vector3()
  let giros = 0
  for (let t = 0; t <= 3000; t += 25) {
    d.atualizar(ev, ev.inicio + t, { x: 0, z: 0 }, olhar)
    d.grupo.updateMatrixWorld(true)
    if (d.dados[0].quaternion.angleTo(final) > 1) giros++
    const pos = d.dados[0].geometry.attributes.position
    let menor = Infinity
    for (let i = 0; i < pos.count; i += 7) menor = Math.min(menor, p.fromBufferAttribute(pos, i).applyMatrix4(d.dados[0].matrixWorld).y)
    assert.ok(menor > .66, `furou em ${t} ms (${menor})`)
  }
  assert.ok(giros > 15)
  d.atualizar({ ...ev, tipo: 'passo' }, ev.fim, { x: 0, z: 0 }, olhar)
  assert.equal(d.grupo.visible, false)
  d.atualizar(null, 0, { x: 0, z: 0 }, olhar)
  assert.equal(d.grupo.visible, false)
})
