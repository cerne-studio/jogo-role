import test from 'node:test'
import assert from 'node:assert/strict'
import { Anfitriao } from './anfitriao.js'
import { CONTAGEM_MS } from '../minigames/base.js'
import { SORTEAVEIS } from '../minigames/catalogo.js'
import { Celular } from './celular.js'

class Storage { constructor() { this.d = new Map() } getItem(k) { return this.d.get(k) || null } setItem(k, v) { this.d.set(k, v) } removeItem(k) { this.d.delete(k) } }

test('sessão de minigame entrega fase, aceita toque acumulado e só resulta uma vez', () => {
  let agora = 0; const storage = new Storage()
  const h = new Anfitriao({ code: 'TEST', storage, clock: () => agora, randomness: () => .5, ritmo: true, minigame: 'caranguejo' })
  h.aoEntrar('a', { nome: 'Ana', sessao: 'n' }); h.iniciar(); h.tique(agora)
  assert.equal(h.corrida?.fase, 'contagem')
  const pacote = h.pacote('a'); assert.deepEqual(Object.keys(pacote.minigame).sort(), ['fase', 'id', 'jogo', 'nonce', 'participo', 'time'])
  for (let n = 0; n < 12; n++) h.avancarMinigame(250)
  h.aoMensagem('a', { t: 'toque', partida: 1, decisaoId: h.corrida.id, sessao: 'n', e: 1, d: 0 });
  assert.equal(h.corrida.scores.j1, 1)
  for (let n = 0; n < 100; n++) h.avancarMinigame(250)
  assert.notEqual(h.estado.decisao?.id, pacote.minigame.id)
  const depois = h.estado.decisao?.id; h.avancarMinigame(250); assert.equal(h.estado.decisao?.id, depois)
})

test('payload oi do RedeControle conserva sessão e recarga zera contagens da corrida', () => {
  let agora = 0
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => agora, ritmo: true, minigame: 'caranguejo' })
  // Esta é a forma efetivamente emitida por RedeControle ao assinar o canal.
  h.aoEntrar('a', { de: 'a', t: 'oi', nome: 'Ana', sessao: 'primeira' }); h.iniciar()
  for (let n = 0; n < 12; n++) h.avancarMinigame(250)
  h.aoMensagem('a', { t: 'toque', partida: 1, decisaoId: h.corrida.id, sessao: 'primeira', e: 1, d: 0 })
  assert.equal(h.corrida.scores.j1, 1)
  h.aoEntrar('a', { de: 'a', t: 'oi', nome: 'Ana' })
  assert.equal(h.seats.j1.sessao, 'primeira')
  h.aoEntrar('a', { de: 'a', t: 'oi', nome: 'Ana', sessao: 'nova' })
  assert.deepEqual(h.corrida.contagens.j1, { e: 0, d: 0 })
  h.aoMensagem('a', { t: 'toque', partida: 1, decisaoId: h.corrida.id, sessao: 'nova', e: 1, d: 0 })
  assert.equal(h.corrida.scores.j1, 2)
})

test('nonce novo reinicia contadores do celular e contagem não aceita toque', () => {
  const enviados = []; const c = new Celular({ id: 'a', transport: { enviar: m => enviados.push(m) } })
  c.receber({ t: 'estado', rev: 1, partida: 1, pausada: false, minigame: { id: 'd1', nonce: 'velho', fase: 'correndo', participo: true } })
  c.toque('e'); assert.equal(c.toques.e, 1)
  c.receber({ t: 'estado', rev: 2, partida: 1, pausada: false, minigame: { id: 'd1', nonce: 'novo', fase: 'contagem', participo: true } })
  assert.deepEqual(c.toques, { e: 0, d: 0 }); assert.equal(c.toque('d'), false)
})
test('celular manda toques acumulados com nonce e no máximo cinco por segundo', () => {
  let agora = 0; const enviados = []; const c = new Celular({ id: 'a', clock: () => agora, transport: { enviar: m => enviados.push(m) } })
  c.receber({ t: 'estado', rev: 1, partida: 2, pausada: false, minigame: { id: 'd1', fase: 'correndo', participo: true, time: null } })
  for (let n = 0; n < 8; n++) c.toque(n % 2 ? 'e' : 'd')
  const toques = enviados.filter(m => m.t === 'toque')
  assert.equal(toques.length, 5); assert.ok(toques.every(m => m.sessao === c.sessao))
})

