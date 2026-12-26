import { supabase } from '../../../lib/supabase.js'
import { BOTOES, ENTRADA_RESERVA_MIN_MS, ENTRADA_RESERVA_MS, FOTO_HZ, FOTO_RESERVA_HZ } from '../motor/entrada.js'
import { ritmo } from './ritmo.js'

// Celular <-> TV. O Supabase Realtime (só broadcast, sem tabela) apresenta os dois; depois o comando vai direto
// pelo Wi-Fi via WebRTC. Se a rede bloquear a conexão direta, tudo segue pelo próprio broadcast (um pouco mais lento).
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
export const novoCodigo = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
export { BOTOES } from '../motor/entrada.js'

function abrirCanal(codigo, aoReceber, aoLigar, prefixo = 'kart', sufixo = '') {
  if (!supabase) return { enviar() {}, fechar() {} }
  const canal = supabase.channel(`${prefixo}:${codigo}${sufixo}`, { config: { broadcast: { self: false, ack: false } } })
  let ligado = false
  canal.on('broadcast', { event: 'm' }, ({ payload }) => aoReceber(payload)).subscribe((estado) => {
    ligado = estado === 'SUBSCRIBED'
    aoLigar(ligado, estado)
  })
  return { enviar: (payload) => { if (ligado) canal.send({ type: 'broadcast', event: 'm', payload }) }, ligado: () => ligado, fechar: () => supabase.removeChannel(canal) }
}

