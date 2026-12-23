-- Jogo da Nota, Quem Sou Eu e Papelitos online (040): 3 partidas cada com "Nova partida", segredo,
-- ausências, toque duplo, fora da vez e permissões. O erro final desfaz tudo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
create or replace function pg_temp.st(sid uuid) returns jsonb language sql as $f$ select estado from salas where id = sid $f$;
create or replace function pg_temp.vencer(sid uuid) returns void language sql as $f$
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid
$f$;
create or replace function pg_temp.act(sid uuid, u uuid, acao text, dados jsonb default '{}') returns jsonb language plpgsql as $f$
declare e jsonb := pg_temp.st(sid);
begin
  if e ? 'carta_em' then update salas set estado = jsonb_set(estado, '{carta_em}', to_jsonb(clock_timestamp() - interval '2 seconds')) where id = sid; end if;
  perform pg_temp.as_user(u);
  return rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, acao, dados);
end $f$;
create or replace function pg_temp.avancar(sid uuid, u uuid) returns jsonb language plpgsql as $f$
declare e jsonb;
begin
  perform pg_temp.vencer(sid); e := pg_temp.st(sid);
  perform pg_temp.as_user(u);
  return rodada_avancar(sid, (e->>'n')::int, (e->>'carta_n')::int);
end $f$;
-- a própria carta, lida como authenticated (RLS)
create or replace function pg_temp.carta(sid uuid, u uuid) returns jsonb language plpgsql as $f$
declare q jsonb; e jsonb := pg_temp.st(sid);
begin
  perform pg_temp.as_user(u); set local role authenticated;
  select jsonb_agg(conteudo) into q from rodada_carta where sala_id = sid and n = (e->>'n')::int;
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
create or replace function pg_temp.sala(jg text, p uuid[]) returns uuid language plpgsql as $f$
declare rr jsonb; i int;
begin
  perform pg_temp.as_user(p[1]); rr := criar_sala(jg, 'Ana');
  for i in 2..cardinality(p) loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  return (rr->>'sala_id')::uuid;
end $f$;
create or replace function pg_temp.sumir(sid uuid, u uuid, seg int) returns void language sql as $f$
  insert into sala_presenca(sala_id, user_id, visto) values (sid, u, now() - make_interval(secs => seg))
  on conflict (sala_id, user_id) do update set visto = excluded.visto
$f$;
create or replace function pg_temp.ok(cond boolean, nome text) returns text language sql as $f$
  select case when coalesce(cond, false) then 'PASS ' else 'FAIL ' end || nome || E'\n'
$f$;
create or replace function pg_temp.bloqueios(sid uuid, u uuid) returns boolean language sql as $f$
  select pg_temp.recusa(u, 'authenticated', 'select count(*) from rodada_sala')
     and pg_temp.recusa(u, 'authenticated', 'select count(*) from rodada_resposta')
     and pg_temp.recusa(u, 'authenticated', 'select count(*) from rodada_itens')
     and pg_temp.recusa(u, 'anon', 'select count(*) from rodada_carta')
     and pg_temp.recusa(u, 'anon', format('select rodada_iniciar(%L)', sid))
     and pg_temp.recusa(u, 'authenticated', format('select rodada_iniciar_grupo(%L)', sid))
     and pg_temp.recusa(u, 'authenticated', format('select rodada_acao_grupo(%L,%L,%L)', sid, 'acertou', '{}'))
     and pg_temp.recusa(u, 'authenticated', format('select rodada_avancar_grupo(%L)', sid))
$f$;

-- ------------------------------------------------------------------ Jogo da Nota
do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 4));
  sid uuid; e jsonb; e2 jsonb; out text := ''; partida int; turnos int; vez uuid; u uuid; outros uuid[]; nota int;
  vazou int := 0; rls boolean := true; pontos boolean := true; antes jsonb; temas text[] := '{}'; vezes jsonb; fora boolean := true;
