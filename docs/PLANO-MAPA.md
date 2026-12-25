# Plano do mapa 3D: Brasil inteiro, com base em Santos
Substitui os passos 5 (personagens) e 7 (tabuleiro do Brasil) de `PLANO-PARTY.md`. As regras de `REGRAS-PARTY.md` não mudam. Caminhos relativos a `src/components/party/`.

## Direção visual
- Maquete de brinquedo ao fim da tarde: formas arredondadas, cores quentes, mar turquesa, sombra suave. Mario Party e Lego Party são referência só de ritmo e leitura; toda a arte é original.
- O Brasil é uma ilha flutuante com contorno reconhecível e relevo leve. Santos fica em escala exagerada: orla com jardins, canais, prédios tortos, cais com navio, bonde e um estádio de bairro.
- Estádio original, sem nome, escudo ou uniforme de clube. **Decisão do dono:** a casa 18 hoje se chama "Vila Belmiro"; sugiro "Estádio da Vila". Não trava os passos.
- Tudo em código, sem biblioteca nova. Do kart dá para importar `cena/geo.js` (peças com cor por vértice, `juntar`, `tela`) e `esculpir` de `cena/escultura.js`; de `Palco.js`, `efeitos.js`, `frota.js` e `mundo.js`, copiar as receitas (luz, sombra, partículas, palmeira, prédio, veleiro). Não alterar arquivos do kart.
- Opção, se a arte em código não agradar: pacotes CC0 (Kenney, Quaternius) para prédios e plantas. Confirmar a licença na página de cada pacote. Exigiria carregador GLTF e download maior.

## Regiões e casas
Novo tabuleiro `brasil`: 48 casas, ids `'100'` a `'147'`, 2 bifurcações. Volta mais curta 37 casas, mais longa 41. Cada jogador anda cerca de 35 casas em 10 rodadas (quase uma volta) e 25 em 7 (dois terços); aumentar mais deixaria regiões sem uso.

| Região | Casas | Cenário | Roupa dos eventos (maré / bonde / turistas) |
|---|---|---|---|
| Santos (largada) | 100–107 | orla, canais, estádio, loja do cais | ressaca / bonde / turistas |
| Rio e Minas | 108–113, bifurca na 113 | morros, calçadão, casario colonial | chuva de verão / bondinho / foliões |
| Nordeste | litoral 114–119 ou sertão 120–123 | jangadas e falésias; mandacaru e feira | maré alta / jangada / romeiros |
| Amazônia | 124–129, bifurca; rio 130–134 ou copa 135–137 | barco, vitória-régia; passarelas, araras | cheia do rio / barco / pesquisadores |
| Centro-Oeste | 138–142 | Pantanal, chapada, arquitetura modernista, 2ª loja | cheia do Pantanal / trem / excursão |
| Sul | 143–147, volta à 100 | pinheiros, serra, cataratas | geada / trem da serra / mochileiros |

- Ligações: em sequência, exceto 113→114 ou 120; 119 e 123→124; 129→130 ou 135; 134 e 137→138; 147→100.
- Tipos, na proporção de Santos: 1 largada (100), 2 lojas (105 e 140), 16 moeda, 9 item, 7 perde, 7 evento, 6 duelo. `podeTrofeu` falso em 100, 105 e 140. Ramo longo com mais moedas, curto com mais perda e duelo.
- O sorteio e o efeito dos três eventos não mudam; a região só troca nome e visual. O motor atual já trata mais de uma loja.

## Personagens e animação
- Seis originais: **Canela** (atacante de várzea, chuteiras trocadas), **Dona Maré** (surfista veterana), **Batuque** (percussionista de bloco), **Pipoca** (vendedora de praia), **Zé do Trilho** (motorneiro), **Iara Turbo** (pilota de barco amazônica).
- Neymar, Pelé e outros reais ficam fora: nome, rosto e semelhança exigem autorização. Evitar também combinação reconhecível de cabelo, número e comemoração.
- Esqueleto comum em peças rígidas (tronco, cabeça, braços, pernas) com juntas; a cor do jogador vai na roupa e num anel no chão. Poses calculadas por função pura: parado, andar/pular, lançar dado, comemorar, perder.
- Física só visual: dado que quica, moedas que saltam, esmagar e esticar no pouso, palmeiras em mola. O motor decide tudo; o dado sempre para no valor de `ev.valor`. O dado 3D é o principal e o número do HUD aparece quando ele para.

## Câmera
Voo de abertura pelo mapa; perto e atrás do personagem no turno; abre na bifurcação para mostrar os ramos; corte curto para troféu e evento; geral entre rodadas. Segue a altura do terreno. Prédios altos atrás do caminho, só objetos baixos entre caminho e câmera.

