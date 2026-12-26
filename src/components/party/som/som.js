import { TEMAS } from './temas.js'

// Tudo sintetizado na hora com WebAudio: música em volume baixo, efeitos por cima.
const hz = n => 440 * 2 ** ((n - 69) / 12), COMPASSO = 16, ADIANTE = .3
const GRAUS = '0123456789abcde'

export class Som {
  constructor() {
    const C = window.AudioContext || window.webkitAudioContext
    this.a = C ? new C() : null
    if (!this.a) return
    const comp = this.a.createDynamicsCompressor(); comp.connect(this.a.destination)
    this.geral = this.a.createGain(); this.geral.connect(comp)
    this.trilha = this.a.createGain(); this.trilha.gain.value = 0; this.trilha.connect(this.geral)
    const n = this.a.sampleRate; this.ruido = this.a.createBuffer(1, n, n)
    const d = this.ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    this.tema = null; this.pressa = 1
    this.timer = setInterval(() => this.compor(), 90)
  }
  // O navegador só solta som depois de um toque na TV.
  get travado() { return !!this.a && this.a.state !== 'running' }
  ligar() { this.a?.resume().catch(() => {}) }
  mudo(sim) { this.geral?.gain.setTargetAtTime(sim ? 0 : 1, this.a.currentTime, .03) }

