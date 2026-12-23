import RodadaCartasOnline from './RodadaCartasOnline.jsx'
import { categorias } from '../../data/mimicaBank.js'

export default function MimicaOnline({ onBack }) {
  return <RodadaCartasOnline jogo="mimica" categorias={categorias} onBack={onBack} />
}
