import test from 'node:test'
import assert from 'node:assert/strict'
import { criarPartida, encerrarCorrida, pistaAtual, proximaCorrida, CONFIG_PADRAO } from '../../tela/partida.js'
import { montarPista } from '../pista.js'
import { Corrida } from '../corrida.js'

const eu = [{ id: 'eu', nome: 'Eu', piloto: 'blaze', kart: 'roadster', cor: '#ff3b4e' }]
const forcas = (p) => Object.fromEntries(p.grid.filter((g) => !g.humano).map((g) => [g.nome, g.habilidade]))

test('mesma sessão mantém a força dos bots; outra sessão troca os favoritos', () => {
  const a = forcas(criarPartida(CONFIG_PADRAO, eu, 1, 500)), b = forcas(criarPartida(CONFIG_PADRAO, eu, 2, 500)), c = forcas(criarPartida(CONFIG_PADRAO, eu, 1, 501))
  assert.deepEqual(a, b)
  assert.notDeepEqual(a, c)
  assert.ok(criarPartida(CONFIG_PADRAO, eu, 1, 500).grid.every((g) => g.humano || g.piloto !== 'blaze'))
})

test('num campeonato os favoritos ficam na frente e os fracos atrás', () => {
  let p = criarPartida({ ...CONFIG_PADRAO, dificuldade: 'dificil' }, [], 7, 7)
  const medias = {}
  for (;;) {
    const c = new Corrida({ pista: montarPista(pistaAtual(p)), participantes: p.grid, cc: 100, dificuldade: 'dificil', voltas: 3, semente: p.semente + p.n * 101 })
    for (let i = 0; i < 60 * 400 && c.fase !== 'fim'; i++) { c.passo(); c.lerEventos() }
    p = encerrarCorrida(p, c.ordem.map((k) => k.id))
    if (p.acabou) break
    p = proximaCorrida(p)
  }
  for (const g of p.grid) medias[g.id] = p.tabela[g.id].posicoes.reduce((a, b) => a + b, 0) / p.total
  const porForca = [...p.grid].sort((a, b) => b.habilidade - a.habilidade)
  const media = (l) => l.reduce((a, g) => a + medias[g.id], 0) / l.length
  assert.ok(media(porForca.slice(0, 4)) < 7, `favoritos: ${media(porForca.slice(0, 4))}`)
  assert.ok(media(porForca.slice(-4)) > 17, `fracos: ${media(porForca.slice(-4))}`)
})
