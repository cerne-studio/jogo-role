import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTAGEM_MS, DIRECOES, direcaoDe } from './base.js'
import { criarMinigame, escolherJogo, JOGOS, servem, SORTEAVEIS, tipoDe } from './catalogo.js'
import { pedir } from './testes/mesa.js'

const TODOS = ['j1', 'j2', 'j3', 'j4']
const decisao = (dados = {}) => ({ id: 'd9', tipo: 'minigame', dados: { proposito: 'rodada', formato: 'todos', participantes: TODOS, ...dados } })
const times = () => decisao({ formato: 'times', times: [['j1', 'j3'], ['j2', 'j4']] })
const humanos = Object.fromEntries(TODOS.map(id => [id, { controle: 'humano' }]))
const rodar = (p, jogadores, dt = 33, ms = 60000) => { for (let t = 0; t < ms && !p.terminou; t += dt) p.avancar(dt, jogadores); return p }

test('direções vão e voltam pelo índice', () => {
  assert.equal(direcaoDe(0, 0), 0)
  for (let i = 1; i <= 8; i++) assert.equal(direcaoDe(...DIRECOES[i]), i)
})

const controles = (ids, controle) => Object.fromEntries(ids.map(id => [id, { controle }]))

test('caiu no meio: o bot assume e continua jogando', () => {
  for (const jogo of SORTEAVEIS) {
    const d = pedir(JOGOS[jogo].tipos[0], 4), p = criarMinigame(jogo, d, { chave: 'cai' }), gente = controles(d.dados.participantes, 'humano')
    rodar(p, gente, 30, 5000); p.assumirBot('j2')
    let agiu = false; const pensar = p.pensar.bind(p); p.pensar = (id, s) => { const r = pensar(id, s); agiu ||= id === 'j2' && !!(r?.dir || r?.botao); return r }
    for (let i = 0; i < 300 && !agiu && !p.terminou; i++) p.avancar(30, { ...gente, j2: { controle: 'bot' } })
    assert.ok(agiu, jogo)
  }
})

// Leva o jogo ao começo valendo, sem ninguém agir.
const comecar = (jogo, d = decisao()) => { const p = criarMinigame(jogo, d); p.avancar(CONTAGEM_MS, humanos); return p }
const enviar = (p, id, dir, b) => p.toque(id, { dir, b, s: p.entradas[id].seq + 1 })

test('ressaca: pular livra da onda baixa, o vão livra da alta, e a terceira batida tira do jogo', () => {
  const p = comecar('ressaca'), onda = extra => ({ id: 1, eixo: 'x', sentido: 1, alta: false, vao: 0, largura: 0, vel: 6, molhou: [], ...extra })
  p.proxima = Infinity
  p.avancar(1000, humanos)
  const bater = o => { p.ondas = [{ nasce: p.jogado, ...o }]; for (let i = 0; i < 160; i++) p.avancar(20, humanos) }
  bater(onda())
  assert.deepEqual(TODOS.map(id => p.bonecos[id].vidas), [2, 2, 2, 2])
  Object.assign(p.bonecos.j1, { x: 0, z: 0 }); Object.assign(p.bonecos.j2, { x: 0, z: 3 })
  p.ondas = [{ nasce: p.jogado - 1100, ...onda({ alta: true, largura: 2 }) }]
  for (let i = 0; i < 160; i++) p.avancar(20, humanos)
  assert.equal(p.bonecos.j1.vidas, 2); assert.equal(p.bonecos.j2.vidas, 1)
  Object.assign(p.bonecos.j1, { x: 0, z: 0 })
  p.ondas = [{ nasce: p.jogado - 1100, ...onda() }]
  for (let i = 0, b = 0; i < 160; i++) { if (p.ondas[0] && p.frente(p.ondas[0]) > -2 && !b) enviar(p, 'j1', 0, ++b); p.avancar(20, humanos) }
  assert.equal(p.bonecos.j1.vidas, 2); assert.equal(p.bonecos.j2.vidas, 0)
  assert.ok(p.scores.j1 > p.scores.j2)
})

test('coco: pega, entrega no próprio quiosque e a arrancada derruba a carga', () => {
  const p = comecar('coco'); p.proximo = Infinity
  p.avancar(500, humanos)
  const { j1, j2 } = p.bonecos
  p.cocos = [{ id: 90, x: j1.x, z: j1.z, ouro: true, valeEm: 0, nasce: 0, dx: 0, dz: 0 }]
  j1.quiosque = [99, 99]; p.avancar(20, humanos)
  assert.deepEqual(j1.carga, [true])
  Object.assign(j2, { x: j1.x - 2, z: j1.z }); enviar(p, 'j2', 3, 1)
  p.avancar(300, humanos)
  assert.deepEqual(j1.carga, []); assert.equal(p.cocos.length, 1); assert.ok(j1.tontoAte > p.jogado)
  j2.carga = [true, false]; Object.assign(j2, { x: j2.quiosque[0], z: j2.quiosque[1] })
  p.avancar(20, humanos)
  assert.equal(p.scores.j2, 4)
})

