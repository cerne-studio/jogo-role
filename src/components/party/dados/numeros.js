// Todos os números ajustáveis do Party ficam aqui. A etapa de calibração altera só este arquivo.
export const NUMEROS = {
  moedasIniciais: 10, custoTrofeu: 14, distanciaTrofeu: 12,
  dadoMin: 1, dadoMax: 6, bondePassos: 3, passeAntesTrofeu: 4,
  ganhoMoeda: 3, ganhoMoedaFinal: 6, perdaMoeda: 3, perdaMare: 2, ganhoTuristas: 5,
  maoLeve: 5, apostaMaxima: 5, maoMaxima: 2,
  precos: { dadoDuplo: 8, passeBonde: 14, maoLeve: 10, guardaSol: 6 },
  itens: ['dadoDuplo', 'passeBonde', 'maoLeve', 'guardaSol'],
  pesosItens: { dadoDuplo: 1, passeBonde: 1, maoLeve: 1, guardaSol: 1 },
  pesosEvento: { mare: 1, bonde: 1, turistas: 1 },
  // Formatos saem de um saco embaralhado: em 7 rodadas aparecem todos, na proporção abaixo.
  sacoFormatos: ['todos', 'times', 'solo', 'todos', 'times', 'solo', 'times'],
  premiosTodos: [9, 6, 4, 2], premiosMuitos: [10, 8, 6, 5, 4, 3, 2, 1], premioTimes: [8, 2], premioTimesEmpate: 4,
  premioSolo: { sozinho: 12, grupo: 6, derrota: 2 },
  minJogadores: 4, maxJogadores: 8, bonusFinais: 4,
  reservaBot: 4, segundos: { turno: 5, dado: 3, passo: .6, efeito: 3, bonus: 4, escolha: 6, minigame: 75, duelo: 35, abertura: 45, final: 60 },
  tetoPassos: 500, alvos: { vitoria: [22, 28], trofeus10: [4, 8], trofeus7: [3, 6], semTrofeu: 2, lider: [40, 60], forte: [35, 50], minutos10: [20, 35], minutos7: [14, 25] },
}
