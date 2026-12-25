import { useEffect } from 'react'
import { Maximize, Minimize, RefreshCw, LogOut } from 'lucide-react'
import useTelaTv from './useTelaTv.js'

export default function TvPalco({ children, emJogo, onSair, onTrocarCodigo, className = '' }) {
  const tela = useTelaTv({ aoSair: onSair, emJogo })
  useEffect(() => {
    const ajustar = () => { document.documentElement.style.fontSize = `${Math.min(window.innerWidth / 120, window.innerHeight / 67.5)}px` }
    ajustar(); window.addEventListener('resize', ajustar)
    return () => { window.removeEventListener('resize', ajustar); document.documentElement.style.fontSize = '' }
  }, [])
  // controle remoto: setas movem o foco para o elemento mais próximo naquela direção
  useEffect(() => {
    const navegar = (e) => {
      const eixo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!eixo || (eixo[0] && document.activeElement?.tagName === 'INPUT')) return
      const todos = [...document.querySelectorAll('main button:not([disabled]), main input')]
      if (!todos.length) return
      e.preventDefault()
      const atual = todos.includes(document.activeElement) ? document.activeElement : null
      if (!atual) { todos[0].focus(); return }
      const centro = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
      const [x, y] = centro(atual)
      const alvo = todos
        .filter((el) => el !== atual)
        .map((el) => { const [a, b] = centro(el); const frente = (a - x) * eixo[0] + (b - y) * eixo[1]; const lado = Math.abs((a - x) * eixo[1]) + Math.abs((b - y) * eixo[0]); return { el, frente, custo: frente + lado * 2 } })
        .filter((c) => c.frente > 1)
        .sort((a, b) => a.custo - b.custo)[0]
      alvo?.el.focus()
    }
    window.addEventListener('keydown', navegar)
    return () => window.removeEventListener('keydown', navegar)
  }, [])
  const controles = tela.visivel ? 'opacity-100' : 'pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100'
  return <main className={`relative flex h-[100dvh] overflow-hidden bg-canvas text-primary ${className}`}>
    {children}
    <nav className={`absolute right-4 top-4 z-20 flex gap-2 transition-opacity ${controles}`} aria-label="Controles da TV">
      {tela.suportaCheia && <button onClick={tela.telaCheia} className="rounded-lg bg-black/45 px-3 py-2 text-3xl focus:outline-none focus:ring-2 focus:ring-accent">{tela.cheia ? <Minimize className="inline h-8 w-8" /> : <Maximize className="inline h-8 w-8" />} Tela cheia</button>}
      {onTrocarCodigo && <button onClick={onTrocarCodigo} className="rounded-lg bg-black/45 px-3 py-2 text-3xl focus:outline-none focus:ring-2 focus:ring-accent"><RefreshCw className="inline h-8 w-8" /> Trocar código</button>}
      <button onClick={tela.sair} className="rounded-lg bg-black/45 px-3 py-2 text-3xl focus:outline-none focus:ring-2 focus:ring-accent"><LogOut className="inline h-8 w-8" /> Sair</button>
    </nav>
  </main>
}
