import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTAGEM_MS, DIRECOES, direcaoDe } from './base.js'
import { criarMinigame, escolherJogo, SORTEAVEIS } from './catalogo.js'

const TODOS = ['j1', 'j2', 'j3', 'j4']
const decisao = (dados = {}) => ({ id: 'd9', tipo: 'minigame', dados: { proposito: 'rodada', formato: 'todos', participantes: TODOS, ...dados } })
const times = () => decisao({ formato: 'times', times: [['j1', 'j3'], ['j2', 'j4']] })
const duelo = () => decisao({ proposito: 'duelo', formato: 'duelo', participantes: ['j2', 'j3'], aposta: 3 })
const bots = Object.fromEntries(TODOS.map(id => [id, { controle: 'bot' }]))
const humanos = Object.fromEntries(TODOS.map(id => [id, { controle: 'humano' }]))
const rodar = (p, jogadores = bots, dt = 33, ms = 60000) => { for (let t = 0; t < ms && !p.terminou; t += dt) p.avancar(dt, jogadores); return p }
const foto = p => JSON.stringify([p.tempo, p.scores, p.bonecos])
const valida = (d, r) => {
  assert.equal(r.decisaoId, d.id)
  if (d.dados.formato === 'times') return assert.ok([0, 1, null].includes(r.timeVencedor))
  const ids = d.dados.participantes, p = r.posicoes
  assert.deepEqual(Object.keys(p).sort(), [...ids].sort())
  for (const id of ids) assert.equal(p[id], 1 + ids.filter(o => p[o] < p[id]).length)
}

test('direções vão e voltam pelo índice', () => {
  assert.equal(direcaoDe(0, 0), 0)
  for (let i = 1; i <= 8; i++) assert.equal(direcaoDe(...DIRECOES[i]), i)
})

for (const jogo of SORTEAVEIS) {
  test(`${jogo}: só com bots termina no tempo e dá resultado válido em todo formato`, () => {
    const duracoes = [], vitorias = {}
    let empates = 0
    for (let i = 0; i < 40; i++) for (const d of [decisao(), decisao({ proposito: 'ordem' }), times(), duelo()]) {
      const p = rodar(criarMinigame(jogo, d, { chave: `s${i}` }))
      assert.ok(p.terminou, 'terminou')
      assert.equal(p.resultado({ id: 'outra' }), null)
      const r = p.resultado(d); valida(d, r)
      for (const b of Object.values(p.bonecos)) assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && b.y >= 0)
      if (d.dados.proposito === 'rodada' && d.dados.formato === 'todos') {
        duracoes.push(p.jogado / 1000)
        const primeiros = TODOS.filter(id => r.posicoes[id] === 1)
        if (primeiros.length > 1) empates++
        else vitorias[primeiros[0]] = (vitorias[primeiros[0]] || 0) + 1
      }
    }
    const media = duracoes.reduce((a, b) => a + b) / duracoes.length
    assert.ok(media > 18 && Math.max(...duracoes) < 46, `duração média ${media}`)
    assert.ok(empates <= 14, `empates no primeiro lugar: ${empates}`)
    assert.ok(Object.keys(vitorias).length === 4 && Math.max(...Object.values(vitorias)) < 24, JSON.stringify(vitorias))
  })

  test(`${jogo}: o tamanho do passo da TV não muda a partida`, () => {
    const a = criarMinigame(jogo, decisao(), { chave: 'x' }), b = criarMinigame(jogo, decisao(), { chave: 'x' }), c = criarMinigame(jogo, decisao(), { chave: 'y' })
    for (let t = 0; t < 15000; t += 300) {
      a.toque('j1', { dir: 1 + (t / 300) % 8, b: t / 300, s: 1 + t / 300 }); b.toque('j1', { dir: 1 + (t / 300) % 8, b: t / 300, s: 1 + t / 300 })
      const mesa = { ...bots, j1: { controle: 'humano' } }
      for (let i = 0; i < 10; i++) a.avancar(30, mesa)
      b.avancar(250, mesa); b.avancar(50, mesa); c.avancar(300, mesa)
    }
    assert.equal(foto(a), foto(b))
    assert.notEqual(foto(a), foto(c))
  })

  test(`${jogo}: entrada velha, repetida ou torta é ignorada e o silêncio para o personagem`, () => {
    const p = criarMinigame(jogo, decisao())
    p.toque('j1', { dir: 3, b: 4, s: 5 })
    p.avancar(CONTAGEM_MS, humanos)
    assert.equal(p.apertou('j1'), false, 'aperto na contagem não vale')
    p.toque('j1', { dir: 7, b: 9, s: 4 })
    for (const ruim of [null, 'x', {}, { dir: 9, b: 1, s: 9 }, { dir: 1.5, b: 1, s: 9 }, { dir: 1, b: -1, s: 9 }, { dir: 1, b: 1, s: Infinity }]) assert.equal(p.toque('j1', ruim), false)
    assert.equal(p.toque('zz', { dir: 1, b: 1, s: 1 }), false)
    assert.equal(p.entradas.j1.dir, 3)
    p.toque('j1', { dir: 3, b: 5, s: 6 })
    assert.equal(p.apertou('j1'), true)
    p.toque('j1', { dir: 3, b: 5, s: 6 }) // reenvio mantém vivo, sem novo aperto
    assert.equal(p.entradas.j1.botoes, 5)
    p.avancar(1600, humanos)
    assert.equal(p.entradas.j1.dir, 0)
    p.zerarContagens('j1')
    assert.equal(p.toque('j1', { dir: 1, b: 1, s: 1 }), true, 'celular recarregado recomeça a contagem')
  })

  test(`${jogo}: bot assume no meio e humano parado não vence bots`, () => {
    let ganhou = 0
    for (let i = 0; i < 12; i++) {
      const d = decisao(), p = rodar(criarMinigame(jogo, d, { chave: `p${i}` }), { ...bots, j1: { controle: 'humano' } })
      if (p.resultado(d).posicoes.j1 === 1) ganhou++
    }
    assert.ok(ganhou <= 1, `parado venceu ${ganhou}`)
    const p = criarMinigame(jogo, decisao(), { chave: 'cai' })
    rodar(p, humanos, 30, 7000); p.assumirBot('j2')
    const antes = { ...p.bonecos.j2 }
    let mexeu = false
    for (let i = 0; i < 200; i++) { p.avancar(30, { ...humanos, j2: { controle: 'bot' } }); mexeu ||= p.bonecos.j2.x !== antes.x || p.bonecos.j2.z !== antes.z || p.bonecos.j2.y > 0 }
    assert.ok(mexeu)
  })
}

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

test('sorteio: estável, sem caranguejo, alterna nas rodadas e o duelo não repete a rodada', () => {
  for (let semente = 1; semente < 60; semente++) {
    const da = rodada => escolherJogo({ semente, rodada }, decisao())
    assert.equal(new Set([da(1), da(2), da(3)]).size, 3)
    assert.equal(da(2), da(2))
    assert.notEqual(escolherJogo({ semente, rodada: 1 }, decisao({ proposito: 'ordem' })), da(1))
    for (let r = 1; r < 8; r++) assert.notEqual(escolherJogo({ semente, rodada: r }, { ...duelo(), id: `d${r}` }), da(r))
  }
})
