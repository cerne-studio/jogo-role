import { aplicar as aplicarMotor, novaPartida } from '../motor/motor.js'
import { decidirBot, visaoBot } from '../motor/bot.js'
import { hashSalgado } from '../motor/rng.js'
import { CHAVE_TV, estadoSalvavel, memoria, VERSAO } from './memoria.js'
import { timeline } from './ritmo.js'
import { criarMinigame, escolherJogo } from '../minigames/catalogo.js'
import { PADRAO, tabuleiros } from '../dados/tabuleiros.js'
import { NUMEROS } from '../dados/numeros.js'
import { distribuir } from '../cena/personagens/escolha.js'

export const ASSENTOS = Array.from({ length: NUMEROS.maxJogadores }, (_, i) => `j${i + 1}`)
const copiar = valor => JSON.parse(JSON.stringify(valor))
const agoraPadrao = () => Date.now()
const nomeLimpo = nome => String(nome || '').trim().slice(0, 24) || 'Jogador'
const sementeNova = aleatorio => Math.floor(aleatorio() * 0x100000000) >>> 0

export class Anfitriao {
  constructor({ transport, storage, clock = agoraPadrao, randomness = Math.random, code, rodadas = 10, ritmo = false, minigame = false, tabuleiroId = PADRAO } = {}) {
    this.transport = transport || { enviar() {} }
    this.clock = clock
    this.randomness = randomness
    this.store = memoria(storage, CHAVE_TV)
    this.eventos = []
    // Apresentação e corrida são deliberadamente efêmeras: ao recarregar a TV
    // o estado do motor salvo continua, mas a animação/corrida recomeça.
    this.ritmo = !!ritmo
    // `minigame` com nome (ex.: 'coco') força sempre o mesmo jogo.
    this.minigameAtivo = !!minigame
    this.jogoFixo = typeof minigame === 'string' ? minigame : null
    this.apresentacao = []
    this.ocupadoAte = 0
    this.exibicao = null
    this.motivoPendente = null
    this.botProntoEm = 0
    this.corrida = null
    this.ultimoBot = 0
    this.ultimoEstado = 0
    this.ultimoTique = this.clock()
    this.encerrado = false
    const salvo = this.store.ler()
    if (estadoSalvavel(salvo)) {
      Object.assign(this, copiar(salvo))
      for (const id of ASSENTOS) if (this.seats[id]?.owner) {
        this.seats[id].presente = false
        this.seats[id].gracaAte = this.ultimoTique + 8000
      }
      this.fase = salvo.fase || 'partida'; this.soBots = !!salvo.soBots; this.pausada = this.fase === 'partida'
      this.eventos.push('Sala restaurada; aguardando jogadores ou bots.')
    } else {
      this.code = code || Math.random().toString(36).slice(2, 6).toUpperCase()
      this.rev = 0
      this.partida = 1
      this.rodadas = rodadas === 7 ? 7 : 10
      this.tabuleiroId = tabuleiros[tabuleiroId] ? tabuleiroId : PADRAO
      this.vagas = NUMEROS.minJogadores // tamanho pedido na TV; cresce sozinho se entrar mais gente
      this.jogados = []
      this.seats = Object.fromEntries(ASSENTOS.map(id => [id, { owner: null, nome: id, presente: false, liberado: false, gracaAte: null }]))
      this.estado = this.criarPartida()
      this.fase = 'lobby'; this.soBots = false; this.pausada = true
    }
    this.salvar()
  }

  criarPartida() {
    this.jogados = []
    return novaPartida({ semente: sementeNova(this.randomness), rodadas: this.rodadas, tabuleiroId: this.tabuleiroId, jogadores: this.mesa().map(id => ({
      id, nome: this.seats?.[id]?.nome || id, controle: this.seats?.[id]?.owner && this.seats[id].presente ? 'humano' : 'bot',
    })) })
  }

