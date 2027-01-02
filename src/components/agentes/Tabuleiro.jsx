// As 25 palavras. `chave` (só o chefe tem) pinta o que ainda está fechado.
import { motion } from 'motion/react'
import { CORES } from './comum.js'

export default function Tabuleiro({ jogo, chave, aoTocar, marcada, grande = false }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" style={{ perspective: 900 }}>
      {jogo.palavras.map((palavra, i) => {
        const aberta = jogo.abertas[i]
        const cor = aberta || jogo.fase === 'fim' ? jogo.chave[i] : null
        const espia = !cor && chave ? chave[i] : null
        const claro = cor === 'neutro'
        return (
          <motion.button
            key={`${palavra}-${i}`}
            type="button"
            disabled={!aoTocar || aberta}
            onClick={() => aoTocar?.(i)}
            initial={false}
            animate={{ rotateX: aberta ? 360 : 0 }}
            transition={{ duration: 0.6 }}
            className={`relative flex items-center justify-center overflow-hidden rounded-lg border px-0.5 text-center font-display font-extrabold leading-tight shadow-md ${grande ? 'h-[14vh] text-[2.3vh]' : 'h-14 text-[11px]'} ${marcada === i ? 'ring-4 ring-accent' : ''}`}
            style={{
              background: cor ? CORES[cor] : espia ? `${CORES[espia]}${espia === 'sabotador' ? '' : '55'}` : 'linear-gradient(160deg,#20303c,#0f171f)',
              borderColor: espia ? (espia === 'sabotador' ? '#fff' : CORES[espia]) : 'rgba(255,255,255,.14)',
              color: claro ? '#17131f' : '#fff',
              opacity: aberta && chave ? 0.5 : 1,
            }}
          >
            {espia === 'sabotador' && <span className="absolute right-1 top-0.5 text-[10px]">☠</span>}
            <span className="break-all">{palavra}</span>
          </motion.button>
        )
      })}
    </div>
  )
}
