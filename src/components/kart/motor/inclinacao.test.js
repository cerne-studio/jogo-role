import test from 'node:test'
import assert from 'node:assert/strict'
import { curvaVolante, detectorSacudida, rolagem } from '../rede/inclinacao.js'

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

const leitura = (x, y, z, soGravidade) => (soGravidade ? { acceleration: null, accelerationIncludingGravity: { x, y, z } } : { acceleration: { x, y, z } })
test('sacudida moderada dispara, com ou sem gravidade na leitura', () => {
  for (const g of [false, true]) {
    const d = detectorSacudida(), base = g ? 9.8 : 0
    for (let i = 0; i < 40; i++) assert.equal(d(leitura(0.2, base, 0.1, g)), false)
    assert.equal(d(leitura(8, base + 1, 1, g)), true)
  }
})
test('virar o celular como volante não conta como sacudida', () => {
  const d = detectorSacudida()
  // 45 graus em meio segundo, a 60 leituras por segundo, só com gravidade
  for (let i = 0; i <= 30; i++) { const a = (i / 30) * (Math.PI / 4); assert.equal(d(leitura(9.8 * Math.sin(a), 9.8 * Math.cos(a), 0, true)), false) }
})
