// Porta de entrada do tutorial dentro dos jogos: botão (lobbies e telas de TV) e abertura automática para convidado.
import { createContext, lazy, Suspense, useContext, useState } from 'react'
import { CircleHelp } from 'lucide-react'

const ComoJogar = lazy(() => import('./ComoJogar.jsx'))
export const JogoAtual = createContext(null)

export default function BotaoComoJogar({ id, className = 'rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white' }) {
  const atual = useContext(JogoAtual)
  const jogo = id ?? atual
  const [aberto, setAberto] = useState(false)
  if (!jogo) return null
  return <>
    <button type="button" onClick={() => setAberto(true)} className={`pointer-events-auto inline-flex items-center justify-center gap-2 ${className}`}><CircleHelp className="h-5 w-5" />Como jogar</button>
    {aberto && <Suspense fallback={null}><ComoJogar id={jogo} onFechar={() => setAberto(false)} /></Suspense>}
  </>
}

// Quem chega por QR code ou link não passou pela tela inicial: vê o tutorial ao entrar.
export function TutorialDeConvite({ id }) {
  const [aberto, setAberto] = useState(Boolean(id))
  if (!aberto) return null
  return <Suspense fallback={null}><ComoJogar id={id} acao="Entrar no jogo" onFechar={() => setAberto(false)} /></Suspense>
}

export function idDoConvite(busca) {
  const q = new URLSearchParams(busca)
  for (const jogo of ['mentira', 'party', 'kart']) if (/^[A-Z]{4}$/.test(q.get(jogo) ?? '')) return jogo
  return q.get('sala') || q.get('par') ? q.get('jogo') : null
}
