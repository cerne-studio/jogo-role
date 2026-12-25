import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, Ban, Check, Minus, Plus, SkipForward } from 'lucide-react'
import ExitButton from '../core/ExitButton.jsx'
import { categoriasTabu, sortearCartas } from '../../data/tabuBank.js'
import { lerHistorico, salvarHistorico, vibrar } from '../../lib/aleatorio.js'

// Ordem em roda: cada um descreve uma vez por volta, e a distância até quem adivinha
// aumenta a cada volta, passando por todos os pares. Dentro da volta, rodadas vizinhas
// evitam repetir jogador, pra ninguém ficar muito tempo esperando.
function duplaDaRodada(players, rodadaIndex) {
  const n = players.length
  if (n < 2) return [players[0], players[0]]
  const distancia = 1 + (Math.floor(rodadaIndex / n) % (n - 1))
  const ordem = []
  let restantes = [...Array(n).keys()]
  while (restantes.length > 0) {
    const ocupados = new Set()
    const adiados = []
    restantes.forEach((i) => {
      const j = (i + distancia) % n
      if (ocupados.has(i) || ocupados.has(j)) {
        adiados.push(i)
        return
      }
      ocupados.add(i).add(j)
      ordem.push(i)
    })
    restantes = adiados.reverse()
  }
  const descritor = ordem[rodadaIndex % n]
  return [players[descritor], players[(descritor + distancia) % n]]
}

