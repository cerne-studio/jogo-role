import { PalcoParty } from '../cena/PalcoParty.js'
import { montarCoco } from './coco/cena.js'
import { montarParedao } from './paredao/cena.js'
import { montarRessaca } from './ressaca/cena.js'
import { montarFogueira } from './fogueira/cena.js'
import { montarTinta } from './tinta/cena.js'
import { montarCadeiras } from './cadeiras/cena.js'
import { montarTrapiche } from './trapiche/cena.js'
import { montarMangas } from './mangas/cena.js'
import { montarVitoria } from './vitoria/cena.js'
import { montarCores } from './cores/cena.js'
import { montarBatata } from './batata/cena.js'
import { montarEstatua } from './estatua/cena.js'
import { montarLadeira } from './ladeira/cena.js'
import { montarBaloes } from './baloes/cena.js'
import { montarBatucada } from './batucada/cena.js'
import { montarPilha } from './pilha/cena.js'
import { montarFutebol } from './futebol/cena.js'
import { montarCabo } from './cabo/cena.js'
import { montarCanhao } from './canhao/cena.js'
import { montarBoi } from './boi/cena.js'
import { montarFarol } from './farol/cena.js'

export const CENAS = {
  ressaca: montarRessaca, coco: montarCoco, paredao: montarParedao, fogueira: montarFogueira, tinta: montarTinta, cadeiras: montarCadeiras,
  trapiche: montarTrapiche, mangas: montarMangas, vitoria: montarVitoria, cores: montarCores, batata: montarBatata, estatua: montarEstatua,
  ladeira: montarLadeira, baloes: montarBaloes, batucada: montarBatucada, pilha: montarPilha, futebol: montarFutebol, cabo: montarCabo,
  canhao: montarCanhao, boi: montarBoi, farol: montarFarol,
}

// O palco do tabuleiro, mais as arenas: quando a prova da rodada tem cena própria,
// ela toma a tela; no resto do tempo o tabuleiro segue como sempre.
export class PalcoMinigames extends PalcoParty {
  constructor(canvas) { super(canvas); this.arenas = {}; this.naArena = false }

  quadro(h, dt) {
    if (CENAS[h?.corrida?.jogo] || CENAS[this.prova?.jogo]) {
      this.prepararMapa(h.estadoExibido())
      const pres = this.momento(h), vista = this.vista(h, pres)
      const segurar = this.segurar, prova = this.provaVisivel(h, pres, vista.evento, dt)
      if (CENAS[prova?.jogo]) {
        this.emProva = prova; this.tempo += dt / 1000
        return this.mostrarArena(prova, dt)
      }
      this.segurar = segurar // o super conta este quadro
    }
    if (this.naArena) { this.naArena = false; this.camera.cortar() }
    super.quadro(h, dt)
  }

  mostrarArena(jogo, dt) {
    const arena = this.arenas[jogo.jogo] ??= CENAS[jogo.jogo]()
    arena.cena.environment ??= this.ambiente.texture
    this.naArena = true
    this.configurarTabuleiro()
    arena.atualizar(jogo, this.tempo, dt)
    arena.enquadrar(this.cam, jogo)
    this.r.render(arena.cena, this.cam)
  }

  dispose() {
    for (const a of Object.values(this.arenas)) a.dispose()
    this.arenas = {}
    super.dispose()
  }
}
