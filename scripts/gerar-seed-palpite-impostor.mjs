// Gera db/032_seed_palpite_impostor.sql a partir dos bancos do app (src/data/palpiteBank.js e wordBank.js).
// Uso: node scripts/gerar-seed-palpite-impostor.mjs   (rode de novo quando mudar os bancos; o seed atualiza)
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { palpiteBank } from '../src/data/palpiteBank.js'
import { wordBank } from '../src/data/wordBank.js'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const q = (s) => `'${String(s).replace(/'/g, "''")}'`

const perguntas = []
for (const [categoria, lista] of Object.entries(palpiteBank)) {
  for (const p of lista) perguntas.push({ categoria, ...p })
}
const palavras = wordBank.map((w) => ({ categoria: w.categoria, base: w.base, impostor: w.impostor }))

const erros = []
perguntas.forEach((p, i) => {
  if (!Number.isFinite(p.resposta)) erros.push(`pergunta ${i}: resposta inválida`)
})
if (new Set(perguntas.map((p) => p.pergunta)).size !== perguntas.length) erros.push('perguntas repetidas')
palavras.forEach((w, i) => {
  if (!w.base || !w.impostor || w.base.toLowerCase() === w.impostor.toLowerCase()) erros.push(`palavra ${i}: par inválido`)
})
if (erros.length) {
  console.error(erros.join('\n'))
  process.exit(1)
}

const sql = `-- Seed do Palpite (${perguntas.length} perguntas) e do Impostor (${palavras.length} pares de palavras).
-- Gerado por scripts/gerar-seed-palpite-impostor.mjs. Rode depois de db/031_palpite_impostor.sql. Pode rodar de novo.

insert into palpite_perguntas (id, categoria, pergunta, resposta, unidade) values
${perguntas.map((p, i) => `  (${i + 1}, ${q(p.categoria)}, ${q(p.pergunta)}, ${p.resposta}, ${q(p.unidade)})`).join(',\n')}
on conflict (id) do update set categoria = excluded.categoria, pergunta = excluded.pergunta, resposta = excluded.resposta, unidade = excluded.unidade;

insert into impostor_palavras (id, categoria, base, impostor) values
${palavras.map((w, i) => `  (${i + 1}, ${q(w.categoria)}, ${q(w.base)}, ${q(w.impostor)})`).join(',\n')}
on conflict (id) do update set categoria = excluded.categoria, base = excluded.base, impostor = excluded.impostor;
`
writeFileSync(join(raiz, 'db/032_seed_palpite_impostor.sql'), sql)
console.log('perguntas:', perguntas.length, 'pares:', palavras.length)
