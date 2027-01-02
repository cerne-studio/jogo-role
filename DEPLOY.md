# Como publicar o Jogo do Rolê

## Regra de ouro
**Não publique na branch `gh-pages` na mão** (`npm run deploy`, `gh-pages -d dist` etc.).
Isso apaga o que está no ar e o seu build local sai sem as variáveis do Supabase. Quem publica é o GitHub Actions
(`.github/workflows/deploy.yml`): todo push na `main` builda e atualiza o site em ~2 minutos.

## Fluxo para adicionar um jogo ou mudar algo
1. `git checkout -b feat/nome-da-coisa` e trabalhe nela.
2. `git push origin feat/nome-da-coisa` e abra um PR para a `main` (ou avise o Murilo/Claude para mesclar).
3. Quando entrar na `main`, o deploy roda sozinho. Acompanhe em *Actions → Deploy*.

## Rodar local com o banco
```bash
cp .env.example .env   # já vem com o projeto Supabase certo
npm install
npm run dev            # http://localhost:5188/
```

## Endereço
- Site no ar: https://jogodorole.cerne.dev.br (CNAME `jogodorole` no Registro.br apontando para `cerne-studio.github.io`).
- O arquivo `public/CNAME` precisa continuar no repositório: o deploy recria a `gh-pages` do zero e, sem ele, o domínio cai.
- O endereço antigo (`cerne-studio.github.io/jogo-role/`) redireciona para o novo.

## Supabase
- Projeto: **jogo-role** (`vvtnjzkbugkkmhujswqq`, região sa-east-1). O antigo (`fmdufjghinashhhymahs`) não é mais usado.
- Login anônimo ligado. Jogos online (Manada, The Mind, P.D.F) usam tabelas com RLS e funções `security definer`.
- Migrações em `db/001…013`. Para um jogo seu que precise de banco, crie `db/014_*.sql` e aplique no SQL Editor do projeto.
  Padrão: tabelas só de leitura pelo dono (RLS) e toda escrita por função RPC.
- As variáveis do deploy ficam em *Settings → Secrets and variables → Actions → Variables*
  (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## Última publicação (23/12/2026)
`db/033` a `db/042` aplicadas em produção e front publicado (commit 374584e). A `db/043_impostor_modos.sql` está pendente; aplique-a depois de repetir a `034`, pois ela redefine o motor do Impostor. `db/tests` nunca rodam em produção. Se rodar a `033` de novo sozinha, rode `039`, `041`, `042` e depois `043`.

**Draft FC com leilão (pendente):** `db/050_draft_leilao.sql` e o front precisam subir juntos, sem salas ativas (front velho e SQL novo não funcionam juntos; janela de ~2 min). Antes, confirme quais de `043` a `045` já estão em produção. Volta: reverter o front e rodar `db/rollback/046_rollback.sql` no SQL Editor, também sem salas de draft ativas (não rode a `015` de novo).

Falta testar no site publicado: cadastro com e-mail real, uma partida de Impostor online e celulares de verdade.

## Espaço de anúncio
Desligado por padrão. A variável `VITE_ADS_SLOTS=1` (Actions → Variables) mostra só o placeholder; não há script de anúncio.

## Se o site publicado estiver "antigo"
Alguém publicou na `gh-pages` na mão. Rode *Actions → Deploy → Run workflow* (branch `main`) para restaurar.
Builds antigos ficam guardados em branches `backup/*`.
