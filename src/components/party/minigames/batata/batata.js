import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Batata Quente: encoste em alguém para passar. Quem estiver com ela na explosão perde uma vida.
export const BATATA = { DURACAO: 45000, VIDAS: 2, X: 7.4, Z: 4.8, CORPO: .5, VEL: 4.7, VEL_QUENTE: 5.5, TROCA: 650 }
const C = BATATA

export class BatataQuente extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('batata', decisao, { ...opcoes, duracao: C.DURACAO })
    this.participantes.forEach((id, i) => { const r = this.roda(1, i); this.bonecos[id] = { ...r, x: r.x * 5, z: r.z * 3.4, vidas: C.VIDAS, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, foraEm: null, pensaEm: 0, alvo: null } })
    this.batatas = []; this.explodiu = null; this.acender(0)
  }
  acender(em) {
    const vivos = this.vivos(), n = vivos.length > 6 ? 3 : vivos.length > 4 ? 2 : 1, fila = [...vivos]
    this.batatas = Array.from({ length: n }, () => ({ dono: fila.splice(Math.floor(this.sorte() * fila.length), 1)[0], trocaEm: em + 500 }))
    this.acesaEm = em; this.explodeEm = em + entre(this.sorte, 4200, 6800)
  }
  com(id) { return this.batatas.find(b => b.dono === id) }
  passo(s) {
    const agora = this.jogado
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      if (b.vidas <= 0) { b.acao = 'triste'; continue }
      this.andar(id, s, { vel: this.com(id) ? C.VEL_QUENTE : C.VEL, arranque: { vel: 9.5, ms: 230, recarga: 1700 } })
    }
    const vivos = this.vivos()
    separar(vivos.map(id => this.bonecos[id]), C.CORPO)
    for (const id of vivos) { const b = this.bonecos[id]; b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, -C.Z, C.Z) }
    if (!this.valendo) return
    for (const q of this.batatas) {
      const d = this.bonecos[q.dono]; d.extra = (d.extra ?? 0) - s * 1000 // segurar a batata pesa no desempate
      if (agora < q.trocaEm) continue
      const a = this.bonecos[q.dono], para = vivos.find(o => o !== q.dono && !this.com(o) && !this.parceiros(o, q.dono) && Math.hypot(this.bonecos[o].x - a.x, this.bonecos[o].z - a.z) < C.CORPO * 2 + .2)
      if (para) { q.dono = para; q.trocaEm = agora + C.TROCA; this.tontear(this.bonecos[para], 260) }
    }
    if (agora >= this.explodeEm) {
      this.explodiu = { em: agora, onde: this.batatas.map(q => ({ x: this.bonecos[q.dono].x, z: this.bonecos[q.dono].z })) }
      for (const q of this.batatas) { this.tirarVida(q.dono); this.tontear(this.bonecos[q.dono], 900) }
      if (!this.sobrouUm()) this.acender(agora + 900)
      else this.batatas = []
    }
    this.pontuarVidas()
  }
  acabou() { return this.sobrouUm() }
  placar(id) { return this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (b.vidas <= 0) return null
    const quente = this.com(id), rivais = this.vivos().filter(o => o !== id && !this.parceiros(id, o))
    if (quente) {
      if (!b.alvo || agora >= b.pensaEm || !rivais.includes(b.alvo)) { b.pensaEm = agora + entre(sorte, 500, 1100); b.alvo = rivais.map(o => ({ o, d: Math.hypot(this.bonecos[o].x - b.x, this.bonecos[o].z - b.z) + sorte() * 2 })).sort((p, q) => p.d - q.d)[0]?.o }
      const v = this.bonecos[b.alvo]
      return v ? { dir: direcaoDe(v.x - b.x, v.z - b.z), botao: Math.hypot(v.x - b.x, v.z - b.z) < 3 && sorte() < .05 } : null
    }
    const perigo = this.batatas.map(q => this.bonecos[q.dono]).filter(Boolean).map(v => ({ v, d: Math.hypot(v.x - b.x, v.z - b.z) })).sort((p, q) => p.d - q.d)[0]
    if (!perigo || perigo.d > 4.2) { const r = Math.hypot(b.x, b.z); return { dir: r > 3 && sorte() < .5 ? direcaoDe(-b.x, -b.z) : 0 } }
    // foge do dono sem se encurralar no canto
    const fx = (b.x - perigo.v.x) / perigo.d - b.x / C.X * .9, fz = (b.z - perigo.v.z) / perigo.d - b.z / C.Z * .9
    return { dir: direcaoDe(fx, fz), botao: perigo.d < 1.9 && sorte() < .06 }
  }
}
