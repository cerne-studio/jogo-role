# Changelog

Registro de alterações. Mais recente no topo.

## Formato
```
## AAAA-MM-DD — [Claude/Codex]
- O que mudou (1-3 linhas diretas)
```

---

## 2027-01-02 — Claude
- Draft FC: a roleta de letras virou **leilão** (`draft/DraftLeilao.jsx`, `leilaoUtils.js`): 100 moedas, 11 titulares + 4 reservas, lances em turnos de 10 s; sozinho vira mercado (compra ou passa). Com 8 pessoas passa de 1 hora.
- Precisa da `db/050_draft_leilao.sql`; scripts `bots-draft`/`e2e-*` adaptados (não executados).

## 2027-01-02 — Claude
- Jogo novo: Golpe (blefe com cargos secretos, 3 a 8, TV ou só celulares), com bots, tutorial narrado e capa. O ranking dele precisa do db/049.
- Mímica: palavras em 3 níveis (Fácil, Médio, Difícil), sem frases. Vale já no modo um celular; no online, depois do db/048.
- Jogo novo: Agentes Secretos (dois times, 25 palavras, chefe dá a dica), na TV ou só nos celulares, com tutorial narrado e capa. O ranking dele precisa do db/047.
- Mar de Mentiras no celular: marujos em retrato no lobby e na mesa; carta com plaqueta do nome no lugar da letra de ponta-cabeça.
- Mar de Mentiras: baralho redesenhado (tecnológico e premium, com a marca da Cerne).
- Mar de Mentiras: voo das cartas maior e mais longo no celular, inclusive com "reduzir animações" ligado.
- HINT: tabuleiro com peões, roda redesenhada (toca na carta), desafio sorteado nas cartas de falar. db/047 (pendente no Supabase): regras oficiais, cartas mais difíceis, Papelitos até 10.
- Capas de Brasil Party, Nitro Rumble e Mar de Mentiras refeitas no padrão das outras; logo da Cerne animado na do Mar de Mentiras.
- Mar de Mentiras no celular: mesa vista de cima, zoom na sua vez e cartas saindo da mão e virando até a mesa.
- "Como jogar" em todos os jogos: texto antes de começar e vídeo animado com narração em português (também nos convites por QR e nos lobbies).
- Capas ilustradas novas para Mar de Mentiras, Brasil Party e Nitro Rumble.
- Baralho do Mar de Mentiras com a marca da Cerne (verso e selo na frente).
- Mar de Mentiras ganhou bots (mesa com bot não vale para o ranking).
- Regra no projeto e teste no deploy: jogo sem capa ou sem tutorial não publica.

## 2027-01-02 — Claude
- Jogo novo **Mar de Mentiras** (blefe com roleta no porão de um navio): TV em 3D + celulares, ou só celulares; 2 a 8 jogadores.
- **Regra do projeto:** todo jogo vale para o competitivo (`CLAUDE.md`/`AGENTS.md` + `npm run test:competitivo`, que trava o deploy).
- Draft FC, Nitro Rumble, Brasil Party e Mar de Mentiras ligados ao ranking. **Falta aplicar `db/046_competitivo_todos.sql`** no SQL Editor; até lá funcionam, mas não contam.

## 2026-12-29 — Claude
- **Controle de PS5 no computador da TV (Nitro Rumble e Brasil Party)**: até 4 controles no kart (tela dividida) e até 8 no Party, sem celular. Ligar por cabo ou Bluetooth, abrir o jogo como TV no Chrome ou Edge, ✕ entra e OPTIONS começa. Kart: analógico vira, R2/✕ acelera, L2/□ freia, R1 pula/drift, L1/○ item, △ sacode. Party: decisões aparecem num menu na TV (▲▼ e ✕), minigames no analógico + ✕. Controle que desliga vira bot até religar. Celular e teclado continuam funcionando junto
- Arquivos: `src/components/controle/gamepad.js`, `src/components/party/{controles.js,controles.test.js,PartyTv.jsx}`, `src/components/kart/KartTv.jsx`

## 2026-12-26 — Claude
- Brasil Party, mapa **Volta ao Brasil** (`dados/brasil.js`, `cena/cenario/{brasil,chaoBrasil,montador}.js`): 55 casas em 3D, saída de três caminhos no Rio, eventos com o visual de cada região. `brasil-pecas.js` é gerado de `docs/REGIOES.md` por `scripts/gerar-brasil-party.mjs`. Santos segue disponível no lobby.
- De 4 a 8 jogadores, 18 minigames novos (21 no sorteio), mais equipes e 1 contra todos. Personagem escolhido no celular, sem repetir.
- Câmera abre no mapa na hora de escolher e fecha em quem joga o dado. Caminhos com letra, cor e distância iguais na TV e no celular; o placar mostra quantas rodadas faltam até o troféu.
- Trilha e efeitos originais sintetizados (`som/`), com música diferente a cada minigame e botão de som na TV. Celulares falam direto com a TV por WebRTC, com o Supabase de reserva.

## 2026-12-23 — Claude (9)
- Nitro Rumble, controle no celular: a tela não gira mais no meio da corrida (`Deitado` fixa o lado na largada e desfaz o giro do aparelho; toques e sensor usam esse lado fixo).
- Botões mais pra dentro da tela e sem o aviso de como largar.

