// Som todo sintetizado na hora (nenhum arquivo): motores, efeitos e uma música original por clima de pista.
const nota = (n) => 440 * 2 ** ((n - 69) / 12)
// raiz + graus por compasso, andamento e timbre; melodia em graus da escala (null = pausa)
const MUSICAS = {
  praia: { bpm: 138, raiz: 60, escala: [0, 2, 4, 5, 7, 9, 11], acordes: [0, 4, 5, 3], onda: 'square', mel: [4, null, 4, 5, 7, null, 5, 4, 2, null, 4, null, 1, 2, null, null, 4, null, 7, 8, 9, null, 7, null, 5, 4, 2, null, 4, null, null, null] },
  canyon: { bpm: 144, raiz: 57, escala: [0, 2, 3, 5, 7, 9, 10], acordes: [0, 6, 3, 0], onda: 'sawtooth', mel: [0, 0, null, 2, 3, null, 2, 0, 6, null, 4, null, 0, null, null, 2, 4, null, 4, 5, 4, null, 2, null, 3, 2, 0, null, 6, null, 0, null] },
  neon: { bpm: 128, raiz: 53, escala: [0, 2, 3, 5, 7, 8, 10], acordes: [0, 5, 2, 6], onda: 'sawtooth', mel: [7, null, null, 6, null, null, 4, null, 5, null, null, 4, null, 2, null, null, 7, null, null, 9, null, null, 8, null, 6, null, 4, null, 6, null, null, null] },
  neve: { bpm: 134, raiz: 62, escala: [0, 2, 4, 5, 7, 9, 11], acordes: [0, 5, 3, 4], onda: 'triangle', mel: [7, null, 9, null, 11, 9, 7, null, 5, null, 7, null, 4, null, null, null, 3, null, 5, null, 7, 5, 3, null, 4, 5, 6, null, 7, null, null, null] },
  outono: { bpm: 150, raiz: 55, escala: [0, 2, 4, 5, 7, 9, 10], acordes: [0, 0, 3, 4], onda: 'square', mel: [0, 2, 4, null, 4, null, 5, 4, 2, null, 0, null, 2, null, null, null, 3, null, 5, 7, null, 7, 5, null, 4, null, 6, 4, 2, 1, 0, null] },
  espaco: { bpm: 140, raiz: 59, escala: [0, 2, 3, 5, 7, 9, 10], acordes: [0, 3, 6, 4], onda: 'triangle', mel: [4, 7, null, 9, null, 7, 4, null, 3, 5, null, 7, null, 5, 3, null, 6, 8, null, 10, null, 8, 6, null, 4, null, 6, null, 8, null, 7, null] },
}

export class Som {
  constructor() {
    const C = window.AudioContext || window.webkitAudioContext
    this.a = C ? new C() : null
    this.motores = {}
    if (!this.a) return
    const comp = this.a.createDynamicsCompressor()
    comp.connect(this.a.destination)
    this.geral = this.a.createGain()
    this.geral.connect(comp)
    this.trilha = this.a.createGain()
    this.trilha.gain.value = 0.16
    this.trilha.connect(this.geral)
    const n = this.a.sampleRate
    this.ruido = this.a.createBuffer(1, n, n)
    const d = this.ruido.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  }
  ligar() { this.a?.resume() }
  mudo(m) { if (this.a) this.geral.gain.value = m ? 0 : 1 }

