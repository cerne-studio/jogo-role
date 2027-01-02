import RodadaCartasOnline from './RodadaCartasOnline.jsx'
import { categorias as niveis } from '../../data/mimicaBank.js'

// O online sorteia do banco de dados, que só passa a ter os níveis depois de db/048 rodar. Até lá, ele pede
// as categorias antigas; depois de rodar, mudar para true.
const NIVEIS_NO_BANCO = false
const ANTIGAS = ['Filmes e séries', 'Personagens e artistas', 'Emoções e conceitos', 'Profissões difíceis', 'Ações específicas', 'Animais (difícil)', 'Esportes e movimentos', 'Música e dança', 'Games e internet']
const categorias = NIVEIS_NO_BANCO ? niveis : ANTIGAS

export default function MimicaOnline({ onBack }) {
  return <RodadaCartasOnline jogo="mimica" categorias={categorias} onBack={onBack} />
}
