import test from 'node:test'
import assert from 'node:assert/strict'
import { MODOS, apurar, maxImpostores, pontuar } from './regras.js'

test('limite de impostores', () => {
  assert.equal(maxImpostores(3), 1)
  assert.equal(maxImpostores(5), 2)
})

test('K=2 pega dois líderes e respeita empate no corte', () => {
  assert.deepEqual(apurar([{ alvos: ['a', 'b'] }, { alvos: ['a', 'b'] }, { alvos: ['a', 'c'] }], 2).pegos.sort(), ['a', 'b'])
  assert.deepEqual(apurar([{ alvos: ['a'] }, { alvos: ['b'] }, { alvos: ['c'] }], 2).pegos, [])
})

test('pontuação multi-impostor, chute e modo secreto', () => {
  const base = { jogadores: ['n1', 'n2', 'i1', 'i2'], impostores: ['i1', 'i2'], pegos: ['i1', 'i2'], votos: [{ votante: 'n1', alvos: ['i1', 'i2'] }, { votante: 'n2', alvos: ['i1'] }] }
  assert.deepEqual(pontuar({ ...base, modo: MODOS.sem_palpite }).pontos, { n1: 3, n2: 2, i1: 0, i2: 0 })
  assert.equal(pontuar({ ...base, modo: MODOS.palpite, chutes: { i1: true } }).vencedor, 'impostores')
  assert.equal(pontuar({ ...base, modo: MODOS.secreto, chutes: { i1: true } }).vencedor, 'grupo')
})

const rodada = { jogadores: ['n1', 'n2', 'n3', 'i1', 'i2'], impostores: ['i1', 'i2'] }

test('um pego e um escapou: impostores vencem, só quem escapou pontua', () => {
  const r = pontuar({ ...rodada, pegos: ['i1'], votos: [{ votante: 'n1', alvos: ['i1', 'n2'] }] })
  assert.deepEqual(r, { vencedor: 'impostores', escaparam: ['i2'], pontos: { n1: 1, n2: 0, n3: 0, i1: 0, i2: 2 } })
})

test('K=1 com empate não pega ninguém', () => {
  assert.deepEqual(apurar([{ alvo: 'a' }, { alvo: 'b' }], 1).pegos, [])
})

test('2/1/1 com K=2 pega só o líder', () => {
  assert.deepEqual(apurar([{ alvos: ['a', 'b'] }, { alvos: ['a', 'c'] }], 2).pegos, ['a'])
})

test('pegos saem por votos e depois por id', () => {
  assert.deepEqual(apurar([{ alvos: ['c', 'z'] }, { alvos: ['z', 'a'] }, { alvos: ['a', 'c'] }, { alvos: ['z'] }], 3).pegos, ['z', 'a', 'c'])
})

test('palpite errado ou ausente não salva ninguém', () => {
  const pegos = ['i1', 'i2']
  assert.equal(pontuar({ ...rodada, pegos, chutes: { i1: false } }).vencedor, 'grupo')
  assert.equal(pontuar({ ...rodada, pegos }).vencedor, 'grupo')
  assert.deepEqual(pontuar({ ...rodada, pegos, chutes: { i1: false, i2: true } }).escaparam, ['i2'])
})

test('impostor ausente não conta como fuga se outro ficou; se todos saíram, escapam', () => {
  assert.equal(pontuar({ ...rodada, pegos: ['i1'], presentes: ['n1', 'n2', 'n3', 'i1'] }).vencedor, 'grupo')
  assert.equal(pontuar({ ...rodada, presentes: ['n1', 'n2', 'n3'] }).vencedor, 'impostores')
})

test('inocente pego não ganha nada nem chuta', () => {
  const r = pontuar({ ...rodada, pegos: ['i1', 'n1'], chutes: { n1: true } })
  assert.deepEqual(r.escaparam, ['i2'])
  assert.equal(r.pontos.n1, 0)
})

test('voto legado com alvo único pontua igual', () => {
  const r = pontuar({ jogadores: ['n1', 'n2', 'i1'], impostores: ['i1'], pegos: ['i1'], votos: [{ votante: 'n1', alvo: 'i1' }] })
  assert.deepEqual(r.pontos, { n1: 2, n2: 1, i1: 0 })
})
