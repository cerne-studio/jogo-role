import { supabase } from '../../../lib/supabase.js'
import { BOTOES, ENTRADA_RESERVA_MIN_MS, ENTRADA_RESERVA_MS, FOTO_HZ, FOTO_RESERVA_HZ } from '../motor/entrada.js'

// Celular <-> TV. O Supabase Realtime (só broadcast, sem tabela) apresenta os dois; depois o comando vai direto
// pelo Wi-Fi via WebRTC. Se a rede bloquear a conexão direta, tudo segue pelo próprio broadcast (um pouco mais lento).
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
export const novoCodigo = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
export { BOTOES } from '../motor/entrada.js'

function abrirCanal(codigo, aoReceber, aoLigar, prefixo = 'kart') {
  if (!supabase) return { enviar() {}, fechar() {} }
  const canal = supabase.channel(`${prefixo}:${codigo}`, { config: { broadcast: { self: false, ack: false } } })
  let ligado = false
  canal.on('broadcast', { event: 'm' }, ({ payload }) => aoReceber(payload)).subscribe((estado) => {
    ligado = estado === 'SUBSCRIBED'
    aoLigar(ligado, estado)
  })
  return { enviar: (payload) => { if (ligado) canal.send({ type: 'broadcast', event: 'm', payload }) }, fechar: () => supabase.removeChannel(canal) }
}

