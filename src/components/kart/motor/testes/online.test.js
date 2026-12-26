import test from 'node:test'
import assert from 'node:assert/strict'
import { PISTAS } from '../../dados/pistas.js'
import { montarPista } from '../pista.js'
import { Corrida } from '../corrida.js'
import { fotografar } from '../foto.js'
import { Espelho } from '../espelho.js'
import { grid } from './comum.js'

// Fila determinística usada pela rede simulada: atraso, jitter e perda sem
// relaxar os limites de convergência abaixo.
function simular({ hz, atraso, perda }) {
  // A TV geral sustenta 8 humanos e completa o grid de 12 com bots.
  const participantes = grid(12).map((k, i) => ({ ...k, humano: i < 8 }))
  const args = { pista: montarPista(PISTAS[0]), participantes, semente: 8, comItens: false }
  const host = new Corrida(args), cliente = new Corrida({ ...args, espelho: 'k0' })
  const espelho = new Espelho({ corrida: cliente, meuId: 'k0' })
  const fila = []; const erros = []; let seq = 0
  for (let passo = 0; passo < 60 * 18; passo++) {
    const n = ++seq, entrada = { volante: Math.sin(passo / 27) * 0.45, acel: true, pulo: passo % 180 < 40 }
    espelho.anotarEntrada(n)
    host.passo({ k0: entrada, k1: entrada })
    cliente.passo({ k0: entrada, k1: entrada })
    if (passo % Math.round(60 / hz) === 0 && passo % 20 >= perda * 20) fila.push({ em: passo + atraso, f: fotografar(host, { k: 4, n: passo, entradas: { k0: [Math.round(entrada.volante * 100), 1], k1: [0, 1] }, acks: { k0: [n, 0] } }) })
    while (fila[0]?.em <= passo) espelho.receber(fila.shift().f)
    const a = host.porId.k0, b = cliente.porId.k0
    if (passo > 240 && !a.rodando && !b.rodando) erros.push(Math.hypot(a.x - b.x, a.z - b.z))
  }
  erros.sort((a, b) => a - b)
  return erros[Math.floor(erros.length * 0.95)]
}

test('espelho com 8 humanos mantém p95 direto e reserva dentro dos limites', () => {
  assert.ok(simular({ hz: 15, atraso: 4, perda: 0.05 }) < 1.5)
  assert.ok(simular({ hz: 3, atraso: 15, perda: 0.10 }) < 4)
})

test('espelho entrega cada evento numerado uma vez, inclusive dois no mesmo passo', () => {
  const args = { pista: montarPista(PISTAS[0]), participantes: grid(2, true), semente: 8, comItens: false }
  const host = new Corrida(args), cliente = new Corrida({ ...args, espelho: 'k0' })
  const espelho = new Espelho({ corrida: cliente, meuId: 'k0' })
  const eventos = [[1, { tipo: 'ja' }], [2, { tipo: 'volta', id: 'k0', volta: 2 }]]
  const foto = (n) => fotografar(host, { k: 1, n, entradas: {}, eventos })
  cliente.eventos.length = 0
  espelho.receber(foto(1))
  host.passo({})
  espelho.receber(foto(2))
  assert.deepEqual(cliente.eventos.map((e) => e.tipo), ['ja', 'volta'])
})
