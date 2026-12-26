import { direcaoDe, DIRECOES, entre, Minigame, prender, separar } from '../base.js'

// Solta o Boi, 1 contra todos: quem está sozinho é o boi e precisa encostar em todo mundo antes do tempo acabar.
export const BOI = { DURACAO: 27000, X: 8, Z: 5, CORPO: .48, BOI: .6, VEL: 4.7, VEL_BOI: 3.45, INVESTE: 10.5 }
const C = BOI

export class SoltaOBoi extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('boi', decisao, { ...opcoes, duracao: C.DURACAO })
    this.grupo = this.participantes.filter(id => id !== this.solo)
    this.grupo.forEach((id, i) => { const r = this.roda(1, i, this.grupo.length); this.bonecos[id] = { ...r, x: r.x * 6.2, z: r.z * 4, vidas: 1, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, foraEm: null, pensaEm: 0 } })
    this.bonecos[this.solo] = { x: 0, z: 0, y: 0, k: 0, rumo: 0, acao: 'parado', vidas: 0, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, alvo: null, pensaEm: 0 }
  }
  livres() { return this.grupo.filter(id => this.bonecos[id].vidas > 0) }
  passo(s) {
    const agora = this.jogado, boi = this.bonecos[this.solo], pressa = .92 + .03 * this.grupo.length
    this.andar(this.solo, s, { vel: C.VEL_BOI * pressa, arranque: { vel: C.INVESTE, ms: 270, recarga: 2900 } })
    // investida que acaba na cerca deixa o boi tonto
    if (this.valendo && this.arrancando(boi) && (Math.abs(boi.x) >= C.X - .1 || Math.abs(boi.z) >= C.Z - .1)) this.tontear(boi, 900, -boi.vx * .25, -boi.vz * .25)
    for (const id of this.grupo) { const b = this.bonecos[id]; if (b.vidas > 0) this.andar(id, s, { vel: C.VEL, arranque: { vel: 10, ms: 230, recarga: 2000 } }); else b.acao = 'triste' }
    separar(this.livres().map(id => this.bonecos[id]), C.CORPO)
    for (const id of [this.solo, ...this.livres()]) { const b = this.bonecos[id]; b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, -C.Z, C.Z) }
    if (this.valendo && agora > 700 && agora >= boi.tontoAte) for (const id of this.livres()) {
      const b = this.bonecos[id]
      if (Math.hypot(b.x - boi.x, b.z - boi.z) < C.BOI + C.CORPO) { b.vidas = 0; b.foraEm = agora; this.tontear(boi, 750) } // ele para e comemora: dá tempo de o resto abrir
    }
  }
  acabou() { return !this.livres().length }
  timeVencedor() { return this.livres().length ? 1 : 0 }
  recado() { const n = this.livres().length; return n === 1 ? 'Só resta 1 livre' : `${n} livres` }
  placar(id) { return id === this.solo ? this.grupo.length - this.livres().length : this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado, boi = this.bonecos[this.solo]
    if (id === this.solo) {
      const livres = this.livres()
      if (agora >= b.pensaEm || !livres.includes(b.alvo)) { b.pensaEm = agora + entre(sorte, 900, 1700); b.alvo = livres.map(o => ({ o, d: Math.hypot(this.bonecos[o].x - b.x, this.bonecos[o].z - b.z) + sorte() * 2 })).sort((p, q) => p.d - q.d)[0]?.o ?? null }
      const v = this.bonecos[b.alvo]
      if (!v) return null
      const d = Math.hypot(v.x - b.x, v.z - b.z)
      return { dir: direcaoDe(v.x - b.x, v.z - b.z), botao: agora >= b.livreEm && d < 3.6 && sorte() < .035 }
    }
    if (b.vidas <= 0) return null
    if (agora >= b.pensaEm) { b.pensaEm = agora + entre(sorte, 500, 1400); b.cochila = sorte() < .07 }
    const dx = b.x - boi.x, dz = b.z - boi.z, d = Math.hypot(dx, dz) || .1
    if (d > 6 || b.cochila) return null
    // testa as oito direções: a melhor afasta do boi sem encurralar na cerca
    let melhor = 0, nota = -Infinity
    for (let i = 1; i <= 8; i++) {
      const x = b.x + DIRECOES[i][0] * 2.2, z = b.z + DIRECOES[i][1] * 2.2
      const fora = Math.max(0, Math.abs(x) - C.X + .8) + Math.max(0, Math.abs(z) - C.Z + .8)
      const n = Math.hypot(x - boi.x, z - boi.z) - fora * 2.4 - (Math.abs(x) / C.X + Math.abs(z) / C.Z) * .5 + (i === b.antes ? .5 : 0)
      if (n > nota) { nota = n; melhor = i }
    }
    b.antes = melhor
    return { dir: melhor, botao: this.arrancando(boi) && d < 3 && sorte() < .12 }
  }
}
