import assert from 'node:assert/strict'
import test from 'node:test'
import { encobertos, parte } from './provaBrasil.js'

// Dividido em partes só para o node rodar em paralelo.
test('nada do mapa Brasil encobre quem está jogando (1 de 3)', () => assert.deepEqual(encobertos(parte(0, 3)), []))