  tom(f0, f1, dur, vol, onda = 'square', quando = 0, saida = this.geral) {
    const t = this.a.currentTime + Math.max(0, quando), o = this.a.createOscillator(), g = this.a.createGain()
    o.type = onda; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + dur)
    o.connect(g).connect(saida); o.start(t); o.stop(t + dur + .02)
  }
  chiado(freq, dur, vol, quando = 0, tipo = 'bandpass', saida = this.geral) {
    const t = this.a.currentTime + Math.max(0, quando), s = this.a.createBufferSource(), f = this.a.createBiquadFilter(), g = this.a.createGain()
    s.buffer = this.ruido; f.type = tipo; f.frequency.value = freq
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur)
    s.connect(f).connect(g).connect(saida); s.start(t, Math.random() * .5); s.stop(t + dur)
  }

  // ── música ──
  tocar(tema) {
    if (!this.a || tema === this.tema) return
    const g = this.trilha.gain, t = this.a.currentTime
    g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .06) // a anterior some rápido; a nova entra em seguida
    this.tema = tema; this.passo = 0; this.pressa = 1; this.quando = t + .35
    if (tema) g.setTargetAtTime(.2, t + .3, .08)
  }
  apressar(sim) { this.pressa = sim ? 1.14 : 1 }
  compor() {
    const T = TEMAS[this.tema]
    if (!T || this.travado) return
    const agora = this.a.currentTime
    if (this.quando < agora - .5) this.quando = agora + .05 // aba ficou parada: segue daqui, sem despejar as notas perdidas
    while (this.quando < agora + ADIANTE) { this.nota(T, this.passo, this.quando - agora); this.quando += 60 / (T.bpm * this.pressa) / 4; this.passo++ }
  }
  nota(T, passo, q) {
    const S = this.trilha, i = passo % COMPASSO, compasso = Math.floor(passo / COMPASSO), parte = Math.floor(compasso / 4) % 4, d = 60 / (T.bpm * this.pressa) / 4
    const grau = g => T.raiz + T.escala[((g % 7) + 7) % 7] + 12 * Math.floor(g / 7), acorde = T.acordes[compasso % 4]
    const b = T.baixo[i]
    if (b !== '.') { const f = hz(grau(acorde) - 24 + (b === '5' ? 7 : b === '8' ? 12 : 0)); this.tom(f, f, d * 2.6, .55, 'triangle', q, S) }
    if (T.base[i] === 'x') for (const k of [0, 2, 4]) { const f = hz(grau(acorde + k)); this.tom(f, f, d * 1.5, .085, 'sawtooth', q, S) }
    // a melodia entra em três de cada quatro partes: A, A, B e uma só de batucada, para não cansar
    const linha = parte === 3 ? null : (parte === 2 ? T.b : T.a)[compasso % 4]
    if (linha && GRAUS.includes(linha[i])) {
      let dura = 1; while (i + dura < COMPASSO && linha[i + dura] === '-') dura++
      const f = hz(grau(GRAUS.indexOf(linha[i])) + 12); this.tom(f, f, d * (dura + .7), .17, T.onda, q, S)
      if (parte === 2) { const g = hz(grau(GRAUS.indexOf(linha[i]) + 2) + 12); this.tom(g, g, d * (dura + .4), .07, 'triangle', q, S) }
    }
    for (const [peca, desenho] of Object.entries(T.ritmo)) if (desenho[i] !== '.') this.bater(peca, desenho[i] === 'x' ? 1 : .45, q)
  }
  bater(peca, v, q) {
    const S = this.trilha
    if (peca === 'bumbo') this.tom(140, 44, .17, .9 * v, 'sine', q, S)
    else if (peca === 'caixa') this.chiado(1900, .1, .42 * v, q, 'highpass', S)
    else if (peca === 'aro') this.tom(1750, 1500, .035, .2 * v, 'triangle', q, S)
    else if (peca === 'ganza') this.chiado(7500, .04, .22 * v, q, 'highpass', S)
    else if (peca === 'triangulo') this.tom(4200, 4200, v === 1 ? .16 : .04, .05, 'sine', q, S)
    else if (peca === 'tamborim') { this.tom(900, 700, .04, .22 * v, 'triangle', q, S); this.chiado(3500, .03, .2 * v, q, 'bandpass', S) }
    else if (peca === 'agogo') { const f = v === 1 ? 1180 : 880; this.tom(f, f, .12, .13, 'triangle', q, S) }
    else if (peca === 'prato') this.chiado(9000, .09, .16 * v, q, 'highpass', S)
  }

  // ── efeitos ── nomes de som/novidades.js; `n` varia altura ou quantidade
  efeito(nome, n = 0) {
    if (!this.a || this.travado) return
    const T = (f0, f1, dur, vol, onda, q) => this.tom(f0, f1, dur, vol, onda, q), acorde = (notas, passo, dur, vol, onda = 'square') => notas.forEach((m, i) => T(hz(m), hz(m), dur, vol, onda, i * passo))
    if (nome === 'vez') acorde([72, 79], .09, .2, .1, 'triangle')
    else if (nome === 'dado') { for (let i = 0; i < 9; i++) this.chiado(900 + (i % 3) * 500, .05, .22, .25 + i * i * .021); T(220, 110, .16, .3, 'triangle', 2.15); acorde([79, 84], .07, .16, .1, 'triangle') }
    else if (nome === 'passo') T(hz(67 + [0, 2, 4, 7, 9][n % 5] + 12 * Math.floor((n % 10) / 5)), hz(74 + [0, 2, 4, 7, 9][n % 5]), .1, .1, 'triangle', .28)
    else if (nome === 'ganhou') for (let i = 0; i < n; i++) { T(1180, 1180, .06, .07, 'square', 1.35 + i * .09); T(1570, 1570, .13, .07, 'square', 1.4 + i * .09) }
    else if (nome === 'perdeu') [0, 1, 2].forEach(i => T(hz(64 - i * 3), hz(61 - i * 3), .16, .12, 'square', .2 + i * .12))
    else if (nome === 'trofeu') { acorde([67, 71, 74, 79, 83, 86, 91], .09, .4, .12); this.chiado(6000, .9, .12, .6, 'highpass') }
    else if (nome === 'trofeuMudou') acorde([84, 79, 76, 72, 76, 79], .07, .16, .09, 'triangle')
    else if (nome === 'item') acorde([72, 76, 81], .06, .16, .1, 'triangle')
    else if (nome === 'sorteio') { for (let i = 0; i < 6; i++) T(hz(60 + i * 2), hz(61 + i * 2), .08, .1, 'square', i * .07); acorde([79, 74], .42, .3, .08, 'triangle') }
    else if (nome === 'duelo') { T(98, 98, .5, .2, 'sawtooth', 0); T(147, 147, .5, .14, 'sawtooth', .16); this.chiado(400, .3, .25) }
    else if (nome === 'caminho') acorde([67, 72, 76], .13, .3, .1, 'triangle')
    else if (nome === 'conta') T(523, 523, .16, .18)
    else if (nome === 'ja') { T(1046, 1046, .45, .18); T(1568, 1568, .4, .07) }
    else if (nome === 'ponto') T(hz(76 + (n * 2) % 12), hz(83 + (n * 2) % 12), .08, .07, 'triangle', 0)
    else if (nome === 'ai') { T(420, 90, .28, .16, 'sawtooth', 0); this.chiado(300, .15, .25) }
    else if (nome === 'tictac') T(1300, 1100, .04, .1, 'triangle', 0)
    else if (nome === 'apito') { for (const q of [0, .22]) { T(2350, 2400, .16, .08, 'square', q); this.chiado(3000, .16, .1, q) } }
    else if (nome === 'vitoria') acorde([67, 67, 72, 76, 79], .1, .32, .12)
    else if (nome === 'rufo') { for (let i = 0; i < 18; i++) this.chiado(1500, .05, .08 + i * .012, i * .045, 'highpass'); acorde([72, 76, 79, 84], .02, .5, .08); }
    else if (nome === 'fim') { acorde([60, 64, 67, 72, 76, 79, 84], .1, .5, .12); [72, 76, 79, 84].forEach(m => T(hz(m), hz(m), 1.4, .09, 'square', .8)); this.chiado(6000, 1.4, .2, .8, 'highpass') }
  }
  fechar() { clearInterval(this.timer); this.a?.close().catch(() => {}) }
}
