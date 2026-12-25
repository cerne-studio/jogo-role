import { useEffect, useRef } from 'react'
import { nomeDe } from '../textos.js'
import { Moeda, Trofeu } from './icones.jsx'
import { quantasVoam, vooDaMoeda } from './ganhos.js'

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const elastico = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2 ** (-9 * k) * Math.sin((k * 9 - .75) * (2 * Math.PI / 3)))
const ALTURA = 'clamp(64px, 14vh, 180px)', PECAS = 10
const letra = (cor, contorno) => ({ fontWeight: 900, lineHeight: 1, color: cor, WebkitTextStroke: `.14em ${contorno}`, paintOrder: 'stroke fill', textShadow: '0 .07em 0 rgba(0,0,0,.35)', fontVariantNumeric: 'tabular-nums' })
const solto = { position: 'absolute', left: 0, top: 0, willChange: 'transform', opacity: 0 }

// Número grande sobre o personagem e moedas voando até o placar. O React só troca o conteúdo;
// a posição vem de cada quadro da cena (aoQuadro), no relógio da própria apresentação.
export default function Ganhos({ aoQuadro, quadro, restam, assentos }) {
  const caixa = useRef(null), selo = useRef(null), conta = useRef(null), raios = useRef(null), pecas = useRef([])
  const ganho = quadro?.tipo === 'trofeuComprado' || (quadro?.tipo === 'moedas' && quadro.delta) ? quadro : null
  const trofeu = ganho?.tipo === 'trofeuComprado', soma = trofeu || ganho?.delta > 0
  const atual = useRef(null)
  atual.current = { ganho, trofeu, soma, restam }

  useEffect(() => {
    const visto = { n: null, desde: 0 }
    const por = (el, x, y, resto, opacidade) => { if (el) { el.style.transform = `translate(${x}px, ${y}px) ${resto}`; el.style.opacity = opacidade } }
    aoQuadro.current = palco => {
      const area = caixa.current?.getBoundingClientRect()
      if (!area?.width) return
      const { ganho: ev, trofeu: ehTrofeu, soma: sobe, restam: falta } = atual.current
      const lugar = id => {
        const p = palco.naTela(id) ?? { x: .5, y: .42 }
        return { x: limitar(p.x, .1, .9) * area.width, y: limitar(p.y + .035, .24, .8) * area.height }
      }
      if (falta) {
        const agora = performance.now()
        if (visto.n !== falta.n) { visto.n = falta.n; visto.desde = agora }
        const p = lugar(falta.jogador)
        por(conta.current, p.x, p.y, `translate(-50%, -100%) scale(${1 + .45 * (1 - limitar((agora - visto.desde) / 220)) ** 2})`, 1)
      } else { visto.n = null; por(conta.current, 0, 0, '', 0) }

      const t = ev ? palco.t - ev.inicio : -1, dura = ev ? ev.fim - ev.inicio : 0
      if (t < 0 || t >= dura) {
        por(selo.current, 0, 0, '', 0)
        for (const el of pecas.current) por(el, 0, 0, '', 0)
        return
      }
      const p = lugar(ev.jogador), sai = limitar((t - dura + 350) / 350)
      const treme = sobe ? 0 : Math.sin(t / 28) * 9 * limitar(1 - t / 600)
      por(selo.current, p.x + treme, p.y - (sobe ? 26 : -8) * limitar(t / dura) - sai * 50, `translate(-50%, -100%) scale(${elastico((t - 120) / 520) * (1 - sai * .4)})`, 1 - sai)
      if (raios.current) raios.current.style.transform = `translate(-50%, -50%) rotate(${t / 28}deg)`

      const alvo = document.querySelector(`[data-placar="${ev.jogador}:${ehTrofeu ? 'trofeu' : 'moedas'}"]`)?.getBoundingClientRect()
      const placar = alvo && { x: alvo.left - area.left + Math.min(12, alvo.width / 2), y: alvo.top - area.top + alvo.height / 2 }
      const n = ehTrofeu ? 1 : quantasVoam(ev.delta)
      pecas.current.forEach((el, i) => {
        if (!placar || i >= n) return por(el, 0, 0, '', 0)
        if (sobe) { // sai em leque do personagem, faz curva e encolhe ao chegar
          const k = vooDaMoeda(i, t)
          if (k <= 0 || k >= 1) return por(el, 0, 0, '', 0)
          const e = k * k * (3 - 2 * k), de = { x: p.x + (i % 5 - 2) * 20, y: p.y + 30 }, meio = { x: (de.x + placar.x) / 2, y: Math.min(de.y, placar.y) - 40 - (i % 3) * 30 }
          const x = (1 - e) ** 2 * de.x + 2 * e * (1 - e) * meio.x + e * e * placar.x, y = (1 - e) ** 2 * de.y + 2 * e * (1 - e) * meio.y + e * e * placar.y
          return por(el, x, y, `translate(-50%, -50%) rotate(${k * 360}deg) scale(${1.15 - .6 * e})`, limitar(k * 8))
        }
        // perda: pula para fora do placar e cai
        const u = (t - 250 - i * 90) / 900
        if (u <= 0 || u >= 1) return por(el, 0, 0, '', 0)
        return por(el, placar.x + (50 + (i % 4) * 26) * u, placar.y + (-150 * u + 330 * u * u), `translate(-50%, -50%) rotate(${u * 300}deg) scale(.7)`, limitar((1 - u) * 3))
      })
    }
    return () => { aoQuadro.current = null }
  }, [aoQuadro])

  return <div ref={caixa} aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 20, overflow: 'hidden', pointerEvents: 'none' }}>
    <div ref={conta} style={{ ...solto, fontSize: `calc(${ALTURA} * .8)`, ...letra('#ffffff', '#17324a') }}>{restam?.n}</div>
    <div ref={selo} style={{ ...solto, fontSize: ALTURA, whiteSpace: 'nowrap', textAlign: 'center' }}>
      {soma && <div ref={raios} style={{ position: 'absolute', left: '50%', top: '55%', width: '2.7em', height: '2.7em', borderRadius: '50%', background: 'repeating-conic-gradient(rgba(255,222,89,.75) 0 12deg, transparent 12deg 30deg)', WebkitMaskImage: 'radial-gradient(circle, #000 25%, transparent 68%)', maskImage: 'radial-gradient(circle, #000 25%, transparent 68%)' }} />}
      {ganho && <>
        <div style={{ position: 'relative', fontSize: '.24em', ...letra('#ffffff', '#17324a') }}>{nomeDe(ganho.jogador, assentos)}</div>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '.1em', ...letra(soma ? '#ffd83d' : '#ff5a4d', soma ? '#6b3500' : '#4a0a10') }}>
          <span>{trofeu ? '+1' : `${soma ? '+' : '−'}${Math.abs(ganho.delta)}`}</span>
          <span style={{ fontSize: '.72em', display: 'inline-flex' }}>{trofeu ? <Trofeu /> : <Moeda />}</span>
        </div>
      </>}
    </div>
    {Array.from({ length: PECAS }, (_, i) => <div key={i} ref={el => { pecas.current[i] = el }} style={{ ...solto, fontSize: trofeu ? 72 : 40, lineHeight: 1 }}>{trofeu ? <Trofeu /> : <Moeda />}</div>)}
  </div>
}
