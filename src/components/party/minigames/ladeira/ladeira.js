import { entre, Minigame, prender, separar } from '../base.js'

// Descida da Ladeira: corrida de carrinho de rolimã. Desvie dos barris e pule as rampas... digo, os cavaletes.
export const LADEIRA = { DURACAO: 34000, X: 6.4, CORPO: .5, VEL: 9, LADO: 5.6, PULO_MS: 620, PULO: 1.5, TROPECO: 900, VISAO: 15 }
const C = LADEIRA

export class Ladeira extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('ladeira', decisao, { ...opcoes, duracao: C.DURACAO })
    const n = this.participantes.length
    this.participantes.forEach((id, i) => { this.bonecos[id] = { x: (i - (n - 1) / 2) * Math.min(2.6, 12 / n), z: 0, y: 0, k: 0, rumo: Math.PI, acao: 'parado', dist: 0, vel: 0, puloEm: null, livreEm: 0, tropecoAte: 0, bateu: -1, mira: null } })
    // A pista sai inteira da semente: igual para todos.
    this.obstaculos = []
    const s = this.sorte
    for (let d = 14, i = 0; d < 330; i++) {
      if (i % 3 === 2) this.obstaculos.push({ id: this.obstaculos.length, tipo: 'cavalete', d, x: 0, meia: C.X + 1 })
      else {
        const vao = entre(s, -C.X + 1.6, C.X - 1.6), largo = Math.max(1.25, 2 - d / 400)
        for (const [a, b] of [[-C.X - .4, vao - largo], [vao + largo, C.X + .4]]) if (b - a > .6) this.obstaculos.push({ id: this.obstaculos.length, tipo: 'barris', d, x: (a + b) / 2, meia: (b - a) / 2, vao })
      }
      d += entre(s, 9.5, 13)
    }
  }
  get frente() { return Math.max(...this.participantes.map(id => this.bonecos[id].dist)) }
  passo(s) {
    const agora = this.jogado
    for (const id of this.participantes) {
      const b = this.bonecos[id], dir = this.entradas[id].dir, lado = [2, 3, 4].includes(dir) ? 1 : [6, 7, 8].includes(dir) ? -1 : 0, caiu = agora < b.tropecoAte
      const alvo = this.fase !== 'correndo' ? 0 : caiu ? 2.2 : C.VEL * (1 + agora / 90000)
      b.vel += (alvo - b.vel) * Math.min(1, s * (caiu ? 12 : 2.2))
      if (!caiu) b.x += lado * C.LADO * s
      b.x = prender(b.x, -C.X, C.X); b.rumo = Math.PI - lado * .5; b.acao = caiu ? 'triste' : 'andar'
      if (caiu) { b.k = 0; b.y = 0; b.puloEm = null } else this.pular(id, { duracao: C.PULO_MS, altura: C.PULO })
      const antes = b.dist
      if (this.valendo) b.dist += b.vel * s
      for (const o of this.obstaculos) {
        if (o.d <= antes || o.d > b.dist || o.id === b.bateu) continue
        if (Math.abs(b.x - o.x) > o.meia + C.CORPO * .5 || (o.tipo === 'cavalete' && b.y > .45)) continue
        b.bateu = o.id; b.tropecoAte = agora + C.TROPECO; b.dist = o.d - .05
      }
      this.scores[id] = b.dist
    }
    separar(this.participantes.map(id => this.bonecos[id]).filter((b, i, l) => l.some(o => o !== b && Math.abs(o.dist - b.dist) < 1)), C.CORPO)
    const f = this.frente
    for (const id of this.participantes) { const b = this.bonecos[id]; b.z = Math.min(7.5, (f - b.dist) * .55) }
  }
  placar(id) { return Math.round(this.scores[id]) }
  pensar(id, sorte) {
    const b = this.bonecos[id], o = this.obstaculos.find(o => o.d > b.dist + .1)
    if (!o) return null
    if (b.mira?.d !== o.d) b.mira = { d: o.d, erro: sorte() < .15 ? entre(sorte, 1.4, 2.6) * (sorte() < .5 ? -1 : 1) : entre(sorte, -.6, .6), pula: sorte() < .13 ? entre(sorte, 0, .6) : entre(sorte, 1.7, 3) }
    if (o.d - b.dist > 9.5) return null
    if (o.tipo === 'cavalete') return { dir: 0, botao: o.d - b.dist < b.mira.pula && b.puloEm === null }
    const d = o.vao + b.mira.erro - b.x
    return { dir: Math.abs(d) < .3 ? 0 : d > 0 ? 3 : 7 }
  }
}
