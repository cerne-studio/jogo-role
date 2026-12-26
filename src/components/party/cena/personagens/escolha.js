import { ELENCO } from './elenco.js'

// Quem é o personagem de cada assento. A sala define; cena, pódio e retratos só perguntam. Sem three.
const PADRAO = Object.fromEntries(ELENCO.slice(0, 8).map((p, i) => [`j${i + 1}`, p.id]))
let atual = PADRAO
const ouvintes = new Set()
export const personagemDe = id => atual[id] ?? PADRAO[id]
export const ouvirElenco = f => { ouvintes.add(f); return () => ouvintes.delete(f) }
export function definirElenco(novo) {
  const proximo = { ...PADRAO, ...novo }
  if (Object.keys(proximo).every(id => proximo[id] === atual[id])) return
  atual = proximo; ouvintes.forEach(f => f())
}

// Distribui sem repetir: vale o pedido de cada um, por ordem de assento; quem não pediu fica com o dele ou com um livre.
export function distribuir(ids, pedidos = {}) {
  const usados = new Set(), r = {}
  for (const id of ids) if (ELENCO.some(p => p.id === pedidos[id]) && !usados.has(pedidos[id])) usados.add(r[id] = pedidos[id])
  for (const id of ids) if (!r[id]) usados.add(r[id] = !usados.has(PADRAO[id]) ? PADRAO[id] : ELENCO.find(p => !usados.has(p.id)).id)
  return r
}