begin
  sid := pg_temp.sala('nota', p);
  perform pg_temp.as_user(p[1]);
  out := out || pg_temp.ok(
        pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"tempo":10}'))
    and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"rodadas":99}'))
    and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"rodadas":"2"}'))
    and pg_temp.recusa(p[2], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"rodadas":1}'))
    and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, jsonb_build_object('x', repeat('a', 5000)))), 'nota configuração inválida recusada');
  perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"rodadas":1,"tempo":60,"lixo":"x"}');
  out := out || pg_temp.ok(not pg_temp.st(sid)->'config' ? 'lixo', 'nota chave desconhecida não entra no estado');

  for partida in 1..3 loop
    perform pg_temp.as_user(p[1]); perform rodada_iniciar(sid); turnos := 0; vezes := '{}';
    while (select status from salas where id = sid) = 'em_andamento' and turnos < 12 loop
      e := pg_temp.st(sid); turnos := turnos + 1; vez := (e->>'vez')::uuid;
      vezes := vezes || jsonb_build_object(vez::text, coalesce((vezes->>vez::text)::int, 0) + 1);
      temas := temas || (e->'tema'->>'tema');
      outros := array(select x from unnest(p) x where x <> vez);
      nota := (pg_temp.carta(sid, vez)->0->>'nota')::int;
      if nota is null or e->>'resultado' is not null or e ? 'nota' then vazou := vazou + 1; end if;
      foreach u in array outros loop if pg_temp.carta(sid, u) is not null then rls := false; end if; end loop;
      if not (pg_temp.recusa_acao(sid, vez, 'palpite', '{"nota":1}')
          and pg_temp.recusa_acao(sid, outros[1], 'palpite', '{"nota":11}')
          and pg_temp.recusa_acao(sid, outros[1], 'palpite', '{"nota":"5"}')
          and pg_temp.recusa_acao(sid, outros[1], 'palpite', '{"nota":5.5}')
          and pg_temp.recusa_acao(sid, outros[1], 'acertou')
          and pg_temp.recusa_acao(sid, gen_random_uuid(), 'palpite', '{"nota":1}')) then fora := false; end if;
      antes := e->'placar';
      perform pg_temp.act(sid, outros[1], 'palpite', jsonb_build_object('nota', (nota + 1) % 11));
      perform pg_temp.act(sid, outros[1], 'palpite', jsonb_build_object('nota', nota)); -- troca
      perform pg_temp.act(sid, outros[1], 'palpite', jsonb_build_object('nota', nota)); -- toque duplo
      perform pg_temp.act(sid, outros[2], 'palpite', jsonb_build_object('nota', (nota + 1) % 11));
      e2 := pg_temp.st(sid);
      if e2->>'fase' <> 'palpite' or jsonb_array_length(e2->'responderam') <> 2 or e2->>'resultado' is not null
         or e2 ? 'palpites' then vazou := vazou + 1; end if;
      e2 := pg_temp.act(sid, outros[3], 'palpite', jsonb_build_object('nota', nota));
      if e2->>'fase' <> 'resumo' or (e2->'resultado'->>'nota')::int <> nota
         or (e2->'placar'->>vez::text)::int - (antes->>vez::text)::int <> 2
         or (e2->'placar'->>outros[1]::text)::int - (antes->>outros[1]::text)::int <> 1
         or (e2->'placar'->>outros[2]::text)::int <> (antes->>outros[2]::text)::int then pontos := false; end if;
      -- palpite depois da revelação não vale
      if not pg_temp.recusa_acao(sid, outros[2], 'palpite', jsonb_build_object('nota', nota)) then pontos := false; end if;
      perform pg_temp.avancar(sid, p[2]);
      -- avanço repetido com n antigo não pula turno
      perform pg_temp.as_user(p[3]); perform rodada_avancar(sid, (e->>'n')::int, (e->>'carta_n')::int);
    end loop;
    out := out || pg_temp.ok(turnos = 4 and (select count(*) from jsonb_each_text(vezes) where value = '1') = 4
      and pg_temp.st(sid)->>'fase' = 'fim', 'nota partida ' || partida || ': uma vez para cada e termina');
    perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
    perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"rodadas":1,"tempo":60}');
  end loop;
  out := out || pg_temp.ok(vazou = 0, 'nota não aparece no estado antes da revelação');
  out := out || pg_temp.ok(rls, 'nota só quem está na vez lê a carta');
  out := out || pg_temp.ok(fora, 'nota fora da vez, tipo errado e estranho recusados');
  out := out || pg_temp.ok(pontos, 'nota pontos certos, sem palpite após revelar');
  out := out || pg_temp.ok((select count(distinct t) from unnest(temas) t) = 12, 'nota temas sem repetir em 3 partidas');
  out := out || pg_temp.ok(pg_temp.bloqueios(sid, p[1]), 'nota tabelas e funções internas bloqueadas');

  -- ausências
  perform pg_temp.as_user(p[1]); perform rodada_iniciar(sid); e := pg_temp.st(sid); vez := (e->>'vez')::uuid;
  outros := array(select x from unnest(p) x where x <> vez);
  perform pg_temp.sumir(sid, outros[3], 60);
  perform pg_temp.act(sid, outros[1], 'palpite', '{"nota":1}'); e := pg_temp.act(sid, outros[2], 'palpite', '{"nota":2}');
  out := out || pg_temp.ok(e->>'fase' = 'palpite', 'nota espera quem está com a tela apagada');
  perform pg_temp.sumir(sid, outros[3], 900); e := pg_temp.act(sid, outros[2], 'palpite', '{"nota":2}');
  out := out || pg_temp.ok(e->>'fase' = 'resumo', 'nota ausente não trava o palpite');
  e := pg_temp.avancar(sid, outros[1]);
  out := out || pg_temp.ok((e->>'vez')::uuid <> outros[3], 'nota ausente não é escolhido');
  vez := (e->>'vez')::uuid; antes := e->'placar';
  perform pg_temp.sumir(sid, vez, 600);
  e := pg_temp.avancar(sid, (select x from unnest(p) x where x <> vez limit 1));
  out := out || pg_temp.ok(e->'resultado'->'anulada' = 'true'::jsonb and e->'placar' = antes, 'nota quem sumiu na própria vez anula a rodada');
  foreach u in array p loop if u <> p[1] then perform pg_temp.sumir(sid, u, 900); end if; end loop;
  e := pg_temp.avancar(sid, p[1]);
  out := out || pg_temp.ok(e->>'fase' = 'fim' and e->>'aviso' is not null, 'nota menos de 3 encerra com aviso');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

