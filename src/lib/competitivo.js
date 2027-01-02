// Competitivo dos jogos comandados por uma tela (sem sala no banco). Jogos com sala entram sozinhos pelo banco.
// Quem comanda chama `abrirPartida` e `encerrarPartida`; cada celular chama `inscrever` com o id que a tela mandar.
// Nada aqui pode travar o jogo: sem internet, sem a migração 046 ou sem Supabase, só não conta.
import { ensureAnonSession, supabase } from './supabase.js'

async function chamar(funcao, args) {
  if (!supabase) return null
  try {
    await ensureAnonSession()
    const { data, error } = await supabase.rpc(funcao, args)
    return error ? null : data
  } catch {
    return null
  }
}

export const abrirPartida = (jogo) => chamar('abrir_partida_local', { p_jogo: jogo })

const inscritas = new Set()
export function inscrever(partida, chave, nome) {
  if (!partida || !chave || inscritas.has(partida + chave)) return
  inscritas.add(partida + chave)
  chamar('entrar_partida_local', { p_partida: partida, p_chave: chave, p_nome: nome })
}

// { chave: { resultado: 'vitoria' | 'derrota', pontos } }
export const encerrarPartida = (partida, resultados) => (partida ? chamar('encerrar_partida_local', { p_partida: partida, p_resultados: resultados }) : null)

// `chaves` ganhadoras levam vitória; o resto, derrota
export const placarDe = (chaves, vencedoras) => Object.fromEntries(chaves.map((c) => [c, { resultado: vencedoras.includes(c) ? 'vitoria' : 'derrota' }]))