// Lado da TV. eventos: aoEntrar(id, dados), aoSair(id), aoMensagem(id, msg), aoEntrada(id, volante, botoes, n), aoLigar(bool)
export class RedeTv {
  constructor(codigo, eventos, { prefixo = 'kart', webrtc = true, privado = false } = {}) {
    this.ev = eventos
    this.webrtc = webrtc
    this.privado = privado
    this.party = prefixo !== 'kart'
    this.c = new Map()
    this.codigo = codigo; this.prefixo = prefixo
    this.canal = abrirCanal(codigo, (m) => this.sinal(m, false), eventos.aoLigar, prefixo)
    this.ronda = setInterval(() => this.vigiar(), 1000)
    this.visibilidade = () => { if (!document.hidden) this.acordar() }
    document.addEventListener('visibilitychange', this.visibilidade)
  }
  canalPrivado(c) {
    if (!this.privado || c.privadoCanal) return
    c.privadoCanal = abrirCanal(this.codigo, (m) => this.sinal(m, true), () => {}, this.prefixo, `:${c.id}`)
  }
  sinal(m, privado) {
    if (!m?.de || m.de === 'tv' || m.de === 'teclado') return // ids reservados: a tela e o anfitrião
    let c = this.c.get(m.de)
    if (m.t === 'oi') {
      if (!c) { c = { id: m.de }; this.c.set(m.de, c) }
      // Um oi pela sala sempre volta à sala: pode ser um celular recarregado ou
      // que desistiu do canal individual. O privado só vale após os dois lados.
      if (!privado) { c.privado = false; c.pc?.close(); c.pc = c.cmd = c.msg = null }
      else if (!c.privadoCanal?.ligado()) return
      c.n = undefined
      c.visto = performance.now()
      c.saiu = false
      if (this.ev.aoEntrar(m.de, m) === false) { this.c.delete(m.de); return }
      if (privado) { c.privado = true; this.enviar(c.id, { t: 'privadoOk' }) }
      else this.canalPrivado(c)
      return
    }
    if (!c) { this.canal.enviar({ de: 'tv', para: m.de, t: 'reentrar' }); return }
    c.visto = performance.now()
    if (m.t === 'oferta' && this.webrtc) this.responder(c, m.sdp)
    else if (m.t === 'gelo' && this.webrtc) this.gelo(c, m.gelo)
    else this.receber(c, m)
  }
  async responder(c, sdp) {
    c.pc?.close()
    const pc = (c.pc = new RTCPeerConnection(ICE))
    c.fila = []
    c.pronto = false
    pc.onicecandidate = (e) => e.candidate && this.enviar(c.id, { t: 'gelo', gelo: e.candidate.toJSON() })
    pc.ondatachannel = ({ channel }) => {
      if (channel.label === 'cmd') {
        channel.onmessage = (e) => { c.visto = performance.now(); this.receber(c, JSON.parse(e.data)) }
        channel.onopen = () => { c.cmd = channel }
        channel.onclose = () => { if (c.cmd === channel) c.cmd = null }
      }
      else { channel.onmessage = (e) => { c.visto = performance.now(); this.receber(c, JSON.parse(e.data)) }; channel.onopen = () => { c.msg = channel }; channel.onclose = () => { if (c.msg === channel) c.msg = null } }
    }
    try {
      await pc.setRemoteDescription(sdp)
      await pc.setLocalDescription(await pc.createAnswer())
      if (c.pc !== pc) return
      c.pronto = true
      c.fila.splice(0).forEach((g) => pc.addIceCandidate(g).catch(() => {}))
      this.enviar(c.id, { t: 'resposta', sdp: pc.localDescription.toJSON() })
    } catch { /* sem conexão direta: segue pelo broadcast */ }
  }
  gelo(c, g) { if (c.pronto) c.pc.addIceCandidate(g).catch(() => {}); else c.fila?.push(g) }
  receber(c, m) {
    if (m.t === 'e') { if (!(m.n <= c.n) || c.n - m.n > 500) { c.n = m.n; this.ev.aoEntrada(c.id, m.v / 100, m.b, m.n) } }
    else if (m.t === 'tchau' && !this.party) this.remover(c.id)
    else if (m.t !== 'vivo') this.ev.aoMensagem(c.id, m)
  }
  enviar(id, m) {
    const c = this.c.get(id)
    if (!c) return
    if (this.privado && m.t === 'treme' && !c.cmd) return
    if (c.msg?.readyState === 'open') c.msg.send(JSON.stringify(m))
    else (c.privado && c.privadoCanal?.ligado() ? c.privadoCanal : this.canal).enviar({ ...m, de: 'tv', para: id })
  }
  direto(id) { return this.c.get(id)?.msg?.readyState === 'open' }
  foto(foto) {
    const agora = performance.now()
    let reserva = false
    const texto = JSON.stringify(foto)
    for (const c of this.c.values()) {
      if (c.cmd?.readyState === 'open') {
        if (agora - (c.ultimaFoto ?? -Infinity) >= 1000 / FOTO_HZ) { c.ultimaFoto = agora; c.cmd.send(texto) }
      } else reserva = true
    }
    const r = ritmo(this.c.size, this.c.size)
    if (reserva && agora - (this.ultimaFotoReserva ?? -Infinity) >= 1000 / (this.privado ? r.fotoHz : FOTO_RESERVA_HZ)) {
      this.ultimaFotoReserva = agora
      if (this.privado && !r.privadoFoto) this.canal.enviar({ ...foto, de: 'tv', para: '*' })
      else for (const c of this.c.values()) if (!c.cmd && (!this.privado || c.privado)) (c.privado && c.privadoCanal?.ligado() ? c.privadoCanal : this.canal).enviar({ ...foto, de: 'tv', para: c.privado ? c.id : '*' })
    }
  }
  precisaFoto() {
    const agora = performance.now(), r = ritmo(this.c.size, this.c.size)
    return [...this.c.values()].some((c) => c.cmd?.readyState === 'open' ? agora - (c.ultimaFoto ?? -Infinity) >= 1000 / FOTO_HZ : agora - (this.ultimaFotoReserva ?? -Infinity) >= 1000 / (this.privado ? r.fotoHz : FOTO_RESERVA_HZ))
  }
  acordar() { for (const c of this.c.values()) c.visto = performance.now() }
  vigiar() {
    for (const c of this.c.values()) { const s = performance.now() - c.visto > 5000; if (s !== !!c.saiu) { c.saiu = s; this.ev.aoSumir(c.id, s) } }
  }
  remover(id) { const c = this.c.get(id); if (c) { c.pc?.close(); c.privadoCanal?.fechar(); this.c.delete(id); this.ev.aoSair(id) } }
  fechar() { clearInterval(this.ronda); document.removeEventListener('visibilitychange', this.visibilidade); for (const id of this.c.keys()) this.enviar(id, { t: 'fim' }); for (const c of this.c.values()) { c.pc?.close(); c.privadoCanal?.fechar() } this.canal.fechar() }
}

