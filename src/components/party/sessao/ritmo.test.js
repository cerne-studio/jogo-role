import test from 'node:test'
import assert from 'node:assert/strict'
import { timeline } from './ritmo.js'
import { NUMEROS } from '../dados/numeros.js'

test('timeline dá o ritmo de dado, passos e efeitos sem relógio externo', () => {
  const lista = timeline([{ tipo: 'dado' }, { tipo: 'passo' }, { tipo: 'moedas' }])
  assert.deepEqual(lista.map(x => x.inicio), [0, NUMEROS.segundos.dado * 1000, (NUMEROS.segundos.dado + NUMEROS.segundos.passo) * 1000])
  assert.equal(lista.at(-1).fim, (NUMEROS.segundos.dado + NUMEROS.segundos.passo + NUMEROS.segundos.efeito) * 1000)
})

test('bônus empatado ocupa um momento só; categorias diferentes vêm em sequência', () => {
  const b = (categoria, jogador) => ({ tipo: 'bonus', categoria, jogador }), s = NUMEROS.segundos.bonus * 1000
  const lista = timeline([b('casas', 'j1'), b('casas', 'j2'), b('itens', 'j1'), { tipo: 'fim' }])
  assert.deepEqual(lista.map(x => x.inicio), [0, 0, s, 2 * s])
})
