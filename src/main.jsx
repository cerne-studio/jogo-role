import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { MotionConfig } from 'motion/react'
import App from './App.jsx'
import { TutorialDeConvite, idDoConvite } from './tutorial/Botao.jsx'

const PartyEntrada = lazy(() => import('./components/party/PartyEntrada.jsx'))
const PartyTv = lazy(() => import('./components/party/PartyTv.jsx'))
const PartyCelular = lazy(() => import('./components/party/PartyCelular.jsx'))
const PartyDemo = lazy(() => import('./components/party/PartyDemo.jsx'))

const MentiraApp = lazy(() => import('./components/mentira/MentiraApp.jsx'))
const GolpeApp = lazy(() => import('./components/golpe/GolpeApp.jsx'))
const AgentesApp = lazy(() => import('./components/agentes/AgentesApp.jsx'))

function RotaParty() {
  const mentira = new URLSearchParams(window.location.search).get('mentira')
  if (mentira !== null) return <MentiraApp valor={mentira} />
  const golpe = new URLSearchParams(window.location.search).get('golpe')
  if (golpe !== null) return <GolpeApp valor={golpe} />
  const agentes = new URLSearchParams(window.location.search).get('agentes')
  if (agentes !== null) return <AgentesApp valor={agentes} />
  const valor = new URLSearchParams(window.location.search).get('party')
  if (valor === null) return <App />
  if (valor === 'tv') return <PartyTv />
  if (valor === 'demo') return <PartyDemo />
  if (/^[A-Z]{4}$/.test(valor)) return <PartyCelular codigo={valor} identificador={new URLSearchParams(window.location.search).get('id') || undefined} />
  return <PartyEntrada />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<main className="min-h-[100dvh] bg-[#101014] p-6 text-white">Abrindo…</main>}>
      <MotionConfig reducedMotion="user">
        <RotaParty />
        <TutorialDeConvite id={idDoConvite(window.location.search)} />
      </MotionConfig>
    </Suspense>
  </StrictMode>,
)
