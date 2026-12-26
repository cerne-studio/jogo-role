import { direcaoDe, DIRECOES, entre, Minigame, prender } from '../base.js'

// Estoura Balão: mire com o direcional e atire. Dourado vale 3, o preto tira 2.
export const BALOES = { DURACAO: 34000, X: 8.4, TOPO: 8, VEL: 9.5, ALCANCE: .95, RECARGA: 380, OURO: 3 }
const C = BALOES

export class Baloes extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('baloes', decisao, { ...opcoes, duracao: C.DURACAO })
    const n = this.participantes.length
    this.participantes.forEach((id, i) => { const x = (i - (n - 1) / 2) * Math.min(3, 15 / n); this.bonecos[id] = { x, z: 4.2, y: 0, k: 0, rumo: Math.PI, acao: 'parado', mx: x, my: 3, livreEm: 0, tiroEm: -9999, acertou: null, alvo: null, pensaEm: 0, tremor: 0 } })
    this.baloes = []; this.contador = 0; this.proximo = 0; this.estouros = []
  }
  onde(b, agora = this.jogado) { const t = (agora - b.nasce) / 1000; return { x: b.x + Math.sin(t * b.giro + b.fase) * b.vento, y: -.6 + b.sobe * t } }
  passo(s) {
    const agora = this.jogado, sorte = this.sorte, t = agora / C.DURACAO
    if (this.valendo && agora >= this.proximo) {
      const n = ++this.contador, tipo = n % 8 === 0 ? 'ouro' : sorte() < .14 + t * .1 ? 'preto' : 'comum'
      this.baloes.push({ id: n, tipo, x: entre(sorte, -C.X + 1, C.X - 1), nasce: agora, sobe: (tipo === 'ouro' ? 3 : entre(sorte, 1.5, 2.3)) * (1 + t * .4), vento: entre(sorte, .2, .9), giro: entre(sorte, 1, 2.2), fase: sorte() * 6, cor: Math.floor(sorte() * 5) })
      this.proximo = agora + 820 / Math.sqrt(this.participantes.length) * entre(sorte, .7, 1.3)
    }
    for (const id of this.participantes) {
      const b = this.bonecos[id], [dx, dz] = DIRECOES[this.entradas[id].dir]
      b.mx = prender(b.mx + dx * C.VEL * s, -C.X, C.X); b.my = prender(b.my - dz * C.VEL * s, .3, C.TOPO)
      b.rumo = Math.PI + Math.atan2(b.x - b.mx, 8) * -1; b.acao = agora < b.festaAte ? 'comemorar' : 'parado'
      if (!this.valendo || agora < b.livreEm || !this.apertou(id)) continue
      this.gastarAperto(id); b.livreEm = agora + C.RECARGA; b.tiroEm = agora
      const alvo = this.baloes.map(o => ({ o, p: this.onde(o) })).map(q => ({ ...q, d: Math.hypot(q.p.x - b.mx, q.p.y - b.my) })).filter(q => q.d < C.ALCANCE).sort((p, q) => p.d - q.d)[0]
      if (!alvo) continue
      this.baloes = this.baloes.filter(o => o !== alvo.o)
      const vale = alvo.o.tipo === 'ouro' ? C.OURO : alvo.o.tipo === 'preto' ? -2 : 1
      this.scores[id] = Math.max(0, this.scores[id] + vale)
      if (vale === 3) b.festaAte = agora + 500
      this.estouros.push({ id: alvo.o.id, em: agora, ...alvo.p, quem: id, vale })
    }
    this.baloes = this.baloes.filter(o => this.onde(o).y < C.TOPO + 1)
    this.estouros = this.estouros.filter(e => agora - e.em < 700)
  }
  placar(id) { return this.scores[id] }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (!b.alvo || !this.baloes.includes(b.alvo) || agora >= b.pensaEm) {
      b.pensaEm = agora + entre(sorte, 900, 1600); b.tremor = entre(sorte, -.7, .7)
      b.alvo = this.baloes.filter(o => o.tipo !== 'preto' || sorte() < .06).map(o => { const p = this.onde(o); return { o, d: Math.hypot(p.x - b.mx, p.y - b.my) - (o.tipo === 'ouro' ? 2.5 : 0) + sorte() * 3 } }).sort((p, q) => p.d - q.d)[Math.floor(sorte() * 2)]?.o ?? this.baloes.find(o => o.tipo !== 'preto') ?? null
    }
    if (!b.alvo) return null
    const p = this.onde(b.alvo), dx = p.x + b.tremor - b.mx, dy = p.y + b.tremor * .5 - b.my, d = Math.hypot(dx, dy)
    return { dir: d < .22 ? 0 : direcaoDe(dx, -dy), botao: d < .55 && agora >= b.livreEm && sorte() < .055 }
  }
}
