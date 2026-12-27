import { useEffect, useRef, useState } from 'react'

// Botão "segure para confirmar" pra ações destrutivas. A confirmação vem do
// setTimeout; a barra é só visual (funciona igual com prefers-reduced-motion).
export default function SegurarBotao({ onConfirm, children, duracao = 900, className = '', ...props }) {
  const [segurando, setSegurando] = useState(false)
  const timer = useRef(null)

  function cancelar() {
    clearTimeout(timer.current)
    timer.current = null
    setSegurando(false)
  }

  function iniciar() {
    if (timer.current) return
    setSegurando(true)
    timer.current = setTimeout(() => {
      cancelar()
      onConfirm()
    }, duracao)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  const teclaDeAcao = (e) => e.key === ' ' || e.key === 'Enter'

  return (
    <button
      type="button"
      {...props}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        // toque captura o ponteiro sozinho; soltar faz o pointerleave disparar se o dedo sair
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
        iniciar()
      }}
      onPointerUp={cancelar}
      onPointerLeave={cancelar}
      onPointerCancel={cancelar}
      onBlur={cancelar}
      onKeyDown={(e) => {
        if (!teclaDeAcao(e)) return
        e.preventDefault()
        if (!e.repeat) iniciar()
      }}
      onKeyUp={(e) => {
        if (!teclaDeAcao(e)) return
        e.preventDefault()
        cancelar()
      }}
      // detail 0 sem ponteiro/tecla = leitor de tela, que não consegue "segurar"
      onClick={(e) => e.detail === 0 && onConfirm()}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative touch-pan-y select-none overflow-hidden [-webkit-touch-callout:none] ${className}`}
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-left bg-black/35"
        style={{
          transform: `scaleX(${segurando ? 1 : 0})`,
          transition: `transform ${segurando ? duracao : 150}ms linear`,
        }}
      />
      <span className="relative">{children}</span>
    </button>
  )
}
