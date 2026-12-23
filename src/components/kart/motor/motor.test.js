import test from 'node:test'
import assert from 'node:assert/strict'
import { PISTAS } from '../dados/pistas.js'
import { KARTS, PILOTOS } from '../dados/garagem.js'
import { montarPista } from './pista.js'
import { Corrida } from './corrida.js'
import { classificar, pontosDaPosicao, somarCorrida } from './campeonato.js'

const grid = (n, humanos = 0) => Array.from({ length: n }, (_, i) => ({ id: `k${i}`, nome: `K${i}`, piloto: PILOTOS[i % PILOTOS.length].id, kart: KARTS[i % 6].id, humano: i < humanos }))
test('pontos: 24 karts dão 30, 26, 23, 21 ... 1, sempre decrescente', () => {
  for (const n of [8, 12, 16, 20, 24]) {
    const p = Array.from({ length: n }, (_, i) => pontosDaPosicao(i + 1, n))
    assert.equal(p.at(-1), 1)
    assert.ok(p.every((v, i) => !i || v < p[i - 1]))
  }
  assert.deepEqual([1, 2, 3, 4, 24].map((x) => pontosDaPosicao(x, 24)), [30, 26, 23, 21, 1])
})

test('campeonato soma as corridas e desempata por vitórias', () => {
  let t = somarCorrida({}, ['a', 'b', 'c', 'd'])
  t = somarCorrida(t, ['b', 'a', 'c', 'd'])
  assert.equal(t.a.pontos, t.b.pontos)
  assert.equal(classificar(t)[0].id, 'b') // mesmas posições: vale a última corrida
  const x = { a: { pontos: 20, posicoes: [2, 2] }, b: { pontos: 20, posicoes: [1, 4] } }
  assert.equal(classificar(x)[0].id, 'b')
})

test('drift segurado dá turbo e manobra na rampa também', () => {
  const pista = montarPista(PISTAS[4])
  const c = new Corrida({ pista, participantes: grid(1, 1), semente: 1, comItens: false })
  const k = c.karts[0]
  while (c.fase === 'largada') c.passo({})
  for (let i = 0; i < 240; i++) c.passo({ k0: { acel: true, volante: 0 } })
  for (let i = 0; i < 100; i++) c.passo({ k0: { acel: true, volante: k.drift ? -0.9 : 1, pulo: true } })
  assert.equal(k.drift, 1)
  c.passo({ k0: { acel: true, volante: 1, pulo: false } })
  assert.ok(k.turbo > 0, 'drift não deu turbo')
  k.turbo = 0; k.noAr = true; k.salto = false; k.y = k.chao + 3; k.vy = 5; k.tAr = 0
  for (let i = 0; i < 10; i++) c.passo({ k0: { acel: true, volante: 0 } })
  c.passo({ k0: { acel: true, pulo: true, volante: 0 } })
  assert.ok(k.truque)
  for (let i = 0; i < 90 && k.noAr; i++) c.passo({ k0: { acel: true, volante: 0 } })
  assert.ok(k.turbo > 0, 'manobra não deu turbo')
})

test('freio segurado vira ré', () => {
  const c = new Corrida({ pista: montarPista(PISTAS[0]), participantes: grid(1, 1), comItens: false })
  while (c.fase === 'largada') c.passo({})
  for (let i = 0; i < 180; i++) c.passo({ k0: { freio: true, volante: 0 } })
  assert.ok(c.karts[0].v < -5 && c.karts[0].ré)
})

// Leva um kart reto até a primeira rampa e devolve se ele decolou e fez a manobra.
function passarNaRampa(entradaExtra) {
  const pista = montarPista(PISTAS[1])
  const c = new Corrida({ pista, participantes: grid(1, 1), comItens: false })
  const k = c.karts[0], r = pista.rampas[1]
  while (c.fase === 'largada') c.passo({})
  const i = Math.round((r.s - 30) / pista.h)
  Object.assign(k, { x: pista.x[i], y: pista.y[i], z: pista.z[i], ang: pista.ang[i], dir: pista.ang[i], idx: i, s: i * pista.h, d: 0, chao: pista.y[i], v: 30 })
  let rampa = false, manobra = false
  for (let n = 0; n < 150; n++) {
    const falta = r.s + r.comp / 2 - k.s
    c.passo({ k0: { acel: true, volante: 0, ...entradaExtra(falta, k) } })
    for (const e of c.lerEventos()) { rampa ||= e.tipo === 'rampa'; manobra ||= e.tipo === 'manobra' }
  }
  return { rampa, manobra }
}
test('manobra vale sacudindo antes, durante ou depois da rampa, e pulando em cima dela', () => {
  const ok = { rampa: true, manobra: true }
  assert.deepEqual(passarNaRampa((falta) => ({ sacode: falta > 2 && falta < 8 })), ok, 'sacudiu antes')
  assert.deepEqual(passarNaRampa((_, k) => ({ sacode: k.noAr && k.tAr > 0.3 })), ok, 'sacudiu no ar')
  assert.deepEqual(passarNaRampa((falta) => ({ pulo: falta > -2 && falta < 4 })), ok, 'apertou pulo em cima')
  assert.deepEqual(passarNaRampa(() => ({})), { rampa: true, manobra: false }, 'sem pedir não faz')
})
