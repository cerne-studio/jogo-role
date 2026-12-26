import { brasil, ROTAS_BRASIL } from './brasil.js'
import { ROTAS_SANTOS, santos } from './santos.js'

// `rotas`: nome de cada saída de bifurcação. Ids de casa nunca se repetem entre mapas.
export const tabuleiros = {
  brasil: { id: 'brasil', nome: 'Volta ao Brasil', resumo: '55 casas, 3 bifurcações', casas: brasil, rotas: ROTAS_BRASIL },
  santos: { id: 'santos', nome: 'Santos', resumo: '32 casas, 1 bifurcação', casas: santos, rotas: ROTAS_SANTOS },
}
export const PADRAO = 'brasil'
const TODAS = Object.fromEntries(Object.values(tabuleiros).flatMap(t => t.casas.map(c => [c.id, c])))
export const casaDe = id => TODAS[String(id)]
