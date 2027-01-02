import { motion } from 'motion/react'
import { MODS } from './hintUtils.js'

// A roda, como a de mesa: a seta embaixo é a entrada e as cartas andam um lugar por turno no sentido
// do relógio, até o +1 opcional e o +1 obrigatório. Quem manda na rotação é o servidor.

const C = 170
const rad = (g) => (g * Math.PI) / 180
const ponto = (r, g) => [C + r * Math.cos(rad(g)), C + r * Math.sin(rad(g))]
const angulo = (i) => 90 + i * 72

function fatia(i, r) {
  const [x0, y0] = ponto(r, angulo(i) - 36)
  const [x1, y1] = ponto(r, angulo(i) + 36)
  return `M${C} ${C} L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`
}

export default function HintRoda({ roda = [], zonas, regras, obrigatoriaId, onEscolher, larguraMax = 340 }) {
  const bonus = regras?.bonus === false ? [] : (zonas?.bonus ?? [3])
  const obrig = regras?.obrigatoria === false ? -1 : (zonas?.obrigatoria ?? 4)

  return (
    <svg viewBox="0 0 340 340" className="mx-auto block w-full" style={{ maxWidth: larguraMax }} role="group" aria-label="Roda de cartas">
      <circle cx={C} cy={C + 5} r="165" fill="rgba(0,0,0,0.45)" />
      <circle cx={C} cy={C} r="165" fill="#221f38" stroke="#4a4470" strokeWidth="4" />
      {[0, 1, 2, 3, 4].map((i) => {
        const [x, y] = ponto(113, angulo(i))
        return <rect key={i} x={x - 33} y={y - 45} width="66" height="90" rx="10" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.14)" strokeDasharray="5 5" transform={`rotate(${angulo(i) - 90} ${x} ${y})`} />
      })}
      {[0, 1, 2, 3, 4].map((i) => {
        const ehObrig = i === obrig
        const ehBonus = bonus.includes(i)
        const [tx, ty] = ponto(39, angulo(i))
        return (
          <g key={i}>
            <path d={fatia(i, 61)} fill={ehObrig ? '#ff5a5f' : ehBonus ? '#ffba38' : i === 0 ? '#38b6c9' : '#37325a'} stroke="#221f38" strokeWidth="3" />
            {(ehObrig || ehBonus) && (
              <text x={tx} y={ty + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#17131f">
                {ehObrig ? '+1!' : '+1'}
              </text>
            )}
            {i === 0 && <path d={`M${tx - 9} ${ty - 10} h18 v10 h7 L${tx} ${ty + 14} L${tx - 16} ${ty} h7 Z`} fill="#17131f" />}
          </g>
        )
      })}
      <circle cx={C} cy={C} r="13" fill="#17131f" stroke="#ffba38" strokeWidth="3" />

      {roda.map((c) => {
        const mod = MODS[c.modalidade]
        const Icone = mod.icon
        const a = angulo(c.pos)
        const [x, y] = ponto(113, a)
        const forcada = obrigatoriaId === c.id
        const pode = !!onEscolher && (!obrigatoriaId || forcada)
        return (
          <motion.g key={c.id} initial={{ x, y, scale: 0.3, opacity: 0 }} animate={{ x, y, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 90, damping: 15 }}>
            <g
              transform={`rotate(${a - 90})`}
              role={pode ? 'button' : undefined}
              tabIndex={pode ? 0 : undefined}
              aria-label={`${mod.nome}: ${c.tema}`}
              onClick={pode ? () => onEscolher(c.id) : undefined}
              onKeyDown={pode ? (e) => (e.key === 'Enter' || e.key === ' ') && onEscolher(c.id) : undefined}
              style={{ cursor: pode ? 'pointer' : 'default' }}
            >
              <rect x="-33" y="-41" width="66" height="90" rx="10" fill="rgba(0,0,0,0.4)" />
              <rect x="-33" y="-45" width="66" height="90" rx="10" fill={mod.cor} stroke={forcada ? '#ff5a5f' : pode ? '#ffffff' : 'rgba(0,0,0,0.35)'} strokeWidth={forcada ? 4 : 2} />
              <rect x="-26" y="-38" width="52" height="76" rx="6" fill="none" stroke="rgba(11,11,16,0.35)" strokeWidth="1.5" />
              <g transform={`rotate(${90 - a})`}>
                <Icone x={-15} y={-22} width={30} height={30} color="#0b0b10" strokeWidth={2.4} />
                <text y="24" textAnchor="middle" fontSize={mod.nome.length > 7 ? 8.5 : 12} fontWeight="800" fill="#0b0b10">
                  {mod.nome.toUpperCase()}
                </text>
              </g>
            </g>
          </motion.g>
        )
      })}
    </svg>
  )
}
