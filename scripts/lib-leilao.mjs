// Jogada automática no leilão do Draft FC, usada pelos scripts que falam com o Supabase real.
import { atrasoDoLeilao, calcularTeto, lanceMinimo } from '../src/components/futebol/draft/leilaoUtils.js'

export const dorme = (ms) => new Promise((r) => setTimeout(r, ms))

// Diferença entre o relógio do banco e o desta máquina (os prazos do leilão são hora do banco).
export async function relogio(c) {
  const t0 = Date.now()
  const { data, error } = await c.rpc('fd_agora')
  if (error) throw new Error(`fd_agora: ${error.message}`)
  const desvio = Date.parse(data) - (t0 + Date.now()) / 2
  return () => Date.now() + desvio
}

// Um passo de um participante: compra no preço mínimo se couber e ninguém estiver na frente, senão passa.
// `j` = { c: cliente supabase, id: uid }. Devolve { fn, data, error } ou null se não havia o que fazer.
export async function passoNoLeilao(j, salaId, leilao, agora) {
  const chamar = async (fn, args = {}) => {
    const { data, error } = await j.c.rpc(fn, { p_sala_id: salaId, ...args })
    return { fn, data, error: error?.message ?? null }
  }
  const eu = leilao.part[j.id]
  if (!eu) return null
  if (eu.ausente) return chamar('fd_leilao_voltar')
  if (atrasoDoLeilao(leilao, agora()) > 0) return chamar('fd_avancar')
  if (leilao.pausado || leilao.vez !== j.id || agora() < Date.parse(leilao.abre_em)) return null
  const minimo = lanceMinimo(leilao)
  if (!leilao.lider && minimo <= calcularTeto(eu.saldo, eu.comprados, leilao.compras)) {
    return chamar('fd_leilao_lance', { p_lote: leilao.lote, p_jogada: leilao.jogada, p_valor: minimo })
  }
  return chamar('fd_leilao_passar', { p_lote: leilao.lote })
}

// Joga o leilão inteiro com os jogadores dados, até a sala sair da fase 'draft'.
// `aCadaEstado(estado)` permite conferir invariantes a cada leitura.
export async function jogarLeilao(jogadores, salaId, { aCadaEstado, limiteMs = 15 * 60 * 1000 } = {}) {
  const agora = await relogio(jogadores[0].c)
  const fim = Date.now() + limiteMs
  while (Date.now() < fim) {
    const { data, error } = await jogadores[0].c.from('salas').select('estado').eq('id', salaId).single()
    if (error) throw new Error(`salas: ${error.message}`)
    const est = data.estado
    if (est.fase !== 'draft') return est
    aCadaEstado?.(est)
    const vez = jogadores.find((j) => j.id === est.leilao.vez) ?? jogadores[0]
    const r = await passoNoLeilao(vez, salaId, est.leilao, agora)
    if (r?.error) console.warn(`${r.fn}: ${r.error}`)
    await dorme(r ? 120 : 300)
  }
  throw new Error('leilao nao terminou no tempo limite')
}
