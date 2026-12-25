const CONTAGEM_MS = 3000
const MAX_CORRIDA_MS = 25000
const DISTANCIA = 20
const LIMITE_TOQUES = 5
const LIMITE_PACOTE = 10

const sementeTexto = texto => {
  let n = 2166136261
  for (const c of String(texto)) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  return n >>> 0
}
const rng = semente => () => ((semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0) / 0x100000000)

// Simulação sem DOM: a sessão decide quando chamá-la e a tela só a desenha.
export class CorridaCaranguejo {
  constructor(decisao, { agora = 0, distancia = DISTANCIA, chave = decisao?.id, nonce = chave } = {}) {
    if (!decisao || decisao.tipo !== 'minigame') throw new Error('decisão de minigame inválida')
    this.jogo = 'caranguejo'
    this.id = decisao.id
    this.nonce = nonce
    this.decisao = decisao
    this.participantes = [...(decisao.dados?.participantes || [])]
    this.distancia = distancia
    this.fase = 'contagem'
    this.tempo = 0
    this.ultimoAgora = agora
    this.inicio = agora
    this.terminou = false
    this.scores = Object.fromEntries(this.participantes.map(id => [id, 0]))
    this.ultimoLado = Object.fromEntries(this.participantes.map(id => [id, null]))
    this.contagens = Object.fromEntries(this.participantes.map(id => [id, { e: 0, d: 0 }]))
    this.toques = Object.fromEntries(this.participantes.map(id => [id, []]))
    this.pendentes = Object.fromEntries(this.participantes.map(id => [id, []]))
    this.bot = Object.fromEntries(this.participantes.map(id => [id, { sorte: rng(sementeTexto(`${chave}:${id}`)), proximo: CONTAGEM_MS, lado: null }]))
  }

  timeDo(id) {
    const times = this.decisao.dados?.times
    return Array.isArray(times) ? times.findIndex(time => time.includes(id)) : null
  }

  zerarContagens(id) { if (this.contagens[id]) { this.contagens[id] = { e: 0, d: 0 }; this.pendentes[id] = []; this.toques[id] = []; this.ultimoLado[id] = null } }
  assumirBot(id) { if (this.bot[id]) { this.bot[id].proximo = Math.max(this.bot[id].proximo, this.tempo); this.pendentes[id] = [] } }

  janelaLivre(id, agora) {
    const lista = this.toques[id]
    while (lista.length && agora - lista[0] >= 1000) lista.shift()
    return lista.length < LIMITE_TOQUES
  }

  mover(id, lado, agora) {
    if (!this.participantes.includes(id) || !['e', 'd'].includes(lado) || this.fase !== 'correndo' || this.terminou) return false
    if (!this.janelaLivre(id, agora)) return false
    this.toques[id].push(agora)
    // Repetir o mesmo lado é aceito, mas não faz o caranguejo avançar.
    if (this.ultimoLado[id] === lado) return false
    this.ultimoLado[id] = lado
    this.scores[id] += 1
    if (this.scores[id] >= this.distancia) this.terminou = true
    return true
  }

  // A rede entrega toques em rajada: o que passa do limite espera a janela abrir.
  drenar(id, agora) {
    const fila = this.pendentes[id]
    let aceito = false
    while (fila.length && !this.terminou && this.janelaLivre(id, agora)) aceito = this.mover(id, fila.shift(), agora) || aceito
    return aceito
  }

  toque(id, entrada, agora = this.ultimoAgora) {
    if (typeof entrada === 'string') return this.mover(id, entrada, agora)
    if (!entrada || typeof entrada !== 'object' || !this.participantes.includes(id)) return false
    const anterior = this.contagens[id]
    const e = Number.isInteger(entrada.e) && entrada.e >= anterior.e ? entrada.e : anterior.e
    const d = Number.isInteger(entrada.d) && entrada.d >= anterior.d ? entrada.d : anterior.d
    const faltam = { e: Math.min(LIMITE_PACOTE, e - anterior.e), d: Math.min(LIMITE_PACOTE, d - anterior.d) }
    anterior.e = e; anterior.d = d
    if (this.fase !== 'correndo') return false
    const fila = this.pendentes[id]
    let lado = (fila.at(-1) ?? this.ultimoLado[id]) === 'e' ? 'd' : 'e'
    while ((faltam.e || faltam.d) && fila.length < LIMITE_PACOTE) {
      if (!faltam[lado]) lado = lado === 'e' ? 'd' : 'e'
      if (!faltam[lado]) break
      fila.push(lado); faltam[lado]--; lado = lado === 'e' ? 'd' : 'e'
    }
    return this.drenar(id, agora)
  }

  avancar(dt = 0, jogadores = {}) {
    if (this.terminou) return
    const ms = Number.isFinite(dt) ? Math.max(0, dt) : 0
    this.tempo += ms
    this.ultimoAgora += ms
    if (this.fase === 'contagem' && this.tempo >= CONTAGEM_MS) this.fase = 'correndo'
    if (this.fase !== 'correndo') return
    for (const id of this.participantes) {
      if (jogadores[id]?.controle !== 'bot') { this.drenar(id, this.ultimoAgora); continue }
      const bot = this.bot[id]
      while (this.tempo >= bot.proximo && !this.terminou) {
        bot.proximo += 280 + Math.floor(bot.sorte() * 180)
        const lado = bot.lado === 'e' ? 'd' : bot.lado === 'd' ? 'e' : (bot.sorte() < .5 ? 'e' : 'd')
        bot.lado = lado
        this.mover(id, lado, this.ultimoAgora)
      }
    }
    if (this.tempo >= CONTAGEM_MS + MAX_CORRIDA_MS) this.terminou = true
    if (this.terminou) this.fase = 'fim'
  }

  resultado(decisao = this.decisao) {
    if (!this.terminou || decisao?.id !== this.id) return null
    const dados = decisao.dados || {}
    if (dados.formato === 'times') {
      const totais = dados.times.map(time => time.reduce((n, id) => n + (this.scores[id] || 0), 0))
      return { tipo: 'resultado', decisaoId: this.id, timeVencedor: totais[0] === totais[1] ? null : (totais[0] > totais[1] ? 0 : 1) }
    }
    const posicoes = Object.fromEntries(this.participantes.map(id => [id, 1 + this.participantes.filter(outro => this.scores[outro] > this.scores[id]).length]))
    return { tipo: 'resultado', decisaoId: this.id, posicoes }
  }
}

export const CARANGUEJO = { CONTAGEM_MS, MAX_CORRIDA_MS, DISTANCIA, LIMITE_TOQUES, LIMITE_PACOTE }
