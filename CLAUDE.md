# Jogo do Rolê — regras para quem for mexer (Claude, Codex ou gente)

## Todo jogo vale para o competitivo
Nenhum jogo novo vai ao ar sem estar ligado ao ranking. Não é opcional e faz parte de "jogo pronto".

1. Registre o jogo em `src/lib/competitivo.registro.js` (o `id` igual ao da Home).
2. Ligue por um destes caminhos:
   - **sala** (jogo com sala no Supabase): inclua o jogo no gatilho de histórico e no `historico_partidas_jogo_check`, numa migração nova em `db/`.
   - **gatilho** (sala própria, como o Draft): gatilho dedicado que grava em `historico_partidas`.
   - **local** (uma tela comanda, sem sala no banco): a tela usa `abrirPartida`/`encerrarPartida` e cada celular `inscrever` (`src/lib/competitivo.js`).
3. Inclua o nome em `src/lib/jogosHistorico.js`.
4. Rode `npm run test:jogos`. O deploy roda o mesmo teste e **não publica** se falhar.
5. Migração nova precisa ser aplicada no SQL Editor do projeto `vvtnjzkbugkkmhujswqq`; sem isso o jogo funciona, mas não conta.

`fora` só vale para jogo sem conta por jogador (um aparelho só, e então precisa de versão online que conte) ou de uma pessoa só. Jogo de vários celulares nunca fica fora.

## Todo jogo tem "como jogar": escrito e em vídeo
Faz parte de "jogo pronto", igual ao competitivo.

1. Escreva o roteiro em `src/tutorial/roteiros.js`, na chave do jogo (`capaDe` ou `id` da Home): passos com título, texto curto e `cena` (as peças estão explicadas no topo do arquivo).
2. Grave a voz: `pip install edge-tts` uma vez e `npm run narrar`. Os MP3 de `public/tutorial/` vão no commit. Mudou o texto, grave de novo.
3. Nada a ligar para quem entra pela tela inicial ou pela sala comum: o texto abre antes do jogo e o vídeo fica na aba "Ver vídeo". Jogo com rota ou lobby próprio usa `<BotaoComoJogar id="..." />` e entra em `idDoConvite` (`src/tutorial/Botao.jsx`).

## Todo jogo tem capa
Nenhum jogo sobe sem capinha no padrão dos outros: ilustrada (não é print do jogo), fundo facetado numa cor forte, objetos grandes em creme e preto com sombra dura, riscos âmbar e brilhos; 768×512, `src/assets/role/capa-<jogo>.webp`, registrada em `src/assets/role/index.js`. O padrão sai com gerador de imagem usando duas capas boas (ex.: palpite e nota) como referência de estilo; não serve desenho chapado nem print.

`npm run test:jogos` cobra competitivo, capa e tutorial. O deploy roda o mesmo teste e **não publica** se faltar algo.

## Publicação
Ver `DEPLOY.md`: só a `main` publica (GitHub Actions). Registre a mudança no `CHANGELOG.md`.
