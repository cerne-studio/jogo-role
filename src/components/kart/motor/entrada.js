// A entrada de rede é mantida inteira até aqui: isto impede que TV e celular
// arredondem o volante de maneiras diferentes.
export const BOTOES = { acel: 1, freio: 2, pulo: 4, item: 8, sacode: 16, auto: 32 }
export const FOTO_HZ = 15
export const FOTO_RESERVA_HZ = 4
export const ENTRADA_RESERVA_MS = 250
export const ENTRADA_RESERVA_MIN_MS = 200

export function lerEntrada(v = 0, b = 0) {
  v = Math.max(-100, Math.min(100, Math.round(Number(v) || 0)))
  b = Number(b) | 0
  return { volante: v / 100, acel: !!(b & BOTOES.acel), auto: !!(b & BOTOES.auto), freio: !!(b & BOTOES.freio), pulo: !!(b & BOTOES.pulo), item: !!(b & BOTOES.item), sacode: !!(b & BOTOES.sacode) }
}
