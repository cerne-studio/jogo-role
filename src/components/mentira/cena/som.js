// Trilha e efeitos sintetizados na hora (nada de arquivo de áudio): mar, madeira rangendo, uma modinha de porão e os lances.
export function criarSom() {
  let ctx, mestre, trilha, ruido, timer, mudo = false, passo = 0, tensao = false, proximo = 0

  function ligar() {
    if (ctx) { ctx.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    mestre = ctx.createGain()
    mestre.gain.value = mudo ? 0 : 0.8
    mestre.connect(ctx.destination)
    trilha = ctx.createGain()
    trilha.gain.value = 0.5
    trilha.connect(mestre)
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = ruido.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // mar: ruído grave indo e voltando
    const mar = ctx.createBufferSource()
    mar.buffer = ruido
    mar.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 340
    const g = ctx.createGain()
    g.gain.value = 0.09
    const onda = ctx.createOscillator()
    onda.frequency.value = 0.13
    const fundo = ctx.createGain()
    fundo.gain.value = 0.055
    onda.connect(fundo).connect(g.gain)
    mar.connect(f).connect(g).connect(trilha)
    mar.start()
    onda.start()
    proximo = ctx.currentTime + 0.1
    timer = setInterval(compor, 120)
  }

  function nota(freq, quando, dura, { tipo = 'triangle', vol = 0.2, destino = mestre, ate, corte } = {}) {
    if (!ctx) return
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = tipo
    o.frequency.setValueAtTime(freq, quando)
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, quando + dura)
    g.gain.setValueAtTime(0.0001, quando)
    g.gain.exponentialRampToValueAtTime(vol, quando + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, quando + dura)
    let saida = o
    if (corte) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; o.connect(f); saida = f }
    saida.connect(g).connect(destino)
    o.start(quando)
    o.stop(quando + dura + 0.05)
  }

  function chiado(quando, dura, { freq = 2000, q = 1, vol = 0.3, tipo = 'bandpass', ate, destino = mestre } = {}) {
    if (!ctx) return
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = ruido
    f.type = tipo
    f.frequency.setValueAtTime(freq, quando)
    if (ate) f.frequency.exponentialRampToValueAtTime(ate, quando + dura)
    f.Q.value = q
    g.gain.setValueAtTime(vol, quando)
    g.gain.exponentialRampToValueAtTime(0.0001, quando + dura)
    s.connect(f).connect(g).connect(destino)
    s.start(quando)
    s.stop(quando + dura + 0.05)
  }

  // compasso 6/8 em ré menor, no jeito de sanfona; no suspense vira só o coração
  const BAIXO = [73.4, 73.4, 98, 110]
  const ACORDES = [[293.7, 349.2, 440], [293.7, 349.2, 440], [293.7, 392, 466.2], [277.2, 329.6, 440]]
  const MELODIA = [587, 0, 698, 659, 0, 587, 880, 0, 0, 784, 698, 659, 698, 0, 587, 523, 0, 587, 659, 0, 554, 440, 0, 0]
  function compor() {
    const colcheia = 0.24
    while (proximo < ctx.currentTime + 0.4) {
      if (tensao) {
        if (passo % 4 === 0) { nota(62, proximo, 0.18, { tipo: 'sine', vol: 0.7, ate: 40 }); nota(58, proximo + 0.24, 0.16, { tipo: 'sine', vol: 0.5, ate: 38 }) }
      } else {
        const compasso = Math.floor(passo / 6) % 4
        if (passo % 3 === 0) nota(BAIXO[compasso] * (passo % 6 ? 1.5 : 1), proximo, 0.4, { vol: 0.16, destino: trilha })
        else for (const n of ACORDES[compasso]) nota(n / 2, proximo, 0.17, { tipo: 'sawtooth', vol: 0.028, destino: trilha, corte: 1100 })
        const m = MELODIA[passo % MELODIA.length]
        if (m && Math.floor(passo / 48) % 2 === 1) nota(m, proximo, 0.34, { tipo: 'square', vol: 0.032, destino: trilha, corte: 1800 })
        if (passo % 37 === 20) nota(190, proximo, 0.7, { tipo: 'sawtooth', vol: 0.03, ate: 120, destino: trilha, corte: 600 })
      }
      proximo += colcheia
      passo++
    }
  }

  const agora = () => ctx?.currentTime ?? 0
  return {
    ligar,
    mudo: (v) => { mudo = v; if (mestre) mestre.gain.value = v ? 0 : 0.8 },
    fase(f) { tensao = f === 'mirando' },
    carta(n = 1) { for (let i = 0; i < n; i++) { chiado(agora() + i * 0.12, 0.16, { freq: 3200, ate: 900, vol: 0.35 }); chiado(agora() + i * 0.12 + 0.28, 0.07, { freq: 700, vol: 0.5 }) } },
    vez() { nota(660, agora(), 0.12, { vol: 0.12 }); nota(990, agora() + 0.08, 0.16, { vol: 0.1 }) },
    anuncio() { [294, 370, 440, 587].forEach((f, i) => nota(f, agora() + i * 0.11, i === 3 ? 0.9 : 0.25, { tipo: 'sawtooth', vol: 0.13, corte: 1900 })) },
    duvido() { nota(220, agora(), 0.5, { tipo: 'sawtooth', vol: 0.3, ate: 110, corte: 1400 }); chiado(agora(), 0.35, { freq: 180, vol: 0.8, tipo: 'lowpass' }) },
    virar(certa) { chiado(agora(), 0.1, { freq: 2400, vol: 0.4 }); (certa ? [784, 1175] : [196, 147]).forEach((f, i) => nota(f, agora() + 0.05 + i * 0.09, 0.3, { tipo: certa ? 'triangle' : 'square', vol: 0.14, corte: 1600 })) },
    tambor() { let t = agora() + 0.4; for (let i = 0; i < 22; i++) { chiado(t, 0.035, { freq: 3800, q: 6, vol: 0.7 }); t += 0.035 + i * i * 0.00035 } chiado(agora() + 3.5, 0.12, { freq: 1500, q: 4, vol: 0.9 }) },
    clique() { chiado(agora(), 0.06, { freq: 2600, q: 8, vol: 1 }); nota(140, agora(), 0.07, { tipo: 'square', vol: 0.2 }); [523, 659, 784].forEach((f, i) => nota(f, agora() + 0.45 + i * 0.09, 0.22, { vol: 0.12 })) },
    estouro() { chiado(agora(), 0.9, { freq: 900, ate: 90, vol: 1.6, tipo: 'lowpass' }); nota(150, agora(), 0.6, { tipo: 'sine', vol: 0.9, ate: 32 }); [392, 370, 349, 262].forEach((f, i) => nota(f, agora() + 0.9 + i * 0.28, i === 3 ? 0.8 : 0.26, { tipo: 'sawtooth', vol: 0.11, corte: 1200 })) },
    vitoria() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(f, agora() + i * 0.14, i === 6 ? 1.1 : 0.22, { tipo: 'square', vol: 0.11, corte: 2400 })) },
    fechar() { clearInterval(timer); ctx?.close(); ctx = null },
  }
}
