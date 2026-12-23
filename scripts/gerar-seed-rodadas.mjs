// Gera db/036_seed_rodadas.sql a partir dos bancos de src/data. Rodar: node scripts/gerar-seed-rodadas.mjs
import { writeFileSync } from 'node:fs'
import { mimicaBank } from '../src/data/mimicaBank.js'
import { tabuBank } from '../src/data/tabuBank.js'
import { personagensBank } from '../src/data/personagensBank.js'
import { notaBank } from '../src/data/notaBank.js'

const aspas = (texto) => `'${texto.replaceAll("'", "''")}'`

const linhas = []
const vistas = new Set()
function juntar(jogo, banco, montar) {
  for (const [categoria, cartas] of Object.entries(banco)) {
    for (const carta of cartas) {
      const conteudo = montar(carta)
      const chave = `${jogo}|${categoria}|${conteudo.palavra}`
      if (vistas.has(chave)) continue
      vistas.add(chave)
      linhas.push(`  (${aspas(jogo)}, ${aspas(categoria)}, ${aspas(JSON.stringify(conteudo))}::jsonb)`)
    }
  }
}
juntar('mimica', mimicaBank, (palavra) => ({ palavra }))
juntar('tabu', tabuBank, ({ palavra, proibidas }) => ({ palavra, proibidas }))

juntar('quemsoueu', { '': personagensBank }, (palavra) => ({ palavra }))
juntar('nota', { '': notaBank }, ({ tema, zero, dez }) => ({ palavra: tema, zero, dez }))

const sql = `-- GERADO por scripts/gerar-seed-rodadas.mjs a partir de src/data. Não editar à mão.
delete from rodada_itens where jogo in ('mimica', 'tabu', 'quemsoueu', 'nota');
insert into rodada_itens (jogo, categoria, conteudo) values
${linhas.join(',\n')}
on conflict do nothing;
`
writeFileSync(new URL('../db/036_seed_rodadas.sql', import.meta.url), sql)
console.log(`${linhas.length} cartas`)