-- ------------------------------------------------------------------ Quem Sou Eu
do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 4));
  sid uuid; e jsonb; e2 jsonb; out text := ''; partida int; turnos int; vez uuid; u uuid; outros uuid[]; nome text; c jsonb;
  vazou int := 0; rls boolean := true; pontos boolean := true; regras boolean := true; nomes text[] := '{}'; antes int; novo uuid;
begin
  sid := pg_temp.sala('quemsoueu', p);
  out := out || pg_temp.ok(
        pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"voltas":0}'))
    and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"tempo":1000}'))
    and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"tempo":null}')), 'quemsoueu configuração inválida recusada');
  for partida in 1..3 loop
    perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"voltas":2,"tempo":60}'); perform rodada_iniciar(sid); turnos := 0;
    while (select status from salas where id = sid) = 'em_andamento' and turnos < 20 loop
      e := pg_temp.st(sid); turnos := turnos + 1; vez := (e->>'vez')::uuid;
      outros := array(select x from unnest(p) x where x <> vez);
      nome := pg_temp.carta(sid, outros[1])->0->'personagens'->>vez::text;
      nomes := nomes || nome;
      if nome is null or position(to_jsonb(nome)::text in e::text) > 0 then vazou := vazou + 1; end if;
      foreach u in array p loop
        c := pg_temp.carta(sid, u);
        if jsonb_array_length(c) <> 1 or c->0->'personagens' ? u::text
           or (select count(*) from jsonb_object_keys(c->0->'personagens')) <> 3 then rls := false; end if;
      end loop;
      if not (pg_temp.recusa_acao(sid, vez, 'acertou') and pg_temp.recusa_acao(sid, gen_random_uuid(), 'acertou')
          and pg_temp.recusa_acao(sid, outros[2], case when outros[2] = p[1] then 'x' else 'passar' end)
          and pg_temp.recusa_acao(sid, outros[1], 'palpite')) then regras := false; end if;
      -- toque imediato (antes do ritmo mínimo) não vale
      perform pg_temp.as_user(outros[1]); e2 := rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, 'acertou', '{}');
      if e2->>'fase' <> 'jogando' then regras := false; end if;
      antes := (e->'placar'->>vez::text)::int;
      if turnos % 3 = 0 then e2 := pg_temp.act(sid, vez, 'passar');
      elsif turnos % 3 = 1 then e2 := pg_temp.act(sid, outros[1], 'acertou');
      else e2 := pg_temp.avancar(sid, outros[1]); end if;
      if e2->>'fase' <> 'resumo' or e2->'resultado'->>'personagem' <> nome
         or (e2->'placar'->>vez::text)::int - antes <> (case when turnos % 3 = 1 then 1 else 0 end) then pontos := false; end if;
      if not pg_temp.recusa_acao(sid, outros[2], 'acertou') then pontos := false; end if;
      perform pg_temp.avancar(sid, outros[1]);
    end loop;
    out := out || pg_temp.ok(turnos = 8 and pg_temp.st(sid)->>'fase' = 'fim', 'quemsoueu partida ' || partida || ': 2 voltas de 4 turnos');
    perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
  end loop;
  out := out || pg_temp.ok(vazou = 0, 'quemsoueu personagem não aparece no estado antes da revelação');
  out := out || pg_temp.ok(rls, 'quemsoueu ninguém recebe o próprio personagem');
  out := out || pg_temp.ok(regras, 'quemsoueu fora da vez, estranho e toque imediato');
  out := out || pg_temp.ok(pontos, 'quemsoueu um ponto por acerto, sem repetir o acerto');
  out := out || pg_temp.ok((select count(distinct t) from unnest(nomes) t) = 24, 'quemsoueu personagens sem repetir');
  out := out || pg_temp.ok(pg_temp.bloqueios(sid, p[1]), 'quemsoueu tabelas e funções internas bloqueadas');

  -- ausente é pulado; quem chega no meio não vê o próprio e entra na volta seguinte
  perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"voltas":2,"tempo":60}'); perform rodada_iniciar(sid);
  e := pg_temp.st(sid); perform pg_temp.sumir(sid, p[2], 60);
  novo := gen_random_uuid();
  insert into sala_jogadores(sala_id, user_id, nome) values (sid, novo, 'Novo');
  insert into sala_presenca(sala_id, user_id, visto) values (sid, novo, now()) on conflict (sala_id, user_id) do update set visto = now();
  out := out || pg_temp.ok(pg_temp.recusa_acao(sid, novo, 'acertou'), 'quemsoueu quem acabou de chegar não confirma');
  perform pg_temp.act(sid, (e->>'vez')::uuid, 'passar'); e := pg_temp.avancar(sid, p[3]);
  out := out || pg_temp.ok((e->>'vez')::uuid not in (p[2], novo) and pg_temp.carta(sid, novo) is null,
    'quemsoueu tela apagada vai pro fim da volta e novato espera a próxima');
  turnos := 2;
  while (select status from salas where id = sid) = 'em_andamento' and (e->>'n')::int = 1 and turnos < 10 loop
    perform pg_temp.act(sid, (e->>'vez')::uuid, 'passar'); e := pg_temp.avancar(sid, p[3]); turnos := turnos + 1;
  end loop;
  out := out || pg_temp.ok(e->'participantes' ? novo::text and e->'participantes' ? p[2]::text
    and not pg_temp.carta(sid, novo)->-1->'personagens' ? novo::text, 'quemsoueu volta nova inclui novato (sem o próprio) e quem só apagou a tela');
  foreach u in array p || novo loop if u <> p[1] then perform pg_temp.sumir(sid, u, 900); end if; end loop;
  perform pg_temp.avancar(sid, p[1]); e := pg_temp.avancar(sid, p[1]);
  out := out || pg_temp.ok(e->>'fase' = 'fim' and e->>'aviso' is not null, 'quemsoueu menos de 3 encerra com aviso');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

