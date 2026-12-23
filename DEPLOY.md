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
npm run dev            # http://localhost:5188/jogo-role/
```

## Supabase
- Projeto: **jogo-role** (`vvtnjzkbugkkmhujswqq`, região sa-east-1). O antigo (`fmdufjghinashhhymahs`) não é mais usado.
- Login anônimo ligado. Jogos online (Manada, The Mind, P.D.F) usam tabelas com RLS e funções `security definer`.
- Migrações em `db/001…013`. Para um jogo seu que precise de banco, crie `db/014_*.sql` e aplique no SQL Editor do projeto.
  Padrão: tabelas só de leitura pelo dono (RLS) e toda escrita por função RPC.
- As variáveis do deploy ficam em *Settings → Secrets and variables → Actions → Variables*
  (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## Publicar esta versão (ainda pendente)
As migrations `db/033` a `db/042` **ainda não foram aplicadas**. O front e o banco precisam ir ao ar juntos.
1. Painel do Supabase (feito em 23/12): Site URL e Redirect URLs, `{{ .Token }}` nos e-mails "Change email address" e "Reset password", senha mínima de 8, SMTP próprio. O código do e-mail tem 8 dígitos.
2. Antes, rodar `bash .route/dbtest/run.sh` (ou `db/tests/*.sql`) em banco local ou branch, nunca em produção.
3. `git fetch`; se a `origin/main` andou, integrar e rodar build e testes. Enviar a branch (repo público: conferir segredos no diff).
4. Em produção, só leitura: conferir que o schema bate com `001`–`032`, que `pg_cron` está disponível e se há partidas em andamento.
5. Sem ninguém jogando, aplicar em ordem numérica, de `033` a `042`, parando no primeiro erro. Partidas de Manada e de Impostor em andamento voltam ao lobby; a `034` revoga as RPCs `impostor_*` usadas pelo front antigo, então o Impostor online fica indisponível até o front novo entrar. Se rodar a `033` de novo sozinha, rode `039`, `041` e `042` depois.
6. Conferir a limpeza automática: `select * from cron.job where jobname = 'limpar-historico-anonimo';` (sem essa linha, o prazo de retenção do aviso de privacidade não é cumprido).
7. Merge na `main` (que publica) logo em seguida e esperar o Pages terminar.
8. No site publicado: um cadastro com e-mail real e uma partida de Impostor online.

## Espaço de anúncio
Desligado por padrão. A variável `VITE_ADS_SLOTS=1` (Actions → Variables) mostra só o placeholder; não há script de anúncio.

## Se o site publicado estiver "antigo"
Alguém publicou na `gh-pages` na mão. Rode *Actions → Deploy → Run workflow* (branch `main`) para restaurar.
Builds antigos ficam guardados em branches `backup/*`.
