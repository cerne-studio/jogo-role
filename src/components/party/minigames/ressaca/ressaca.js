import { DIRECOES, direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Ressaca no Deque: ondas varrem o deque. Pule as baixas, ache o vão das altas.
// Cada um tem 3 boias; quem perde a última vai para o mar. O deque encolhe.
export const RESSACA = {
  DURACAO: 42000, VIDAS: 3, MEIO: 6, MEIO_FINAL: 3.4, RAIO: .5, VEL: 4.6,
  PULO_MS: 680, PULO_ALTURA: 1.7, LIVRA: .55, ESPESSURA: .4, AVISO: 1100, FORA: 3,
}
const C = RESSACA

export class Ressaca extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('ressaca', decisao, { ...opcoes, duracao: C.DURACAO })
    const n = this.participantes.length
    this.participantes.forEach((id, i) => {
      const a = (i + .5) / n * Math.PI * 2
      this.bonecos[id] = { x: Math.cos(a) * 2.4, z: Math.sin(a) * 2.4, y: 0, k: 0, rumo: 0, acao: 'parado', vidas: C.VIDAS, puloEm: null, livreEm: 0, tontoAte: 0, ix: 0, iz: 0, foraEm: null, mira: null }
    })
    this.ondas = []
    this.meio = C.MEIO
    this.proxima = 900
    this.contador = 0
  }

  vivos() { return this.participantes.filter(id => this.bonecos[id].vidas > 0) }

  // Acaba quando só resta um lado de pé.
  acabou() {
    const vivos = this.vivos()
    if (vivos.length <= 1) return true
    return vivos.every(id => this.parceiros(id, vivos[0]))
  }

  frente(onda, agora = this.jogado) { return onda.sentido * (-(C.MEIO + C.FORA) + onda.vel * Math.max(0, agora - onda.nasce - C.AVISO) / 1000) }

  nascerOnda() {
    const t = this.jogado / C.DURACAO, s = this.sorte
    const alta = this.contador > 1 && s() < .3 + t * .15
    const eixo = s() < .5 ? 'x' : 'z', sentido = s() < .5 ? 1 : -1
    const largura = alta ? 2.9 - t * .7 : 0
    const limite = Math.max(0, this.meio - largura / 2 - .2)
    const onda = { id: ++this.contador, eixo, sentido, alta, vao: alta ? entre(s, -limite, limite) : 0, largura, vel: (alta ? 4.6 : 5.6) + t * 4, nasce: this.jogado, molhou: [] }
    this.ondas.push(onda)
    this.proxima = this.jogado + Math.max(1250, 2500 - t * 1500) * entre(s, .85, 1.15)
  }

  passo(s) {
    const agora = this.jogado
    this.meio = C.MEIO - (C.MEIO - C.MEIO_FINAL) * prender((agora - 6000) / (C.DURACAO - 12000), 0, 1)
    if (this.valendo && agora >= this.proxima) this.nascerOnda()
    this.ondas = this.ondas.filter(o => o.sentido * this.frente(o) < C.MEIO + C.FORA)

    for (const id of this.participantes) {
      const b = this.bonecos[id]
      if (b.vidas <= 0) { // levado pela onda
        b.x += b.ix * s; b.z += b.iz * s; b.acao = 'triste'
        continue
      }
      const tonto = agora < b.tontoAte
      const [dx, dz] = tonto ? [0, 0] : DIRECOES[this.entradas[id].dir]
      if (!tonto && b.puloEm === null && agora >= b.livreEm && this.apertou(id)) { this.gastarAperto(id); b.puloEm = agora }
      b.k = 0; b.y = 0
      if (b.puloEm !== null) {
        b.k = (agora - b.puloEm) / C.PULO_MS
        if (b.k >= 1) { b.k = 0; b.puloEm = null; b.livreEm = agora + 120 } else b.y = C.PULO_ALTURA * 4 * b.k * (1 - b.k)
      }
      const freio = Math.exp(-s * 6)
      b.ix *= freio; b.iz *= freio
      b.x += (dx * C.VEL + b.ix) * s; b.z += (dz * C.VEL + b.iz) * s
      if (dx || dz) b.rumo = Math.atan2(dx, dz)
      b.acao = tonto ? 'triste' : b.puloEm !== null ? 'saltar' : dx || dz ? 'andar' : 'parado'
    }
    const vivos = this.vivos().map(id => this.bonecos[id])
    separar(vivos, C.RAIO)
    for (const b of vivos) { const m = this.meio - C.RAIO; b.x = prender(b.x, -m, m); b.z = prender(b.z, -m, m) }
    if (this.valendo) this.bater()
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      if (this.valendo && b.vidas > 0) this.scores[id] = b.vidas * 100000 + agora
    }
  }

  bater() {
    for (const o of this.ondas) {
      const frente = this.frente(o)
      for (const id of this.vivos()) {
        const b = this.bonecos[id]
        if (o.molhou.includes(id) || Math.abs(b[o.eixo] - frente) > C.ESPESSURA) continue
        const lado = b[o.eixo === 'x' ? 'z' : 'x']
        if (o.alta ? Math.abs(lado - o.vao) <= o.largura / 2 : b.y > C.LIVRA) continue
        if (this.jogado < b.tontoAte + 900) continue
        o.molhou.push(id)
        b.vidas--; b.tontoAte = this.jogado + 550; b.puloEm = null; b.y = 0; b.k = 0
        const forca = b.vidas ? 7 : 9
        b.ix = o.eixo === 'x' ? o.sentido * forca : 0
        b.iz = o.eixo === 'z' ? o.sentido * forca : 0
        // Fora do jogo vale o tempo de pé; sempre abaixo de quem ainda tem boia.
        if (!b.vidas) { b.foraEm = this.jogado; this.scores[id] = this.jogado }
      }
    }
  }

  placar(id) { return this.bonecos[id].vidas }

  // Mesma entrada de um humano, com reação atrasada e erro sorteado por onda.
  pensar(id, sorte) {
    const b = this.bonecos[id]
    if (b.vidas <= 0) return null
    let perto = null, falta = Infinity
    for (const o of this.ondas) {
      const espera = Math.max(0, o.nasce + C.AVISO - this.jogado) / 1000
      const t = espera + (b[o.eixo] - this.frente(o)) * o.sentido / o.vel
      if (t > -.1 && t < falta) { perto = o; falta = t }
    }
    if (!perto) { const m = Math.max(Math.abs(b.x), Math.abs(b.z)); return { dir: m > 1.6 ? direcaoDe(-b.x, -b.z) : 0 } }
    if (b.mira?.onda !== perto.id) {
      const erra = sorte() < .13 + this.jogado / C.DURACAO * .16
      b.mira = { onda: perto.id, antes: erra ? entre(sorte, -.1, .02) : entre(sorte, .2, .42), desvio: entre(sorte, -.5, .5) * (erra ? 4.5 : 1), reage: this.jogado + entre(sorte, 250, 600) }
    }
    if (this.jogado < b.mira.reage) return null
    if (!perto.alta) return { dir: 0, botao: falta <= b.mira.antes && b.puloEm === null }
    const lado = perto.eixo === 'x' ? 'z' : 'x'
    const d = perto.vao + b.mira.desvio - b[lado]
    if (Math.abs(d) < .25) return { dir: 0 }
    return { dir: lado === 'x' ? direcaoDe(d, 0) : direcaoDe(0, d) }
  }
}
