-- Mímica e Tabu online (037): segredo, papéis, toques, ausências, 3 partidas e banco sem repetir.
-- O erro final desfaz tudo. now() fica parado no bloco, então o tempo é vencido mexendo em estado.fim.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
create or replace function pg_temp.st(sid uuid) returns jsonb language sql as $f$ select estado from salas where id = sid $f$;
create or replace function pg_temp.vencer(sid uuid, atraso int) returns void language sql as $f$
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - make_interval(secs => atraso))) where id = sid
$f$;
create or replace function pg_temp.act(sid uuid, u uuid, acao text, dados jsonb default '{}') returns jsonb language plpgsql as $f$
declare e jsonb := pg_temp.st(sid);
begin
  -- passa o ritmo mínimo por carta (now() fica parado no bloco)
  if e ? 'carta_em' then update salas set estado = jsonb_set(estado, '{carta_em}', to_jsonb(clock_timestamp() - interval '2 seconds')) where id = sid; end if;
  perform pg_temp.as_user(u);
  return rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, acao, dados);
end $f$;
create or replace function pg_temp.avancar(sid uuid, u uuid) returns jsonb language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  return rodada_avancar(sid);
end $f$;
create or replace function pg_temp.palavra(sid uuid) returns text language sql as $f$
  select c.conteudo->>'palavra' from rodada_carta c join salas s on s.id = c.sala_id
   where s.id = sid and c.n = (s.estado->>'n')::int and c.user_id = (s.estado->>'vez')::uuid
     and c.conteudo->>'carta_n' = s.estado->>'carta_n'
$f$;
create or replace function pg_temp.lidas(sid uuid, u uuid) returns int language plpgsql as $f$
declare q int; e jsonb := pg_temp.st(sid);
begin
  perform pg_temp.as_user(u); set local role authenticated;
  select count(*) into q from rodada_carta where sala_id = sid and n = (e->>'n')::int and conteudo->>'carta_n' = e->>'carta_n';
  reset role; return q;
end $f$;
-- true quando o comando é recusado
create or replace function pg_temp.recusa(u uuid, papel text, cmd text) returns boolean language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  begin
    execute format('set local role %I', papel); execute cmd; reset role; return false;
  exception when others then reset role; return true;
  end;
end $f$;

do $$
declare
  p uuid[]; esp uuid := gen_random_uuid(); sid uuid; code text; rr jsonb; e jsonb; e2 jsonb; out text := '';
  jg text; partida int; i int; turnos int; vez uuid; fiscal uuid; adv uuid; outro uuid; w text; dadas text[]; pts int; k int;
  vazou int; segredo_ok boolean; papeis_ok boolean; u uuid; ausente uuid; ultima text; q int;