-- ------------------------------------------------------------------ Papelitos
do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 4));
  sid uuid; e jsonb; e2 jsonb; out text := ''; partida int; passos int; vez uuid; u uuid; w text; w2 text; papeis jsonb; i int;
  vazou int := 0; rls boolean := true; regras boolean := true; envio boolean := true; rodadas int[]; acertos int; pulou uuid; eq text;
begin
  sid := pg_temp.sala('papelitos', p[1:3]);
  out := out || pg_temp.ok(pg_temp.recusa(p[1], 'authenticated', format('select rodada_iniciar(%L)', sid)), 'papelitos exige 4 jogadores');
  perform pg_temp.as_user(p[4]); perform entrar_sala((select codigo from salas where id = sid), 'J4');
  out := out || pg_temp.ok(
        pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"quantidade":50}'))
    and pg_temp.recusa(p[1], 'authenticated', format('select rodada_config(%L,%L)', sid, '{"tempo":20}')), 'papelitos configuração inválida recusada');
  for partida in 1..3 loop
    perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"quantidade":3,"tempo":30}'); perform rodada_iniciar(sid);
    if not (pg_temp.recusa_acao(sid, p[1], 'enviar', '{"papeis":["a","b"]}')
        and pg_temp.recusa_acao(sid, p[1], 'enviar', '{"papeis":["a","b",3]}')
        and pg_temp.recusa_acao(sid, p[1], 'enviar', '{"papeis":"abc"}')
        and pg_temp.recusa_acao(sid, p[1], 'enviar', '{"papeis":["a","b"," "]}')
        and pg_temp.recusa_acao(sid, p[1], 'enviar', jsonb_build_object('papeis', jsonb_build_array('a', 'b', repeat('x', 41))))
        and pg_temp.recusa_acao(sid, p[1], 'enviar', jsonb_build_object('papeis', jsonb_build_array('a', 'b', repeat('x', 5000))))
        and pg_temp.recusa_acao(sid, p[1], 'enviar', '{"papeis":["Gato","gato","c"]}')
        and pg_temp.recusa_acao(sid, gen_random_uuid(), 'enviar', '{"papeis":["a","b","c"]}')
        and pg_temp.recusa_acao(sid, p[1], 'acertou')) then envio := false; end if;
    for i in 1..4 loop
      papeis := jsonb_build_array('segredo' || i || 'um', 'segredo' || i || 'dois', 'segredo' || i || 'tres');
      e := pg_temp.act(sid, p[i], 'enviar', jsonb_build_object('papeis', papeis));
      if position('segredo' in e::text) > 0 then vazou := vazou + 1; end if;
      if i = 1 then
        perform pg_temp.act(sid, p[1], 'enviar', jsonb_build_object('papeis', papeis)); -- toque duplo
        if not pg_temp.recusa_acao(sid, p[2], 'enviar', '{"papeis":["SEGREDO1UM","x","y"]}') then envio := false; end if;
        if jsonb_array_length(pg_temp.st(sid)->'enviaram') <> 1 then envio := false; end if;
      end if;
    end loop;
    e := pg_temp.st(sid);
    if e->>'fase' <> 'preparo' or jsonb_array_length(e->'equipes'->'azul') <> 2 or jsonb_array_length(e->'equipes'->'vermelha') <> 2 then envio := false; end if;
    passos := 0; rodadas := '{}'; acertos := 0;
    while (select status from salas where id = sid) = 'em_andamento' and passos < 20 loop
      e := pg_temp.st(sid); passos := passos + 1; vez := (e->>'vez')::uuid;
      rodadas := rodadas || (e->>'rodada')::int;
      if not (pg_temp.recusa_acao(sid, (select x from unnest(p) x where x <> vez limit 1), 'comecar')
          and pg_temp.recusa_acao(sid, vez, 'acertou')) then regras := false; end if;
      perform pg_temp.act(sid, vez, 'comecar');
      w := pg_temp.carta(sid, vez)->0->>'palavra';
      foreach u in array p loop if u <> vez and pg_temp.carta(sid, u) is not null then rls := false; end if; end loop;
      if w is null or position(w in (pg_temp.st(sid))::text) > 0 then vazou := vazou + 1; end if;
      if not pg_temp.recusa_acao(sid, (select x from unnest(p) x where x <> vez limit 1), 'acertou') then regras := false; end if;
      -- pular: o papel pulado não aparece em lugar nenhum
      e2 := pg_temp.act(sid, vez, 'pular');
      w2 := pg_temp.carta(sid, vez)->0->>'palavra';
      if e2->>'restam' <> '1' and (w2 = w or position(w in e2::text) > 0 and not (e2->'log') ? w) then vazou := vazou + 1; end if;
      -- toque imediato não conta
      e := pg_temp.st(sid);
      perform pg_temp.as_user(vez); e2 := rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, 'acertou', '{}');
      if e2->'log' <> e->'log' then regras := false; end if;
      for i in 1..5 loop
        exit when pg_temp.st(sid)->>'fase' <> 'jogando';
        w := pg_temp.carta(sid, vez)->0->>'palavra'; e := pg_temp.st(sid); eq := e->>'equipe';
        e2 := pg_temp.act(sid, vez, 'acertou'); acertos := acertos + 1;
        -- carta_n antigo: repetição não conta
        perform pg_temp.as_user(vez); perform rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, 'acertou', '{}');
        if (pg_temp.st(sid)->'pontos'->>eq)::int <> (e->'pontos'->>eq)::int + 1 then regras := false; end if;
      end loop;
      if pg_temp.st(sid)->>'fase' = 'jogando' then
        w := pg_temp.carta(sid, vez)->0->>'palavra';
        e2 := pg_temp.avancar(sid, p[1]);
        if (e2 - 'log')::text like '%' || w || '%' or (e2->'log') ? w then vazou := vazou + 1; end if;
      end if;
      perform pg_temp.avancar(sid, p[1]);
    end loop;
    e := pg_temp.st(sid);
    out := out || pg_temp.ok(e->>'fase' = 'fim' and acertos = 36 and 1 = any(rodadas) and 2 = any(rodadas) and 3 = any(rodadas)
      and (e->'pontos'->>'azul')::int + (e->'pontos'->>'vermelha')::int = 36
      and (select count(*) from jsonb_each_text(e->'placar')) = 4,
      'papelitos partida ' || partida || ': 3 rodadas, 36 acertos, fim');
    perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
  end loop;
  out := out || pg_temp.ok(envio, 'papelitos envio validado, repetido recusado, toque duplo');
  out := out || pg_temp.ok(vazou = 0, 'papelitos papel não acertado nunca aparece no estado');
  out := out || pg_temp.ok(rls, 'papelitos só quem dá as pistas lê o papel');
  out := out || pg_temp.ok(regras, 'papelitos fora da vez, ritmo e carta antiga');
  out := out || pg_temp.ok(pg_temp.bloqueios(sid, p[1]), 'papelitos tabelas e funções internas bloqueadas');

  -- ausências: um não escreve, outro some na vez
  perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"quantidade":3}'); perform rodada_iniciar(sid);
  for i in 1..3 loop perform pg_temp.act(sid, p[i], 'enviar', jsonb_build_object('papeis', jsonb_build_array('k' || i || 'a', 'k' || i || 'b', 'k' || i || 'c'))); end loop;
  e := pg_temp.avancar(sid, p[1]);
  out := out || pg_temp.ok(e->>'fase' = 'preparo' and (e->>'restam')::int = 9, 'papelitos prazo vence e começa sem quem não escreveu');
  pulou := (e->>'vez')::uuid; eq := e->>'equipe'; perform pg_temp.sumir(sid, pulou, 60);
  e := pg_temp.avancar(sid, (select x from unnest(p) x where x <> pulou limit 1));
  out := out || pg_temp.ok(e->>'fase' = 'preparo' and (e->>'vez')::uuid <> pulou and e->>'equipe' <> eq, 'papelitos preparo vencido passa a vez');
  foreach u in array p loop if u <> p[1] then perform pg_temp.sumir(sid, u, 900); end if; end loop;
  e := pg_temp.avancar(sid, p[1]);
  out := out || pg_temp.ok(e->>'fase' = 'fim' and e->>'aviso' is not null, 'papelitos menos de 4 encerra com aviso');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

