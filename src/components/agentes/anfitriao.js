// A sala do Agentes Secretos: times, papéis e mensagens. Roda na TV ou no celular de quem criou a mesa.
import * as motor from './motor.js'

const CHAVE = 'jogo-role:agentes:mesa'
const NOMES_BOT = ['Bot Nina', 'Bot Zé', 'Bot Chico', 'Bot Lia']
const nomeLimpo = (n) => String(n || '').trim().slice(0, 16) || 'Agente'

export class Mesa {
  constructor({ codigo, transport, storage, clock = Date.now, sorte = Math.random, competitivo }) {
    Object.assign(this, { codigo, transport, storage, clock, sorte, competitivo })
    this.pessoas = [] // { id, nome, time, chefe, presente, bot, local }
    this.jogo = null
    this.partida = null
    this.desde = clock()
    try {
      const salvo = JSON.parse(storage?.getItem(CHAVE) || 'null')
      if (salvo?.codigo === codigo) {
        this.pessoas = salvo.pessoas.map((p) => ({ ...p, presente: p.local === true || p.bot === true }))
        this.jogo = salvo.jogo
        this.partida = salvo.partida ?? null
      }
    } catch { /* mesa nova */ }
  }

  static codigoSalvo(storage, dono) {
    try {
      const salvo = JSON.parse(storage?.getItem(CHAVE) || 'null')
      return salvo?.pessoas.find((p) => p.local)?.id === dono ? (salvo?.codigo ?? null) : null
    } catch { return null }
  }

  salvar() {
    try { this.storage?.setItem(CHAVE, JSON.stringify({ codigo: this.codigo, pessoas: this.pessoas, jogo: this.jogo, partida: this.partida })) } catch { /* sem localStorage */ }
  }

  encerrar() {
    try { this.storage?.removeItem(CHAVE) } catch { /* sem localStorage */ }
  }

  pessoa(id) { return this.pessoas.find((p) => p.id === id) }

  // entra sempre no time menor; o primeiro de cada time já vem como chefe
  novaPessoa(dados) {
    const conta = (t) => this.pessoas.filter((p) => p.time === t).length
    const time = conta('vermelho') <= conta('azul') ? 'vermelho' : 'azul'
    const p = { ...dados, time, chefe: !this.pessoas.some((x) => x.time === time && x.chefe), presente: true }
    this.pessoas.push(p)
    return p
  }

  aoEntrar(id, dados = {}) {
    let p = this.pessoa(id)
    if (!p) {
      if (!this.jogo && this.pessoas.length >= motor.MAX_JOGADORES) this.tirarBot()
      if (this.pessoas.length >= motor.MAX_JOGADORES) { this.transport.enviar(id, { t: 'recusado', motivo: 'A mesa está cheia.' }); return true }
      // quem chega no meio entra como agente de campo
      p = this.novaPessoa({ id, nome: nomeLimpo(dados.nome), local: !!dados.local })
      if (this.jogo) p.chefe = false
    }
    p.presente = true
    this.mudou()
    return true
  }

  aoSumir(id, sumiu) {
    const p = this.pessoa(id)
    if (!p || p.local) return
    p.presente = !sumiu
    this.mudou()
  }

  aoSair(id) { this.aoSumir(id, true) }

  adicionarBot() {
    const nome = NOMES_BOT.find((n) => !this.pessoas.some((p) => p.nome === n))
    if (this.jogo || !nome) return false
    this.novaPessoa({ id: `bot-${NOMES_BOT.indexOf(nome)}`, nome, bot: true })
    this.mudou()
    return true
  }

  tirarBot() {
    const i = this.pessoas.findLastIndex((p) => p.bot)
    if (this.jogo || i < 0) return false
    this.pessoas.splice(i, 1)
    this.mudou()
    return true
  }

  // chefe é um por time
  escolher(id, time, chefe) {
    const p = this.pessoa(id)
    if (!p || this.jogo || !motor.TIMES.includes(time)) return
    if (chefe) for (const x of this.pessoas) if (x.time === time) x.chefe = false
    Object.assign(p, { time, chefe: !!chefe })
    this.mudou()
  }

