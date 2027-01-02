import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Home from './components/Home.jsx'
import PlayerSetup from './components/PlayerSetup.jsx'
import ContaTela from './components/conta/ContaTela.jsx'
import HistoricoTela from './components/conta/HistoricoTela.jsx'
import { JOGOS_TV_LISTA } from './lib/jogosTv.js'
import { CAPAS, FOCOS } from './assets/role/index.js'
import { JogoAtual } from './tutorial/Botao.jsx'

const ComoJogar = lazy(() => import('./tutorial/ComoJogar.jsx'))

// Cada jogo vira um pedaço separado do site: a Home abre rápido e o celular só baixa o jogo que for usar.
const JOGOS_PASSA = {
  impostor: lazy(() => import('./components/impostor/ImpostorGame.jsx')),
  resistencia: lazy(() => import('./components/resistencia/ResistenciaGame.jsx')),
  mimica: lazy(() => import('./components/mimica/MimicaGame.jsx')),
  nota: lazy(() => import('./components/nota/JogoDaNotaGame.jsx')),
  quemsoueu: lazy(() => import('./components/quemsoueu/QuemSouEuGame.jsx')),
  tabu: lazy(() => import('./components/tabu/TabuGame.jsx')),
  palpite: lazy(() => import('./components/palpite/PalpiteGame.jsx')),
  papelitos: lazy(() => import('./components/papelitos/PapelitosGame.jsx')),
}
const JOGOS_CELULARES = {
  manada: lazy(() => import('./components/manada/ManadaGame.jsx')),
  themind: lazy(() => import('./components/themind/TheMindGame.jsx')),
  pdf: lazy(() => import('./components/pdf/PdfGame.jsx')),
  draft: lazy(() => import('./components/futebol/draft/DraftGame.jsx')),
  kart: lazy(() => import('./components/kart/KartEntrada.jsx')),
  respostas: lazy(() => import('./components/respostas/RespostasGame.jsx')),
  hint: lazy(() => import('./components/hint/HintGame.jsx')),
  palpite: lazy(() => import('./components/palpite/PalpiteOnline.jsx')),
  impostor: lazy(() => import('./components/impostor/ImpostorOnline.jsx')),
  mimica: lazy(() => import('./components/rodada/MimicaOnline.jsx')),
  tabu: lazy(() => import('./components/rodada/TabuOnline.jsx')),
  papelitos: lazy(() => import('./components/rodada/PapelitosOnline.jsx')),
  quemsoueu: lazy(() => import('./components/rodada/QuemSouEuOnline.jsx')),
  nota: lazy(() => import('./components/rodada/NotaOnline.jsx')),
  resistencia: lazy(() => import('./components/rodada/ResistenciaOnline.jsx')),
}
const NbaCarreira = lazy(() => import('./components/nba/NbaCarreira.jsx'))
const TvView = lazy(() => import('./components/tv/TvView.jsx'))
const TvEntrada = lazy(() => import('./components/tv/TvEntrada.jsx'))
const TvConvite = lazy(() => import('./components/tv/TvConvite.jsx'))
const KartControle = lazy(() => import('./components/kart/KartControle.jsx'))
const FutebolDemo = lazy(() => import('./components/futebol/FutebolDemo.jsx'))

function Carregando() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-border-strong border-t-accent" />
    </div>
  )
}

const CHAVE_MODO = 'jogodorole:modo'
const JOGOS_TV = Object.fromEntries(JOGOS_TV_LISTA.map((j) => [j.id, { ...j, multiDispositivo: true }]))

function lerModo() {
  try {
    return localStorage.getItem(CHAVE_MODO) === 'online' ? 'online' : 'celular'
  } catch {
    return 'celular'
  }
}

