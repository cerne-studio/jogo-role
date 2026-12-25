import { DIRECOES, entre, Minigame, prender } from '../base.js'

// Paredão na Areia: cada um no seu gol, todos recebem os mesmos chutes.
// Corra para o lado certo e pule nas bolas altas. A bola de ouro vale 3.
export const PAREDAO = {
  DURACAO: 36000, FAIXA: 4.6, ALCANCE: 1.55, VEL: 4.4, PEGA: .74, LINHA: 13,
  PULO_MS: 720, PULO_ALTURA: 1.6, MAO: .5, PREPARO: 650, OURO: 3,
}
const C = PAREDAO

export class Paredao extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('paredao', decisao, { ...opcoes, duracao: C.DURACAO })
    const n = this.participantes.length
    this.participantes.forEach((id, i) => {
      this.bonecos[id] = { faixa: (i - (n - 1) / 2) * C.FAIXA, x: 0, z: 0, y: 0, k: 0, rumo: 0, acao: 'parado', puloEm: null, livreEm: 0, comemoraAte: 0, tristeAte: 0, defesas: 0, mira: null }
    })
    this.chutes = this.sortearChutes()
    this.vistos = 0
  }

  // A lista inteira sai da semente: é igual para todos e não depende de quem joga.
  sortearChutes() {
    const lista = [], s = this.sorte
    let quando = 700, antes = 0
    while (quando < C.DURACAO - 2200) {
      const t = quando / C.DURACAO, voo = 1050 - t * 330
      let x = entre(s, -C.ALCANCE, C.ALCANCE)
      if (Math.abs(x - antes) < .7) x = antes > 0 ? x - 1.3 : x + 1.3
      x = prender(x, -C.ALCANCE, C.ALCANCE); antes = x
      const curva = t > .25 && s() < .45 ? (s() < .5 ? -1 : 1) * entre(s, .8, 1.7) : 0
      lista.push({ id: lista.length, sai: quando + C.PREPARO, chega: quando + C.PREPARO + voo, x, curva, alta: lista.length > 1 && s() < .42, ouro: lista.length % 6 === 5, destino: {} })
      quando += (2100 - t * 900) * entre(s, .92, 1.08)
    }
    return lista
  }

  // Onde está a bola dentro da faixa. k 0..1 no voo; depois de 1 ela segue para a rede.
  bola(chute, agora = this.jogado) {
    const k = (agora - chute.sai) / (chute.chega - chute.sai)
    const j = prender(k, 0, 1)
    return { k, x: chute.x * j + chute.curva * 4 * j * (1 - j), y: chute.alta ? .35 + 1.75 * Math.sin(j * Math.PI * .62) : .35 + .5 * Math.sin(j * Math.PI), z: C.LINHA * (1 - Math.max(0, k)) }
  }

  passo(s) {
    const agora = this.jogado
    for (const id of this.participantes) {
      const b = this.bonecos[id], dx = DIRECOES[this.entradas[id].dir][0]
      if (b.puloEm === null && agora >= b.livreEm && this.apertou(id)) { this.gastarAperto(id); b.puloEm = agora }
      b.k = 0; b.y = 0
      if (b.puloEm !== null) {
        b.k = (agora - b.puloEm) / C.PULO_MS
        if (b.k >= 1) { b.k = 0; b.puloEm = null; b.livreEm = agora + 100 } else b.y = C.PULO_ALTURA * 4 * b.k * (1 - b.k)
      }
      // diagonal conta como lado inteiro: o direcional do celular não precisa ser exato
      const lado = Math.sign(dx)
      b.x = prender(b.x + lado * C.VEL * s, -C.ALCANCE - .2, C.ALCANCE + .2)
      b.rumo = lado ? lado * 1.1 : 0
      b.acao = b.puloEm !== null ? 'saltar' : lado ? 'andar' : agora < b.comemoraAte ? 'comemorar' : agora < b.tristeAte ? 'triste' : 'parado'
    }
    if (!this.valendo) return
    while (this.vistos < this.chutes.length && agora >= this.chutes[this.vistos].chega) {
      const c = this.chutes[this.vistos++]
      for (const id of this.participantes) {
        const b = this.bonecos[id]
        const pegou = Math.abs(b.x - c.x) <= C.PEGA && (c.alta ? b.y > C.MAO : b.y <= C.MAO + .35)
        c.destino[id] = pegou ? 'defesa' : 'gol'
        if (pegou) { b.defesas++; this.scores[id] += c.ouro ? C.OURO : 1; b.comemoraAte = agora + 520 } else b.tristeAte = agora + 520
      }
    }
  }

  acabou() { return this.vistos >= this.chutes.length }
  get falta() { return Math.max(0, (this.chutes.at(-1)?.chega ?? 0) - this.jogado) }
  placar(id) { return this.scores[id] }

  pensar(id, sorte) {
    const b = this.bonecos[id], c = this.chutes[this.vistos], agora = this.jogado
    if (!c || agora < c.sai) return null
    if (b.mira?.id !== c.id) {
      const erra = sorte() < .2 + (c.curva ? .1 : 0)
      b.mira = { id: c.id, x: c.x + (erra ? (sorte() < .5 ? -1 : 1) * entre(sorte, .9, 1.4) : entre(sorte, -.4, .4)), reage: c.sai + entre(sorte, 180, 420), pula: c.chega - entre(sorte, 240, 480), esquece: sorte() < .12 }
    }
    if (agora < b.mira.reage) return null
    const d = b.mira.x - b.x
    return { dir: Math.abs(d) < .12 ? 0 : d > 0 ? 3 : 7, botao: c.alta && !b.mira.esquece && agora >= b.mira.pula && b.puloEm === null }
  }
}