## Desempenho (metas, ainda não medidas)
PC comum a 60 fps em 1080p; navegador de TV a 30 fps. Até 150 chamadas de desenho e 300 mil triângulos por quadro (`renderer.info`), montagem até 2 s. Uma malha fundida por região (para o descarte fora da tela funcionar), repetidos em `InstancedMesh`, uma luz com sombra, `pixelRatio` até 1,5. Copiar do kart a medição e a queda automática de qualidade (`calibrar`, `regular`).

## Passos
Antes do 1, salvar em commit o trabalho party pendente na branch. Em todos: `npm run test:party`, `npm run test:kart` e `npm run build` verdes, e `santos` continua jogável.
1. **[codex] Santos bonito, já visível.** `cena/tabuleiro3d.js`, `cena/PalcoParty.js`, novos `cena/cenario/{base,santos}.js`. Mesmas 32 casas, sem tocar no motor: céu, luz, sombra, mar, orla, prédios, estádio, cais. `santos.js` exporta peças que recebem posição, para o passo 6 reutilizar. O renderizador é o mesmo da corrida: ligar sombra e tom por cena. Aceite: captura antes/depois; casas e bifurcação legíveis a 3 m; corrida do caranguejo igual; `dispose` libera texturas, ambiente e sombras.
2. **[codex] Personagens no lugar dos peões.** Novos `cena/personagens/{esqueleto,elenco,poses}.js` e `poses.test.js`; `cena/tabuleiro3d.js`. Aceite: 4 distintos lado a lado na mesma casa; olham para onde andam; cinco poses testadas sem WebGL.
3. **[codex] Câmera, dado 3D e física visual.** Novos `cena/{camera,dado3d,fisica}.js` com testes; `cena/PalcoParty.js`, `PartyTv.jsx`. Aceite: as faces 1 a 6 param certas em teste; personagem ativo nunca encoberto; o ritmo de `sessao/ritmo.js` não muda.
4. **[codex] Vários tabuleiros e dados do Brasil.** Novo `dados/brasil.js` (casas, `regiao`, posições); `dados/{santos,tabuleiros,numeros}.js`, `motor/{motor,tabuleiro,bot,simulacao,simular}.js`, `sessao/{anfitriao,memoria}.js`, `textos.js`, `cena/{layout,tabuleiro3d,PalcoParty,camera}.js`. O que muda:
   - validador aceita 1 ou mais bifurcações; posições saem de `layout.js` para os dados; números podem variar por tabuleiro;
   - sessão e simulador recebem `tabuleiroId`; a cena monta depois de conhecê-lo e a câmera deixa de depender da elipse de Santos; `nomeCasa` busca em todos; partida salva com tabuleiro ou casa inexistente é descartada.
   Aceite: testes atuais de `santos` passam sem afrouxar; validação, determinismo e partidas aleatórias também em `brasil`; partida completa de bots nele, ainda com cenário simples.
5. **[sonnet] Calibrar antes de construir cenário.** `dados/{brasil,numeros}.js` (só `brasil`). Aceite: `npm run sim:party` em `brasil` dentro de `NUMEROS.alvos`, em 7 e 10 rodadas; a partir daqui, quantidade e posição das casas ficam congeladas.
6. **[codex] 3D do Brasil.** Primeira entrega: `cena/cenario/brasil.js`, com a ilha, relevo, mar e Santos nas casas 100–107. Depois `{sudeste,nordeste,amazonia,centrooeste,sul}.js`, uma região por entrega. Aceite: contorno do Brasil reconhecível na vista geral e cada região sem legenda; metas de desempenho conferidas no PC a cada entrega.
7. **[sonnet] Nomes, textos e eventos regionais.** `dados/brasil.js`, `textos.js`, `textos.test.js`. Aceite: 48 casas nomeadas; nenhum texto diz "Santos" fora de Santos; sem marca, clube ou pessoa real.
8. **[codex] Escolher personagem no celular.** `sessao/{anfitriao,celular,memoria}.js`, `PartyCelular.jsx`, `PartyEntrada.jsx`, `tela/{Placar,Final}.jsx`, `sessao/sessao.test.js`. Aceite: sem repetição; bot pega um livre; reconectar mantém a escolha; partida salva antiga ainda abre.
9. **[sonnet] Medir e virar padrão.** `sessao/anfitriao.js`, este arquivo. Aceite: fps medido num PC e numa TV reais e anotado aqui; simulador ainda dentro dos alvos; `brasil` passa a ser o tabuleiro padrão da sessão.
