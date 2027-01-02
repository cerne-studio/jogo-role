// A carta de cargo: moldura metálica na cor do cargo, emblema aceso e a marca da Cerne no verso.
import { Crosshair, Eye, HandCoins, Landmark, Shield } from 'lucide-react'
import marca from '../../assets/role/cerne.webp'
import { PAPEIS } from './motor.js'

const ICONES = { tesoureiro: Landmark, ladrao: HandCoins, matador: Crosshair, guarda: Shield, informante: Eye }
const malha = 'repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 14px),repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 14px)'

export function Icone({ papel, ...props }) {
  const I = ICONES[papel]
  return <I aria-hidden="true" {...props} />
}

// `mini`: só o emblema, para as cartas pequenas da mesa
export default function Carta({ papel, morta = false, comPoder = false, mini = false, className = 'w-36' }) {
  const p = PAPEIS[papel]
  const cor = p?.cor ?? '#5fd3ab'
  return (
    <span className={`block shrink-0 p-[3px] ${mini ? 'rounded-lg' : 'rounded-2xl'} ${morta ? 'opacity-45 grayscale' : ''} ${className}`} style={{ background: `linear-gradient(150deg,${cor},#fff 35%,${cor} 55%,#22303a)`, boxShadow: `0 10px 22px rgba(0,0,0,.6), 0 0 18px ${cor}44` }}>
      <span className={`relative flex aspect-[5/7] w-full flex-col items-center justify-center gap-2 overflow-hidden text-center ${mini ? 'rounded-[5px] px-0.5' : 'rounded-[13px] px-2'}`} style={{ background: `${malha},radial-gradient(circle at 50% 38%,${cor}55,transparent 62%),linear-gradient(160deg,#15212b,#090d13)` }}>
        {!p && (
          <>
            <img src={marca} alt="" className={mini ? 'w-4/5' : 'w-3/5'} />
            {!mini && <span className="text-[10px] font-black tracking-[0.35em] text-white">CERNE</span>}
          </>
        )}
        {p && (
          <>
            <span className={`flex aspect-square items-center justify-center rounded-full border ${mini ? 'w-full' : 'w-3/5'}`} style={{ borderColor: `${cor}88` }}>
              <Icone papel={papel} className="h-3/5 w-3/5" strokeWidth={1.6} style={{ color: cor, filter: `drop-shadow(0 0 8px ${cor})` }} />
            </span>
            {!mini && <span className="w-full rounded-lg border py-0.5 text-[11px] font-black uppercase leading-tight tracking-wide text-white" style={{ borderColor: cor, background: `${cor}2b` }}>{p.nome}</span>}
            {comPoder && <span className="text-[10px] font-semibold leading-tight text-white/75">{p.poder}</span>}
            {morta && !mini && <span className="absolute inset-x-0 top-1/3 -rotate-12 bg-danger py-0.5 text-xs font-black text-white">PERDIDA</span>}
          </>
        )}
      </span>
    </span>
  )
}