## 2026-12-23 — Claude (8)
- Nitro Rumble: bots com hierarquia fixa por sessão (`elenco` em `partida.js`, 6 h sem jogar sorteia outra) e `posto` esperado em cada corrida; Médio e Difícil mais fortes; teste em `hierarquia.test.js`.
- Gráfico (`Palco.calibrar`/`regular`): PC forte ganha sombra com 3 e 4 jogadores e resolução cheia; depois de um engasgo a resolução volta a subir.
- Depois de descongelar há 1,5 s sem levar golpe; depois de rodar, 2,4 s (era 1,8).

## 2026-12-23 — Claude (7)
- Nitro Rumble: as 6 pistas refeitas, mais estreitas e com 15 a 22 curvas; bots freiam antes da curva. Um atalho escondido por pista (`montarAtalho`), com placa de turbo dentro.
- 16 itens em 3D (7 novos: gigante, jato, ímã, tornado, gelo, chiclete, grave), sorteio por colocação em `PESOS`, caixa volta em 0,9 s, chama do turbo em 3D.
- Largada com turbo (segurar a partir do "2") ou motor afogado; motores mais encorpados e música que muda na última volta.

## 2026-12-23 — Claude (6)
- **Nitro Rumble — elenco completo**: os 7 pilotos e 5 karts que faltavam refeitos com escultura por código, mais 4 pilotos novos (Coral, Duke, Bandit e Hoot), 12 no total. Bots usam os mesmos modelos, com macacão e acessório em 12 combinações de cor; o elenco reveza antes de repetir
- Desempenho: cada modelo tem versão cheia (perto da câmera) e leve (longe), quem ninguém vê não é desenhado, dados da frota enviados uma vez por quadro, modelos reaproveitados entre corridas. Aviso "Montando os karts…" ao abrir a TV
- Arquivos: `cena/{pilotos,karts}.js` (substituem `cena/modelos.js`), `cena/{escultura,frota,material,geo,Palco}.js`, `dados/garagem.js`

## 2026-12-23 — Claude (5)
- **Nitro Rumble — visual**: materiais de verdade na frota (pintura brilhante, cromado, borracha) com reflexo do céu, asfalto com relevo, marcas de pneu e tinta gasta, chão com textura, luz menos tingida, clarão no drift e chama no turbo
- Piloto Blaze e kart Roadster refeitos com escultura por código (`cena/escultura.js`: formas que se fundem numa malha só). Os outros 7 pilotos e 5 karts seguem no modelo antigo até aprovação. Com 3 ou 4 telas entram malhas mais leves e asfalto sem relevo

## 2026-12-23 — Claude (4)
- **Nitro Rumble — manobra na rampa**: sacudir ou apertar pulo até ~0,45 s antes de decolar agora vale; pulinho em cima da rampa decola; sacudida bem mais sensível (e funciona em aparelho que só informa aceleração com gravidade); o celular vibra quando a manobra entra. No iPhone os sensores são pedidos no mesmo toque

## 2026-12-23 — Claude (3)
- **Nitro Rumble (novo jogo, TV + celular)**: corrida de kart 3D original, 1 a 4 jogadores em tela dividida contra bots (até 24 na pista). A TV roda a corrida e o celular vira controle pelo QR: vira inclinando o aparelho ou por joystick na tela, com acelerar, pulo/drift, item e freio/ré; sacudir no ar faz a manobra
- 6 pistas, 8 pilotos, 6 karts com atributos, 9 itens, 50 a 200cc, bots Fácil/Médio/Difícil. Modos: Campeonato (com 24 karts: 30, 26, 23, 21… 1, desempate por vitórias, pódio 3D), Eliminação (5 voltas: passam 16, 12, 8, 4) e Corrida única. Drift carrega 3 níveis de turbo; manobra na rampa também dá turbo
- Celular fala direto com a TV (WebRTC); o Supabase Realtime só apresenta os dois e serve de reserva. **Não precisa de SQL**. Modelos, pistas, sons e música são gerados por código (nada de arquivo de terceiros); dependência nova: `three`
- Testes: `npm run test:kart`. Pra testar com celular sem publicar: `npm run dev:celular` (HTTPS na rede local, exigido pelo sensor)
- Arquivos: `src/components/kart/**`, `src/assets/kart/`, `src/App.jsx`, `src/components/Home.jsx`, `vite.config.js`

## 2026-12-23 — Claude (2)
- Histórico ganhou as abas **Números** (freguês, carrasco, dupla favorita, dupla que mais ganha) e **Ranking** geral (1 ponto por partida, +3 por vitória, só quem tem conta). Começa do zero; `db/042`, aplicada em produção e publicada em 23/12

## 2026-12-23 — Claude
- **Online, cada um no seu celular**: Mímica, Tabu, Papelitos, Resistência, Quem Sou Eu e Jogo da Nota (os modos de passar o celular continuam). Motor de rodadas em `db/034` a `db/041`, **ainda não aplicadas**
- **Sorteios**: quem entra primeiro não abre sempre; simulação de 200 partidas com 5 pessoas distribui impostor, quem começa e líder de forma equilibrada. Palavra usada não repete na sala
- **Manada**: resposta parecida vale (singular/plural, erro de digitação, sinônimos) e o host revisa os grupos antes de revelar
- **Mais conteúdo**: Mímica 714, Tabu 310, Quem Sou Eu 507, Jogo da Nota 125
- Corrigido: no site publicado, Impostor/Palpite "passando o celular" abria a versão online

