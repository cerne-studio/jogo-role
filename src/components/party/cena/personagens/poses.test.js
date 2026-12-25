import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { economia, definirEconomia } from '../../../kart/cena/escultura.js'
import { ELENCO, personagemPorId } from './elenco.js'
import { J, JUNTAS, PERNA } from './esqueleto.js'
import { criarBoneco, materialBoneco } from './boneco.js'
import { CAMPOS, CICLO, alturaSalto, andar, arco, avancoSalto, comemorar, misturar, neutra, parado, peAndando, saltar, triste, virar } from './poses.js'

const perto = (a, b, folga = 1e-6) => assert.ok(Math.abs(a - b) <= folga, `${a} != ${b}`)
const iguais = (a, b, folga = 1e-6) => a.forEach((v, i) => perto(v, b[i], folga))
const FESTAS = [...new Set(ELENCO.map((p) => p.comemora))]

test('poses são finitas e limitadas em qualquer momento', () => {
  const o = neutra()
  const conferir = (nome) => {
    for (let i = 0; i < o.length; i++) {
      const c = i % CAMPOS, v = o[i], onde = `${nome} ${JUNTAS[(i / CAMPOS) | 0].nome}[${c}] = ${v}`
      assert.ok(Number.isFinite(v), onde)
      if (c < 3) assert.ok(Math.abs(v) <= Math.PI * 2 + 1e-9, onde)
      else if (c < 6) assert.ok(Math.abs(v) <= 1.2, onde)
      else assert.ok(v > 0 && v <= 1.6, onde)
    }
  }
  for (let t = 0; t < 40; t += 0.037) {
    for (let s = 1; s <= 6; s++) { parado(o, t, s); conferir('parado') }
    for (const f of FESTAS) { comemorar(o, t, f); conferir('comemorar ' + f) }
    triste(o, t); conferir('triste')
    andar(o, t); conferir('andar')
  }
  for (let k = -0.2; k <= 1.2; k += 0.005) { saltar(o, k); conferir('saltar') }
})

test('andar se repete a cada ciclo de distância', () => {
  for (let d = 0; d < CICLO; d += CICLO / 23) iguais(andar(neutra(), d), andar(neutra(), d + CICLO * 5), 1e-9)
  assert.notDeepEqual([...andar(neutra(), 0)], [...andar(neutra(), CICLO / 2)])
})

// Tornozelo no mundo, só com a cadeia quadril → coxa → canela (o corpo não gira ao andar)
function tornozelo(o, s) {
  const e = new THREE.Euler(), v = new THREE.Vector3(0, -PERNA.canela, 0), g = (n) => J[n] * CAMPOS, l = s === 'E' ? 1 : -1
  v.applyEuler(e.set(o[g('canela' + s)], o[g('canela' + s) + 1], o[g('canela' + s) + 2], 'ZXY')); v.y -= PERNA.coxa
  v.applyEuler(e.set(o[g('coxa' + s)], o[g('coxa' + s) + 1], o[g('coxa' + s) + 2], 'ZXY'))
  return v.add(new THREE.Vector3(l * PERNA.x + o[g('quadril') + 3], PERNA.quadril + o[g('quadril') + 4], o[g('quadril') + 5]))
}

test('o pé de apoio não patina e sempre há um pé no chão', () => {
  const antes = {}
  for (let d = 0; d < CICLO * 3; d += 0.004) {
    const o = andar(neutra(), d)
    let apoios = 0;
    [['E', 0], ['D', 0.5]].forEach(([s, defasa]) => {
      const p = tornozelo(o, s)
      const n = Math.floor(d / CICLO + defasa)
      if (peAndando(d / CICLO + defasa).apoio) {
        apoios++
        perto(p.y, PERNA.tornozelo, 1e-6)
        if (antes[s]?.n === n) { perto(p.z + d, antes[s].z, 1e-6); perto(p.x, antes[s].x, 1e-6) }
        antes[s] = { n, z: p.z + d, x: p.x }
      } else assert.ok(p.y >= PERNA.tornozelo - 1e-6)
    })
    assert.ok(apoios >= 1)
  }
})

test('parado e triste mantêm o pé de apoio no lugar', () => {
  for (let t = 0; t < 12; t += 0.05) for (const o of [parado(neutra(), t, 2), triste(neutra(), t)]) { const p = tornozelo(o, 'E'); perto(p.y, PERNA.tornozelo, 1e-6); perto(p.z, 0, 1e-6) }
})