// Lado do celular
export class RedeControle {
  constructor(codigo, id, dados, eventos, { prefixo = 'kart', webrtc = true, online = false } = {}) {
    Object.assign(this, { codigo, id, dados, ev: eventos, n: 0, ultimaB: 0, webrtc, online, party: prefixo !== 'kart', prefixo })
    this.canal = abrirCanal(codigo, (m) => (m.para === id || m.para === '*') && this.receber(m), (ok) => { if (ok) this.entrar() }, prefixo)
    // O heartbeat também mantém a cadeira party viva e faz um celular já conectado
    // reapresentar-se depois que a TV é recarregada (ela responde com `reentrar`).
    this.vivo = setInterval(() => { if (this.ritmoAtual?.vivo !== false || performance.now() - (this.ultimaEntrada ?? -Infinity) > 700) this.enviar({ t: 'vivo' }) }, 1500)
    this.tenta = setInterval(() => { if (!this.recebeu) this.entrar() }, 3000)
    this.visibilidade = () => { if (!document.hidden) this.acordar() }
    document.addEventListener('visibilitychange', this.visibilidade)
  }
  entrar() {
    const privado = this.privadoConfirmado && this.privadoCanal?.ligado()
    if (this.ritmoAtual && !this.oiPendente) {
      this.oiPendente = setTimeout(() => { this.oiPendente = null; this.entrarAgora(privado) }, Math.random() * 750)
      return
    }
    if (!this.oiPendente) this.entrarAgora(privado)
  }
  entrarAgora(privado = false) {
    privado = privado && this.privadoCanal?.ligado()
    ;(privado ? this.privadoCanal : this.canal).enviar({ ...this.dados, de: this.id, t: 'oi' })
    if (this.webrtc && !this.direto()) this.oferecer()
  }
  async oferecer() {
    if (!window.RTCPeerConnection || performance.now() - (this.ofertou ?? -9999) < 4000) return
    this.ofertou = performance.now()
    this.pc?.close()
    const pc = (this.pc = new RTCPeerConnection(ICE))
    this.fila = []
    this.pronto = false
    this.cmd = pc.createDataChannel('cmd', { ordered: false, maxRetransmits: 0 })
    this.cmd.onmessage = (e) => this.receber(JSON.parse(e.data))
    this.msg = pc.createDataChannel('msg')
    this.msg.onmessage = (e) => this.receber(JSON.parse(e.data))
    this.msg.onopen = () => this.ev.aoDireto?.(true)
    this.msg.onclose = () => this.ev.aoDireto?.(false)
    pc.onicecandidate = (e) => e.candidate && this.canalSinal().enviar({ de: this.id, t: 'gelo', gelo: e.candidate.toJSON() })
    pc.onconnectionstatechange = () => { if (pc === this.pc && pc.connectionState === 'failed') setTimeout(() => this.oferecer(), 4000) }
    try {
      await pc.setLocalDescription(await pc.createOffer())
      this.canalSinal().enviar({ de: this.id, t: 'oferta', sdp: pc.localDescription.toJSON() })
    } catch { /* segue pelo broadcast */ }
  }
  async receber(m) {
    if (m.t === 'resposta') {
      try {
        await this.pc.setRemoteDescription(m.sdp)
        this.pronto = true
        this.fila.splice(0).forEach((g) => this.pc.addIceCandidate(g).catch(() => {}))
      } catch { /* resposta velha */ }
    } else if (m.t === 'gelo') { if (this.pronto) this.pc.addIceCandidate(m.gelo).catch(() => {}); else this.fila?.push(m.gelo) }
    else if (m.t === 'reentrar') this.entrar()
    else {
      // Sala cheia (só a party manda `cheia`): segue pedindo entrada até a TV liberar um assento.
      this.recebeu = !(m.t === 'recusado' && m.cheia)
      if (m.visao === 'geral') this.configurarRitmo(8, 8)
      if (m.t === 'privadoOk') { this.privadoConfirmado = true; this.privadoPendente = false; clearTimeout(this.privadoTenta) }
      if (m.t === 'estado' && m.privado && !this.privadoCanal && !this.privadoFalhou) this.abrirPrivado()
      this.ev.aoMensagem(m)
    }
  }
  direto() { return this.msg?.readyState === 'open' }
  reconectar() {
    if (this.direto()) return
    this.pc?.close(); this.pc = null; this.pronto = false; this.ofertou = -Infinity
    clearTimeout(this.privadoTenta); this.privadoCanal?.fechar(); this.privadoCanal = null; this.privadoConfirmado = this.privadoPendente = this.privadoFalhou = false
    this.entrar()
  }
  acordar() { this.entrar() }
  enviar(m) {
    if (this.direto()) this.msg.send(JSON.stringify(m))
    else this.canalAtivo().enviar({ ...m, de: this.id })
  }
  canalAtivo() { return this.privadoConfirmado && this.privadoCanal?.ligado() ? this.privadoCanal : this.canal }
  canalSinal() { return (this.privadoConfirmado || this.privadoPendente) && this.privadoCanal?.ligado() ? this.privadoCanal : this.canal }
  abrirPrivado() {
    const tentar = () => {
      if (this.privadoCanal !== canal || this.privadoConfirmado) return
      this.privadoPendente = true; this.entrarAgora(true)
      this.privadoTenta = setTimeout(tentar, 750 + Math.random() * 450)
    }
    const canal = abrirCanal(this.codigo, (m) => (m.para === this.id || m.para === '*') && this.receber(m), (ok) => { if (ok) this.privadoTenta = setTimeout(tentar, Math.random() * 750) }, this.prefixo, `:${this.id}`)
    this.privadoCanal = canal
    // Se a TV não confirmar o canal individual, fica definitivamente na sala.
    setTimeout(() => { if (this.privadoCanal === canal && !this.privadoConfirmado) { clearTimeout(this.privadoTenta); this.privadoCanal = null; this.privadoPendente = false; this.privadoFalhou = true; canal.fechar() } }, 5000)
  }
  configurarRitmo(nReserva, nSala) { this.ritmoAtual = ritmo(nReserva, nSala) }
  // volante -1..1; vai a cada quadro no direto e com a taxa de reserva do modo online.
  entrada(volante, botoes) {
    const v = Math.max(-100, Math.min(100, Math.round(volante * 100)))
    if (this.cmd?.readyState === 'open') { const m = { t: 'e', n: ++this.n, v, b: botoes }; this.cmd.send(JSON.stringify(m)); this.preso = 0; return m.n }
    // modo online: toque curto (pulo, item, sacode) fica guardado até a próxima mensagem sair
    if (this.online) this.preso = (this.preso ?? 0) | (botoes & (BOTOES.pulo | BOTOES.item | BOTOES.sacode))
    const b = this.online ? botoes | this.preso : botoes
    const agora = performance.now()
    this.ultimaEntrada = agora
    const passou = agora - this.ultimaB, r = this.ritmoAtual ?? (this.privadoCanal ? ritmo(8, 8) : null)
    const intervalo = r?.entradaMs ?? (this.online ? ENTRADA_RESERVA_MS : 70)
    const mudou = r?.entradaMudouMs ?? ENTRADA_RESERVA_MIN_MS
    if (b === this.ultB ? passou < intervalo : this.online && passou < mudou) return this.n
    const m = { t: 'e', n: ++this.n, v, b }
    this.ultB = b
    this.ultimaB = agora
    this.preso = 0
    this.canalAtivo().enviar({ ...m, de: this.id })
    return m.n
  }
  fechar() { if (!this.party) this.enviar({ t: 'tchau' }); clearInterval(this.vivo); clearInterval(this.tenta); clearTimeout(this.oiPendente); clearTimeout(this.privadoTenta); document.removeEventListener('visibilitychange', this.visibilidade); setTimeout(() => { this.pc?.close(); this.privadoCanal?.fechar(); this.canal.fechar() }, 250) }
}
