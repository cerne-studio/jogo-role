import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Estátua: corra enquanto o espantalho está de costas. Se ele virar e você se mexer, volta para trás.
// Em 1 contra todos, quem está sozinho é o espantalho e decide a hora de virar.
export const ESTATUA = { DURACAO: 42000, X: 8, LARGADA: 6, CHEGADA: -5.6, CORPO: .45, VEL: .92, CORRE: 1.6, AVISO: 420, GIRO: 260, RECUA: 3 }
const C = ESTATUA

export class Estatua extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('estatua', decisao, { ...opcoes, duracao: decisao.dados?.solo ? 30000 : C.DURACAO })
    this.correm = this.participantes.filter(id => id !== this.solo)
    const n = this.correm.length
    this.correm.forEach((id, i) => { this.bonecos[id] = { x: (i - (n - 1) / 2) * Math.min(2.6, 15 / n), z: C.LARGADA, y: 0, k: 0, rumo: Math.PI, acao: 'parado', chegou: null, pegoEm: -9999, andouEm: -9999, freia: 0, nervo: null } })
    if (this.solo) this.bonecos[this.solo] = { x: 0, z: C.CHEGADA - 1.6, y: 0, k: 0, rumo: Math.PI, acao: 'parado', livreEm: 0, pensaEm: 1500 }
    this.olhando = false; this.trocaEm = 2600; this.avisoEm = null; this.pegos = 0
  }
  // De costas -> aviso -> olhando -> de costas.
  virar(agora) { this.avisoEm = agora }
  passo(s) {
    const agora = this.jogado
    if (this.valendo) {
      if (this.avisoEm !== null && !this.olhando && agora >= this.avisoEm + C.AVISO) { this.olhando = true; this.viuEm = agora; this.trocaEm = agora + (this.solo ? 1500 : entre(this.sorte, 900, 2000)) } else if (this.olhando && agora >= this.trocaEm) {
        this.olhando = false; this.avisoEm = null; this.soltouEm = agora
        this.trocaEm = agora + entre(this.sorte, 1300, 3600)
        if (this.solo) this.bonecos[this.solo].livreEm = agora + 900
      } else if (!this.solo && this.avisoEm === null && agora >= this.trocaEm) this.virar(agora)
      if (this.solo) { const v = this.bonecos[this.solo]; if (this.avisoEm === null && agora >= v.livreEm && this.apertou(this.solo)) { this.gastarAperto(this.solo); this.virar(agora) } }
    }
    if (this.solo) { const v = this.bonecos[this.solo]; v.rumo = this.olhando ? 0 : Math.PI }
    for (const id of this.correm) {
      const b = this.bonecos[id]
      if (b.chegou !== null) { b.acao = 'comemorar'; b.rumo = 0; continue }
      if (agora < b.pegoEm + 700) { b.acao = 'triste'; b.z = Math.min(C.LARGADA, b.z + C.RECUA * s / .7); continue }
      const e = this.entradas[id]
      if (this.apertou(id)) { this.gastarAperto(id); b.correAte = agora + 900 } // embalo: mais rápido, mas demora a parar
      const embalo = agora < (b.correAte ?? 0), x0 = b.x, z0 = b.z
      this.andar(id, s, { vel: embalo ? C.CORRE : C.VEL })
      if (embalo && !e.dir) { b.z -= C.CORRE * .7 * s; b.acao = 'andar' }
      b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, C.CHEGADA - .4, C.LARGADA)
      if (Math.hypot(b.x - x0, b.z - z0) > .002) b.andouEm = agora
      if (!this.valendo) continue
      if (this.olhando && agora >= this.viuEm + C.GIRO && b.andouEm === agora) { b.pegoEm = agora; b.correAte = 0; this.pegos++; continue }
      if (b.z <= C.CHEGADA) { b.chegou = agora; this.scores[id] = 200000 - agora }
      else this.scores[id] = Math.max(0, (C.LARGADA - b.z) * 1000)
    }
    separar(this.correm.filter(id => this.bonecos[id].chegou === null).map(id => this.bonecos[id]), C.CORPO)
  }
  get chegaram() { return this.correm.filter(id => this.bonecos[id].chegou !== null).length }
  get meta() { return this.solo ? Math.round(this.correm.length * .66) : Math.max(1, this.correm.length - 1) }
  acabou() { return this.chegaram >= this.meta }
  timeVencedor() { return this.solo ? (this.chegaram >= this.meta ? 1 : 0) : undefined }
  recado() { return this.solo ? `${this.chegaram} de ${this.meta} atravessaram` : null }
  placar(id) { return id === this.solo ? this.pegos : Math.round(prender((C.LARGADA - this.bonecos[id].z) / (C.LARGADA - C.CHEGADA), 0, 1) * 100) }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (id === this.solo) {
      if (agora < b.pensaEm) return null
      b.pensaEm = agora + entre(sorte, 700, 2100)
      return { botao: true }
    }
    if (b.chegou !== null) return null
    const alerta = this.avisoEm !== null
    if (!alerta) { b.nervo = null; if (this.soltouEm && agora < this.soltouEm + 160) return null; return { dir: 1, botao: sorte() < .006 } }
    b.nervo ??= this.avisoEm + entre(sorte, 170, 560) + (sorte() < (this.solo ? .3 : .15) ? 420 : 0)
    return { dir: agora < b.nervo ? 1 : 0 }
  }
}
