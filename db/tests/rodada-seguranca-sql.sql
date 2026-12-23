-- Achados da revisão do motor (034/037). O erro final desfaz tudo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
-- sala nova com n jogadores; p[1] é o host
create or replace function pg_temp.sala(jogo text, p uuid[]) returns uuid language plpgsql as $f$
declare rr jsonb; i int;
begin
  perform pg_temp.as_user(p[1]); rr := criar_sala(jogo, 'J1');
  for i in 2..cardinality(p) loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  perform pg_temp.as_user(p[1]);
  return (rr->>'sala_id')::uuid;
end $f$;
create or replace function pg_temp.sumir(sid uuid, u uuid) returns void language sql as $f$
  insert into sala_presenca(sala_id, user_id, visto) values (sid, u, now() - interval '90 seconds')
  on conflict (sala_id, user_id) do update set visto = excluded.visto
$f$;
create or replace function pg_temp.falha(cmd text) returns boolean language plpgsql as $f$
begin
  begin execute cmd; return false; exception when others then reset role; return true; end;
end $f$;

do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 4)); novo uuid := gen_random_uuid();
  sid uuid; s jsonb; e jsonb; out text := ''; q int; i int; vez uuid; n_vez jsonb := '{}'; ausente uuid; papeis_ok boolean := true;