  /** O que falta para começar; vazio quando pode. */
  impedimento() {
    const vivos = this.pessoas.filter((p) => p.presente)
    if (vivos.length < motor.MIN_JOGADORES) return `Faltam ${motor.MIN_JOGADORES - vivos.length} pra começar`
    for (const t of motor.TIMES) {
      const time = vivos.filter((p) => p.time === t)
      if (!time.some((p) => p.chefe)) return `Time ${t} sem chefe`
      if (time.length < 2) return `Time ${t} precisa de pelo menos 2`
    }
    return ''
  }

  comecar() {
    if ((this.jogo && this.jogo.fase !== 'fim') || this.impedimento()) return false
    this.pessoas = this.pessoas.filter((p) => p.presente)
    this.jogo = motor.novaPartida(this.sorte)
    this.desde = this.clock()
    this.partida = null
    // mesa com bot é treino: não vale para o ranking
    if (!this.pessoas.some((x) => x.bot)) this.competitivo?.abrir().then((id) => { this.partida = id; this.mudou() })
    this.mudou()
    return true
  }

  voltarAoLobby() {
    this.jogo = null
    this.pessoas = this.pessoas.filter((p) => p.presente)
    this.mudou()
  }

  aplicar(novo) {
    if (!novo || novo === this.jogo) return false
    this.jogo = novo
    this.desde = this.clock()
    if (novo.fase === 'fim' && this.partida) {
      this.competitivo?.encerrar(this.partida, this.pessoas.map((p) => p.id), this.pessoas.filter((p) => p.time === novo.vencedor).map((p) => p.id))
      this.partida = null
    }
    this.mudou()
    return true
  }

  aoMensagem(id, m) {
    const p = this.pessoa(id)
    if (!p) return
    const j = this.jogo
    if (m.t === 'time') this.escolher(id, m.time, m.chefe)
    else if (m.t === 'comecar') this.comecar()
    else if (m.t === 'lobby' && j?.fase === 'fim') this.voltarAoLobby()
    // só o chefe do time da vez dá dica; só os agentes dele abrem cartas
    else if (j && m.turno === j.turno && p.time === j.vez) {
      if (m.t === 'dica' && p.chefe) this.aplicar(motor.darDica(j, m.palavra, m.numero))
      else if (m.t === 'abrir' && !p.chefe) this.aplicar(motor.abrir(j, m.i))
      else if (m.t === 'parar' && !p.chefe) this.aplicar(motor.parar(j))
    }
  }

  // os bots jogam sozinhos para dar pra testar sem a turma toda
  tique() {
    const j = this.jogo
    if (!j || j.fase === 'fim' || this.clock() - this.desde < 2500) return
    const time = this.pessoas.filter((p) => p.time === j.vez)
    if (j.fase === 'dica') {
      if (time.find((p) => p.chefe)?.bot) this.aplicar(motor.darDica(j, 'Sorte', 1))
    } else if (time.filter((p) => !p.chefe).every((p) => p.bot)) {
      const fechadas = j.abertas.map((a, i) => (a ? -1 : i)).filter((i) => i >= 0)
      this.aplicar(j.palpites >= 1 ? motor.parar(j) : motor.abrir(j, fechadas[Math.floor(this.sorte() * fechadas.length)]))
    }
  }

  // o que todo mundo vê: as cores só das cartas abertas (todas no fim)
  visao() {
    const j = this.jogo
    return {
      codigo: this.codigo,
      pessoas: this.pessoas.filter((p) => this.jogo || p.presente).map((p) => ({ id: p.id, nome: p.nome, time: p.time, chefe: p.chefe, bot: !!p.bot })),
      impedimento: this.impedimento(),
      jogo: j && { ...j, chave: j.chave.map((c, i) => (j.abertas[i] || j.fase === 'fim' ? c : null)), faltam: Object.fromEntries(motor.TIMES.map((t) => [t, motor.faltam(j, t)])) },
    }
  }

  // a chave completa só vai para os chefes
  mensagemPara(id) {
    const chefe = this.pessoa(id)?.chefe
    return { t: 'estado', privado: true, partida: this.partida, ...this.visao(), voce: { id, chave: chefe && this.jogo ? this.jogo.chave : null } }
  }

  enviarPara(id) { this.transport.enviar(id, this.mensagemPara(id)) }

  mudou() {
    this.salvar()
    for (const p of this.pessoas) if (p.presente && !p.bot) this.enviarPara(p.id)
    this.aoMudar?.()
  }
}
