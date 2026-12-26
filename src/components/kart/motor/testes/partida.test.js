import test from 'node:test'
import assert from 'node:assert/strict'
import { CORES_JOGADOR } from '../../dados/garagem.js'
import { criarPartida } from '../../tela/partida.js'

test('o grid de 12 preserva oito cores humanas e não repete cor nos bots', () => {
  const jogadores = CORES_JOGADOR.map((cor, i) => ({ id: `h${i}`, nome: `H${i}`, piloto: `p${i}`, kart: 'roadster', cor }))
  const partida = criarPartida({ modo: 'corrida', pista: 'costa', grid: 12, voltas: 3, cc: 100, dificuldade: 'medio', itens: true }, jogadores, 4, 9)
  assert.equal(partida.grid.length, 12)
  assert.deepEqual(partida.grid.filter((k) => k.humano).map((k) => k.cor).sort(), [...CORES_JOGADOR].sort())
  assert.ok(partida.grid.filter((k) => !k.humano).every((k) => !CORES_JOGADOR.includes(k.cor)))
})
