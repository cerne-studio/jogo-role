import { ensureAnonSession, limparSessaoPendente, supabase, temSupabase, usuarioAtual } from './supabase.js'
import { TODOS, lerSalvo, limparAvatarLegado, limparAvatarSalvo } from './avatares.js'
import { lerTudo } from './jogosHistorico.js'

const CHAVE_CRIAR = 'jogo-role:conta:criar'
const CHAVE_RECUPERAR = 'jogo-role:conta:recuperar'

function salvarSessao(chave, valor) {
  try {
    sessionStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // Sem sessionStorage, a tela ainda funciona enquanto a aba estiver aberta.
  }
}

function lerSessao(chave) {
  try {
    return JSON.parse(sessionStorage.getItem(chave) ?? 'null')
  } catch {
    return null
  }
}

function limparSessao(chave) {
  try {
    sessionStorage.removeItem(chave)
  } catch {
    // ignora
  }
}

export function limparPendenciasConta({ ignorarNovoEmail = false } = {}) {
  limparSessao(CHAVE_RECUPERAR)
  if (ignorarNovoEmail) salvarSessao(CHAVE_CRIAR, { ignorarNovoEmail: true })
  else limparSessao(CHAVE_CRIAR)
}

function emailLimpo(email) {
  return email.trim().toLowerCase()
}

export function mensagemErroConta(error) {
  const codigo = error?.code
  const texto = String(error?.message ?? error ?? '').toLowerCase()
  if (codigo === 'email_address_not_authorized') return 'Este e-mail não está autorizado a receber mensagens agora.'
  if (codigo === 'over_email_send_rate_limit') {
    const segundos = texto.match(/(\d+)\s*(?:second|segundo)/)?.[1]
    return `Limite de envios atingido.${segundos ? ` Aguarde ${segundos} segundos e tente de novo.` : ' Aguarde um pouco e tente de novo.'}`
  }
  if (codigo === 'same_password') return 'A nova senha precisa ser diferente da senha atual.'
  if (codigo === 'email_exists') return 'Esse e-mail já tem uma conta. Entre para continuar.'
  if (codigo === 'weak_password') return 'A senha não atende aos requisitos de segurança.'
  if (texto.includes('already registered') || texto.includes('already been registered') || texto.includes('email exists')) return 'Esse e-mail já tem uma conta. Entre para continuar.'
  if (texto.includes('invalid login credentials') || texto.includes('invalid credentials')) return 'E-mail ou senha incorretos.'
  if (texto.includes('rate limit') || texto.includes('too many requests') || texto.includes('email rate limit')) return 'Limite de envios atingido. Aguarde um pouco e tente de novo.'
  if (texto.includes('password should be at least')) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (texto.includes('token has expired') || texto.includes('token is invalid')) return 'Código inválido ou expirado. Peça um novo código.'
  return 'Não foi possível concluir agora. Tente novamente.'
}

function exigirSupabase() {
  if (!temSupabase) throw new Error('Supabase não configurado')
}

export async function iniciarCriacaoConta(email) {
  exigirSupabase()
  await ensureAnonSession()
  const emailNormalizado = emailLimpo(email)
  const { data, error } = await supabase.auth.updateUser({ email: emailNormalizado })
  if (error) throw error
  salvarSessao(CHAVE_CRIAR, { email: emailNormalizado })
  return { precisaCodigo: Boolean(data.user?.new_email), email: emailNormalizado }
}

export async function reenviarCodigoCriacao(email) {
  return iniciarCriacaoConta(email)
}

export async function confirmarEmailCriacao(email, codigo) {
  exigirSupabase()
  const { error } = await supabase.auth.verifyOtp({ email: emailLimpo(email), token: codigo, type: 'email_change' })
  if (error) throw error
}

export async function definirSenha(senha) {
  exigirSupabase()
  const { error } = await supabase.auth.updateUser({ password: senha, data: { senha_definida: true } })
  if (error) throw error
  const { error: erroRefresh } = await supabase.auth.refreshSession()
  if (erroRefresh) throw erroRefresh
  limparSessao(CHAVE_CRIAR)
}

export async function estadoCriacaoPendente() {
  const user = await usuarioAtual()
  const salvo = lerSessao(CHAVE_CRIAR)
  if (!user || salvo?.ignorarNovoEmail || (!user.is_anonymous && user.user_metadata?.senha_definida)) return null
  const email = user.new_email || salvo?.email || user.email
  if (!email) return null
  return { email, etapa: user.new_email ? 'codigo' : 'senha' }
}