  // Quem joga: todo assento com dono, completado com bots até o tamanho pedido.
  mesa() {
    const donos = ASSENTOS.filter(id => this.seats[id].owner), n = Math.max(this.vagas, donos.length)
    return ASSENTOS.filter(id => donos.includes(id) || (ASSENTOS.filter(o => !donos.includes(o)).indexOf(id) < n - donos.length))
  }
  // Ajustes do lobby: tamanho da mesa, mapa e rodadas.
  configurar({ vagas, tabuleiroId, rodadas } = {}) {
    if (this.fase !== 'lobby') return
    if (vagas) this.vagas = Math.max(NUMEROS.minJogadores, Math.min(NUMEROS.maxJogadores, vagas))
    if (tabuleiros[tabuleiroId]) this.tabuleiroId = tabuleiroId
    if (rodadas) this.rodadas = rodadas === 7 ? 7 : 10
    this.estado = this.criarPartida(); this.mudar()
  }

  salvar() {
    if (!this.encerrado) this.store.salvar({ versao: VERSAO, code: this.code, rev: this.rev, partida: this.partida, rodadas: this.rodadas, tabuleiroId: this.tabuleiroId, vagas: this.vagas, jogados: this.jogados, seats: this.seats, estado: this.estado, fase: this.fase, soBots: this.soBots, pausada: this.pausada })
  }

  ocupado(agora = this.clock()) { return this.ritmo && this.ocupadoAte > agora }
  estadoExibido() { return this.exibicao?.estado || this.estado }

  aplicarAcao(acao, motivo) {
    if (this.ocupado()) return false
    const antes = copiar(this.estado)
    const r = aplicarMotor(this.estado, acao)
    if (r.estado === this.estado) return false
    this.estado = r.estado
    if (!this.ritmo || !r.eventos.length) {
      if (motivo) this.mudar(motivo)
      return true
    }
    this.apresentacao = timeline(r.eventos)
    this.exibicao = { estado: antes, fase: this.fase }
    this.ocupadoAte = this.clock() + this.apresentacao.at(-1).fim
    this.motivoPendente = motivo
    // O celular precisa largar a decisão já, sem esperar a transmissão periódica.
    this.transmitir()
    return true
  }

  concluirApresentacao(agora) {
    if (!this.ocupadoAte || agora < this.ocupadoAte) return false
    this.ocupadoAte = 0; this.apresentacao = []; this.exibicao = null
    const motivo = this.motivoPendente, pausa = this.corridaEm && agora - this.corridaEm < 6500 ? 4500 : 1500; this.motivoPendente = null // depois de minigame, tempo de ler o resultado
    if (this.estado.decisao?.tipo === 'minigame' && this.minigameAtivo) this.iniciarMinigame()
    if (this.botDaVez() && !(this.estado.decisao?.tipo === 'minigame' && this.minigameAtivo)) this.botProntoEm = agora + pausa
    this.mudar(motivo)
    return true
  }

  assentosPublicos() {
    const ids = ASSENTOS.filter(id => this.estado.jogadores[id]), elenco = distribuir(ids, Object.fromEntries(ids.map(id => [id, this.seats[id].personagem])))
    return Object.fromEntries(ids.map(id => [id, { personagem: elenco[id], nome: this.seats[id].nome, presente: !!this.seats[id].presente, controle: this.estado.jogadores[id].controle }]))
  }

  pacote(id) {
    const ocupado = this.ocupado()
    const estado = ocupado ? this.estadoExibido() : this.estado
    const jogo = visaoBot(estado)
    const decisao = jogo.decisao && jogo.decisao.jogador && this.seats[jogo.decisao.jogador].owner === id
      ? jogo.decisao : null
    const mini = !ocupado && this.corrida && this.estado.decisao?.id === this.corrida.id
      ? { id: this.corrida.id, jogo: this.corrida.jogo, nonce: this.corrida.nonce, fase: this.corrida.fase, participo: this.corrida.participantes.includes(this.assentoDo(id)), time: this.corrida.timeDo(this.assentoDo(id)) }
      : null
    return { t: 'estado', rev: this.rev, competitivo: this.competitivo ?? null, partida: this.partida, fase: this.fase === 'lobby' ? 'lobby' : estado.fase, eu: this.assentoDo(id), pausada: !!this.pausada, assentos: this.assentosPublicos(), jogo, decisao: ocupado || this.fase === 'lobby' ? null : decisao, minigame: mini }
  }

