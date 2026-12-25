# Pesquisa de referências — tabuleiro 3D (24/12/2026)

Mario Party e LEGO Party são referência só de mecânica, câmera, ritmo e acabamento. Nada de personagem, mapa, tela ou música deles.
**[V]** visto em quadros de vídeo · **[T]** só texto na web · **[I]** inferência/proposta nossa. Precisão: ±0,5 s só em V3 13:44–14:00 e V4 6:34–6:47; demais tempos de V3/V4 ±4 s; V1 vem da fala e de quadros a cada ~8 s. Curva de animação é [I].

## Vídeos assistidos (folhas de contato; zoom em V3 e V4)
- V1 https://youtu.be/UAmJPGVMUW4 — Mix and Jam, recriando o tabuleiro de Mario Party (inteiro, com fala)
- V2 https://youtu.be/csV6-7nIG-I — Topo Maker, boneco low-poly em Three.js (inteiro, sem fala)
- V3 https://youtu.be/PI3lr7F48IE — Super Mario Party Jamboree (trecho 10:00–15:00)
- V4 https://youtu.be/O_kRXVR4uqI — LEGO Party, Pirate Zone (trecho 6:00–11:00)
- Não abriu: youtu.be/LQbrNVGIpoM (download 403).

## Câmera
- [V1 4:49–5:40] Plano por evento: dado = close no boneco com fundo desfocado; bifurcação = mais alta e de cima; compra = gira em volta do boneco.
- [V3 13:49] Dado: corte para a frente do boneco, baixa, fundo desfocado. [V3 13:52–13:55] Andando: sobe e afasta, acompanhando.
- [V3 13:55–13:57] Chegada: desce e fecha no boneco, de frente, antes do efeito.
- [V4 6:40–6:46] Bifurcação: passa para plano alto, com as setas dos caminhos no chão.
- [V4 6:44–7:00] Evento de cenário: a câmera vai até a construção e mostra o mapa mudar.
- [I] O `camera.js` já tem sobrevoo, turno, bifurcação, atrás, frente e cortes. Falta afinar: fechar na chegada; fundo escurecido/névoa no dado (desfoque real pesa na TV).

## Ritmo do turno
- [V3 13:44–13:48] Menu (dado/itens/mapa) com relógio visível; confirma e corta em ~1 s.
- [V3 13:49–13:52] Dado gira ~1,5 s; resultado parado ~2 s antes de andar.
- [V3 13:52–13:55] 4 casas em ~2–2,5 s (0,5–0,6 s por casa; próximo do nosso `passo: .6`).
- [V3 13:55–13:57] Casa acesa ~1,5 s → evento (~1,5 s) → transição de tela cheia com o ícone da casa (13:59).
- [V3 11:04–12:56] Minigame: título sobre o mapa → instruções + treino → contagem → jogo → vencedor em close → pódio.
- [V4 7:36–7:56] Treino com "Pronto?" por jogador, depois 3-2-1 gigante.
- [V4 9:04–9:20] Prêmio voa até o dono no tabuleiro e depois aparece a classificação em tela cheia.
- [T] Jamboree: minigame fecha a rodada; turno online com limite de 30 s. LEGO Party: o minigame define a ordem dos turnos.
- [V4 10:56] Votação do minigame: 4 opções, uma é aleatória.

## Dado e bifurcação
- [V1 4:13–4:49] Dado gira acima da cabeça com números trocando; o boneco pula, bate, ele para no número.
- [V4 6:35–6:40] Painel "jogando agora" com grade 1–8, destaque pulando entre números, botão de parar e poderes.
- [V1 2:28–3:05; 5:15–5:40] Bifurcação pausa o passo e espera; setas 3D por direção, a escolhida muda cor/tamanho.
- [V4 6:40] Faixa "escolha o caminho" + número de passos restantes grande. [V4 9:36] Pedágio: painel abrir/voltar.
- [I] Manter nosso dado 1–6 e o valor do motor. No "rolar", o boneco pula e bate no dado; o número cresce, segura 1 s e vira contador.

## Casas, prêmio e eventos
- [V1 1:00–1:47] Casas são nós de uma spline; o boneco anda nó a nó.
- [V1 6:17–6:54] Ganhar moeda: partículas saem de cima da cabeça; perder: explodem do boneco.
- [V1 6:58–7:38] Compra do prêmio: pausa, confirma, câmera gira, animações misturadas.
- [V3, V4] Casas grandes, discos de cor forte com ícone, legíveis de longe e acesos na chegada.
- [V4 9:44–10:04] Armadilha: painel oferece armar; depois o caranguejo (objeto grande no mapa) se mexe e aparece uma placa P1.
- [I] Cada evento de Santos (maré, bonde, turistas) ter um ator 3D parado no mapa que anima no disparo.