export default function TabuGame({ players, onBack }) {
  const [phase, setPhase] = useState('setup')
  const [tempoRodada, setTempoRodada] = useState(90)
  const [categoriasAtivas, setCategoriasAtivas] = useState(categoriasTabu)

  const [rodadaIndex, setRodadaIndex] = useState(0)
  const [usedCards, setUsedCards] = useState(() => lerHistorico('tabu'))
  const [cartas, setCartas] = useState([])
  const [cardIndex, setCardIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [scores, setScores] = useState({})
  const [roundAcertos, setRoundAcertos] = useState(0)
  const [roundPenalidades, setRoundPenalidades] = useState(0)

  const [descritorNome, adivinhadorNome] = duplaDaRodada(players, rodadaIndex)

  useEffect(() => {
    salvarHistorico('tabu', usedCards)
  }, [usedCards])

  useEffect(() => {
    if (phase !== 'ativa') return
    if (secondsLeft <= 0) {
      vibrar([300, 100, 300])
      setPhase('fim-rodada')
      return
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, secondsLeft])

  function toggleCategoria(cat) {
    setCategoriasAtivas((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  function prepararRodada() {
    const novasCartas = sortearCartas(
      categoriasAtivas.length > 0 ? categoriasAtivas : categoriasTabu,
      usedCards,
    )
    setCartas(novasCartas)
    setCardIndex(0)
    setRoundAcertos(0)
    setRoundPenalidades(0)
    setPhase('pronto')
  }

  function iniciarCronometro() {
    registrarCartaExibida(0)
    setSecondsLeft(tempoRodada)
    setPhase('ativa')
  }

  function registrarCartaExibida(indice) {
    const carta = cartas[indice]
    if (!carta) return
    setUsedCards((anteriores) => [
      ...anteriores.filter((palavra) => palavra !== carta.palavra),
      carta.palavra,
    ])
  }

  function avancarCarta() {
    if (cardIndex + 1 < cartas.length) {
      registrarCartaExibida(cardIndex + 1)
      setCardIndex((i) => i + 1)
    } else {
      setPhase('fim-rodada')
    }
  }

  function marcarAcerto() {
    setScores((prev) => ({
      ...prev,
      [adivinhadorNome]: (prev[adivinhadorNome] || 0) + 1,
      [descritorNome]: (prev[descritorNome] || 0) + 1,
    }))
    setRoundAcertos((n) => n + 1)
    avancarCarta()
  }

  // Falou uma palavra proibida: a dupla perde 1 ponto e a carta passa
  function marcarProibida() {
    setScores((prev) => ({
      ...prev,
      [adivinhadorNome]: (prev[adivinhadorNome] || 0) - 1,
      [descritorNome]: (prev[descritorNome] || 0) - 1,
    }))
    setRoundPenalidades((n) => n + 1)
    avancarCarta()
  }

  function proximaDupla() {
    setRodadaIndex((i) => i + 1)
    setPhase('pronto')
    setCartas([])
  }

  if (phase === 'setup') {
    return (
      <div className="flex min-h-[100dvh] flex-col px-6 py-8">
        <ExitButton onExit={onBack} />
        <div className="mx-auto w-full max-w-sm flex-1 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
          <button onClick={onBack} className="flex items-center gap-1 text-sm text-secondary">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </button>
          <div className="mt-6 flex flex-col items-center text-center lg:flex-row lg:justify-center lg:gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-glow">
              <Ban className="h-7 w-7 text-accent" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight lg:mt-0">Configurar Tabu</h1>
          </div>

          <p className="mt-8 text-xs font-medium uppercase tracking-widest text-muted">
            Tempo por rodada
          </p>
          <div className="mt-3 flex items-center gap-6">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setTempoRodada((t) => Math.max(30, t - 15))}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-strong"
            >
              <Minus className="h-5 w-5" />
            </motion.button>
            <span className="w-16 text-center text-3xl font-bold tabular-nums">
              {tempoRodada}s
            </span>
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setTempoRodada((t) => Math.min(180, t + 15))}
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-border-strong"
            >
              <Plus className="h-5 w-5" />
            </motion.button>
          </div>

          <p className="mt-8 text-xs font-medium uppercase tracking-widest text-muted">
            Categorias ativas
          </p>
          <div className="mt-3 flex flex-col gap-2 lg:grid lg:grid-cols-3">
            {categoriasTabu.map((cat) => {
              const ativa = categoriasAtivas.includes(cat)
              return (
                <button
                  key={cat}
                  onClick={() => toggleCategoria(cat)}
                  className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                    ativa
                      ? 'border-accent bg-accent-glow text-primary'
                      : 'border-border bg-surface text-secondary'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>
        </div>
        <div className="mx-auto w-full max-w-sm pt-6 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
          <motion.button
            whileTap={{ scale: categoriasAtivas.length > 0 ? 0.97 : 1 }}
            disabled={categoriasAtivas.length === 0}
            onClick={prepararRodada}
            className="w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black disabled:opacity-30"
          >
            Começar
          </motion.button>
        </div>
      </div>
    )
  }

  if (phase === 'pronto') {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco">
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            Passe o celular para
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{descritorNome}</h1>
          <p className="mt-2 text-sm text-secondary">
            Você vai descrever as palavras sem falar as proibidas.{' '}
            <span className="font-semibold text-primary">{adivinhadorNome}</span> tenta
            adivinhar — os outros só podem escutar.
          </p>
          {cartas.length === 0 ? (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={prepararRodada}
              className="mt-8 w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black"
            >
              Sortear cartas
            </motion.button>
          ) : (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={iniciarCronometro}
              className="mt-8 w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black"
            >
              Ver carta e iniciar cronômetro
            </motion.button>
          )}
        </div>
      </div>
    )
  }

  if (phase === 'ativa') {
    const carta = cartas[cardIndex]
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco-alta">
          <div className="flex items-center justify-between text-xs text-secondary">
            <span>
              Carta {cardIndex + 1} de {cartas.length}
            </span>
            <span className={`font-bold tabular-nums ${secondsLeft <= 10 ? 'text-danger' : 'text-primary'}`}>
              {secondsLeft}s
            </span>
          </div>
          <h1 className="mt-6 text-4xl font-bold tracking-tight">{carta.palavra}</h1>

          <div className="mt-6 overflow-hidden rounded-2xl border border-border-strong bg-elevated">
            <p className="border-b border-border px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-danger">
              Não pode falar
            </p>
            {carta.proibidas.map((p, i) => (
              <div
                key={p}
                className={`flex items-center gap-2.5 px-4 py-3 text-sm font-medium text-primary ${
                  i < carta.proibidas.length - 1 ? 'border-b border-border' : ''
                }`}
              >
                <Ban className="h-3.5 w-3.5 shrink-0 text-danger" />
                {p}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-2">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={marcarAcerto}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-success/15 px-6 py-4 text-sm font-semibold text-success"
            >
              <Check className="h-5 w-5" /> Acertou
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={avancarCarta}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-strong px-6 py-4 text-sm font-semibold text-secondary"
            >
              <SkipForward className="h-5 w-5" /> Pular
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={marcarProibida}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-danger/15 px-6 py-3 text-sm font-semibold text-danger"
            >
              <Ban className="h-5 w-5" /> Falou proibida (−1 ponto)
            </motion.button>
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'fim-rodada') {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
        <ExitButton onExit={onBack} />
        <div className="w-full max-w-sm lg:max-w-xl xl:max-w-2xl tela-foco">
          <h1 className="text-2xl font-bold tracking-tight">Fim da rodada</h1>
          <p className="mt-2 text-sm text-secondary">
            {descritorNome} e {adivinhadorNome} acertaram {roundAcertos} de {cartas.length}{' '}
            cartas{roundPenalidades > 0 ? ` e perderam ${roundPenalidades} ponto(s) por palavra proibida` : ''}.
          </p>
          <div className="mt-8 flex flex-col gap-2">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={proximaDupla}
              className="w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black"
            >
              Próxima dupla
            </motion.button>
            <button onClick={() => setPhase('placar')} className="text-sm text-secondary">
              Ver placar
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'placar') {
    const ordenado = [...players].sort((a, b) => (scores[b] || 0) - (scores[a] || 0))
    return (
      <div className="flex min-h-[100dvh] flex-col px-6 py-8">
        <ExitButton onExit={onBack} />
        <div className="mx-auto w-full max-w-sm flex-1 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
          <h1 className="text-2xl font-bold tracking-tight">Placar</h1>
          <ul className="mt-6 flex flex-col gap-2">
            {ordenado.map((name) => (
              <li
                key={name}
                className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3"
              >
                <span className="text-sm font-medium">{name}</span>
                <span className="text-sm font-bold tabular-nums text-accent">
                  {scores[name] || 0}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-col gap-2 pt-6 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={proximaDupla}
            className="w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black"
          >
            Continuar jogando
          </motion.button>
          <button onClick={onBack} className="w-full rounded-xl px-6 py-3 text-sm text-secondary">
            Encerrar jogo
          </button>
        </div>
      </div>
    )
  }

  return null
}
