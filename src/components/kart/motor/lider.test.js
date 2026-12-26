import test from 'node:test'
import assert from 'node:assert/strict'
import { liderComHisterese } from './lider.js'

const k = (id, x = {}) => ({ id, ...x })
test('líder só troca após 1,5 s, salvo chegada ou eliminação', () => {
  let s = liderComHisterese({}, [k('a'), k('b')], 0)
  s = liderComHisterese(s, [k('b'), k('a')], 100)
  s = liderComHisterese(s, [k('a'), k('b')], 700)
  s = liderComHisterese(s, [k('b'), k('a')], 900)
  assert.equal(liderComHisterese(s, [k('b'), k('a')], 2300).id, 'a')
  assert.equal(liderComHisterese(s, [k('b'), k('a')], 2400).id, 'b')
  assert.equal(liderComHisterese(s, [k('b'), k('a', { chegou: 1 })], 1000).id, 'b')
})
