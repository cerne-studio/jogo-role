import test from 'node:test'
import assert from 'node:assert/strict'
import { JOGOS, unidade } from '../textos.js'
import { CENAS } from './PalcoMinigames.js'
import { SORTEAVEIS } from './catalogo.js'
import { provarCenas } from './testes/cenas.js'

test('todo jogo do sorteio tem cena e textos', () => {
  for (const jogo of SORTEAVEIS) { assert.ok(CENAS[jogo], jogo); assert.ok(JOGOS[jogo]?.regra && JOGOS[jogo].dica && JOGOS[jogo].botao, jogo); assert.ok(unidade(jogo, 1) && unidade(jogo, 2)) }
})
provarCenas(SORTEAVEIS.filter((_, i) => i % 4 === 0))
