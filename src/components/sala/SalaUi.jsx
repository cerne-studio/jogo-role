import { useState } from 'react'
import { motion } from 'motion/react'
import { supabase } from '../../lib/supabase.js'
import { LARGURA } from '../core/Tela.jsx'

// Pecinhas de interface compartilhadas pelos jogos online novos.

export function Relogio({ restante, total }) {
  if (restante === null || restante === undefined) return null
  const pct = total ? Math.max(0, Math.min(1, restante / total)) * 100 : 100
  const urgente = restante <= 10
  return (
    <div className="flex items-center gap-3" role="timer" aria-label={`${restante} segundos`}>
      <span className={`w-12 text-right text-2xl font-bold tabular-nums ${urgente ? 'text-danger' : 'text-primary'}`}>{restante}s</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, background: urgente ? '#ff5a5f' : '#ffba38' }} />
      </div>
    </div>
  )
}

export function Botao({ onClick, children, disabled, cor = 'accent', pequeno, tipo = 'button' }) {
  const bg = cor === 'danger' ? 'bg-danger text-white' : cor === 'ghost' ? 'border border-border-strong bg-surface text-secondary' : 'bg-accent text-black'
  return (
    <motion.button
      type={tipo}
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[44px] w-full rounded-xl font-semibold disabled:opacity-40 ${pequeno ? 'px-4 py-2.5 text-sm' : 'px-6 py-4 text-base'} ${bg}`}
    >
      {children}
    </motion.button>
  )
}

export function Chip({ ativo, onClick, disabled, children }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[44px] rounded-xl border px-3 py-2.5 text-center text-sm font-semibold transition disabled:cursor-default ${
        ativo ? 'border-accent bg-accent-glow text-primary' : 'border-border bg-surface text-secondary'
      }`}
    >
      {children}
    </button>
  )
}

// Chama um RPC e guarda o erro (em português) pra mostrar na tela.
export function useAcaoSala() {
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  async function rodar(fn, args) {
    if (ocupado) return null
    setOcupado(true)
    setErro('')
    const { data, error } = await supabase.rpc(fn, args)
    setOcupado(false)
    if (error) setErro(error.message)
    return error ? null : (data ?? true)
  }
  return { ocupado, erro, rodar, setErro }
}

export function BannerHost({ ausente, salaId }) {
  const [erro, setErro] = useState('')
  if (!ausente) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-accent/40 bg-elevated px-4 py-3 text-xs text-secondary">
      <div className="flex items-center justify-between gap-3 lg:mx-auto lg:w-full lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
        <span>
          O host sumiu da sala. {erro && <span className="text-danger">{erro}</span>}
        </span>
        <button
          onClick={async () => {
            const { error } = await supabase.rpc('sala_assumir_host', { p_sala_id: salaId })
            setErro(error ? error.message : '')
          }}
          className="min-h-[44px] shrink-0 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-black"
        >
          Assumir o comando
        </button>
      </div>
    </div>
  )
}

export const nomeDe = (jogadores, id) => jogadores.find((j) => j.user_id === id)?.nome ?? '...'
