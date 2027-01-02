// Grava a voz dos tutoriais (pt-BR). Precisa de: pip install edge-tts. Só grava o que falta e apaga o que sobrou.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ROTEIROS } from '../src/tutorial/roteiros.js'
import { arquivoDaFala } from '../src/tutorial/audio.js'

const publico = fileURLToPath(new URL('../public/', import.meta.url))
const VOZ = 'pt-BR-FranciscaNeural'
mkdirSync(`${publico}tutorial`, { recursive: true })
const usados = new Set()
for (const [jogo, { passos }] of Object.entries(ROTEIROS)) {
  for (const { fala } of passos) {
    const arquivo = arquivoDaFala(jogo, fala)
    usados.add(arquivo.split('/')[1])
    if (existsSync(publico + arquivo)) continue
    execFileSync('python', ['-m', 'edge_tts', '--voice', VOZ, '--rate=+6%', '--text', fala, '--write-media', publico + arquivo], { stdio: ['ignore', 'ignore', 'inherit'] })
    console.log('gravado', arquivo)
  }
}
for (const a of readdirSync(`${publico}tutorial`)) if (!usados.has(a)) { rmSync(`${publico}tutorial/${a}`); console.log('apagado', a) }
console.log(usados.size, 'falas')
