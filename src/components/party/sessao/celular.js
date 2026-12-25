const LIMITE_SEM_ESTADO = 8000
// Comando do minigame: no máximo 10 mensagens por segundo, sempre com a última garantida.
const ESPACO_COMANDO = 100, REFORCO_COMANDO = 1500
const copiar = valor => JSON.parse(JSON.stringify(valor))

export class Celular {
  constructor({ transport, storage, id, clock = () => Date.now(), chave = 'jogo-role:party:phone' } = {}) {
    this.transport = transport || { enviar() {} }
    this.storage = storage
    this.clock = clock
    this.chave = `${chave}:${id || 'padrao'}`
    let salvo = null
    try { salvo = JSON.parse(storage?.getItem(this.chave) || 'null') } catch { /* começa vazio */ }
    this.id = id || salvo?.id || Math.random().toString(36).slice(2)
    this.nome = salvo?.nome || ''
    this.code = salvo?.code || ''
    this.rev = Number.isFinite(salvo?.rev) ? salvo.rev : -1
    this.ultimoEstado = this.clock()
    this.ultimaIntencao = null
    this.sessao = Math.random().toString(36).slice(2)
    this.zerarToques()
    this.estado = null
    this.salvar()
  }
  zerarToques() { this.toques = { e: 0, d: 0 }; this.ultimosToques = []; this.ultimoLado = null; this.toquePendente = null; this.comando = { dir: 0, b: 0, s: 0 }; this.comandoPendente = false; this.comandoEm = -Infinity; this.comandoMudou = -Infinity }
  salvar() { try { this.storage?.setItem(this.chave, JSON.stringify({ id: this.id, nome: this.nome, code: this.code, rev: this.rev })) } catch { /* opcional */ } }
  entrar(code, nome) {
    const proximoCodigo = String(code || this.code).toUpperCase()
    if (proximoCodigo !== this.code) { this.rev = -1; this.estado = null; this.ultimaIntencao = null; this.erro = null; this.encerrada = false }
    this.code = proximoCodigo; this.nome = String(nome || this.nome).trim().slice(0, 24)
    this.salvar(); this.transport.enviar({ t: 'oi', nome: this.nome, sessao: this.sessao }); this.ultimoEstado = this.clock()
  }
  receber(mensagem) {
    if (!mensagem || typeof mensagem !== 'object') return
    if (mensagem.t === 'estado') {
      if (!Number.isFinite(mensagem.rev) || mensagem.rev < this.rev) return
      const mini = mensagem.minigame, chaveMini = mini ? `${mensagem.partida}:${mini.id}:${mini.nonce || ''}` : null
      if (chaveMini !== this.chaveMinigame) { this.chaveMinigame = chaveMini; this.zerarToques() }
      this.rev = mensagem.rev; this.estado = copiar(mensagem); this.erro = null; this.ultimoEstado = this.clock(); this.salvar(); return
    }
    if (mensagem.t === 'recusado') { this.erro = mensagem.motivo || 'Entrada recusada.'; this.estado = null; this.ultimaIntencao = null; this.toquePendente = null; return }
    if (mensagem.t === 'encerrada') { this.encerrada = true; return }
    if (mensagem.t === 'fim') { this.estado = { ...(this.estado || {}), pausada: true }; return }
  }
  escolher(opcao) {
    const d = this.estado?.decisao
    if (!d || !this.code || this.estado?.pausada) return
    this.ultimaIntencao = { t: 'intencao', partida: this.estado.partida, decisaoId: d.id, opcao, enviadaEm: 0 }
    this.enviarIntencao()
  }
  enviarIntencao() {
    if (!this.ultimaIntencao) return
    const { enviadaEm, ...m } = this.ultimaIntencao
    this.transport.enviar(m); this.ultimaIntencao.enviadaEm = this.clock()
  }
  correndo() { const mini = this.estado?.minigame; return !!mini?.participo && mini.fase === 'correndo' && !this.estado.pausada }
  toqueLivre(agora) {
    this.ultimosToques = this.ultimosToques.filter(t => agora - t < 1000)
    return this.ultimosToques.length < 5
  }
  toque(lado) {
    if (!this.correndo() || !['e', 'd'].includes(lado)) return false
    const agora = this.clock()
    this.enviarPendente(agora)
    // Lado repetido não anda; não gasta o limite por segundo.
    if (lado === (this.toquePendente ?? this.ultimoLado)) return false
    // Acima do limite, guarda um toque para a alternância não se perder.
    if (!this.toqueLivre(agora)) { this.toquePendente ??= lado; return false }
    this.contarToque(lado, agora)
    return true
  }
  contarToque(lado, agora) { this.ultimosToques.push(agora); this.toques[lado]++; this.ultimoLado = lado; this.enviarToques() }
  enviarPendente(agora) {
    if (!this.toquePendente || !this.toqueLivre(agora)) return false
    const lado = this.toquePendente; this.toquePendente = null
    this.contarToque(lado, agora)
    return true
  }
  enviarToques() {
    const mini = this.estado.minigame
    this.transport.enviar({ t: 'toque', partida: this.estado.partida, decisaoId: mini.id, nonce: mini.nonce, sessao: this.sessao, e: this.toques.e, d: this.toques.d })
  }
  comandando() { const mini = this.estado?.minigame; return !!mini?.participo && mini.fase !== 'fim' && !this.estado.pausada }
  // Estado do controle, não eventos: direção atual e total de apertos do botão.
  comandar(dir, apertou = false) {
    const c = this.comando
    if (dir !== c.dir || apertou) { c.dir = dir; if (apertou) c.b++; c.s++; this.comandoPendente = true; this.comandoMudou = this.clock() }
    return this.escoarComando()
  }
  escoarComando(agora = this.clock()) {
    if (!this.comandoPendente || !this.comandando() || agora - this.comandoEm < ESPACO_COMANDO) return false
    this.enviarComando(agora)
    return true
  }
  enviarComando(agora) {
    const mini = this.estado.minigame
    this.comandoPendente = false; this.comandoEm = agora
    this.transport.enviar({ t: 'toque', partida: this.estado.partida, decisaoId: mini.id, nonce: mini.nonce, sessao: this.sessao, ...this.comando })
  }
  tique(agora = this.clock()) {
    this.procurando = agora - this.ultimoEstado >= LIMITE_SEM_ESTADO
    if (this.ultimaIntencao && (this.estado?.partida !== this.ultimaIntencao.partida || this.estado?.decisao?.id !== this.ultimaIntencao.decisaoId)) this.ultimaIntencao = null
    if (this.ultimaIntencao && agora - this.ultimaIntencao.enviadaEm >= 1500) this.enviarIntencao()
    // A contagem é acumulada: repetir a última cobre um pacote perdido na chegada.
    if (this.correndo() && !this.enviarPendente(agora) && (this.toques.e || this.toques.d)) this.enviarToques()
    // Repetir o comando cobre pacote perdido e mostra à TV que o dedo continua lá.
    if (this.comando.s && this.comandando() && !this.escoarComando(agora) && (this.comando.dir || agora - this.comandoMudou < REFORCO_COMANDO) && agora - this.comandoEm >= ESPACO_COMANDO) this.enviarComando(agora)
  }
}
