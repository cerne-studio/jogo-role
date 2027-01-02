import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as m from './motor.js'

const semente = (n = 11) => () => (n = (n * 48271) % 2147483647) / 2147483647
const gente = (n) => 'abcdefgh'.slice(0, n).split('').map((id) => ({ id, nome: id.toUpperCase() }))
function mesa(n = 3, cartas = {}) {
  const j = m.novaPartida(gente(n), semente())
  j.vez = 'a'
  for (const [id, [x, y]] of Object.entries(cartas)) j.jogadores.find((p) => p.id === id).cartas = [{ p: x, morta: false }, { p: y, morta: false }]
  return j
}
const moedas = (j, id) => m.pessoa(j, id).moedas
const cartasVivas = (j, id) => m.pessoa(j, id).cartas.filter((c) => !c.morta).length
const todosPassam = (j) => m.esperando(j).reduce((s, id) => m.passar(s, id), j)

test('salário entra direto e passa a vez', () => {
  const j = m.agir(mesa(), 'a', 'salario')
  assert.equal(moedas(j, 'a'), 3)
  assert.equal(j.vez, 'b')
})

test('blefe pego: perde carta e não recebe', () => {
  let j = m.agir(mesa(3, { a: ['ladrao', 'guarda'] }), 'a', 'tesoureiro')
  j = m.duvidar(j, 'b')
  assert.equal(j.fase, 'perder')
  j = m.perder(j, 'a', 0)
  assert.equal(moedas(j, 'a'), 2)
  assert.equal(cartasVivas(j, 'a'), 1)
  assert.equal(j.vez, 'b')
})

test('dúvida errada: quem duvidou perde e a ação vale', () => {
  let j = m.agir(mesa(3, { a: ['tesoureiro', 'guarda'] }), 'a', 'tesoureiro')
  j = m.duvidar(j, 'b')
  assert.equal(j.perder.quem, 'b')
  j = m.perder(j, 'b', 1)
  assert.equal(moedas(j, 'a'), 5)
  assert.equal(cartasVivas(j, 'b'), 1)
})

test('ninguém reage: a ação acontece', () => {
  const j = todosPassam(m.agir(mesa(), 'a', 'ladrao', 'b'))
  assert.equal(moedas(j, 'a'), 4)
  assert.equal(moedas(j, 'b'), 0)
})

test('só o alvo barra o matador, e as moedas ficam gastas', () => {
  const j = mesa()
  m.pessoa(j, 'a').moedas = 3
  let s = m.agir(j, 'a', 'matador', 'b')
  assert.deepEqual(m.podeBloquear(s, 'c'), [])
  s = todosPassam(m.bloquear(s, 'b', 'guarda'))
  assert.equal(moedas(s, 'a'), 0)
  assert.equal(cartasVivas(s, 'b'), 2)
  assert.equal(s.vez, 'b')
})

test('bloqueio mentiroso desmascarado: a ação vale', () => {
  const j = mesa(3, { a: ['matador', 'guarda'], b: ['ladrao', 'tesoureiro'] })
  m.pessoa(j, 'a').moedas = 3
  let s = m.bloquear(m.agir(j, 'a', 'matador', 'b'), 'b', 'guarda')
  s = m.duvidar(s, 'a')
  s = m.perder(s, 'b', 0)
  // a segunda carta vai pelo matador: b sai
  assert.equal(cartasVivas(s, 'b'), 0)
  assert.equal(s.vez, 'c')
})

test('matador desmascarado recebe as moedas de volta', () => {
  const j = mesa(3, { a: ['ladrao', 'guarda'] })
  m.pessoa(j, 'a').moedas = 3
  const s = m.duvidar(m.agir(j, 'a', 'matador', 'b'), 'c')
  assert.equal(moedas(s, 'a'), 3)
})

test('com 10 moedas só vale dar o golpe', () => {
  const j = mesa()
  m.pessoa(j, 'a').moedas = 10
  assert.equal(m.agir(j, 'a', 'salario'), j)
  const s = m.agir(j, 'a', 'golpe', 'b')
  assert.equal(s.perder.quem, 'b')
})

test('informante troca mantendo o número de cartas e o baralho', () => {
  const j = mesa(3, { a: ['informante', 'guarda'] })
  const total = j.baralho.length
  let s = todosPassam(m.agir(j, 'a', 'informante'))
  assert.equal(s.troca.opcoes.length, 4)
  s = m.trocar(s, 'a', [2, 3])
  assert.equal(s.baralho.length, total)
  assert.equal(cartasVivas(s, 'a'), 2)
})

test('partidas ao acaso sempre terminam com um vencedor', () => {
  for (let k = 1; k <= 200; k++) {
    const sorte = semente(k * 97 + 5)
    const um = (l) => l[Math.floor(sorte() * l.length)]
    let j = m.novaPartida(gente(3 + (k % 6)), sorte)
    for (let passo = 0; passo < 2000 && j.fase !== 'fim'; passo++) {
      if (j.fase === 'acao') {
        const alvo = um(m.vivos(j).filter((x) => x.id !== j.vez)).id
        const s = m.agir(j, j.vez, um(Object.keys(m.ACOES)), alvo)
        j = s === j ? m.agir(j, j.vez, moedas(j, j.vez) >= 10 ? 'golpe' : 'salario', alvo) : s
      } else if (j.fase === 'perder') j = m.perder(j, j.perder.quem, m.pessoa(j, j.perder.quem).cartas.findIndex((c) => !c.morta))
      else if (j.fase === 'troca') j = m.trocar(j, j.troca.quem, j.troca.opcoes.map((_, i) => i).slice(0, j.troca.ficam))
      else {
        const id = um(m.esperando(j))
        const r = sorte()
        if (r < 0.2 && m.podeDuvidar(j, id)) j = m.duvidar(j, id)
        else if (r < 0.4 && m.podeBloquear(j, id).length) j = m.bloquear(j, id, um(m.podeBloquear(j, id)))
        else j = m.passar(j, id)
      }
    }
    assert.equal(j.fase, 'fim', `partida ${k} travou em ${j.fase}`)
    assert.equal(j.baralho.length + j.jogadores.length * 2, j.jogadores.length > 6 ? 20 : 15)
  }
})

test('a sala não vaza cartas dos outros e bots jogam até o fim', async () => {
  const { Mesa } = await import('./anfitriao.js')
  let agora = 0
  const sala = new Mesa({ codigo: 'ABCD', transport: { enviar() {} }, sorte: semente(), clock: () => agora })
  sala.aoEntrar('eu', { nome: 'Eu' })
  for (let i = 0; i < 4; i++) sala.adicionarBot()
  assert.ok(sala.comecar())
  const visto = sala.mensagemPara('eu')
  assert.ok(visto.jogo.jogadores.every((p) => p.cartas.every((c) => c.p === null)))
  assert.equal(visto.voce.cartas.length, 2)
  for (let i = 0; i < 3000 && sala.jogo.fase !== 'fim'; i++) {
    agora += 30000
    const j = sala.jogo
    if (j.fase === 'acao' && j.vez === 'eu') sala.aoMensagem('eu', { t: 'agir', tipo: m.pessoa(j, 'eu').moedas >= 7 ? 'golpe' : 'salario', alvo: m.vivos(j).find((x) => x.id !== 'eu').id })
    else if (j.fase === 'perder' && j.perder.quem === 'eu') sala.aoMensagem('eu', { t: 'perder', i: m.pessoa(j, 'eu').cartas.findIndex((c) => !c.morta) })
    else sala.tique()
  }
  assert.equal(sala.jogo.fase, 'fim')
})
