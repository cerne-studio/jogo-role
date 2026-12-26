export const mesa = n => Array.from({ length: n }, (_, i) => `j${i + 1}`)
// A decisão de cada formato, para qualquer tamanho de mesa.
export function pedir(tipo, n) {
  const ids = mesa(tipo === 'duelo' ? 2 : n), base = { proposito: tipo === 'duelo' ? 'duelo' : 'rodada', formato: tipo === 'duelo' ? 'duelo' : 'todos', participantes: ids }
  if (tipo === 'times') Object.assign(base, { formato: 'times', times: [ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2 === 1)] })
  if (tipo === 'solo') Object.assign(base, { formato: 'times', solo: 'j2', times: [['j2'], ids.filter(id => id !== 'j2')] })
  return { id: 'd9', tipo: 'minigame', dados: base }
}
