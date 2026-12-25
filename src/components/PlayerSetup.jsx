import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowLeft, Plus, X } from 'lucide-react'
import CapaJogo from './core/CapaJogo.jsx'
import { ACAO, Bloco, TelaColunas } from './core/Tela.jsx'

const CHAVE_GRUPO = 'jogo-role:ultimo-grupo'

function lerUltimoGrupo() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_GRUPO) ?? '[]')
    return Array.isArray(lista) ? lista.filter((n) => typeof n === 'string').slice(0, 20) : []
  } catch {
    return []
  }
}

function salvarUltimoGrupo(players) {
  try {
    localStorage.setItem(CHAVE_GRUPO, JSON.stringify(players))
  } catch {
    // sem localStorage: só não lembra da turma
  }
}

export default function PlayerSetup({ capa, foco, gameName, minPlayers, maxPlayers, onBack, onStart }) {
  const [players, setPlayers] = useState([])
  const [nameInput, setNameInput] = useState('')
  const [erro, setErro] = useState('')
  const [ultimoGrupo] = useState(lerUltimoGrupo)

  function addPlayer() {
    const nome = nameInput.trim().slice(0, 20)
    if (!nome) return
    if (maxPlayers && players.length >= maxPlayers) return
    // Os jogos guardam placar e papéis pelo nome: nome repetido embaralha tudo
    if (players.some((p) => p.toLowerCase() === nome.toLowerCase())) {
      setErro(`Já tem alguém chamado "${nome}". Use um apelido pra diferenciar.`)
      return
    }
    setErro('')
    setPlayers((p) => [...p, nome])
    setNameInput('')
  }

  function usarUltimoGrupo() {
    setPlayers(maxPlayers ? ultimoGrupo.slice(0, maxPlayers) : ultimoGrupo)
    setErro('')
  }

  function removePlayer(i) {
    setPlayers((p) => p.filter((_, idx) => idx !== i))
  }

  const canStart = players.length >= minPlayers && (!maxPlayers || players.length <= maxPlayers)

  return (
    <div className="flex min-h-[100dvh] flex-col px-6 py-8">
      <TelaColunas>
      <div className="mx-auto w-full max-w-sm flex-1 lg:contents">
        <Bloco area="esq1">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-secondary">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>

        <CapaJogo src={capa} foco={foco} className="mt-4" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{gameName}</h1>
        <p className="mt-1 text-sm text-secondary">
          Quem vai jogar? Mínimo {minPlayers}
          {maxPlayers ? ` · máximo ${maxPlayers}` : ''}.
        </p>
        </Bloco>

        <Bloco area="dir1" className="lg:pb-24">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            addPlayer()
          }}
          className="mt-6 flex gap-2"
        >
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Nome do jogador"
            className="flex-1 rounded-xl border border-border bg-surface px-4 py-3 text-sm outline-none focus:border-accent"
            autoFocus
          />
          <motion.button
            whileTap={{ scale: 0.95 }}
            type="submit"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-black"
          >
            <Plus className="h-5 w-5" />
          </motion.button>
        </form>

        {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
        {players.length === 0 && ultimoGrupo.length > 0 && (
          <button
            onClick={usarUltimoGrupo}
            className="mt-3 w-full rounded-xl border border-dashed border-border-strong px-4 py-3 text-left text-xs text-secondary"
          >
            ↺ Usar a mesma turma da última vez: <span className="text-primary">{ultimoGrupo.join(', ')}</span>
          </button>
        )}

        <ul className="mt-4 flex flex-col gap-2 lg:grid lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {players.map((name, i) => (
              <motion.li
                key={name + i}
                initial={{ opacity: 0, x: -8, height: 0 }}
                animate={{ opacity: 1, x: 0, height: 'auto' }}
                exit={{ opacity: 0, x: 8, height: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3"
              >
                <span className="text-sm font-medium">
                  <span className="mr-2 text-muted">{i + 1}.</span>
                  {name}
                </span>
                <button onClick={() => removePlayer(i)} className="text-muted">
                  <X className="h-4 w-4" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        </Bloco>
      </div>

      <div className={`mx-auto w-full max-w-sm pt-6 ${ACAO}`}>
        <motion.button
          whileTap={{ scale: canStart ? 0.97 : 1 }}
          disabled={!canStart}
          onClick={() => {
            salvarUltimoGrupo(players)
            onStart(players)
          }}
          className="w-full rounded-xl bg-accent px-6 py-4 text-base font-semibold text-black disabled:opacity-30"
        >
          {canStart ? 'Continuar' : `Faltam ${Math.max(0, minPlayers - players.length)} jogador(es)`}
        </motion.button>
      </div>
      </TelaColunas>
    </div>
  )
}