## 2026-12-22 — Claude (2)
- Conta opcional (e-mail e senha) e tela de histórico das partidas online; `db/033_historico.sql` escrita, **ainda não aplicada**
- Espaço para anúncio desligado por padrão (`VITE_ADS_SLOTS`) na Home e no lobby (fora P.D.F e Respostas) e aviso de privacidade na Home e na Conta

## 2026-12-22 — Claude
- Keep-alive do Supabase (`.github/workflows/keepalive.yml`): leitura leve a cada 6 h para o plano grátis não pausar o banco. Não é backup nem garantia; o GitHub desativa o agendamento após ~60 dias sem atividade no repositório

## 2026-11-28 — Claude (2)
- **Palpite e Impostor agora também "cada um no seu celular"** (os modos de passar o celular continuam como estavam; na Home cada jogo aparece nas duas seções)
- **Palpite online**: host escolhe 5/10/15/20 perguntas e 30–90 s; cada um digita o palpite no próprio celular, trancado no servidor até todos enviarem ou o tempo acabar; revelação com resposta certa, diferença de cada um e placar (em cheio 2, mais perto 1); host pode pular a revelação; nova partida no mesmo grupo. A resposta certa nunca sai antes da revelação
- **Impostor online**: papel e palavra só no celular de cada um (escondidos até tocar em "Ver meu papel", dá pra rever na conversa); 1–4 impostores (sempre menos que a metade), conversa de 1/2/3/5 min (abre a votação antes se mais da metade pedir), **votação secreta de verdade** (antes era autodeclarada), e o impostor pego tem 30 s pra chutar a palavra e virar o jogo; pontos: impostores 2, inocentes 1, +1 por votar certo; revelação mostra palavra, impostores e quem votou em quem. Corrige os problemas da revisão (resultado autodeclarado, sem chute do impostor, papel que some em 12 s)
- **Servidor** (`db/031_palpite_impostor.sql`, `db/032_seed_palpite_impostor.sql`, já aplicados): 261 perguntas e 248 pares de palavras (tirei 5 perguntas duvidosas e 1 par fraco); `sala_ping`/`sala_assumir_host` genéricos (o host sumir não trava mais o jogo); qualquer celular avança os prazos. TV: ranking e pergunta/fase no `?tv=`
- Testes: `db/tests/palpite-impostor-sql.sql` (35/35, partidas completas, segredos, prazos, host ausente) + partidas reais na interface (Palpite e Impostor, com jogadores virtuais)
- Arquivos: `src/components/palpite/PalpiteOnline.jsx`, `src/components/impostor/ImpostorOnline.jsx`, `src/components/sala/{salaHooks.js,SalaUi.jsx}`, `scripts/gerar-seed-palpite-impostor.mjs`

## 2026-11-28 — Claude
- **Revisão geral (5 revisores + simulação de caos)**: relatório resumido na conversa. Corrigido: o HINT não abria a carta do responsável depois de jogar em 2 salas (`hint_privado` agora filtrado por sala); toques simultâneos no HINT; voltar do celular no meio da partida agora pergunta antes; zoom liberado; código de outro jogo é recusado; lobby não limpa a tela quando a rede falha; sessão anônima se recupera de falha offline
- **Segurança (`db/029_hardening_revisao.sql`, já aplicada)**: quem não fez login não executa mais função de jogo (dava pra iniciar sala alheia do Respostas); `salas`, `sala_jogadores` e `fd_escolhas` só são lidas por quem está na sala; funções internas fechadas; nome até 24 letras; limite de jogadores por jogo (HINT/The Mind/Manada 12, Draft 8, P.D.F/Respostas 20); `sair_sala` (sair do lobby de verdade) e `expulsar_jogador` (host, botão no lobby, expulso não volta); Manada e The Mind só aceitam ação de quem é da sala; quadro do HINT não aceita operações com campos extras; Draft limita tamanho do campeonato; salas paradas há 2 dias são apagadas (pg_cron). Testes: `db/tests/hardening-sql.sql` (14/14), `db/tests/hint-sql.sql` (33/33), `db/tests/hint-caos.sql` (36 usuários virtuais, 3 partidas completas, 0 vazamentos), `scripts/e2e-hint.mjs` e `e2e-respostas.mjs` ok
- **Modo TV (opcional)**: no lobby de qualquer jogo online, "Mostrar na TV" mostra QR e link `?tv=CODIGO`. A TV não entra na sala, não faz login e só lê o estado público (`db/030_tv.sql`: `tv_estado`, `tv_tracos`). Mostra lobby grande com os jogadores, placar e relógio; no HINT mostra roda, placar, carta, relógio, resultado e o quadro de desenho ao vivo; nos outros jogos mostra o resumo e o ranking. Escala sozinho pra qualquer tamanho de tela
- Arquivos: `db/029`, `db/030`, `db/tests/`, `src/components/tv/`, `src/components/sala/{SalaLobby,useSala,sairDaSala}`, `src/lib/urlPublica.js`, `src/App.jsx`

