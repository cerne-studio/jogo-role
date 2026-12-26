import { direcaoDe, DIRECOES, entre, Minigame, prender, separar } from '../base.js'

// Canhão do Forte, 1 contra todos: quem está sozinho atira do muro; os outros precisam aguentar até o fim.
export const CANHAO = { DURACAO: 34000, X: 8, FUNDO: 5.6, FRENTE: -1.6, MURO: -6.4, CORPO: .48, VEL: 4.7, VEL_CANHAO: 6.4, BALA: 9.6, RAIO_BALA: .7, VIDAS: 1 }
const C = CANHAO

export class Canhao extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('canhao', decisao, { ...opcoes, duracao: C.DURACAO })
    this.grupo = this.participantes.filter(id => id !== this.solo)
    const n = this.grupo.length
    this.recarga = 600 - n * 24
    this.grupo.forEach((id, i) => { this.bonecos[id] = { x: (i - (n - 1) / 2) * Math.min(3, 14 / n), z: 3, y: 0, k: 0, rumo: Math.PI, acao: 'parado', vidas: C.VIDAS, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, foraEm: null, foge: null } })
    this.bonecos[this.solo] = { x: 0, z: C.MURO, y: 0, k: 0, rumo: 0, acao: 'parado', livreEm: 0, tiroEm: -9999, alvo: null, pensaEm: 0, vidas: 0 }
    this.balas = []; this.contador = 0; this.acertos = 0
  }
  passo(s) {
    const agora = this.jogado, c = this.bonecos[this.solo], dx = DIRECOES[this.entradas[this.solo].dir][0], lado = Math.sign(dx)
    c.x = prender(c.x + lado * C.VEL_CANHAO * s, -C.X, C.X); c.acao = lado ? 'andar' : 'parado'; c.rumo = 0
    if (this.valendo && agora >= c.livreEm && this.apertou(this.solo)) {
      this.gastarAperto(this.solo); c.livreEm = agora + this.recarga * (1 - .25 * agora / C.DURACAO); c.tiroEm = agora
      this.balas.push({ id: ++this.contador, x: c.x, z: C.MURO + 1, vx: lado * 2.2 }) // andar enquanto atira dá efeito
    }
    for (const id of this.grupo) { const b = this.bonecos[id]; if (b.vidas > 0) this.andar(id, s, { vel: C.VEL, arranque: { vel: 10, ms: 230, recarga: 1500 } }); else b.acao = 'triste' }
    const vivos = this.grupo.filter(id => this.bonecos[id].vidas > 0)
    separar(vivos.map(id => this.bonecos[id]), C.CORPO)
    for (const id of vivos) { const b = this.bonecos[id]; b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, C.FRENTE, C.FUNDO) }
    for (const q of this.balas) {
      q.z += C.BALA * s; q.x += q.vx * s
      if (this.valendo) for (const id of vivos) {
        const b = this.bonecos[id]
        if (b.vidas <= 0 || agora < b.tontoAte + 900 || Math.hypot(b.x - q.x, b.z - q.z) > C.RAIO_BALA + C.CORPO) continue
        b.vidas--; this.acertos++; this.tontear(b, 500, q.vx, 7); q.z = 99
        if (!b.vidas) b.foraEm = agora
        break
      }
    }
    this.balas = this.balas.filter(q => q.z < C.FUNDO + 2)
  }
  de_pe() { return this.grupo.filter(id => this.bonecos[id].vidas > 0).length }
  acabou() { return !this.de_pe() }
  timeVencedor() { return this.de_pe() ? 1 : 0 }
  recado() { const n = this.de_pe(); return n === 1 ? 'Só resta 1 de pé' : `${n} de pé` }
  placar(id) { return id === this.solo ? this.acertos : this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (id === this.solo) {
      const vivos = this.grupo.filter(o => this.bonecos[o].vidas > 0)
      if (agora >= b.pensaEm || !vivos.includes(b.alvo)) { b.pensaEm = agora + entre(sorte, 700, 1500); b.alvo = vivos[Math.floor(sorte() * vivos.length)] ?? null; b.erro = entre(sorte, -1.1, 1.1) }
      const v = this.bonecos[b.alvo]
      if (!v) return null
      const d = v.x + b.erro - b.x
      return { dir: Math.abs(d) < .3 ? 0 : d > 0 ? 3 : 7, botao: agora >= b.livreEm && Math.abs(d) < .9 && sorte() < .15 }
    }
    if (b.vidas <= 0) return null
    const vem = this.balas.filter(q => q.z < b.z + .3).map(q => ({ q, t: (b.z - q.z) / C.BALA })).map(p => ({ ...p, x: p.q.x + p.q.vx * p.t })).filter(p => p.t < .85 && Math.abs(p.x - b.x) < 1.5).sort((p, q) => p.t - q.t)[0]
    if (!vem) { b.foge = null; return { dir: Math.abs(b.x) > 5.5 ? direcaoDe(-b.x, 0) : b.z < 2 ? 5 : 0 } }
    if (b.foge?.id !== vem.q.id) b.foge = { id: vem.q.id, em: agora + entre(sorte, 60, 430), lado: Math.abs(b.x) > 6.4 ? -Math.sign(b.x) : Math.sign(b.x - vem.x) || 1 }
    return agora < b.foge.em ? null : { dir: b.foge.lado > 0 ? 3 : 7, botao: vem.t < .3 && sorte() < .1 }
  }
}
