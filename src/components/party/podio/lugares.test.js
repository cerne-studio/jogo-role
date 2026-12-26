import test from 'node:test'
import assert from 'node:assert/strict'
import { LARGURA, lugares } from './lugares.js'

const rank = (...posicoes) => posicoes.map((posicao, i) => ({ jogador: `j${i + 1}`, posicao }))
const altura = (ls, id) => ls.find(l => l.jogador === id).altura

test('todo mundo sobe, sem dividir vaga, de 2 a 8 jogadores', () => {
  for (const r of [rank(1, 2), rank(1, 2, 3), rank(1, 2, 3, 4), rank(1, 2, 3, 4, 5, 6), rank(1, 2, 3, 4, 5, 6, 7, 8)]) {
    const ls = lugares(r), xs = ls.map(l => l.x)
    assert.deepEqual(ls.map(l => l.jogador).sort(), r.map(l => l.jogador))
    for (let i = 1; i < xs.length; i++) assert.equal(xs[i] - xs[i - 1], LARGURA)
    assert.ok(Math.abs(xs.reduce((a, b) => a + b)) < 1e-9)
    assert.ok(ls.every(l => l.altura > 0))
    for (let i = 1; i < r.length; i++) assert.ok(altura(ls, r[i - 1].jogador) > altura(ls, r[i].jogador))
  }
})

test('com três, o campeão fica no meio', () => assert.equal(lugares(rank(1, 2, 3))[1].jogador, 'j1'))

test('empate divide a altura, e empatados ficam lado a lado', () => {
  for (const [r, iguais] of [[rank(1, 1, 3, 4), ['j1', 'j2']], [rank(1, 2, 2, 4), ['j2', 'j3']], [rank(1, 2, 3, 3), ['j3', 'j4']], [rank(1, 1, 1, 4), ['j1', 'j2', 'j3']], [rank(1, 1, 1, 1), ['j1', 'j2', 'j3', 'j4']]]) {
    const ls = lugares(r)
    assert.equal(new Set(iguais.map(id => altura(ls, id))).size, 1)
  }
  const vagas = lugares(rank(1, 1, 3, 4)).map(l => l.jogador)
  assert.equal(Math.abs(vagas.indexOf('j1') - vagas.indexOf('j2')), 1)
})
