import { memo, useEffect, useRef, useState } from 'react'
import { PalcoMinigames } from './minigames/PalcoMinigames.js'

// aoQuadro: ref com função chamada depois de cada desenho, para o que é HTML mas segue a cena
function PartyCena({ anfitriaoRef, aoQuadro }) {
  const caixa = useRef(null)
  const [semWebGL, setSemWebGL] = useState(false)

  useEffect(() => {
    const pai = caixa.current
    // canvas criado aqui: no remonte do StrictMode o contexto antigo já foi perdido
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
    pai.appendChild(canvas)
    let palco
    try { palco = new PalcoMinigames(canvas) } catch (erro) {
      console.warn('PartyCena sem WebGL:', erro)
      canvas.remove(); setSemWebGL(true)
      return undefined
    }
    const olheiro = new ResizeObserver(() => palco.ajustar(pai.clientWidth, pai.clientHeight))
    olheiro.observe(pai)
    palco.ajustar(pai.clientWidth, pai.clientHeight)
    let antes = performance.now(), pedido = requestAnimationFrame(function quadro(agora) {
      pedido = requestAnimationFrame(quadro)
      const dt = Math.min(100, Math.max(0, agora - antes)); antes = agora
      palco.quadro(anfitriaoRef.current, dt)
      aoQuadro?.current?.(palco)
    })
    return () => { cancelAnimationFrame(pedido); olheiro.disconnect(); palco.dispose(); canvas.remove() }
  }, [anfitriaoRef, aoQuadro])

  return (
    <div ref={caixa} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {semWebGL && <p style={{ padding: 24, textAlign: 'center' }}>Esta tela não consegue mostrar o 3D. A partida continua normalmente.</p>}
    </div>
  )
}

export default memo(PartyCena)
