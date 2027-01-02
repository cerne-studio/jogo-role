// A sala: quem entrou, o relógio das fases e as mensagens. Roda na TV ou no celular de quem criou a mesa.
import * as motor from './motor.js'
import { decidir, NOMES_BOT } from './bot.js'

export const BICHOS = ['polvo', 'tubarao', 'caranguejo', 'pinguim', 'morsa', 'papagaio', 'sapo', 'gato']
export const DURACAO = { anuncio: 3600, revelando: 4600, mirando: 4200, disparo: 3600 }
export const TEMPO_DA_VEZ = 45000
export const TEMPO_SUMIDO = 15000
const CHAVE = 'jogo-role:mentira:mesa'

const nomeLimpo = (n) => String(n || '').trim().slice(0, 16) || 'Marujo'

export class Mesa {
  constructor({ codigo, transport, storage, clock = Date.now, sorte = Math.random, competitivo }) {
    Object.assign(this, { codigo, transport, storage, clock, sorte, competitivo })
    this.partida = null // id no competitivo
    this.pessoas = [] // { id, nome, bicho, presente, sumiuEm }
    this.jogo = null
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

  // Só retoma a mesa salva se for do mesmo tipo: a TV não herda mesa de celular, nem o contrário.
  static codigoSalvo(storage, dono) {
    try {
      const salvo = JSON.parse(storage?.getItem(CHAVE) || 'null')
      const local = salvo?.pessoas.find((p) => p.local)?.id
      return local === dono ? (salvo?.codigo ?? null) : null
    } catch { return null }
  }

  salvar() {
    try { this.storage?.setItem(CHAVE, JSON.stringify({ codigo: this.codigo, pessoas: this.pessoas, jogo: this.jogo, partida: this.partida })) } catch { /* sem localStorage */ }
  }

  encerrar() {
    try { this.storage?.removeItem(CHAVE) } catch { /* sem localStorage */ }
  }

  pessoa(id) { return this.pessoas.find((p) => p.id === id) }

  bichoLivre(depoisDe) {
    const usados = new Set(this.pessoas.map((p) => p.bicho))
    const inicio = depoisDe ? BICHOS.indexOf(depoisDe) + 1 : 0
    for (let k = 0; k < BICHOS.length; k++) {
      const b = BICHOS[(inicio + k) % BICHOS.length]
      if (!usados.has(b)) return b
    }
    return null
  }

  aoEntrar(id, dados = {}) {
    let p = this.pessoa(id)
    if (!p) {
      if (this.jogo && this.jogo.fase !== 'fim') { this.transport.enviar(id, { t: 'recusado', motivo: 'Partida em andamento. Entra na próxima!', cheia: true }); return true }
      // no lobby, quem caiu cede a cadeira
      if (this.pessoas.length >= motor.MAX_JOGADORES && !this.jogo) this.pessoas = this.pessoas.filter((x) => x.presente)
      // gente de verdade toma o lugar de um bot
      if (this.pessoas.length >= motor.MAX_JOGADORES && !this.jogo) this.tirarBot()
      if (this.pessoas.length >= motor.MAX_JOGADORES) { this.transport.enviar(id, { t: 'recusado', motivo: 'A mesa está cheia.', cheia: true }); return true }
      p = { id, nome: nomeLimpo(dados.nome), bicho: this.bichoLivre(), presente: true, local: !!dados.local }
      this.pessoas.push(p)
    }
    p.presente = true
    p.sumiuEm = null
    this.mudou()
    return true
  }

  aoSumir(id, sumiu) {
    const p = this.pessoa(id)
    if (!p || p.local) return
    p.presente = !sumiu
    p.sumiuEm = sumiu ? this.clock() : null
    this.mudou()
  }

  aoSair(id) { this.aoSumir(id, true) }

  adicionarBot() {
    if ((this.jogo && this.jogo.fase !== 'fim') || this.pessoas.length >= motor.MAX_JOGADORES) return false
    const nome = NOMES_BOT.find((n) => !this.pessoas.some((p) => p.nome === n))
    if (!nome) return false
    this.pessoas.push({ id: `bot-${NOMES_BOT.indexOf(nome)}`, nome, bicho: this.bichoLivre(), presente: true, bot: true })
    this.mudou()
    return true
  }

  tirarBot() {
    if (this.jogo && this.jogo.fase !== 'fim') return false
    const i = this.pessoas.findLastIndex((p) => p.bot)
    if (i < 0) return false
    this.pessoas.splice(i, 1)
    this.mudou()
    return true
  }

  tirar(id) {
    if (this.jogo && this.jogo.fase !== 'fim') return
    this.pessoas = this.pessoas.filter((p) => p.id !== id)
    this.transport.enviar(id, { t: 'recusado', motivo: 'Você saiu da mesa.' })
    this.mudou()
  }

  comecar() {
    if (this.jogo && this.jogo.fase !== 'fim') return false
    this.pessoas = this.pessoas.filter((p) => p.presente)
    if (this.pessoas.length < motor.MIN_JOGADORES) return false
    this.jogo = motor.novaPartida(this.pessoas, this.sorte)
    this.desde = this.clock()
    this.partida = null
    const jogo = this.jogo.jogadores
    // mesa com bot é treino: não vale para o ranking
    if (!this.pessoas.some((x) => x.bot)) this.competitivo?.abrir().then((id) => {
      if (this.jogo?.jogadores.some((j, i) => j.id !== jogo[i]?.id)) return
      this.partida = id
      this.mudou()
    })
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
    const trocouDeVez = novo.fase !== this.jogo.fase || novo.vez !== this.jogo.vez || novo.turno !== this.jogo.turno
    this.jogo = novo
    if (trocouDeVez) this.desde = this.clock()
    if (novo.fase === 'fim' && this.partida) {
      this.competitivo?.encerrar(this.partida, novo.jogadores.map((j) => j.id), novo.vencedor)
      this.partida = null
    }
    this.mudou()
    return true
  }

  aoMensagem(id, m) {
    const p = this.pessoa(id)
    if (!p) return
    if (m.t === 'bicho' && !this.jogo) {
      p.bicho = this.bichoLivre(p.bicho) ?? p.bicho
      this.mudou()
    } else if (m.t === 'comecar') this.comecar()
    else if (m.t === 'bot' && p.local) this.adicionarBot()
    else if (m.t === 'tirarBot' && p.local) this.tirarBot()
    else if (m.t === 'lobby' && this.jogo?.fase === 'fim') this.voltarAoLobby()
    // `turno` evita que um toque repetido ou atrasado valha em outra vez
    else if (this.jogo && m.turno === this.jogo.turno) {
      if (m.t === 'jogar') this.aplicar(motor.jogar(this.jogo, id, m.cartas))
      else if (m.t === 'duvidar') this.aplicar(motor.duvidar(this.jogo, id))
    } else if (m.t === 'jogar' || m.t === 'duvidar') this.enviarPara(id)
  }

  tique() {
    const j = this.jogo
    if (!j || j.fase === 'fim') return
    const passou = this.clock() - this.desde
    if (j.fase === 'anuncio' && passou >= DURACAO.anuncio) this.aplicar(motor.comecarRodada(j))
    else if (j.fase === 'revelando' && passou >= DURACAO.revelando) this.aplicar(motor.mirar(j))
    else if (j.fase === 'mirando' && passou >= DURACAO.mirando) this.aplicar(motor.disparar(j))
    else if (j.fase === 'disparo' && passou >= DURACAO.disparo) this.aplicar(motor.seguir(j, this.sorte))
    else if (j.fase === 'jogando') {
      const p = this.pessoa(j.vez)
      if (p?.bot) {
        // pensa um pouco antes de jogar
        if (passou >= 2200 + ((j.turno * 700) % 1800)) {
          const jogada = decidir(j, j.vez, this.sorte)
          this.aplicar(jogada.t === 'duvidar' ? motor.duvidar(j, j.vez) : motor.jogar(j, j.vez, jogada.cartas))
        }
        return
      }
      const sumido = p && !p.presente && this.clock() - Math.max(p.sumiuEm ?? 0, this.desde) >= TEMPO_SUMIDO
      if (sumido || passou >= TEMPO_DA_VEZ) this.aplicar(motor.jogadaAutomatica(j, this.sorte))
    }
  }

  // o que a tela grande (e o celular anfitrião) desenha
  visao() {
    return {
      codigo: this.codigo,
      pessoas: this.pessoas.filter((p) => this.jogo || p.presente).map((p) => ({ id: p.id, nome: p.nome, bicho: p.bicho, presente: p.presente, bot: !!p.bot })),
      jogo: motor.publico(this.jogo),
      prazo: this.jogo?.fase === 'jogando' ? Math.max(0, Math.ceil((TEMPO_DA_VEZ - (this.clock() - this.desde)) / 1000)) : null,
    }
  }

  mensagemPara(id) {
    const eu = this.jogo?.jogadores.find((j) => j.id === id)
    return { t: 'estado', privado: true, partida: this.partida, ...this.visao(), voce: { id, mao: eu?.mao ?? [] } }
  }

  enviarPara(id) { this.transport.enviar(id, this.mensagemPara(id)) }

  enviarTodos() { for (const p of this.pessoas) if (p.presente && !p.bot) this.enviarPara(p.id) }

  mudou() {
    this.salvar()
    this.enviarTodos()
    this.aoMudar?.()
  }
}