export default function App() {
  // a Home desmonta durante a partida: a tela escolhida mora aqui pra voltar na mesma
  const [modo, setModo] = useState(lerModo)
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_MODO, modo)
    } catch {
      // sem localStorage: só não lembra a tela na próxima visita
    }
  }, [modo])
  const params = new URLSearchParams(window.location.search)
  const demo = params.get('demo') === 'futebol'
  const codigoTv = /^[0-9]{6}$/.test(params.get('tv') ?? '') ? params.get('tv') : null
  const codigoKart = /^[A-Z]{4}$/.test(params.get('kart') ?? '') ? params.get('kart') : null
  const conviteTv = /^[A-Z0-9]{4}$/i.test(params.get('par') ?? '') ? params.get('par').toUpperCase() : null
  const salaConvite = /^[0-9]{6}$/.test(params.get('sala') ?? '') ? params.get('sala') : null
  const jogoConvite = JOGOS_TV[params.get('jogo')] ? params.get('jogo') : null
  const [screen, setScreen] = useState('home')
  const [selectedGame, setSelectedGame] = useState(null)
  const [players, setPlayers] = useState([])
  const [conviteUsado, setConviteUsado] = useState(false)
  const [tvAberta, setTvAberta] = useState(null)
  const [aprender, setAprender] = useState(null) // tutorial aberto antes de começar
  const emJogoRef = useRef(null)
  emJogoRef.current = ['setup', 'game', 'carreira'].includes(screen) ? (selectedGame?.id ?? 'jogo') : null

  const goHome = useCallback(() => {
    setScreen('home')
    setSelectedGame(null)
    setPlayers([])
  }, [])

  // Botão "voltar" do celular volta pra Home em vez de sair do site no meio de uma partida
  useEffect(() => {
    // voltar do celular no meio de um jogo pergunta antes: um gesto sem querer não pode perder a partida
    const aoVoltar = (evento) => {
      if (emJogoRef.current && !window.confirm('Sair da partida e voltar pra tela inicial?')) {
        window.history.pushState({ jogo: emJogoRef.current }, '')
        return
      }
      if (evento.state?.tela === 'conta') {
        setScreen('conta')
        return
      }
      if (evento.state?.tela === 'historico') {
        setScreen('historico')
        return
      }
      setTvAberta(evento.state?.tv ?? null)
      setAprender(null)
      goHome()
    }
    window.addEventListener('popstate', aoVoltar)
    return () => window.removeEventListener('popstate', aoVoltar)
  }, [goHome])

  // todo jogo mostra o "como jogar" antes de começar
  function abrir(game) {
    window.history.pushState({ tutorial: game.id }, '')
    setAprender(game)
  }

  const fecharTutorial = () => window.history.back()

  function comecar(game) {
    setAprender(null)
    // o tabuleiro tem rota própria (?party), fora da navegação interna do App
    if (['mentira', 'agentes', 'golpe'].includes(game.id)) return window.location.assign(`${import.meta.env.BASE_URL}?${game.id}=`)
    if (game.id === 'party') return window.location.assign(`${import.meta.env.BASE_URL}?party=`)
    window.history.replaceState({ jogo: game.id }, '')
    setSelectedGame(game)
    if (game.id === 'carreira') setScreen('carreira')
    else if (game.multiDispositivo) setScreen('game')
    else setScreen('setup')
  }

  function abrirDaTv(jogo) {
    window.history.replaceState({ jogo }, '', import.meta.env.BASE_URL)
    setSelectedGame(JOGOS_TV[jogo])
    setScreen('game')
    setConviteUsado(true)
  }

  function abrirSalaTv(codigo) {
    window.history.pushState({ tv: codigo }, '', `${import.meta.env.BASE_URL}?tv=${codigo}`)
    setTvAberta(codigo)
  }

  function abrirConta() {
    window.history.pushState({ tela: 'conta' }, '')
    setScreen('conta')
  }

  function abrirHistorico() {
    window.history.pushState({ tela: 'historico' }, '')
    setScreen('historico')
  }

  function voltarDoHistorico() {
    if (window.history.state?.tela === 'historico') window.history.back()
    else setScreen('conta')
  }

  function voltarDaConta() {
    if (window.history.state?.tela === 'conta') window.history.back()
    else goHome()
  }

  if (codigoTv || tvAberta) {
    return (
      <Suspense fallback={<Carregando />}>
        <TvView key={codigoTv ?? tvAberta} codigo={codigoTv ?? tvAberta} />
      </Suspense>
    )
  }

  if (!conviteUsado && conviteTv && jogoConvite) return <Suspense fallback={<Carregando />}><TvConvite jogo={jogoConvite} codigoTv={conviteTv} onPronto={() => abrirDaTv(jogoConvite)} onSair={() => window.location.assign(import.meta.env.BASE_URL)} /></Suspense>
  if (!conviteUsado && salaConvite && jogoConvite) return <Suspense fallback={<Carregando />}><TvConvite jogo={jogoConvite} codigoSala={salaConvite} onPronto={() => abrirDaTv(jogoConvite)} onSair={() => window.location.assign(import.meta.env.BASE_URL)} /></Suspense>
  if (!conviteUsado && (params.has('par') || params.has('sala'))) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-2xl font-bold">Link de convite inválido</h1>
        <p className="text-secondary">Leia o QR code da TV de novo.</p>
        <a href={import.meta.env.BASE_URL} className="rounded-xl bg-accent px-6 py-3 font-bold text-black">Ir para o início</a>
      </div>
    )
  }
  if (!conviteUsado && params.has('tv')) return <Suspense fallback={<Carregando />}><TvEntrada onEntrar={abrirSalaTv} onSair={() => window.location.assign(import.meta.env.BASE_URL)} /></Suspense>

  if (codigoKart) {
    return (
      <Suspense fallback={<Carregando />}>
        <KartControle codigo={codigoKart} onSair={() => window.location.assign(import.meta.env.BASE_URL)} />
      </Suspense>
    )
  }

  if (demo) {
    return (
      <Suspense fallback={<Carregando />}>
        <FutebolDemo />
      </Suspense>
    )
  }

  const abrirTv = () => window.location.assign(`${import.meta.env.BASE_URL}?tv`)

  if (screen === 'home') return <>
    <Home modo={modo} onModo={setModo} onSelectGame={abrir} onAccount={abrirConta} onTv={abrirTv} />
    {aprender && <Suspense fallback={null}><ComoJogar id={aprender.capaDe ?? aprender.id} acao="Jogar" onAcao={() => comecar(aprender)} onFechar={fecharTutorial} /></Suspense>}
  </>
  if (screen === 'conta') return <ContaTela onBack={voltarDaConta} onHistorico={abrirHistorico} />
  if (screen === 'historico') return <HistoricoTela onBack={voltarDoHistorico} />

  const chaveOnline = selectedGame?.multiDispositivo ? (selectedGame.jogoOnline ?? selectedGame.id) : null
  const Jogo = selectedGame && (JOGOS_CELULARES[chaveOnline] ?? JOGOS_PASSA[selectedGame.id])

  return (
    <JogoAtual.Provider value={selectedGame ? (selectedGame.capaDe ?? selectedGame.id) : null}>
    <Suspense fallback={<Carregando />}>
      {screen === 'carreira' && <NbaCarreira onBack={goHome} />}

      {screen === 'setup' && (
        <PlayerSetup
          gameName={selectedGame.nome}
          capa={CAPAS[selectedGame.id]}
          foco={FOCOS[selectedGame.id]}
          minPlayers={selectedGame.minPlayers}
          maxPlayers={selectedGame.id === 'resistencia' ? 10 : undefined}
          onBack={goHome}
          onAccount={abrirConta}
          onTv={abrirTv}
          onStart={(names) => {
            setPlayers(names)
            setScreen('game')
          }}
        />
      )}

      {screen === 'game' && Jogo && (JOGOS_CELULARES[chaveOnline] ? <Jogo onBack={goHome} /> : <Jogo players={players} onBack={goHome} />)}
    </Suspense>
    </JogoAtual.Provider>
  )
}
