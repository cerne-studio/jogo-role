import { aplicar, CAMPOS } from './foto.js'
import { pilotarBot } from './bot.js'
import { passoJato, passoKart } from './fisica.js'
import { angDif } from './pista.js'

const MOVIMENTO = ['x', 'z', 'ang', 'dir', 'v', 'idx']
const FASE = { largada: 0, correndo: 1, fim: 2 }
const normal = (a) => ((a + Math.PI) % (2 * Math.PI)) - Math.PI

export class Espelho {
  constructor({ corrida, meuId }) {
    this.corrida = corrida
    this.meuId = meuId
    this.passosDeSeq = new Map()
    this.poses = new Map()
    this.ultimoN = -1
    this.ultimoEvento = -1
    this._segurando = false
    this._rapido = false
    this.pisoSalto = -Infinity
    corrida.aposPasso = () => this.aposPasso()
  }

  get segurando() { return this._segurando }
  get rapido() { return this._rapido }

  anotarEntrada(n) {
    if (n != null && !this.passosDeSeq.has(n)) this.passosDeSeq.set(n, this.corrida.passos)
  }

  aposPasso() {
    const c = this.corrida, k = c.porId[this.meuId]
    if (!k) return
    this.poses.set(c.passos, this.pose(k))
    const minimo = c.passos - 180
    for (const passo of this.poses.keys()) if (passo < minimo) this.poses.delete(passo)
    if (!this.erro) return
    const e = this.erro
    const dx = e.x * 0.15, dz = e.z * 0.15, da = e.ang * 0.15, dd = e.dir * 0.15, dv = e.v * 0.15
    this.moverPose(k, dx, dz, da, dd, dv)
    this.moverHistorico(dx, dz, da, dd, dv)
    for (const campo of ['x', 'z', 'ang', 'dir', 'v']) e[campo] *= 0.85
    if (Math.abs(e.x) + Math.abs(e.z) + Math.abs(e.ang) + Math.abs(e.dir) + Math.abs(e.v) < 0.002) this.erro = null
  }

  pose(k) { return { x: k.x, y: k.y, z: k.z, ang: k.ang, dir: k.dir, v: k.v, idx: k.idx } }
  moverPose(k, x, z, ang, dir, v) { k.x += x; k.z += z; k.ang = normal(k.ang + ang); k.dir = normal(k.dir + dir); k.v += v }
  moverHistorico(x, z, ang, dir, v) { for (const p of this.poses.values()) { p.x += x; p.z += z; p.ang = normal(p.ang + ang); p.dir = normal(p.dir + dir); p.v += v } }

