import test from 'node:test'
import assert from 'node:assert/strict'
import { Anfitriao } from './anfitriao.js'
import { Celular } from './celular.js'
import { RedeFalsa } from './redeFalsa.js'

class Storage { constructor() { this.d = new Map() } getItem(k) { return this.d.get(k) || null } setItem(k, v) { this.d.set(k, v) } removeItem(k) { this.d.delete(k) } }
function criar() {
  let agora = 0; const enviados = []
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => agora, randomness: () => .5, transport: { enviar: (id, m) => enviados.push({ id, m }) } })
  return { h, enviados, agora: n => { agora = n } }
}
const entrar = (h, id, nome = id) => h.aoEntrar(id, { nome })

test('queda vira bot e o mesmo assento volta durante a partida', () => {
  const { h, agora } = criar(); entrar(h, 'a'); entrar(h, 'b')
  const assento = h.assentoDo('a'); h.aoSumir('a', true); agora(1000); h.tique(1000); agora(3500); h.tique(3500); agora(6000); h.tique(6000); agora(8001); h.tique(8001)
  assert.equal(h.estado.jogadores[assento].controle, 'bot')
  h.aoMensagem('a', { t: 'intencao' })
  assert.equal(h.estado.jogadores[assento].controle, 'humano')
})
test('retorno na graça não entrega a vez ao bot', () => {
  const { h, agora } = criar(); entrar(h, 'a'); entrar(h, 'b'); const assento = h.assentoDo('a')
  h.aoSumir('a', true); agora(1000); h.tique(1000); agora(4000); h.aoSumir('a', false); agora(5000); h.tique(5000)
  assert.equal(h.estado.jogadores[assento].controle, 'humano')
})
test('restauração JSON conserva exatamente o motor em cada decisão', () => {
  const storage = new Storage(); let agora = 0
  const op = { code: 'TEST', storage, clock: () => agora, randomness: () => .5, transport: { enviar() {} } }
  let h = new Anfitriao(op); entrar(h, 'a'); h.iniciar(); h.continuarComBots()
  for (let n = 0; n < 12; n++) { agora += 1300; h.tique(agora); const antes = JSON.stringify(h.estado); h = new Anfitriao(op); assert.equal(JSON.stringify(h.estado), antes); h.continuarComBots() }
})
test('mensagens inválidas, antigas e forjadas não mudam o jogo; quinto é recusado', () => {
  const { h, enviados } = criar(); for (const id of ['a', 'b', 'c', 'd']) entrar(h, id)
  const antes = JSON.stringify(h.estado); h.aoMensagem('a', { t: 'resultado', partida: h.partida, decisaoId: 'd1' }); h.aoMensagem('a', { t: 'intencao', partida: 99, decisaoId: 'd1', opcao: 'x' }); h.aoMensagem('a', { t: 'controle', jogador: 'j1' })
  assert.equal(JSON.stringify(h.estado), antes); assert.equal(entrar(h, 'e'), false); assert.equal(enviados.at(-1).m.t, 'recusado')
})
test('pacotes públicos não expõem ids de telefones nem RNG', () => {
  const { h } = criar(); entrar(h, 'telefone-secreto', 'Ana'); const pacote = h.pacote('telefone-secreto'); const texto = JSON.stringify(pacote)
  assert.equal(texto.includes('telefone-secreto'), false); assert.equal(texto.includes('semente'), false); assert.equal(texto.includes('rng'), false)
})
test('celular sobre RedeFalsa troca de sala sem rev velha e limpa erro ao receber estado', () => {
  const storage = new Storage(), enviados = []; const c = new Celular({ storage, id: 'aba', transport: { enviar: m => enviados.push(m) } })
  c.entrar('AAAA', 'Ana'); c.receber({ t: 'estado', rev: 9, partida: 1, decisao: null }); c.receber({ t: 'recusado', motivo: 'não' })
  c.entrar('BBBB', 'Ana'); assert.equal(c.rev, -1); assert.equal(c.estado, null)
  c.receber({ t: 'estado', rev: 0, partida: 1, decisao: null }); assert.equal(c.erro, null); assert.equal(enviados.filter(m => m.t === 'oi').length, 2)
})
test('continuar com bots persiste, retorno humano retoma e partida nova usa bot para ausente', () => {
  const { h, agora } = criar(); entrar(h, 'a'); h.iniciar(); h.aoSumir('a', true); agora(1000); h.tique(1000); agora(3500); h.tique(3500); agora(6000); h.tique(6000); agora(8001); h.tique(8001)
  h.continuarComBots(); agora(9000); h.tique(9000); assert.equal(h.pausada, false)
  h.aoMensagem('a', { t: 'intencao' }); assert.equal(h.pausada, false); h.novoJogo(); h.iniciar(); assert.equal(h.estado.jogadores[h.assentoDo('a')].controle, 'humano')
  h.aoSumir('a', true); h.novoJogo(); h.iniciar(); assert.equal(h.estado.jogadores[h.assentoDo('a')].controle, 'bot')
})
test('rede falsa entrega reentrada e não vaza identidade no estado', () => {
  let agora = 0; const storage = new Storage(), rede = new RedeFalsa({ clock: () => agora })
  const h = new Anfitriao({ code: 'TEST', storage, clock: () => agora, transport: rede.tvTransport(), randomness: () => .5 }); rede.ligarTv(h)
  const c = new Celular({ id: 'telefone', storage: new Storage(), clock: () => agora, transport: rede.celularTransport('telefone') }); rede.ligarCelular('telefone', c)
  c.entrar('TEST', 'Ana'); rede.entregar(); rede.entregar(); assert.equal(h.assentoDo('telefone'), 'j1')
  assert.equal(rede.enviados.filter(x => x.de === 'tv').every(x => !JSON.stringify(x.mensagem).includes('telefone')), true)
})

