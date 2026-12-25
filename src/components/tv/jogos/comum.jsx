import { useSegundos } from '../useTvSala.js'

export const nomeDe = (jogadores, id) => jogadores.find((j) => j.user_id === id)?.nome ?? '...'
export const numero = (v) => new Intl.NumberFormat('pt-BR').format(v)

export function Tela({ children }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-6 px-12 pb-8">{children}</div>
}

export function Cartao({ children, className = '' }) {
  return (
    <div className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-hidden rounded-3xl border border-border-strong bg-elevated px-10 py-6 text-center ${className}`}>
      {children}
    </div>
  )
}

export function Relogio({ fim, offset, total }) {
  const segundos = useSegundos(fim, offset)
  if (segundos === null || segundos === undefined) return null
  const urgente = segundos <= 10
  const pct = total ? Math.max(0, Math.min(1, segundos / total)) * 100 : null
  return (
    <div className="flex w-full items-center justify-center gap-6">
      <span className={`w-40 text-right text-7xl font-bold tabular-nums ${urgente ? 'text-danger' : 'text-primary'}`}>{segundos}</span>
      {pct !== null && (
        <div className="h-5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, background: urgente ? '#ff5a5f' : '#ffba38' }} />
        </div>
      )}
    </div>
  )
}

/** Placar individual. `mapa` uid -> pontos (sem mapa mostra só os nomes); `marcados` = quem já fez a ação. */
export function Placar({ jogadores, mapa, vez, marcados }) {
  const lista = [...jogadores]
  if (mapa) lista.sort((a, b) => Number(mapa[b.user_id] ?? 0) - Number(mapa[a.user_id] ?? 0))
  return (
    <ul className={`grid shrink-0 gap-2 ${lista.length > 12 ? 'grid-cols-5' : lista.length > 8 ? 'grid-cols-4' : lista.length > 3 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {lista.map((j) => (
        <li key={j.user_id} className={`flex items-center justify-between gap-4 rounded-2xl border bg-surface px-5 py-1 text-3xl font-semibold ${j.user_id === vez ? 'border-accent' : 'border-border'}`}>
          <span className="truncate">
            {marcados?.includes(j.user_id) && <span className="mr-3 text-success">✓</span>}
            {j.nome}
          </span>
          {mapa && <span className="tabular-nums text-accent">{Number(mapa[j.user_id] ?? 0)}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Palavras já descartadas na vez (públicas depois de jogadas). */
export function Registro({ log }) {
  if (!log?.length) return null
  const cor = { acerto: 'bg-success/20 text-success', proibida: 'bg-danger/20 text-danger' }
  return (
    <ul className="flex flex-wrap justify-center gap-3">
      {log.slice(-12).map((l, i) => (
        <li key={i} className={`rounded-2xl px-5 py-2 text-3xl font-semibold ${cor[typeof l === 'string' ? 'acerto' : l.res] ?? 'bg-surface text-muted'}`}>
          {typeof l === 'string' ? l : l.palavra}
        </li>
      ))}
    </ul>
  )
}
