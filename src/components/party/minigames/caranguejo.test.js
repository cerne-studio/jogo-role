import test from 'node:test'
import assert from 'node:assert/strict'
import { CARANGUEJO, CorridaCaranguejo } from './caranguejo.js'

const decisao = (formato = 'todos') => ({ id: 'd42', tipo: 'minigame', dados: formato === 'times'
  ? { formato, participantes: ['a', 'b', 'c', 'd'], times: [['a', 'b'], ['c', 'd']] }
  : { formato, participantes: formato === 'duelo' ? ['a', 'b'] : ['a', 'b', 'c', 'd'] } })

test('caranguejos aceitam só lados alternados e classificam por scores', () => {
  const corrida = new CorridaCaranguejo(decisao(), { distancia: 3 })
  corrida.avancar(3000)
  assert.equal(corrida.fase, 'correndo')
  corrida.toque('a', 'e', 3001); corrida.toque('a', 'e', 3002); corrida.toque('a', 'd', 3003); corrida.toque('a', 'e', 3004)
  assert.equal(corrida.scores.a, 3); assert.equal(corrida.terminou, true)
  assert.deepEqual(corrida.resultado().posicoes, { a: 1, b: 2, c: 2, d: 2 })
})
test('acumulados rejeitam duplicados e a corrida sem entrada termina', () => {
  const corrida = new CorridaCaranguejo(decisao('duelo'))
  corrida.avancar(3000)
  assert.equal(corrida.toque('a', { e: 1, d: 0 }, 3100), true)
  assert.equal(corrida.toque('a', { e: 1, d: 0 }, 3101), false)
  corrida.avancar(CARANGUEJO.MAX_CORRIDA_MS)
  assert.equal(corrida.terminou, true)
  assert.deepEqual(corrida.resultado().posicoes, { a: 1, b: 2 })
})
test('times usam soma e declaram empate', () => {
  const corrida = new CorridaCaranguejo(decisao('times'))
  corrida.scores = { a: 3, b: 1, c: 2, d: 2 }; corrida.terminou = true
  assert.equal(corrida.resultado().timeVencedor, null)
})
test('pacote enorme é limitado e alterna a reprodução acumulada', () => {
  const corrida = new CorridaCaranguejo(decisao('duelo'))
  corrida.avancar(3000)
  corrida.toque('a', { e: 999, d: 999 }, corrida.ultimoAgora)
  assert.ok(corrida.scores.a <= CARANGUEJO.LIMITE_PACOTE)
  assert.ok(corrida.contagens.a.e === 999 && corrida.contagens.a.d === 999)
})
test('toques atrasados que chegam juntos esperam a janela em vez de sumir', () => {
  const corrida = new CorridaCaranguejo(decisao('duelo'), { distancia: 999 })
  corrida.avancar(3000)
  corrida.toque('a', { e: 2, d: 2 })
  corrida.toque('a', { e: 4, d: 4 })
  assert.equal(corrida.scores.a, CARANGUEJO.LIMITE_TOQUES)
  corrida.avancar(500); assert.equal(corrida.scores.a, 5)
  corrida.avancar(500); assert.equal(corrida.scores.a, 8)
  // O próximo toque segue alternando a partir do último da fila.
  corrida.toque('a', { e: 5, d: 4 }); assert.equal(corrida.scores.a, 9)
})
test('cinco toques por segundo com atraso variável rendem quase tudo', () => {
  let semente = 7
  const sorte = () => ((semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0) / 0x100000000)
  const corrida = new CorridaCaranguejo(decisao('duelo'), { distancia: 999 })
  corrida.avancar(3000)
  const pacotes = []; let chegada = 0, e = 0, d = 0
  for (let n = 0; n < 48; n++) {
    if (n % 2) d++; else e++
    chegada = Math.max(chegada, n * 210 + sorte() * 300); pacotes.push({ em: chegada, e, d })
  }
  for (let t = 0; t <= 12000; t += 50) {
    while (pacotes.length && pacotes[0].em <= t) corrida.toque('a', pacotes.shift())
    corrida.avancar(50)
  }
  assert.ok(corrida.scores.a >= 47, `só ${corrida.scores.a} de 48`)
})
test('toque durante a contagem não fica guardado para a largada', () => {
  const corrida = new CorridaCaranguejo(decisao('duelo'))
  corrida.toque('a', { e: 2, d: 2 })
  corrida.avancar(3000); corrida.avancar(1000)
  assert.equal(corrida.scores.a, 0)
})
test('fila guardada não anda depois que o bot assume', () => {
  const corrida = new CorridaCaranguejo(decisao('duelo'), { distancia: 999 })
  corrida.avancar(3000)
  corrida.toque('a', { e: 5, d: 5 }); assert.equal(corrida.scores.a, 5)
  corrida.assumirBot('a')
  assert.deepEqual(corrida.pendentes.a, [])
})
