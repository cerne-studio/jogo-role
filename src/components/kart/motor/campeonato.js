// Pontos por colocação: do 4º pra baixo cai de 1 em 1 (o último sempre leva 1) e o pódio leva bônus.
// Com 24 karts: 30, 26, 23, 21, 20, 19 ... 2, 1.
export function pontosDaPosicao(pos, total) {
  const base = total + 1 - pos
  return base + (pos === 1 ? 6 : pos === 2 ? 3 : pos === 3 ? 1 : 0)
}

// tabela: { [id]: { pontos, posicoes: [] } }. Não muda a original.
export function somarCorrida(tabela, ordemIds) {
  const nova = {}
  ordemIds.forEach((id, i) => {
    const antes = tabela[id] ?? { pontos: 0, posicoes: [] }
    const ganhou = pontosDaPosicao(i + 1, ordemIds.length)
    nova[id] = { pontos: antes.pontos + ganhou, ganhou, posicoes: [...antes.posicoes, i + 1] }
  })
  return nova
}

// Desempate: mais vitórias, depois mais segundos lugares e assim por diante; por fim, melhor na última corrida.
export function classificar(tabela) {
  const total = Object.keys(tabela).length
  const conta = (t, pos) => t.posicoes.filter((p) => p === pos).length
  return Object.entries(tabela).map(([id, t]) => ({ id, ...t })).sort((a, b) => {
    if (b.pontos !== a.pontos) return b.pontos - a.pontos
    for (let pos = 1; pos <= total; pos++) {
      const dif = conta(b, pos) - conta(a, pos)
      if (dif) return dif
    }
    return a.posicoes.at(-1) - b.posicoes.at(-1)
  })
}
