import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Pula Fogueira: uma tora em brasa gira no terreiro. Pule quando ela passar; três toques e você sai.
export const FOGUEIRA = { DURACAO: 42000, VIDAS: 3, RAIO: 5.6, MIOLO: 1.5, CORPO: .5, VEL: 4, PULO_MS: 640, PULO: 1.6, LIVRA: .5, GROSSURA: .42 }
const C = FOGUEIRA, volta = a => Math.atan2(Math.sin(a), Math.cos(a))

export class Fogueira extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('fogueira', decisao, { ...opcoes, duracao: C.DURACAO })
    this.participantes.forEach((id, i) => { this.bonecos[id] = { ...this.roda(3.8, i), vidas: C.VIDAS, puloEm: null, livreEm: 0, tontoAte: 0, vx: 0, vz: 0, foraEm: null, mira: null } })
    this.angulo = this.sorte() * Math.PI * 2; this.giro = this.sorte() < .5 ? 1 : -1
    this.trocaEm = 9000; this.avisoAte = 0
  }
  // Uma tora no começo; aos 14 s ela atravessa o centro e passa a ter duas pontas.
  get pontas() { return this.jogado > 14000 ? 2 : 1 }
  get ritmo() { return (1.35 + 2.1 * prender(this.jogado / 36000, 0, 1)) * (this.pontas === 2 ? .82 : 1) }
  passo(s) {
    const agora = this.jogado, antes = this.angulo
    if (this.valendo) {
      if (agora >= this.trocaEm && !this.avisoAte) this.avisoAte = agora + 900 // para e avisa antes de inverter
      if (this.avisoAte && agora >= this.avisoAte) { this.giro *= -1; this.avisoAte = 0; this.trocaEm = agora + entre(this.sorte, 7000, 10500) }
    }
    const freia = this.avisoAte ? Math.max(0, (this.avisoAte - agora) / 900) : 1
    this.angulo += this.giro * this.ritmo * freia * s
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      if (b.vidas <= 0) { b.acao = 'triste'; continue }
      this.andar(id, s, { vel: C.VEL }); this.pular(id, { duracao: C.PULO_MS, altura: C.PULO })
    }
    const vivos = this.vivos().map(id => this.bonecos[id])
    separar(vivos, C.CORPO)
    for (const b of vivos) { const r = Math.hypot(b.x, b.z) || .01, m = prender(r, C.MIOLO + C.CORPO, C.RAIO - C.CORPO) / r; b.x *= m; b.z *= m }
    if (this.valendo) for (const id of this.vivos()) {
      const b = this.bonecos[id], a = Math.atan2(b.z, b.x), r = Math.hypot(b.x, b.z)
      if (agora < b.tontoAte + 900 || b.y > C.LIVRA) continue
      for (let p = 0; p < this.pontas; p++) {
        const d1 = volta(a - antes - p * Math.PI), d2 = volta(a - this.angulo - p * Math.PI)
        const passou = Math.abs(d1) < 1 && Math.sign(d1) !== Math.sign(d2)
        if (!passou && Math.abs(d2) * r > C.GROSSURA) continue
        this.tirarVida(id); this.tontear(b, 520, -Math.sin(a) * this.giro * 4, Math.cos(a) * this.giro * 4); b.puloEm = null; b.y = 0
        break
      }
    }
    this.pontuarVidas()
  }
  acabou() { return this.sobrouUm() }
  placar(id) { return this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id]
    if (b.vidas <= 0) return null
    const a = Math.atan2(b.z, b.x), w = this.ritmo
    let falta = Infinity
    for (let p = 0; p < this.pontas; p++) { let d = volta(a - this.angulo - p * Math.PI) * this.giro; if (d < 0) d += Math.PI * 2; falta = Math.min(falta, d / w) }
    const r = Math.hypot(b.x, b.z), dir = r < 3.4 ? direcaoDe(b.x, b.z) : r > 4.6 ? direcaoDe(-b.x, -b.z) : 0
    if (falta > .7) { b.mira = null; return { dir } }
    b.mira ??= sorte() < .1 + this.jogado / C.DURACAO * .24 ? entre(sorte, -.1, .06) : entre(sorte, .17, .34)
    return { dir: 0, botao: !this.avisoAte && falta <= b.mira && b.puloEm === null }
  }
}
