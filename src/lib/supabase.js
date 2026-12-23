import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = url && anon ? createClient(url, anon) : null
export const temSupabase = !!supabase

// Módulo-singleton: garante que a sessão anônima só é criada UMA vez mesmo se
// ensureAnonSession() for chamada mais de uma vez em paralelo (ex.: o duplo efeito
// do React StrictMode em dev). Sem isso, duas chamadas concorrentes podem cada
// uma achar "sem sessão" e criar dois usuários anônimos diferentes — aí o
// userId que o componente guarda no estado não bate com a sessão que o cliente
// supabase de fato usa nas chamadas seguintes.
let sessaoPromise = null
let usuarioId = null
let authInicializado = false
let criandoSessaoAnonima = false
const ouvintesAuth = new Set()

function limparSalasDaAba() {
  try {
    Object.keys(localStorage)
      .filter((chave) => chave.startsWith('jogo-role:sala:'))
      .forEach((chave) => localStorage.removeItem(chave))
  } catch {
    // localStorage pode estar bloqueado; nesse caso só não há reconexão automática.
  }
}

function avisarAuth(user, evento) {
  ouvintesAuth.forEach((ouvinte) => ouvinte(user ?? null, evento))
}

// O callback do Supabase precisa ficar síncrono: chamadas await nele podem travar
// a renovação do token. A tela busca detalhes fora dele quando precisar.
if (supabase) {
  supabase.auth.onAuthStateChange((evento, session) => {
    const proximoId = session?.user?.id ?? null
    if (authInicializado && proximoId !== usuarioId) limparSalasDaAba()
    authInicializado = true
    usuarioId = proximoId
    // O INITIAL_SESSION nulo pode chegar enquanto signInAnonymously ainda está
    // em voo. Não descarte a promessa que já está criando a identidade.
    if (session?.user) sessaoPromise = Promise.resolve(session.user)
    else if (!criandoSessaoAnonima) sessaoPromise = null
    avisarAuth(session?.user, evento)
  })
}

export function observarAuth(ouvinte) {
  ouvintesAuth.add(ouvinte)
  return () => ouvintesAuth.delete(ouvinte)
}

export function ensureAnonSession() {
  if (!supabase) return Promise.resolve(null)
  if (!sessaoPromise) {
    criandoSessaoAnonima = true
    const promessa = (async () => {
      try {
        const { data: sessaoAtual } = await supabase.auth.getSession()
        if (sessaoAtual.session) return sessaoAtual.session.user
        const { data, error } = await supabase.auth.signInAnonymously()
        if (error) throw error
        return data.user
      } finally {
        criandoSessaoAnonima = false
      }
    })()
    const controlada = promessa.catch((e) => {
      // Não apaga uma sessão/promessa que outro evento de auth já instalou.
      if (sessaoPromise === controlada) sessaoPromise = null
      throw e
    })
    sessaoPromise = controlada
  }
  return sessaoPromise
}

function erroDeRede(error) {
  const texto = String(error?.message ?? '').toLowerCase()
  return error instanceof TypeError || texto.includes('failed to fetch') || texto.includes('network') || texto.includes('networkerror')
}

export async function usuarioAtual() {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getUser()
  if (error && erroDeRede(error)) {
    // getUser valida pela rede; em uma queda, a sessão local ainda permite a UI
    // continuar sabendo quem é o jogador.
    const { data: sessao } = await supabase.auth.getSession()
    return sessao.session?.user ?? null
  }
  return error ? null : (data.user ?? null)
}

export function limparSessaoPendente() {
  sessaoPromise = null
}
