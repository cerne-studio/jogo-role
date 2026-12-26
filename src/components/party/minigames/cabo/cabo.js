import { entre, Minigame, prender } from '../base.js'

// Cabo de Guerra: aperte quando a marca passar no verde. No ritmo, o puxão vale muito mais.
export const CABO = { DURACAO: 32000, LIMITE: 5, CICLO: 1050, CICLO_FIM: 700, VERDE: .2, ATRASO: 60 }
const C = CABO

export class CaboDeGuerra extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('cabo', decisao, { ...opcoes, duracao: C.DURACAO })
    this.corda = 0; this.puxa = 0; this.ciclo = 0; this.fase_ = 0
    for (const l of [0, 1]) this.time(l).forEach((id, i) => { this.bonecos[id] = { x: (l ? 1 : -1) * (2.6 + i * 1.5), z: i % 2 ? .35 : -.35, y: 0, k: 0, rumo: l ? -Math.PI / 2 : Math.PI / 2, acao: 'parado', puxouEm: -9999, bom: false, usou: -1, plano: null } })
  }
  lado(id) { const t = this.timeDo(id); return t === null || t < 0 ? this.participantes.indexOf(id) % 2 : t }
  time(l) { return this.participantes.filter(id => this.lado(id) === l) }
  // 0 a 1 dentro do ciclo; o verde fica em volta de .5
  get marca() { return this.fase_ }
  passo(s) {
    const agora = this.jogado, dura = C.CICLO - (C.CICLO - C.CICLO_FIM) * prender(agora / 26000, 0, 1)
    if (this.fase === 'correndo') { this.fase_ += s * 1000 / dura; if (this.fase_ >= 1) { this.fase_ -= 1; this.ciclo++ } }
    if (this.valendo) for (const id of this.participantes) {
      const b = this.bonecos[id]
      if (!this.apertou(id)) continue
      this.gastarAperto(id)
      const visto = this.fase_ - C.ATRASO / dura, d = Math.abs(visto - .5)
      b.puxouEm = agora; b.bom = d <= C.VERDE / 2 + .035 && b.usou !== this.ciclo
      const forca = b.usou === this.ciclo ? .04 : b.bom ? 1.15 - d * 2 : d < C.VERDE ? .45 : .1
      b.usou = this.ciclo
      this.scores[id] += forca
      // média do time: 2 contra 3 continua justo
      this.puxa += (this.lado(id) ? 1 : -1) * forca / this.time(this.lado(id)).length
    }
    this.puxa *= Math.exp(-s * 2.6)
    if (this.valendo) this.corda = prender(this.corda + this.puxa * 1.25 * s, -C.LIMITE, C.LIMITE)
    for (const id of this.participantes) this.bonecos[id].acao = this.fimEm !== null && this.timeVencedor() !== null ? (this.timeVencedor() === this.lado(id) ? 'comemorar' : 'triste') : 'parado'
  }
  acabou() { return Math.abs(this.corda) >= C.LIMITE }
  timeVencedor() { return Math.abs(this.corda) < .12 ? null : this.corda < 0 ? 0 : 1 }
  placar(id) { return Math.round(this.scores[id]) }
  resultado(decisao = this.decisao) {
    const r = super.resultado(decisao)
    if (r?.posicoes) { const v = this.timeVencedor(); r.posicoes = Object.fromEntries(this.participantes.map(id => [id, v === null || this.lado(id) === v ? 1 : 2])) }
    return r
  }
  pensar(id, sorte) {
    const b = this.bonecos[id]
    if (b.plano?.ciclo !== this.ciclo) b.plano = { ciclo: this.ciclo, em: sorte() < .08 ? 2 : .5 + .06 + entre(sorte, -.15, .15), feito: false }
    if (b.plano.feito || this.fase_ < b.plano.em) return null
    b.plano.feito = true
    return { botao: true }
  }
}
