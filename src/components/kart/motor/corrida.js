import { CILINDRADAS, DIFICULDADES, kartPorId } from '../dados/garagem.js'
import { alturaEm, limitar, pontoEm, voltaIdx } from './pista.js'
import { atributos, darTurbo, golpear, novoKart, passoKart } from './fisica.js'
import { pilotarBot } from './bot.js'
import { ITENS, sortearItem } from './itens.js'

export const PASSO = 1 / 60
const LARGADA = 4.2
const CORTES = [16, 12, 8, 4] // quantos passam em cada volta do Eliminação; a última volta decide
const PARADO = { volante: 0, acel: false, freio: false, pulo: false, item: false }

export function criarRng(semente) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// participantes já vêm na ordem do grid: { id, nome, piloto, kart, cor, humano, habilidade? }
export class Corrida {
  constructor({ pista, participantes, cc = 150, dificuldade = 'medio', modo = 'corrida', voltas = 3, semente = 1, comItens = true }) {
    this.pista = pista
    this.rng = criarRng(semente)
    this.vmax = CILINDRADAS[cc].v
    this.dif = DIFICULDADES[dificuldade]
    this.modo = modo
    this.cortes = modo === 'eliminacao' ? CORTES : []
    this.voltas = modo === 'eliminacao' ? CORTES.length + 1 : voltas
    this.tempo = -LARGADA
    this.fase = 'largada'
    this.eventos = []
    this.projeteis = []
    this.oleos = []
    this.cruzaram = {}
    this.voltasCortadas = 0
    this.nChegaram = 0
    this.ultimo = 0
    this.avisar = (tipo, k, extra) => this.eventos.push({ tipo, id: k?.id, x: k?.x, y: k?.y, z: k?.z, ...extra })
    this.karts = participantes.map((q, i) => {
      const s = -(7 + Math.floor(i / 3) * 5.2 + (i % 3) * 1.6)
      const pt = pontoEm(pista, s, ((i % 3) - 1) * 6)
      const k = novoKart(q.id, { ...q, at: atributos(kartPorId(q.kart)), pos: i + 1 })
      Object.assign(k, { x: pt.x, y: pt.y, z: pt.z, ang: pt.ang, dir: pt.ang, idx: pt.idx, s: s + pista.L, d: ((i % 3) - 1) * 6, prog: s, chao: pt.y })
      const h = q.habilidade ?? this.rng()
      k.habilidade = h
      k.bot = {
        relogio: 0, desvio: 0, espera: 2 + this.rng() * this.dif.reacao, reacao: this.dif.reacao, capricho: 0.7 + h * 0.3,
        drift: this.rng() < this.dif.drift, truque: this.rng() < 0.25 + this.dif.drift * 0.6, esperto: this.rng() < 0.45 + this.dif.drift * 0.5,
      }
      return k
    })
    this.porId = Object.fromEntries(this.karts.map((k) => [k.id, k]))
    this.caixas = comItens
      ? pista.itens.flatMap((s) => [-0.76, -0.46, -0.16, 0.16, 0.46, 0.76].map((f) => ({ s, d: f * pista.w, volta: 0 })))
      : []
    this.classificar()
  }

  get humanos() { return this.karts.filter((k) => k.humano) }
  get vivos() { return this.karts.filter((k) => !k.eliminado) }

