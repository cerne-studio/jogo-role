// Classificação da partida: troféus (com bônus), depois moedas, depois minigames vencidos.
// Empate divide a posição e pula a seguinte (1, 1, 3, 4).
export function classificar(estado) {
  const linhas = estado.ordem.map(id => {
    const j = estado.jogadores[id]
    return { jogador: id, trofeus: j.trofeus + (j.trofeusBonus ?? 0), moedas: j.moedas, minigames: j.stats?.minigames ?? 0 }
  })
  const antes = (a, b) => b.trofeus - a.trofeus || b.moedas - a.moedas || b.minigames - a.minigames
  return linhas.sort(antes).map(l => ({ ...l, posicao: 1 + linhas.filter(o => antes(o, l) < 0).length }))
}
