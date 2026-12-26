import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Vitória-Régia: as folhas afundam depois da pisada. Não pare, pule os buracos e não caia no rio.
export const VITORIA = { DURACAO: 42000, VIDAS: 4, COLS: 7, LINHAS: 5, VAO: 2, FOLHA: 1.12, CORPO: .42, VEL: 4.4, AFUNDA: 2100, PULO_MS: 620, PULO: 1.5 }
const C = VITORIA

export class VitoriaRegia extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('vitoria', decisao, { ...opcoes, duracao: C.DURACAO })
    this.folhas = []
    for (let l = 0; l < C.LINHAS; l++) for (let c = 0; c < C.COLS; c++) this.folhas.push({ x: (c - (C.COLS - 1) / 2) * C.VAO, z: (l - (C.LINHAS - 1) / 2) * C.VAO, pisada: null, voltaEm: 0 })
    const casas = this.participantes.map((_, i) => this.folhas[Math.floor((i + .5) / this.participantes.length * this.folhas.length)])
    this.participantes.forEach((id, i) => { this.bonecos[id] = { x: casas[i].x, z: casas[i].z, y: 0, k: 0, rumo: 0, acao: 'parado', vidas: C.VIDAS, puloEm: null, livreEm: 0, tontoAte: 0, vx: 0, vz: 0, caiuEm: null, foraEm: null, alvo: null, pensaEm: 0 } })
  }
  // 1 inteira, 0 debaixo d'água. O tempo de afundar cai com a partida.
  get tempoAfunda() { return C.AFUNDA - 1350 * prender(this.jogado / 34000, 0, 1) }
  altura(f, agora = this.jogado) { return f.pisada === null ? 1 : prender(1 - (agora - f.pisada) / this.tempoAfunda, 0, 1) }
  sob(x, z) { return this.folhas.find(f => this.altura(f) > 0 && Math.hypot(f.x - x, f.z - z) < C.FOLHA) }
  passo(s) {
    const agora = this.jogado, volta = 2200 + 4600 * prender(agora / 30000, 0, 1)
    for (const f of this.folhas) if (f.pisada !== null && agora >= f.voltaEm) f.pisada = null
    for (const id of this.vivos()) {
      const b = this.bonecos[id]
      if (b.caiuEm !== null) {
        b.y = Math.max(-2.4, -(((agora - b.caiuEm) / 1000) ** 2) * 8); b.acao = 'triste'
        if (agora - b.caiuEm >= 1300) { // volta na folha inteira mais vazia
          const boas = this.folhas.filter(f => f.pisada === null), livre = f => Math.min(9, ...this.vivos().filter(o => o !== id).map(o => Math.hypot(this.bonecos[o].x - f.x, this.bonecos[o].z - f.z)))
          const f = boas.sort((p, q) => livre(q) - livre(p))[0]
          if (f) Object.assign(b, { x: f.x, z: f.z, y: 0, caiuEm: null, alvo: null })
        }
        continue
      }
      this.andar(id, s, { vel: C.VEL }); this.pular(id, { duracao: C.PULO_MS, altura: C.PULO })
    }
    const pe = this.vivos().filter(id => this.bonecos[id].caiuEm === null)
    separar(pe.map(id => this.bonecos[id]), C.CORPO)
    for (const id of pe) { const b = this.bonecos[id]; b.x = prender(b.x, -7.2, 7.2); b.z = prender(b.z, -5.2, 5.2) }
    if (this.valendo) for (const id of pe) {
      const b = this.bonecos[id]
      if (b.y > .05) continue
      const f = this.sob(b.x, b.z)
      if (!f) { this.tirarVida(id); b.caiuEm = agora; b.puloEm = null; continue }
      if (f.pisada === null) { f.pisada = agora; f.voltaEm = agora + this.tempoAfunda + volta }
    }
    this.pontuarVidas()
  }
  acabou() { return this.sobrouUm() }
  placar(id) { return this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (b.vidas <= 0 || b.caiuEm !== null) return null
    if (!b.alvo || agora >= b.pensaEm || b.alvo.pisada !== null) {
      b.pensaEm = agora + entre(sorte, 260, 560)
      const perto = this.folhas.filter(f => f.pisada === null && Math.hypot(f.x - b.x, f.z - b.z) < 4.4).map(f => {
        const vizinhas = this.folhas.filter(o => o !== f && o.pisada === null && Math.hypot(o.x - f.x, o.z - f.z) < 2.9).length
        return { f, n: Math.hypot(f.x - b.x, f.z - b.z) - vizinhas * .42 + sorte() * 1.7 }
      }).sort((p, q) => p.n - q.n)
      b.alvo = perto[0]?.f ?? b.alvo
    }
    if (!b.alvo) return null
    const dx = b.alvo.x - b.x, dz = b.alvo.z - b.z, d = Math.hypot(dx, dz) || 1, vazio = !this.sob(b.x + dx / d * .85, b.z + dz / d * .85)
    return { dir: d < .2 ? 0 : direcaoDe(dx, dz), botao: vazio && d > .5 && sorte() < .5 }
  }
}