  passo(entradas = {}) {
    const dt = PASSO
    this.tempo += dt
    if (this.fase === 'largada') {
      for (const k of this.karts) {
        // largada turbo: aperta o pulo no último meio segundo
        const e = entradas[k.id]
        if (k.humano && e?.pulo && !k.puloAntes) k.largou = this.tempo > -0.55 ? 1 : -1
        k.puloAntes = !!e?.pulo
      }
      if (this.tempo >= 0) {
        this.fase = 'correndo'
        this.avisar('ja')
        for (const k of this.karts) if (k.humano ? k.largou === 1 : this.rng() < this.dif.drift * 0.4) { darTurbo(k, 1); this.avisar('turbo', k) }
      }
      return
    }
    const lider = this.humanos.filter((k) => !k.chegou && !k.eliminado).sort((a, b) => b.prog - a.prog)[0] ?? this.ordem[8]
    for (const k of this.karts) {
      if (k.eliminado) continue
      const robo = !k.humano || k.chegou || k.ausente
      if (robo) {
        // elástico leve: bot muito atrás ganha um pouco, muito na frente perde um pouco
        const gap = lider && !k.chegou ? limitar((lider.prog - k.prog) / 160, -1, 1) : 0
        k.fatorBot = k.humano ? 0.95 : this.dif.base + this.dif.spread * (k.habilidade - 0.5) * 2 + this.dif.elastico * gap
      } else k.fatorBot = 1
      const e = robo ? pilotarBot(k, this, dt) : (entradas[k.id] ?? PARADO)
      if (e.item && !k.itemAntes) this.usarItem(k)
      k.itemAntes = !!e.item
      passoKart(k, e, dt, this.pista, this.vmax, this.avisar)
      this.terreno(k, dt)
    }
    this.colisoes()
    this.vacuos(dt)
    this.moverProjeteis(dt)
    this.linhaDeChegada()
    this.classificar()
    this.conferirFim(dt)
  }

  terreno(k, dt) {
    const p = this.pista
    const perto = (s, alcance) => { let g = Math.abs(s - k.s); if (g > p.L / 2) g = p.L - g; return g < alcance }
    if (!k.noAr) {
      for (const t of p.turbos) if (perto(t.s, 4) && Math.abs(k.d - t.d) < 3.4) { if (k.turbo < 0.5) this.avisar('turbo', k); darTurbo(k, 0.95, 1.34) }
    }
    // quem dá um pulinho em cima da rampa também decola
    if (!k.noAr || (k.salto && k.y - k.chao < 1.6)) {
      for (const r of p.rampas) {
        let g = k.s - r.s
        if (g < -p.L / 2) g += p.L
        if (g > r.comp / 2 - 1.2 && g < r.comp / 2 + 1.6 && Math.abs(k.d - r.d) < r.meia && k.v > 9) {
          k.noAr = true; k.salto = false; k.truque = false; k.tAr = 0; k.y = k.chao + 2; k.vy = 7 + k.v * 0.17
          if (k.drift) { k.drift = 0; k.carga = 0 }
          this.avisar('rampa', k)
        }
      }
    }
    if (k.roleta > 0) {
      k.roleta -= dt
      if (k.roleta <= 0) {
        k.item = sortearItem(this.rng, (k.pos - 1) / Math.max(1, this.vivos.length - 1))
        k.usos = ITENS[k.item].usos ?? 1
        k.bot.espera = k.bot.reacao * (0.3 + this.rng())
        this.avisar('item', k)
      }
    } else if (!k.item && !k.chegou) {
      for (const c of this.caixas) {
        if (c.volta <= this.tempo && perto(c.s, 1.9) && Math.abs(k.d - c.d) < 1.9 && k.y - k.chao < 2.5) {
          c.volta = this.tempo + 1.6
          k.roleta = 1.3
          this.avisar('caixa', k)
          break
        }
      }
    }
    for (const o of this.oleos) {
      if (o.fim) continue
      if (perto(o.s, 1.7) && Math.abs(k.d - o.d) < 1.8 && !k.noAr && (o.dono !== k.id || this.tempo - o.nasceu > 1)) { o.fim = true; golpear(k, this.avisar) }
    }
    if (this.oleos.some((o) => o.fim)) this.oleos = this.oleos.filter((o) => !o.fim)
  }

