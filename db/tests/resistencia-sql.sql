-- Resistência online (035): regras de 5 a 10, papéis secretos, votos, missões, ausências. O erro final desfaz tudo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
create or replace function pg_temp.st(sid uuid) returns jsonb language sql as $f$ select estado from salas where id = sid $f$;
create or replace function pg_temp.act(sid uuid, u uuid, acao text, dados jsonb default '{}') returns jsonb language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  return resist_acao(sid, (pg_temp.st(sid)->>'n')::int, acao, dados);
end $f$;
create or replace function pg_temp.avancar(sid uuid, u uuid) returns jsonb language plpgsql as $f$
begin
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid;
  perform pg_temp.as_user(u);
  return resist_avancar(sid);
end $f$;
-- todos os cartões que este usuário consegue ler, como authenticated (RLS)
create or replace function pg_temp.cartas(sid uuid, u uuid) returns jsonb language plpgsql as $f$
declare q jsonb;
begin
  perform pg_temp.as_user(u); set local role authenticated;
  select jsonb_agg(conteudo || jsonb_build_object('dono', user_id)) into q from rodada_carta where sala_id = sid;
  reset role; return q;
end $f$;
create or replace function pg_temp.recusa(u uuid, papel text, cmd text) returns boolean language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  begin
    execute format('set local role %I', papel); execute cmd; reset role; return false;
  exception when others then reset role; return true;
  end;
end $f$;
create or replace function pg_temp.recusa_acao(sid uuid, u uuid, acao text, dados jsonb default '{}') returns boolean language plpgsql as $f$
begin
  begin perform pg_temp.act(sid, u, acao, dados); return false;
  exception when others then return true; end;
end $f$;
create or replace function pg_temp.sala(p uuid[]) returns uuid language plpgsql as $f$
declare rr jsonb; i int;
begin
  perform pg_temp.as_user(p[1]); rr := criar_sala('resistencia', 'Ana');
  for i in 2..cardinality(p) loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  return (rr->>'sala_id')::uuid;
end $f$;
create or replace function pg_temp.sumir(sid uuid, u uuid) returns void language sql as $f$
  insert into sala_presenca(sala_id, user_id, visto) values (sid, u, now() - interval '10 minutes')
  on conflict (sala_id, user_id) do update set visto = excluded.visto
$f$;
create or replace function pg_temp.ok(cond boolean, nome text) returns text language sql as $f$
  select case when coalesce(cond, false) then 'PASS ' else 'FAIL ' end || nome || E'\n'
$f$;
create or replace function pg_temp.equipe(sid uuid) returns jsonb language sql as $f$
  select jsonb_build_object('ids', (select jsonb_agg(x) from (
    select x from jsonb_array_elements_text(pg_temp.st(sid)->'participantes') x limit (pg_temp.st(sid)->>'tamanho')::int) q))
$f$;

do $$
declare
  out text := ''; q int; p uuid[]; sid uuid; e jsonb; e0 jsonb; u uuid; partida int; passos int;
  papeis jsonb; regra jsonb; espioes uuid[]; leais uuid[]; lideres uuid[]; lider uuid;
  segredo boolean; rls boolean; rotacao boolean; vazou boolean; missao_ok boolean; estrategia text; venc text;
