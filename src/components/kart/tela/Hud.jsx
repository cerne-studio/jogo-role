import { memo, useEffect, useRef } from 'react'
import { ITENS } from '../motor/itens.js'
import { voltaIdx } from '../motor/pista.js'
import { QUADROS } from '../cena/Palco.js'
import { corTexto } from '../dados/garagem.js'
import IconeItem, { corItem } from './IconeItem.jsx'

const sombra = { textShadow: '0 3px 0 rgba(0,0,0,.35), 0 0 14px rgba(0,0,0,.55)' }
const tempoTxt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`

function Quadro({ h, caixa, pequeno, tempo }) {
  const [x, y, w, a] = caixa
  const e = pequeno ? 0.72 : 1
  return (
    <div className="absolute overflow-hidden" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${a * 100}%` }}>
      <div className="absolute inset-0 font-black italic text-white" style={sombra}>
        <div className="absolute left-0 top-0 h-full w-1.5" style={{ background: h.cor }} />
        <div className="absolute bottom-3 left-5 leading-none" style={{ fontSize: 92 * e }}>{h.pos}<span style={{ fontSize: 40 * e }}>º</span></div>
        <div className="absolute left-5 not-italic" style={{ fontSize: 15 * e, bottom: 104 * e }}>
          <span className="rounded-md px-2 py-0.5" style={{ background: h.cor, textShadow: 'none', color: corTexto(h.cor) }}>{h.nome}</span>
        </div>
        <div className="absolute bottom-5 right-5 text-right leading-none">
          <div style={{ fontSize: 34 * e }}>VOLTA {h.volta}<span style={{ fontSize: 22 * e, opacity: 0.8 }}>/{h.voltas}</span></div>
          {!pequeno && <div className="mt-1.5 text-lg not-italic tabular-nums opacity-90">{tempoTxt(Math.max(0, tempo))}</div>}
        </div>
        {h.corte && (
          <div className={`absolute left-1/2 top-3 -translate-x-1/2 rounded-lg px-3 py-1 not-italic ${h.pos <= h.corte ? 'bg-emerald-500' : 'animate-pulse bg-red-600'}`} style={{ fontSize: 17 * e, textShadow: 'none' }}>
            {h.pos <= h.corte ? `Passando · até ${h.corte}º` : `Em risco · passam ${h.corte}`}
          </div>
        )}
        {h.eliminado && !h.aviso && <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-lg bg-black/60 px-3 py-1 not-italic" style={{ fontSize: 16 * e }}>Assistindo · {h.vendo}</div>}
        {!h.eliminado && !h.chegou && (h.item || h.roleta) && (
          <div className="absolute left-1/2 -translate-x-1/2 rounded-3xl border-4 p-1" style={{ top: h.corte ? 52 : 14, borderColor: h.roleta ? '#fff' : corItem(h.item), background: `radial-gradient(circle at 50% 35%, ${h.roleta ? '#5b6680' : corItem(h.item)}88, rgba(10,12,22,.82) 75%)`, boxShadow: 'inset 0 3px 0 rgba(255,255,255,.35), 0 8px 18px rgba(0,0,0,.45)', transform: `translateX(-50%) scale(${e})`, transformOrigin: 'top' }}>
            <IconeItem key={h.roleta ? 'sorteio' : h.item} id={h.item} sorteando={h.roleta} className="h-[84px] w-[84px]" />
            {h.usos > 1 && !h.roleta && <span className="absolute -bottom-2 -right-2 rounded-full bg-white px-2 text-base not-italic text-black" style={{ textShadow: 'none' }}>{h.usos}</span>}
          </div>
        )}
        {h.aviso && <div key={h.aviso.k} className="kart-aviso absolute left-0 right-0 top-[34%] text-center" style={{ fontSize: (h.aviso.grande ? 72 : 46) * e, color: h.aviso.cor ?? '#fff' }}>{h.aviso.texto}</div>}
      </div>
    </div>
  )
}

export function Mapa({ corridaRef, tam }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current.getContext('2d'), dpr = 2
    ref.current.width = ref.current.height = tam * dpr
    let vivo = true, ultimo = null, fundo = null, tr = null
    const desenha = () => {
      if (!vivo) return
      setTimeout(desenha, 66)
      const r = corridaRef.current
      if (!r) return
      const p = r.pista
      if (p !== ultimo) {
        ultimo = p
        const xs = [Math.min(...p.x), Math.max(...p.x)], zs = [Math.min(...p.z), Math.max(...p.z)]
        const e = (tam * dpr - 34) / Math.max(xs[1] - xs[0], zs[1] - zs[0])
        tr = (x, z) => [tam * dpr / 2 - (x - (xs[0] + xs[1]) / 2) * e, tam * dpr / 2 - (z - (zs[0] + zs[1]) / 2) * e]
        fundo = new Path2D()
        for (let i = 0; i <= p.n; i += 3) { const k = voltaIdx(p, i); fundo[i ? 'lineTo' : 'moveTo'](...tr(p.x[k], p.z[k])) }
        fundo.closePath()
      }
      c.clearRect(0, 0, tam * dpr, tam * dpr)
      c.lineJoin = 'round'
      c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 17; c.stroke(fundo)
      c.strokeStyle = '#fff'; c.lineWidth = 9; c.stroke(fundo)
      for (const k of [...r.ordem].reverse().sort((a, b) => a.humano - b.humano)) {
        if (k.eliminado) continue
        const [x, y] = tr(k.x, k.z)
        c.beginPath(); c.arc(x, y, k.humano ? 13 : 6, 0, 7)
        c.fillStyle = k.humano ? k.cor : '#3a4152'; c.fill()
        c.lineWidth = k.humano ? 4 : 2; c.strokeStyle = '#fff'; c.stroke()
      }
    }
    desenha()
    return () => { vivo = false }
  }, [corridaRef, tam])
  return <canvas ref={ref} style={{ width: tam, height: tam }} />
}