  enviarEstado(id) { if (this.encerrado) return; this.salvar(); this.transport.enviar(id, this.pacote(id)) }
  transmitir() {
    if (this.encerrado) return
    this.salvar()
    for (const seat of Object.values(this.seats)) if (seat.owner && seat.presente) this.transport.enviar(seat.owner, this.pacote(seat.owner))
  }
  mudar(motivo) { if (this.encerrado) return; if (motivo) this.eventos.push(motivo); this.eventos = this.eventos.slice(-20); this.rev++; this.salvar(); this.transmitir() }
  assentoDo(phoneId) { return ASSENTOS.find(id => this.seats[id].owner === phoneId) || null }
  humanosPresentes() { return ASSENTOS.some(id => this.seats[id].owner && this.seats[id].presente) }

  aoEntrar(phoneId, dados = {}) {
    let seat = this.assentoDo(phoneId)
    if (!seat) seat = ASSENTOS.find(id => (this.fase === 'lobby' || this.estado.jogadores[id]) && (!this.seats[id].owner || this.seats[id].liberado))
    if (!seat) { this.transport.enviar(phoneId, { t: 'recusado', cheia: true, motivo: 'A sala está cheia. Se alguém saiu, a TV pode liberar o assento e você entra sozinho.' }); return false }
    const s = this.seats[seat], voltou = !s.presente || this.estado.jogadores[seat]?.controle !== 'humano', nome = nomeLimpo(dados.nome)
    const sessaoMudou = !!dados.sessao && !!s.sessao && s.sessao !== dados.sessao
    s.owner = phoneId; s.nome = nome; s.presente = true; s.liberado = false; s.gracaAte = null
    // Heartbeats/reentradas do transporte não carregam sessão; não invalide
    // uma sessão de toque boa por causa deles.
    if (dados.sessao) s.sessao = dados.sessao
    if (sessaoMudou) this.corrida?.zerarContagens(seat)
    if (!this.estado.jogadores[seat]) this.estado = this.criarPartida()
    if (this.estado.jogadores[seat].controle !== 'humano') this.estado = aplicarMotor(this.estado, { tipo: 'controle', jogador: seat, controle: 'humano' }).estado
    if (voltou) { this.soBots = false; this.pausada = this.fase === 'lobby'; this.mudar(`${nome} ${this.fase === 'lobby' ? 'entrou' : 'voltou'} em ${seat}.`) }
    this.enviarEstado(phoneId)
    return true
  }

  aoSumir(phoneId, sumiu) {
    const seat = this.assentoDo(phoneId); if (!seat) return
    const s = this.seats[seat]
    const mudou = s.presente === !!sumiu || (!sumiu && this.estado.jogadores[seat].controle !== 'humano')
    if (!mudou) return
    s.presente = !sumiu; s.gracaAte = sumiu ? this.clock() + 8000 : null
    if (!sumiu && this.estado.jogadores[seat].controle !== 'humano') this.estado = aplicarMotor(this.estado, { tipo: 'controle', jogador: seat, controle: 'humano' }).estado
    if (!sumiu) { this.soBots = false; if (this.fase === 'partida') this.pausada = false }
    this.mudar(sumiu ? `${s.nome} desconectou; aguardando retorno.` : `${s.nome} voltou.`)
  }
  aoSair(phoneId) { this.aoSumir(phoneId, true) }

  aoMensagem(phoneId, mensagem) {
    if (!mensagem || typeof mensagem !== 'object') return
    if (mensagem.t === 'oi') { this.aoEntrar(phoneId, mensagem); return }
    if (!this.pausada) this.concluirApresentacao(this.clock())
    const seat = this.assentoDo(phoneId)
    if (!seat) { this.transport.enviar(phoneId, { t: 'recusado', motivo: 'Entre na sala primeiro.' }); return }
    this.aoSumir(phoneId, false)
    if (mensagem.t === 'personagem') { this.escolherPersonagem(seat, mensagem.id); return }
    if (mensagem.t === 'toque') { this.aoToque(seat, mensagem); return }
    if (mensagem.t !== 'intencao') return
    if (mensagem.partida !== this.partida || this.pausada || this.ocupado()) return
    const d = this.estado.decisao
    if (!d || d.tipo === 'minigame' || d.id !== mensagem.decisaoId || d.jogador !== seat) return
    this.aplicarAcao({ tipo: 'escolher', jogador: seat, decisaoId: d.id, opcao: mensagem.opcao }, `${this.seats[seat].nome} fez uma escolha.`)
  }

