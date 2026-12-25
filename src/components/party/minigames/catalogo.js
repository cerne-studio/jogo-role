import { hashSalgado } from '../motor/rng.js'
import { CorridaCaranguejo } from './caranguejo.js'
import { Ressaca } from './ressaca/ressaca.js'
import { CorreProQuiosque } from './coco/coco.js'
import { Paredao } from './paredao/paredao.js'

const CLASSES = { caranguejo: CorridaCaranguejo, ressaca: Ressaca, coco: CorreProQuiosque, paredao: Paredao }
// O caranguejo continua jogável se for pedido pelo nome, mas não entra no sorteio.
export const SORTEAVEIS = ['ressaca', 'coco', 'paredao']

const ORDENS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]

// Só depende do estado salvo: recarregar a TV recomeça o mesmo jogo.
// Rodadas alternam os três; a ordem inicial e o duelo nunca repetem o da rodada atual.
export function escolherJogo(estado, decisao) {
  const ordem = ORDENS[hashSalgado(estado.semente, 'minigames') % ORDENS.length].map(i => SORTEAVEIS[i])
  const rodada = estado.rodada || 1
  if (decisao.dados?.proposito === 'ordem') return ordem[0]
  if (decisao.dados?.proposito === 'duelo') return ordem[(rodada + 1 + hashSalgado(estado.semente, `duelo:${decisao.id}`) % 2) % ordem.length]
  return ordem[rodada % ordem.length]
}

export function criarMinigame(jogo, decisao, opcoes) {
  const Classe = CLASSES[jogo]
  if (!Classe) throw new Error(`minigame desconhecido: ${jogo}`)
  return new Classe(decisao, opcoes)
}
