import assert from 'node:assert/strict'
import test from 'node:test'
import { Anfitriao } from './anfitriao.js'
import { ELENCO } from '../cena/personagens/elenco.js'

const memoria = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v }, removeItem: k => { delete m[k] } } }
const quem = h => Object.fromEntries(Object.entries(h.assentosPublicos()).map(([id, s]) => [id, s.personagem]))

test('personagem: sem repetir, bot cede, dono não perde o seu, e a escolha sobrevive a recarregar a TV', () => {
  const storage = memoria(), h = new Anfitriao({ storage, clock: () => 1000, code: 'ABCD' })
  h.configurar({ vagas: 8 })
  h.aoEntrar('ana', { nome: 'Ana' }); h.aoEntrar('bia', { nome: 'Bia' })
  const daBia = quem(h).j2
  h.aoMensagem('ana', { t: 'personagem', id: 'pipoca' }); assert.equal(quem(h).j1, 'pipoca')
  h.aoMensagem('ana', { t: 'personagem', id: daBia }); assert.equal(quem(h).j1, 'pipoca', 'o da Bia já tem dona')
  const doBot = quem(h).j5
  h.aoMensagem('bia', { t: 'personagem', id: doBot }); assert.equal(quem(h).j2, doBot, 'bot cede o lugar')
  h.aoMensagem('bia', { t: 'personagem', id: 'inexistente' }); assert.equal(quem(h).j2, doBot)
  const todos = Object.values(quem(h)); assert.equal(new Set(todos).size, 8); assert.ok(todos.every(id => ELENCO.some(p => p.id === id)))
  const volta = new Anfitriao({ storage, clock: () => 1000 }); assert.deepEqual(quem(volta), quem(h))
  h.iniciar(); h.aoMensagem('ana', { t: 'personagem', id: 'iara' }); assert.equal(quem(h).j1, 'pipoca', 'durante a partida não troca')
})