test('pulo emenda casas seguidas, fica no chão nas pontas e avança só no ar', () => {
  iguais(saltar(neutra(), 0), saltar(neutra(), 1))
  perto(alturaSalto(0), 0); perto(alturaSalto(1), 0)
  assert.equal(avancoSalto(0), 0); assert.equal(avancoSalto(1), 1)
  let antes = 0
  for (let k = 0; k <= 1; k += 0.01) {
    const a = avancoSalto(k); assert.ok(a >= antes); antes = a
    if (a > 0 && a < 1) assert.ok(alturaSalto(k) > 0)
  }
})

test('virar usa o menor arco e não depende da taxa de quadros', () => {
  const r = (g) => (g * Math.PI) / 180
  perto(arco(r(170), r(-170)), r(20)); perto(arco(r(-170), r(170)), r(-20)); perto(arco(r(10), r(730)), 0)
  let a = r(170)
  for (let i = 0; i < 120; i++) { const n = virar(a, r(-170), 1 / 60); assert.ok(arco(a, n) >= -1e-9); a = n }
  perto(arco(a, r(-170)), 0, 1e-3)
  let x = 0, y = 0
  for (let i = 0; i < 6; i++) x = virar(x, 2, 1 / 60)
  for (let i = 0; i < 3; i++) y = virar(y, 2, 1 / 30)
  perto(x, y, 1e-9)
})

test('mistura começa em uma pose e termina na outra', () => {
  const a = parado(neutra(), 1), b = triste(neutra(), 1)
  iguais(misturar(neutra(), a, b, 0), a); iguais(misturar(neutra(), a, b, 1), b)
})

test('elenco tem seis personagens distintos', () => {
  assert.equal(ELENCO.length, 11)
  for (const campo of ['id', 'nome', 'papel', 'frase']) assert.equal(new Set(ELENCO.map((p) => p[campo])).size, 11, campo)
  assert.equal(personagemPorId('iara').nome, 'Iara Turbo')
})

test('material mantém o esqueleto do three e recebe a cor do jogador', () => {
  const m = materialBoneco({ uCor: { value: null }, uAcento: { value: null } })
  const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }
  m.onBeforeCompile(s, null)
  for (const p of ['skinning_pars_vertex', 'skinbase_vertex', 'skinnormal_vertex', 'skinning_vertex']) assert.ok(s.vertexShader.includes(`#include <${p}>`), p)
  assert.ok(s.vertexShader.includes('uniform vec3 uCor, uAcento;'))
  assert.ok(s.vertexShader.includes('mat.z > 2.5 ? uCor'))
  assert.ok(s.uniforms.uCor && s.uniforms.uAcento)
  m.dispose()
})

test('cada boneco é uma malha só, com ossos válidos, e o descarte devolve tudo', () => {
  const antes = economia
  definirEconomia(2.3)
  try {
    const silhuetas = new Set()
    for (const { id } of ELENCO) {
      const a = criarBoneco(id, { cor: '#3b82f6' }), b = criarBoneco(id)
      assert.equal(economia, 2.3, 'não mexe no detalhe do kart')
      let malhas = 0
      a.grupo.traverse((o) => { if (o.isMesh) malhas++ })
      assert.equal(malhas, 1)
      assert.equal(a.malha.geometry, b.malha.geometry)
      const { skinIndex, skinWeight, position } = a.malha.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        assert.ok(skinIndex.getX(i) < JUNTAS.length && skinIndex.getY(i) < JUNTAS.length)
        perto(skinWeight.getX(i) + skinWeight.getY(i), 1, 1e-6)
      }
      silhuetas.add(position.count)
      // andar, pular e parar sem número inválido
      for (let q = 0; q < 90; q++) a.atualizar(q < 40 ? { x: q * 0.03 } : q < 70 ? { acao: 'saltar', k: (q - 40) / 30 } : {}, 16)
      a.grupo.updateMatrixWorld(true)
      for (const o of a.malha.skeleton.bones) assert.ok(o.matrixWorld.elements.every(Number.isFinite), o.name)
      let solta = 0
      a.malha.geometry.addEventListener('dispose', () => solta++)
      a.dispose(); a.dispose(); assert.equal(solta, 0)
      b.dispose(); assert.equal(solta, 1)
    }
    assert.equal(silhuetas.size, 11)
  } finally { definirEconomia(antes) }
})
