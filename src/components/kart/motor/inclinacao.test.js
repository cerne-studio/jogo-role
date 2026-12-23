import test from 'node:test'
import assert from 'node:assert/strict'
import { curvaVolante, rolagem } from '../rede/inclinacao.js'

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1, `${a} != ${b}`)
// Celular em pé deitado de lado (topo pra esquerda, tela pra pessoa): beta 0, gama -90.
test('nivelado não vira, nas duas posições de tela', () => {
  perto(rolagem(0, -90, 90), 0)
  perto(rolagem(0, 90, 270), 0)
  perto(rolagem(0, -30, 90), 0)
})
test('baixar o lado direito vira pra direita; o esquerdo, pra esquerda', () => {
  // topo à esquerda: lado direito = base do aparelho; base mais baixa = beta positivo
  perto(rolagem(20, -60, 90), 20)
  perto(rolagem(-20, -60, 90), -20)
  // topo à direita: topo mais baixo = beta negativo
  perto(rolagem(-20, 60, 270), 20)
})
test('zona morta, batente e sensibilidade', () => {
  assert.equal(curvaVolante(1.5), 0)
  assert.equal(curvaVolante(40), 1)
  assert.equal(curvaVolante(-40), -1)
  assert.ok(curvaVolante(15, 1.5) > curvaVolante(15, 1))
})