  usarItem(k) {
    if (!k.item || k.rodando > 0) return
    const tipo = k.item
    if (--k.usos <= 0) k.item = null
    const base = { id: ++this.ultimo, tipo, dono: k.id, prog: k.prog, d: k.d, vida: 9 }
    if (tipo === 'nitro' || tipo === 'nitro3') { darTurbo(k, 1.3, 1.42); this.avisar('turbo', k) }
    else if (tipo === 'escudo') k.escudo = 14
    else if (tipo === 'overdrive') { k.invencivel = 6.5; k.rodando = 0; k.lento = 0 }
    else if (tipo === 'oleo') this.oleos.push({ id: base.id, dono: k.id, nasceu: this.tempo, s: (k.s - 3.2 + this.pista.L) % this.pista.L, d: k.d })
    else if (tipo === 'boliche') this.projeteis.push({ ...base, prog: k.prog + 3, v: this.vmax * 1.65, vida: 6 })
    else if (tipo === 'missil') this.projeteis.push({ ...base, prog: k.prog + 3, v: this.vmax * 1.6, alvo: this.karts.find((o) => o.pos === k.pos - 1 && !o.eliminado)?.id })
    else if (tipo === 'ovni') this.projeteis.push({ ...base, v: this.vmax * 2.6, vida: 22, raio: 0 })
    else if (tipo === 'pulso') this.projeteis.push({ ...base, v: 95, vida: 1.7, pegou: {} })
    this.avisar('usar', k, { item: tipo })
    if (this.oleos.length > 30) this.oleos.shift()
  }

  moverProjeteis(dt) {
    const p = this.pista
    for (const o of this.projeteis) {
      o.vida -= dt
      const antes = o.prog
      if (o.tipo === 'ovni') {
        const lider = this.karts.find((k) => k.pos === 1 && !k.chegou)
        if (!lider || lider.id === o.dono) { o.vida = 0; continue }
        const gap = lider.prog - o.prog
        o.d += (lider.d - o.d) * Math.min(1, dt * 4)
        if (gap > 2) o.prog += Math.min(gap, o.v * dt)
        else {
          o.prog = lider.prog
          o.raio += dt
          o.preso = true
          if (lider.escudo > 0) { lider.escudo = 0; this.avisar('escudo', lider); o.vida = 0 }
          else lider.lento = Math.max(lider.lento, 0.2)
          if (o.raio > 3) o.vida = 0
        }
      } else {
        o.prog += o.v * dt
        const alvo = o.alvo && this.porId[o.alvo]
        if (o.tipo === 'missil') {
          const gap = alvo ? alvo.prog - o.prog : 99
          const i = voltaIdx(p, Math.round((o.prog + 10) / p.h))
          const destino = alvo && gap < 45 ? alvo.d : p.linha[i]
          o.d += limitar(destino - o.d, -13 * dt, 13 * dt)
          if (alvo && gap < -12) o.alvo = null
        }
        for (const k of this.karts) {
          if (k.id === o.dono || k.eliminado || k.chegou) continue
          if (o.tipo === 'pulso') {
            if (k.prog > antes && k.prog <= o.prog && !o.pegou[k.id]) {
              o.pegou[k.id] = 1
              if (k.escudo > 0) { k.escudo = 0; this.avisar('escudo', k) } else if (k.invencivel <= 0) { k.lento = 2.4; this.avisar('choque', k) }
            }
          } else if (k.prog > antes - 1.6 && k.prog < o.prog + 1.6 && Math.abs(k.d - o.d) < (o.tipo === 'boliche' ? 2.3 : 1.7) && k.y - k.chao < 2) {
            golpear(k, this.avisar)
            if (o.tipo === 'missil') o.vida = 0
          }
        }
      }
    }
    if (this.projeteis.some((o) => o.vida <= 0)) this.projeteis = this.projeteis.filter((o) => o.vida > 0)
  }

  colisoes() {
    const ks = this.karts
    for (let i = 0; i < ks.length; i++) {
      const a = ks[i]
      if (a.eliminado) continue
      for (let j = i + 1; j < ks.length; j++) {
        const b = ks[j]
        if (b.eliminado || Math.abs(a.prog - b.prog) % this.pista.L > 4) continue
        const dx = b.x - a.x, dz = b.z - a.z, q = Math.hypot(dx, dz)
        if (q >= 2.15 || q === 0 || Math.abs(a.y - b.y) > 1.4) continue
        const nx = dx / q, nz = dz / q, sobra = 2.15 - q, total = a.at.peso + b.at.peso
        const pa = b.at.peso / total, pb = a.at.peso / total
        a.x -= nx * sobra * pa; a.z -= nz * sobra * pa
        b.x += nx * sobra * pb; b.z += nz * sobra * pb
        if (a.invencivel > 0 && b.invencivel <= 0) golpear(b, this.avisar)
        else if (b.invencivel > 0 && a.invencivel <= 0) golpear(a, this.avisar)
        // quem bate por trás perde um pouco; quem leva ganha um empurrão
        const fa = Math.sin(a.dir) * nx + Math.cos(a.dir) * nz
        const rel = a.v * fa - b.v * (Math.sin(b.dir) * nx + Math.cos(b.dir) * nz)
        if (rel > 0) { a.v -= rel * fa * 0.5 * pa; b.v += rel * fa * 0.5 * pb }
        if (rel > 6 && a.batida <= 0 && (a.humano || b.humano)) { a.batida = b.batida = 0.4; this.avisar('batida', a) }
      }
    }
  }

