import { hashSalgado } from '../motor/rng.js'
import { CorridaCaranguejo } from './caranguejo.js'
import { Ressaca } from './ressaca/ressaca.js'
import { CorreProQuiosque } from './coco/coco.js'
import { Paredao } from './paredao/paredao.js'
import { Fogueira } from './fogueira/fogueira.js'
import { Tinta } from './tinta/tinta.js'
import { Cadeiras } from './cadeiras/cadeiras.js'
import { Trapiche } from './trapiche/trapiche.js'
import { Mangas } from './mangas/mangas.js'
import { VitoriaRegia } from './vitoria/vitoria.js'
import { CorCerta } from './cores/cores.js'
import { BatataQuente } from './batata/batata.js'
import { Estatua } from './estatua/estatua.js'
import { Ladeira } from './ladeira/ladeira.js'
import { Baloes } from './baloes/baloes.js'
import { Batucada } from './batucada/batucada.js'
import { Pilha } from './pilha/pilha.js'
import { Futebol } from './futebol/futebol.js'
import { CaboDeGuerra } from './cabo/cabo.js'
import { Canhao } from './canhao/canhao.js'
import { SoltaOBoi } from './boi/boi.js'
import { Farol } from './farol/farol.js'

// Para que formatos cada jogo serve e com quanta gente. É só aqui que um jogo novo entra no sorteio.
// tipos: todos (cada um por si), times (equipes iguais), solo (1 contra todos), duelo (dois jogadores).
export const JOGOS = {
  ressaca: { Classe: Ressaca, tipos: ['todos', 'duelo'] },
  coco: { Classe: CorreProQuiosque, tipos: ['todos', 'times', 'duelo'], ate: 4 },
  paredao: { Classe: Paredao, tipos: ['todos', 'times', 'duelo'], ate: 4 },
  fogueira: { Classe: Fogueira, tipos: ['todos', 'duelo'] },
  tinta: { Classe: Tinta, tipos: ['todos', 'times', 'duelo'] },
  cadeiras: { Classe: Cadeiras, tipos: ['todos'] },
  trapiche: { Classe: Trapiche, tipos: ['todos', 'times', 'duelo'] },
  mangas: { Classe: Mangas, tipos: ['todos', 'times', 'duelo'] },
  vitoria: { Classe: VitoriaRegia, tipos: ['todos', 'duelo'] },
  cores: { Classe: CorCerta, tipos: ['todos'] },
  batata: { Classe: BatataQuente, tipos: ['todos', 'times'] },
  estatua: { Classe: Estatua, tipos: ['todos', 'solo'] },
  ladeira: { Classe: Ladeira, tipos: ['todos', 'times', 'duelo'] },
  baloes: { Classe: Baloes, tipos: ['todos', 'times', 'duelo'] },
  batucada: { Classe: Batucada, tipos: ['todos', 'times', 'duelo'] },
  pilha: { Classe: Pilha, tipos: ['todos', 'times', 'duelo'] },
  futebol: { Classe: Futebol, tipos: ['times', 'duelo'] },
  cabo: { Classe: CaboDeGuerra, tipos: ['times', 'duelo'] },
  canhao: { Classe: Canhao, tipos: ['solo'] },
  boi: { Classe: SoltaOBoi, tipos: ['solo'] },
  farol: { Classe: Farol, tipos: ['solo'] },
}
export const SORTEAVEIS = Object.keys(JOGOS)
// O caranguejo continua jogável se for pedido pelo nome, mas não entra no sorteio.
const FORA_DO_SORTEIO = { caranguejo: CorridaCaranguejo }

export const tipoDe = decisao => { const d = decisao?.dados ?? {}; return d.solo ? 'solo' : d.formato === 'times' ? 'times' : d.proposito === 'duelo' ? 'duelo' : 'todos' }
export const servem = (tipo, gente) => SORTEAVEIS.filter(id => JOGOS[id].tipos.includes(tipo) && gente <= (JOGOS[id].ate ?? 8))

// Só depende do estado salvo e do que já saiu: recarregar a TV recomeça o mesmo jogo.
// Prefere o que ainda não apareceu na partida; se todos já saíram, o mais antigo.
export function escolherJogo(estado, decisao, jogados = []) {
  const tipo = tipoDe(decisao), lista = servem(tipo, decisao.dados?.participantes?.length ?? 4)
  const ordem = lista.map(id => ({ id, visto: jogados.lastIndexOf(id), sorte: hashSalgado(estado.semente, `${tipo}:${id}`) + (tipo === 'times' && JOGOS[id].tipos.includes('todos') ? 2 ** 31 : 0) }))
  return ordem.sort((a, b) => a.visto - b.visto || a.sorte - b.sorte)[0].id
}

export function criarMinigame(jogo, decisao, opcoes) {
  const Classe = JOGOS[jogo]?.Classe ?? FORA_DO_SORTEIO[jogo]
  if (!Classe) throw new Error(`minigame desconhecido: ${jogo}`)
  return new Classe(decisao, opcoes)
}