function Hud({ hud, corridaRef, celular = false }) {
  if (celular) return (
    <div className="pointer-events-none absolute inset-0 select-none" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {hud.jogadores.map((h) => <div key={h.id} className="absolute inset-x-0 top-3 text-center font-black italic" style={sombra}>
        <p className="text-4xl leading-none">{h.pos}º <span className="text-xl">· VOLTA {h.volta}/{h.voltas}</span></p>
        {h.corte && <p className="mt-2 inline-block rounded-lg bg-black/55 px-3 py-1 text-sm not-italic">{h.pos <= h.corte ? `Passando · até ${h.corte}º` : `Em risco · passam ${h.corte}`}</p>}
        {h.aviso && <p className="kart-aviso mt-10 text-4xl" style={{ color: h.aviso.cor ?? '#fff' }}>{h.aviso.texto}</p>}
      </div>)}
      <div className="absolute right-2 top-2"><Mapa corridaRef={corridaRef} tam={84} /></div>
      {hud.contagem && <div key={hud.contagem} className="kart-conta absolute inset-0 flex items-center justify-center text-[96px] font-black italic text-white" style={sombra}>{hud.contagem}</div>}
    </div>
  )
  const n = hud.jogadores.length
  const q = QUADROS[n]
  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      {hud.jogadores.map((h, i) => <Quadro key={h.id} h={h} caixa={q[i]} pequeno={n > 2} tempo={hud.tempo} />)}
      {n > 1 && <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-black" />}
      {n > 2 && <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-black" />}
      {n === 3 ? (
        <div className="absolute bottom-0 right-0 flex h-1/2 w-1/2 items-center justify-center gap-6 bg-[#0d0f18] p-4">
          <Mapa corridaRef={corridaRef} tam={250} />
          <ol className="text-sm font-bold text-white">{hud.topo.map((k) => <li key={k.id} className="flex items-center gap-2 py-0.5"><span className="w-6 text-right tabular-nums text-white/60">{k.pos}</span><span className="h-3 w-3 rounded-full" style={{ background: k.cor }} /><span className={k.humano ? 'text-[#ffd23a]' : ''}>{k.nome}</span></li>)}</ol>
        </div>
      ) : (
        <div className={`absolute opacity-95 ${n === 1 ? 'right-4 top-4' : 'left-1/2 top-2 -translate-x-1/2'}`}><Mapa corridaRef={corridaRef} tam={n === 1 ? 190 : 150} /></div>
      )}
      {hud.contagem && <div key={hud.contagem} className="kart-conta absolute inset-0 flex items-center justify-center text-[210px] font-black italic text-white" style={sombra}>{hud.contagem}</div>}
    </div>
  )
}
export default memo(Hud)

// Monta o que cada quadro mostra a partir da corrida (chamado ~12x por segundo).
export function lerHud(c, avisos, soId) {
  const corte = c.corteAtual()
  const agora = performance.now()
  return {
    tempo: c.tempo,
    contagem: c.tempo < -3 ? null : c.tempo < 0 ? String(Math.ceil(-c.tempo)) : c.tempo < 0.9 ? 'JÁ!' : null,
    topo: c.ordem.slice(0, 12).map((k) => ({ id: k.id, pos: k.pos, nome: k.nome, cor: k.cor, humano: k.humano, volta: Math.max(1, Math.min(c.voltas, Math.floor(k.prog / c.pista.L) + 1)), voltas: c.voltas })),
    jogadores: c.humanos.filter((k) => !soId || k.id === soId).map((k) => ({
      id: k.id, nome: k.nome, cor: k.cor, pos: k.pos, volta: Math.max(1, Math.min(c.voltas, Math.floor(k.prog / c.pista.L) + 1)), voltas: c.voltas,
      item: k.item, nomeItem: ITENS[k.item]?.nome, usos: k.usos, roleta: k.roleta > 0, corte: k.eliminado || k.chegou || c.tempo < 8 ? null : corte,
      vendo: c.ordem.find((o) => !o.eliminado && !o.chegou)?.nome ?? c.ordem[0].nome,
      eliminado: !!k.eliminado, chegou: !!k.chegou, aviso: avisos[k.id]?.ate > agora ? avisos[k.id] : null,
    })),
  }
}
