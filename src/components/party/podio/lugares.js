// Onde cada um fica no pódio. Conta pura, sem three (roda no node --test).
export const LARGURA = 2.5
const ALTURA = { 1: 2.7, 2: 1.9, 3: 1.25, 4: 0.7 } // o 4º também tem degrau, só que baixo
const FILA = { 1: [0], 2: [1, 0], 3: [1, 0, 2], 4: [1, 0, 2, 3] } // da esquerda para a direita, por índice no ranking

// Quem empata divide a posição e, por isso, a mesma altura. Quatro empatados: todos no topo.
export function lugares(ranking) {
  const fila = FILA[ranking.length] ?? ranking.map((_, i) => i)
  return fila.map((indice, vaga) => {
    const { jogador, posicao } = ranking[indice]
    return { jogador, posicao, altura: ALTURA[posicao] ?? ALTURA[4], x: (vaga - (fila.length - 1) / 2) * LARGURA }
  })
}