## Animação do boneco
- [V1 6:09] Boneco grande no canto da tela no começo da vez; [V3 13:44] idem, piscando e mexendo a cabeça.
- [V2] Cabeça de caixas com pontas afinadas; olhos e sobrancelhas como placas escuras finas, sem textura; grupo "cabeça" animado com balanço e easing.
- [I] `poses.js` já tem parado, andar, saltar, comemorar e triste. Falta: antecipação do pulo no dado, reação dos outros três e squash na chegada.

## Feedback na tela
- [V3] Fixo: 4 cartões embaixo (posição, troféu, moedas) e rodada no alto. Faixa dizendo quem está fazendo o quê.
- [V3 10:12] "+5" flutuando. [V3 13:49–13:55] Número gigante sobre o boneco em contagem regressiva.
- [V4 6:28] "+10/+20" no ponto do ganho. [V4] Etiqueta no canto com o tipo da casa (nome + ícone).
- [V3 ~14:04] Sorteio em 3 caixas tipo roleta. [V4 7:16] Cartão de título em tela cheia antes do duelo.
- [I] Já temos (`PartyTv.jsx`): `Placar` com rodada/troféus/moedas, "Vez de…", legenda do evento, valor do dado em painel à direita e tela `Final`. No 3D já há dado, chuva/espirro de moedas, triste e festa.

## Marcos por região (geometria e cor) — tudo [T]; proporção e cor exata são [I]
**Rio:** Pão de Açúcar = cúpula de granito alongada (~396 m) + Urca (~220 m), dois cabos e bondinho tipo bolha. Cristo = 30 m + pedestal 8 m, braços 28 m, pedra-sabão clara, sobre morro verde pontudo (~700 m). Copacabana = calçadão de ondas pretas e brancas paralelas à praia.
**Nordeste:** Lençóis = dunas brancas com lagoas verdes/azuis. Olinda = sobrados coloridos em ladeira e igreja barroca no alto. Jangada = 5 troncos claros, mastro curvo, vela triangular com faixas. Falésias de Canoa Quebrada = vermelho/amarelo/marrom (~30 m), lua e estrela entalhadas.
**Amazônia:** Teatro Amazonas = prédio rosa com cúpula em mosaico amarelo/verde/azul. Vitória-régia = disco de 1,8–2,5 m com borda levantada; flor branca → rosa. Barco gaiola = madeira, 2–3 conveses abertos com redes. Palafitas = casas de tábua pintada em cores vivas sobre estacas.
**Brasília:** Congresso = duas torres gêmeas de 28 andares entre uma cúpula (virada para baixo) e uma cuia aberta para cima [I na orientação]. Catedral = 16 colunas curvas brancas em coroa, vitral azul/verde/branco. Alvorada = colunas brancas em vela que afinam até um ponto no chão.
**Sul:** Araucária = tronco reto e liso, galhos só no topo em taça (jovem é cone). Iguaçu = ferradura [I] de ~275 quedas, até 80 m, névoa. Vinhedos = fileiras paralelas em morro. Chalé enxaimel = paredes claras com vigas escuras [I].

## Cinco mudanças mais importantes [I] (refinam o que existe; "não vi" = busca no código, sem rodar o jogo)
1. Há painel com o valor do dado: levar o número grande para cima do boneco, segurar ~1 s (giro ~1,5 s + 1 s cabe em `dado: 3`) e contar casa a casa (contagem não vi).
2. Há chuva de moedas e legenda: somar "+3/−3" flutuando no local (não vi) e moedas voando até o cartão no `Placar`.
3. Há planos de câmera e festa/triste: encadear a chegada (câmera fecha, casa acende, boneco reage) dentro de `efeito: 3`, sem alongar a partida.
4. Há "Vez de…" e legenda: somar nome+ícone da casa, faixa "Escolha o caminho" (não vi) e posição 1º–4º no `Placar`.
5. Há resultado de minigame e `Final`: somar cartão de título antes de duelo/minigame, transição com ícone na volta ao mapa e prêmio voando até quem ganhou.

Antes de adotar: medir na TV (≤150 draw calls, 30 fps) e respeitar `dados/numeros.js`.
