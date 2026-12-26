// Onde cada um fica no pódio. Conta pura, sem three (roda no node --test).
export const LARGURA = 2.5
const ALTURA = { 1: 2.7, 2: 1.9, 3: 1.25, 4: 0.7 } // o 4º também tem degrau, só que baixo
const ALTURA_CHEIA = { 1: 3.2, 2: 2.6, 3: 2.1, 4: 1.7, 5: 1.4, 6: 1.15, 7: .95, 8: .8 }
const FILA = { 1: [0], 2: [1, 0], 3: [1, 0, 2], 4: [1, 0, 2, 3] } // da esquerda para a direita, por índice no ranking

// Quem empata divide a posição e, por isso, a mesma altura. Quatro empatados: todos no topo.
export function lugares(ranking) {
  const n = ranking.length, altura = n > 4 ? ALTURA_CHEIA : ALTURA, indices = ranking.map((_, i) => i)
  // com mais de quatro, uma pirâmide: campeão no meio e o resto alternando os lados
  const fila = FILA[n] ?? [...indices.filter(i => i % 2).reverse(), ...indices.filter(i => i % 2 === 0)]
  return fila.map((indice, vaga) => {
    const { jogador, posicao } = ranking[indice]
    return { jogador, posicao, altura: altura[posicao], x: (vaga - (fila.length - 1) / 2) * LARGURA }
  })
}
