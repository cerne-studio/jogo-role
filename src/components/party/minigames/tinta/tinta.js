import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Festival de Cores: cada passo pinta o chão. O jato espalha tinta em volta. Vale quem terminar com mais área.
export const TINTA = { DURACAO: 34000, COLS: 16, LINHAS: 10, LADO: 1.1, CORPO: .5, VEL: 5, JATO: 1.75, RECARGA: 3200 }
const C = TINTA, X = C.COLS * C.LADO / 2, Z = C.LINHAS * C.LADO / 2

export class Tinta extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('tinta', decisao, { ...opcoes, duracao: C.DURACAO })
    this.chao = Array(C.COLS * C.LINHAS).fill(null) // dono de cada quadrado
    this.participantes.forEach((id, i) => { const r = this.roda(1, i); this.bonecos[id] = { ...r, x: r.x * 6, z: r.z * 3.8, livreEm: 0, jatoEm: -9999, alvo: null, pensaEm: 0 } })
  }
  celula(x, z) { const c = Math.floor((x + X) / C.LADO), l = Math.floor((z + Z) / C.LADO); return c < 0 || l < 0 || c >= C.COLS || l >= C.LINHAS ? -1 : l * C.COLS + c }
  centro(i) { return { x: (i % C.COLS + .5) * C.LADO - X, z: (Math.floor(i / C.COLS) + .5) * C.LADO - Z } }
  pintar(id, i) { if (i < 0 || this.chao[i] === id) return; const antes = this.chao[i]; if (antes) this.scores[antes]--; this.chao[i] = id; this.scores[id]++ }
  passo(s) {
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      this.andar(id, s, { vel: C.VEL })
      if (this.valendo && this.jogado >= b.livreEm && this.apertou(id)) {
        this.gastarAperto(id); b.livreEm = this.jogado + C.RECARGA; b.jatoEm = this.jogado
        for (let i = 0; i < this.chao.length; i++) { const c = this.centro(i); if (Math.hypot(c.x - b.x, c.z - b.z) < C.JATO) this.pintar(id, i) }
      }
    }
    const todos = this.participantes.map(id => this.bonecos[id])
    separar(todos, C.CORPO)
    for (const b of todos) { b.x = prender(b.x, -X + .4, X - .4); b.z = prender(b.z, -Z + .4, Z - .4) }
    if (this.valendo) for (const id of this.participantes) this.pintar(id, this.celula(this.bonecos[id].x, this.bonecos[id].z))
  }
  placar(id) { return this.scores[id] }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado, nosso = dono => dono === id || (dono && this.parceiros(id, dono))
    const chegou = b.alvo && Math.hypot(b.alvo.x - b.x, b.alvo.z - b.z) < .45
    if (!b.alvo || chegou || agora >= b.pensaEm) {
      b.pensaEm = agora + entre(sorte, 700, 1500)
      let melhor = null, nota = Infinity
      for (let t = 0; t < 26; t++) {
        const i = Math.floor(sorte() * this.chao.length)
        if (nosso(this.chao[i])) continue
        const c = this.centro(i), d = Math.hypot(c.x - b.x, c.z - b.z) - (this.chao[i] ? 1.2 : 0)
        if (d < nota) { nota = d; melhor = c }
      }
      b.alvo = melhor ?? this.centro(Math.floor(sorte() * this.chao.length))
    }
    return { dir: direcaoDe(b.alvo.x - b.x, b.alvo.z - b.z), botao: agora >= b.livreEm && sorte() < .02 }
  }
}
