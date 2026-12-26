// Base dos minigames com personagem. Simulação pura: sem DOM, sem three, sem relógio.
// A TV avança em passos fixos; o celular só manda direção e contagem de botão.
export const PASSO = 20
export const CONTAGEM_MS = 6500 // tempo de ler a regra; o 3, 2, 1 ocupa os 3 s finais
const EPILOGO_MS = 1400 // tempo para ver o último lance antes do resultado
const SILENCIO_MS = 1400 // sem notícia do celular, o personagem para de andar
const BUFFER_BOTAO_MS = 160 // aperto um pouco adiantado ainda vale

const R = Math.SQRT1_2
// 0 = parado; 1 = cima (longe da câmera) e segue no sentido horário, de 45 em 45 graus.
export const DIRECOES = [[0, 0], [0, -1], [R, -R], [1, 0], [R, R], [0, 1], [-R, R], [-1, 0], [-R, -R]]
export const direcaoDe = (x, z, folga = .001) =>
  Math.hypot(x, z) <= folga ? 0 : ((Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8) + 1

const sementeTexto = texto => {
  let n = 2166136261
  for (const c of String(texto)) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  return n >>> 0
}
export const criarSorte = texto => {
  let s = sementeTexto(texto)
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000
  }
}
export const entre = (sorte, a, b) => a + (b - a) * sorte()
export const prender = (v, a, b) => Math.max(a, Math.min(b, v))
const entradaNova = () => ({ dir: 0, botoes: 0, seq: 0, apertoAte: -1, vista: -Infinity })

export class Minigame {
  constructor(jogo, decisao, { agora = 0, chave = decisao?.id, nonce = chave, duracao = 40000 } = {}) {
    if (!decisao || decisao.tipo !== 'minigame') throw new Error('decisão de minigame inválida')
    this.jogo = jogo
    this.id = decisao.id
    this.nonce = nonce
    this.decisao = decisao
    this.participantes = [...(decisao.dados?.participantes || [])]
    this.solo = decisao.dados?.solo ?? null // 1 contra todos: quem joga sozinho
    this.duracao = duracao
    this.fase = 'contagem'
    this.tempo = 0
    this.resto = 0
    this.ultimoAgora = agora
    this.fimEm = null
    this.terminou = false
    this.sorte = criarSorte(`${chave}:mundo`)
    this.sorteBot = Object.fromEntries(this.participantes.map(id => [id, criarSorte(`${chave}:${id}`)]))
    this.scores = Object.fromEntries(this.participantes.map(id => [id, 0]))
    this.entradas = Object.fromEntries(this.participantes.map(id => [id, entradaNova()]))
    this.bonecos = {}
  }

  // Tempo de jogo valendo (0 durante a contagem) e quanto falta.
  get jogado() { return Math.max(0, this.tempo - CONTAGEM_MS) }
  get falta() { return Math.max(0, this.duracao - this.jogado) }

  timeDo(id) {
    const times = this.decisao.dados?.times
    return Array.isArray(times) ? times.findIndex(time => time.includes(id)) : null
  }
  parceiros(a, b) { const t = this.timeDo(a); return t !== null && t >= 0 && t === this.timeDo(b) }

  zerarContagens(id) { if (this.entradas[id]) this.entradas[id] = entradaNova() }
  assumirBot(id) { const e = this.entradas[id]; if (e) { e.dir = 0; e.apertoAte = -1 } }

  // dir: estado atual; b: apertos acumulados; s: ordem do envio. Repetido ou atrasado não muda nada.
  toque(id, entrada) {
    const e = this.entradas[id]
    if (!e || !entrada || typeof entrada !== 'object') return false
    const { dir, b, s } = entrada
    if (!Number.isSafeInteger(s) || s < 1 || !Number.isInteger(dir) || dir < 0 || dir > 8 || !Number.isSafeInteger(b) || b < 0) return false
    if (s < e.seq) return false
    e.vista = this.tempo
    if (s === e.seq) return false
    e.seq = s; e.dir = dir
    if (b > e.botoes) {
      e.botoes = b
      if (this.fase === 'correndo') e.apertoAte = this.tempo + BUFFER_BOTAO_MS
    }
    return true
  }

  // O aperto só é gasto quando o jogo consegue usá-lo.
  apertou(id) { return this.entradas[id].apertoAte >= this.tempo }
  gastarAperto(id) { this.entradas[id].apertoAte = -1 }

  avancar(dt = 0, jogadores = {}) {
    if (this.terminou) return
    const ms = Number.isFinite(dt) ? Math.max(0, dt) : 0
    this.ultimoAgora += ms
    this.resto += ms
    while (this.resto >= PASSO && !this.terminou) {
      this.resto -= PASSO
      this.tempo += PASSO
      if (this.fase === 'contagem') { if (this.tempo >= CONTAGEM_MS) this.fase = 'correndo'; continue }
      for (const id of this.participantes) {
        const e = this.entradas[id]
        if (jogadores[id]?.controle === 'bot') {
          const plano = this.pensar(id, this.sorteBot[id]) || {}
          e.dir = plano.dir || 0
          if (plano.botao) e.apertoAte = this.tempo
        } else if (this.tempo - e.vista > SILENCIO_MS) e.dir = 0
      }
      this.passo(PASSO / 1000)
      if (this.fimEm === null && (this.jogado >= this.duracao || this.acabou())) this.fimEm = this.tempo + EPILOGO_MS
      if (this.fimEm !== null && this.tempo >= this.fimEm) { this.terminou = true; this.fase = 'fim' }
    }
  }

