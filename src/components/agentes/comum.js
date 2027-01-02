import { URL_PUBLICA } from '../../lib/urlPublica.js'

export const CORES = { vermelho: '#ff5a5f', azul: '#4f8bff', neutro: '#d9c7a0', sabotador: '#0b0b10' }
export const NOME_TIME = { vermelho: 'Vermelho', azul: 'Azul' }
export const sair = () => window.location.assign(import.meta.env.BASE_URL)
export const enderecoDaMesa = (codigo) => {
  const local = import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(location.hostname)
  return `${local ? `${location.origin}${import.meta.env.BASE_URL}` : URL_PUBLICA}?agentes=${codigo}`
}

export function legenda(visao) {
  const j = visao.jogo
  if (!j) return ''
  if (j.fase === 'fim') return j.motivo === 'sabotador' ? `Abriram o sabotador! Time ${NOME_TIME[j.vencedor]} venceu.` : `Time ${NOME_TIME[j.vencedor]} achou todos os agentes!`
  if (j.fase === 'dica') return `Chefe ${NOME_TIME[j.vez]} está pensando na dica…`
  return `Time ${NOME_TIME[j.vez]} adivinhando`
}
