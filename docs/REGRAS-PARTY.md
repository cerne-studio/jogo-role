# Jogo de tabuleiro do rolê — regras (rascunho, falta seu ok)

Nome do jogo e do troféu: a definir. Aqui o prêmio se chama **troféu**. Números ficam num arquivo de dados, fáceis de mudar.

## Partida
- TV mostra o tabuleiro, celular é o controle. De 4 a 8 vagas, escolhidas na TV; bots completam. Quem entra escolhe o personagem no celular, sem repetir. Dá pra entrar ou sair no meio (bot assume).
- Ordem inicial: um minigame rápido. Todos começam com **10 moedas** no ponto de partida.
- **10 rodadas** (opção curta: 7).
- Rodada: cada um joga o dado (1 a 6), anda e resolve a casa. Depois vem um minigame.

## Mapas
- **Volta ao Brasil** (padrão): 55 casas, de Santos ao Sul. Três escolhas de caminho; a do Rio tem três saídas: Litoral, Sertão e Rota do Mar.
- **Santos**: 32 casas e uma bifurcação.
- O placar da TV e o celular mostram sempre quantas rodadas, em média, faltam para cada um chegar ao troféu. Na escolha, cada caminho tem letra, cor, o que há nele e a distância.

## Casas
| Casa | O que faz |
|---|---|
| Moeda | +3 moedas (+6 nas 3 últimas rodadas) |
| Perde | -3 moedas (nunca fica abaixo de 0) |
| Item | ganha 1 item sorteado |
| Evento da região | muda de nome em cada região; em Santos sorteia: maré (todos perdem 2), bonde (anda +3 casas), turistas (+5 moedas pra você) |
| Duelo | se quiser, escolhe um rival e aposta até 5 moedas num minigame 1 contra 1; empate devolve a aposta |

## Troféu
- Fica numa casa. Passou por ela com **14 moedas**, pode comprar (não é obrigado).
- No máximo 1 troféu por turno.
- Sem moeda suficiente: segue andando. Depois de uma compra, o troféu muda pra outra casa, longe de quem comprou.

## Itens (máximo 2 na mão; 1 por turno, antes de jogar o dado)
| Item | Efeito | Preço na lojinha |
|---|---|---|
| Dado duplo | joga 2 dados | 8 |
| Passe de bonde | vai até 4 casas antes do troféu | 14 |
| Mão leve | tira 5 moedas de um rival | 10 |
| Guarda-sol | protege da próxima perda | 6 |

A lojinha fica numa casa de passagem: passou, pode comprar 1 item.

- Mão cheia não ganha item nem compra.
- O guarda-sol vale para casa Perde, maré e mão leve; não cobre aposta de duelo.
- Quem cai num evento andando de bonde não dispara outro evento.

## Minigames
- 21 jogos sorteados, sem repetir na partida enquanto houver jogo novo. A cada 7 rodadas: 2 todos contra todos, 3 em equipes e 2 de 1 contra todos.
- Todos contra todos: 9 / 6 / 4 / 2 moedas (com 5 a 8 pessoas, 10 / 8 / 6 / 5 / 4 / 3 / 2 / 1). Empate: os empatados levam o prêmio da posição mais alta.
- 1 contra todos: quem joga sozinho leva 12 se vencer; se perder, cada um do grupo leva 6. Quem perde leva 2. A vez de ficar sozinho roda entre todos.
- Equipes (2 contra 2 até 4 contra 4): cada um do time vencedor leva 8, perdedores levam 2. Empate: 4 para cada.

## Final
- Antes da contagem, **4 bônus surpresa** diferentes (+1 troféu cada): 3 de acaso e 1 de habilidade. Só entra no sorteio categoria em que alguém pontuou; se faltar categoria num grupo, o outro completa.
  - Acaso: Pé na estrada (mais casas andadas), Ímã de surpresas (mais eventos caídos), Bolso furado (mais moedas perdidas), Mochila cheia (mais itens usados).
  - Habilidade: Rei dos minigames (mais minigames vencidos), Mão de ouro (mais moedas ganhas), Bom de briga (mais duelos vencidos), Quase lá (mais segundos lugares em minigames).
  - Empate no bônus: todos os empatados ganham.
- Vence quem tem mais troféus; desempata por moedas, depois minigames vencidos; persistindo, vitória dividida.

## Bots
Jogam pelas mesmas regras que as pessoas, sem trapaça.
