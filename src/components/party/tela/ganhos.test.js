import test from 'node:test'
import assert from 'node:assert/strict'
import { DADO_PARA } from '../cena/fisica.js'
import { momentoDe, restantes, saldos } from './ganhos.js'

const estado = { decisao: null, movimento: null, jogadores: { j1: { moedas: 10, trofeus: 0 }, j2: { moedas: 3, trofeus: 1 } } }
const ev = (tipo, inicio, fim, extra) => ({ tipo, jogador: 'j1', inicio, fim, ...extra })

test('o contador sobe moeda a moeda, nunca volta e fecha no valor do motor', () => {
  for (const delta of [6, 25, -2, -10]) {
    const q = [ev('moedas', 0, 3000, { delta })]
    let antes = 10
    for (let t = 0; t <= 3000; t += 20) {
      const agora = saldos(estado, q, t).j1.moedas
      assert.ok(delta > 0 ? agora >= antes : agora <= antes, `${delta} em ${t}`)
      antes = agora
    }
    assert.equal(antes, 10 + delta)
    assert.equal(saldos(estado, q, 0).j1.moedas, 10)
    assert.equal(saldos(estado, q, 2600).j1.moedas, 10 + delta, 'termina antes do fim do evento')
  }
})

test('troféu desconta moedas e soma um; os outros jogadores não mudam', () => {
  const q = [ev('moedas', 0, 3000, { delta: -10 }), ev('trofeuComprado', 3000, 6000)]
  const fim = saldos(estado, q, 6000)
  assert.deepEqual([fim.j1.moedas, fim.j1.trofeus, fim.j2.moedas, fim.j2.trofeus], [0, 1, 3, 1])
})

test('a contagem começa no valor do dado e perde um por casa', () => {
  const dado = ev('dado', 0, 3000, { valor: 3 }), p = i => ev('passo', 3000 + i * 600, 3600 + i * 600, { origem: 'dado' })
  const q = [dado, p(0), p(1), p(2)], em = (i, t) => restantes(estado, q.slice(0, i + 1), q[i], t)?.n ?? null
  assert.equal(em(0, DADO_PARA - 1), null)
  assert.equal(em(0, DADO_PARA), 3)
  assert.deepEqual([em(1, 3000), em(1, 3590), em(2, 3700), em(2, 4190), em(3, 4790)], [3, 2, 2, 1, null])
})

test('depois da bifurcação continua de onde parou', () => {
  const s = { ...estado, decisao: { tipo: 'caminho' }, movimento: { jogador: 'j1', restam: 2 } }
  assert.deepEqual(restantes(s, [], undefined, 0), { jogador: 'j1', n: 2 })
  const p = ev('passo', 0, 600, { origem: 'dado' })
  assert.equal(restantes(s, [p], p, 100).n, 2)
  assert.equal(restantes(s, [p], p, 599).n, 1)
})

test('pausa usa o último tique, sem apresentação não há momento', () => {
  const quadros = [ev('dado', 0, 3000, { valor: 1 }), ev('passo', 3000, 3600)]
  const host = { apresentacao: quadros, ocupadoAte: 13600, pausada: true, ultimoTique: 11000, clock: () => 99999 }
  assert.deepEqual([momentoDe(host).decorrido, momentoDe(host).passados.length], [1000, 1])
  assert.equal(momentoDe({ ...host, ocupadoAte: 0 }).quadro, undefined)
})

test('bônus empatado revela todos os donos de uma vez', () => {
  const q = [ev('bonus', 0, 4000), ev('bonus', 0, 4000, { jogador: 'j2' }), ev('bonus', 4000, 8000)]
  const em = t => momentoDe({ ocupadoAte: 8000, apresentacao: q, clock: () => t }).passados.length
  assert.deepEqual([em(100), em(5000)], [2, 3])
})
