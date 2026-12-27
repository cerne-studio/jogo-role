import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, Minus, Plus } from 'lucide-react'
import PassDevice from '../core/PassDevice.jsx'
import ExitButton from '../core/ExitButton.jsx'
import { sortearPalavra } from '../../data/wordBank.js'
import { lerHistorico, salvarHistorico, sortearJusto, vibrar } from '../../lib/aleatorio.js'
import { PERSONAGENS } from '../../assets/role/index.js'
import { MODOS, maxImpostores, pontuar } from './regras.js'
import SegurarBotao from '../core/SegurarBotao.jsx'
import Podio from '../core/Podio.jsx'
import Confete from '../core/Confete.jsx'

const MODOS_TEXTO = { palpite: 'Com palpite', sem_palpite: 'Sem palpite', secreto: 'Secreto' }

function formatarTempo(segundos) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

function Botao({ children, className = '', ...props }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      {...props}
      className={`w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black disabled:opacity-50 ${className}`}
    >
      {children}
    </motion.button>
  )
}

export default function ImpostorGame({ players, onBack }) {
  const [phase, setPhase] = useState('config')
  const [numImpostores, setNumImpostores] = useState(Math.max(1, Math.round(players.length * 0.25)))
  const [modo, setModo] = useState(MODOS.palpite)
  const [roles, setRoles] = useState([])
  const [palavra, setPalavra] = useState(null)
  const [usedWords, setUsedWords] = useState(() => lerHistorico('impostor'))
  const [revealIndex, setRevealIndex] = useState(0)
  const [scores, setScores] = useState({})
  const [quemComeca, setQuemComeca] = useState('')
  const [tempoDiscussao, setTempoDiscussao] = useState(null)
  const [acusados, setAcusados] = useState([])
  const [chutes, setChutes] = useState({})
  const [indiceChute, setIndiceChute] = useState(0)
  const [resultado, setResultado] = useState(null)

  const max = maxImpostores(players.length)
  const impostores = players.filter((_, i) => roles[i] === 'impostor')
  const impostoresPegos = acusados.filter((nome) => impostores.includes(nome))

  useEffect(() => salvarHistorico('impostor', usedWords), [usedWords])
  useEffect(() => {
    if (phase !== 'discussao' || tempoDiscussao == null) return
    if (tempoDiscussao <= 0) {
      vibrar([300, 100, 300, 100, 300])
      return
    }
    const id = setTimeout(() => setTempoDiscussao((x) => x - 1), 1000)
    return () => clearTimeout(id)
  }, [phase, tempoDiscussao])

  function iniciar() {
    const { item, index } = sortearPalavra(usedWords)
    const palavraRodada = { ...item }
    if (modo === MODOS.secreto && Math.random() < 0.5) {
      ;[palavraRodada.base, palavraRodada.impostor] = [palavraRodada.impostor, palavraRodada.base]
    }
    const escolhidos = new Set(sortearJusto(players, numImpostores, { chave: 'impostor:papeis' }))
    setUsedWords((u) => [...u.filter((i) => i !== index), index])
    setPalavra(palavraRodada)
    setRoles(players.map((p) => (escolhidos.has(p) ? 'impostor' : 'normal')))
    setRevealIndex(0)
    setAcusados([])
    setChutes({})
    setResultado(null)
    setTempoDiscussao(null)
    setQuemComeca(sortearJusto(players, 1, { chave: 'impostor:quem-comeca', semRepetirAnterior: true })[0])
    setPhase('reveal')
  }

  function fechar(chutesRodada = chutes) {
    const r = pontuar({ jogadores: players, impostores, pegos: acusados, chutes: chutesRodada, modo })
    setResultado(r)
    setScores((anterior) => Object.fromEntries(players.map((p) => [p, (anterior[p] ?? 0) + r.pontos[p]])))
    setPhase('resultado')
  }

  function confirmarCaptura() {
    if (modo === MODOS.palpite && impostoresPegos.length > 0) setPhase('captura')
    else fechar()
  }

  function votar(nome) {
    setAcusados((anteriores) => anteriores.includes(nome)
      ? anteriores.filter((x) => x !== nome)
      : anteriores.length < numImpostores ? [...anteriores, nome] : anteriores)
  }

  function registrarChute(certo) {
    const pego = impostoresPegos[indiceChute]
    const proximos = { ...chutes, [pego]: certo }
    setChutes(proximos)
    if (indiceChute + 1 < impostoresPegos.length) setIndiceChute((i) => i + 1)
    else fechar(proximos)
  }

  if (phase === 'config') {
    return (
      <div className="flex min-h-[100dvh] flex-col px-6 py-8">
        <ExitButton onExit={onBack} />
        <div className="mx-auto w-full max-w-sm flex-1 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
          <button onClick={onBack} className="flex items-center gap-1 text-sm text-secondary">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </button>
          <div className="mt-8 flex flex-col items-center text-center">
            <img src={PERSONAGENS.impostor} alt="" className="h-28 w-28 object-contain" />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Quantos impostores?</h1>
            <p className="mt-1 text-sm text-secondary">{players.length} jogadores na rodada</p>
            <div className="mt-8 flex items-center gap-6">
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => setNumImpostores((n) => Math.max(1, n - 1))} className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-strong">
                <Minus className="h-5 w-5" />
              </motion.button>
              <span className="w-12 text-center text-4xl font-bold tabular-nums">{numImpostores}</span>
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => setNumImpostores((n) => Math.min(max, n + 1))} className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-strong">
                <Plus className="h-5 w-5" />
              </motion.button>
            </div>
            <p className="mt-8 text-xs font-medium uppercase tracking-widest text-muted">Modo</p>
            <div className="mt-3 grid w-full grid-cols-3 gap-2">
              {Object.entries(MODOS_TEXTO).map(([id, texto]) => (
                <button key={id} onClick={() => setModo(id)} className={`rounded-xl border px-2 py-3 text-xs font-semibold ${modo === id ? 'border-accent bg-accent/15 text-accent' : 'border-border text-secondary'}`}>
                  {texto}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-secondary">{modo === MODOS.palpite ? 'Impostores pegos podem tentar adivinhar a palavra.' : modo === MODOS.secreto ? 'Todos recebem uma palavra parecida; ninguém sabe seu papel.' : 'Ser pego decide a rodada.'}</p>
          </div>
        </div>
        <div className="mx-auto w-full max-w-sm pt-6 lg:max-w-xl xl:max-w-2xl tela-foco">
          <Botao onClick={iniciar}>Sortear e começar</Botao>
        </div>
      </div>
    )
  }

  if (phase === 'reveal') {
    const imp = roles[revealIndex] === 'impostor'
    const secreto = modo === MODOS.secreto
    return (
      <PassDevice playerName={players[revealIndex]} index={revealIndex} total={players.length} onExit={onBack} onDone={() => revealIndex + 1 < players.length ? setRevealIndex((i) => i + 1) : setPhase('discussao')}>
        {(imp || secreto) && <img src={PERSONAGENS.impostor} alt="" className="mx-auto mb-2 h-24 w-24 object-contain" />}
        <p className={`text-xs font-medium uppercase tracking-widest ${imp && !secreto ? 'text-danger' : 'text-secondary'}`}>{secreto ? 'Sua palavra é' : imp ? 'Você é o impostor' : 'A palavra é'}</p>
        <p className="mt-2 inline-block rounded-full border border-border px-3 py-1 text-[11px] text-secondary">Categoria: {palavra.categoria}</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight">{imp ? palavra.impostor : palavra.base}</h2>
        <p className="mt-4 text-sm text-secondary">{secreto ? 'Talvez o impostor seja você.' : imp ? 'Essa não é a palavra real. Blefe com base nela — e tente descobrir a verdadeira sem ser pego.' : 'Um dos jogadores não sabe essa palavra. Descubra quem, discutindo.'}</p>
      </PassDevice>
    )
  }

  if (phase === 'discussao') {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco">
          <h1 className="text-2xl font-bold tracking-tight">Todos já viram</h1>
          <p className="mt-2 text-sm text-secondary">Cada um fala uma dica sobre a palavra, sem entregar demais. Quem começa:</p>
          <p className="mt-1 text-2xl font-black text-accent">{quemComeca}</p>
          <p className="mt-3 text-xs text-muted">Depois de uma volta, discutam e marquem quem parece impostor.</p>
          {tempoDiscussao == null ? (
            <div className="mt-6 flex justify-center gap-2">
              {[120, 180, 300].map((s) => <button key={s} onClick={() => setTempoDiscussao(s)} className="rounded-xl border border-border-strong px-3 py-2 text-xs font-semibold text-secondary">⏱ {s / 60} min</button>)}
            </div>
          ) : (
            <div className="mt-6">
              <p className={`text-4xl font-black tabular-nums ${tempoDiscussao <= 10 ? 'text-danger' : 'text-primary'}`}>{tempoDiscussao > 0 ? formatarTempo(tempoDiscussao) : 'Hora de votar!'}</p>
              <button onClick={() => setTempoDiscussao(null)} className="mt-1 text-xs text-muted">parar cronômetro</button>
            </div>
          )}
          <Botao onClick={() => setPhase('votacao')} className="mt-8">Ir para votação</Botao>
        </div>
      </div>
    )
  }

  if (phase === 'votacao') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6 py-10 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco">
          <h1 className="text-2xl font-bold">Quem foi pego?</h1>
          <p className="mt-2 text-sm text-secondary">Marquem até {numImpostores} pessoa{numImpostores > 1 ? 's' : ''}: {acusados.length} de {numImpostores}.</p>
          <div className="mt-5 flex flex-col gap-2">{players.map((p) => <button key={p} onClick={() => votar(p)} className={`min-h-[48px] rounded-xl border px-4 py-3 text-left font-semibold ${acusados.includes(p) ? 'border-danger bg-danger/15 text-danger' : 'border-border'}`}>{p}</button>)}</div>
          <Botao onClick={confirmarCaptura} className="mt-6">{acusados.length ? 'Confirmar captura' : 'Ninguém foi pego'}</Botao>
        </div>
      </div>
    )
  }

  if (phase === 'captura') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6 py-10 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco">
          <h1 className="text-2xl font-bold">Papéis revelados</h1>
          <div className="mt-5 flex flex-col gap-2">{acusados.map((p) => <p key={p} className="rounded-xl border border-border px-4 py-3"><b>{p}</b> — {impostores.includes(p) ? 'impostor' : 'não era impostor'}</p>)}</div>
          <p className="mt-4 text-sm text-secondary">Só os impostores pegos têm uma última chance.</p>
          <Botao onClick={() => { setIndiceChute(0); setPhase('chute') }} className="mt-6">Começar palpites</Botao>
        </div>
      </div>
    )
  }

  if (phase === 'chute') {
    const pego = impostoresPegos[indiceChute]
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco">
          <h1 className="text-2xl font-bold">{pego} foi pego</h1>
          <p className="mt-2 text-sm text-secondary">O impostor falou a palavra certa?</p>
          <div className="mt-6 flex flex-col gap-2"><Botao onClick={() => registrarChute(true)}>Acertou</Botao><button onClick={() => registrarChute(false)} className="rounded-xl bg-danger/15 px-6 py-4 font-semibold text-danger">Errou</button></div>
        </div>
      </div>
    )
  }

  if (phase === 'resultado') {
    return (
      <div className="flex min-h-[100dvh] flex-col px-6 py-8">
        <ExitButton onExit={onBack} />
        <Confete quantidade={40} />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8 text-center lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
          <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
            <h1 className={`font-display text-5xl font-extrabold leading-tight ${resultado.vencedor === 'grupo' ? 'text-success' : 'text-danger'}`}>{resultado.vencedor === 'grupo' ? 'O grupo venceu!' : 'Os impostores venceram!'}</h1>
          </motion.div>
          <p className="mt-4 text-sm text-secondary">{acusados.length ? `Pegos: ${acusados.join(', ')}.` : 'Ninguém foi pego.'}</p>
          <div className="mt-8 rounded-2xl border border-border-strong bg-surface p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">A palavra era</p>
            <h2 className="mt-1 break-words font-display text-4xl font-extrabold">{palavra.base}</h2>
            <p className="mt-3 text-sm text-secondary">{impostores.length > 1 ? 'Os impostores eram' : 'O impostor era'}: <strong className="text-primary">{impostores.join(', ')}</strong></p>
          </div>
        </div>
        <div className="mx-auto w-full max-w-sm lg:max-w-xl xl:max-w-2xl"><Botao onClick={() => setPhase('placar')}>Ver placar</Botao></div>
      </div>
    )
  }

  const ranking = [...players].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0))
  return (
    <Podio ranking={ranking.map((nome) => ({ nome, pontos: scores[nome] ?? 0 }))} onExit={onBack}>
      <Botao onClick={() => setPhase('config')}>Nova rodada</Botao>
      <SegurarBotao onConfirm={onBack} className="py-3 text-sm text-secondary">Segure para encerrar</SegurarBotao>
    </Podio>
  )
}
