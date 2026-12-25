import test from 'node:test'
import assert from 'node:assert/strict'
import { PISTAS } from '../../dados/pistas.js'
import { montarPista } from '../pista.js'
import { Corrida } from '../corrida.js'
import { aplicar, fotografar } from '../foto.js'
import { grid } from './comum.js'

const nova = (itens = false) => new Corrida({ pista: montarPista(PISTAS[0]), participantes: grid(4), semente: 17, comItens: itens })

test('foto JSON repõe corrida e mantém a simulação próxima', () => {
  const a = nova(), b = nova()
  for (let i = 0; i < 360; i++) a.passo()
  const foto = JSON.parse(JSON.stringify(fotografar(a, { k: 2, n: 7 })))
  assert.ok(Buffer.byteLength(JSON.stringify(foto)) < 6000)
  aplicar(b, foto)
  for (let i = 0; i < 30; i++) { a.passo(); b.passo() }
  for (let i = 0; i < a.karts.length; i++) assert.ok(Math.hypot(a.karts[i].x - b.karts[i].x, a.karts[i].z - b.karts[i].z) < 1, `kart ${i}`)
})

test('foto casa projéteis, óleo e caixas pelos ids', () => {
  const a = nova(true), b = nova(true)
  a.projeteis.push({ id: 31, tipo: 'pulso', dono: 'k0', prog: 12, d: 1, v: 95, vida: 1, preso: false, raio: 0, pegou: { k1: 1 } })
  a.oleos.push({ id: 32, tipo: 'oleo', dono: 'k1', nasceu: 1, s: 8, d: 2, preso: false, raio: 0, pegou: false })
  a.caixas[3].volta = 9
  aplicar(b, JSON.parse(JSON.stringify(fotografar(a, { k: 1, n: 1 }))))
  assert.deepEqual(b.projeteis.map((o) => o.id), [31])
  assert.deepEqual(b.oleos.map((o) => o.id), [32])
  assert.equal(b.caixas[3].volta, 9)
})
