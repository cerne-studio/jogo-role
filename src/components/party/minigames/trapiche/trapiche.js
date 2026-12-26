import { direcaoDe, entre, Minigame, prender } from '../base.js'

// Empurra no Trapiche: plataforma redonda que encolhe. O arranque joga os outros na água.
export const TRAPICHE = { DURACAO: 42000, VIDAS: 3, RAIO: 6, RAIO_FINAL: 2.7, CORPO: .55, VEL: 4.4, EMPURRA: 11.5, VOLTA: 1500 }
const C = TRAPICHE

export class Trapiche extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('trapiche', decisao, { ...opcoes, duracao: C.DURACAO })
    this.participantes.forEach((id, i) => { this.bonecos[id] = { ...this.roda(3.6, i), vidas: C.VIDAS, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, caiuEm: null, foraEm: null, salvoAte: 0, pensaEm: 0, alvo: null } })
    this.raio = C.RAIO
  }
  passo(s) {
    const agora = this.jogado
    this.raio = C.RAIO - (C.RAIO - C.RAIO_FINAL) * prender((agora - 8000) / 28000, 0, 1)
    const noJogo = this.vivos().filter(id => this.bonecos[id].caiuEm === null)
    for (const id of this.vivos()) {
      const b = this.bonecos[id]
      if (b.caiuEm !== null) {
        b.y = Math.max(-3, -(((agora - b.caiuEm) / 1000) ** 2) * 9); b.acao = 'triste'
        if (agora - b.caiuEm >= C.VOLTA) Object.assign(b, { x: b.x * .1, z: b.z * .1, y: 0, vx: 0, vz: 0, caiuEm: null, salvoAte: agora + 1600, tontoAte: 0 })
        continue
      }
      this.andar(id, s, { vel: C.VEL, arranque: { vel: 10.5, ms: 260, recarga: 1250 } })
    }
    // trombada: quem está no arranque empurra; os dois arrancando se repelem
    for (let i = 0; i < noJogo.length; i++) for (let j = i + 1; j < noJogo.length; j++) {
      const a = this.bonecos[noJogo[i]], b = this.bonecos[noJogo[j]], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01
      if (d >= C.CORPO * 2.1) continue
      const nx = dx / d, nz = dz / d, f = (C.CORPO * 2.1 - d) / 2
      a.x -= nx * f; a.z -= nz * f; b.x += nx * f; b.z += nz * f
      if (!this.valendo || this.parceiros(noJogo[i], noJogo[j])) continue
      const pa = this.arrancando(a), pb = this.arrancando(b)
      if (pa && agora > b.salvoAte) { this.tontear(b, 460, nx * C.EMPURRA, nz * C.EMPURRA); b.culpa = noJogo[i]; b.culpaAte = agora + 1500 }
      if (pb && agora > a.salvoAte) { this.tontear(a, 460, -nx * C.EMPURRA, -nz * C.EMPURRA); a.culpa = noJogo[j]; a.culpaAte = agora + 1500 }
      if (pa && !pb) a.arrancaAte = agora
      if (pb && !pa) b.arrancaAte = agora
    }
    if (this.valendo) for (const id of noJogo) {
      const b = this.bonecos[id]
      if (Math.hypot(b.x, b.z) <= this.raio + .1) continue
      this.tirarVida(id); b.caiuEm = agora
      if (agora < (b.culpaAte ?? 0)) { const v = this.bonecos[b.culpa]; v.extra = (v.extra ?? 0) + 5000 } // quem derruba leva o desempate
    }
    this.pontuarVidas()
  }
  acabou() { return this.sobrouUm() }
  placar(id) { return this.bonecos[id].vidas }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado, r = Math.hypot(b.x, b.z)
    if (b.vidas <= 0 || b.caiuEm !== null) return null
    if (r > this.raio - 1.1) return { dir: direcaoDe(-b.x, -b.z) }
    if (agora >= b.pensaEm) {
      b.pensaEm = agora + entre(sorte, 350, 900)
      const rivais = this.vivos().filter(o => o !== id && !this.parceiros(id, o) && this.bonecos[o].caiuEm === null)
      b.alvo = rivais.map(o => ({ o, d: Math.hypot(this.bonecos[o].x - b.x, this.bonecos[o].z - b.z) - Math.hypot(this.bonecos[o].x, this.bonecos[o].z) * .5 + sorte() * 3 })).sort((p, q) => p.d - q.d)[0]?.o ?? null
      b.foge = sorte() < .3
    }
    const v = this.bonecos[b.alvo]
    if (!v || v.caiuEm !== null) return { dir: r > 1 ? direcaoDe(-b.x, -b.z) : 0 }
    const dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz)
    if (b.foge && d < 2.6) return { dir: direcaoDe(-b.x - dx * .6, -b.z - dz * .6) }
    return { dir: direcaoDe(dx, dz), botao: agora >= b.livreEm && d < 2.1 && sorte() < .12 }
  }
}
