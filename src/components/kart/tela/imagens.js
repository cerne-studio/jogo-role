// Retratos renderizados a partir dos próprios modelos 3D do jogo.
const arq = import.meta.glob('../../../assets/kart/*.webp', { eager: true, import: 'default' })
const pega = (n) => arq[`../../../assets/kart/${n}.webp`]
export const retratoPiloto = (id) => pega(`piloto-${id}`)
export const retratoItem = (id) => pega(`item-${id}`)
export const retratoKart = (id) => pega(`kart-${id}`)
