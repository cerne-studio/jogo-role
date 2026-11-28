import { supabase } from '../../lib/supabase.js'

// Tira o jogador da sala (no lobby de verdade; com a partida rolando o servidor só ignora e ele pode voltar
// com o mesmo código). Fire-and-forget: sair nunca pode travar por causa de rede.
export function sairDaSala(salaId) {
  if (!salaId || !supabase) return
  supabase.rpc('sair_sala', { p_sala_id: salaId }).then(() => {}, () => {})
}