## 2026-11-09 — Claude (2)
- **Capas do HINT e do Respostas sem Perguntas**: mesmo estilo das outras (fundo facetado de uma cor, formas chapadas, faíscas amarelas), 768x512 `.webp`. HINT: roda de 5 setores com os ícones das 4 modalidades e lâmpada no miolo (âmbar). Respostas: cartão com palavras reveladas/escondidas e balão com "?" (ciano). Aparecem na Home e no topo das telas de sala dos dois jogos
- Arquivos: `src/assets/role/capa-hint.webp`, `capa-respostas.webp`, `src/assets/role/index.js`, `scripts/gerar-capas-hint-respostas.mjs` (gera as duas; precisa de `npm i --no-save sharp`), `HintGame.jsx`, `RespostasGame.jsx`

## 2026-11-09 — Claude
- **HINT (novo jogo, cada um no seu celular, 4 a 12 jogadores)**: duas equipes, roda de 5 setores com 3 cartas que gira a cada turno (setores 1 e 3 dão +1, carta que chega no setor 4 é obrigatória), 4 modalidades (Falar, Desenhar, Mímica, Cantarolar), 5 respostas + 1 proibida por carta, cronômetro do servidor (60/90/120 s), pontuação (+1 acerto, -2 se disser a proibida, palpite do adversário em 15 s: +1 pendente, +2 proibida, -1 errado), reta final (adversário escolhe a carta; obrigatória tem prioridade), vitória na meta (10/15/20/30) com desempate por turnos extras, regras configuráveis, "Nova partida" no mesmo grupo
- **Quadro de desenho multijogador**: o desenhista manda traços em lote (coordenadas 0..1), todo mundo da sala vê em tempo real (realtime avisa, busca incremental traz, polling a cada 1,5 s garante) e quem recarrega a página reconstrói o quadro do servidor
- **Privacidade no servidor**: a carta completa só existe na tabela `hint_privado` (RLS: só o responsável lê); o estado público da sala só tem tema e modalidade; as respostas só viram públicas no resultado do turno. Pontos são calculados só nas funções do banco. O host não é ponto único de falha: qualquer celular avança prazos e, sem batimento do host há 45 s, qualquer jogador assume o comando
- **200 cartas originais** (50 por modalidade) em `db/data/hint-cartas.txt`; `node scripts/gerar-seed-hint.mjs` valida e gera `db/028_seed_hint.sql`
- **Precisa aplicar no SQL Editor do Supabase, nesta ordem**: `db/027_hint.sql` e depois `db/028_seed_hint.sql` (já aplicados no projeto de produção). Testes: `node --env-file=.env scripts/e2e-hint.mjs` (67 checagens com 6 sessões, inclui realtime do quadro e reconexão) e `db/tests/hint-sql.sql` (33 checagens de prazos, obrigatória, reta final, empates, host ausente). `scripts/bots-hint.mjs CODIGO` põe bots numa sala pra testar a interface
- Arquivos: `src/components/hint/`, `db/027_hint.sql`, `db/028_seed_hint.sql`, `db/data/hint-cartas.txt`, `db/tests/hint-sql.sql`, `scripts/{gerar-seed-hint,e2e-hint,bots-hint}.mjs`, `src/App.jsx`, `src/components/Home.jsx` (só o registro; nenhum outro jogo foi alterado)

## 2026-11-05 — Claude (2)
- **Respostas sem Perguntas**: ligado ao nosso Supabase (migrations `db/024`–`026` aplicadas) e banco de perguntas ampliado de 206 pra **421** (+215): todas as categorias ganharam perguntas novas, o nível difícil foi de 13 pra ~94 (antes quase não havia o que sortear) e entrou a categoria **Rolê 18+** (bebida, sexo, vícios, festa). O 18+ fica **fora de "Todas"** (`db/026_respostas_18mais.sql`) e só entra se o host marcar a categoria; o lobby avisa. Perguntas escritas sem a resposta vazando no texto e sem repetir resposta do banco anterior
- Arquivos: `db/data/respostas-banco.txt`, `db/025_seed_respostas.sql` (regerado), `db/026_respostas_18mais.sql`, `src/components/respostas/RespostasConfig.jsx`

## 2026-11-05 — Claude
- **Respostas sem Perguntas (novo jogo, cada um no seu celular)**: a pergunta é secreta; todos veem só a quantidade de palavras e, a cada turno, o jogador da vez revela uma palavra e tenta responder (uma tentativa por turno). Cada palavra escondida vale 1 ponto: quem acerta leva o que sobrou, sem pontos negativos. Se todas forem reveladas, "Ninguém pontuou". Host escolhe 5/10/15/20/outro de perguntas, 15–60 s de resposta e categorias; ordem sorteada e a pergunta seguinte começa por quem vem depois do último turno; 15 s pra escolher palavra (senão revela uma aleatória); reconecta sozinho; no fim, ranking com empate dividindo a vitória e "Nova partida" com os mesmos jogadores
- Segredo no servidor: a pergunta e a resposta ficam em tabelas sem policy e só a palavra sorteada sai por vez; resposta errada só aparece pros outros no fim da pergunta. Validação no servidor (caixa, acento, pontuação, artigo, variações cadastradas e erro de 1 letra só em nomes longos; "Brasil e Argentina" não vale). Banco com 206 perguntas novas em 13 categorias (62% fáceis, 31% médias, 6% difíceis), todas escritas pra esconder o assunto até revelar várias palavras
- **Precisa aplicar no SQL Editor do Supabase, nesta ordem**: `db/024_respostas.sql` e depois `db/025_seed_respostas.sql` (o seed é gerado por `node scripts/gerar-seed-respostas.mjs` a partir de `db/data/respostas-banco.txt`; pra adicionar pergunta é só acrescentar linha lá e rodar de novo). Teste: `node scripts/e2e-respostas.mjs`
- Arquivos: `src/components/respostas/`, `db/024`, `db/025`, `db/data/respostas-banco.txt`, `scripts/{gerar-seed-respostas,e2e-respostas}.mjs`, `src/App.jsx`, `src/components/Home.jsx`

