import test from 'node:test'
import assert from 'node:assert/strict'
import { tabuleiros } from '../dados/tabuleiros.js'
import { NUMEROS } from '../dados/numeros.js'
import { aplicar, novaPartida } from './motor.js'
import { ateTrofeu, rodadasAte, rotas } from './rotas.js'
import { validarTabuleiro } from './tabuleiro.js'

test('os dois mapas são válidos e nenhum id se repete entre eles', () => {
  for (const t of Object.values(tabuleiros)) assert.deepEqual(validarTabuleiro(t), [], t.id)
  const ids = Object.values(tabuleiros).flatMap(t => t.casas.map(c => c.id))
  assert.equal(new Set(ids).size, ids.length)
})
test('toda saída de bifurcação tem nome; o Brasil tem uma escolha de três caminhos', () => {
  for (const t of Object.values(tabuleiros)) for (const c of t.casas) if (c.saidas.length > 1) for (const s of c.saidas) assert.ok(t.rotas[s]?.nome, `${t.id} ${s}`)
  assert.ok(tabuleiros.brasil.casas.some(c => c.saidas.length === 3))
})
test('rodadas esperadas crescem com a distância e batem com a média do dado', () => {
  assert.equal(rodadasAte(0), 0); assert.equal(rodadasAte(1), 1)
  for (let n = 2; n < 60; n++) assert.ok(rodadasAte(n) > rodadasAte(n - 1) - 1e-9)
  assert.ok(Math.abs(rodadasAte(35) - 35 / 3.5) < .6)
})
test('distância mostrada é a do caminho mais curto; em cima do troféu conta a volta', () => {
  const t = tabuleiros.brasil
  assert.equal(ateTrofeu(t, '100', '103').casas, 3)
  assert.ok(ateTrofeu(t, '103', '103').casas > 12)
  const r = rotas(t, '113', '152')
  assert.deepEqual(r.map(x => x.letra), ['A', 'B', 'C'])
  const mar = r.find(x => x.id === '150')
  assert.ok(mar.melhor && mar.passa && mar.falta === 3); assert.equal(mar.casas.at(-1), '155')
  assert.ok(r.every(x => x.melhor === (x === mar)))
  assert.deepEqual(r[0].casas, ['114', '115', '116', '117', '118'])
})
test('formatos: em 7 rodadas aparecem todos, equipes e 1 contra todos; ninguém fica sozinho de novo antes dos outros', () => {
  for (const mesa of [4, 5, 8]) for (let semente = 1; semente <= 25; semente++) {
    let e = novaPartida({ semente, rodadas: 7, tabuleiroId: 'brasil', jogadores: Array.from({ length: mesa }, () => ({})) })
    const vistos = { todos: 0, times: 0, solo: 0 }, sozinhos = []
    while (e.fase !== 'fim') {
      const d = e.decisao
      if (d.tipo === 'minigame' && d.dados.proposito === 'rodada') {
        vistos[d.dados.solo ? 'solo' : d.dados.formato]++
        if (d.dados.solo) { sozinhos.push(d.dados.solo); assert.deepEqual(d.dados.times[0], [d.dados.solo]); assert.equal(d.dados.times[1].length, mesa - 1) }
      }
      const acao = d.tipo !== 'minigame' ? { tipo: 'escolher', jogador: d.jogador, decisaoId: d.id, opcao: d.opcoes[0].id }
        : d.dados.formato === 'times' ? { tipo: 'resultado', decisaoId: d.id, timeVencedor: 0 }
          : { tipo: 'resultado', decisaoId: d.id, posicoes: Object.fromEntries(d.dados.participantes.map((id, i) => [id, i + 1])) }
      const antes = d.dados.solo && e.jogadores[d.dados.solo].moedas
      e = aplicar(e, acao).estado
      if (d.dados.solo) assert.equal(e.jogadores[d.dados.solo].moedas - antes, NUMEROS.premioSolo.sozinho)
    }
    assert.deepEqual(vistos, { todos: 2, times: 3, solo: 2 }); assert.equal(new Set(sozinhos).size, 2)
  }
})