begin
  for q in 5..10 loop
    p := array(select gen_random_uuid() from generate_series(1, q));
    sid := pg_temp.sala(p);
    regra := resist_regra(q);
    segredo := true; rls := true; rotacao := true; vazou := false; missao_ok := true;
    foreach estrategia in array array['leais', 'traidores', 'rejeicoes'] loop
      perform pg_temp.as_user(p[1]); perform resist_iniciar(sid);
      e := pg_temp.st(sid);
      -- cada um lê só o próprio cartão
      papeis := '{}';
      foreach u in array p loop
        e0 := pg_temp.cartas(sid, u);
        if jsonb_array_length(e0) <> 1 or e0->0->>'dono' <> u::text then rls := false; end if;
        papeis := papeis || jsonb_build_object(u::text, e0->0->>'papel');
      end loop;
      espioes := array(select key::uuid from jsonb_each_text(papeis) where value = 'traidor');
      leais := array(select key::uuid from jsonb_each_text(papeis) where value = 'leal');
      if cardinality(espioes) <> (regra->>'traidores')::int then segredo := false; end if;
      foreach u in array p loop perform pg_temp.act(sid, u, 'pronto'); end loop;
      if pg_temp.st(sid)->>'fase' <> 'proposta' then missao_ok := false; end if;

      passos := 0; lider := null;
      while (select status from salas where id = sid) = 'em_andamento' and passos < 80 loop
        passos := passos + 1; e := pg_temp.st(sid);
        if e ? 'papeis' or e::text like '%"leal"%' or e::text like '%"traidor"%' or e::text like '%sabotar%' then vazou := true; end if;
        case e->>'fase'
          when 'proposta' then
            if lider is not null and (e->>'lider')::uuid <> (e->'participantes'->>(((
                 select i from generate_series(0, q - 1) i where e->'participantes'->>i = lider::text) + 1) % q))::uuid then rotacao := false; end if;
            lider := (e->>'lider')::uuid;
            if jsonb_array_length(e->'tamanhos') <> 5 or (e->>'tamanho')::int <> (regra->'missoes'->>((e->>'missao')::int - 1))::int
               or (e->>'falhas_necessarias')::int <> (regra->'falhas'->>((e->>'missao')::int - 1))::int then missao_ok := false; end if;
            perform pg_temp.act(sid, lider, 'equipe', pg_temp.equipe(sid));
          when 'votacao' then
            foreach u in array p loop
              perform pg_temp.act(sid, u, 'voto', jsonb_build_object('sim', estrategia <> 'rejeicoes'));
              if pg_temp.st(sid)->>'fase' = 'votacao' and pg_temp.st(sid)::text like '%"votos": {}%' then vazou := true; end if;
            end loop;
          when 'missao' then
            foreach u in array array(select x::uuid from jsonb_array_elements_text(e->'equipe') x) loop
              -- pra estratégia dos traidores, sabota com quantos traidores houver na equipe
              perform pg_temp.act(sid, u, 'missao', jsonb_build_object('sabotar', estrategia = 'traidores' and u = any(espioes)));
            end loop;
          when 'resultado' then
            if (e->'missoes'->-1->>'sucesso')::boolean <> ((e->'missoes'->-1->>'falhas')::int < (e->>'falhas_necessarias')::int) then missao_ok := false; end if;
            perform pg_temp.avancar(sid, p[1]);
          else exit;
        end case;
      end loop;
      e := pg_temp.st(sid); venc := e->>'vencedor';
      out := out || pg_temp.ok((select status from salas where id = sid) = 'finalizado'
        and case estrategia when 'leais' then venc = 'leais' when 'rejeicoes' then venc = 'traidores' and e->>'motivo' = 'rejeicoes' and (e->>'rejeicoes')::int = 5
              else venc in ('leais','traidores') end
        and e->'papeis' = papeis, format('%s jogadores partida %s termina (%s)', q, estrategia, venc));
      perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
      if exists (select 1 from rodada_carta where sala_id = sid) then segredo := false; end if;
    end loop;
    out := out || pg_temp.ok(segredo, q || ' quantidade de traidores certa e cartões apagados na nova partida')
      || pg_temp.ok(rls, q || ' cada um lê só o próprio cartão')
      || pg_temp.ok(rotacao, q || ' liderança roda em ordem')
      || pg_temp.ok(not vazou, q || ' estado público sem papel nem carta de missão')
      || pg_temp.ok(missao_ok, q || ' tamanhos e sabotagens seguem a tabela');
  end loop;
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

do $$
declare
  out text := ''; p uuid[] := array(select gen_random_uuid() from generate_series(1, 6)); sid uuid; e jsonb; e2 jsonb; u uuid;
  lider uuid; fora uuid; leal uuid; espiao uuid; n1 int; papel1 int; ids jsonb;
