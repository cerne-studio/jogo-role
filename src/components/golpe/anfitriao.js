// A sala do Golpe: quem entrou, as mensagens de cada um, os bots e o relógio. Roda na TV ou no celular de quem criou.
import * as motor from './motor.js'

const CHAVE = 'jogo-role:golpe:mesa'
const NOMES_BOT = ['Bot Nina', 'Bot Zé', 'Bot Chico', 'Bot Lia', 'Bot Tuca', 'Bot Dora', 'Bot Gil']
const nomeLimpo = (n) => String(n || '').trim().slice(0, 16) || 'Figurão'
export const PRAZO_REACAO = 25000 // quem não responde deixa passar

export class Mesa {
  constructor({ codigo, transport, storage, clock = Date.now, sorte = Math.random, competitivo }) {
    Object.assign(this, { codigo, transport, storage, clock, sorte, competitivo })
    this.pessoas = [] // { id, nome, presente, bot, local }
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

  aoEntrar(id, dados = {}) {
    let p = this.pessoa(id)
    if (!p) {
      if (!this.jogo && this.pessoas.length >= motor.MAX_JOGADORES) this.tirarBot()
      if (this.pessoas.length >= motor.MAX_JOGADORES || this.jogo) {
        this.transport.enviar(id, { t: 'recusado', motivo: this.jogo ? 'A partida já começou. Entre na próxima.' : 'A mesa está cheia.' })
        return true
      }
      p = { id, nome: nomeLimpo(dados.nome), local: !!dados.local }
      this.pessoas.push(p)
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
    if (this.jogo || !nome || this.pessoas.length >= motor.MAX_JOGADORES) return false
    this.pessoas.push({ id: `bot-${NOMES_BOT.indexOf(nome)}`, nome, bot: true, presente: true })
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

  comecar() {
    if (this.jogo && this.jogo.fase !== 'fim') return false
    const vivos = this.pessoas.filter((p) => p.presente)
    if (vivos.length < motor.MIN_JOGADORES) return false
    this.pessoas = vivos
    this.jogo = motor.novaPartida(vivos, this.sorte)
    this.desde = this.clock()
    this.partida = null
    // mesa com bot é treino: não vale para o ranking
    if (!vivos.some((x) => x.bot)) this.competitivo?.abrir().then((id) => { this.partida = id; this.mudou() })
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
    // o prazo recomeça quando muda a pergunta, não a cada "deixa passar"
    if (novo.fase !== this.jogo.fase || novo.vez !== this.jogo.vez) this.desde = this.clock()
    this.jogo = novo
    if (novo.fase === 'fim' && this.partida) {
      this.competitivo?.encerrar(this.partida, this.pessoas.map((p) => p.id), [novo.vencedor])
      this.partida = null
    }
    this.mudou()
    return true
  }

  aoMensagem(id, m) {
    if (!this.pessoa(id)) return
    const j = this.jogo
    if (m.t === 'comecar') return this.comecar()
    if (m.t === 'lobby' && j?.fase === 'fim') return this.voltarAoLobby()
    if (!j) return
    // reações valem só para a pergunta que a pessoa estava vendo
    if (['passar', 'duvidar', 'bloquear'].includes(m.t) && m.pergunta !== this.pergunta()) return
    if (m.t === 'agir') this.aplicar(motor.agir(j, id, m.tipo, m.alvo))
    else if (m.t === 'passar') this.aplicar(motor.passar(j, id))
    else if (m.t === 'duvidar') this.aplicar(motor.duvidar(j, id))
    else if (m.t === 'bloquear') this.aplicar(motor.bloquear(j, id, m.papel))
    else if (m.t === 'perder') this.aplicar(motor.perder(j, id, m.i))
    else if (m.t === 'trocar') this.aplicar(motor.trocar(j, id, m.indices))
  }

  pergunta() {
    const j = this.jogo
    return j && `${j.vez}:${j.fase}:${j.acao?.semDuvida ? 1 : 0}:${j.log.length}:${j.log.at(-1)}`
  }

  // bots jogam sozinhos; quem demora ou sumiu não trava a mesa
  tique() {
    const j = this.jogo
    if (!j || j.fase === 'fim') return
    const passou = this.clock() - this.desde
    const autonomo = (id) => { const p = this.pessoa(id); return !p || p.bot }
    const sumido = (id) => this.pessoa(id)?.presente === false && passou > 60000
    const um = (l) => l[Math.floor(this.sorte() * l.length)]
    if (j.fase === 'reacao' || j.fase === 'bloqueio') {
      const fila = motor.esperando(j)
      if (passou > PRAZO_REACAO) return this.aplicar(fila.reduce((s, id) => motor.passar(s, id), j))
      const bot = fila.find(autonomo)
      if (!bot || passou < 2500) return
      const bloqueios = motor.podeBloquear(j, bot)
      const eu = motor.pessoa(j, bot)
      const verdadeiro = bloqueios.find((p) => eu.cartas.some((c) => !c.morta && c.p === p))
      if (verdadeiro) return this.aplicar(motor.bloquear(j, bot, verdadeiro))
      if (motor.podeDuvidar(j, bot) && this.sorte() < 0.12) return this.aplicar(motor.duvidar(j, bot))
      return this.aplicar(motor.passar(j, bot))
    }
    const quem = j.fase === 'perder' ? j.perder.quem : j.fase === 'troca' ? j.troca.quem : j.vez
    if (sumido(quem)) return this.aplicar(motor.desistir(j, quem))
    if (!autonomo(quem) || passou < 2500) return
    const eu = motor.pessoa(j, quem)
    if (j.fase === 'perder') return this.aplicar(motor.perder(j, quem, eu.cartas.findIndex((c) => !c.morta)))
    if (j.fase === 'troca') return this.aplicar(motor.trocar(j, quem, j.troca.opcoes.map((_, i) => i).slice(-j.troca.ficam)))
    const alvo = um(motor.vivos(j).filter((x) => x.id !== quem)).id
    const tem = (p) => eu.cartas.some((c) => !c.morta && c.p === p)
    const tipo = eu.moedas >= 7 ? 'golpe'
      : tem('matador') && eu.moedas >= 3 ? 'matador'
        : tem('tesoureiro') || this.sorte() < 0.2 ? 'tesoureiro'
          : tem('ladrao') ? 'ladrao' : 'salario'
    return this.aplicar(motor.agir(j, quem, tipo, alvo))
  }

  // o que todo mundo vê: cargos só das cartas já perdidas
  visao() {
    const j = this.jogo
    return {
      codigo: this.codigo,
      pessoas: this.pessoas.filter((p) => this.jogo || p.presente).map((p) => ({ id: p.id, nome: p.nome, bot: !!p.bot })),
      jogo: j && {
        vez: j.vez, fase: j.fase, acao: j.acao, bloqueio: j.bloqueio, log: j.log, vencedor: j.vencedor,
        perder: j.perder, trocando: j.troca?.quem ?? null, esperando: motor.esperando(j), pergunta: this.pergunta(),
        jogadores: j.jogadores.map((x) => ({ id: x.id, nome: x.nome, moedas: x.moedas, cartas: x.cartas.map((c) => ({ morta: c.morta, p: c.morta || j.fase === 'fim' ? c.p : null })) })),
      },
    }
  }

  mensagemPara(id) {
    const j = this.jogo
    const eu = j && motor.pessoa(j, id)
    return {
      t: 'estado', privado: true, partida: this.partida, ...this.visao(),
      voce: {
        id,
        cartas: eu?.cartas ?? null,
        opcoes: j?.troca?.quem === id ? j.troca : null,
        duvidar: eu ? motor.podeDuvidar(j, id) : false,
        bloquear: eu ? motor.podeBloquear(j, id) : [],
      },
    }
  }

  enviarPara(id) { this.transport.enviar(id, this.mensagemPara(id)) }

  mudou() {
    this.salvar()
    for (const p of this.pessoas) if (p.presente && !p.bot) this.enviarPara(p.id)
    this.aoMudar?.()
  }
}
