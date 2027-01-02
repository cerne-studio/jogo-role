// Marujo de mentirinha, para testar ou completar a mesa. Só usa o que um jogador veria:
// a própria mão, o valor da mesa e quantas cartas o anterior baixou.
import * as motor from './motor.js'

export const NOMES_BOT = ['Bot Zé', 'Bot Nina', 'Bot Chico', 'Bot Lola', 'Bot Tonho', 'Bot Juca', 'Bot Dora']

export function decidir(e, id, sorte = Math.random) {
  if (motor.obrigadoADuvidar(e)) return { t: 'duvidar' }
  const eu = e.jogadores.find((j) => j.id === id)
  const serve = (c) => c === e.mesa || c === motor.CORINGA
  if (e.ultima) {
    const noBaralho = motor.baralho(e.jogadores.length).filter(serve).length
    const podeHaver = noBaralho - eu.mao.filter(serve).length
    const acusado = e.jogadores.find((j) => j.id === e.ultima.de)
    const chance = e.ultima.cartas.length > podeHaver ? 1 : 0.08 + 0.13 * (e.ultima.cartas.length - 1) + (acusado.mao.length ? 0 : 0.25)
    if (sorte() < chance) return { t: 'duvidar' }
  }
  const boas = [], ruins = []
  eu.mao.forEach((c, i) => (serve(c) ? boas : ruins).push(i))
  const mentir = !boas.length || (ruins.length > 0 && sorte() < 0.22)
  const monte = mentir ? ruins : boas
  const quantas = 1 + Math.floor(sorte() * Math.min(mentir ? 2 : motor.MAX_POR_JOGADA, monte.length))
  return { t: 'jogar', cartas: monte.slice(0, quantas) }
}
