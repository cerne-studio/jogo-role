import test from 'node:test'
import assert from 'node:assert/strict'
import { PISTAS } from '../../dados/pistas.js'
import { montarPista } from '../pista.js'
import { Corrida } from '../corrida.js'
import { Espelho } from '../espelho.js'
import { fotografar } from '../foto.js'
import { grid } from './comum.js'

const pista = montarPista(PISTAS[0])
const nova = (extra) => new Corrida({ pista, participantes: grid(4), semente: 17, comItens: false, ...extra })
const foto = (c, n) => JSON.parse(JSON.stringify(fotografar(c, { k: 1, n })))

// Celular que recarrega no meio da corrida nasce no grid: o progresso tem de vir do anfitrião,
// senão o contador de volta fica uma volta defasado.
for (const passos of [120, 900, 1800, 3000]) {
  test(`reentrada após ${passos} passos recupera o progresso do próprio kart`, () => {
    const host = nova()
    for (let i = 0; i < passos; i++) host.passo()
    const celular = nova({ espelho: 'k0' })
    const espelho = new Espelho({ corrida: celular, meuId: 'k0' })
    espelho.receber(foto(host, 1))
    for (let i = 0; i < 30; i++) { host.passo(); celular.passo() }
    const dif = celular.porId.k0.prog - host.porId.k0.prog
    assert.ok(Math.abs(dif) < 10, `diferença de ${dif.toFixed(1)} m (pista ${pista.L.toFixed(0)} m, host ${host.porId.k0.prog.toFixed(0)})`)
  })
}
