import { test } from 'node:test'
import assert from 'node:assert/strict'
import { abrir, darDica, faltam, novaPartida, outro, parar, problemaDaDica } from './motor.js'
import { PALAVRAS } from './palavras.js'

const semente = (n = 7) => () => (n = (n * 48271) % 2147483647) / 2147483647
const idx = (j, cor) => j.chave.findIndex((c, i) => c === cor && !j.abertas[i])

test('a lista não repete palavra', () => assert.equal(new Set(PALAVRAS).size, PALAVRAS.length))

test('a mesa tem 9, 8, 7 e 1', () => {
  const j = novaPartida(semente())
  assert.equal(j.palavras.length, 25)
  assert.deepEqual([faltam(j, j.vez), faltam(j, outro(j.vez)), faltam(j, 'neutro'), faltam(j, 'sabotador')], [9, 8, 7, 1])
})

test('dica com palavra da mesa ou com duas palavras não vale', () => {
  const j = novaPartida(semente())
  assert.ok(problemaDaDica(j, j.palavras[0]))
  assert.ok(problemaDaDica(j, 'duas palavras'))
  assert.equal(darDica(j, j.palavras[3], 2), j)
})

test('acertos seguem até o número + 1 e depois passam a vez', () => {
  let j = darDica(novaPartida(semente()), 'Xyzw', 1)
  const time = j.vez
  j = abrir(j, idx(j, time))
  assert.equal(j.vez, time)
  j = abrir(j, idx(j, time))
  assert.equal(j.vez, outro(time))
  assert.equal(j.fase, 'dica')
})

test('errar passa a vez e o sabotador dá a vitória ao outro', () => {
  const base = darDica(novaPartida(semente()), 'Xyzw', 2)
  assert.equal(abrir(base, idx(base, 'neutro')).vez, outro(base.vez))
  const fim = abrir(base, idx(base, 'sabotador'))
  assert.equal(fim.vencedor, outro(base.vez))
  assert.equal(abrir(fim, 0), fim)
})

test('não dá pra parar sem ter palpitado', () => {
  const j = darDica(novaPartida(semente()), 'Xyzw', 2)
  assert.equal(parar(j), j)
})

test('abrir todos os agentes do time vence', () => {
  let j = novaPartida(semente())
  const time = j.vez
  j = darDica(j, 'Xyzw', 9)
  for (let k = 0; k < 9; k++) j = abrir(j, idx(j, time))
  assert.equal(j.vencedor, time)
})

test('a sala só mostra a chave ao chefe e só o time da vez joga', async () => {
  const { Mesa } = await import('./anfitriao.js')
  const m = new Mesa({ codigo: 'ABCD', transport: { enviar() {} }, sorte: semente() })
  for (const id of ['a', 'b', 'c', 'd']) m.aoEntrar(id, { nome: id })
  assert.ok(m.comecar())
  const chefes = m.pessoas.filter((p) => p.chefe)
  const campo = m.pessoas.filter((p) => !p.chefe)
  assert.equal(m.mensagemPara(campo[0].id).voce.chave, null)
  assert.equal(m.mensagemPara(chefes[0].id).voce.chave.length, 25)
  assert.ok(m.mensagemPara(campo[0].id).jogo.chave.every((c) => c === null))
  const doOutro = chefes.find((p) => p.time !== m.jogo.vez)
  m.aoMensagem(doOutro.id, { t: 'dica', palavra: 'Xyzw', numero: 1, turno: 1 })
  assert.equal(m.jogo.fase, 'dica')
  m.aoMensagem(chefes.find((p) => p.time === m.jogo.vez).id, { t: 'dica', palavra: 'Xyzw', numero: 1, turno: 1 })
  assert.equal(m.jogo.fase, 'palpite')
})