begin
  -- 1: RPCs do motor antigo fechadas para os clientes
  select count(*) into q from pg_proc f where f.pronamespace = 'public'::regnamespace and f.proname like 'impostor\_%'
    and (has_function_privilege('authenticated', f.oid, 'execute') or has_function_privilege('anon', f.oid, 'execute'));
  out := out || case when q = 0 then 'PASS ' else 'FAIL ' end || 'S01 nenhuma impostor_* antiga executável: ' || q || E'\n';

  sid := pg_temp.sala('impostor', p);
  -- 7: config
  out := out || case when pg_temp.falha(format('select rodada_config(%L,''[1]'')', sid))
      and pg_temp.falha(format('select rodada_config(%L, jsonb_build_object(''x'', repeat(''a'', 5000)))', sid))
    then 'PASS ' else 'FAIL ' end || 'S02 config inválida ou grande recusada' || E'\n';
  perform rodada_config(sid, '{"impostores":1,"discussao":60,"total":3,"lixo":"x"}');
  out := out || case when not (select estado->'config' ? 'lixo' from salas where id = sid)
    then 'PASS ' else 'FAIL ' end || 'S03 chave fora da lista descartada' || E'\n';

  -- 10: ausente não recebe carta nem age
  perform pg_temp.sumir(sid, p[4]);
  s := rodada_iniciar(sid);
  select count(*) into q from rodada_carta where sala_id = sid and user_id = p[4];
  out := out || case when q = 0 and jsonb_array_length(s->'participantes') = 3 then 'PASS ' else 'FAIL ' end || 'S04 ausente fora do sorteio' || E'\n';
  -- 2: carta_n nulo ignorado
  e := rodada_acao(sid, 1, null, 'pronto');
  out := out || case when e = s then 'PASS ' else 'FAIL ' end || 'S05 carta_n nulo não muda nada' || E'\n';
  perform pg_temp.as_user(p[4]);
  out := out || case when pg_temp.falha(format('select rodada_acao(%L,1,%s,''pronto'')', sid, s->>'carta_n'))
    then 'PASS ' else 'FAIL ' end || 'S06 quem entrou depois não age na rodada' || E'\n';
  -- 3: trocar o voto
  update salas set estado = estado || '{"fase":"votacao"}' where id = sid;
  perform pg_temp.as_user(p[1]);
  perform rodada_acao(sid, 1, (s->>'carta_n')::int, 'voto', jsonb_build_object('alvo', p[2]));
  perform rodada_acao(sid, 1, (s->>'carta_n')::int, 'voto', jsonb_build_object('alvo', p[3]));
  out := out || case when (select count(*) from rodada_resposta a where a.sala_id = sid and a.user_id = p[1] and a.dados->>'alvo' = p[3]::text) = 1
    then 'PASS ' else 'FAIL ' end || 'S07 voto pode ser trocado' || E'\n';

  -- 5: recém-chegado entra no mínimo da sala, sem vantagem de peso
  update sorteio_historico set vezes = 5 where sala_id = sid and tipo = 'impostor';
  perform sorteio_justo(sid, 'impostor', p || novo, 1);
  select min(vezes) into q from sorteio_historico where sala_id = sid and tipo = 'impostor';
  out := out || case when q = 5 then 'PASS ' else 'FAIL ' end || 'S08 novato começa no mínimo atual: ' || q || E'\n';

  -- 11: sem ping, só vale a entrada recente
  delete from sala_presenca where sala_id = sid;
  update sala_jogadores set entrou_em = now() - interval '5 minutes' where sala_id = sid and user_id = p[4];
  out := out || case when not (p[4] = any(rodada_presentes(sid))) and p[1] = any(rodada_presentes(sid))
    then 'PASS ' else 'FAIL ' end || 'S09 visto nulo antigo conta como ausente' || E'\n';

  -- 9: jogo sem regras é recusado no início
  sid := pg_temp.sala('resistencia', p[1:3]);
  out := out || case when pg_temp.falha(format('select rodada_iniciar(%L)', sid))
      and coalesce((select estado->>'fase' from salas where id = sid), '') <> 'preparando'
    then 'PASS ' else 'FAIL ' end || 'S10 jogo sem regras não começa' || E'\n';

  -- 7: categorias repetidas
  sid := pg_temp.sala('mimica', p);
  e := rodada_config(sid, jsonb_build_object('tempo', 60, 'rodadas', 1, 'categorias',
         (select jsonb_agg(c.x) from (select categoria as x from rodada_itens where jogo = 'mimica' limit 1) c, generate_series(1, 30))));
  select jsonb_array_length(estado->'config'->'categorias') into q from salas where id = sid;
  out := out || case when q = 1 then 'PASS ' else 'FAIL ' end || 'S11 categorias sem repetição: ' || q || E'\n';

  -- 4: ritmo e teto de cartas
  perform rodada_config(sid, '{"tempo":60,"rodadas":1}');
  perform rodada_iniciar(sid);
  select estado into e from salas where id = sid; vez := (e->>'vez')::uuid;
  perform pg_temp.as_user(vez);
  e := rodada_acao(sid, 1, 0, 'comecar');
  for i in 1..5 loop e := rodada_acao(sid, 1, (e->>'carta_n')::int, 'pular'); end loop;
  out := out || case when e->>'carta_n' = '1' then 'PASS ' else 'FAIL ' end || 'S12 toques em rajada ignorados' || E'\n';
  for i in 1..80 loop
    exit when e->>'fase' <> 'jogando';
    update salas set estado = jsonb_set(estado, '{carta_em}', to_jsonb(clock_timestamp() - interval '2 seconds')) where id = sid;
    e := rodada_acao(sid, 1, (e->>'carta_n')::int, 'pular');
  end loop;
  out := out || case when e->>'fase' <> 'jogando' and jsonb_array_length(e->'log') <= 60
    then 'PASS ' else 'FAIL ' end || 'S13 teto de cartas por turno' || E'\n';

  -- 6 e 12: ausente não vira vez/adivinha/fiscal e os presentes jogam o mesmo tanto
  sid := pg_temp.sala('tabu', p || novo);
  perform rodada_config(sid, '{"tempo":60,"rodadas":2}');
  perform rodada_iniciar(sid);
  ausente := novo;
  for i in 1..20 loop
    select estado into e from salas where id = sid;
    exit when e->>'fase' = 'fim';
    if e->>'fase' = 'preparo' then
      if i > 1 then
        papeis_ok := papeis_ok and ausente not in ((e->>'vez')::uuid, (e->>'adivinha')::uuid, (e->>'fiscal')::uuid);
      end if;
      n_vez := jsonb_set(n_vez, array[e->>'vez'], to_jsonb(coalesce((n_vez->>(e->>'vez'))::int, 0) + 1));
      if i = 1 then perform pg_temp.sumir(sid, ausente); end if;
      perform pg_temp.as_user((e->>'vez')::uuid);
      e := rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, 'comecar');
    end if;
    update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 minute')) where id = sid;
    perform pg_temp.as_user(p[1]); perform rodada_avancar(sid);
    select estado into e from salas where id = sid;
    if e->>'fase' = 'resumo' then
      update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 minute')) where id = sid;
      perform rodada_avancar(sid);
    end if;
  end loop;
  out := out || case when papeis_ok then 'PASS ' else 'FAIL ' end || 'S14 ausente não vira vez, adivinha nem fiscal' || E'\n';
  select count(*) into q from unnest(p) x where coalesce((n_vez->>x::text)::int, 0) <> 2;
  out := out || case when e->>'fase' = 'fim' and q = 0 then 'PASS ' else 'FAIL ' end || 'S15 presentes com o mesmo número de vezes ' || n_vez::text || E'\n';

  -- 2: o início antigo não serve pros jogos novos
  sid := pg_temp.sala('impostor', p[1:3]);
  out := out || case when pg_temp.falha(format('select iniciar_partida(%L)', sid))
      and (select status from salas where id = sid) = 'lobby'
    then 'PASS ' else 'FAIL ' end || 'S16 início antigo recusado' || E'\n';

  -- 6 no Impostor: um celular travado não encerra a partida; sumiço longo encerra
  perform rodada_iniciar(sid);
  perform pg_temp.sumir(sid, p[3]);
  perform rodada_abrir_impostor(sid, 2);
  out := out || case when (select status from salas where id = sid) = 'em_andamento'
    then 'PASS ' else 'FAIL ' end || 'S17 parado 90 s segue na partida de Impostor' || E'\n';
  update sala_presenca set visto = now() - interval '20 minutes' where sala_id = sid and user_id = p[3];
  select ponteiro into q from rodada_sala where sala_id = sid;
  perform rodada_abrir_impostor(sid, 3);
  out := out || case when (select status = 'finalizado' and estado ? 'aviso' from salas where id = sid)
      and (select ponteiro from rodada_sala where sala_id = sid) = q
    then 'PASS ' else 'FAIL ' end || 'S18 sumiço longo encerra sem gastar palavra' || E'\n';

  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
