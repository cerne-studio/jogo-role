import { memo } from 'react'
import { corTexto } from '../dados/garagem.js'
import { Mapa } from './Hud.jsx'

function HudGeral({ hud, corridaRef, liderId }) {
  const lider = hud.topo.find((k) => k.id === liderId) ?? hud.topo[0]
  return <div className="pointer-events-none absolute inset-0 select-none p-4 text-white" style={{ textShadow: '0 3px 0 rgba(0,0,0,.45), 0 0 12px rgba(0,0,0,.65)' }}>
    <div className="flex items-start justify-between gap-4">
      <div className="rounded-2xl bg-black/45 px-5 py-3 backdrop-blur-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-white/65">Líder</p>
        <p className="text-3xl font-black italic leading-none"><span className="rounded-lg px-2 py-1 not-italic text-xl" style={{ background: lider?.cor, color: corTexto(lider?.cor) }}>{lider?.nome ?? '—'}</span></p>
        <p className="mt-2 text-lg font-black">VOLTA {lider?.volta ?? 1}/{lider?.voltas ?? 1}</p>
      </div>
      <div className="rounded-2xl bg-black/45 p-2 backdrop-blur-sm"><Mapa corridaRef={corridaRef} tam={Math.min(260, Math.max(140, Math.round(window.innerHeight * .3)))} /></div>
    </div>
    <ol className="absolute bottom-4 left-4 grid w-[min(33rem,42vw)] grid-cols-2 gap-x-2 gap-y-1 rounded-2xl bg-black/45 p-3 text-sm font-bold backdrop-blur-sm">
      {hud.topo.slice(0, 12).map((k) => <li key={k.id} className={`flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 ${k.humano ? '' : 'opacity-75'}`} style={k.humano ? { background: `${k.cor}cc`, color: corTexto(k.cor), textShadow: 'none' } : undefined}><span className="w-5 text-right tabular-nums">{k.pos}</span><span className="h-2.5 w-2.5 rounded-full" style={{ background: k.cor }} /><span className="truncate">{k.nome}</span></li>)}
    </ol>
    {hud.contagem && <div key={hud.contagem} className="kart-conta absolute inset-0 flex items-center justify-center text-[210px] font-black italic">{hud.contagem}</div>}
  </div>
}
export default memo(HudGeral)
