import test from 'node:test'
import assert from 'node:assert/strict'
import { piorJanelaReserva, ritmo } from '../../rede/ritmo.js'

test('reserva com oito limita foto e entradas a três por segundo', () => {
  const r = ritmo(8, 8)
  assert.equal(r.fotoHz, 3)
  assert.ok(r.entradaMs >= 1000 / 3)
  assert.equal(r.vivo, false)
  assert.equal(r.treme, false)
  assert.equal(r.estadoMs, 3000)
})

test('pior janela de um segundo com oito fica abaixo do limite do projeto', () => {
  const cenarios = piorJanelaReserva(8)
  assert.ok(Math.max(...Object.values(cenarios)) < 100, JSON.stringify(cenarios))
})
