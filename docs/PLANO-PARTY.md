# Jogo de tabuleiro do rolê — plano de ação (23/12/2026)

Jogo de festa original (nome, personagens, fases e músicas nossos), tema Brasil, 3D feito por código, dentro do jogo-role. Mario Party e Lego Party entram só como referência de mecânica.

## Como funciona (proposta inicial)

- TV mostra o tabuleiro, celular é o controle. De 4 a 8 jogadores; bots completam.
- Ordem inicial decidida num minigame rápido.
- Rodada: cada um joga o dado, anda, resolve a casa. Depois que todos andam, vem um minigame (todos contra todos ou 2x2).
- Minigame dá moedas. Moedas compram o troféu (nome a definir) e itens. O troféu muda de lugar após a compra.
- Casas: ganha moeda, perde moeda, item, evento da região, duelo.
- Fim: cerca de 10 rodadas, bônus surpresa, ganha quem tem mais troféus (desempate por moedas).
- Santos abre o jogo: é a primeira região construída (orla e jardins, bonde, porto, Museu do Café). Depois entram outras regiões do Brasil.

## Passo a passo (do mais importante pro menos)

| # | O que fazer | Pronto quando |
|---|---|---|
| 0 | **Eu:** atualizar o jogo-role (o `main` local está sem o kart do João), criar branch, copiar este plano pra `jogo-role/docs`, rodar os testes e deixar o kart no ar. **Você:** jogar o kart na TV com celulares. Os passos 1 e 2 não esperam esse teste; o 4 espera | Testes passam e sabemos o que funciona e o que trava na TV |
| 1 | Fechar as regras em 1 página: casas, itens, preços, bônus, duração | Você leu e aprovou |
| 2 | Motor do tabuleiro sem gráfico, com testes e partidas simuladas entre bots | Partidas fecham sozinhas, com economia e duração razoáveis |
| 3 | Rede TV + celular, com reconexão no meio da partida e bot assumindo quem cair | Fechar o navegador e voltar não estraga a partida |
| 4 | **Protótipo feio e jogável:** um trecho de Santos, 1 minigame e o placar, em celulares reais | **Você joga e diz se é divertido. Só depois disso investimos em arte** |
| 5 | Personagens próprios com um esqueleto comum (parado, andar, pular, comemorar, perder) | 4 personagens animados no tabuleiro |
| 6 | Formato padrão de minigame e mais uns 4, variados, pelo menos 1 em dupla | 5 minigames jogáveis por humanos e bots |
| 7 | Tabuleiro Brasil completo, com eventos por região | Partida inteira do começo ao pódio |
| 8 | Som, música, cerimônia final e desempenho na TV | Roda liso na TV de verdade |
| 9 | Revisão, checagem de segurança e publicação | Você autoriza publicar |

Ideias de minigame (santistas primeiro): corrida de caranguejo na areia, desviar de navio no canal do porto, equilibrar a bandeja de café no bonde, pênalti de várzea na praia.

Opcional, em paralelo: melhorias no kart do João, só depois de combinar com ele.

## Notas técnicas

- **Rede:** `kart/rede/rede.js` serve de base, mas o nome do canal está fixo em `kart:` e o controle manda só um eixo mais botões. Precisa de prefixo configurável e segundo eixo, sem quebrar o kart. O João subiu código hoje: mudanças só aditivas, `npm run test:kart` verde.
- **Retomada:** o celular já guarda o próprio id. A TV vai precisar salvar o estado da partida pra sobreviver a um recarregamento.
- **3D:** o `Palco` do kart é preso a corrida e pista. O party ganha cena própria e reaproveita renderizador, calibração, materiais e `geo.js`. Uma câmera só, sem tela dividida.
- **Personagens:** os do kart são bonecos sentados segurando volante. A ferramenta de escultura (`escultura.js`) serve, o corpo que anda é novo.
- **Controle:** a pessoa olha pra TV, então um direcional e 1 ou 2 botões grandes. A tela do celular fica pra escolhas (item, caminho).
- **Santos:** usar lugares da cidade. Evitar escudo e nome do Santos FC e a cara de jogadores reais.
- **Pacotes de skills do GitHub:** [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) e [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills). Só li a descrição, nada instalado. Antes do passo 5 eu reviso o conteúdo de um e só instalo com seu ok.
- **Referências:** a pesquisa foi curta, baseada em resenhas e wiki, sem manual oficial. As regras acima são nossas, não cópia das deles.

Fontes: [LEGO Party (LEGO)](https://www.lego.com/en-us/games/lego-party), [resenha GameGrin](https://www.gamegrin.com/reviews/lego-party-review), [Super Mario Party Jamboree (MarioWiki)](https://www.mariowiki.com/Mario_Party_Jamboree), [Super Mario Party (MarioWiki)](https://www.mariowiki.com/Super_Mario_Party).