## 2026-10-21 — Claude (6)
- **Capas dos outros 8 jogos (pacote role-assets-v2)**: P.D.F, A Resistência, Tabu, Papelitos, Quem Sou Eu, Jogo da Nota, Palpite e Carreira NBA agora têm capa na Home (todos os 13 jogos têm). A tela de escolher jogadores dos jogos "passa de mão em mão", a sala da P.D.F e a tela inicial da Carreira NBA mostram a capa em faixa, com o corte ajustado por jogo (`FOCOS` em `src/assets/role/index.js`)

## 2026-10-21 — Claude (5)
- **Draft FC — escudos**: todo time do campeonato tem escudo (forma, padrão, símbolo, duas cores e sigla). Os humanos montam o próprio na tela de formação e na de "Times prontos" (forma, padrão, símbolo, cores e sigla) ou tocam em **Sortear**; os bots recebem um escudo gerado a partir do clube, sempre o mesmo em todo celular. Aparece no sorteio dos grupos, tabelas, chaveamento, resumos, campeão e no placar da partida; as peças do campo usam as cores dos escudos (se forem parecidas, o time B troca). `db/023` valida e guarda o escudo (`fd_definir_escudo`) e o leva pro time no campeonato
- Prompts pro ChatGPT gerar as capas dos 8 jogos que faltam: `referencias/prompts-capas-restantes.md` (fora do repo)

## 2026-10-21 — Claude (4)
- **Artes do Rolê (pacote role-assets-v1)**: logo vetorial na Home, banner verde do Draft FC (texto à esquerda, arte à direita), capas do Impostor, Efeito Manada, The Mind e Mímica nos cartões da Home. Os outros jogos ganharam um bloco na cor própria com o ícone grande, na mesma proporção. Capas também nas telas de sala (Manada, The Mind, Draft FC), na configuração da Mímica e na entrada do Draft FC; o personagem do Impostor aparece na revelação e na configuração, e a vaca na vitória do Efeito Manada
- Paleta nova do pacote: fundo `#101114`, superfície `#1b1d22`, texto `#f4f2ed`, primária `#ffba38`
- Imagens recomprimidas em WebP (de ~1,5 MB cada pra 12–24 KB) em `src/assets/role/`; novo `core/CapaJogo.jsx`

