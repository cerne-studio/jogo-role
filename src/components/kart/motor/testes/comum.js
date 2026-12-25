// Roda corridas inteiras; cada pista é um arquivo pro node --test rodar em paralelo.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PISTAS } from '../../dados/pistas.js'
import { KARTS, PILOTOS } from '../../dados/garagem.js'
import { montarPista } from '../pista.js'
import { Corrida } from '../corrida.js'

export const grid = (n, humano = false) => Array.from({ length: n }, (_, i) => ({ id: `k${i}`, nome: `K${i}`, piloto: PILOTOS[i % PILOTOS.length].id, kart: KARTS[i % 6].id, humano }))
function rodar(c, max = 900) {
  for (let i = 0; i < max * 60 && c.fase !== 'fim'; i++) { c.passo(); c.lerEventos() }
  return c
}

export function testarPista(id) {
  const def = PISTAS.find((p) => p.id === id)
test(id + ': 24 bots terminam em toda cilindrada, sem NaN', () => {
  {
    const pista = montarPista(def)
    for (const cc of [50, 100, 150, 200]) {
      const c = rodar(new Corrida({ pista, participantes: grid(24), cc, dificuldade: 'dificil', semente: cc }))
      assert.equal(c.fase, 'fim', `${def.id} ${cc}cc não terminou`)
      assert.equal(new Set(c.ordem.map((k) => k.pos)).size, 24)
      assert.ok(c.karts.every((k) => Number.isFinite(k.x + k.y + k.prog)))
    }
  }
})

test(id + ': eliminação corta exatamente 24 > 16 > 12 > 8 > 4 e um vence', () => {
  {
    const c = new Corrida({ pista: montarPista(def), participantes: grid(24), modo: 'eliminacao', semente: 9 })
    const restam = []
    for (let i = 0; i < 60 * 900 && c.fase !== 'fim'; i++) { c.passo(); for (const e of c.lerEventos()) if (e.tipo === 'corte') restam.push(e.restam) }
    assert.deepEqual(restam, [16, 12, 8, 4])
    assert.equal(c.fase, 'fim')
    assert.equal(c.ordem[0].chegou, 1)
    assert.deepEqual(c.karts.filter((k) => k.eliminado).map((k) => k.posFinal).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 5))
  }
})
}
