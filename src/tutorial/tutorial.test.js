// Regra do projeto, cobrada por teste: todo jogo tem capa e "como jogar" (texto e vídeo com voz).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { ROTEIROS } from './roteiros.js'
import { arquivoDaFala } from './audio.js'

const url = (c) => new URL(`../../${c}`, import.meta.url)
const ler = (c) => readFileSync(url(c), 'utf8')
// a chave de capa e tutorial é `capaDe` (versões online) ou o próprio id
const jogos = [...new Set([...ler('src/components/Home.jsx').matchAll(/\{ id: '([^']+)',[^\n]*?secao: '\w+'[^\n]*/g)].map(([linha, id]) => /capaDe: '([^']+)'/.exec(linha)?.[1] ?? id))]
const indice = ler('src/assets/role/index.js')
const arquivos = Object.fromEntries([...indice.matchAll(/import (\w+) from '\.\/([^']+)'/g)].map(([, n, a]) => [n, a]))
const capas = Object.fromEntries(/export const CAPAS = \{([^}]*)\}/.exec(indice)[1].split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [k, v] = x.split(':').map((s) => s.trim()); return [k, arquivos[v ?? k]] }))

test('a Home foi lida', () => assert.ok(jogos.length >= 18, 'o formato da lista de jogos mudou: ajuste este teste'))

test('todo jogo tem capa', () => {
  const faltam = jogos.filter((j) => !capas[j] || !existsSync(url(`src/assets/role/${capas[j]}`)))
  assert.deepEqual(faltam, [], `capa ilustrada em src/assets/role (ver scripts/capas.py): ${faltam}`)
})

test('todo jogo tem como jogar, escrito e em cenas', () => {
  assert.deepEqual(jogos.filter((j) => !ROTEIROS[j]), [], 'escreva o roteiro em src/tutorial/roteiros.js')
  for (const [id, r] of Object.entries(ROTEIROS)) {
    assert.ok(r.nome && r.passos.length >= 3, `${id}: pelo menos 3 passos`)
    for (const p of r.passos) assert.ok(p.titulo && p.texto && p.fala && p.cena.length, `${id}: passo incompleto`)
  }
})

test('toda fala do vídeo tem a voz gravada', () => {
  const usados = Object.entries(ROTEIROS).flatMap(([id, r]) => r.passos.map((p) => arquivoDaFala(id, p.fala)))
  assert.deepEqual(usados.filter((a) => !existsSync(url(`public/${a}`))), [], 'rode: npm run narrar')
  assert.equal(readdirSync(url('public/tutorial/')).length, new Set(usados).size, 'sobrou áudio velho: rode npm run narrar')
})
