import { entre, Minigame, prender } from '../base.js'

// Pilha do Porto: a caixa balança no guindaste; solte na hora certa. O que passa da beirada cai no mar.
export const PILHA = { DURACAO: 36000, LARGURA: 1.5, CURSO: 1.35, QUEDA: 260, PERFEITO: .1, MINIMO: .28 }
const C = PILHA

export class Pilha extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('pilha', decisao, { ...opcoes, duracao: C.DURACAO })
    const n = this.participantes.length
    this.participantes.forEach((id, i) => { this.bonecos[id] = { x: (i - (n - 1) / 2) * Math.min(4, 18 / n), z: 1.7, y: 0, k: 0, rumo: 0, acao: 'parado', caixas: [{ x: 0, l: C.LARGURA }], largura: C.LARGURA, fase: this.sorte() * 6, livreEm: 0, caiu: null, perfeitas: 0, desde: 0, plano: null } })
  }
  ritmo(b) { return 1.7 + Math.min(2.1, b.caixas.length * .1) }
  balanco(b, agora = this.jogado) { return Math.sin((agora - b.desde) / 1000 * this.ritmo(b) + b.fase) * C.CURSO }
  passo() {
    const agora = this.jogado
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      b.acao = agora < (b.festaAte ?? 0) ? 'comemorar' : agora < (b.tristeAte ?? 0) ? 'triste' : 'parado'
      if (!this.valendo || agora < b.livreEm || !this.apertou(id)) continue
      this.gastarAperto(id)
      const x = this.balanco(b), base = b.caixas.at(-1), dif = x - base.x, sobra = Math.min(b.largura, base.l) - Math.abs(dif)
      b.livreEm = agora + C.QUEDA + 240; b.soltouEm = agora
      if (sobra < C.MINIMO) { // errou feio: perde duas caixas e recomeça com largura cheia
        b.caiu = { em: agora, x, l: b.largura, andar: b.caixas.length }
        b.caixas = b.caixas.slice(0, Math.max(1, b.caixas.length - 2)); b.largura = Math.min(C.LARGURA, b.caixas.at(-1).l + .5); b.caixas.at(-1).l = Math.max(b.caixas.at(-1).l, b.largura); b.perfeitas = 0; b.tristeAte = agora + 700
      } else if (Math.abs(dif) <= C.PERFEITO) { // encaixe perfeito devolve largura
        b.perfeitas++; b.largura = Math.min(C.LARGURA, b.largura + .12); b.caixas.push({ x: base.x, l: b.largura }); b.festaAte = agora + 420
      } else { b.perfeitas = 0; b.largura = sobra; b.caixas.push({ x: base.x + dif / 2, l: sobra }); b.caiu = { em: agora, x: x + Math.sign(dif) * sobra / 2, l: Math.abs(dif), andar: b.caixas.length - 1 } }
      b.fase = prender(this.balanco(b) / C.CURSO, -1, 1) > 0 ? -Math.PI / 2 : Math.PI / 2; b.desde = agora + C.QUEDA
      this.scores[id] = (b.caixas.length - 1) * 10 + b.largura
    }
  }
  placar(id) { return this.bonecos[id].caixas.length - 1 }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (agora < b.livreEm + 200) return null
    if (b.plano?.n !== b.livreEm) b.plano = { n: b.livreEm, erro: entre(sorte, -1, 1) * entre(sorte, .04, .42), em: agora + entre(sorte, 300, 1100) }
    return { botao: agora >= b.plano.em && Math.abs(this.balanco(b) - b.caixas.at(-1).x - b.plano.erro) < .07 }
  }
}
