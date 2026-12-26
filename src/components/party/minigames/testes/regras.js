import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTAGEM_MS } from '../base.js'
import { criarMinigame, JOGOS } from '../catalogo.js'
import { pedir } from './mesa.js'

const rodar = (p, jogadores, dt = 33, ms = 60000) => { for (let t = 0; t < ms && !p.terminou; t += dt) p.avancar(dt, jogadores); return p }
const foto = p => JSON.stringify([p.tempo, p.scores, p.bonecos])
const valida = (d, r) => {
  assert.equal(r.decisaoId, d.id)
  if (d.dados.formato === 'times') return assert.ok([0, 1, null].includes(r.timeVencedor))
  const ids = d.dados.participantes, p = r.posicoes
  assert.deepEqual(Object.keys(p).sort(), [...ids].sort())
  for (const id of ids) assert.equal(p[id], 1 + ids.filter(o => p[o] < p[id]).length)
}

const controles = (ids, controle) => Object.fromEntries(ids.map(id => [id, { controle }]))

export const provarRegras = jogos => { for (const jogo of jogos) {
  const { tipos, ate = 8 } = JOGOS[jogo], tipoBase = tipos[0], dBase = () => pedir(tipoBase, 4), idsBase = dBase().dados.participantes
  const botsBase = controles(idsBase, 'bot'), humanosBase = controles(idsBase, 'humano')

  test(`${jogo}: com bots termina no tempo e dá resultado válido em todo formato e tamanho de mesa`, () => {
    for (const tipo of tipos) for (const n of tipo === 'duelo' ? [2] : [4, 5, 8].filter(n => n <= ate)) {
      const duracoes = [], vitorias = {}, voltas = n === 4 || tipo === 'duelo' ? 24 : 8
      let empates = 0
      for (let i = 0; i < voltas; i++) {
        const d = pedir(tipo, n), ids = d.dados.participantes, p = rodar(criarMinigame(jogo, d, { chave: `s${i}` }), controles(ids, 'bot'))
        assert.ok(p.terminou, 'terminou'); assert.equal(p.resultado({ id: 'outra' }), null)
        const r = p.resultado(d); valida(d, r)
        for (const id of ids) { const b = p.bonecos[id]; assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && Number.isFinite(b.y), `${jogo} ${id}`); assert.ok(Number.isFinite(p.placar(id))) }
        duracoes.push(p.jogado / 1000)
        const quem = r.posicoes ? ids.filter(id => r.posicoes[id] === 1) : [r.timeVencedor]
        if (quem.length > 1 || quem[0] === null) empates++; else vitorias[quem[0]] = (vitorias[quem[0]] || 0) + 1
      }
      const media = duracoes.reduce((a, b) => a + b) / duracoes.length, maior = Math.max(...Object.values(vitorias))
      assert.ok(media > 14 && Math.max(...duracoes) < 48, `${tipo} ${n}: duração média ${media}`)
      if (voltas < 24) continue
      assert.ok(empates <= 12, `${tipo}: empates ${empates}`)
      assert.ok(Object.keys(vitorias).length > 1 && maior <= (tipo === 'todos' ? 16 : 22), `${tipo}: ${JSON.stringify(vitorias)}`)
    }
  })

  test(`${jogo}: o tamanho do passo da TV não muda a partida`, () => {
    const a = criarMinigame(jogo, dBase(), { chave: 'x' }), b = criarMinigame(jogo, dBase(), { chave: 'x' }), c = criarMinigame(jogo, dBase(), { chave: 'y' })
    for (let t = 0; t < 15000; t += 300) {
      a.toque('j1', { dir: 1 + (t / 300) % 8, b: t / 300, s: 1 + t / 300 }); b.toque('j1', { dir: 1 + (t / 300) % 8, b: t / 300, s: 1 + t / 300 })
      const sala = { ...botsBase, j1: { controle: 'humano' } }
      for (let i = 0; i < 10; i++) a.avancar(30, sala)
      b.avancar(250, sala); b.avancar(50, sala); c.avancar(300, sala)
    }
    assert.equal(foto(a), foto(b)); assert.notEqual(foto(a), foto(c))
  })

  test(`${jogo}: entrada velha, repetida ou torta é ignorada e o silêncio para o personagem`, () => {
    const p = criarMinigame(jogo, dBase())
    p.toque('j1', { dir: 3, b: 4, s: 5 })
    p.avancar(CONTAGEM_MS, humanosBase)
    assert.equal(p.apertou('j1'), false, 'aperto na contagem não vale')
    p.toque('j1', { dir: 7, b: 9, s: 4 })
    for (const ruim of [null, 'x', {}, { dir: 9, b: 1, s: 9 }, { dir: 1.5, b: 1, s: 9 }, { dir: 1, b: -1, s: 9 }, { dir: 1, b: 1, s: Infinity }]) assert.equal(p.toque('j1', ruim), false)
    assert.equal(p.toque('zz', { dir: 1, b: 1, s: 1 }), false)
    assert.equal(p.entradas.j1.dir, 3)
    p.toque('j1', { dir: 3, b: 5, s: 6 }); assert.equal(p.apertou('j1'), true)
    p.toque('j1', { dir: 3, b: 5, s: 6 }); assert.equal(p.entradas.j1.botoes, 5)
    p.avancar(1600, humanosBase); assert.equal(p.entradas.j1.dir, 0)
    p.zerarContagens('j1')
    assert.equal(p.toque('j1', { dir: 1, b: 1, s: 1 }), true, 'celular recarregado recomeça a contagem')
  })

  if (tipoBase === 'todos') test(`${jogo}: humano parado não vence bots`, () => {
    let ganhou = 0
    for (let i = 0; i < 12; i++) { const d = dBase(), p = rodar(criarMinigame(jogo, d, { chave: `p${i}` }), { ...botsBase, j1: { controle: 'humano' } }); if (p.resultado(d).posicoes.j1 === 1) ganhou++ }
    assert.ok(ganhou <= 1, `parado venceu ${ganhou}`)
  })
} }
