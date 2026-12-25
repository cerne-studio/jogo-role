import { NUMEROS } from '../dados/numeros.js'

// Esta função não conhece relógio nem sessão: torna os eventos do motor numa
// sequência que a TV pode animar sem precisar adivinhar os seus tempos.
export function timeline(eventos = []) {
  let inicio = 0, anterior = null
  return eventos.map(evento => {
    // Bônus empatado é um momento só: todos os donos sobem juntos.
    if (evento.tipo === 'bonus' && anterior?.tipo === 'bonus' && anterior.categoria === evento.categoria) return { ...evento, inicio: anterior.inicio, fim: anterior.fim }
    const segundos = evento.tipo === 'passo' ? NUMEROS.segundos.passo
      : evento.tipo === 'dado' ? NUMEROS.segundos.dado
        : evento.tipo === 'bonus' ? NUMEROS.segundos.bonus
          : NUMEROS.segundos.efeito
    const quadro = { ...evento, inicio, fim: inicio + segundos * 1000 }
    inicio = quadro.fim; anterior = quadro
    return quadro
  })
}

export const duracaoTimeline = eventos => {
  const lista = timeline(eventos)
  return lista.length ? lista.at(-1).fim : 0
}
