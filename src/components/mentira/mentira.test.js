import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as m from './motor.js'
import { Mesa, TEMPO_DA_VEZ, TEMPO_SUMIDO } from './anfitriao.js'

function rng(semente) {
  let s = semente >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const gente = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, nome: `P${i}`, bicho: `b${i}` }))

test('baralho cobre a mesa cheia', () => {
  for (let n = 2; n <= 8; n++) assert.ok(m.baralho(n).length >= n * 5, `${n} jogadores`)
})

test('mentira pune quem jogou; verdade (com coringa) pune quem duvidou', () => {
  let e = m.comecarRodada(m.novaPartida(gente(3), rng(1)))
  const a = e.vez
  e.jogadores.find((j) => j.id === a).mao = [e.mesa, m.CORINGA, m.VALORES.find((v) => v !== e.mesa), e.mesa, e.mesa]
  const verdade = m.jogar(e, a, [0, 1])
  assert.equal(m.duvidar(verdade, verdade.vez).duvida.perdedor, verdade.vez)
  const mentira = m.jogar(e, a, [0, 2])
  assert.equal(m.duvidar(mentira, mentira.vez).duvida.perdedor, a)
})

test('jogadas inválidas são recusadas', () => {
  const e = m.comecarRodada(m.novaPartida(gente(4), rng(2)))
  const outro = e.jogadores.find((j) => j.id !== e.vez).id
  assert.equal(m.jogar(e, outro, [0]), null)
  for (const ruim of [[], [0, 1, 2, 3], [0, 0], [9], [-1], [1.5], 'x']) assert.equal(m.jogar(e, e.vez, ruim), null, String(ruim))
  assert.equal(m.duvidar(e, e.vez), null, 'não há o que duvidar na abertura')
})

test('o público não vê mãos, bala nem o tiro antes da hora', () => {
  let e = m.comecarRodada(m.novaPartida(gente(2), rng(3)))
  e = m.jogar(e, e.vez, [0])
  e = m.mirar(m.duvidar(e, e.vez))
  const p = JSON.stringify(m.publico(e))
  assert.ok(!p.includes('"mao"') && !p.includes('"bala"') && !p.includes('"fatal"'))
})

test('3000 partidas aleatórias terminam com um só vivo e nunca travam', () => {
  for (let s = 0; s < 3000; s++) {
    const r = rng(s + 10)
    const n = 2 + (s % 7)
    let e = m.novaPartida(gente(n), r)
    let passos = 0
    while (e.fase !== 'fim') {
      assert.ok(++passos < 2000, `travou na semente ${s}`)
      if (e.fase === 'anuncio') e = m.comecarRodada(e)
      else if (e.fase === 'jogando') {
        const j = e.jogadores.find((x) => x.id === e.vez)
        assert.ok(j.vivo && j.mao.length, 'a vez é de alguém vivo e com cartas')
        if (e.ultima && (m.obrigadoADuvidar(e) || r() < 0.3)) e = m.duvidar(e, j.id)
        else {
          const quantas = 1 + Math.floor(r() * Math.min(3, j.mao.length))
          e = m.jogar(e, j.id, Array.from({ length: quantas }, (_, i) => i))
        }
      } else if (e.fase === 'revelando') e = m.mirar(e)
      else if (e.fase === 'mirando') e = m.disparar(e)
      else e = m.seguir(e, r)
      assert.ok(e, 'jogada legítima recusada')
    }
    assert.equal(m.vivos(e).length, 1)
    for (const j of e.jogadores) assert.ok(j.disparos <= 6)
  }
})

function mesaDeTeste(n, semente = 5) {
  let agora = 0
  const caixas = new Map()
  const guardado = new Map()
  const storage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v), removeItem: (k) => guardado.delete(k) }
  const transport = { enviar: (id, msg) => caixas.set(id, msg) }
  const opcoes = { codigo: 'ABCD', transport, storage, clock: () => agora, sorte: rng(semente) }
  const mesa = new Mesa(opcoes)
  for (let i = 0; i < n; i++) mesa.aoEntrar(`p${i}`, { nome: `P${i}` })
  return { mesa, caixas, opcoes, passar: (ms) => { agora += ms; mesa.tique() } }
}

