import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

// A TV só LÊ: pergunta ao servidor (a cada 1,5 s) o mesmo estado público que os celulares recebem.
// Sem login, sem realtime, sem entrar na sala. Devolve o estado e um relógio alinhado com o do servidor.
export default function useTvSala(codigo) {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const offset = useRef(0)

  useEffect(() => {
    let cancelado = false
    async function buscar() {
      const t0 = Date.now()
      const { data, error } = await supabase.rpc('tv_estado', { p_codigo: codigo })
      if (cancelado) return
      if (error) {
        setErro(error.message.includes('nao encontrada') ? 'Sala não encontrada. Confira o código.' : 'Sem conexão... tentando de novo')
        return
      }
      setErro('')
      offset.current = new Date(data.agora).getTime() - (Date.now() + t0) / 2
      setDados((atual) => (atual && atual.atualizada_em === data.atualizada_em && atual.status === data.status ? { ...atual, jogadores: data.jogadores } : data))
    }
    buscar()
    const id = setInterval(buscar, 1500)
    return () => {
      cancelado = true
      clearInterval(id)
    }
  }, [codigo])

  return { dados, erro, offset }
}

// segundos que faltam pra `fim` (ISO), segundo o relógio do servidor
export function useSegundos(fim, offset) {
  const [s, setS] = useState(null)
  useEffect(() => {
    if (!fim) {
      setS(null)
      return
    }
    const alvo = new Date(fim).getTime()
    const tick = () => setS(Math.max(0, Math.ceil((alvo - (Date.now() + (offset?.current ?? 0))) / 1000)))
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [fim, offset])
  return s
}
