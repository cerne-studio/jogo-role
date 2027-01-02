// Pedaços usados pela TV e pelo celular.
import { useEffect, useState } from 'react'
import { dizer, PLURAIS } from './motor.js'
import { URL_PUBLICA } from '../../lib/urlPublica.js'

export const enderecoDaMesa = (codigo) => {
  const local = import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(location.hostname)
  return `${local ? `${location.origin}${import.meta.env.BASE_URL}` : URL_PUBLICA}?mentira=${codigo}`
}

export const nomeDe = (visao, id) => (visao.jogo?.jogadores ?? visao.pessoas).find((p) => p.id === id)?.nome ?? 'Marujo'
export const sair = () => window.location.assign(import.meta.env.BASE_URL)

// true só depois de `ms` na mesma vez: segura o veredito até as cartas virarem na TV
export function useDepois(chave, ms) {
  const [pronto, setPronto] = useState(null)
  useEffect(() => {
    const t = setTimeout(() => setPronto(chave), ms)
    return () => clearTimeout(t)
  }, [chave, ms])
  return pronto === chave
}

/** Uma frase contando o que está acontecendo. `veredito`: já pode dizer se era mentira. */
export function legenda(visao, veredito) {
  const j = visao.jogo
  if (!j) return ''
  const n = (id) => nomeDe(visao, id)
  if (j.fase === 'anuncio') return `Mesa de ${PLURAIS[j.mesa]}!`
  if (j.fase === 'jogando') {
    const fala = j.ultima ? `${n(j.ultima.de)} diz: ${dizer(j.ultima.quantas, j.mesa)}. ` : ''
    return j.obrigado ? `${fala}${n(j.vez)} tem que duvidar!` : `${fala}Vez de ${n(j.vez)}.`
  }
  if (j.fase === 'revelando') {
    if (!veredito) return `${n(j.duvida.quem)} duvidou de ${n(j.duvida.acusado)}!`
    return j.duvida.mentiu ? `MENTIRA! ${n(j.duvida.acusado)} vai pra pistola.` : `Era verdade! ${n(j.duvida.quem)} vai pra pistola.`
  }
  if (j.fase === 'mirando') return `${n(j.tiro.de)} puxa o gatilho… câmara ${j.tiro.camara} de 6`
  if (j.fase === 'disparo') return j.tiro.fatal ? `BUM! ${n(j.tiro.de)} está fora.` : `Clique… ${n(j.tiro.de)} escapou!`
  return `${n(j.vencedor)} venceu o Mar de Mentiras!`
}