export async function entrarConta(email, senha) {
  exigirSupabase()
  const anterior = await usuarioAtual()
  const { data, error } = await supabase.auth.signInWithPassword({ email: emailLimpo(email), password: senha })
  if (error) throw error
  if (anterior?.id !== data.user?.id) limparAvatarLegado()
  limparPendenciasConta()
  return data.user
}

export async function iniciarRecuperacao(email) {
  exigirSupabase()
  const emailNormalizado = emailLimpo(email)
  const { error } = await supabase.auth.resetPasswordForEmail(emailNormalizado)
  if (error) throw error
  salvarSessao(CHAVE_RECUPERAR, { email: emailNormalizado, etapa: 'codigo' })
}

export function recuperacaoPendente() {
  return lerSessao(CHAVE_RECUPERAR)
}

export async function confirmarRecuperacao(email, codigo) {
  exigirSupabase()
  const { error } = await supabase.auth.verifyOtp({ email: emailLimpo(email), token: codigo, type: 'recovery' })
  if (error) throw error
  salvarSessao(CHAVE_RECUPERAR, { email: emailLimpo(email), etapa: 'senha' })
}

export async function concluirRecuperacao(senha) {
  await definirSenha(senha)
  limparSessao(CHAVE_RECUPERAR)
}

export async function sairDaConta() {
  if (!supabase) {
    limparAvatarLegado()
    limparSessaoPendente()
    limparPendenciasConta()
    return
  }
  let error
  try {
    ({ error } = await supabase.auth.signOut({ scope: 'local' }))
  } finally {
    limparAvatarLegado()
    limparSessaoPendente()
    limparPendenciasConta()
  }
  if (error) throw error
}

export async function carregarHistorico(pagina) {
  exigirSupabase()
  const inicio = pagina * 20
  const { data, error, count } = await supabase
    .from('historico_partidas')
    .select('id, jogo, resultado, pontos, jogadores, terminou_em', { count: 'exact' })
    .order('terminou_em', { ascending: false })
    .range(inicio, inicio + 19)
  if (error) throw error
  if (count == null) throw new Error('Contagem exata do histórico indisponível')
  return { partidas: data ?? [], total: count }
}

export async function carregarResumoPorJogo() {
  exigirSupabase()
  return lerTudo(async (de, ate) => {
    const { data, error, count } = await supabase
      .from('historico_partidas')
      .select('jogo, resultado', { count: 'exact' })
      .order('terminou_em', { ascending: true })
      .order('id', { ascending: true })
      .range(de, ate)
    if (error) throw error
    if (count == null) throw new Error('Contagem exata do histórico indisponível')
    return { linhas: data ?? [], total: count }
  })
}

export async function carregarEstatisticas() {
  exigirSupabase()
  const { data, error } = await supabase.rpc('minhas_estatisticas')
  if (error) throw error
  return data ?? {}
}

export async function carregarRanking() {
  exigirSupabase()
  const { data, error } = await supabase.rpc('ranking_geral')
  if (error) throw error
  return data ?? []
}

export async function excluirConta() {
  exigirSupabase()
  const user = await usuarioAtual()
  const { error } = await supabase.rpc('excluir_minha_conta')
  if (error) throw error
  limparAvatarSalvo(user?.id)
  limparPendenciasConta()
  try {
    await sairDaConta()
  } catch {
    // A conta já foi apagada; uma falha local ao limpar a sessão não muda isso.
  }
}

export async function definirAvatar(id, pontos, userId) {
  exigirSupabase()
  const avatar = TODOS.find((item) => item.id === id)
  if (!avatar || (pontos != null && avatar.pts > pontos)) throw new Error('Avatar indisponível')
  const atual = await usuarioAtual()
  if (!userId || atual?.id !== userId) throw new Error('A conta mudou antes de salvar o avatar')
  const { error } = await supabase.rpc('definir_avatar', { p_avatar: id })
  if (error) throw error
}

// Quem escolheu avatar antes de o ranking guardá-lo: manda a escolha deste aparelho uma vez.
export async function carregarRankingComAvatar() {
  const linhas = await carregarRanking()
  const eu = linhas.find((linha) => linha.eu)
  const user = await usuarioAtual()
  const local = lerSalvo(user?.id)
  if (!eu || eu.avatar || !local) return linhas
  const avatar = TODOS.find((item) => item.id === local)
  if (!avatar || avatar.pts > eu.pontos) return linhas
  try {
    await definirAvatar(local, eu.pontos, user.id)
    return await carregarRanking()
  } catch {
    return linhas
  }
}

export function migracaoHistoricoAusente(error) {
  return ['PGRST205', '42P01', 'PGRST202'].includes(error?.code)
}
