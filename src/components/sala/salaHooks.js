import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

// Ganchos compartilhados dos jogos online novos (Palpite, Impostor...). Mesmo desenho do HINT: o relógio é o do
// servidor, qualquer celular avança o prazo (a função do banco é idempotente) e o host pode ser substituído.

// Relógio alinhado com o do servidor + chama `avancarFn` (rpc idempotente) quando o prazo da fase vence.
export function useRelogioSala(salaId, estado, avancarFn, ativo = true) {
  const offset = useRef(0)
  const [restante, setRestante] = useState(null)

  useEffect(() => {
    let cancelado = false
    const t0 = Date.now()
    supabase.rpc('respostas_agora').then(({ data }) => {
      if (cancelado || !data) return
      offset.current = new Date(data).getTime() - (Date.now() + t0) / 2
    })
    return () => {
      cancelado = true
    }
  }, [salaId])

  const fim = estado?.fim ? new Date(estado.fim).getTime() : null
  const fase = estado?.fase
  const marca = `${estado?.n ?? estado?.rodada ?? ''}`

  useEffect(() => {
    if (!ativo || !fim || fase === 'fim') {
      setRestante(null)
      return
    }
    let ultimo = 0
    const tick = () => {
      const r = Math.max(0, Math.ceil((fim - (Date.now() + offset.current)) / 1000))
      setRestante(r)
      if (r === 0 && Date.now() - ultimo > 2000) {
        ultimo = Date.now()
        supabase.rpc(avancarFn, { p_sala_id: salaId }).then(() => {})
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [fim, fase, marca, salaId, ativo, avancarFn])

  return { restante, offset }
}

// Batimento a cada 15 s (é por ele que os outros sabem se o host ainda está na sala).
export function usePresencaSala(salaId) {
  useEffect(() => {
    if (!salaId) return
    const ping = () => supabase.rpc('sala_ping', { p_sala_id: salaId }).then(() => {})
    ping()
    const id = setInterval(ping, 15000)
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') ping()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [salaId])
}

// true quando o host está sem sinal há mais de 45 s (qualquer jogador da sala pode assumir)
export function useHostAusenteSala(salaId, souHost) {
  const [ausente, setAusente] = useState(false)
  useEffect(() => {
    if (!salaId || souHost) {
      setAusente(false)
      return
    }
    let cancelado = false
    const checar = async () => {
      const { data } = await supabase.rpc('sala_host_ausente', { p_sala_id: salaId })
      if (!cancelado) setAusente(data === true)
    }
    checar()
    const id = setInterval(checar, 10000)
    return () => {
      cancelado = true
      clearInterval(id)
    }
  }, [salaId, souHost])
  return ausente
}
