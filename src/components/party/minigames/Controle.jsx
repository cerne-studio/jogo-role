import { useCallback, useEffect, useRef } from 'react'
import { jogoPara, listaNomes, nomeDe, nomeMinigame } from '../textos.js'
import { direcaoDe } from './base.js'

const SEM_GESTOS = { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }
const ALCANCE = 64 // px até o polegar puxar o centro junto
const FOLGA = 14
const REPASSE_MS = 50 // solta o que ficou esperando a vez na rede
const SETAS = [0, 90, 180, 270]

// Direcional + um botão. A pessoa olha para a TV, então as áreas são grandes e o dedo não precisa acertar nada.
// O desenho muda direto no DOM: nenhum toque espera o React.
export default function Controle({ mini, dados, assentos, eu, cor, procurando, aoComandar }) {
  const sozinho = !!dados?.solo && dados.solo === eu, jogo = jogoPara(mini.jogo, sozinho), comando = jogo.comando ?? (mini.jogo === 'paredao' ? 'lateral' : 'livre'), lateral = comando === 'lateral'
  const area = useRef(null), pino = useRef(null), comandar = useRef(aoComandar)
  const dedo = useRef(null), dir = useRef(0)
  comandar.current = aoComandar

  const soltar = useCallback(() => {
    dedo.current = null; dir.current = 0
    if (pino.current) pino.current.style.transform = 'translate(0px, 0px)'
    comandar.current(0)
  }, [])

  useEffect(() => {
    const escondeu = () => { if (document.visibilityState !== 'visible') soltar() }
    const repasse = setInterval(() => comandar.current(dir.current), REPASSE_MS)
    window.addEventListener('blur', soltar)
    document.addEventListener('visibilitychange', escondeu)
    return () => {
      clearInterval(repasse); window.removeEventListener('blur', soltar); document.removeEventListener('visibilitychange', escondeu)
      soltar()
    }
  }, [soltar])

  const mover = e => {
    const d = dedo.current
    if (!d || d.id !== e.pointerId) return
    let dx = e.clientX - d.x, dy = lateral ? 0 : e.clientY - d.y
    const longe = Math.hypot(dx, dy)
    // Passou do alcance: o centro vem atrás do polegar, e inverter o lado responde na hora.
    if (longe > ALCANCE) {
      const sobra = 1 - ALCANCE / longe
      d.x += dx * sobra; d.y += dy * sobra; dx -= dx * sobra; dy -= dy * sobra
    }
    pino.current.style.transform = `translate(${dx}px, ${dy}px)`
    const nova = direcaoDe(dx, dy, FOLGA)
    if (nova !== dir.current) { dir.current = nova; comandar.current(nova) }
  }
  const encostar = e => {
    e.preventDefault()
    if (dedo.current) return
    const r = area.current.getBoundingClientRect()
    dedo.current = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2 }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    mover(e)
  }
  const largar = e => { if (dedo.current?.id === e.pointerId) soltar() }
  const parceiros = (dados?.times?.[mini.time] || []).filter(id => id !== eu)
  const papel = sozinho ? 'Você contra todos' : dados?.solo ? `Todos contra ${nomeDe(dados.solo, assentos)}` : parceiros.length ? `Seu time: você e ${listaNomes(parceiros, assentos)}` : null

  return <main className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#101014] p-3 text-white" style={SEM_GESTOS} onContextMenu={e => e.preventDefault()}>
    {procurando}
    <header className="flex items-baseline justify-between gap-3 border-l-4 pl-3" style={{ borderColor: cor }}>
      <div className="min-w-0">
        <h1 className="truncate text-xl font-black">{nomeMinigame(dados, mini.jogo)}</h1>
        {papel && <p className="text-sm font-bold" style={{ color: cor }}>{papel}</p>}
        <p className="text-sm text-white/75">{jogo.dica}</p>
      </div>
      <p className="shrink-0 font-bold text-amber-300">{mini.fase === 'contagem' ? 'Prepare-se' : 'Valendo!'}</p>
    </header>
    <div className={`mt-3 grid min-h-0 flex-1 gap-3 ${comando === 'botao' ? 'grid-cols-1' : 'grid-cols-[3fr_2fr]'}`}>
      {comando !== 'botao' && <div ref={area} role="application" aria-label={lateral ? 'Direcional: esquerda e direita' : 'Direcional'}
        className="relative touch-none overflow-hidden rounded-3xl bg-white/10"
        onPointerDown={encostar} onPointerMove={mover} onPointerUp={largar} onPointerCancel={largar} onLostPointerCapture={largar}>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="relative grid h-48 w-48 place-items-center">
            {SETAS.filter(g => !lateral || g % 180).map(giro => <svg key={giro} viewBox="0 0 192 192" aria-hidden="true" className="absolute inset-0" style={{ transform: `rotate(${giro}deg)` }}>
              <path d="M96 8 L112 28 H80 Z" fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" opacity=".55" />
            </svg>)}
            <div ref={pino} className="h-20 w-20 rounded-full shadow-lg" style={{ background: cor }} />
          </div>
        </div>
      </div>}
      <button type="button" className="min-h-0 touch-none rounded-[2.5rem] bg-amber-300 text-3xl font-black text-black active:bg-white"
        onPointerDown={e => { e.preventDefault(); comandar.current(dir.current, true) }}>{jogo.botao}</button>
    </div>
  </main>
}