  tom(f0, f1, dur, vol = 0.2, onda = 'square', quando = 0, saida = this.geral) {
    if (!this.a) return
    const t = this.a.currentTime + quando, o = this.a.createOscillator(), g = this.a.createGain()
    o.type = onda
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g).connect(saida)
    o.start(t)
    o.stop(t + dur)
  }
  chiado(freq, dur, vol = 0.2, quando = 0, tipo = 'bandpass', saida = this.geral) {
    if (!this.a) return
    const t = this.a.currentTime + quando, s = this.a.createBufferSource(), f = this.a.createBiquadFilter(), g = this.a.createGain()
    s.buffer = this.ruido
    f.type = tipo
    f.frequency.value = freq
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    s.connect(f).connect(g).connect(saida)
    s.start(t, Math.random() * 0.5)
    s.stop(t + dur)
  }

  evento(tipo, extra) {
    if (!this.a) return
    const T = (...x) => this.tom(...x)
    if (tipo === 'bipe') T(440, 440, 0.18, 0.22)
    else if (tipo === 'ja') { T(880, 880, 0.5, 0.25); T(1320, 1320, 0.4, 0.1) }
    else if (tipo === 'turbo') { this.chiado(900, 0.6, 0.35); T(180, 620, 0.45, 0.14, 'sawtooth') }
    else if (tipo === 'faisca') T(900, 1500, 0.1, 0.1, 'triangle')
    else if (tipo === 'pulo') T(260, 520, 0.12, 0.1, 'triangle')
    else if (tipo === 'rampa') T(300, 900, 0.35, 0.12, 'triangle')
    else if (tipo === 'manobra') [0, 4, 7, 12].forEach((n, i) => T(nota(76 + n), nota(76 + n), 0.12, 0.12, 'square', i * 0.05))
    else if (tipo === 'caixa') [0, 7, 12].forEach((n, i) => T(nota(72 + n), nota(72 + n), 0.1, 0.1, 'triangle', i * 0.04))
    else if (tipo === 'item') { T(1050, 1050, 0.08, 0.12); T(1400, 1400, 0.16, 0.12, 'square', 0.08) }
    else if (tipo === 'golpe') { T(500, 70, 0.6, 0.25, 'sawtooth'); this.chiado(400, 0.4, 0.4) }
    else if (tipo === 'batida') this.chiado(240, 0.14, 0.4)
    else if (tipo === 'escudo') T(1200, 500, 0.3, 0.16, 'triangle')
    else if (tipo === 'choque') T(1800, 200, 0.4, 0.12, 'sawtooth')
    else if (tipo === 'usar') { if (extra === 'missil') this.chiado(1500, 0.7, 0.28); else if (extra === 'overdrive') [0, 4, 7, 11, 14].forEach((n, i) => T(nota(67 + n), nota(67 + n), 0.16, 0.13, 'square', i * 0.06)); else T(600, 240, 0.2, 0.14, 'square') }
    else if (tipo === 'volta') [0, 5].forEach((n, i) => T(nota(79 + n), nota(79 + n), 0.14, 0.14, 'square', i * 0.12))
    else if (tipo === 'final') [0, 0, 4, 7].forEach((n, i) => T(nota(76 + n), nota(76 + n), 0.13, 0.17, 'square', i * 0.12))
    else if (tipo === 'corte') { T(220, 110, 0.7, 0.2, 'sawtooth'); T(330, 165, 0.7, 0.12, 'sawtooth') }
    else if (tipo === 'chegou') [0, 4, 7, 12, 16].forEach((n, i) => T(nota(67 + n), nota(67 + n), 0.3, 0.15, 'square', i * 0.1))
    else if (tipo === 'clique') T(700, 900, 0.06, 0.08, 'triangle')
  }

  // um motor por jogador humano
  motor(id, v, vmax, drift, ativo) {
    if (!this.a) return
    let m = this.motores[id]
    if (!m) {
      if (!ativo) return
      const o1 = this.a.createOscillator(), o2 = this.a.createOscillator(), f = this.a.createBiquadFilter(), g = this.a.createGain()
      o1.type = 'sawtooth'
      o2.type = 'square'
      f.type = 'lowpass'
      g.gain.value = 0
      o1.connect(f)
      o2.connect(f)
      f.connect(g).connect(this.geral)
      const s = this.a.createBufferSource(), sf = this.a.createBiquadFilter(), sg = this.a.createGain()
      s.buffer = this.ruido
      s.loop = true
      sf.type = 'bandpass'
      sf.frequency.value = 1700
      sf.Q.value = 3
      sg.gain.value = 0
      s.connect(sf).connect(sg).connect(this.geral)
      o1.start(); o2.start(); s.start()
      m = this.motores[id] = { o1, o2, f, g, s, sg }
    }
    const t = this.a.currentTime, r = Math.min(1.4, Math.abs(v) / vmax)
    const marcha = r < 0.35 ? r / 0.35 : r < 0.7 ? (r - 0.35) / 0.35 : (r - 0.7) / 0.5
    const hz = 52 + r * 48 + marcha * 34
    m.o1.frequency.setTargetAtTime(hz, t, 0.05)
    m.o2.frequency.setTargetAtTime(hz * 0.502, t, 0.05)
    m.f.frequency.setTargetAtTime(320 + r * 900, t, 0.08)
    m.g.gain.setTargetAtTime(ativo ? 0.045 : 0, t, 0.08)
    m.sg.gain.setTargetAtTime(ativo && drift ? 0.05 : 0, t, 0.05)
  }
  pararMotores() {
    for (const m of Object.values(this.motores)) { m.o1.stop(); m.o2.stop(); m.s.stop() }
    this.motores = {}
  }

  tocar(tema, acelera = 1) {
    if (!this.a) return
    this.pararMusica()
    const M = MUSICAS[tema] ?? MUSICAS.praia
    let passo = 0, quando = this.a.currentTime + 0.1
    this.ritmo = acelera
    const grau = (g) => M.raiz + M.escala[((g % 7) + 7) % 7] + 12 * Math.floor(g / 7)
    this.timer = setInterval(() => {
      while (quando < this.a.currentTime + 0.25) {
        const d = 60 / (M.bpm * this.ritmo) / 2, q = quando - this.a.currentTime
        const c = M.acordes[Math.floor(passo / 8) % 4], n = passo % 8, S = this.trilha
        this.tom(nota(grau(c) - 24 + (n % 4 === 3 ? 12 : 0)), nota(grau(c) - 24), d * 0.85, 0.5, 'triangle', q, S)
        if (n % 2 === 1) for (const k of [0, 2, 4]) this.tom(nota(grau(c + k)), nota(grau(c + k)), d * 0.5, 0.09, 'sawtooth', q, S)
        const m = M.mel[passo % 32]
        // a melodia descansa um ciclo a cada quatro pra não cansar
        if (m !== null && Math.floor(passo / 32) % 4 !== 2) this.tom(nota(grau(m) + 12), nota(grau(m) + 12), d * 1.3, 0.2, M.onda, q, S)
        if (n % 4 === 0) this.tom(150, 42, 0.16, 0.9, 'sine', q, S)
        if (n % 4 === 2) this.chiado(1900, 0.13, 0.5, q, 'highpass', S)
        this.chiado(8000, 0.04, n % 2 ? 0.22 : 0.12, q, 'highpass', S)
        quando += d
        passo++
      }
    }, 80)
  }
  acelerar(r) { this.ritmo = r }
  pararMusica() { clearInterval(this.timer) }
  destruir() { this.pararMusica(); this.pararMotores(); this.a?.close() }
}
