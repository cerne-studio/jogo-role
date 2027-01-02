# Jogo do Rolê — regras para quem for mexer (Claude, Codex ou gente)

## Todo jogo vale para o competitivo
Nenhum jogo novo vai ao ar sem estar ligado ao ranking. Não é opcional e faz parte de "jogo pronto".

1. Registre o jogo em `src/lib/competitivo.registro.js` (o `id` igual ao da Home).
2. Ligue por um destes caminhos:
   - **sala** (jogo com sala no Supabase): inclua o jogo no gatilho de histórico e no `historico_partidas_jogo_check`, numa migração nova em `db/`.
   - **gatilho** (sala própria, como o Draft): gatilho dedicado que grava em `historico_partidas`.
   - **local** (uma tela comanda, sem sala no banco): a tela usa `abrirPartida`/`encerrarPartida` e cada celular `inscrever` (`src/lib/competitivo.js`).
3. Inclua o nome em `src/lib/jogosHistorico.js`.
4. Rode `npm run test:competitivo`. O deploy roda o mesmo teste e **não publica** se falhar.
5. Migração nova precisa ser aplicada no SQL Editor do projeto `vvtnjzkbugkkmhujswqq`; sem isso o jogo funciona, mas não conta.

`fora` só vale para jogo sem conta por jogador (um aparelho só, e então precisa de versão online que conte) ou de uma pessoa só. Jogo de vários celulares nunca fica fora.

## Publicação
Ver `DEPLOY.md`: só a `main` publica (GitHub Actions). Registre a mudança no `CHANGELOG.md`.
