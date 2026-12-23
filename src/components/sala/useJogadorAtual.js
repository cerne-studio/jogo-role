import { useEffect, useState } from 'react'
import { ensureAnonSession, observarAuth, temSupabase } from '../../lib/supabase.js'

export default function useJogadorAtual() {
  const [userId, setUserId] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let cancelado = false

    if (!temSupabase) {
      setCarregando(false)
      setErro('Supabase não configurado (faltam as variáveis VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).')
      return
    }

    ensureAnonSession()
      .then((user) => {
        if (!cancelado) {
          setErro('')
          setUserId(user?.id ?? null)
        }
      })
      .catch((e) => {
        if (!cancelado) setErro(e.message)
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })

    const parar = observarAuth((user, evento) => {
      if (cancelado) return
      setUserId(user?.id ?? null)
      setErro('')
      setCarregando(!user)
      if (evento === 'SIGNED_OUT') {
        ensureAnonSession()
          .then((anonimo) => { if (!cancelado) { setErro(''); setUserId(anonimo?.id ?? null); setCarregando(false) } })
          .catch((e) => { if (!cancelado) setErro(e.message) })
      }
    })

    return () => {
      cancelado = true
      parar()
    }
  }, [])

  return { userId, carregando, erro }
}