  // Só no lobby, e sem tomar o de outra pessoa; bot cede o lugar.
  escolherPersonagem(seat, personagem) {
    if (this.fase !== 'lobby' || typeof personagem !== 'string') return
    const outro = ASSENTOS.some(id => id !== seat && this.seats[id].owner && this.assentosPublicos()[id]?.personagem === personagem)
    if (outro || distribuir([seat], { [seat]: personagem })[seat] !== personagem) return
    for (const id of ASSENTOS) if (id !== seat && this.seats[id].personagem === personagem) delete this.seats[id].personagem
    // quem já está na sala mantém o que via, mesmo sem ter escolhido
    for (const [id, s] of Object.entries(this.assentosPublicos())) if (this.seats[id].owner && id !== seat) this.seats[id].personagem ??= s.personagem
    this.seats[seat].personagem = personagem; this.mudar(`${this.seats[seat].nome} escolheu o personagem.`)
  }

  aoToque(seat, mensagem) {
    if (!this.minigameAtivo || this.pausada || this.ocupado() || !this.corrida || mensagem.partida !== this.partida || mensagem.decisaoId !== this.corrida.id) return
    if (mensagem.nonce && mensagem.nonce !== this.corrida.nonce) return
    if (!mensagem.sessao || mensagem.sessao !== this.seats[seat].sessao) return
    this.corrida.toque(seat, { e: mensagem.e, d: mensagem.d, dir: mensagem.dir, b: mensagem.b, s: mensagem.s }, this.corrida.ultimoAgora)
  }

  liberar(seat) {
    if (!ASSENTOS.includes(seat) || !this.estado.jogadores[seat]) return
    const s = this.seats[seat]; if (s.owner) this.transport.enviar(s.owner, { t: 'recusado', motivo: 'Seu assento foi liberado pela TV.' }); s.owner = null; s.presente = false; s.liberado = true; delete s.personagem; s.gracaAte = null
    this.estado = aplicarMotor(this.estado, { tipo: 'controle', jogador: seat, controle: 'bot' }).estado; this.corrida?.assumirBot(seat)
    if (this.fase === 'lobby') { s.nome = seat; this.estado = this.criarPartida() }
    this.mudar(`${seat} foi liberado.`)
  }
  iniciar(rodadas = this.rodadas) {
    if (this.fase !== 'lobby') return
    this.apresentacao = []; this.ocupadoAte = 0; this.exibicao = null; this.motivoPendente = null; this.corrida = null
    this.rodadas = rodadas === 7 ? 7 : 10; this.estado = this.criarPartida(); this.fase = 'partida'; this.pausada = !this.humanosPresentes(); this.mudar('Partida iniciada.')
  }
  continuarComBots() { this.soBots = true; this.pausada = false; this.mudar('Partida continuando com bots.') }
  novoJogo(rodadas = this.rodadas) {
    this.rodadas = rodadas === 7 ? 7 : 10; this.partida++
    // Tudo que é efêmero é vinculado à partida anterior e não pode sobreviver
    // para aceitar toques/resultados cujo id do motor volte a ser d1.
    this.apresentacao = []; this.ocupadoAte = 0; this.exibicao = null; this.motivoPendente = null
    this.corrida = null; this.botProntoEm = 0; this.ultimoBot = 0
    this.estado = this.criarPartida(); this.fase = 'lobby'; this.soBots = false; this.pausada = true
    this.mudar('Nova partida criada.')
  }
  encerrar() { if (this.encerrado) return; this.encerrado = true; for (const s of Object.values(this.seats)) if (s.owner) this.transport.enviar(s.owner, { t: 'encerrada' }); this.transport.fechar?.(); this.store.apagar() }

