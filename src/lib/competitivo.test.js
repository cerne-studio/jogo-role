// A regra do competitivo, cobrada por teste. Se falhar, o jogo novo não está ligado ao ranking.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { COMPETITIVO } from './competitivo.registro.js'
import { NOMES } from './jogosHistorico.js'

const ler = (c) => readFileSync(new URL(`../../${c}`, import.meta.url), 'utf8')
const daHome = [...ler('src/components/Home.jsx').matchAll(/\{ id: '([^']+)',[^\n]*?secao: '(\w+)'/g)].map(([, id, secao]) => ({ id, secao }))
const migracoes = readdirSync(new URL('../../db/', import.meta.url)).filter((a) => /^\d+.*\.sql$/.test(a)).sort().map((a) => ler(`db/${a}`)).join('\n')
const permitidos = [...migracoes.matchAll(/add constraint historico_partidas_jogo_check\s+check \(jogo in \(([^)]*)\)/g)].at(-1)?.[1] ?? ''

test('a Home foi lida', () => assert.ok(daHome.length > 20, 'o formato da lista de jogos mudou: ajuste este teste'))

test('todo jogo da Home está no registro do competitivo', () => {
  const faltam = daHome.filter((j) => !COMPETITIVO[j.id]).map((j) => j.id)
  assert.deepEqual(faltam, [], `registre em src/lib/competitivo.registro.js: ${faltam}`)
})

test('jogo de vários celulares não pode ficar fora', () => {
  assert.deepEqual(daHome.filter((j) => j.secao === 'celulares' && COMPETITIVO[j.id]?.via === 'fora').map((j) => j.id), [])
})

test('jogo de um celular só aponta para a versão online que conta', () => {
  for (const j of daHome.filter((x) => x.secao === 'passa')) {
    const online = COMPETITIVO[j.id]?.online
    assert.ok(online && COMPETITIVO[online] && COMPETITIVO[online].via !== 'fora', `${j.id} precisa de versão online no competitivo`)
  }
})

test('o banco aceita cada jogo e a tela de histórico sabe o nome dele', () => {
  for (const [jogo, r] of Object.entries(COMPETITIVO)) {
    if (r.via === 'fora') continue
    assert.ok(permitidos.includes(`'${r.id}'`), `${jogo}: falta '${r.id}' no historico_partidas_jogo_check (nova migração em db/)`)
    assert.ok(NOMES[r.id], `${jogo}: falta o nome em src/lib/jogosHistorico.js`)
  }
})

test('jogo comandado por uma tela abre, inscreve e encerra a partida', () => {
  for (const [jogo, r] of Object.entries(COMPETITIVO)) {
    if (r.via !== 'local') continue
    const codigo = r.arquivos.map(ler).join('\n')
    for (const nome of ['abrirPartida', 'inscrever', 'encerrarPartida']) assert.ok(codigo.includes(nome), `${jogo}: ${r.arquivos} não usa ${nome}`)
  }
})