## 2026-10-21 — Claude (3)
- **P.D.F**: carta preta com cara de carta (marca d'água P.D.F), cartas brancas entram em cascata e sobem quando escolhidas, placar com barra de progresso até a meta, revelação do resultado em sequência com coroa e confete pro vencedor, pódio e confete no fim
- **A Resistência**: trilha das 5 missões (verde = sucesso, vermelho = sabotada, âmbar = a da vez), contador de propostas rejeitadas, lista de jogadores com avatar e coroa do líder, aviso quando a missão precisa de 2 sabotagens, cartas de voto viradas uma a uma no resultado, fim com a lista de quem era leal ou traidor. Sorteio de traidores com embaralhamento justo
- **Carreira NBA**: tela inicial nova (recursos, mosaico dos 30 times, carreira salva em destaque), escudos próprios no lugar dos logos do CDN da NBA (que falhavam em silêncio e deixavam círculos brancos vazios), texto do emblema sempre legível, e a temporada universitária agora mostra o cartão do jogador
- Novo `core/Confete.jsx`

## 2026-10-21 — Claude (2)
- **Salas multiplayer (todos os jogos de sala)**: a tela agora se atualiza sozinha a cada 3 s e quando a aba volta a ficar visível, além do realtime. Antes, se o realtime caísse em silêncio o jogador ficava preso em "Abrindo a próxima rodada..." até recarregar (pego no Draft FC, modo Por liga)
- Home: tirado o selo "Novo" do Draft FC

## 2026-10-21 — Claude
- **Draft FC**: tempo de escolha de 7 s para **30 s** (a rodada fecha assim que todos escolhem). `db/021`
- **Home nova**: Draft FC em destaque, jogos separados em "cada um no seu celular", "um celular, passa de mão em mão" e "solo", cartões com cor própria. Site carrega só o jogo que for usado (de 1 MB pra 280 KB na Home) e o botão voltar do celular volta pra Home
- **Bug do texto invisível corrigido**: a cor `base` do Tailwind colidia com `text-base` e deixava textos quase pretos em vários botões (ex.: "Esconder e passar"). Renomeada pra `canvas`
- **Jogos antigos**: Impostor (categoria visível, quem começa, cronômetro opcional, 250 pares de palavras), Mímica (30 palavras por rodada até o tempo acabar, 294 palavras, corrigido estado travado quando o tempo estoura), Tabu (botão "falou proibida" tira 1 ponto), Quem Sou Eu (não repete personagem na volta seguinte, 200 personagens), Jogo da Nota (agora tem tema e escala 0–10, 61 temas), Palpite e Jogo da Nota (tempo esgotado não vale mais como palpite "0"/"5"), Papelitos e Tabu (embaralhamento justo). Nomes repetidos na lista de jogadores são recusados e o app lembra a última turma
- **Efeito Manada**: 25 → 182 perguntas. `db/022`

## 2026-10-20 — Claude
- **Draft FC (novo jogo, solo ou com amigos)**: monte um time de futebol sorteando uma letra por rodada (11 rodadas, 7 s por escolha), cada jogador deve ter uma palavra do nome começando com a letra e jogar na posição da vaga. Jogador pego por um humano fica travado pros outros ("Pego por X"), disputa dá +3 s ao perdedor e tempo esgotado escolhe o melhor disponível. 7 formações, tática escolhida depois do draft
- **Campeonato de 8, 16 ou 20 times**: grupos + mata-mata com bots de clubes reais (Fácil/Normal/Difícil), partida ao vivo em campo de futebol de botão com passes, câmera lenta nos gols, faltas, cartões por agressividade, VAR, pênaltis, estatísticas por jogador e premiação final (artilheiro, garçom, melhor jogador/goleiro, seleção)
- **Modos**: Histórico (FIFA 15–23 + 87 lendas), Atual (EA FC 26) e Por liga. Dados dos jogadores ficam no Supabase sem leitura direta pelo cliente
- Arquivos: `src/components/futebol/**`, `db/014`–`020`, `scripts/{e2e-draft,e2e-torneio,bots-draft,montar-*}.mjs`. Testes: `npm run test:futebol`

## 2026-10-06 — Claude
- **Carreira NBA — modo rápido**: novo passo "Como você quer jogar?" na criação. No modo rápido não tem treino, eventos, status nem gastos: o técnico treina por você, o draft é declarado quando faz sentido (obrigatório aos 22), contratos e volta do exterior são automáticos (aceita a melhor proposta) e playoffs não param em tela. Sobram 2 a 3 toques por ano (temporada, prêmios se houver, resumo) e o botão **Simular até a aposentadoria** no resumo do ano
- **Carreira NBA — dificuldade**: escolha Fácil (padrão) ou Normal. Fácil começa com atributos e potencial maiores, evolui um pouco mais e o corte de contrato é mais brando. No simulador: Fácil termina com ~32% All-Star, 16% Superestrela e ~18% Hall da Fama; Normal segue como antes (pico médio de overall ~73 contra ~77 no Fácil)
- Arquivos: `src/components/nba/{NbaSetup,NbaCarreira,NbaTelasTemporada}.jsx`, `src/nba/engine/{estado,jogador,contrato,carreira}.js`, `scripts/sim-nba.mjs` (agora aceita a dificuldade)

## 2026-10-02 — Claude (6)
- **Carreira NBA — modo computador**: em tela larga (≥1024px) o jogo ganha uma coluna fixa à esquerda com o cartão do jogador (clicável pras habilidades), nível da carreira, patrimônio (abre gastos e equipe) e as barras de status, e a ação principal fica numa coluna mais larga à direita. No celular continua igual, com o botão Status
- **Carreira NBA — treino**: toda temporada começa com a tela de treino. O técnico recomenda um foco com base na posição e no espaço de evolução de cada atributo; técnico que confia em você acerta mais, técnico desconfiado dá palpite. Treinar um atributo dá +1 na virada do ano (+2 se seguir o técnico e ele confiar), custa um pouco de desgaste e seguir a recomendação sobe a confiança dele. Também dá pra descansar (desgaste −10)
- **Carreira NBA — níveis e dificuldade**: carreira mais generosa (atributos iniciais e potencial maiores, corte de contrato menos duro, moral alta e técnico confiante ajudam a evoluir). Novos níveis: Aspirante, Role player, Bom jogador, All-Star, Superestrela, Hall da Fama, Lenda da NBA e Entre os maiores de todos os tempos. No simulador cerca de 29% ficam em Role player, 28% em Bom jogador, 19% All-Star, 9% Superestrela, 8% Hall da Fama, 3% Lenda e 1% no topo. Fama e imagem entram na nota de legado, então as escolhas pesam no nível final. Barra de progresso do nível aparece durante a carreira, e a tela final mostra a escada de níveis e as escolhas que mais marcaram
- Arquivos: `src/nba/engine/{treino,legado,jogador,contrato,carreira,temporada}.js`, `src/components/nba/{NbaTreino,LateralJogador,PainelJogador,NbaCarreira}.jsx`

## 2026-10-02 — Claude (5)
- **Carreira NBA**: tocar no cartão do jogador abre a tela de **habilidades** (bola de 3, arremesso de média, finalização, lance livre, ball handling, passe, visão de jogo, defesa de perímetro e de garrafão, roubo de bola, toco, rebote, velocidade, força, salto e QI), com pontos fortes, pontos a melhorar, nota por grupo e a variação desde a temporada passada. Derivadas dos 6 atributos base, da posição e da altura, com um "jeito" fixo por jogador
- **Carreira NBA**: escolhas dos eventos deixaram de ter resposta óbvia. `equilibrio.js` mede o valor de cada opção e cobra um custo da melhor (e dá um alento à pior); a vantagem mediana da melhor escolha caiu e quase nenhum evento tem opção dominante (`scripts/audita-escolhas.mjs`)
- **Carreira NBA**: a manchete do resumo do ano agora vem da decisão que mais pesou na temporada (com a manchete de desempenho logo abaixo), e o resumo lista as escolhas feitas no ano
- Arquivos: `src/nba/engine/{habilidades,pesos,manchetes,eventos,temporada}.js`, `src/nba/data/equilibrio.js`, `src/components/nba/HabilidadesFolha.jsx`

## 2026-10-02 — Claude (4)
- **Carreira NBA**: botão **Status** em toda tela abre um painel com barras de moral, fama, técnico, vestiário, imagem e desgaste, a variação desde o começo da temporada e o efeito real de cada uma na simulação (moral mexe no overall em quadra, vestiário na força do time, técnico nos minutos, fama no valor de contrato, imagem nos patrocínios, desgaste no risco de lesão). As barras também aparecem no resumo do ano
- **Carreira NBA**: aba **Dinheiro** com o que o patrimônio compra: equipe pessoal cobrada todo ano (preparador, nutricionista, equipe médica, psicólogo, agente, assessoria de imagem), gastos da temporada (férias, doação, treino individual de um atributo, investimento com risco) e academia em casa. Conforto financeiro: patrimônio abaixo de US$ 0,3 mi pesa na moral, acima de US$ 25 mi ajuda. Sem dinheiro pra manter a equipe, ela é cortada
- Arquivos: `src/nba/engine/status.js` (novo), `src/components/nba/PainelJogador.jsx` (novo), `contrato.js`, `temporada.js`, `estado.js`

## 2026-10-02 — Claude (3)
- **Carreira NBA**: logos oficiais da NBA, da G League e dos 30 times (carregados do CDN da NBA, não ficam no repositório; se a imagem falhar, cai no emblema de texto)
- **Carreira NBA**: carreira não acaba mais cedo. Sem proposta de contrato, passando batido no draft ou por escolha, o jogador vai jogar no exterior (12 ligas: NBB, ACB, Turquia, Itália, China, Japão e outras) com salário, prêmios de liga, títulos e 10 eventos próprios, e pode receber proposta de volta pra NBA. A carreira só termina aos 40 anos (ou 36+ com overall baixo demais), e dá pra se aposentar quando quiser a partir dos 30. Legado conta a carreira fora da NBA; novos títulos "Carreira rodando o mundo" e "Veterano de várias ligas"
- Arquivos: `src/components/nba/*`, `src/nba/engine/{carreira,temporada,legado,eventos,manchetes,contrato}.js`, `src/nba/data/{times,eventosExterior}.js`, `scripts/sim-exterior.mjs`

## 2026-10-02 — Claude (2)
- **Carreira NBA** (substitui a Carreira de Basquete): do college, clube no exterior ou "sem recrutamento" (duas vias/G League) até o Hall da Fama. Draft com projeção e noite do draft, 30 times reais (só nomes e cores; escudos próprios em SVG, sem logos oficiais), contratos (renovação, agência livre, anel), temporada regular com stats por jogo, play-in e playoffs mata-mata com linha do usuário jogo a jogo, prêmios (MVP, DPOY, ROY, 6MOY, MIP, All-Star, All-NBA, All-Defensive, líderes), marcos e ranking histórico (pontos, assistências, rebotes), lesões, patrimônio e patrocínio, rivais reais como adversários neutros, 153 eventos com escolhas e risco, manchetes, gráfico de overall e legado final com texto pra compartilhar. Salva sozinho no aparelho (`jogo-role:nba:v2`) e continua depois de recarregar. Motor puro com semente (`src/nba/engine`), simulador de balanceamento em `scripts/sim-nba.mjs` e validador de eventos em `scripts/valida-eventos.mjs`
- Remove `src/components/carreira/*` e `src/data/carreiraBank.js`; `ExitButton` aceita `mensagem`
- Arquivos: `src/nba/**`, `src/components/nba/**`, `src/App.jsx`, `src/components/Home.jsx`

## 2026-10-02 — Claude
- **P.D.F**: leva de **humor negro** no pacote Sem censura — +27 pretas e +92 brancas (tema `morte`: velório, herança, hospital, doença, IML, inferno/purgatório, apocalipse, execução). Pacote `extremo` agora com 70 pretas + 247 brancas. Sem ódio contra grupo, menor, tragédia com nome ou vítima real. Seed idempotente: `db/013_seed_pdf_extremo.sql`
- Arquivos: `db/data/pdf-baralho-extremo.txt`

## 2026-10-01 — Claude (4)
- **P.D.F**: pacote **Sem censura** — 43 pretas + 155 brancas explícitas, com palavrão, sem filtro (sexo, corpo, rolê, grana, internet; sem ódio contra grupo, menor ou vítima nomeada). Agora o baralho tem dois pacotes: `pesado` (o original) e `extremo`. O host escolhe no lobby; padrão é **Sem censura** (pesado + extremo). O sorteio de pretas e brancas filtra pelo pacote gravado na sala (`pdf_definir_pacote`, `pdf_pacotes_da_sala`)
- Arquivos: `db/012_pdf_pacote.sql`, `db/013_seed_pdf_extremo.sql`, `db/data/pdf-baralho-extremo.txt`, `src/components/pdf/PdfMeta.jsx`

## 2026-10-01 — Claude (3)
- **P.D.F**: limite de jogadores sobe de 10 pra **20**. O número vive em `pdf_max_jogadores()` (`db/011_pdf_max_jogadores.sql`); mudar de novo é recriar essa função. Agora `entrar_sala` barra na entrada ("sala cheia"), em vez de deixar encher o lobby e só reclamar ao iniciar; quem já está na sala reconecta normalmente mesmo cheia. Testado no banco com 20 jogadores: 200 cartas em mão no início, partida completa até vencedor, baralho (400 brancas) quase esgotado e reembaralhado sem travar, 21º jogador recusado
- Arquivos: `db/011_pdf_max_jogadores.sql`, `src/components/pdf/PdfMeta.jsx`

## 2026-10-01 — Claude (2)
- **P.D.F**: meta de pontos escolhida no lobby (3 rápido, 5 normal, 7 longo; padrão 5). Só o host muda e só antes de começar; os outros veem o valor em tempo real. RPC `pdf_definir_meta` e `iniciar_partida_pdf` respeitando a meta gravada (`db/010_pdf_meta.sql`); `SalaLobby` ganhou slot `children` pra jogos acrescentarem opções; e2e cobre meta (host, não-host, valor inválido, mudança após começar)
- Arquivos: `db/010_pdf_meta.sql`, `src/components/pdf/PdfMeta.jsx`, `src/components/sala/SalaLobby.jsx`

## 2026-10-01 — Claude
- Adiciona o jogo **P.D.F** (18+) — cartas de humor ácido, cada um no seu celular. Juiz rotativo lê a pergunta, todo mundo responde com uma carta da própria mão (10 privadas; perguntas com 0, 1 ou 2 lacunas), respostas viram anônimas e embaralhadas, o juiz escolhe a melhor, o dono leva o ponto. Primeiro a 5 pontos vence. Host destrava a rodada se alguém sumir (45s/60s). Baralho original com 500 cartas (100 pretas + 400 brancas) em `db/data/pdf-baralho.txt`, carregado no banco por `db/009_seed_pdf.sql`; `{JOGADOR}` vira nome sorteado da sala
- Segurança: mão e jogadas só o dono lê (RLS); baralho (`pdf_cartas`) e cartas usadas sem acesso pelo cliente; RPCs internas revogadas; escritas só via RPC `security definer` com trava na sala. `db/007_hardening.sql` também fecha `manada_perguntas` (estava sem RLS) e as funções internas do Manada/The Mind
- Remove os jogos **O Mecânico** e **A Bomba** e o selo "Novo" da Carreira de Basquete
- Banco migrado pra um projeto Supabase novo (migrations `db/001`–`009`); precisa ligar *Anonymous Sign-Ins* no painel (Authentication → Sign In / Providers)
- Deploy: `.github/workflows/deploy.yml` builda e publica no `gh-pages` a cada push em `main` (Actions variables `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`)
- Testes: `node scripts/e2e-pdf.mjs` (4 sessões simultâneas, partida completa, casos negativos e RLS; 44 checagens) e `scripts/bots-pdf.mjs <codigo>` pra jogar sozinho com bots
- Arquivos: `db/007`–`009`, `db/data/pdf-baralho.txt`, `src/components/pdf/`, `scripts/`, `.github/workflows/deploy.yml`

## 2026-09-27 — Claude (2)
- Adiciona o jogo **The Mind** — cooperativo, joga as cartas 1-100 em ordem crescente sem combinar nada, na sintonia do grupo; descarte forçado revela cartas menores e custa 1 vida por evento; shuriken descarta a menor carta de cada jogador sem custar vida
- Corrige corrida de sessão anônima (StrictMode roda `ensureAnonSession()` duas vezes e podia criar 2 usuários diferentes na mesma aba, fazendo o host não se reconhecer como host) — fix em `src/lib/supabase.js`, beneficia o Efeito Manada também
- Arquivos: `db/005_themind.sql`, `db/006_rpc_themind.sql`, `src/components/themind/`

## 2026-09-27 — Claude
- Adiciona infraestrutura de sala multiplayer em tempo real (Supabase: sessão anônima, RLS, RPCs `security definer`) e o jogo **Efeito Manada** — times respondem em segredo, revelação simultânea, maioria vira "manada" e pontua, isolado único vira Vaca Rosa
- Arquivos: `db/00{1,2,3,4}_*.sql`, `src/lib/supabase.js`, `src/components/sala/` (sala compartilhada, reaproveitável por outros jogos multi-dispositivo), `src/components/manada/`
- Testado de ponta a ponta com 3 sessões simultâneas (sala, reconexão pós-reload, Realtime ao vivo, maioria, Vaca Rosa)

---

## 2026-09-21 — Claude
- **Bugfix carreira**: corrige dupla subtração de `jogosLesado` em `simularTemporada` (caller já ajustava `liga.jogos`); quando `jogosEfetivos === 0`, stats zeradas em vez de calculadas; tela de resultado mostra "Temporada perdida" ao invés de PTS/REB/AST com zero jogos

---

## 2026-09-20 — Claude
- Adiciona **Simulador de Carreira de Basquete** — novo jogo inspirado no Copero: cria jogador (posição, país, liga), decide eventos por temporada, simula stats (PTS/REB/AST), lesões, transferências, seleção nacional e resumo final com nota de legado
- Arquivos: `src/data/carreiraBank.js`, `src/components/carreira/` (engine, setup, game), `src/App.jsx`, `src/components/Home.jsx`
