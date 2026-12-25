import { memo, useEffect, useRef } from 'react'
import { CenaPodio } from './CenaPodio.js'

// Monta escondido enquanto a TV revela os bônus e só começa a desenhar quando `visivel`.
// `aoVaga` recebe a largura de um degrau na tela, em px, para a legenda cair embaixo de cada um.
function Podio({ ranking, visivel, aoVaga }) {
  const caixa = useRef(null), mostrar = useRef(visivel)
  useEffect(() => { mostrar.current = visivel }, [visivel])

  useEffect(() => {
    const pai = caixa.current, canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
    pai.appendChild(canvas)
    let cena, pedido = 0
    try { cena = new CenaPodio(canvas, ranking, { calmo: window.matchMedia('(prefers-reduced-motion: reduce)').matches, aoVaga }) } catch (erro) {
      console.warn('Pódio sem WebGL:', erro)
      canvas.remove()
      return undefined
    }
    const ajustar = () => cena.ajustar(pai.clientWidth, pai.clientHeight)
    const olheiro = new ResizeObserver(ajustar)
    olheiro.observe(pai); ajustar()
    let antes = 0
    const quadro = agora => {
      pedido = requestAnimationFrame(quadro)
      const dt = antes ? Math.min(100, Math.max(0, agora - antes)) : 0
      antes = agora
      if (mostrar.current) cena.quadro(dt)
    }
    cena.preparar().then(pronto => { if (pronto) pedido = requestAnimationFrame(quadro) }).catch(erro => console.warn('Pódio não montou:', erro))
    return () => { cancelAnimationFrame(pedido); olheiro.disconnect(); cena.dispose(); canvas.remove() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- o ranking final não muda depois de montado

  return <div ref={caixa} aria-hidden="true" className="absolute inset-0" style={{ background: '#2a8fe0', visibility: visivel ? 'visible' : 'hidden' }} />
}

export default memo(Podio, (a, b) => a.visivel === b.visivel)