-- ------------------------------------------------------------------ tela apagada e prazos
do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 4));
  sid uuid; e jsonb; out text := ''; i int; vez uuid; vezes uuid[] := '{}';
begin
  sid := pg_temp.sala('nota', p);
  foreach vez in array p[2:4] loop perform pg_temp.sumir(sid, vez, 900); end loop;
  out := out || pg_temp.ok(pg_temp.recusa(p[1], 'authenticated', format('select rodada_iniciar(%L)', sid)),
    'nota não começa só com quem está na lista mas fora');
  foreach vez in array p loop perform pg_temp.sumir(sid, vez, 0); end loop;
  perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"rodadas":1,"tempo":60}');
  perform pg_temp.sumir(sid, p[4], 60); perform rodada_iniciar(sid);
  for i in 1..12 loop
    exit when (select status from salas where id = sid) <> 'em_andamento';
    e := pg_temp.st(sid);
    if e->>'fase' = 'palpite' then vezes := vezes || (e->>'vez')::uuid; end if;
    perform pg_temp.avancar(sid, p[1]);
  end loop;
  out := out || pg_temp.ok(p[4] = any(vezes) and cardinality(vezes) = 4, 'nota quem está com a tela apagada ainda joga a vez');

  sid := pg_temp.sala('papelitos', p);
  perform pg_temp.as_user(p[1]); perform rodada_config(sid, '{"quantidade":3,"tempo":30}');
  perform pg_temp.sumir(sid, p[4], 60); perform rodada_iniciar(sid);
  for i in 1..3 loop perform pg_temp.act(sid, p[i], 'enviar', jsonb_build_object('papeis', jsonb_build_array('z' || i || 'a', 'z' || i || 'b', 'z' || i || 'c'))); end loop;
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' <> 'preparo', 'papelitos espera quem está com a tela apagada');
  e := pg_temp.avancar(sid, p[1]); vez := (e->>'vez')::uuid;
  perform pg_temp.act(sid, vez, 'comecar');
  update salas set estado = estado || jsonb_build_object('fim', now() - interval '1 second', 'carta_em', now() - interval '5 seconds') where id = sid;
  e := pg_temp.act(sid, vez, 'acertou');
  out := out || pg_temp.ok(e->>'fase' <> 'jogando', 'papelitos depois do prazo o toque fecha o turno, sem papel novo');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

-- ------------------------------------------------------------------ catálogo
do $$
declare out text := ''; r record; ruins text := '';
begin
  for r in select p.oid, p.proname, p.prosecdef, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname ~ '^(rodada_|nota_|quemsoueu_|papelitos_)' loop
    if r.prosecdef and not coalesce(array_to_string(r.proconfig, ',') like '%search_path%', false) then ruins := ruins || r.proname || '(search_path) '; end if;
    if has_function_privilege('anon', r.oid, 'execute') then ruins := ruins || r.proname || '(anon) '; end if;
    if has_function_privilege('authenticated', r.oid, 'execute') and r.proname not in
       ('rodada_config', 'rodada_iniciar', 'rodada_acao', 'rodada_avancar', 'rodada_proxima', 'rodada_nova_partida', 'rodada_seguir', 'nota_meu_palpite') then
      ruins := ruins || r.proname || '(authenticated) ';
    end if;
  end loop;
  out := out || pg_temp.ok(ruins = '', 'funções do motor sem acesso indevido ' || ruins);
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
