import { sortearJusto } from '../src/lib/aleatorio.js'

const [partidasArg, jogadoresArg, escolhidosArg, rodadasArg] = process.argv.slice(2)
const partidas = Number(partidasArg || 20_000)
const totalJogadores = Number(jogadoresArg || 4)
const escolhidosPorRodada = Number(escolhidosArg || 1)
const rodadas = Number(rodadasArg || 10)

if (![partidas, totalJogadores, escolhidosPorRodada, rodadas].every(Number.isInteger)
  || partidas <= 0 || totalJogadores < 2 || escolhidosPorRodada < 1
  || escolhidosPorRodada >= totalJogadores || rodadas < 1) {
  console.error('Uso: node scripts/simula-sorteios.mjs [partidas] [jogadores] [escolhidos] [rodadas]')
  process.exit(1)
}

const jogadores = Array.from({ length: totalJogadores }, (_, indice) => `Jogador ${indice + 1}`)
const escolhasPorPosicao = Array(totalJogadores).fill(0)
let partidasComAlguemSemSair = 0
let somaDiferencaMaxMin = 0

for (let partida = 0; partida < partidas; partida += 1) {
  const memoria = {}
  const vezes = Array(totalJogadores).fill(0)
  for (let rodada = 0; rodada < rodadas; rodada += 1) {
    const sorteados = sortearJusto(jogadores, escolhidosPorRodada, {
      chave: 'simulacao',
      memoria,
    })
    sorteados.forEach((nome) => {
      const indice = jogadores.indexOf(nome)
      vezes[indice] += 1
      escolhasPorPosicao[indice] += 1
    })
  }
  if (vezes.some((vezesDoJogador) => vezesDoJogador === 0)) partidasComAlguemSemSair += 1
  somaDiferencaMaxMin += Math.max(...vezes) - Math.min(...vezes)
}

const totalSorteios = partidas * rodadas
const cotaEsperada = (escolhidosPorRodada / totalJogadores) * 100
const cotas = escolhasPorPosicao.map((escolhas) => (escolhas / totalSorteios) * 100)
const semSair = (partidasComAlguemSemSair / partidas) * 100
const diferencaMedia = somaDiferencaMaxMin / partidas
const diferencaDeCota = Math.max(...cotas.map((cota) => Math.abs(cota - cotaEsperada)))

console.log(`${partidas} partidas · ${totalJogadores} jogadores · ${escolhidosPorRodada} sorteado(s) · ${rodadas} rodadas`)
console.log(`Alguém sem sair: ${semSair.toFixed(2)}% (${partidasComAlguemSemSair}/${partidas})`)
console.log(`Diferença média entre máximo e mínimo: ${diferencaMedia.toFixed(2)}`)
console.log(`Cota esperada: ${cotaEsperada.toFixed(2)}%`)
console.log(`Por posição: ${cotas.map((cota, indice) => `${indice + 1}: ${cota.toFixed(2)}%`).join(' · ')}`)
console.log(`Maior desvio de posição: ${diferencaDeCota.toFixed(2)} ponto(s) percentual(is)`)

// O limite de "nunca saiu" só vale pro cenário de 10 rodadas.
if ((rodadas === 10 && semSair >= 0.5) || diferencaDeCota > 1) process.exitCode = 1