begin
  foreach jg in array array['mimica','tabu'] loop
    p := array(select gen_random_uuid() from generate_series(1, 4));
    perform pg_temp.as_user(p[1]); rr := criar_sala(jg, 'Ana'); sid := (rr->>'sala_id')::uuid; code := rr->>'codigo';
    for i in 2..4 loop perform pg_temp.as_user(p[i]); perform entrar_sala(code, 'J' || i); end loop;

    out := out || case when pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"tempo":10}'))
        and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"categorias":[]}'))
        and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"categorias":["nada"]}'))
      then 'PASS ' else 'FAIL ' end || jg || ' configuração inválida recusada' || E'\n';
    out := out || case when pg_temp.recusa(p[1], 'authenticated', format('select rodada_dar_carta(%L)', sid))
        and pg_temp.recusa(p[1], 'authenticated', 'select count(*) from rodada_itens')
        and pg_temp.recusa(p[1], 'authenticated', 'select count(*) from rodada_sala')
        and pg_temp.recusa(p[1], 'anon', 'select count(*) from rodada_carta')
      then 'PASS ' else 'FAIL ' end || jg || ' função interna, banco, baralho e anon bloqueados' || E'\n';

    dadas := '{}'; vazou := 0; segredo_ok := true; papeis_ok := true;
    for partida in 1..3 loop
      perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"rodadas":1,"tempo":60}'); e := rodada_iniciar(sid);
      e := pg_temp.st(sid); turnos := 0;
      while (select status from salas where id = sid) = 'em_andamento' and turnos < 20 loop
        vez := (e->>'vez')::uuid; turnos := turnos + 1;
        e := pg_temp.act(sid, vez, 'comecar');
        fiscal := (e->>'fiscal')::uuid; adv := (e->>'adivinha')::uuid;
        if jg = 'tabu' and (fiscal is null or adv is null or fiscal = vez or adv = vez or adv = fiscal) then papeis_ok := false; end if;
        for k in 1..3 loop
          w := pg_temp.palavra(sid); dadas := dadas || w;
          if w is null or position(to_jsonb(w)::text in e::text) > 0 then vazou := vazou + 1; end if;
          foreach u in array p loop
            if pg_temp.lidas(sid, u) <> (case when u = vez or u = fiscal then 1 else 0 end) then segredo_ok := false; end if;
          end loop;
          if pg_temp.lidas(sid, esp) <> 0 then segredo_ok := false; end if;
          if k = 1 then e := pg_temp.act(sid, vez, 'acertou', jsonb_build_object('quem', (select x from unnest(p) x where x <> vez limit 1)));
          elsif k = 2 then e := pg_temp.act(sid, vez, 'pular');
          elsif jg = 'tabu' then e := pg_temp.act(sid, fiscal, 'proibida');
          else e := pg_temp.act(sid, vez, 'pular'); end if;
        end loop;
        dadas := dadas || pg_temp.palavra(sid);
        perform pg_temp.vencer(sid, 3); e := pg_temp.avancar(sid, p[2]);
        e2 := pg_temp.avancar(sid, p[3]);
        if e->>'fase' <> 'resumo' or e2->>'n' <> e->>'n' then papeis_ok := false; end if;
        perform pg_temp.as_user(p[1]); e := rodada_proxima(sid);
      end loop;
      e := pg_temp.st(sid);
      out := out || case when turnos = 4 and e->>'fase' = 'fim' and (select status from salas where id = sid) = 'finalizado'
        then 'PASS ' else 'FAIL ' end || jg || ' partida ' || partida || ' completa em ' || turnos || ' turnos' || E'\n';
      perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
    end loop;
    out := out || case when segredo_ok then 'PASS ' else 'FAIL ' end || jg || ' só quem pode ver lê a carta' || E'\n';
    out := out || case when vazou = 0 then 'PASS ' else 'FAIL ' end || jg || ' palavra atual fora do estado público' || E'\n';
    out := out || case when papeis_ok then 'PASS ' else 'FAIL ' end || jg || ' papéis distintos e avançar idempotente' || E'\n';
    select count(*) - count(distinct x) into q from unnest(dadas) x;
    out := out || case when q = 0 and cardinality(dadas) = 48 then 'PASS ' else 'FAIL ' end || jg || ' 48 cartas em 3 partidas sem repetir: ' || q || E'\n';

    -- Toques repetidos, fora da vez e tolerância do tempo.
    perform pg_temp.as_user(p[1]); perform rodada_iniciar(sid); e := pg_temp.st(sid); vez := (e->>'vez')::uuid;
    outro := (select x from unnest(p) x where x <> vez limit 1);
    out := out || case when pg_temp.recusa(outro, 'authenticated', format('select rodada_acao(%L,1,0,''comecar'')', sid))
      then 'PASS ' else 'FAIL ' end || jg || ' só o jogador da vez começa' || E'\n';
    perform pg_temp.as_user(vez); e := rodada_acao(sid, 1, 0, 'comecar'); e2 := rodada_acao(sid, 1, 0, 'comecar');
    out := out || case when e->>'carta_n' = '1' and e2->>'carta_n' = '1' then 'PASS ' else 'FAIL ' end || jg || ' toque duplo em começar' || E'\n';
    fiscal := (e->>'fiscal')::uuid; adv := coalesce((e->>'adivinha')::uuid, outro);
    out := out || case when pg_temp.recusa(outro, 'authenticated', format('select rodada_acao(%L,1,1,''pular'')', sid))
        and pg_temp.recusa(adv, 'authenticated', format('select rodada_acao(%L,1,1,''acertou'',%L)', sid, jsonb_build_object('quem', adv)))
        and pg_temp.recusa(esp, 'authenticated', format('select rodada_acao(%L,1,1,''pular'')', sid))
        and pg_temp.recusa(vez, 'authenticated', format('select rodada_acao(%L,1,1,''proibida'')', sid))
        and pg_temp.recusa(outro, 'anon', format('select rodada_acao(%L,1,1,''pular'')', sid))
      then 'PASS ' else 'FAIL ' end || jg || ' ações fora da vez recusadas' || E'\n';
    update salas set estado = jsonb_set(estado, '{carta_em}', to_jsonb(clock_timestamp() - interval '2 seconds')) where id = sid;
    if jg = 'mimica' then
      out := out || case when pg_temp.recusa(vez, 'authenticated', format('select rodada_acao(%L,1,1,''acertou'',%L)', sid, jsonb_build_object('quem', vez)))
          and pg_temp.recusa(vez, 'authenticated', format('select rodada_acao(%L,1,1,''acertou'',%L)', sid, jsonb_build_object('quem', esp)))
        then 'PASS ' else 'FAIL ' end || jg || ' quem acertou precisa ser outro da sala' || E'\n';
    end if;
    e := pg_temp.act(sid, vez, 'acertou', jsonb_build_object('quem', adv));
    perform pg_temp.as_user(vez);
    e2 := rodada_acao(sid, 1, 1, 'acertou', jsonb_build_object('quem', adv));
    if jg = 'tabu' then perform pg_temp.as_user(fiscal); e2 := rodada_acao(sid, 1, 1, 'proibida'); end if;
    out := out || case when (e2->'placar'->>vez::text)::int = 1 and (e2->'placar'->>adv::text)::int = 1 and e2->>'carta_n' = '2'
      then 'PASS ' else 'FAIL ' end || jg || ' toque duplo / descritor e fiscal na mesma carta contam uma vez' || E'\n';
    if jg = 'tabu' then
      e := pg_temp.act(sid, fiscal, 'proibida');
      out := out || case when (e->'placar'->>vez::text)::int = 0 and (e->'placar'->>adv::text)::int = 0
        then 'PASS ' else 'FAIL ' end || 'tabu proibida tira 1 de descritor e adivinha' || E'\n';
    end if;
    q := (pg_temp.st(sid)->>'carta_n')::int;
    perform pg_temp.vencer(sid, 5); e := pg_temp.act(sid, vez, 'acertou', jsonb_build_object('quem', adv));
    out := out || case when e->>'carta_n' = q::text and e->>'fase' = 'jogando' then 'PASS ' else 'FAIL ' end || jg || ' depois da tolerância não conta' || E'\n';
    pts := (e->'placar'->>vez::text)::int;
    perform pg_temp.vencer(sid, 1); e := pg_temp.act(sid, vez, 'acertou', jsonb_build_object('quem', adv));
    out := out || case when (e->'placar'->>vez::text)::int = pts + 1 and e->>'fase' = 'resumo' and e->>'carta_n' = q::text
      then 'PASS ' else 'FAIL ' end || jg || ' na tolerância pontua sem carta nova' || E'\n';
    out := out || case when pg_temp.recusa(p[2], 'authenticated', format('select rodada_proxima(%L)', sid))
      then 'PASS ' else 'FAIL ' end || jg || ' só o host pula o resumo' || E'\n';

    -- Ausências: quem é o próximo some (ping velho) antes do turno abrir.
    perform pg_temp.vencer(sid, 3); e := pg_temp.avancar(sid, p[1]); ausente := (e->>'vez')::uuid;
    update sala_presenca set visto = now() - interval '10 minutes' where sala_id = sid and user_id = ausente;
    insert into sala_presenca(sala_id, user_id, visto) values (sid, ausente, now() - interval '10 minutes') on conflict (sala_id, user_id) do update set visto = excluded.visto;
    -- Some no preparo: o tempo vence e a vez passa sem travar.
    perform pg_temp.vencer(sid, 3); e2 := pg_temp.avancar(sid, (select x from unnest(p) x where x <> ausente limit 1));
    out := out || case when e2->>'fase' = 'preparo' and (e2->>'vez')::uuid <> ausente and (e2->>'n')::int = (e->>'n')::int + 1
        and coalesce(e2->>'fiscal', '') <> ausente::text and coalesce(e2->>'adivinha', '') <> ausente::text
      then 'PASS ' else 'FAIL ' end || jg || ' ausente no preparo perde a vez e não recebe papel' || E'\n';
    -- Parado há 90 s (tela bloqueada assistindo) continua na partida.
    insert into sala_presenca(sala_id, user_id, visto) values (sid, ausente, now() - interval '90 seconds') on conflict (sala_id, user_id) do update set visto = excluded.visto;
    out := out || case when exists (select 1 from unnest(rodada_presentes(sid, rodada_janela_larga(sid))) r where r = ausente)
      then 'PASS ' else 'FAIL ' end || jg || ' parado 90 s segue presente' || E'\n';
    update sala_presenca set visto = now() where sala_id = sid;
    -- O jogador da vez é removido no meio do turno.
    vez := (e2->>'vez')::uuid; e := pg_temp.act(sid, vez, 'comecar');
    delete from sala_jogadores where sala_id = sid and user_id = vez;
    u := (select x from unnest(p) x where x <> vez limit 1);
    perform pg_temp.vencer(sid, 3); e := pg_temp.avancar(sid, u); perform pg_temp.vencer(sid, 3); e := pg_temp.avancar(sid, u);
    out := out || case when (e->>'vez') is distinct from vez::text and e->>'fase' in ('preparo', 'fim') then 'PASS ' else 'FAIL ' end || jg || ' removido no meio do turno não trava' || E'\n';
    -- Com menos de 3 presentes a partida encerra com aviso.
    delete from sala_jogadores where sala_id = sid and user_id = (select x from unnest(p) x where x <> vez and x <> u limit 1);
    if (select status from salas where id = sid) = 'em_andamento' then
      perform pg_temp.vencer(sid, 3); e := pg_temp.avancar(sid, u);
      if e->>'fase' = 'jogando' or e->>'fase' = 'resumo' then perform pg_temp.vencer(sid, 3); e := pg_temp.avancar(sid, u); end if;
    end if;
    e := pg_temp.st(sid);
    out := out || case when e->>'fase' = 'fim' and (select status from salas where id = sid) = 'finalizado' then 'PASS ' else 'FAIL ' end || jg || ' menos de 3 encerra' || E'\n';
  end loop;

  -- Banco pequeno: esgota sem repetir, atravessa "Nova partida" e não repete a última ao recomeçar.
  insert into rodada_itens(jogo, categoria, conteudo) select 'mimica', 'teste', jsonb_build_object('palavra', 'T' || g) from generate_series(1, 4) g;
  p := array(select gen_random_uuid() from generate_series(1, 3));
  perform pg_temp.as_user(p[1]); rr := criar_sala('mimica', 'Ana'); sid := (rr->>'sala_id')::uuid; code := rr->>'codigo';
  for i in 2..3 loop perform pg_temp.as_user(p[i]); perform entrar_sala(code, 'J' || i); end loop;
  dadas := '{}';
  for partida in 1..2 loop
    perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"rodadas":1,"categorias":["teste"]}'); perform rodada_iniciar(sid);
    vez := (pg_temp.st(sid)->>'vez')::uuid; perform pg_temp.act(sid, vez, 'comecar'); dadas := dadas || pg_temp.palavra(sid);
    for k in 1..(case partida when 1 then 1 else 3 end) loop perform pg_temp.act(sid, vez, 'pular'); dadas := dadas || pg_temp.palavra(sid); end loop;
    update salas set status = 'finalizado' where id = sid; perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
  end loop;
  select count(distinct x) into q from unnest(dadas[1:4]) x;
  out := out || case when q = 4 then 'PASS ' else 'FAIL ' end || 'banco pequeno: 4 cartas distintas atravessando nova partida: ' || q || E'\n';
  out := out || case when dadas[5] is not null and dadas[5] <> dadas[4] and dadas[6] <> dadas[5] then 'PASS ' else 'FAIL ' end || 'banco esgotado recomeça sem repetir a última' || E'\n';

  select count(*) into q from rodada_itens where jogo in ('mimica','tabu') and categoria <> 'teste';
  out := out || case when q = 1024 then 'PASS ' else 'FAIL ' end || 'seed tem as 1024 cartas de src/data: ' || q || E'\n';
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