begin
  sid := pg_temp.sala(p);
  out := out || pg_temp.ok(pg_temp.recusa(p[2], 'authenticated', format('select resist_iniciar(%L)', sid)), 'só o host começa')
    || pg_temp.ok(pg_temp.recusa(p[1], 'anon', format('select resist_iniciar(%L)', sid)), 'anon não começa');
  perform pg_temp.sumir(sid, p[5]); perform pg_temp.sumir(sid, p[6]);
  out := out || pg_temp.ok(pg_temp.recusa(p[1], 'authenticated', format('select resist_iniciar(%L)', sid)), 'menos de 5 presentes não começa');
  delete from sala_presenca where sala_id = sid and user_id = p[5];
  perform pg_temp.as_user(p[1]); perform resist_iniciar(sid);
  e := pg_temp.st(sid); papel1 := (e->>'papel_n')::int;
  out := out || pg_temp.ok((e->'participantes') ? p[6]::text and jsonb_array_length(e->'participantes') = 6
    and exists (select 1 from rodada_carta where sala_id = sid and user_id = p[6]), 'quem está na sala com o celular bloqueado entra');
  update sala_presenca set visto = now() where sala_id = sid and user_id = p[6];
  out := out || pg_temp.ok(pg_temp.recusa_acao(sid, gen_random_uuid(), 'pronto'), 'quem não é da sala não age')
    || pg_temp.ok(pg_temp.recusa_acao(sid, p[1], 'voto', '{"sim":true}'), 'voto fora de hora recusado');
  perform pg_temp.avancar(sid, p[2]);
  e := pg_temp.st(sid); lider := (e->>'lider')::uuid;
  u := (select x::uuid from jsonb_array_elements_text(e->'participantes') x where x::uuid <> lider limit 1);
  ids := jsonb_build_object('ids', jsonb_build_array(lider, u));
  out := out || pg_temp.ok(pg_temp.recusa_acao(sid, u, 'equipe', ids), 'só o líder propõe')
    || pg_temp.ok(pg_temp.recusa_acao(sid, lider, 'equipe', jsonb_build_object('ids', jsonb_build_array(lider, lider))), 'equipe repetida recusada')
    || pg_temp.ok(pg_temp.recusa_acao(sid, lider, 'equipe', jsonb_build_object('ids', jsonb_build_array(lider, gen_random_uuid()))), 'equipe com quem está fora recusada')
    || pg_temp.ok(pg_temp.recusa_acao(sid, lider, 'equipe', jsonb_build_object('ids', jsonb_build_array(lider, u), 'x', repeat('a', 2000))), 'payload gigante recusado');
  -- líder some: passa a vez sem contar rejeição
  perform pg_temp.avancar(sid, p[1]);
  e := pg_temp.st(sid);
  out := out || pg_temp.ok(e->>'fase' = 'proposta' and (e->>'lider')::uuid <> lider and (e->>'rejeicoes')::int = 0, 'líder parado passa a vez sem rejeição');
  n1 := (e->>'n')::int; lider := (e->>'lider')::uuid;
  u := (select x::uuid from jsonb_array_elements_text(e->'participantes') x where x::uuid <> lider limit 1);
  ids := jsonb_build_object('ids', jsonb_build_array(lider, u));
  perform pg_temp.act(sid, lider, 'equipe', ids);
  perform pg_temp.as_user(lider);
  out := out || pg_temp.ok(resist_acao(sid, n1, 'equipe', ids)->>'fase' = 'votacao', 'toque duplo atrasado ignorado');
  -- empate reprova (2 x 2, um não vota)
  e := pg_temp.st(sid);
  perform pg_temp.act(sid, (e->'participantes'->>0)::uuid, 'voto', '{"sim":true}');
  perform pg_temp.act(sid, (e->'participantes'->>0)::uuid, 'voto', '{"sim":true}');
  perform pg_temp.act(sid, (e->'participantes'->>1)::uuid, 'voto', '{"sim":true}');
  perform pg_temp.act(sid, (e->'participantes'->>2)::uuid, 'voto', '{"sim":false}');
  perform pg_temp.act(sid, (e->'participantes'->>3)::uuid, 'voto', '{"sim":false}');
  e2 := pg_temp.st(sid);
  out := out || pg_temp.ok(e2->>'fase' = 'votacao' and not e2 ? 'ultimo_voto' and jsonb_array_length(e2->'votaram') = 4, 'voto fica escondido até fechar');
  perform pg_temp.avancar(sid, p[1]);
  e := pg_temp.st(sid);
  out := out || pg_temp.ok(e->>'fase' = 'proposta' and (e->>'rejeicoes')::int = 1 and (e->'ultimo_voto'->>'aprovada')::boolean = false, 'empate reprova');
  -- ninguém vota: não conta rejeição
  lider := (e->>'lider')::uuid;
  u := (select x::uuid from jsonb_array_elements_text(e->'participantes') x where x::uuid <> lider limit 1);
  perform pg_temp.act(sid, lider, 'equipe', jsonb_build_object('ids', jsonb_build_array(lider, u)));
  perform pg_temp.avancar(sid, p[1]);
  out := out || pg_temp.ok((pg_temp.st(sid)->>'rejeicoes')::int = 1, 'votação sem nenhum voto não vira rejeição');
  -- missão: leal não sabota; quem não joga conta como sucesso
  select user_id into espiao from rodada_carta where sala_id = sid and conteudo->>'papel' = 'traidor' limit 1;
  select user_id into leal from rodada_carta where sala_id = sid and conteudo->>'papel' = 'leal' limit 1;
  e := pg_temp.st(sid); lider := (e->>'lider')::uuid;
  perform pg_temp.act(sid, lider, 'equipe', jsonb_build_object('ids', jsonb_build_array(leal, espiao)));
  foreach u in array array(select x::uuid from jsonb_array_elements_text(e->'participantes') x) loop
    perform pg_temp.act(sid, u, 'voto', '{"sim":true}');
  end loop;
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'missao', 'maioria aprova e vai pra missão')
    || pg_temp.ok(pg_temp.recusa_acao(sid, leal, 'missao', '{"sabotar":true}'), 'leal não sabota')
    || pg_temp.ok(pg_temp.recusa_acao(sid, (select x::uuid from jsonb_array_elements_text(e->'participantes') x where x::uuid not in (leal, espiao) limit 1), 'missao', '{"sabotar":false}'), 'fora da equipe não joga carta');
  perform pg_temp.act(sid, espiao, 'missao', '{"sabotar":true}');
  perform pg_temp.act(sid, espiao, 'missao', '{"sabotar":false}'); -- não troca
  out := out || pg_temp.ok(pg_temp.recusa(leal, 'authenticated', 'select count(*) from rodada_resposta')
    and pg_temp.recusa(leal, 'authenticated', 'select count(*) from rodada_sala')
    and pg_temp.recusa(leal, 'authenticated', 'select count(*) from sorteio_historico')
    and pg_temp.recusa(leal, 'anon', 'select count(*) from rodada_carta')
    and pg_temp.recusa(leal, 'anon', 'select count(*) from sorteio_historico')
    and pg_temp.recusa(leal, 'authenticated', 'update rodada_carta set conteudo = ''{}''')
    and pg_temp.recusa(leal, 'authenticated', format('select resist_encerrar(%L,%L,%L)', sid, 'leais', 'x'))
    and pg_temp.recusa(leal, 'authenticated', format('select resist_apurar_missao(%L)', sid)), 'segredos e funções internas fechados');
  perform pg_temp.avancar(sid, p[1]);
  e := pg_temp.st(sid);
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and (e->'missoes'->0->>'falhas')::int = 1 and not (e->'missoes'->0->>'sucesso')::boolean, 'publica só o número de sabotagens');
  -- host some: qualquer um toca a nova partida depois do fim
  perform pg_temp.avancar(sid, p[2]);
  update salas set status = 'finalizado' where id = sid;
  perform pg_temp.sumir(sid, p[1]);
  perform pg_temp.as_user(p[2]); perform rodada_nova_partida(sid);
  update sala_presenca set visto = now() where sala_id = sid and user_id = p[6];
  perform resist_iniciar(sid);
  e := pg_temp.st(sid);
  out := out || pg_temp.ok((e->>'papel_n')::int > papel1 and (e->'participantes') ? p[1]::text, 'nova partida: cartão com chave nova, host bloqueado continua');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