test('nova partida descarta apresentação e corrida; toque antigo é rejeitado', () => {
  let agora = 0
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => agora, randomness: () => .5, ritmo: true, minigame: 'caranguejo' })
  h.aoEntrar('a', { nome: 'Ana', sessao: 'n' }); h.iniciar(); h.tique(agora)
  const antiga = h.corrida
  h.apresentacao = [{ tipo: 'dado', fim: 100 }]; h.ocupadoAte = 100; h.exibicao = { estado: h.estado }
  h.novoJogo()
  assert.equal(h.corrida, null); assert.deepEqual(h.apresentacao, []); assert.equal(h.ocupadoAte, 0)
  h.aoMensagem('a', { t: 'toque', partida: 1, decisaoId: antiga.id, sessao: 'n', e: 9, d: 9 })
  assert.deepEqual(antiga.scores, Object.fromEntries(antiga.participantes.map(id => [id, 0])))
  h.iniciar(); h.tique(agora)
  assert.notEqual(h.corrida.bot.j1.sorte(), antiga.bot.j1.sorte())
})

function corridaNoCelular() {
  const s = { agora: 0, enviados: [] }
  s.c = new Celular({ id: 'a', clock: () => s.agora, transport: { enviar: m => s.enviados.push(m) } })
  s.estado = { t: 'estado', rev: 1, partida: 2, pausada: false, minigame: { id: 'd1', nonce: 'n1', fase: 'correndo', participo: true, time: null } }
  s.c.receber(s.estado)
  s.toques = () => s.enviados.filter(m => m.t === 'toque')
  return s
}
// Passos que a TV contaria: só mudanças de lado entre contagens seguidas.
function passos(cada) {
  const s = corridaNoCelular()
  for (let n = 0; n * cada < 10000; n++) { s.agora = n * cada; s.c.toque(n % 2 ? 'd' : 'e') }
  let antes = { e: 0, d: 0 }, lado = null, total = 0
  for (const m of s.toques()) {
    const novo = m.e > antes.e ? 'e' : m.d > antes.d ? 'd' : lado
    if (novo !== lado) total++
    lado = novo; antes = m
  }
  return total
}
test('tocar mais rápido que o limite não rende menos', () => {
  assert.ok(passos(210) >= 47)
  for (const cada of [180, 150, 120, 90]) assert.ok(passos(cada) >= passos(210) - 4, `${cada} ms: ${passos(cada)}`)
})
test('celular reenvia a última contagem no tique, sem gastar o limite', () => {
  const s = corridaNoCelular()
  s.agora = 500; s.c.tique(); assert.equal(s.toques().length, 0)
  s.c.toque('e'); s.agora = 1000; s.c.tique()
  const [a, b] = s.toques(); assert.deepEqual(b, a); assert.equal(b.nonce, 'n1')
  s.c.receber({ ...s.estado, rev: 2, pausada: true }); s.agora = 1500; s.c.tique()
  assert.equal(s.toques().length, 2)
})
test('contagem de corrida anterior à recarga da TV é ignorada', () => {
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => 0, ritmo: true, minigame: 'caranguejo' })
  h.aoEntrar('a', { nome: 'Ana', sessao: 'n' }); h.iniciar()
  for (let n = 0; n < 12; n++) h.avancarMinigame(250)
  const m = { t: 'toque', partida: 1, decisaoId: h.corrida.id, sessao: 'n' }
  h.aoMensagem('a', { ...m, nonce: 'corrida-antiga', e: 6, d: 6 })
  assert.equal(h.corrida.scores.j1, 0)
  h.aoMensagem('a', { ...m, nonce: h.corrida.nonce, e: 1, d: 0 })
  assert.equal(h.corrida.scores.j1, 1)
})
test('ação aceita é transmitida logo que a apresentação começa', () => {
  let agora = 0; const enviados = []
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => agora, randomness: () => .5, ritmo: true, minigame: 'caranguejo', transport: { enviar: (id, m) => enviados.push(m) } })
  h.aoEntrar('a', { nome: 'Ana', sessao: 'n' }); h.iniciar()
  for (let n = 0; n < 5000 && h.estado.decisao?.jogador !== 'j1'; n++) { agora += 250; h.tique(agora); h.avancarMinigame(250) }
  while (h.ocupado()) { agora += 250; h.tique(agora) }
  const d = h.estado.decisao; assert.equal(d.jogador, 'j1')
  enviados.length = 0
  const opcao = d.opcoes?.[0]?.id ?? d.opcoes?.[0]
  h.aoMensagem('a', { t: 'intencao', partida: 1, decisaoId: d.id, opcao })
  assert.ok(h.ocupado(), 'a escolha deve abrir a apresentação')
  assert.equal(enviados.at(-1)?.t, 'estado'); assert.equal(enviados.at(-1).decisao, null)
})

