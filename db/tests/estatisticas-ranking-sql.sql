-- 042: estatísticas entre jogadores e ranking geral. Tudo é desfeito no fim.
-- Insere direto em historico_partidas (o que dispara os contadores); o último
-- caso encerra uma partida de verdade pelo caminho das salas.
do $$
declare
  out text := '';
  p uuid[] := array(select gen_random_uuid() from generate_series(1,4));  -- Ana, Bia, Cau, Duda (sem conta)
  nomes text[] := array['Ana','Bia','Cau','Duda'];
  sid uuid; rr jsonb; s jsonb; r jsonb; u uuid; i int; n int; partida uuid;
begin
  for i in 1..4 loop
    insert into auth.users (id, is_anonymous) values (p[i], i = 4);
  end loop;

  perform set_config('request.jwt.claim.sub', p[1]::text, true);
  rr := criar_sala('manada', 'Ana');
  sid := (rr->>'sala_id')::uuid;
  for i in 2..4 loop
    perform set_config('request.jwt.claim.sub', p[i]::text, true);
    perform entrar_sala(rr->>'codigo', nomes[i]);
  end loop;

  -- individual: Ana vence Bia e Cau, duas vezes; Cau vence uma
  for i in 1..3 loop
    partida := gen_random_uuid();
    insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values
      (p[1], partida, 'manada', case when i < 3 then 'vitoria' else 'derrota' end, 3),
      (p[2], partida, 'manada', 'derrota', 3),
      (p[3], partida, 'manada', case when i < 3 then 'derrota' else 'vitoria' end, 3);
  end loop;

  -- empate no topo: Ana e Bia ganham juntas num jogo individual
  partida := gen_random_uuid();
  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values
    (p[1], partida, 'impostor', 'vitoria', 3),
    (p[2], partida, 'impostor', 'vitoria', 3),
    (p[3], partida, 'impostor', 'derrota', 3);

  -- times: Ana+Duda vencem Bia+Cau
  partida := gen_random_uuid();
  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values
    (p[1], partida, 'hint', 'vitoria', 4),
    (p[4], partida, 'hint', 'vitoria', 4),
    (p[2], partida, 'hint', 'derrota', 4),
    (p[3], partida, 'hint', 'derrota', 4);

  -- sem vencedor e themind: contam no ranking, não em confronto
  partida := gen_random_uuid();
  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values
    (p[1], partida, 'papelitos', 'sem_vencedor', 2),
    (p[2], partida, 'papelitos', 'sem_vencedor', 2);
  partida := gen_random_uuid();
  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values
    (p[1], partida, 'themind', 'vitoria', 2),
    (p[2], partida, 'themind', 'vitoria', 2);

  perform set_config('request.jwt.claim.sub', p[1]::text, true);
  s := minhas_estatisticas();
  -- Ana x Bia: 2 individuais + 1 de time = 3. Cau: as mesmas 3 + o empate no topo que ele perdeu = 4; venceu Ana 1.
  out := out || case when s->'fregues' = '{"nome":"Cau","vezes":4}'::jsonb then 'PASS fregues' else 'FAIL fregues ' || s::text end || E'\n';
  out := out || case when s->'carrasco' = '{"nome":"Cau","vezes":1}'::jsonb then 'PASS carrasco' else 'FAIL carrasco ' || s::text end || E'\n';
  out := out || case when s->'dupla_favorita' = '{"nome":"Duda","vezes":1}'::jsonb
                      and s->'dupla_vencedora' = '{"nome":"Duda","vezes":1}'::jsonb
                     then 'PASS dupla so em jogo de time' else 'FAIL dupla ' || s::text end || E'\n';

  -- ranking: Ana 7 partidas e 5 vitórias = 22; Duda não tem conta
  r := ranking_geral();
  out := out || case when r->0->>'nome' = 'Ana' and r->0->>'pontos' = '22' and r->0->>'partidas' = '7'
                      and (r->0->>'eu')::boolean then 'PASS ranking pontos' else 'FAIL ranking ' || r::text end || E'\n';
  out := out || case when jsonb_array_length(r) = 3 and r::text not like '%Duda%' then 'PASS ranking sem anonimo'
                     else 'FAIL ranking anonimo ' || r::text end || E'\n';
  out := out || case when r::text not like '%' || p[1]::text || '%' and s::text not like '%' || p[3]::text || '%'
                     then 'PASS sem uid na resposta' else 'FAIL uid vazou' end || E'\n';

  -- Duda (sem conta) vê as próprias estatísticas
  perform set_config('request.jwt.claim.sub', p[4]::text, true);
  s := minhas_estatisticas();
  out := out || case when s->'dupla_favorita'->>'nome' = 'Ana' then 'PASS anonimo ve as suas' else 'FAIL anonimo ' || s::text end || E'\n';

  -- a limpeza apaga os contadores do anônimo antigo, não os de quem tem conta
  update historico_confrontos set atualizado_em = now() - interval '31 days';
  update historico_partidas set terminou_em = now() - interval '31 days';
  perform limpar_historico_anonimo();
  select count(*) into n from historico_confrontos where user_id = p[4];
  out := out || case when n = 0 then 'PASS limpeza apaga contador anonimo' else 'FAIL limpeza ' || n end || E'\n';
  select count(*) into n from historico_confrontos where user_id = p[1] and outro_id = p[4];
  out := out || case when n = 1 then 'PASS limpeza preserva contador da conta' else 'FAIL limpeza conta ' || n end || E'\n';

  -- ninguém lê as tabelas nem chama a função interna
  begin
    set local role authenticated;
    perform 1 from historico_confrontos;
    out := out || E'FAIL leu confrontos\n';
  exception when insufficient_privilege then out := out || E'PASS confrontos fechado\n';
  end;
  reset role;
  begin
    set local role authenticated;
    perform 1 from ranking_jogadores;
    out := out || E'FAIL leu ranking\n';
  exception when insufficient_privilege then out := out || E'PASS ranking fechado\n';
  end;
  reset role;
  out := out || case when not has_function_privilege('anon', 'ranking_geral()', 'execute')
                      and not has_function_privilege('anon', 'minhas_estatisticas()', 'execute')
                      and not has_function_privilege('authenticated', 'limpar_historico_anonimo()', 'execute')
                     then 'PASS permissoes' else 'FAIL permissoes' end || E'\n';

  -- excluir a conta tira a pessoa das estatísticas dos outros e do ranking
  perform set_config('request.jwt.claim.sub', p[3]::text, true);
  perform excluir_minha_conta();
  select count(*) into n from historico_confrontos where user_id = p[3] or outro_id = p[3];
  out := out || case when n = 0 and not exists (select 1 from ranking_jogadores where user_id = p[3])
                     then 'PASS exclusao de conta' else 'FAIL exclusao ' || n end || E'\n';

  -- falha nos contadores não derruba a partida nem o histórico
  alter table ranking_jogadores add constraint quebra check (partidas < 0) not valid;
  update salas set status = 'em_andamento' where id = sid;
  update salas set status = 'finalizado', estado = jsonb_build_object('vencedor', p[1]::text) where id = sid;
  select count(*) into n from historico_partidas where user_id = p[1] and terminou_em > now() - interval '1 day';
  out := out || case when n = 1 and (select status from salas where id = sid) = 'finalizado'
                     then 'PASS falha isolada' else 'FAIL falha isolada ' || n end || E'\n';

  alter table ranking_jogadores drop constraint quebra;

  -- partida abortada pelo caminho das salas: fica no histórico, sem ponto nem confronto
  select coalesce(sum(partidas), 0) into n from ranking_jogadores;
  select coalesce(sum(vitorias + derrotas + juntos_vitorias + juntos_derrotas), 0) into i from historico_confrontos;
  update salas set status = 'em_andamento' where id = sid;
  update salas set status = 'finalizado', estado = jsonb_build_object('vencedor', p[1]::text,
    'aviso', 'Ficaram menos de 3 jogadores na sala.') where id = sid;
  out := out || case when n = (select coalesce(sum(partidas), 0) from ranking_jogadores)
                      and i = (select coalesce(sum(vitorias + derrotas + juntos_vitorias + juntos_derrotas), 0) from historico_confrontos)
                     then 'PASS abortada nao conta' else 'FAIL abortada' end || E'\n';

  -- o apelido é o da sala da partida, mesmo tendo entrado em outra depois
  perform set_config('request.jwt.claim.sub', p[2]::text, true);
  rr := criar_sala('manada', 'Outronome');
  update sala_jogadores set entrou_em = now() + interval '1 hour' where sala_id = (rr->>'sala_id')::uuid;
  update salas set status = 'em_andamento' where id = sid;
  update salas set status = 'finalizado', estado = jsonb_build_object('vencedor', p[1]::text) where id = sid;
  out := out || case when (select nome from ranking_jogadores where user_id = p[2]) = 'Bia'
                      and (select outro_nome from historico_confrontos where user_id = p[1] and outro_id = p[2]) = 'Bia'
                     then 'PASS apelido da sala da partida' else 'FAIL apelido' end || E'\n';

  -- falha nos confrontos não desfaz o ponto do ranking
  perform set_config('jogorole.sala', '', true);
  alter table historico_confrontos add constraint quebra2 check (vitorias < 0) not valid;
  select partidas into n from ranking_jogadores where user_id = p[1];
  partida := gen_random_uuid();
  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores) values
    (p[1], partida, 'manada', 'vitoria', 2), (p[2], partida, 'manada', 'derrota', 2);
  out := out || case when (select partidas from ranking_jogadores where user_id = p[1]) = n + 1
                     then 'PASS blocos separados' else 'FAIL blocos' end || E'\n';
  alter table historico_confrontos drop constraint quebra2;

  -- teto diário do ranking
  for i in 1..40 loop
    insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores)
    values (p[2], gen_random_uuid(), 'manada', 'vitoria', 2);
  end loop;
  select count(*) into n from historico_partidas where user_id = p[2] and terminou_em > now() - interval '24 hours';
  i := (select partidas from ranking_jogadores where user_id = p[2]);
  insert into historico_partidas (user_id, partida_id, jogo, resultado, jogadores)
  values (p[2], gen_random_uuid(), 'manada', 'vitoria', 2);
  out := out || case when n >= 40 and i = (select partidas from ranking_jogadores where user_id = p[2])
                     then 'PASS teto diario' else 'FAIL teto ' || n || ' ' || i end || E'\n';

  -- apelido de quem não tem conta sai das estatísticas dos outros após 30 dias
  update historico_confrontos set atualizado_em = now() - interval '31 days';
  perform limpar_historico_anonimo();
  out := out || case when (select outro_nome from historico_confrontos where user_id = p[1] and outro_id = p[4]) = 'Jogador'
                     then 'PASS apelido anonimo apagado' else 'FAIL apelido anonimo' end || E'\n';

  raise exception E'RESULTADO\n%', out;
end $$;