do $$
declare out text := ''; p uuid[] := array(select gen_random_uuid() from generate_series(1, 5)); sid uuid; e jsonb; u uuid; i int;
begin
  sid := pg_temp.sala(p);
  perform pg_temp.as_user(p[1]); perform resist_iniciar(sid);
  update sala_presenca set visto = now() - interval '60 seconds' where sala_id = sid and user_id = p[5];
  insert into sala_presenca(sala_id, user_id, visto) values (sid, p[5], now() - interval '60 seconds')
    on conflict (sala_id, user_id) do update set visto = excluded.visto;
  for i in 1..4 loop perform pg_temp.act(sid, p[i], 'pronto'); end loop;
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' <> 'proposta', 'pronto espera o celular bloqueado');
  perform pg_temp.avancar(sid, p[1]); e := pg_temp.st(sid);
  perform pg_temp.act(sid, (e->>'lider')::uuid, 'equipe', jsonb_build_object('ids', to_jsonb(p[1:(e->>'tamanho')::int])));
  for i in 1..4 loop perform pg_temp.act(sid, p[i], 'voto', '{"sim":true}'); end loop;
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'votacao', 'voto espera o celular bloqueado');
  perform pg_temp.act(sid, p[5], 'voto', '{"sim":true}');
  e := pg_temp.st(sid);
  out := out || pg_temp.ok(e->>'fase' = 'missao', 'todos votaram: fecha antes do prazo');
  u := (e->'equipe'->>0)::uuid;
  perform pg_temp.act(sid, u, 'missao', '{"sabotar":false}');
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'missao', 'missão espera a equipe toda');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

do $$
declare out text; ruins text := ''; r record;
begin
  for r in select p.oid, p.proname, p.prosecdef, p.proconfig from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'resist\_%' loop
    if not coalesce(array_to_string(r.proconfig, ',') like '%search_path%', false) then ruins := ruins || r.proname || '(search_path) '; end if;
    if has_function_privilege('anon', r.oid, 'execute') then ruins := ruins || r.proname || '(anon) '; end if;
    if has_function_privilege('authenticated', r.oid, 'execute') and r.proname not in ('resist_iniciar', 'resist_acao', 'resist_avancar') then
      ruins := ruins || r.proname || '(authenticated) '; end if;
  end loop;
  out := pg_temp.ok(ruins = '', 'funções da Resistência sem acesso indevido ' || ruins);
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