  agirComoBot() {
    if (this.ocupado() || (this.minigameAtivo && this.estado.decisao?.tipo === 'minigame')) return false
    const d = this.estado.decisao; if (!d) return false
    const visao = visaoBot(this.estado)
    const acao = decidirBot(visao, (sal, n) => hashSalgado(this.estado.semente, `${d.id}:${sal}`) % n)
    if (!acao || this.estado.decisao?.id !== d.id) return false
    if (!this.aplicarAcao(acao, 'Bot jogou esta decisão.')) return false
    this.ultimoBot = this.clock(); return true
  }
  botDaVez() { const d = this.estado.decisao; return !!d && (d.tipo === 'minigame' || this.estado.jogadores[d.jogador]?.controle === 'bot') }

  tique(agora = this.clock()) {
    if (this.encerrado) return
    const decorrido = Math.max(0, agora - this.ultimoTique)
    if (agora - this.ultimoTique > 3000) {
      // Não renova a graça de quem já estava ausente: com a aba da TV lenta o bot nunca assumiria.
      this.pausada = !this.humanosPresentes() && !this.soBots; this.mudar('TV retomada; verificando jogadores.')
    }
    this.ultimoTique = agora
    let mudou = false
    for (const [seat, s] of Object.entries(this.seats)) if (s.owner && !s.presente && s.gracaAte && agora >= s.gracaAte && this.estado.jogadores[seat] && this.estado.jogadores[seat].controle !== 'bot') {
      this.estado = aplicarMotor(this.estado, { tipo: 'controle', jogador: seat, controle: 'bot' }).estado; this.corrida?.assumirBot(seat); s.gracaAte = null; mudou = true; this.eventos.push(`${s.nome} passou para bot.`)
    }
    if (this.fase === 'partida' && !this.humanosPresentes() && !this.pausada && !this.soBots) { this.pausada = true; mudou = true; this.eventos.push('Sem humanos conectados; continue com bots quando quiser.') }
    if (this.fase === 'partida' && this.humanosPresentes() && this.pausada) { this.pausada = false; mudou = true }
    if (this.pausada && this.ocupadoAte) this.ocupadoAte += decorrido
    if (mudou) this.mudar()
    if (!this.pausada && this.ocupadoAte) this.concluirApresentacao(agora)
    if (this.fase === 'partida' && !this.pausada && this.minigameAtivo && this.estado.decisao?.tipo === 'minigame' && !this.ocupado()) this.iniciarMinigame()
    if (this.fase === 'partida' && !this.pausada && this.botDaVez() && !this.ocupado() && agora >= this.botProntoEm && (!this.minigameAtivo || this.estado.decisao?.tipo !== 'minigame')) this.agirComoBot()
    if (agora - this.ultimoEstado >= 3000) { this.ultimoEstado = agora; this.transmitir() }
  }

  iniciarMinigame() {
    const d = this.estado.decisao
    if (!this.minigameAtivo || !d || d.tipo !== 'minigame' || this.corrida?.id === d.id) return
    // O jogo sorteado fica anotado: recarregar a TV recomeça o mesmo, e a partida não repete.
    let feito = this.jogados.find(j => j.id === d.id)
    if (!feito) this.jogados.push(feito = { id: d.id, jogo: this.jogoFixo || escolherJogo(this.estado, d, this.jogados.map(j => j.jogo)) })
    this.corrida = criarMinigame(feito.jogo, d, { agora: this.clock(), chave: `${this.partida}:${d.id}`, nonce: `${this.partida}:${d.id}:${Math.random().toString(36).slice(2)}` })
    this.mudar('Minigame começou.')
  }

  avancarMinigame(dt) {
    if (!this.minigameAtivo || this.fase !== 'partida' || this.pausada) return false
    this.concluirApresentacao(this.clock())
    if (this.ocupado()) return false
    const d = this.estado.decisao
    if (!d || d.tipo !== 'minigame') { this.corrida = null; return false }
    this.iniciarMinigame()
    const fase = this.corrida.fase
    this.corrida.avancar(Math.min(250, Math.max(0, Number(dt) || 0)), this.estado.jogadores)
    if (fase !== this.corrida.fase) this.mudar('Minigame mudou de fase.')
    if (!this.corrida.terminou) return false
    const acao = this.corrida.resultado(d)
    if (!acao || !this.aplicarAcao(acao, 'Minigame terminou.')) return false
    this.corrida = null; this.corridaEm = this.clock()
    return true
  }
}