  placarTimes(times) { return times.map(time => time.reduce((n, id) => n + (this.scores[id] || 0), 0) / time.length) }

  // ── peças que os jogos dividem ──
  // Anda, arranca ou cambaleia. Devolve true se o personagem está sob controle.
  andar(id, s, { vel = 4.8, arranque = null } = {}) {
    const b = this.bonecos[id], agora = this.jogado, freio = Math.exp(-s * 5)
    b.acao = 'parado'
    if (agora < (b.tontoAte ?? 0)) { b.x += b.vx * s; b.z += b.vz * s; b.vx *= freio; b.vz *= freio; b.acao = 'triste'; return false }
    const [dx, dz] = DIRECOES[this.entradas[id].dir]
    if (dx || dz) b.rumo = Math.atan2(dx, dz)
    if (arranque && this.valendo && agora >= (b.livreEm ?? 0) && this.apertou(id)) {
      this.gastarAperto(id)
      b.arrancaAte = agora + arranque.ms; b.livreEm = agora + arranque.recarga
      b.vx = Math.sin(b.rumo) * arranque.vel; b.vz = Math.cos(b.rumo) * arranque.vel
    }
    if (agora < (b.arrancaAte ?? 0)) { b.x += b.vx * s; b.z += b.vz * s; b.acao = 'andar'; return true }
    b.x += dx * vel * s; b.z += dz * vel * s
    if (dx || dz) b.acao = 'andar'
    return true
  }
  arrancando(b) { return this.jogado < (b.arrancaAte ?? 0) }
  tontear(b, ms, vx = 0, vz = 0) { b.tontoAte = this.jogado + ms; b.arrancaAte = 0; b.vx = vx; b.vz = vz }

  // Pulo: k e y saem do relógio; `duracao` ms no ar.
  pular(id, { duracao = 680, altura = 1.7 } = {}) {
    const b = this.bonecos[id], agora = this.jogado
    if (b.puloEm == null && agora >= (b.livreEm ?? 0) && agora >= (b.tontoAte ?? 0) && this.apertou(id)) { this.gastarAperto(id); b.puloEm = agora }
    b.k = 0; b.y = 0
    if (b.puloEm == null) return false
    b.k = (agora - b.puloEm) / duracao
    if (b.k >= 1) { b.k = 0; b.puloEm = null; b.livreEm = agora + 110; return false }
    b.y = altura * 4 * b.k * (1 - b.k); b.acao = 'saltar'
    return true
  }

  // Vidas: quem cai fora vale o tempo que ficou; quem tem vida vale sempre mais.
  vivos() { return this.participantes.filter(id => this.bonecos[id].vidas > 0) }
  tirarVida(id) { const b = this.bonecos[id]; b.vidas--; if (!b.vidas) { b.foraEm = this.jogado; this.scores[id] = Math.max(0, this.jogado + (b.extra ?? 0) / 1000) } }
  pontuarVidas() { if (this.valendo) for (const id of this.vivos()) this.scores[id] = this.bonecos[id].vidas * 100000 + this.jogado + (this.bonecos[id].extra ?? 0) } // extra: desempate de cada jogo
  sobrouUm() { const v = this.vivos(); return v.length <= 1 || (this.timeDo(v[0]) !== null && v.every(id => this.parceiros(id, v[0]))) }
  // Volta fechada de lugares iguais para todos, de frente para o centro.
  roda(raio, i, n = this.participantes.length) { const a = (i + .5) / n * Math.PI * 2; return { x: Math.cos(a) * raio, z: Math.sin(a) * raio, y: 0, k: 0, rumo: Math.atan2(-Math.cos(a), -Math.sin(a)), acao: 'parado' } }

  get valendo() { return this.fase === 'correndo' && this.fimEm === null }
  acabou() { return false }

  resultado(decisao = this.decisao) {
    if (!this.terminou || decisao?.id !== this.id) return null
    const dados = decisao.dados || {}
    if (dados.formato === 'times') {
      const direto = this.timeVencedor?.()
      if (direto !== undefined) return { tipo: 'resultado', decisaoId: this.id, timeVencedor: direto }
      // média por pessoa: um time de 3 não ganha de um de 2 só por ser maior
      const [a, b] = this.placarTimes(dados.times)
      return { tipo: 'resultado', decisaoId: this.id, timeVencedor: a === b ? null : a > b ? 0 : 1 }
    }
    const posicoes = Object.fromEntries(this.participantes.map(id => [id, 1 + this.participantes.filter(o => this.scores[o] > this.scores[id]).length]))
    return { tipo: 'resultado', decisaoId: this.id, posicoes }
  }
}

// Personagens não se atravessam: cada um cede metade.
export function separar(lista, raio) {
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
    const a = lista[i], b = lista[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz)
    if (d >= raio * 2) continue
    const nx = d > .001 ? dx / d : 1, nz = d > .001 ? dz / d : 0, f = (raio * 2 - d) / 2
    a.x -= nx * f; a.z -= nz * f; b.x += nx * f; b.z += nz * f
  }
}
