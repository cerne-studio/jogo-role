import { supabase } from '../../../lib/supabase.js'

// Celular <-> TV. O Supabase Realtime (só broadcast, sem tabela) apresenta os dois; depois o comando vai direto
// pelo Wi-Fi via WebRTC. Se a rede bloquear a conexão direta, tudo segue pelo próprio broadcast (um pouco mais lento).
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
export const novoCodigo = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('')
export const BOTOES = { acel: 1, freio: 2, pulo: 4, item: 8, sacode: 16, auto: 32 }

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

// Lado da TV. eventos: aoEntrar(id, dados), aoSair(id), aoMensagem(id, msg), aoEntrada(id, volante, botoes), aoLigar(bool)
export class RedeTv {
  constructor(codigo, eventos, { prefixo = 'kart', webrtc = true } = {}) {
    this.ev = eventos
    this.webrtc = webrtc
    this.party = prefixo !== 'kart'
    this.c = new Map()
    this.canal = abrirCanal(codigo, (m) => this.sinal(m), eventos.aoLigar, prefixo)
    this.ronda = setInterval(() => this.vigiar(), 1000)
  }
  sinal(m) {
    if (!m?.de || m.de === 'tv') return
    let c = this.c.get(m.de)
    if (m.t === 'oi') {
      if (!c) { c = { id: m.de }; this.c.set(m.de, c) }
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
      if (channel.label === 'cmd') channel.onmessage = (e) => { c.visto = performance.now(); this.receber(c, JSON.parse(e.data)) }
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
    if (m.t === 'e') { if (!(m.n <= c.n) || c.n - m.n > 500) { c.n = m.n; this.ev.aoEntrada(c.id, m.v / 100, m.b) } }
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
  vigiar() {
    for (const c of this.c.values()) { const s = performance.now() - c.visto > 5000; if (s !== !!c.saiu) { c.saiu = s; this.ev.aoSumir(c.id, s) } }
  }
  remover(id) { const c = this.c.get(id); if (c) { c.pc?.close(); this.c.delete(id); this.ev.aoSair(id) } }
  fechar() { clearInterval(this.ronda); for (const id of this.c.keys()) this.enviar(id, { t: 'fim' }); for (const c of this.c.values()) c.pc?.close(); this.canal.fechar() }
}

// Lado do celular
export class RedeControle {
  constructor(codigo, id, dados, eventos, { prefixo = 'kart', webrtc = true } = {}) {
    Object.assign(this, { id, dados, ev: eventos, n: 0, ultimaB: 0, webrtc, party: prefixo !== 'kart' })
    this.canal = abrirCanal(codigo, (m) => m.para === id && this.receber(m), (ok) => { if (ok) this.entrar() }, prefixo)
    // O heartbeat também mantém a cadeira party viva e faz um celular já conectado
    // reapresentar-se depois que a TV é recarregada (ela responde com `reentrar`).
    this.vivo = setInterval(() => this.enviar({ t: 'vivo' }), 1500)
    this.tenta = setInterval(() => { if (!this.recebeu) this.entrar() }, 3000)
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
  enviar(m) {
    if (this.direto()) this.msg.send(JSON.stringify(m))
    else this.canal.enviar({ ...m, de: this.id })
  }
  // volante -1..1; vai a cada quadro no direto e no máximo ~14x por segundo pelo broadcast
  entrada(volante, botoes) {
    const m = { t: 'e', n: ++this.n, v: Math.round(volante * 100), b: botoes }
    if (this.cmd?.readyState === 'open') { this.cmd.send(JSON.stringify(m)); return }
    const agora = performance.now()
    if (botoes === this.ultB && agora - this.ultimaB < 70) return
    this.ultB = botoes
    this.ultimaB = agora
    this.canal.enviar({ ...m, de: this.id })
  }
  fechar() { if (!this.party) this.enviar({ t: 'tchau' }); clearInterval(this.vivo); clearInterval(this.tenta); setTimeout(() => { this.pc?.close(); this.canal.fechar() }, 250) }
}