test('cada celular recebe só a própria mão, e o toque repetido não vale duas vezes', () => {
  const { mesa, caixas, passar } = mesaDeTeste(4)
  assert.equal(new Set(mesa.pessoas.map((p) => p.bicho)).size, 4)
  assert.ok(mesa.comecar())
  passar(5000)
  const vez = mesa.jogo.vez
  const msg = caixas.get(vez)
  assert.equal(msg.voce.mao.length, 5)
  const jogada = { t: 'jogar', cartas: [0], turno: msg.jogo.turno }
  mesa.aoMensagem(vez, jogada)
  const depois = mesa.jogo
  mesa.aoMensagem(vez, jogada)
  assert.equal(mesa.jogo, depois)
  assert.equal(caixas.get(vez).voce.mao.length, 4)
})

test('mesa só com gente parada chega ao fim sozinha, e quem cai não trava', () => {
  const { mesa, passar } = mesaDeTeste(5, 9)
  mesa.comecar()
  passar(5000)
  mesa.aoSumir(mesa.jogo.vez, true)
  const turno = mesa.jogo.turno
  passar(TEMPO_SUMIDO + 1)
  assert.notEqual(mesa.jogo.turno, turno)
  for (let i = 0; i < 2000 && mesa.jogo.fase !== 'fim'; i++) passar(TEMPO_DA_VEZ + 1)
  assert.equal(mesa.jogo.fase, 'fim')
  assert.ok(mesa.jogo.vencedor)
})

test('recarregar a tela recupera a partida; estranho não entra no meio', () => {
  const { mesa, caixas, opcoes, passar } = mesaDeTeste(3)
  mesa.comecar()
  passar(5000)
  const outra = new Mesa(opcoes)
  assert.deepEqual(outra.jogo, mesa.jogo)
  outra.aoEntrar('p0', { nome: 'P0' })
  assert.equal(caixas.get('p0').voce.mao.length, 5)
  outra.aoEntrar('intruso', { nome: 'X' })
  assert.equal(caixas.get('intruso').t, 'recusado')
  assert.equal(outra.pessoas.length, 3)
})

test('mesa de TV e mesa de celular não herdam uma a outra', () => {
  const guardado = (pessoas) => ({ getItem: () => JSON.stringify({ codigo: 'ABCD', pessoas, jogo: null }) })
  const tv = guardado([{ id: 'a' }])
  const celular = guardado([{ id: 'dono', local: true }, { id: 'a' }])
  assert.equal(Mesa.codigoSalvo(tv), 'ABCD')
  assert.equal(Mesa.codigoSalvo(tv, 'dono'), null)
  assert.equal(Mesa.codigoSalvo(celular, 'dono'), 'ABCD')
  assert.equal(Mesa.codigoSalvo(celular), null)
  assert.equal(Mesa.codigoSalvo({ getItem: () => null }, 'dono'), null)
})

test('bots jogam partidas inteiras sozinhos, sem valer para o ranking', () => {
  for (let semente = 1; semente <= 25; semente++) {
    let agora = 0, abertas = 0
    const mesa = new Mesa({ codigo: 'BOTS', clock: () => agora, sorte: rng(semente), transport: { enviar: () => {} }, competitivo: { abrir: () => { abertas++; return Promise.resolve('x') }, encerrar: () => {} } })
    mesa.aoEntrar('eu', { nome: 'Eu', local: true })
    const quantos = 1 + (semente % 7)
    for (let i = 0; i < quantos; i++) mesa.aoMensagem('eu', { t: 'bot' })
    assert.equal(mesa.pessoas.length, quantos + 1)
    assert.ok(mesa.comecar())
    for (let i = 0; i < 20000 && mesa.jogo.fase !== 'fim'; i++) { agora += 1000; mesa.tique() }
    assert.equal(mesa.jogo.fase, 'fim', `semente ${semente}`)
    assert.equal(abertas, 0)
  }
})

test('só o dono da mesa põe bot, e gente de verdade toma o lugar de um', () => {
  const mesa = new Mesa({ codigo: 'BOTS', transport: { enviar: () => {} } })
  mesa.aoEntrar('eu', { nome: 'Eu', local: true })
  mesa.aoEntrar('outro', { nome: 'Outro' })
  mesa.aoMensagem('outro', { t: 'bot' })
  assert.equal(mesa.pessoas.length, 2)
  while (mesa.adicionarBot());
  assert.equal(mesa.pessoas.length, m.MAX_JOGADORES)
  mesa.aoEntrar('novo', { nome: 'Novo' })
  assert.equal(mesa.pessoas.length, m.MAX_JOGADORES)
  assert.ok(mesa.pessoa('novo'))
})
