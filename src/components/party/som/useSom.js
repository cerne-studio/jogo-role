import { useCallback, useEffect, useRef, useState } from 'react'
import { memoriaNova, novidades } from './novidades.js'
import { Som } from './som.js'

const CHAVE = 'jogo-role:party:mudo'
const lerMudo = () => { try { return localStorage.getItem(CHAVE) === '1' } catch { return false } }

// Liga a trilha à sala: olha o anfitrião 20 vezes por segundo e toca o que mudou.
export function useSom(anfitriaoRef) {
  const som = useRef(null), [mudo, setMudo] = useState(lerMudo), [travado, setTravado] = useState(true)
  useEffect(() => {
    const s = som.current = new Som(), memoria = memoriaNova(), soltar = () => s.ligar()
    s.mudo(lerMudo())
    const timer = setInterval(() => {
      setTravado(s.travado)
      const host = anfitriaoRef.current
      if (!host || !s.a) return
      if (host.pausada && host.fase !== 'lobby') { s.tocar(null); return }
      const { tema, pressa, sons } = novidades(host, memoria)
      s.tocar(tema); s.apressar(pressa)
      for (const [nome, n] of sons) s.efeito(nome, n)
    }, 50)
    for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, soltar)
    return () => { clearInterval(timer); for (const e of ['pointerdown', 'keydown']) window.removeEventListener(e, soltar); s.fechar(); som.current = null }
  }, [anfitriaoRef])
  const alternar = useCallback(() => {
    const travada = som.current?.travado, novo = travada ? false : !mudo // primeiro toque só libera o som
    som.current?.ligar(); som.current?.mudo(novo); setMudo(novo)
    try { localStorage.setItem(CHAVE, novo ? '1' : '0') } catch { /* sem armazenamento */ }
  }, [mudo])
  return { ligado: !mudo && !travado, alternar }
}
