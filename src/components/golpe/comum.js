import { URL_PUBLICA } from '../../lib/urlPublica.js'
import { ACOES, PAPEIS } from './motor.js'

export const sair = () => window.location.assign(import.meta.env.BASE_URL)
export const enderecoDaMesa = (codigo) => {
  const local = import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(location.hostname)
  return `${local ? `${location.origin}${import.meta.env.BASE_URL}` : URL_PUBLICA}?golpe=${codigo}`
}

export const nomeDe = (visao, id) => (visao.jogo?.jogadores ?? visao.pessoas).find((p) => p.id === id)?.nome ?? 'Alguém'

/** A frase grande do que está em jogo agora. */
export function legenda(visao) {
  const j = visao.jogo
  if (!j) return ''
  const n = (id) => nomeDe(visao, id)
  if (j.fase === 'fim') return `${n(j.vencedor)} deu o golpe final!`
  if (j.fase === 'acao') return `Vez de ${n(j.vez)}`
  if (j.fase === 'perder') return `${n(j.perder.quem)} escolhe qual cargo perder`
  if (j.fase === 'troca') return `${n(j.trocando)} está trocando as cartas`
  const { tipo, de, alvo } = j.acao
  if (j.fase === 'bloqueio') return `${n(j.bloqueio.de)} diz ser ${PAPEIS[j.bloqueio.papel].nome} e barra ${n(de)}`
  const acao = ACOES[tipo]
  if (acao.papel) return `${n(de)} diz ser ${PAPEIS[acao.papel].nome}: ${acao.nome.toLowerCase()}${alvo ? ` ${n(alvo)}` : ''}`
  return `${n(de)} pede ${acao.nome.toLowerCase()}`
}