function mesa(jogo) {
  const s = { agora: 0, enviados: [], perder: false }
  s.h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => s.agora, randomness: () => .5, ritmo: true, minigame: jogo, transport: { enviar: (id, m) => s.c.receber(JSON.parse(JSON.stringify(m))) } })
  s.c = new Celular({ id: 'a', clock: () => s.agora, transport: { enviar: m => { s.enviados.push(m); if (!s.perder) s.h.aoMensagem('a', JSON.parse(JSON.stringify(m))) } } })
  s.c.entrar('TEST', 'Ana'); s.h.iniciar()
  s.passar = ms => { for (const fim = s.agora + ms; s.agora < fim;) { s.agora += 50; s.c.escoarComando(); if (s.agora % 500 === 0) { s.c.tique(); s.h.tique(s.agora) } s.h.avancarMinigame(50) } }
  s.passar(50)
  return s
}
const comandos = s => s.enviados.filter(m => m.t === 'toque')

for (const jogo of ['ressaca', 'coco', 'paredao', 'tinta', 'mangas', 'trapiche']) test(`${jogo}: do celular ao prêmio, com a TV decidindo`, () => {
  const s = mesa(jogo), id = s.h.corrida.id
  assert.equal(s.c.estado.minigame.jogo, jogo)
  s.passar(CONTAGEM_MS + 100)
  const x = s.h.corrida.bonecos.j1.x
  s.c.comandar(3); s.passar(400)
  assert.ok(s.h.corrida.bonecos.j1.x > x)
  for (let n = 0; n < 1400 && s.h.estado.decisao?.id === id; n++) { s.c.comandar(1 + n % 8, n % 9 === 0); s.passar(50) }
  assert.notEqual(s.h.estado.decisao?.id, id); assert.equal(s.h.corrida, null)
})

test('comando: no máximo dez por segundo, a última direção sempre chega e a perda se corrige sozinha', () => {
  const s = mesa('coco'); s.passar(CONTAGEM_MS + 100); s.enviados.length = 0
  for (let n = 0; n < 100; n++) { s.agora += 10; s.c.comandar(1 + n % 8, n % 10 === 0) }
  assert.ok(comandos(s).length <= 10, `${comandos(s).length} mensagens`)
  s.c.comandar(5); s.passar(150)
  assert.equal(s.h.corrida.entradas.j1.dir, 5); assert.equal(s.h.corrida.entradas.j1.botoes, 10)
  s.passar(200); s.perder = true; s.c.comandar(0); s.passar(100); assert.equal(s.h.corrida.entradas.j1.dir, 5)
  s.perder = false; s.passar(550); assert.equal(s.h.corrida.entradas.j1.dir, 0)
  s.passar(2000); s.enviados.length = 0; s.passar(3000); assert.equal(comandos(s).length, 0, 'controle solto não fala')
})

test('comando de sessão ou partida errada não mexe no boneco', () => {
  const s = mesa('ressaca'); s.passar(CONTAGEM_MS + 100)
  const m = { t: 'toque', partida: 1, decisaoId: s.h.corrida.id, nonce: s.h.corrida.nonce, sessao: s.c.sessao, dir: 3, b: 0, s: 1 }
  for (const erro of [{ sessao: 'x' }, { nonce: 'x' }, { partida: 9 }, { decisaoId: 'd0' }]) s.h.aoMensagem('a', { ...m, ...erro })
  assert.equal(s.h.corrida.entradas.j1.dir, 0)
  s.h.aoMensagem('a', m); assert.equal(s.h.corrida.entradas.j1.dir, 3)
})

test('sorteio da sala não usa o caranguejo', () => {
  assert.ok(SORTEAVEIS.includes(mesa(true).h.corrida.jogo))
})
