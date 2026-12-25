import { CILINDRADAS, DIFICULDADES, kartPorId } from '../dados/garagem.js'
import { alturaEm, limitar, pontoEm, voltaIdx } from './pista.js'
import { arremessar, atributos, darTurbo, golpear, novoKart, passoJato, passoKart } from './fisica.js'
import { pilotarBot } from './bot.js'
import { ITENS, sortearItem } from './itens.js'

export const PASSO = 1 / 60
const LARGADA = 4.2
const LARGADA_CEDO = 2.12 // o "2" aparece exatamente 2 s antes; a folga é pro atraso do celular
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
  constructor({ pista, participantes, cc = 150, dificuldade = 'medio', modo = 'corrida', voltas = 3, semente = 1, comItens = true, espelho = null }) {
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
    this.passos = 0
    this.espelho = espelho
    this.avisar = (tipo, k, extra) => {
      if (this.espelho && (!k || k.id !== this.espelho || !['pulo', 'faisca', 'manobra', 'pouso'].includes(tipo))) return
      this.eventos.push({ tipo, id: k?.id, x: k?.x, y: k?.y, z: k?.z, ...extra })
    }
    this.karts = participantes.map((q, i) => {
      const s = -(7 + Math.floor(i / 3) * 5.2 + (i % 3) * 1.6)
      const pt = pontoEm(pista, s, ((i % 3) - 1) * pista.w * 0.56)
      const k = novoKart(q.id, { ...q, at: atributos(kartPorId(q.kart)), pos: i + 1 })
      Object.assign(k, { x: pt.x, y: pt.y, z: pt.z, ang: pt.ang, dir: pt.ang, idx: pt.idx, s: s + pista.L, d: ((i % 3) - 1) * pista.w * 0.56, prog: s, chao: pt.y })
      const h = q.habilidade ?? this.rng()
      k.habilidade = h
      k.bot = {
        relogio: 0, desvio: 0, espera: 2 + this.rng() * this.dif.reacao, reacao: this.dif.reacao * (1.4 - h * 0.8), capricho: 0.7 + h * 0.3,
        drift: h >= 1 - this.dif.drift, truque: h > 0.75 - this.dif.drift * 0.6, esperto: h > 0.55 - this.dif.drift * 0.5,
      }
      return k
    })
    // lugar esperado de cada bot entre os bots, com um dia melhor ou pior de até 2 posições
    const bots = this.karts.filter((k) => !k.humano).sort((a, b) => b.habilidade - a.habilidade)
    bots.forEach((k, i) => { k.posto = i + (this.rng() + this.rng() - 1) * 2 })
    this.porId = Object.fromEntries(this.karts.map((k) => [k.id, k]))
    this.caixas = comItens
      ? pista.itens.flatMap((s) => [-0.74, -0.37, 0, 0.37, 0.74].map((f) => ({ s, d: f * pista.w, volta: 0 })))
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
        const e = entradas[k.id]
        const pisando = k.humano && !k.ausente ? !!e?.acel && !e.auto : this.tempo > -(k.pisaEm ??= this.pisadaDeBot(k))
        if (!pisando) k.pisouEm = null
        else k.pisouEm ??= this.tempo
        k.giro = pisando ? Math.min(1, (this.tempo - k.pisouEm) / 1.6) : 0
        k.puloAntes = !!e?.pulo
      }
      if (this.tempo >= 0) {
        this.fase = 'correndo'
        this.avisar('ja')
        for (const k of this.karts) this.largar(k)
      }
      this.passos++
      this.aposPasso?.()
      return
    }
    const lider = this.humanos.filter((k) => !k.chegou && !k.eliminado).sort((a, b) => b.prog - a.prog)[0] ?? this.ordem[8]
    let lugar = 0
    for (const k of this.ordem) if (!k.humano) k.lugar = lugar++
    for (const k of this.karts) {
      if (k.eliminado) continue
      const robo = !k.humano || k.chegou || k.ausente
      if (robo) {
        // elástico leve: bot muito atrás ganha um pouco, muito na frente perde um pouco
        const gap = lider && !k.chegou ? limitar((lider.prog - k.prog) / (k.prog > lider.prog ? 80 : 160), -1, 1) : 0
        // e quem está fora do seu lugar na hierarquia volta pra ele aos poucos
        // (e se recupera mais rápido dos golpes, senão uma sequência de azar derruba um favorito pro fim)
        const volta = limitar((k.lugar - k.posto) / 4, -1, 1.5)
        k.fatorBot = k.humano ? 0.95 : this.dif.base + this.dif.spread * (k.habilidade - 0.5) * 2 + this.dif.elastico * gap * (gap > 0 ? 0.4 + k.habilidade : 1) + this.dif.garra * volta
        if (volta > 0.7) for (const c of ['rodando', 'congelado', 'grudado', 'lento']) if (k[c] > dt * 3) k[c] -= dt * 1.5
      } else k.fatorBot = 1
      const e = robo ? pilotarBot(k, this, dt) : (entradas[k.id] ?? PARADO)
      if (!this.espelho && e.item && !k.itemAntes) this.usarItem(k)
      k.itemAntes = !!e.item
      if (k.jato > 0) { passoJato(k, dt, this.pista, this.vmax, this.avisar); k.puloAntes = !!e.pulo; continue }
      passoKart(k, e, dt, this.pista, this.vmax, this.avisar)
      if (k.ima > 0) this.puxar(k, dt)
      this.terreno(k, dt, !!this.espelho)
    }
    this.colisoes(!!this.espelho)
    this.vacuos(dt)
    this.moverProjeteis(dt, !!this.espelho)
    if (!this.espelho) this.linhaDeChegada()
    this.classificar()
    if (!this.espelho) this.conferirFim(dt)
    this.passos++
    this.aposPasso?.()
  }

  pisar(k, o) {
    if (o.tipo !== 'chiclete') { golpear(k, this.avisar); return }
    if (k.invencivel > 0 || k.gigante > 0 || k.imune > 0) return
    if (k.escudo > 0) { k.escudo = 0; this.avisar('escudo', k); return }
    k.grudado = 2.6
    k.drift = 0
    this.avisar('grudou', k)
  }

  // Quanto antes do JÁ cada bot pisa: os bons acertam a janela, os ruins atrasam ou afogam
  pisadaDeBot(k) {
    const r = this.rng(), bom = 0.05 + this.dif.drift * (0.25 + k.habilidade * 0.45)
    return r < bom ? 1.3 + this.rng() * 0.7 : r < 0.93 ? this.rng() * 1.1 : 2.5
  }

  // Largada: segurar o acelerador a partir do "2" dá o turbo cheio; mais tarde, um turbinho; cedo demais afoga o motor.
  largar(k) {
    const antes = k.pisouEm == null ? 0 : -k.pisouEm
    k.giro = 0
    if (antes > LARGADA_CEDO) { k.afogado = 1.5; k.largada = 'afogou' }
    else if (antes >= 1.2) { darTurbo(k, 1 + ((antes - 1.2) / (LARGADA_CEDO - 1.2)) * 0.9, 1.4); k.v = 9; k.largada = 'perfeita' }
    else if (antes >= 0.12) { darTurbo(k, 0.55, 1.25); k.largada = 'boa' }
    if (k.largada) this.avisar('largada', k, { como: k.largada })
  }

  terreno(k, dt, espelho = false) {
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
          k.noAr = true; k.salto = false; k.truque = false; k.tAr = 0; k.y = k.chao + 2; k.vy = 6 + k.v * 0.13
          if (k.drift) { k.drift = 0; k.carga = 0 }
          this.avisar('rampa', k)
        }
      }
    }
    if (espelho) return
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
          c.volta = this.tempo + 0.9
          k.roleta = 1
          this.avisar('caixa', k)
          break
        }
      }
    }
    for (const o of this.oleos) {
      if (o.fim) continue
      if (perto(o.s, 1.7) && Math.abs(k.d - o.d) < 1.8 && !k.noAr && (o.dono !== k.id || this.tempo - o.nasceu > 1)) { o.fim = true; this.pisar(k, o) }
    }
    if (this.oleos.some((o) => o.fim)) this.oleos = this.oleos.filter((o) => !o.fim)
  }

  usarItem(k) {
    if (!k.item || k.rodando > 0 || k.congelado > 0 || (k.corte && k.item === 'jato')) return // o jato precisa da pista aberta
    const tipo = k.item
    if (--k.usos <= 0) k.item = null
    const base = { id: ++this.ultimo, tipo, dono: k.id, prog: k.prog, d: limitar(k.d, -this.pista.w, this.pista.w), vida: 9 }
    if (tipo === 'nitro' || tipo === 'nitro3') { darTurbo(k, 1.3, 1.42); this.avisar('turbo', k) }
    else if (tipo === 'escudo') k.escudo = 14
    else if (tipo === 'overdrive') { k.invencivel = 6.5; k.rodando = 0; k.lento = 0 }
    else if (tipo === 'oleo' || tipo === 'chiclete') this.oleos.push({ id: base.id, tipo, dono: k.id, nasceu: this.tempo, s: (k.s - 3.2 + this.pista.L) % this.pista.L, d: base.d })
    else if (tipo === 'boliche') this.projeteis.push({ ...base, prog: k.prog + 3, v: this.vmax * 1.65, vida: 6 })
    else if (tipo === 'missil') this.projeteis.push({ ...base, prog: k.prog + 3, v: this.vmax * 1.6, alvo: this.karts.find((o) => o.pos === k.pos - 1 && !o.eliminado)?.id })
    else if (tipo === 'ovni') this.projeteis.push({ ...base, v: this.vmax * 2.6, vida: 22, raio: 0 })
    else if (tipo === 'pulso') this.projeteis.push({ ...base, v: 95, vida: 1.7, pegou: {} })
    else if (tipo === 'gigante') { k.gigante = 8; k.achatado = k.lento = 0 }
    else if (tipo === 'jato') { k.jato = 4.5; k.noAr = true; k.salto = true }
    else if (tipo === 'ima') { k.ima = 3.5; k.imaAlvo = this.naFrente(k)?.id }
    else if (tipo === 'tornado') this.projeteis.push({ ...base, prog: k.prog + 6, v: this.vmax * 1.12, vida: 9, fase: this.rng() * 6, pegou: {} })
    else if (tipo === 'gelo') this.projeteis.push({ ...base, prog: k.prog + 3, v: this.vmax * 1.9, vida: 3, alvo: this.naFrente(k)?.id })
    else if (tipo === 'grave') this.graves(k)
    this.avisar('usar', k, { item: tipo })
    if (this.oleos.length > 30) this.oleos.shift()
  }

  naFrente(k) { return this.karts.find((o) => o.pos === k.pos - 1 && !o.eliminado && !o.chegou) }

  // Ímã: puxa os dois um pro outro; ao encostar, leva o item de quem estava na frente
  puxar(k, dt) {
    const alvo = this.porId[k.imaAlvo], gap = alvo ? alvo.prog - k.prog : -1
    if (!alvo || gap < 0 || alvo.eliminado || alvo.chegou) { k.ima = 0; return }
    if (gap > 90) return
    if (alvo.invencivel <= 0) alvo.v -= Math.min(6 * dt, Math.max(0, alvo.v - this.vmax * 0.7))
    if (gap > 5.5) return
    k.ima = 0
    if (alvo.escudo > 0) { alvo.escudo = 0; this.avisar('escudo', alvo); return }
    if (alvo.item && !k.item) { k.item = alvo.item; k.usos = alvo.usos; alvo.item = null; alvo.usos = 0; k.bot.espera = 1; this.avisar('roubou', k); this.avisar('roubado', alvo) }
    darTurbo(k, 0.8, 1.3)
  }

  // Grave: onda de som que empurra quem está perto e limpa ataques e armadilhas em volta
  graves(k) {
    const { L } = this.pista
    for (const o of this.karts) {
      if (o === k || o.eliminado || o.chegou || Math.abs(o.prog - k.prog) > 17) continue
      if (golpear(o, this.avisar, 0.9)) { const lado = Math.sign(o.d - k.d) || 1; o.dir += -lado * 0.5; o.v = Math.max(o.v, 14) }
    }
    this.projeteis = this.projeteis.filter((o) => o.tipo === 'pulso' || Math.abs(o.prog - k.prog) > 24)
    this.oleos = this.oleos.filter((o) => { let g = Math.abs(o.s - k.s); if (g > L / 2) g = L - g; return g > 20 })
  }

  congelar(k) {
    if (k.invencivel > 0 || k.gigante > 0 || k.jato > 0 || k.imune > 0 || k.congelado > 0) return
    if (k.escudo > 0) { k.escudo = 0; k.imune = 0.8; this.avisar('escudo', k); return }
    Object.assign(k, { congelado: 2.2, drift: 0, carga: 0, turbo: 0 })
    this.avisar('congelou', k)
  }

  moverProjeteis(dt, espelho = false) {
    const p = this.pista
    for (const o of this.projeteis) {
      o.vida -= dt
      const antes = o.prog
      if (espelho) {
        o.prog += (o.v ?? 0) * dt
        if (o.tipo === 'tornado') o.d = Math.sin(o.vida * 1.9 + o.fase) * p.w * 0.72
        continue
      }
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
        } else if (o.tipo === 'gelo') {
          if (alvo && Math.abs(alvo.prog - o.prog) < 40) o.d += limitar(alvo.d - o.d, -5 * dt, 5 * dt)
        } else if (o.tipo === 'tornado') o.d = Math.sin(o.vida * 1.9 + o.fase) * p.w * 0.72
        o.d = limitar(o.d, 1 - p.limite, p.limite - 1)
        for (const k of this.karts) {
          if (k.id === o.dono || k.eliminado || k.chegou) continue
          if (o.tipo === 'pulso') {
            if (k.prog > antes && k.prog <= o.prog && !o.pegou[k.id]) {
              o.pegou[k.id] = 1
              if (k.escudo > 0) { k.escudo = 0; this.avisar('escudo', k) } else if (k.invencivel <= 0 && k.jato <= 0) { k.lento = 2.4; this.avisar('choque', k) }
            }
          } else if (o.tipo === 'tornado') {
            if (Math.abs(k.prog - o.prog) < 3.2 && Math.abs(k.d - o.d) < 3 && !o.pegou[k.id]) { o.pegou[k.id] = 1; arremessar(k, 13, this.avisar) }
          } else if (o.vida > 0 && k.prog > antes - 1.6 && k.prog < o.prog + 1.6 && Math.abs(k.d - o.d) < (o.tipo === 'boliche' ? 2.3 : 1.7) && k.y - k.chao < 2) {
            if (o.tipo === 'gelo') this.congelar(k)
            else golpear(k, this.avisar)
            if (o.tipo !== 'boliche') o.vida = 0
          }
        }
      }
    }
    if (this.projeteis.some((o) => o.vida <= 0)) this.projeteis = this.projeteis.filter((o) => o.vida > 0)
  }

  colisoes(espelho = false) {
    const ks = this.karts
    for (let i = 0; i < ks.length; i++) {
      const a = ks[i]
      if (a.eliminado) continue
      for (let j = i + 1; j < ks.length; j++) {
        const b = ks[j]
        if (b.eliminado || Math.abs(a.prog - b.prog) % this.pista.L > 4) continue
        const dx = b.x - a.x, dz = b.z - a.z, q = Math.hypot(dx, dz), toque = 2.15 + (a.gigante > 0 ? 1 : 0) + (b.gigante > 0 ? 1 : 0)
        if (q >= toque || q === 0 || Math.abs(a.y - b.y) > (a.jato > 0 || b.jato > 0 ? 3 : 1.4)) continue
        const nx = dx / q, nz = dz / q, sobra = toque - q, total = a.at.peso + b.at.peso
        const pa = b.at.peso / total, pb = a.at.peso / total
        a.x -= nx * sobra * pa; a.z -= nz * sobra * pa
        b.x += nx * sobra * pb; b.z += nz * sobra * pb
        if (!espelho) {
          if (a.gigante > 0 !== b.gigante > 0) { const v = a.gigante > 0 ? b : a; if (golpear(v, this.avisar, 0.7)) v.achatado = 2.2 }
          if (a.jato > 0 !== b.jato > 0) golpear(a.jato > 0 ? b : a, this.avisar)
          if (a.invencivel > 0 && b.invencivel <= 0) golpear(b, this.avisar)
          else if (b.invencivel > 0 && a.invencivel <= 0) golpear(a, this.avisar)
        }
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
      if (k.eliminado || k.noAr || k.turbo > 0 || k.jato > 0) { k.vacuo = 0; continue }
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
