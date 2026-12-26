// Lê docs/REGIOES.md e grava as peças do mapa em src/components/party/cena/cenario/brasil-pecas.js.
// Uso: node scripts/gerar-brasil-party.mjs   (rode de novo se o documento mudar)
import fs from 'node:fs'

const md = fs.readFileSync(new URL('../docs/REGIOES.md', import.meta.url), 'utf8').replace(/\r/g, '').replace(/−/g, '-')
const REGIAO = { 'São Paulo': 'sp', Rio: 'rio', Nordeste: 'nordeste', Amazônia: 'amazonia', Brasília: 'brasilia', Sul: 'sul' }
const ESPECIE = { Coqueiro: 'coqueiro', 'Árvore de copa larga': 'copa', 'Árvore redonda': 'redonda', Araucária: 'araucaria', Mandacaru: 'mandacaru', 'Arbusto florido': 'arbusto', Jangada: 'jangada', Capivara: 'capivara', Ave: 'ave', 'Vitória-régia': 'vitoria' }
const secoes = md.split(/^## /m).slice(1)
const nums = t => [...t.matchAll(/\(([-\d.]+), ([-\d.]+)(?:, ([-\d.]+))?\)/g)].map(m => m.slice(1).filter(v => v !== undefined).map(Number))
const marcos = [], moveis = [], repetidos = [], moldes = {}
for (const s of secoes) {
  const titulo = s.split('\n')[0].replace(/^\d+\. /, ''), regiao = REGIAO[titulo]
  if (regiao) {
    for (const m of s.matchAll(/^(.+?) em \(([^)]+)\)(?:, altura[^\n]*|, \d+ triângulos[^\n]*)?\n\n```\n([\s\S]*?)```/gm)) {
      const [, nome, onde, pecas] = m, p = onde.split(',').map(Number), movel = s.indexOf('Peças móveis') >= 0 && m.index > s.indexOf('Peças móveis') || (s.indexOf('Veículo do evento') >= 0 && m.index > s.indexOf('Veículo do evento'))
      ;(movel ? moveis : marcos).push({ regiao, nome: nome.replace(/^Metrô sobre a ponte$/, 'Metrô'), onde: p.length === 3 ? p : [p[0], 0, p[1]], pecas: pecas.trim().split('\n') })
    }
    // "Metrô sobre a ponte em (...)" traz texto depois do ponto: o padrão acima já corta no fim da linha
    for (const l of s.matchAll(/^\| ([^|]+) \| \d+ \| ([\d.]+) \| (.+) \|$/gm)) {
      const especie = ESPECIE[l[1].trim()]; if (!especie) continue
      for (const parte of l[3].split('<br>')) { const cor = parte.match(/^(#\w{6}):/)?.[1] ?? '#ffffff'; repetidos.push({ especie, escala: Number(l[2]), cor, em: nums(parte) }) }
    }
  }
  if (titulo.startsWith('Espécies')) for (const m of s.matchAll(/^([^\n:]+): \d+ triângulos[^\n]*\n\n```\n([\s\S]*?)```/gm)) if (ESPECIE[m[1]]) moldes[ESPECIE[m[1]]] = m[2].trim().split('\n')
}
const contorno = md.match(/Contorno da ilha[^\n]*\n\n```\n([\s\S]*?)```/)[1].trim().split(/\s+/).map(p => p.split(',').map(Number))
const rio = [...md.match(/Rio amazônico:[^\n]*/)[0].matchAll(/\((-?[\d.]+), (-?[\d.]+)\)/g)].map(m => [Number(m[1]), Number(m[2])])
const js = v => JSON.stringify(v, null, 0)
const linhas = l => '[\n' + l.map(x => '  ' + js(x)).join(',\n') + ',\n]'
fs.writeFileSync(new URL('../src/components/party/cena/cenario/brasil-pecas.js', import.meta.url), `// GERADO por scripts/gerar-brasil-party.mjs a partir de docs/REGIOES.md. Mude o documento e gere de novo.
export const CONTORNO = ${js(contorno)}
export const RIO = ${js(rio)}
export const MARCOS = ${linhas(marcos)}
export const MOVEIS = ${linhas(moveis)}
export const REPETIDOS = ${linhas(repetidos)}
export const MOLDES = {\n${Object.entries(moldes).map(([k, v]) => `  ${k}: ${js(v)},`).join('\n')}\n}
`)
console.log('marcos', marcos.map(m => m.nome).join(', ')); console.log('móveis', moveis.map(m => m.nome).join(', ')); console.log('repetidos', repetidos.length, repetidos.reduce((n, r) => n + r.em.length, 0), 'moldes', Object.keys(moldes).join(' '), 'contorno', contorno.length, 'rio', rio.length)
