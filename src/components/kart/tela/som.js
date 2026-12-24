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
    else if (tipo === 'largada') { if (extra === 'afogou') [0, 0.16, 0.36, 0.6].forEach((q, i) => { T(150 - i * 22, 48, 0.14, 0.3, 'sawtooth', q); this.chiado(260, 0.12, 0.45, q) }); else { this.chiado(700, 0.9, extra === 'perfeita' ? 0.5 : 0.25); T(130, extra === 'perfeita' ? 760 : 420, 0.6, 0.18, 'sawtooth') } }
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
    else if (tipo === 'congelou') { [0, 5, 9, 14].forEach((n, i) => T(nota(88 + n), nota(88 + n), 0.22, 0.1, 'triangle', i * 0.03)); this.chiado(5200, 0.35, 0.3) }
    else if (tipo === 'solta') this.chiado(3200, 0.07, 0.25)
    else if (tipo === 'grudou') { T(320, 90, 0.35, 0.22, 'triangle'); T(210, 60, 0.4, 0.14, 'square', 0.05) }
    else if (tipo === 'roubou') [0, 4, 9].forEach((n, i) => T(nota(74 + n), nota(81 + n), 0.12, 0.13, 'triangle', i * 0.07))
    else if (tipo === 'roubado') [7, 3, 0].forEach((n, i) => T(nota(62 + n), nota(60 + n), 0.16, 0.13, 'square', i * 0.09))
    else if (tipo === 'mato') this.chiado(2600, 0.3, 0.4)
    else if (tipo === 'atalho') [0, 7, 12, 19].forEach((n, i) => T(nota(70 + n), nota(70 + n), 0.16, 0.12, 'triangle', 0.1 + i * 0.06))
    else if (tipo === 'usar') { if (extra === 'gigante') [0, 1, 2, 3, 4].forEach((i) => T(90 + i * 45, 150 + i * 60, 0.16, 0.2, 'square', i * 0.09)); else if (extra === 'jato') { this.chiado(1100, 1.6, 0.5); T(120, 1100, 1.1, 0.14, 'sawtooth') } else if (extra === 'grave') { T(110, 28, 0.8, 0.75, 'sine'); this.chiado(160, 0.4, 0.5, 0, 'lowpass') } else if (extra === 'tornado') { this.chiado(500, 1.2, 0.45); this.chiado(900, 1, 0.3, 0.2) } else if (extra === 'ima') T(90, 420, 0.7, 0.16, 'sawtooth'); else if (extra === 'gelo') { T(1500, 700, 0.2, 0.13, 'triangle'); this.chiado(4500, 0.2, 0.2) } else if (extra === 'chiclete') T(500, 130, 0.22, 0.2, 'sine'); else if (extra === 'missil') this.chiado(1500, 0.7, 0.28); else if (extra === 'overdrive') [0, 4, 7, 11, 14].forEach((n, i) => T(nota(67 + n), nota(67 + n), 0.16, 0.13, 'square', i * 0.06)); else T(600, 240, 0.2, 0.14, 'square') }
    else if (tipo === 'volta') [0, 5].forEach((n, i) => T(nota(79 + n), nota(79 + n), 0.14, 0.14, 'square', i * 0.12))
    else if (tipo === 'final') [0, 0, 4, 7].forEach((n, i) => T(nota(76 + n), nota(76 + n), 0.13, 0.17, 'square', i * 0.12))
    else if (tipo === 'corte') { T(220, 110, 0.7, 0.2, 'sawtooth'); T(330, 165, 0.7, 0.12, 'sawtooth') }
    else if (tipo === 'chegou') [0, 4, 7, 12, 16].forEach((n, i) => T(nota(67 + n), nota(67 + n), 0.3, 0.15, 'square', i * 0.1))
    else if (tipo === 'clique') T(700, 900, 0.06, 0.08, 'triangle')
  }

  // um motor por jogador humano; n = quantos tocam juntos, pra soma não estourar
  motor(id, v, vmax, drift, ativo, n = 1, forte = false) {
    if (!this.a) return
    let m = this.motores[id]
    if (!m) {
      if (!ativo) return
      const o1 = this.a.createOscillator(), o2 = this.a.createOscillator(), o3 = this.a.createOscillator(), f = this.a.createBiquadFilter(), g = this.a.createGain()
      o1.type = 'sawtooth'
      o2.type = 'square'
      o3.type = 'sawtooth' // segundo cilindro, um tico desafinado: engrossa o ronco
      o3.connect(f)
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
      o1.start(); o2.start(); o3.start(); s.start()
      m = this.motores[id] = { o1, o2, o3, f, g, s, sg }
    }
    const t = this.a.currentTime, r = Math.min(1.4, Math.abs(v) / vmax)
    const marcha = r < 0.35 ? r / 0.35 : r < 0.7 ? (r - 0.35) / 0.35 : (r - 0.7) / 0.5
    const hz = 52 + r * 48 + marcha * 34
    m.o1.frequency.setTargetAtTime(hz, t, 0.05)
    m.o2.frequency.setTargetAtTime(hz * 0.502, t, 0.05)
    m.o3.frequency.setTargetAtTime(hz * 1.013, t, 0.05)
    m.f.frequency.setTargetAtTime(380 + r * 1150 + (forte ? 700 : 0), t, 0.08)
    m.g.gain.setTargetAtTime(ativo ? ((0.052 + r * 0.02) * (forte ? 1.25 : 1)) / Math.sqrt(n) : 0, t, 0.08)
    m.sg.gain.setTargetAtTime(ativo && drift ? 0.05 : 0, t, 0.05)
  }
  pararMotores() {
    for (const m of Object.values(this.motores)) { m.o1.stop(); m.o2.stop(); m.o3.stop(); m.s.stop() }
    this.motores = {}
  }

  // Última volta: a banda para, rufo de caixa subindo, fanfarra, e a música volta mais rápida, um tom acima e com mais camadas.
  ultimaVolta() {
    if (!this.a || this.fim) return
    this.fim = true
    const S = this.trilha, b = 0.11, M = this.M
    this.quando = this.a.currentTime + b * 18
    this.passo = 0
    this.ritmo = 1.16
    this.tom_ = 2
    for (let i = 0; i < 16; i++) this.chiado(1500 + i * 90, 0.07, 0.35 + i * 0.05, i * b, 'highpass', S)
    this.tom(120, 900, b * 16, 0.35, 'sawtooth', 0, S)
    ;[[0, 0], [2, 0], [3, 0], [4, 4], [8, 7], [12, 12], [14, 11], [16, 14]].forEach(([p, n]) => { for (const v of [0, 4, 7]) this.tom(nota(M.raiz + 14 + n + v), nota(M.raiz + 14 + n + v), p >= 12 ? 0.34 : 0.17, v ? 0.3 : 0.55, 'square', p * b, S) })
    this.chiado(6000, 1.4, 0.9, b * 16, 'highpass', S) // prato
    this.tom(160, 34, 0.5, 1, 'sine', b * 16, S)
  }

  // brilho = alguém com poder forte ligado (gigante, overdrive, jato): entra um arpejo por cima
  brilhar(sim) { this.brilho = sim }

  tocar(tema) {
    if (!this.a) return
    this.pararMusica()
    const M = MUSICAS[tema] ?? MUSICAS.praia
    Object.assign(this, { M, passo: 0, quando: this.a.currentTime + 0.1, ritmo: 1, tom_: 0, fim: false, brilho: false })
    const grau = (g) => M.raiz + this.tom_ + M.escala[((g % 7) + 7) % 7] + 12 * Math.floor(g / 7)
    this.timer = setInterval(() => {
      while (this.quando < this.a.currentTime + 0.25) {
        const { passo, fim } = this, d = 60 / (M.bpm * this.ritmo) / 2, q = Math.max(0, this.quando - this.a.currentTime)
        const c = M.acordes[Math.floor(passo / 8) % 4], n = passo % 8, S = this.trilha
        this.tom(nota(grau(c) - 24 + (n % 4 === 3 ? 12 : 0)), nota(grau(c) - 24), d * 0.85, 0.5, 'triangle', q, S)
        if (n % 2 === 1) for (const k of [0, 2, 4]) this.tom(nota(grau(c + k)), nota(grau(c + k)), d * 0.5, 0.09, 'sawtooth', q, S)
        const m = M.mel[passo % 32]
        // a melodia descansa um ciclo a cada quatro pra não cansar
        if (m !== null && (fim || Math.floor(passo / 32) % 4 !== 2)) { this.tom(nota(grau(m) + 12), nota(grau(m) + 12), d * 1.3, 0.2, M.onda, q, S); if (fim) this.tom(nota(grau(m + 2) + 12), nota(grau(m + 2) + 12), d * 1.1, 0.12, M.onda, q, S) }
        if (this.brilho) for (const k of [0, 1]) this.tom(nota(grau(c + [0, 2, 4, 7][(passo * 2 + k) % 4]) + 24), nota(grau(c + [0, 2, 4, 7][(passo * 2 + k) % 4]) + 24), d * 0.45, 0.16, 'square', q + (k * d) / 2, S)
        if (fim && n % 2 === 1) { this.tom(130, 45, 0.1, 0.5, 'sine', q, S); this.chiado(7000, 0.03, 0.25, q + d / 2, 'highpass', S) }
        if (n % 4 === 0) this.tom(150, 42, 0.16, 0.9, 'sine', q, S)
        if (n % 4 === 2) this.chiado(1900, 0.13, 0.5, q, 'highpass', S)
        this.chiado(8000, 0.04, n % 2 ? 0.22 : 0.12, q, 'highpass', S)
        this.quando += d
        this.passo++
      }
    }, 80)
  }
  pararMusica() { clearInterval(this.timer) }
  destruir() { this.pararMusica(); this.pararMotores(); this.a?.close() }
}
