import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { TODOS, avatarPorId } from './avatares.js'

test('pontos dos avatares no banco batem com o catálogo do app', () => {
  const sql = readFileSync(new URL('../../db/045_avatar_ranking.sql', import.meta.url), 'utf8')
  const bloco = sql.slice(sql.indexOf('from (values'), sql.indexOf(') as c(id, pts)'))
  const noBanco = [...bloco.matchAll(/\('(\w+)', (\d+)\)/g)].map(([, id, pts]) => [id, Number(pts)])
  assert.deepEqual(noBanco, TODOS.map((a) => [a.id, a.pts]))
})

test('cada avatar tem imagem', () => {
  for (const a of TODOS) assert.ok(existsSync(new URL(`../assets/avatares/${a.id}.webp`, import.meta.url)), a.id)
})

test('avatar ausente ou desconhecido cai no primeiro inicial', () => {
  assert.equal(avatarPorId(null).id, 'gamer')
  assert.equal(avatarPorId('nao-existe').id, 'gamer')
})
