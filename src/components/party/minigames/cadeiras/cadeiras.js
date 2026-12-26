import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Dança das Cadeiras: rode com a música e corra quando ela parar. Quem fica em pé sai.
// Em dupla (duelo) ninguém sai: são três rodadas valendo ponto.
export const CADEIRAS = { DURACAO: 45000, RODA: 4.3, FORA: 6, DENTRO: 2.9, CORPO: .48, VEL: 5, SENTA: .72, CORRE_MS: 4200, PAUSA: 1700 }
const C = CADEIRAS

export class Cadeiras extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('cadeiras', decisao, { ...opcoes, duracao: C.DURACAO })
    this.participantes.forEach((id, i) => { this.bonecos[id] = { ...this.roda(C.RODA, i), vidas: 1, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, cadeira: null, foraEm: null, reage: 0, alvo: null } })
    this.duelo = this.participantes.length === 2; this.rodada = 0; this.cadeiras = []
    this.abrir(0)
  }
  abrir(em) {
    const n = this.vivos().length
    this.rodada++
    const sobra = n > 5 ? 2 : 1, quantas = Math.max(1, n - sobra), giro = this.sorte() * 6.28
    this.cadeiras = Array.from({ length: quantas }, (_, i) => { const a = giro + i / quantas * Math.PI * 2, r = quantas === 1 ? 0 : 1.15 + quantas * .1; return { x: Math.cos(a) * r, z: Math.sin(a) * r, giro: a, dono: null } })
    this.etapa = 'musica'; this.trocaEm = em + entre(this.sorte, 2600, 5600)
    for (const id of this.vivos()) { const b = this.bonecos[id]; b.cadeira = null; b.alvo = null }
  }
  passo(s) {
    const agora = this.jogado, vivos = this.vivos()
    for (const id of vivos) {
      const b = this.bonecos[id]
      if (b.cadeira) { b.x = b.cadeira.x; b.z = b.cadeira.z; b.rumo = Math.atan2(b.x, b.z); b.acao = 'comemorar'; continue }
      this.andar(id, s, { vel: C.VEL, arranque: { vel: 9, ms: 220, recarga: 1800 } })
    }
    const soltos = vivos.filter(id => !this.bonecos[id].cadeira).map(id => this.bonecos[id])
    separar(soltos, C.CORPO)
    for (const b of soltos) {
      const r = Math.hypot(b.x, b.z) || .01, m = prender(r, this.etapa === 'musica' ? C.DENTRO : 0, C.FORA) / r
      b.x *= m; b.z *= m
    }
    if (!this.valendo) return
    if (this.etapa === 'musica' && agora >= this.trocaEm) { this.etapa = 'corre'; this.parouEm = agora; this.trocaEm = agora + C.CORRE_MS }
    if (this.etapa === 'corre') {
      for (const id of vivos) {
        const b = this.bonecos[id]
        if (b.cadeira) continue
        const c = this.cadeiras.find(c => !c.dono && Math.hypot(c.x - b.x, c.z - b.z) < C.SENTA)
        if (c) { c.dono = id; b.cadeira = c; this.scores[id] += 1000 * this.rodada - (agora - this.parouEm) / 100 }
      }
      if (this.cadeiras.every(c => c.dono) || agora >= this.trocaEm) {
        this.etapa = 'fim'; this.trocaEm = agora + C.PAUSA
        for (const id of vivos) { const b = this.bonecos[id]; if (!b.cadeira) { b.acao = 'triste'; if (!this.duelo) this.tirarVida0(id) } }
      }
    } else if (this.etapa === 'fim' && agora >= this.trocaEm && !this.acabou()) this.abrir(agora)
  }
  tirarVida0(id) { const b = this.bonecos[id]; b.vidas = 0; b.foraEm = this.jogado; this.scores[id] += this.jogado / 1000 }
  acabou() { return this.duelo ? this.rodada >= 3 && this.etapa === 'fim' : this.vivos().length <= 1 || (this.etapa === 'fim' && this.sobrouUm()) }
  placar(id) { return this.duelo ? Math.ceil(this.scores[id] / 3000) : this.rodada - (this.bonecos[id].vidas ? 0 : 1) }
  pensar(id, sorte) {
    const b = this.bonecos[id]
    if (b.vidas <= 0 || b.cadeira) return null
    if (this.etapa !== 'corre') {
      b.reage = 0 // dá a volta na roda; quem está perto de uma cadeira desacelera
      const a = Math.atan2(b.z, b.x) + .55
      return { dir: direcaoDe(Math.cos(a) * C.RODA - b.x, Math.sin(a) * C.RODA - b.z) }
    }
    b.reage ||= this.parouEm + entre(sorte, 170, 620)
    if (this.jogado < b.reage) return null
    if (!b.alvo || b.alvo.dono) b.alvo = this.cadeiras.filter(c => !c.dono).map(c => ({ c, d: Math.hypot(c.x - b.x, c.z - b.z) + sorte() * 1.6 })).sort((p, q) => p.d - q.d)[0]?.c
    if (!b.alvo) return null
    const dx = b.alvo.x - b.x, dz = b.alvo.z - b.z
    return { dir: direcaoDe(dx, dz), botao: Math.hypot(dx, dz) < 2.6 && sorte() < .03 }
  }
}