test('coco: parceiro de time não derruba parceiro', () => {
  const p = comecar('coco', times()); p.avancar(20, humanos)
  const { j1, j3 } = p.bonecos
  j1.quiosque = [99, 99]; j1.carga = [false]; Object.assign(j1, { x: 0, z: 0 }); Object.assign(j3, { x: -2, z: 0 }); p.cocos = []; p.proximo = Infinity
  enviar(p, 'j3', 3, 1); p.avancar(300, humanos)
  assert.equal(j1.carga.length, 1)
})

test('paredao: mesmos chutes para todos; bola baixa no chão, alta só pulando, ouro vale 3', () => {
  const p = comecar('paredao')
  const [c] = p.chutes
  p.chutes = [{ ...c, id: 0, x: 0, alta: false, ouro: false, destino: {} }, { ...c, id: 1, x: 0, alta: true, ouro: true, sai: c.sai + 1500, chega: c.chega + 1500, destino: {} }, { ...c, id: 2, sai: 30000, chega: 31000, destino: {} }]
  while (p.jogado < c.chega + 1200) p.avancar(20, humanos)
  assert.deepEqual(p.scores, { j1: 1, j2: 1, j3: 1, j4: 1 })
  enviar(p, 'j1', 0, 1)
  while (p.jogado < c.chega + 1520) p.avancar(20, humanos)
  assert.deepEqual(p.scores, { j1: 4, j2: 1, j3: 1, j4: 1 })
  assert.deepEqual(p.chutes[1].destino, { j1: 'defesa', j2: 'gol', j3: 'gol', j4: 'gol' })
})

test('catálogo: 20 jogos ou mais, com fartura em cada formato, inclusive com 8 pessoas', () => {
  assert.ok(SORTEAVEIS.length >= 20)
  for (const n of [4, 8]) { assert.ok(servem('todos', n).length >= 10); assert.ok(servem('times', n).length >= 8); assert.ok(servem('solo', n).length >= 4) }
  assert.ok(servem('duelo', 2).length >= 8)
})
test('sorteio: estável, só jogos do formato e sem repetir até acabarem', () => {
  for (let semente = 1; semente < 40; semente++) for (const [tipo, n] of [['todos', 4], ['times', 8], ['solo', 6], ['duelo', 2]]) {
    const d = pedir(tipo, n), jogados = [], total = servem(tipo, n).length
    assert.equal(tipoDe(d), tipo)
    for (let r = 0; r < total; r++) { const j = escolherJogo({ semente }, d, jogados); assert.equal(j, escolherJogo({ semente }, d, jogados)); assert.ok(JOGOS[j].tipos.includes(tipo)); jogados.push(j) }
    assert.equal(new Set(jogados).size, total); assert.notEqual(escolherJogo({ semente }, d, jogados), jogados.at(-1))
  }
  const primeiros = new Set(Array.from({ length: 60 }, (_, s) => escolherJogo({ semente: s + 1 }, pedir('todos', 4)))); assert.ok(primeiros.size >= 8, 'cada partida começa diferente')
})
test('1 contra todos: cada lado pode ganhar e o resultado segue o objetivo do jogo', () => {
  const lado = (jogo, forjar) => { const d = pedir('solo', 4), p = criarMinigame(jogo, d); forjar(p); p.terminou = true; return p.resultado(d).timeVencedor }
  assert.equal(lado('boi', p => p.grupo.forEach(id => { p.bonecos[id].vidas = 0 })), 0); assert.equal(lado('boi', () => {}), 1)
  assert.equal(lado('canhao', p => p.grupo.forEach(id => { p.bonecos[id].vidas = 0 })), 0); assert.equal(lado('farol', p => { p.levados = p.meta }), 1); assert.equal(lado('farol', () => {}), 0)
  assert.equal(lado('estatua', p => p.correm.forEach(id => { p.bonecos[id].chegou = 1 })), 1); assert.equal(lado('estatua', () => {}), 0)
})
test('times de tamanhos diferentes valem pela média', () => {
  const d = pedir('times', 5), p = criarMinigame('mangas', d); p.terminou = true
  Object.assign(p.scores, { j1: 4, j3: 4, j5: 4, j2: 5, j4: 5 }); assert.equal(p.resultado(d).timeVencedor, 1)
})