  vacuos(dt) {
    for (const k of this.karts) {
      if (k.eliminado || k.noAr || k.turbo > 0) { k.vacuo = 0; continue }
      const atras = this.karts.some((o) => o !== k && !o.eliminado && o.prog - k.prog > 3 && o.prog - k.prog < 15 && Math.abs(o.d - k.d) < 1.8)
      k.vacuo = atras && k.v > this.vmax * 0.8 ? k.vacuo + dt : Math.max(0, k.vacuo - dt * 2)
      if (k.vacuo > 1.6) { k.vacuo = 0; darTurbo(k, 0.9, 1.24); this.avisar('turbo', k) }
    }
  }

  linhaDeChegada() {
    const L = this.pista.L
    for (const k of [...this.karts].sort((a, b) => b.prog - a.prog)) {
      if (k.eliminado || k.chegou) continue
      const completas = Math.floor(k.prog / L)
      if (completas > (k.voltasFeitas ?? 0)) {
        k.voltasFeitas = completas
        const t = this.tempo
        k.melhorVolta = Math.min(k.melhorVolta ?? Infinity, t - (k.inicioVolta ?? 0))
        k.inicioVolta = t
        if (completas >= this.voltas) {
          k.chegou = ++this.nChegaram
          k.tempoFinal = t
          this.avisar('chegou', k)
          if (k.chegou === 1) this.tVencedor = t
        } else this.avisar('volta', k, { volta: completas + 1 })
        const passam = this.cortes[completas - 1]
        if (passam) {
          this.cruzaram[completas] = (this.cruzaram[completas] ?? 0) + 1
          if (this.cruzaram[completas] === passam) this.cortar(completas)
        }
      }
    }
  }

  cortar(volta) {
    const fora = this.karts.filter((k) => !k.eliminado && (k.voltasFeitas ?? 0) < volta).sort((a, b) => a.prog - b.prog)
    let pos = this.vivos.length
    for (const k of fora) {
      k.eliminado = volta
      k.posFinal = pos--
      this.avisar('eliminado', k)
    }
    this.voltasCortadas = volta
    this.avisar('corte', null, { volta, restam: this.vivos.length })
  }

  classificar() {
    this.ordem = [...this.karts].sort((a, b) => {
      if (a.eliminado || b.eliminado) return !a.eliminado ? -1 : !b.eliminado ? 1 : a.posFinal - b.posFinal
      if (a.chegou || b.chegou) return (a.chegou || 999) - (b.chegou || 999)
      return b.prog - a.prog
    })
    this.ordem.forEach((k, i) => { k.pos = i + 1 })
  }

  conferirFim() {
    if (this.fase !== 'correndo' || !this.nChegaram) return
    const faltam = this.humanos.filter((k) => !k.chegou && !k.eliminado && !k.ausente)
    const desde = this.tempo - this.tVencedor
    if ((!faltam.length && desde > 2.5) || desde > 45 || this.karts.every((k) => k.chegou || k.eliminado)) {
      this.fase = 'fim'
      this.avisar('fim')
    }
  }

  // Posição limite pra passar nesta volta (Eliminação) ou null
  corteAtual() {
    return this.cortes[this.voltasCortadas] ?? null
  }

  lerEventos() {
    const e = this.eventos
    this.eventos = []
    return e
  }


}
