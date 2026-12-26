import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Cor Certa: a placa mostra uma cor e o resto do chão cai. Corra para ela a tempo.
export const CORES_CERTAS = { DURACAO: 44000, VIDAS: 2, COLS: 5, LINHAS: 3, LADO: 3, CORPO: .48, VEL: 5, CAI_MS: 1300, MOSTRA: 900 }
export const TONS = ['#ff4b4b', '#2f7fd6', '#ffc21f', '#2bb673', '#a855f7']
const C = CORES_CERTAS, X = C.COLS * C.LADO / 2, Z = C.LINHAS * C.LADO / 2

export class CorCerta extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('cores', decisao, { ...opcoes, duracao: C.DURACAO })
    this.participantes.forEach((id, i) => { const r = this.roda(1, i); this.bonecos[id] = { ...r, x: r.x * 4, z: r.z * 2.4, vidas: C.VIDAS, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, caiuEm: null, foraEm: null, plano: null } })
    this.rodada = 0; this.novaRodada(0)
  }
  novaRodada(em) {
    this.rodada++
    const lista = Array.from({ length: C.COLS * C.LINHAS }, (_, i) => i % TONS.length)
    for (let i = lista.length - 1; i > 0; i--) { const k = Math.floor(this.sorte() * (i + 1));[lista[i], lista[k]] = [lista[k], lista[i]] }
    this.tons = lista; this.pedida = null; this.proxima = Math.floor(this.sorte() * TONS.length)
    this.etapa = 'olha'; this.trocaEm = em + C.MOSTRA + entre(this.sorte, 0, 700)
    // sobram menos ilhas da cor certa conforme a partida avança
    this.ilhas = this.rodada < 3 ? 3 : this.rodada < 6 ? 2 : 1
  }
  get tempoCorre() { return Math.max(900, 2500 - this.rodada * 210) }
  ladrilho(x, z) { const c = prender(Math.floor((x + X) / C.LADO), 0, C.COLS - 1), l = prender(Math.floor((z + Z) / C.LADO), 0, C.LINHAS - 1); return l * C.COLS + c }
  centro(i) { return { x: (i % C.COLS + .5) * C.LADO - X, z: (Math.floor(i / C.COLS) + .5) * C.LADO - Z } }
  fica(i) { return this.salvos?.includes(i) }
  passo(s) {
    const agora = this.jogado
    for (const id of this.vivos()) {
      const b = this.bonecos[id]
      if (b.caiuEm !== null) { b.y = Math.max(-4, -(((agora - b.caiuEm) / 1000) ** 2) * 10); b.acao = 'triste'; continue }
      this.andar(id, s, { vel: C.VEL, arranque: { vel: 10, ms: 240, recarga: 1500 } })
    }
    const pe = this.vivos().filter(id => this.bonecos[id].caiuEm === null)
    separar(pe.map(id => this.bonecos[id]), C.CORPO)
    for (const id of pe) { const b = this.bonecos[id]; b.x = prender(b.x, -X + .35, X - .35); b.z = prender(b.z, -Z + .35, Z - .35) }
    if (!this.valendo) return
    if (agora >= this.trocaEm) {
      if (this.etapa === 'olha') { this.etapa = 'corre'; this.pedida = this.proxima; this.pediuEm = agora; this.trocaEm = agora + this.tempoCorre; this.salvos = this.tons.map((t, i) => (t === this.pedida ? i : -1)).filter(i => i >= 0).slice(0, this.ilhas) } else if (this.etapa === 'corre') { this.etapa = 'caiu'; this.caiuTudoEm = agora; this.trocaEm = agora + C.CAI_MS } else {
        for (const id of this.vivos()) { const b = this.bonecos[id]; if (b.caiuEm !== null) { const c = this.centro(this.salvos[0]); Object.assign(b, { x: c.x + entre(this.sorte, -.9, .9), z: c.z + entre(this.sorte, -.9, .9), y: 0, caiuEm: null }) } }
        this.salvos = null; this.novaRodada(agora)
      }
    }
    if (this.etapa === 'corre') for (const id of pe) if (this.fica(this.ladrilho(this.bonecos[id].x, this.bonecos[id].z))) this.bonecos[id].extra = (this.bonecos[id].extra ?? 0) + s * 1000 // chegar antes desempata
    if (this.etapa === 'caiu') for (const id of pe) { const b = this.bonecos[id]; if (!this.fica(this.ladrilho(b.x, b.z))) { this.tirarVida(id); b.caiuEm = agora } }
    this.pontuarVidas()
  }
  acabou() { return this.sobrouUm() }
  placar(id) { return this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (b.vidas <= 0 || b.caiuEm !== null) return null
    if (this.etapa === 'olha') { b.plano = null; const r = Math.hypot(b.x, b.z); return { dir: r > 2 ? direcaoDe(-b.x, -b.z) : 0 } }
    if (this.etapa === 'caiu') return null
    if (!b.plano) {
      const erra = sorte() < .06 + this.rodada * .02, opcoes = erra ? this.tons.map((_, i) => i) : this.salvos
      const i = [...opcoes].map(i => ({ i, d: Math.hypot(this.centro(i).x - b.x, this.centro(i).z - b.z) + sorte() * 2 })).sort((p, q) => p.d - q.d)[0].i
      const c = this.centro(i); b.plano = { x: c.x + entre(sorte, -.8, .8), z: c.z + entre(sorte, -.8, .8), em: this.pediuEm + entre(sorte, 220, 780) }
    }
    if (agora < b.plano.em) return null
    const dx = b.plano.x - b.x, dz = b.plano.z - b.z, d = Math.hypot(dx, dz)
    return { dir: d < .3 ? 0 : direcaoDe(dx, dz), botao: d > 3 && sorte() < .06 }
  }
}
