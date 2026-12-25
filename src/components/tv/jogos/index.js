import { createElement } from 'react'
import { Cartao, Placar, Tela } from './comum.jsx'
import Impostor from './Impostor.jsx'
import Manada from './Manada.jsx'
import Mimica from './Mimica.jsx'
import Nota from './Nota.jsx'
import Palpite from './Palpite.jsx'
import Papelitos from './Papelitos.jsx'
import Pdf from './Pdf.jsx'
import QuemSouEu from './QuemSouEu.jsx'
import Resistencia from './Resistencia.jsx'
import Respostas from './Respostas.jsx'
import Tabu from './Tabu.jsx'
import TheMind from './TheMind.jsx'

export const ETAPAS = {
  pdf: Pdf,
  respostas: Respostas,
  manada: Manada,
  palpite: Palpite,
  nota: Nota,
  mimica: Mimica,
  tabu: Tabu,
  papelitos: Papelitos,
  quemsoueu: QuemSouEu,
  resistencia: Resistencia,
  impostor: Impostor,
  themind: TheMind,
}

/** Palco do jogo em andamento. Sem etapa própria (draft) mostra só quem está na sala. */
export default function TvJogo({ dados, offset }) {
  const Etapa = dados.estado ? ETAPAS[dados.jogo] : null
  if (Etapa) return createElement(Etapa, { dados, offset })
  return createElement(
    Tela,
    null,
    createElement(Cartao, null, createElement('p', { className: 'text-6xl font-bold' }, 'Partida em andamento. Acompanhem pelo celular.')),
    createElement(Placar, { jogadores: dados.jogadores }),
  )
}
