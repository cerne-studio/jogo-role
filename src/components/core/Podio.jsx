import { Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import Confete from './Confete.jsx'
import ExitButton from './ExitButton.jsx'

// Tela de placar com destaque pra quem está na frente.
// ranking: [{ nome, pontos }] já ordenado. children: botões de ação.
export default function Podio({ ranking, onExit, children }) {
  const topo = ranking[0]?.pontos ?? 0
  const lideres = topo > 0 ? ranking.filter((r) => r.pontos === topo) : []
  const resto = ranking.filter((r) => !lideres.includes(r))
  const nomes = lideres.map((r) => r.nome)
  // Intl.ListFormat não existe no Safari < 14.1
  const titulo = Intl.ListFormat ? new Intl.ListFormat('pt-BR').format(nomes) : nomes.join(', ')

  return (
    <div className="flex min-h-[100dvh] flex-col px-6 py-8">
      <ExitButton onExit={onExit} />
      {lideres.length > 0 && <Confete quantidade={36} />}
      <div className="mx-auto w-full max-w-sm flex-1 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="mt-10 flex flex-col items-center text-center"
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-accent-glow">
            <Trophy className="h-10 w-10 text-accent" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-secondary">
            {lideres.length === 0 ? 'Placar' : lideres.length > 1 ? 'Empate na liderança' : 'Na liderança'}
          </p>
          <h1 className={`mt-2 max-w-full break-words font-display font-extrabold leading-tight ${lideres.length > 2 ? 'text-3xl' : 'text-4xl'}`}>
            {titulo || 'Ninguém na frente ainda'}
          </h1>
          {lideres.length > 0 && (
            <p className="mt-2 font-display text-6xl font-extrabold tabular-nums leading-none text-accent">
              {topo}
              <span className="ml-2 text-base font-semibold text-secondary">{topo === 1 ? 'ponto' : 'pontos'}</span>
            </p>
          )}
        </motion.div>
        <ul className="mt-8 flex flex-col gap-2">
          {resto.map((r) => (
            <li
              key={r.nome}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3"
            >
              <span className="min-w-0 break-words text-sm font-medium">{r.nome}</span>
              <span className="text-sm font-bold tabular-nums text-secondary">{r.pontos}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto flex w-full max-w-sm flex-col gap-2 pt-6 lg:max-w-xl xl:max-w-2xl">{children}</div>
    </div>
  )
}
