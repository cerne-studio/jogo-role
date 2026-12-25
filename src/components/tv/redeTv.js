import { supabase } from '../../lib/supabase.js'

export const novoCodigoTv = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
export const novoIdConvite = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

export function abrirRedeTv(codigo, aoMensagem, aoConectar) {
  if (!supabase) return { enviar() {}, fechar() {} }
  const canal = supabase.channel(`tv:${codigo}`, { config: { broadcast: { self: false, ack: false } } })
  canal.on('broadcast', { event: 'm' }, ({ payload }) => aoMensagem(payload)).subscribe((status) => { if (status === 'SUBSCRIBED') aoConectar?.() })
  return { enviar: (payload) => canal.send({ type: 'broadcast', event: 'm', payload }), fechar: () => supabase.removeChannel(canal) }
}