  receber(foto) {
    const c = this.corrida
    if (!foto || foto.t !== 'f' || foto.k == null || (this.k != null && foto.k !== this.k) || foto.n <= this.ultimoN) return false
    this.k ??= foto.k
    // quem entra no meio não repete o que já aconteceu
    if (this.ultimoN < 0 && foto.fase !== 'largada') for (const [num] of foto.ev ?? []) this.ultimoEvento = Math.max(this.ultimoEvento, num)
    this.ultimoN = foto.n
    this._segurando = !!foto.seg
    this._rapido = !!foto.rap
    const eu = c.porId[this.meuId], estado = foto.ks?.[c.karts.indexOf(eu)]
    const alvo = estado ? Object.fromEntries(CAMPOS.map((nome, i) => [nome, estado[i]])) : null
    const entrada = estado?.[CAMPOS.length]
    const ack = estado?.[CAMPOS.length + 1]
    const nAck = ack?.[0]
    let p = this.passosDeSeq.get(nAck)
    const idade = Math.max(0, ack?.[1] ?? 0)
    if (p != null) p += idade
    const semAck = p == null || p > c.passos
    if (semAck) p = c.passos
    const local = this.poses.get(p)
    const host = alvo && { x: alvo.x, z: alvo.z, ang: alvo.ang, dir: alvo.dir, v: alvo.v, idx: alvo.idx }
    // progresso é acumulado passo a passo: quem recarregou nasce no grid e ficaria uma volta atrás
    const defasado = !!(eu && alvo) && Math.abs(alvo.prog - eu.prog) > c.pista.L / 2
    const salto = defasado || !local || !host || Math.hypot(host.x - local.x, host.z - local.z) > 6 || Math.abs(angDif(host.ang - local.ang)) > 1
    aplicar(c, foto, { exceto: this.meuId })
    if (eu && alvo) this.aplicarProprio(eu, alvo, entrada)
    // p e pisoSalto contam passos do relógio local; foto.p é o do anfitrião
    if (eu && host && p >= this.pisoSalto) {
      // sem ack, c.passos - p vira a corrida inteira pra quem recarregou: não adianta nada
      if (salto) this.saltar(eu, { ...host, s: alvo.s, d: alvo.d, prog: alvo.prog }, semAck ? 0 : Math.max(0, (c.passos - p) / 60))
      else this.erro = { x: host.x - local.x, z: host.z - local.z, ang: angDif(host.ang - local.ang), dir: angDif(host.dir - local.dir), v: host.v - local.v }
    }
    const alvoTempo = semAck ? foto.tempo : foto.tempo + (c.passos - p) / 60
    if (Math.abs(alvoTempo - c.tempo) > 0.25) c.tempo = alvoTempo
    else c.tempo += (alvoTempo - c.tempo) * 0.15
    // A foto é autoritativa somente para o estado remoto; um pequeno avanço
    // reduz a aparência de atraso sem rodar regras do anfitrião.
    this.avancarRemotos(Math.min(0.2, Math.max(0, (c.passos - p) / 60)))
    for (const [num, evento] of foto.ev ?? []) if (num > this.ultimoEvento) {
      this.ultimoEvento = num
      if (!(evento?.id === this.meuId && ['pulo', 'faisca', 'manobra', 'pouso'].includes(evento.tipo))) c.eventos.push(evento)
    }
    if ((FASE[foto.fase] ?? 0) > (FASE[c.fase] ?? 0)) c.fase = foto.fase
    return true
  }

  aplicarProprio(k, alvo, entrada) {
    // Os controles que mudam sensação de direção ficam locais; itens e golpes,
    // que o anfitrião decide, são reproduzidos pela foto.
    for (const campo of ['item', 'usos', 'roleta', 'rodando', 'imune', 'lento', 'afogado', 'gigante', 'jato', 'ima', 'imaAlvo', 'congelado', 'grudado', 'achatado', 'invencivel', 'escudo', 'chegou', 'eliminado', 'ausente', 'voltasFeitas', 'inicioVolta', 'melhorVolta', 'tempoFinal', 'posFinal', 'pisouEm']) if (alvo[campo] !== undefined) k[campo] = alvo[campo]
    if (alvo.turbo > k.turbo + 0.3) k.turbo = alvo.turbo
    if (entrada) k.entradaFoto = entrada
  }

  saltar(k, host, adiantamento) {
    Object.assign(k, host)
    this.erro = null
    if (adiantamento) {
      const e = k.entradaFoto ? { volante: k.entradaFoto[0] / 100, acel: !!(k.entradaFoto[1] & 1), freio: !!(k.entradaFoto[1] & 2), pulo: !!(k.entradaFoto[1] & 4), item: false, sacode: !!(k.entradaFoto[1] & 16) } : { volante: 0 }
      for (let t = 0; t < adiantamento; t += 1 / 60) k.jato > 0 ? passoJato(k, 1 / 60, this.corrida.pista, this.corrida.vmax) : passoKart(k, e, 1 / 60, this.corrida.pista, this.corrida.vmax)
    }
    k.antes = this.pose(k)
    this.poses.clear()
    this.poses.set(this.corrida.passos, this.pose(k))
    this.pisoSalto = this.corrida.passos
  }

  avancarRemotos(segundos) {
    const c = this.corrida
    for (const k of c.karts) {
      if (k.id === this.meuId || k.chegou || k.eliminado || k.ausente) continue
      const e = k.humano && k.entradaFoto ? { volante: k.entradaFoto[0] / 100, acel: !!(k.entradaFoto[1] & 1), freio: !!(k.entradaFoto[1] & 2), pulo: !!(k.entradaFoto[1] & 4), item: false, sacode: !!(k.entradaFoto[1] & 16) } : pilotarBot(k, c, segundos)
      if (k.jato > 0) passoJato(k, segundos, c.pista, c.vmax)
      else passoKart(k, e, segundos, c.pista, c.vmax)
    }
    c.classificar()
  }
}
