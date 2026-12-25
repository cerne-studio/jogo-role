import { PalcoParty } from '../cena/PalcoParty.js'
import { montarCoco } from './coco/cena.js'
import { montarParedao } from './paredao/cena.js'
import { montarRessaca } from './ressaca/cena.js'

export const CENAS = { ressaca: montarRessaca, coco: montarCoco, paredao: montarParedao }

// O palco do tabuleiro, mais as arenas: quando a prova da rodada tem cena própria,
// ela toma a tela; no resto do tempo o tabuleiro segue como sempre.
export class PalcoMinigames extends PalcoParty {
  constructor(canvas) { super(canvas); this.arenas = {}; this.naArena = false }

  quadro(h, dt) {
    if (CENAS[h?.corrida?.jogo] || CENAS[this.prova?.jogo]) {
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