function aleatorio(semente) { let n = semente >>> 0; return () => ((n = (n * 1664525 + 1013904223) >>> 0) / 0x100000000) }
function partidaCompletaComRede(semente, restaurar = false) {
  let agora = 0; const sorte = aleatorio(semente), storage = new Storage()
  const rede = new RedeFalsa({ clock: () => agora, perda: .12, duplicar: .15, atraso: 300, randomness: sorte })
  let h = new Anfitriao({ code: 'TEST', storage, clock: () => agora, randomness: sorte, transport: rede.tvTransport(), rodadas: 7 }); rede.ligarTv(h)
  const c = new Celular({ id: `p${semente}`, storage: new Storage(), clock: () => agora, transport: rede.celularTransport(`p${semente}`) }); rede.ligarCelular(c.id, c)
  for (let n = 0; n < 30 && !h.assentoDo(c.id); n++) { if (n % 4 === 0) c.entrar('TEST', 'Ana'); agora += 500; rede.entregar(agora); h.tique(agora); rede.entregar(agora) }
  assert.ok(h.assentoDo(c.id), 'celular entrou apesar de perda, duplicação e atraso')
  h.iniciar(7); h.aoSumir(c.id, true); h.continuarComBots()
  for (let n = 0; h.estado.fase !== 'fim' && n < 2000; n++) {
    agora += 1300; h.tique(agora); rede.entregar(agora)
    if (restaurar && sorte() < .08) { h = new Anfitriao({ code: 'TEST', storage, clock: () => agora, randomness: sorte, transport: rede.tvTransport() }); rede.ligarTv(h); h.continuarComBots() }
  }
  assert.equal(h.estado.fase, 'fim')
  const fim = JSON.parse(JSON.stringify(h.estado.resultadoFinal)); const restaurado = new Anfitriao({ code: 'TEST', storage, clock: () => agora, transport: rede.tvTransport() })
  assert.deepEqual(restaurado.estado.resultadoFinal, fim)
  return fim
}
test('uma partida completa sobre RedeFalsa termina e mantém o resultado restaurado', () => {
  const fim = partidaCompletaComRede(91, true); assert.ok(fim.vencedores.length)
})
test('200 partidas completas com quedas e restaurações terminam', () => {
  for (let n = 1; n <= 200; n++) assert.ok(partidaCompletaComRede(n, true).vencedores.length)
})
test('tique espaçado da TV não adia para sempre a entrada do bot', () => {
  let agora = 0
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => agora, randomness: () => .5 })
  entrar(h, 'a'); entrar(h, 'b'); h.iniciar(); h.aoSumir('b', true)
  for (; agora < 12000;) { agora += 4000; h.tique(agora) }
  assert.equal(h.estado.jogadores.j2.controle, 'bot')
})
test('quinto sabe que a sala está cheia e entra quando a TV libera um assento', () => {
  const enviados = []
  const h = new Anfitriao({ code: 'TEST', storage: new Storage(), clock: () => 0, transport: { enviar: (id, m) => enviados.push({ id, m }) } })
  for (const id of ['a', 'b', 'c', 'd']) entrar(h, id)
  assert.equal(entrar(h, 'e'), false); assert.equal(enviados.at(-1).m.cheia, true)
  enviados.length = 0; h.liberar('j2')
  const aviso = enviados.find(x => x.id === 'b' && x.m.t === 'recusado')
  assert.ok(aviso); assert.equal(aviso.m.cheia, undefined)
  assert.equal(entrar(h, 'e'), true); assert.equal(h.assentoDo('e'), 'j2')
})