// Lado da TV. eventos: aoEntrar(id, dados), aoSair(id), aoMensagem(id, msg), aoEntrada(id, volante, botoes, n), aoLigar(bool)
export class RedeTv {
  constructor(codigo, eventos, { prefixo = 'kart', webrtc = true } = {}) {
    this.ev = eventos
    this.webrtc = webrtc
    this.party = prefixo !== 'kart'
    this.c = new Map()
    this.canal = abrirCanal(codigo, (m) => this.sinal(m), eventos.aoLigar, prefixo)
    this.ronda = setInterval(() => this.vigiar(), 1000)
    this.visibilidade = () => { if (!document.hidden) this.acordar() }
    document.addEventListener('visibilitychange', this.visibilidade)
  }
  sinal(m) {
    if (!m?.de || m.de === 'tv' || m.de === 'teclado') return // ids reservados: a tela e o anfitrião
    let c = this.c.get(m.de)
    if (m.t === 'oi') {
      if (!c) { c = { id: m.de }; this.c.set(m.de, c) }
      c.n = undefined
      c.visto = performance.now()
      c.saiu = false
      this.ev.aoEntrar(m.de, m)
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
    pc.onicecandidate = (e) => e.candidate && this.canal.enviar({ de: 'tv', para: c.id, t: 'gelo', gelo: e.candidate.toJSON() })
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
      this.canal.enviar({ de: 'tv', para: c.id, t: 'resposta', sdp: pc.localDescription.toJSON() })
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
    if (c.msg?.readyState === 'open') c.msg.send(JSON.stringify(m))
    else this.canal.enviar({ ...m, de: 'tv', para: id })
  }
  direto(id) { return this.c.get(id)?.msg?.readyState === 'open' }
  foto(foto) {
    const agora = performance.now()
    let reserva = false
    for (const c of this.c.values()) {
      if (c.cmd?.readyState === 'open') {
        if (agora - (c.ultimaFoto ?? -Infinity) >= 1000 / FOTO_HZ) { c.ultimaFoto = agora; c.cmd.send(JSON.stringify(foto)) }
      } else reserva = true
    }
    if (reserva && agora - (this.ultimaFotoReserva ?? -Infinity) >= 1000 / FOTO_RESERVA_HZ) { this.ultimaFotoReserva = agora; this.canal.enviar({ ...foto, de: 'tv', para: '*' }) }
  }
  acordar() { for (const c of this.c.values()) c.visto = performance.now() }
  vigiar() {
    for (const c of this.c.values()) { const s = performance.now() - c.visto > 5000; if (s !== !!c.saiu) { c.saiu = s; this.ev.aoSumir(c.id, s) } }
  }
  remover(id) { const c = this.c.get(id); if (c) { c.pc?.close(); this.c.delete(id); this.ev.aoSair(id) } }
  fechar() { clearInterval(this.ronda); document.removeEventListener('visibilitychange', this.visibilidade); for (const id of this.c.keys()) this.enviar(id, { t: 'fim' }); for (const c of this.c.values()) c.pc?.close(); this.canal.fechar() }
}

// Lado do celular
export class RedeControle {
  constructor(codigo, id, dados, eventos, { prefixo = 'kart', webrtc = true, online = false } = {}) {
    Object.assign(this, { id, dados, ev: eventos, n: 0, ultimaB: 0, webrtc, online, party: prefixo !== 'kart' })
    this.canal = abrirCanal(codigo, (m) => (m.para === id || m.para === '*') && this.receber(m), (ok) => { if (ok) this.entrar() }, prefixo)
    // O heartbeat também mantém a cadeira party viva e faz um celular já conectado
    // reapresentar-se depois que a TV é recarregada (ela responde com `reentrar`).
    this.vivo = setInterval(() => this.enviar({ t: 'vivo' }), 1500)
    this.tenta = setInterval(() => { if (!this.recebeu) this.entrar() }, 3000)
    this.visibilidade = () => { if (!document.hidden) this.acordar() }
    document.addEventListener('visibilitychange', this.visibilidade)
  }
  entrar() {
    this.canal.enviar({ ...this.dados, de: this.id, t: 'oi' })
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
    pc.onicecandidate = (e) => e.candidate && this.canal.enviar({ de: this.id, t: 'gelo', gelo: e.candidate.toJSON() })
    pc.onconnectionstatechange = () => { if (pc === this.pc && pc.connectionState === 'failed') setTimeout(() => this.oferecer(), 4000) }
    try {
      await pc.setLocalDescription(await pc.createOffer())
      this.canal.enviar({ de: this.id, t: 'oferta', sdp: pc.localDescription.toJSON() })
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
      this.ev.aoMensagem(m)
    }
  }
  direto() { return this.msg?.readyState === 'open' }
  reconectar() { this.pc?.close(); this.pc = null; this.pronto = false; this.ofertou = -Infinity; this.entrar() }
  acordar() { this.entrar() }
  enviar(m) {
    if (this.direto()) this.msg.send(JSON.stringify(m))
    else this.canal.enviar({ ...m, de: this.id })
  }
  // volante -1..1; vai a cada quadro no direto e com a taxa de reserva do modo online.
  entrada(volante, botoes) {
    const v = Math.max(-100, Math.min(100, Math.round(volante * 100)))
    if (this.cmd?.readyState === 'open') { const m = { t: 'e', n: ++this.n, v, b: botoes }; this.cmd.send(JSON.stringify(m)); this.preso = 0; return m.n }
    // modo online: toque curto (pulo, item, sacode) fica guardado até a próxima mensagem sair
    if (this.online) this.preso = (this.preso ?? 0) | (botoes & (BOTOES.pulo | BOTOES.item | BOTOES.sacode))
    const b = this.online ? botoes | this.preso : botoes
    const agora = performance.now()
    const passou = agora - this.ultimaB
    if (b === this.ultB ? passou < (this.online ? ENTRADA_RESERVA_MS : 70) : this.online && passou < ENTRADA_RESERVA_MIN_MS) return this.n
    const m = { t: 'e', n: ++this.n, v, b }
    this.ultB = b
    this.ultimaB = agora
    this.preso = 0
    this.canal.enviar({ ...m, de: this.id })
    return m.n
  }
  fechar() { if (!this.party) this.enviar({ t: 'tchau' }); clearInterval(this.vivo); clearInterval(this.tenta); document.removeEventListener('visibilitychange', this.visibilidade); setTimeout(() => { this.pc?.close(); this.canal.fechar() }, 250) }
}
