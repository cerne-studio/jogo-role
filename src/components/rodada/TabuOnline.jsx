import RodadaCartasOnline from './RodadaCartasOnline.jsx'
import { categoriasTabu } from '../../data/tabuBank.js'

export default function TabuOnline({ onBack }) {
  return <RodadaCartasOnline jogo="tabu" categorias={categoriasTabu} onBack={onBack} />
}
