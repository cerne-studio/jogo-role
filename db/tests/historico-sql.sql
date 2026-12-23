-- Testes da migração 033. Rode apenas no Supabase local ou numa branch de banco:
-- este bloco sempre termina com erro para que toda a transação seja desfeita.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); d uuid := gen_random_uuid(); sem_auth uuid := gen_random_uuid();
  sm uuid := gen_random_uuid(); st uuid := gen_random_uuid(); sp uuid := gen_random_uuid(); sh uuid := gen_random_uuid();
  sr uuid := gen_random_uuid(); sl uuid := gen_random_uuid(); si uuid := gen_random_uuid(); sx uuid := gen_random_uuid();
  smn uuid := gen_random_uuid(); spn uuid := gen_random_uuid(); sfut uuid := gen_random_uuid();
  spp uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); pd uuid := gen_random_uuid(); ps uuid := gen_random_uuid();
  n int; out text := '';
begin
  -- Usuários reais são necessários porque o gatilho registra só quem existe em auth.users.
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous)
  values
    (a, 'authenticated', 'authenticated', 'historico-a-' || a || '@teste.local', '', now(), '{}', '{}', now(), now(), false),
    (b, 'authenticated', 'authenticated', 'historico-b-' || b || '@teste.local', '', now(), '{}', '{}', now(), now(), false),
    (c, 'authenticated', 'authenticated', 'historico-c-' || c || '@teste.local', '', now(), '{}', '{}', now(), now(), false),
    (d, 'authenticated', 'authenticated', 'historico-d-' || d || '@teste.local', '', now(), '{}', '{}', now(), now(), true);

  insert into salas (id, codigo, jogo, status, host_id, estado) values
    (sm, '910001', 'manada', 'em_andamento', a, jsonb_build_object('vencedor', a::text, 'pontuacoes', jsonb_build_object(a::text, 4, b::text, 2, c::text, 0))),
    (st, '910002', 'themind', 'em_andamento', a, jsonb_build_object('vencedor', true, 'rodada', 7, 'historico', jsonb_build_array(jsonb_build_object('nome', 'Ana', 'valor', 3)))),
    (sp, '910003', 'pdf', 'em_andamento', a, jsonb_build_object('vencedor', a::text, 'pontuacoes', jsonb_build_object(a::text, 3, b::text, 1, c::text, 2), 'resultado', jsonb_build_object('vencedor_id', a::text, 'vencedor_nome', 'Ana', 'todas', jsonb_build_array(jsonb_build_object('user_id', a::text, 'nome', 'Ana'), jsonb_build_object('user_id', b::text, 'nome', 'Bia'))))),
    (sh, '910004', 'hint', 'em_andamento', a, jsonb_build_object('vencedor', 'azul', 'placar', jsonb_build_object('azul', 10, 'vermelha', 8), 'equipes', jsonb_build_object('azul', jsonb_build_array(a::text, c::text), 'vermelha', jsonb_build_array(b::text)))),
    (sr, '910005', 'respostas', 'em_andamento', a, jsonb_build_object('placar', jsonb_build_object(a::text, 5, b::text, 1, c::text, 5))),
    (sl, '910006', 'palpite', 'em_andamento', a, jsonb_build_object('placar', jsonb_build_object(a::text, 0, b::text, 0, c::text, 0))),
    (si, '910007', 'impostor', 'em_andamento', a, jsonb_build_object('placar', jsonb_build_object(a::text, 3, b::text, 3, c::text, 1))),
    (sx, '910008', 'manada', 'em_andamento', a, jsonb_build_object('vencedor', a::text, 'pontuacoes', jsonb_build_object(a::text, 1))),
    (smn, '910009', 'manada', 'finalizado', a, jsonb_build_object('resultado_rodada', jsonb_build_object('grupos', jsonb_build_array(jsonb_build_object('membros', jsonb_build_array(jsonb_build_object('user_id', a::text, 'nome', 'Ana'))))))),
    (spn, '910010', 'pdf', 'em_andamento', a, jsonb_build_object('resultado', 'null'::jsonb, 'preta', jsonb_build_object('texto', 'Ana escolheu a carta preta')));
  insert into sala_jogadores (sala_id, user_id, nome)
  select s, u, case when u = a then 'Ana' when u = b then 'Bia' else 'Caio' end
  from unnest(array[sm, st, sp, sh, sr, sl, si]) s cross join unnest(array[a, b, c]) u;
  insert into sala_jogadores (sala_id, user_id, nome) values (sx, a, 'A'), (sx, sem_auth, 'Sem auth'), (smn, a, 'Ana'), (spn, a, 'Ana');

  update salas set status = 'finalizado' where id in (sm, st, sp, sh, sr, sl, si, sx);
  select count(*) into n from historico_partidas where user_id = any(array[a, b, c]);
  out := out || case when n = 22 then 'PASS ' else 'FAIL ' end || 'H01 sete jogos; jogador sem auth é ignorado sem quebrar' || E'\n';
  out := out || case when exists (select 1 from historico_partidas where jogo = 'respostas' and user_id = a and resultado = 'vitoria')
                         and exists (select 1 from historico_partidas where jogo = 'impostor' and user_id = b and resultado = 'vitoria')
                         and exists (select 1 from historico_partidas where jogo = 'palpite' and resultado = 'sem_vencedor')
                    then 'PASS ' else 'FAIL ' end || 'H02 topo dividido e placar zero' || E'\n';

  -- Revanche na mesma sala cria outra partida; update repetido em finalizado não duplica.
  update salas set status = 'em_andamento', estado = jsonb_build_object('vencedor', b::text, 'pontuacoes', jsonb_build_object(a::text, 1, b::text, 2, c::text, 0)) where id = sm;
  update salas set status = 'finalizado' where id = sm;
  update salas set atualizada_em = now() where id = sm;
  select count(*) into n from historico_partidas where jogo = 'manada' and user_id = a;
  out := out || case when n = 3 then 'PASS ' else 'FAIL ' end || 'H03 revanche na mesma sala e update repetido' || E'\n';

  -- O gatilho não conhece jogos futuros: deve simplesmente não gravar histórico.
  alter table salas drop constraint if exists salas_jogo_check;
  insert into salas (id, codigo, jogo, status, host_id, estado)
  values (sfut, '910011', 'jogo_futuro', 'em_andamento', a, '{}'::jsonb);
  insert into sala_jogadores (sala_id, user_id, nome) values (sfut, a, 'Ana');
  select count(*) into n from historico_partidas;
  update salas set status = 'finalizado' where id = sfut;
  out := out || case when n = (select count(*) from historico_partidas) then 'PASS ' else 'FAIL ' end || 'H03a jogo desconhecido é ignorado sem erro' || E'\n';

  -- Grants: authenticated só lê a própria linha; não há escrita direta.
  out := out || case when has_table_privilege('authenticated', 'historico_partidas', 'select')
                         and not has_table_privilege('authenticated', 'historico_partidas', 'insert, update, delete')
                         and has_function_privilege('authenticated', 'excluir_minha_conta()', 'execute')
                         and not has_function_privilege('anon', 'excluir_minha_conta()', 'execute')
                    then 'PASS ' else 'FAIL ' end || 'H04 grants de tabela e exclusão' || E'\n';

  -- Sem privilégios de escrita direta nem leitura do histórico de outra pessoa.
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  begin
    set local role authenticated;
    insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values (a, gen_random_uuid(), 'manada', 'vitoria', 1);
    reset role;
    out := out || 'FAIL H05 insert direto deveria ser negado' || E'\n';
  exception when others then
    reset role;
    out := out || 'PASS H05 insert direto negado' || E'\n';
  end;
  begin
    set local role authenticated;
    update historico_partidas set pontos = 9 where user_id = a;
    reset role;
    out := out || 'FAIL H06 update direto deveria ser negado' || E'\n';
  exception when others then
    reset role;
    out := out || 'PASS H06 update direto negado' || E'\n';
  end;
  begin
    set local role authenticated;
    delete from historico_partidas where user_id = a;
    reset role;
    out := out || 'FAIL H07 delete direto deveria ser negado' || E'\n';
  exception when others then
    reset role;
    out := out || 'PASS H07 delete direto negado' || E'\n';
  end;
  set local role authenticated;
  select count(*) into n from historico_partidas where user_id = b;
  reset role;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'H08 RLS não lê linha alheia' || E'\n';
  set local role authenticated;
  select count(*) into n from historico_partidas where user_id = a;
  reset role;
  out := out || case when n > 0 then 'PASS ' else 'FAIL ' end || 'H09 RLS lê as próprias linhas' || E'\n';

  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores, terminou_em)
  values (d, gen_random_uuid(), 'manada', 'vitoria', 1, now() - interval '31 days'),
         (d, gen_random_uuid(), 'manada', 'vitoria', 1, now() - interval '29 days');
  select limpar_historico_anonimo() into n;
  out := out || case when not exists (select 1 from historico_partidas where user_id = d and terminou_em < now() - interval '30 days')
                         and exists (select 1 from historico_partidas where user_id = d and terminou_em > now() - interval '30 days')
                    then 'PASS ' else 'FAIL ' end || 'H10 limpeza anônima de 30 dias' || E'\n';

  -- Papelitos: quem está na sala mas fora dos times não conta como derrota.
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous)
  select u, 'authenticated', 'authenticated', 'historico-p-' || u || '@teste.local', '', now(), '{}', '{}', now(), now(), false
  from unnest(array[pv, pd, ps]) u;
  insert into salas (id, codigo, jogo, status, host_id, estado) values
    (spp, '910012', 'papelitos', 'em_andamento', pv, jsonb_build_object('fase', 'fim', 'pontos', jsonb_build_object('azul', 7, 'vermelha', 3), 'placar', jsonb_build_object(pv::text, 7, pd::text, 3), 'equipes', jsonb_build_object('azul', jsonb_build_array(pv::text), 'vermelha', jsonb_build_array(pd::text))));
  insert into sala_jogadores (sala_id, user_id, nome) values (spp, pv, 'Vera'), (spp, pd, 'Davi'), (spp, ps, 'Sem time');
  update salas set status = 'finalizado' where id = spp;
  out := out || case when exists (select 1 from historico_partidas where user_id = pv and jogo = 'papelitos' and resultado = 'vitoria')
                         and exists (select 1 from historico_partidas where user_id = pd and jogo = 'papelitos' and resultado = 'derrota')
                         and exists (select 1 from historico_partidas where user_id = ps and jogo = 'papelitos' and resultado = 'sem_vencedor')
                    then 'PASS ' else 'FAIL ' end || 'H10a papelitos: fora dos times é sem_vencedor' || E'\n';

  -- A função de exclusão apaga o histórico por cascata e preserva o outro usuário.
  perform excluir_minha_conta();
  select count(*) into n from historico_partidas where user_id = a;
  out := out || case when n = 0 and exists (select 1 from historico_partidas where user_id = b)
                    then 'PASS ' else 'FAIL ' end || 'H11 exclusão remove só o próprio histórico' || E'\n';
  out := out || case when exists (select 1 from sala_jogadores where user_id = a and nome = 'Jogador')
                    then 'PASS ' else 'FAIL ' end || 'H12 exclusão anonimiza o nome nas salas' || E'\n';
  out := out || case when (select estado->'historico'->0->>'nome' from salas where id = st) = 'Jogador'
                         and (select estado->'resultado'->>'vencedor_nome' from salas where id = sp) = 'Jogador'
                         and (select estado->'resultado'->'todas'->0->>'nome' from salas where id = sp) = 'Jogador'
                         and (select estado->'resultado_rodada'->'grupos'->0->'membros'->0->>'nome' from salas where id = smn) = 'Jogador'
                         and (select estado->'resultado' from salas where id = spn) = 'null'::jsonb
                         and (select estado->'preta'->>'texto' from salas where id = spn) = 'Jogador escolheu a carta preta'
                    then 'PASS ' else 'FAIL ' end || 'H13 exclusão anonimiza nomes no estado da sala' || E'\n';

  raise exception 'RESULTADO:%', E'\n' || out;
end;
$$;
