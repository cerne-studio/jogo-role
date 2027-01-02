import { motion } from 'motion/react'
import { Trophy } from 'lucide-react'
import { EQUIPES } from './hintUtils.js'

// Tabuleiro em zigue-zague: cada ponto é uma casa, os dois peões andam até a chegada.
const L = 40 // lado da casa
const V = 6 // vão

export default function HintPlacar({ est }) {
  const meta = est.meta
  const cols = meta > 30 ? 10 : 7
  const linhas = Math.ceil((meta + 1) / cols)
  const reta = est.regras?.reta_final === false ? null : meta - est.reta
  const pos = (n) => {
    const lin = Math.floor(n / cols)
    const col = n % cols
    return { x: (lin % 2 ? cols - 1 - col : col) * (L + V), y: (linhas - 1 - lin) * (L + V) }
  }
  const casas = Array.from({ length: meta + 1 }, (_, n) => n)
  const w = cols * (L + V) - V
  const h = linhas * (L + V) - V

  return (
    <div className="rounded-3xl border border-border bg-surface p-3">
      <div className="mb-2 grid grid-cols-2 gap-2">
        {['azul', 'vermelha'].map((eq) => {
          const emVez = est.vez === eq && est.fase !== 'fim'
          return (
            <div key={eq} className="flex items-center justify-between rounded-2xl px-3 py-1.5" style={{ background: `${EQUIPES[eq].cor}${emVez ? '40' : '18'}`, outline: emVez ? `2px solid ${EQUIPES[eq].cor}` : 'none' }}>
              <span className="text-xs font-bold" style={{ color: EQUIPES[eq].cor }}>
                {EQUIPES[eq].nome}
                {emVez && ' · vez'}
              </span>
              <span className="text-xl font-bold tabular-nums text-primary">{est.placar?.[eq] ?? 0}</span>
            </div>
          )
        })}
      </div>
      <svg viewBox={`-4 -12 ${w + 8} ${h + 18}`} className="mx-auto block w-full" role="img" aria-label={`Tabuleiro: Azul ${est.placar?.azul ?? 0}, Vermelha ${est.placar?.vermelha ?? 0}, chegada em ${meta}`}>
        {casas.map((n) => {
          const { x, y } = pos(n)
          const fim = n === meta
          const naReta = reta !== null && n >= reta && !fim
          return (
            <g key={n} transform={`translate(${x} ${y})`}>
              <rect y="3" width={L} height={L} rx="9" fill="rgba(0,0,0,0.45)" />
              <rect width={L} height={L} rx="9" fill={fim ? '#ffba38' : naReta ? '#5a4320' : n % 2 ? '#2a2942' : '#33314f'} stroke={naReta ? '#ffba38' : 'rgba(255,255,255,0.1)'} />
              {fim ? (
                <Trophy x={9} y={9} width={22} height={22} color="#17131f" />
              ) : (
                <text x={L / 2} y={L / 2 + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="rgba(255,255,255,0.45)">
                  {n === 0 ? 'GO' : n}
                </text>
              )}
            </g>
          )
        })}
        {['azul', 'vermelha'].map((eq, i) => {
          const { x, y } = pos(Math.max(0, Math.min(meta, est.placar?.[eq] ?? 0)))
          return (
            <motion.g key={eq} initial={false} animate={{ x: x + (i ? 27 : 13), y: y + 22 }} transition={{ type: 'spring', stiffness: 60, damping: 12 }}>
              <ellipse cy="13" rx="11" ry="4" fill="rgba(0,0,0,0.5)" />
              <path d="M-10 13 C-10 2 -5 2 -5 -4 L5 -4 C5 2 10 2 10 13 Z" fill={EQUIPES[eq].cor} stroke="#fff" strokeWidth="1.5" />
              <circle cy="-10" r="7.5" fill={EQUIPES[eq].cor} stroke="#fff" strokeWidth="1.5" />
            </motion.g>
          )
        })}
      </svg>
      {reta !== null && <p className="text-center text-[10px] text-muted">Casas douradas = reta final: o adversário escolhe a sua carta.</p>}
    </div>
  )
}
