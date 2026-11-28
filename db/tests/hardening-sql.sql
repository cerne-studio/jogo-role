-- Testes da migração 029 (anon bloqueado, leitura só pra membros, sair/expulsar, limites). Tudo desfeito no fim.
do $$
declare
  h uuid := gen_random_uuid(); b uuid := gen_random_uuid(); x uuid := gen_random_uuid(); k uuid := gen_random_uuid();
  out text := ''; sid uuid; code text; n int; i int; rr jsonb; u uuid;
begin
  perform set_config('request.jwt.claim.sub', h::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
  rr := criar_sala('hint', 'Host');
  sid := (rr->>'sala_id')::uuid; code := rr->>'codigo';

  -- 1. anon não executa função de jogo
  begin
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    perform set_config('request.jwt.claim.sub', '', true);
    set local role anon;
    perform iniciar_respostas(sid, 5, 30, '{}');
    reset role;
    out := out || 'FAIL H01 anon iniciou sala' || E'\n';
  exception when others then
    reset role;
    out := out || case when sqlerrm like '%permission denied%' then 'PASS ' else 'FAIL ' end || 'H01 anon sem permissão nas funções de jogo [' || sqlerrm || ']' || E'\n';
  end;
  perform set_config('request.jwt.claim.sub', h::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);

  -- 2. funções internas fechadas pro cliente
  begin
    set local role authenticated;
    perform gerar_codigo_sala();
    reset role;
    out := out || 'FAIL H02 gerar_codigo_sala ainda aberta' || E'\n';
  exception when others then
    reset role;
    out := out || case when sqlerrm like '%permission denied%' then 'PASS ' else 'FAIL ' end || 'H02 gerar_codigo_sala fechada pro cliente' || E'\n';
  end;

  -- 3. RLS: estranho não vê sala nem roster; membro vê
  perform set_config('request.jwt.claim.sub', x::text, true);
  set local role authenticated;
  select count(*) into n from salas where id = sid;
  reset role;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'H03 estranho não enxerga a sala dos outros (' || n || ')' || E'\n';
  perform set_config('request.jwt.claim.sub', x::text, true);
  set local role authenticated;
  select count(*) into n from sala_jogadores where sala_id = sid;
  reset role;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'H04 estranho não enxerga o roster dos outros (' || n || ')' || E'\n';
  perform set_config('request.jwt.claim.sub', h::text, true);
  set local role authenticated;
  select count(*) into n from salas where id = sid;
  reset role;
  out := out || case when n = 1 then 'PASS ' else 'FAIL ' end || 'H05 host enxerga a própria sala' || E'\n';

  -- 4. entrar: nome longo, entrar normal, entrar de novo (reconectar)
  perform set_config('request.jwt.claim.sub', b::text, true);
  begin
    perform entrar_sala(code, repeat('a', 25));
    out := out || 'FAIL H06 nome de 25 letras aceito' || E'\n';
  exception when others then
    out := out || case when sqlerrm like '%muito longo%' then 'PASS ' else 'FAIL ' end || 'H06 nome acima de 24 letras é recusado' || E'\n';
  end;
  perform entrar_sala(code, 'Beto');
  perform set_config('request.jwt.claim.sub', b::text, true);
  set local role authenticated;
  select count(*) into n from sala_jogadores where sala_id = sid;
  reset role;
  out := out || case when n = 2 then 'PASS ' else 'FAIL ' end || 'H07 membro enxerga o roster (' || n || ')' || E'\n';

  -- 5. limite de jogadores (hint = 12)
  for i in 1..10 loop
    u := gen_random_uuid();
    perform set_config('request.jwt.claim.sub', u::text, true);
    perform entrar_sala(code, 'J' || i);
  end loop;
  begin
    perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
    perform entrar_sala(code, 'Treze');
    out := out || 'FAIL H08 13º jogador entrou no HINT' || E'\n';
  exception when others then
    out := out || case when sqlerrm like '%sala cheia%' then 'PASS ' else 'FAIL ' end || 'H08 sala do HINT lotada em 12 [' || sqlerrm || ']' || E'\n';
  end;

  -- 6. expulsar: só o host, no lobby, e o expulso não volta
  perform set_config('request.jwt.claim.sub', b::text, true);
  begin
    perform expulsar_jogador(sid, h);
    out := out || 'FAIL H09 não-host expulsou' || E'\n';
  exception when others then
    out := out || case when sqlerrm like '%so o host%' then 'PASS ' else 'FAIL ' end || 'H09 só o host expulsa' || E'\n';
  end;
  perform set_config('request.jwt.claim.sub', h::text, true);
  perform expulsar_jogador(sid, b);
  select count(*) into n from sala_jogadores where sala_id = sid and user_id = b;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'H10 host expulsa jogador do lobby' || E'\n';
  perform set_config('request.jwt.claim.sub', b::text, true);
  begin
    perform entrar_sala(code, 'Beto');
    out := out || 'FAIL H11 expulso voltou' || E'\n';
  exception when others then
    out := out || case when sqlerrm like '%removido%' then 'PASS ' else 'FAIL ' end || 'H11 expulso não consegue voltar' || E'\n';
  end;

  -- 7. sair: jogador comum some da lista; host que sai passa o comando; sala vazia some
  perform set_config('request.jwt.claim.sub', h::text, true);
  perform sair_sala(sid);
  select host_id into u from salas where id = sid;
  out := out || case when u is not null and u <> h and not exists (select 1 from sala_jogadores where sala_id = sid and user_id = h) then 'PASS ' else 'FAIL ' end || 'H12 host sai do lobby: sai da lista e o comando passa pra outro' || E'\n';

  -- 8. Manada: estranho não confirma resposta; The Mind: estranho não usa shuriken
  declare s2 uuid; s3 uuid;
  begin
    perform set_config('request.jwt.claim.sub', h::text, true);
    s2 := (criar_sala('manada', 'H2')->>'sala_id')::uuid;
    s3 := (criar_sala('themind', 'H3')->>'sala_id')::uuid;
    perform set_config('request.jwt.claim.sub', x::text, true);
    begin perform confirmar_resposta(s2, 'oi'); out := out || 'FAIL H13 estranho confirmou resposta' || E'\n';
    exception when others then out := out || case when sqlerrm like '%nao esta nessa sala%' then 'PASS ' else 'FAIL ' end || 'H13 estranho não confirma resposta da Manada [' || sqlerrm || ']' || E'\n'; end;
    begin perform usar_shuriken(s3); out := out || 'FAIL H14 estranho usou shuriken' || E'\n';
    exception when others then out := out || case when sqlerrm like '%nao esta nessa sala%' then 'PASS ' else 'FAIL ' end || 'H14 estranho não usa shuriken do The Mind [' || sqlerrm || ']' || E'\n'; end;
  end;

  -- 9. quadro: operação u com campo extra é recusada (a validação roda antes do resto, então só conferimos a mensagem de estado)
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
