import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Anfitriao } from './sessao/anfitriao.js'
import { MesaDeControles } from './controles.js'
import { entradaKart, mapear } from '../controle/gamepad.js'

// Um DualSense de mentira, no formato que o navegador entrega.
const gp = (index, apertados = [], axes = [0, 0]) => mapear({ index, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: apertados.includes(i), value: apertados.includes(i) ? 1 : 0 })) })
const X = 0, CIRCULO = 1, R1 = 5, R2 = 7, OPTIONS = 9, BAIXO = 13, DIREITA = 15

function sala({ rodadas = 7, minigame = true } = {}) {
  let t = 1000
  const clock = () => t
  const mesa = new MesaDeControles({ clock, tremer() {} })
  const host = new Anfitriao({ code: 'TESTE', clock, rodadas, ritmo: true, minigame, transport: { enviar: (id, m) => mesa.receber(id, m) } })
  const quadro = (pads, ms = 120) => { t += ms; host.tique(t); host.avancarMinigame(ms); return mesa.passo(host, pads) }
  // aperta e solta um botão de um controle, com os outros parados
  const tocar = (n, indice, botao) => { const parados = () => Array.from({ length: n }, (_, i) => gp(i)); quadro(parados()); quadro(parados().map((p, i) => (i === indice ? gp(i, [botao]) : p))); quadro(parados()) }
  return { mesa, host, quadro, tocar, parados: n => Array.from({ length: n }, (_, i) => gp(i)), agora: clock }
}

test('quatro controles entram com ✕, trocam de personagem, saem com ○ e começam com OPTIONS', () => {
  const s = sala()
  for (let i = 0; i < 4; i++) s.tocar(4, i, X)
  const donos = Object.values(s.host.seats).filter(a => a.owner)
  assert.deepEqual(donos.map(a => a.owner), ['pad:0', 'pad:1', 'pad:2', 'pad:3'])
  assert.deepEqual(donos.map(a => a.nome), ['Jogador 1', 'Jogador 2', 'Jogador 3', 'Jogador 4'])
  const antes = s.host.assentosPublicos().j1.personagem
  s.tocar(4, 0, DIREITA)
  const depois = s.host.assentosPublicos()
  assert.notEqual(depois.j1.personagem, antes)
  assert.equal(new Set(['j1', 'j2', 'j3', 'j4'].map(id => depois[id].personagem)).size, 4)
  s.tocar(4, 3, CIRCULO)
  assert.equal(s.host.assentoDo('pad:3'), null)
  s.tocar(4, 3, X)
  assert.ok(s.host.assentoDo('pad:3'))
  s.tocar(4, 2, OPTIONS)
  assert.equal(s.host.fase, 'partida')
  assert.equal(s.host.pausada, false)
})

test('partida inteira só nos controles: decisões, minigames e final', () => {
  const s = sala()
  for (let i = 0; i < 4; i++) s.tocar(4, i, X)
  s.tocar(4, 0, OPTIONS)
  let k = 0, escolhas = 0, minigames = new Set(), comandos = 0
  while (s.host.estadoExibido().fase !== 'fim') {
    assert.ok(++k < 60000, `travou na rodada ${s.host.estado.rodada}: ${s.host.estado.decisao?.tipo}`)
    // cada controle mexe o analógico e aperta ✕ de vez em quando; nos menus, às vezes desce antes
    const pads = [0, 1, 2, 3].map(i => {
      const fase = (k + i * 3) % 12
      const botoes = fase === 0 ? [X] : fase === 6 && k % 5 === 0 ? [BAIXO] : fase === 3 ? [R1] : fase === 9 ? [5, R2] : fase === 4 ? [4] : []
      return gp(i, botoes, [Math.cos(k / 7 + i), Math.sin(k / 9 + i)])
    })
    const tinhaMenu = s.mesa.menus().length
    if (s.host.corrida) minigames.add(s.host.corrida.jogo)
    s.quadro(pads)
    if (tinhaMenu && !s.mesa.menus().length) escolhas++
    for (const c of s.mesa.celulares.values()) comandos = Math.max(comandos, c.comando.s)
  }
  assert.ok(escolhas > 20, `poucas escolhas feitas no controle: ${escolhas}`)
  assert.ok(minigames.size >= 3, `minigames jogados: ${[...minigames]}`)
  assert.ok(comandos > 0, 'o controle não comandou nenhum minigame')
  // todos continuam humanos até o fim
  for (const id of ['j1', 'j2', 'j3', 'j4']) assert.equal(s.host.estado.jogadores[id].controle, 'humano')
  for (let i = 0; i < 40; i++) s.quadro(s.parados(4))
  assert.equal(s.quadro([gp(0, [OPTIONS]), gp(1), gp(2), gp(3)]), 'jogarDeNovo')
})

test('controle desligado vira bot depois da graça e volta quando religa', () => {
  const s = sala({ minigame: false })
  for (let i = 0; i < 2; i++) s.tocar(2, i, X)
  s.tocar(2, 0, OPTIONS)
  for (let i = 0; i < 100; i++) s.quadro([gp(0)])
  assert.equal(s.host.estado.jogadores.j2.controle, 'bot')
  s.quadro([gp(0), gp(1)])
  s.quadro([gp(0), gp(1)])
  assert.equal(s.host.estado.jogadores.j2.controle, 'humano')
})

test('mapeamento do kart: analógico com zona morta, direcional e botões', () => {
  assert.deepEqual(entradaKart(gp(0, [], [0.08, 0])), { v: 0, b: 0 })
  assert.equal(entradaKart(gp(0, [], [1, 0])).v, 100)
  assert.equal(entradaKart(gp(0, [], [-1, 0])).v, -100)
  assert.equal(entradaKart(gp(0, [DIREITA])).v, 100)
  assert.equal(entradaKart(gp(0, [R2])).b, 1)
  assert.equal(entradaKart(gp(0, [X, R1])).b, 1 | 4)
  assert.equal(entradaKart(gp(0, [2, CIRCULO, 3])).b, 2 | 8 | 16)
})
