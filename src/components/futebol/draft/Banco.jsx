import { Lock } from 'lucide-react'
import { ROTULO_BANCO, SLOTS_BANCO } from './leilaoUtils.js'
import { Nota } from './draftUtils.jsx'

// Os 4 reservas. `travado` = os 11 titulares ainda não estão cheios; `compativeis` acende as vagas em que o lote cabe.
export default function Banco({ banco = [], travado = false, compativeis = [] }) {
  const porSlot = Object.fromEntries(banco.map((p) => [p.slot, p]))
  return (
    <div className="rounded-2xl border border-border bg-surface px-3 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
        Banco{travado ? ' · abre com os 11 completos' : ''} · reservas ainda não entram em campo
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {SLOTS_BANCO.map((s) => {
          const p = porSlot[s]
          const acesa = !p && compativeis.includes(s)
          return (
            <li key={s} className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 py-1.5 ${acesa ? 'border-accent bg-accent-glow' : 'border-border bg-elevated'} ${!p && travado ? 'opacity-50' : ''}`}>
              <span className="w-9 text-[11px] font-extrabold text-muted">{ROTULO_BANCO[s]}</span>
              <span className={`min-w-0 flex-1 truncate text-sm ${p ? 'font-bold' : 'text-secondary'}`}>{p ? p.nome : acesa ? 'Cabe aqui' : 'Vaga livre'}</span>
              {p ? <Nota valor={p.overall} /> : travado ? <Lock className="h-4 w-4 text-muted" aria-label="Travada" /> : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
