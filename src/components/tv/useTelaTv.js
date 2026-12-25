import { useEffect, useState } from 'react'

export default function useTelaTv({ aoSair, emJogo = false }) {
  const [visivel, setVisivel] = useState(true)
  const [cheia, setCheia] = useState(Boolean(document.fullscreenElement))
  const suportaCheia = Boolean(document.documentElement.requestFullscreen)

  useEffect(() => {
    let esconder
    const mostrar = () => { setVisivel(true); clearTimeout(esconder); esconder = setTimeout(() => setVisivel(false), 4000) }
    document.addEventListener('mousemove', mostrar)
    document.addEventListener('keydown', mostrar)
    mostrar()
    return () => { clearTimeout(esconder); document.removeEventListener('mousemove', mostrar); document.removeEventListener('keydown', mostrar) }
  }, [])
  useEffect(() => {
    const mudar = () => setCheia(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', mudar)
    return () => document.removeEventListener('fullscreenchange', mudar)
  }, [])
  useEffect(() => {
    let trava
    const pedir = async () => { try { trava = await navigator.wakeLock?.request('screen') } catch { /* opcional */ } }
    pedir()
    const visibilidade = () => { if (document.visibilityState === 'visible') pedir() }
    document.addEventListener('visibilitychange', visibilidade)
    return () => { document.removeEventListener('visibilitychange', visibilidade); trava?.release?.().catch(() => {}) }
  }, [])
  const sair = () => { if (!emJogo || window.confirm('Sair da tela da TV?')) aoSair() }
  const telaCheia = () => { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); else document.documentElement.requestFullscreen?.().catch(() => {}) }
  return { visivel, cheia, suportaCheia, sair, telaCheia }
}
