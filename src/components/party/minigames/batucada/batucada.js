import { entre, Minigame } from '../base.js'

// Batucada: aperte quando a batida chegar no tambor. Janela folgada: o toque ainda viaja do celular até a TV.
export const BATUCADA = { DURACAO: 34000, CERTO: 130, BOM: 260, VIAGEM: 1600, ATRASO: 70 }
const C = BATUCADA
// desenhos de um compasso (em meios-tempos), do mais fácil ao mais quebrado
const LEVADAS = [[0, 4], [0, 2, 4], [0, 2, 4, 6], [0, 3, 4, 6], [0, 3, 6], [0, 2, 3, 6], [0, 1, 3, 4, 6], [0, 2, 3, 5, 6]]

export class Batucada extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('batucada', decisao, { ...opcoes, duracao: C.DURACAO })
    const n = this.participantes.length, s = this.sorte
    this.participantes.forEach((id, i) => { this.bonecos[id] = { x: (i - (n - 1) / 2) * Math.min(3.4, 16 / n), z: 0, y: 0, k: 0, rumo: 0, acao: 'parado', proxima: 0, seguidas: 0, bateuEm: -9999, nota: null, plano: null } })
    this.notas = []
    let t = 1500, compasso = 0
    while (t < C.DURACAO - 2600) {
      const p = t / C.DURACAO, meio = 60000 / (104 + p * 34) / 2, nivel = Math.min(LEVADAS.length - 1, Math.floor(p * 7 + s() * 2))
      for (const passo of LEVADAS[nivel]) this.notas.push({ id: this.notas.length, em: t + passo * meio, dobro: compasso % 4 === 3 && passo === 0, julgada: {} })
      t += meio * 8; compasso++
    }
  }
  passo() {
    const agora = this.jogado
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      b.acao = agora - b.bateuEm < 260 ? 'comemorar' : 'parado'
      if (!this.valendo) continue
      // nota que passou da janela conta como perdida
      while (b.proxima < this.notas.length && agora > this.notas[b.proxima].em + C.BOM + C.ATRASO) { const n = this.notas[b.proxima++]; if (!n.julgada[id]) { n.julgada[id] = 'perdeu'; b.seguidas = 0; b.nota = { tipo: 'perdeu', em: agora } } }
      if (!this.apertou(id)) continue
      this.gastarAperto(id); b.bateuEm = agora
      const n = this.notas[b.proxima], d = n ? agora - C.ATRASO - n.em : Infinity
      if (Math.abs(d) > C.BOM) { this.scores[id] = Math.max(0, this.scores[id] - 20); b.seguidas = 0; b.nota = { tipo: 'fora', em: agora }; continue }
      const certo = Math.abs(d) <= C.CERTO
      n.julgada[id] = certo ? 'certo' : 'bom'; b.proxima++; b.seguidas++
      this.scores[id] += (certo ? 100 : 50) * (n.dobro ? 2 : 1) + Math.min(5, Math.floor(b.seguidas / 4)) * 10 + (C.BOM - Math.abs(d)) / 1000
      b.nota = { tipo: certo ? 'certo' : 'bom', em: agora }
    }
  }
  acabou() { return this.jogado > (this.notas.at(-1)?.em ?? 0) + 900 }
  get falta() { return Math.max(0, (this.notas.at(-1)?.em ?? 0) + 900 - this.jogado) }
  placar(id) { return Math.round(this.scores[id]) }
  pensar(id, sorte) {
    const b = this.bonecos[id], n = this.notas[b.proxima]
    if (!n) return null
    if (b.plano?.id !== n.id) {
      b.mao ??= entre(sorte, 70, 135) // cada bot tem a sua mão
      b.plano = { id: n.id, em: sorte() < .07 ? Infinity : n.em + C.ATRASO + entre(sorte, -1, 1) * b.mao + entre(sorte, -1, 1) * b.mao, feito: false }
    }
    if (b.plano.feito || this.jogado < b.plano.em) return null
    b.plano.feito = true
    return { botao: true }
  }
}
