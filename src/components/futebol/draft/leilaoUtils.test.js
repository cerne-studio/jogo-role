import test from 'node:test'
import assert from 'node:assert/strict'
import { atrasoDoLeilao, calcularTeto, chaveDoAvanco, erroDoLance, lanceMinimo, lanceRapido, leilaoValido, lotesRestantes, resultadoAnterior, situacao, vagasAbertas, vagasCompativeis } from './leilaoUtils.js'

const base = {
  lote: 3, jogada: 7, compras: 15, abertura: 4, valor: null, lider: null, vez: 'a', passaram: [], lotes_max: 45,
  prazo: '2027-01-01T00:00:10Z', jogador: { pid: 1 }, ordem: ['a', 'b'],
  part: { a: { saldo: 100, comprados: 0, ausente: false }, b: { saldo: 10, comprados: 8, ausente: false } },
  hist: [{ lote: 1 }, { lote: 2, j: 'X', u: 'b', v: 4 }],
}

test('teto guarda 1 moeda por compra que falta', () => {
  assert.equal(calcularTeto(100, 0), 86)
  assert.equal(calcularTeto(10, 14), 10)
  assert.equal(calcularTeto(10, 8), 4)
  assert.equal(calcularTeto(50, 15), 0)
})

test('mínimo e botões rápidos, com e sem lance', () => {
  assert.equal(lanceMinimo(base), 4)
  assert.equal(lanceRapido(base, 1), 4)
  assert.equal(lanceRapido(base, 10), 13)
  assert.equal(lanceMinimo({ ...base, valor: 9 }), 10)
  assert.equal(lanceRapido({ ...base, valor: 9 }, 5), 14)
})

test('validação do lance', () => {
  assert.equal(erroDoLance(4, 4, 86), null)
  assert.equal(erroDoLance(3, 4, 86), 'valor')
  assert.equal(erroDoLance(4.5, 4, 86), 'valor')
  assert.equal(erroDoLance(NaN, 4, 86), 'valor')
  assert.equal(erroDoLance(87, 4, 86), 'teto')
})

test('banco só abre com os 11 cheios', () => {
  const onze = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  assert.deepEqual(vagasAbertas(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])), [11])
  assert.deepEqual(vagasAbertas(onze), [12, 13, 14, 15])
  const aceita = (s) => (s === 1 ? ['GK'] : ['ST'])
  assert.deepEqual(vagasCompativeis(['GK'], new Set(), aceita), [1])
  assert.deepEqual(vagasCompativeis(['GK'], onze, aceita), [12])
  assert.deepEqual(vagasCompativeis(['CM', 'ST'], onze, aceita), [14, 15])
})

test('situação na tela', () => {
  assert.equal(situacao(base, 'a'), 'minhavez')
  assert.equal(situacao(base, 'b'), 'espera')
  assert.equal(situacao({ ...base, valor: 4 }, 'b'), 'semmoeda')
  assert.equal(situacao({ ...base, lider: 'a', valor: 4 }, 'a'), 'lider')
  assert.equal(situacao({ ...base, passaram: ['a'] }, 'a'), 'passou')
  assert.equal(situacao(base, 'a', true), 'semvaga')
  assert.equal(situacao({ ...base, pausado: true }, 'a'), 'pausa')
  assert.equal(situacao({ ...base, part: { a: { saldo: 1, comprados: 0, ausente: true } } }, 'a'), 'ausente')
  assert.equal(situacao(base, 'z'), 'fora')
})

test('quando chamar fd_avancar', () => {
  const prazo = Date.parse(base.prazo)
  assert.equal(atrasoDoLeilao(base, prazo + 1000), 0)
  assert.equal(atrasoDoLeilao({ ...base, pausado: true }, prazo), 0)
  assert.equal(atrasoDoLeilao(undefined, prazo), Infinity)
  assert.equal(atrasoDoLeilao({}, prazo), null)
  assert.notEqual(chaveDoAvanco(base), chaveDoAvanco({ ...base, pausado: true }))
})

test('estado incompleto, lotes restantes e lote anterior', () => {
  assert.equal(leilaoValido(base), true)
  assert.equal(leilaoValido(undefined), false)
  assert.equal(leilaoValido({ ...base, jogador: null }), false)
  assert.equal(lotesRestantes(base), 43)
  assert.equal(lotesRestantes({ ...base, sozinho: 6 }), 6)
  assert.equal(resultadoAnterior(base).j, 'X')
  assert.equal(resultadoAnterior({ ...base, lote: 1 }), null)
})
