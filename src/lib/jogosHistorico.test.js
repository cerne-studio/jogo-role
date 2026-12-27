import test from 'node:test'
import assert from 'node:assert/strict'
import { agregarPorJogo, lerTudo, nomeDoJogo } from './jogosHistorico.js'

test('agrega histórico vazio sem NaN', () => {
  assert.deepEqual(agregarPorJogo([]), {
    partidas: 0, vitorias: 0, derrotas: 0, taxa: 0, jogos: [], maisJogado: null, maisGanho: null, maisPerdido: null,
  })
})

test('conta sem vencedor apenas como partida e reconhece id desconhecido', () => {
  const resumo = agregarPorJogo([{ jogo: 'novo', resultado: 'sem_vencedor' }])
  assert.equal(nomeDoJogo('novo'), 'Outro jogo')
  assert.equal(nomeDoJogo(), 'Outro jogo')
  assert.deepEqual(resumo.jogos[0], { jogo: 'novo', partidas: 1, vitorias: 0, derrotas: 0, semVencedor: 1, taxaVitoria: 0, taxaDerrota: 0 })
  assert.equal(resumo.maisJogado.jogo, 'novo')
  assert.equal(resumo.maisGanho, null)
  assert.equal(resumo.maisPerdido, null)
})

test('só derrotas não cria mais ganho', () => {
  const resumo = agregarPorJogo([{ jogo: 'tabu', resultado: 'derrota' }, { jogo: 'tabu', resultado: 'derrota' }])
  assert.equal(resumo.taxa, 0)
  assert.equal(resumo.maisGanho, null)
  assert.equal(resumo.maisPerdido.jogo, 'tabu')
})

test('desempata por quantidade e id independentemente da ordem de entrada', () => {
  const resumo = agregarPorJogo([
    { jogo: 'zeta', resultado: 'derrota' }, { jogo: 'alfa', resultado: 'derrota' },
    { jogo: 'zeta', resultado: 'vitoria' }, { jogo: 'alfa', resultado: 'vitoria' },
  ])
  assert.deepEqual(resumo.jogos.map((jogo) => jogo.jogo), ['alfa', 'zeta'])
  assert.equal(resumo.maisJogado.jogo, 'alfa')
  assert.equal(resumo.maisGanho.jogo, 'alfa')
  assert.equal(resumo.maisPerdido.jogo, 'alfa')
})

test('mais jogado desempata partidas por vitórias e depois por id', () => {
  const resumo = agregarPorJogo([
    { jogo: 'zeta', resultado: 'derrota' }, { jogo: 'zeta', resultado: 'derrota' },
    { jogo: 'alfa', resultado: 'vitoria' }, { jogo: 'alfa', resultado: 'derrota' },
  ])
  assert.deepEqual(resumo.jogos.map((jogo) => jogo.jogo), ['alfa', 'zeta'])
  assert.equal(resumo.maisJogado.jogo, 'alfa')
})

test('lerTudo exige a contagem exata', async () => {
  await assert.rejects(lerTudo(async () => ({ linhas: [], total: null })), /Contagem exata/)
})

test('lerTudo para em 1000 linhas exatas', async () => {
  const chamadas = []
  const linhas = await lerTudo(async (de, ate) => {
    chamadas.push([de, ate])
    return { linhas: Array.from({ length: 1000 }, (_, i) => i), total: 1000 }
  })
  assert.equal(linhas.length, 1000)
  assert.deepEqual(chamadas, [[0, 999]])
})

test('lerTudo busca mais de 1000 e avança pelo que recebeu', async () => {
  const chamadas = []
  const linhas = await lerTudo(async (de, ate) => {
    chamadas.push([de, ate])
    const quantidade = de === 0 ? 500 : 501
    return { linhas: Array.from({ length: quantidade }, (_, i) => de + i), total: 1001 }
  })
  assert.equal(linhas.length, 1001)
  assert.deepEqual(chamadas, [[0, 999], [500, 1499]])
})

test('lerTudo não devolve resultado parcial quando a segunda página falha', async () => {
  await assert.rejects(
    lerTudo(async (de) => {
      if (de === 0) return { linhas: Array.from({ length: 1000 }), total: 1001 }
      throw new Error('falhou')
    }),
    /falhou/,
  )
})
