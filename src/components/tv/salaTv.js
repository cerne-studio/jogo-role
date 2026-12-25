import { supabase } from '../../lib/supabase.js'

export const traduzErro = (mensagem = '') =>
  /nao encontrada|codigo invalido/.test(mensagem) ? 'Sala não encontrada. Confira o código.' : 'Não deu certo. Tente de novo.'

/** Confere pelo estado público se a sala existe (e, se `jogo` vier, se é desse jogo). */
export async function conferirSala(codigo, jogo) {
  const { data, error } = await supabase.rpc('tv_estado', { p_codigo: codigo })
  if (error) return traduzErro(error.message)
  if (jogo && data.jogo !== jogo) return 'Esse código é de outro jogo.'
  return ''
}
