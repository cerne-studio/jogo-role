-- Simulação de caos do HINT: várias salas cheias (12 jogadores cada), cada jogador com uma "persona".
-- Roda partidas inteiras de verdade (todas as funções do jogo, como o app chama), adiantando os relógios.
-- Personas: host, troll (tenta ações que não são dele a cada passo), espião (tenta ler segredos pelas tabelas),
-- dorminhoco (nunca age: o servidor tem que seguir sozinho), spammer (bate no servidor sem parar),
-- nomes malucos (HTML, 200 letras, emoji) e jogadores comuns que erram, chutam e desfazem.
-- Termina com raise exception 'RESULTADO...' (nada fica salvo no banco). Ajuste n_salas e n_j (4..12).
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;

do $$
declare
  n_salas int := 3;
  n_j int := 12;
  rm int; i int; k int; j int; steps int;
  users uuid[]; sid uuid; code text; rr jsonb; est jsonb; st text; fase text; vez text; esc text;
  host uuid; troll uuid; spy uuid; sleeper uuid; spammer uuid; resp uuid; chooser uuid; guesser uuid;
  pick text; priv jsonb; txt text; teams jsonb; troll_ok boolean;
  out text := ''; unexpected int := 0; leaks int := 0; spyreads int := 0; finished int := 0; stuck int := 0;
  nomes_ok int := 0; turnos_tot int := 0; spam_ok int := 0; expirados int := 0; palpites int := 0; desenhos int := 0;
  maxsteps int := 900;
begin
  for rm in 1..n_salas loop
    users := array(select gen_random_uuid() from generate_series(1, n_j));
    host := users[1]; troll := users[2]; spy := users[3]; sleeper := users[4]; spammer := users[5];

    perform pg_temp.as_user(host);
    rr := criar_sala('hint', 'Host' || rm);
    sid := (rr->>'sala_id')::uuid;
    code := rr->>'codigo';
    for i in 2..n_j loop
      perform pg_temp.as_user(users[i]);
      begin
        perform entrar_sala(code, case i when 2 then '<script>alert(1)</script>' when 3 then repeat('x', 200) when 4 then 'Zé 😀 ñandú' else 'Jog' || i end);
        nomes_ok := nomes_ok + 1;
      exception when others then
        out := out || 'INFO nome recusado (' || i || '): ' || sqlerrm || E'\n';
        perform entrar_sala(code, 'Jog' || i);
      end;
    end loop;

    perform pg_temp.as_user(host);
    perform hint_config(sid, '{"meta":6,"tempo":60,"reta_pct":40}'::jsonb);
    est := hint_iniciar(sid);
    teams := est->'equipes';

    steps := 0;
    loop
      steps := steps + 1;
      exit when steps > maxsteps;
      select estado, status into est, st from salas where id = sid;
      exit when st = 'finalizado';
      fase := est->>'fase';
      vez := est->>'vez';
      resp := (est->>'responsavel')::uuid;
      esc := est->>'escolhe';

      -- ===== espião: tabelas secretas têm que vir vazias =====
      if spy <> resp then
        perform pg_temp.as_user(spy);
        set local role authenticated;
        -- a carta do turno anterior continua sendo de quem já foi responsável (e já foi revelada)
        select count(*) into k from hint_privado where sala_id = sid and (user_id <> spy or turno = (est->>'turno')::int); spyreads := spyreads + k;
        select count(*) into k from hint_cartas; spyreads := spyreads + k;
        select count(*) into k from hint_sala; spyreads := spyreads + k;
        reset role;
      end if;

      -- ===== vazamento: nada da carta pode estar no estado público antes do resultado =====
      if fase in ('revelacao', 'jogando', 'palpite') then
        select carta into priv from hint_privado where sala_id = sid and turno = (est->>'turno')::int;
        if priv is not null then
          for j in 0..4 loop
            if est::text like '%"' || (priv->'respostas'->>j) || '"%' then leaks := leaks + 1; end if;
          end loop;
          if est::text like '%"' || (priv->>'proibida') || '"%' then leaks := leaks + 1; end if;
        end if;
      end if;

      -- ===== troll: nada disso pode funcionar =====
      perform pg_temp.as_user(troll);
      if troll <> resp then
        begin perform hint_comecar(sid); unexpected := unexpected + 1; exception when others then null; end;
        begin perform hint_acertar(sid, 1, true); unexpected := unexpected + 1; exception when others then null; end;
        begin perform hint_proibida(sid, true); unexpected := unexpected + 1; exception when others then null; end;
        begin perform hint_encerrar(sid); unexpected := unexpected + 1; exception when others then null; end;
        begin perform hint_desenhar(sid, '[{"t":"c"}]'::jsonb); unexpected := unexpected + 1; exception when others then null; end;
      end if;
      troll_ok := case when esc = vez then troll = resp else hint_equipe_de(est, troll) = esc end;
      if fase = 'selecao' and not troll_ok then
        begin perform hint_escolher(sid, (est->'roda'->0->>'id')); unexpected := unexpected + 1; exception when others then null; end;
      end if;
      if fase = 'palpite' and hint_equipe_de(est, troll) = vez then
        begin perform hint_palpite(sid, 'qualquer'); unexpected := unexpected + 1; exception when others then null; end;
      end if;
      begin perform hint_assumir_host(sid); unexpected := unexpected + 1; exception when others then null; end;
      begin perform hint_transferir_host(sid, troll); unexpected := unexpected + 1; exception when others then null; end;
      begin perform hint_iniciar(sid); unexpected := unexpected + 1; exception when others then null; end;
      begin perform hint_nova_partida(sid); unexpected := unexpected + 1; exception when others then null; end;

      -- ===== spammer: bate no servidor =====
      if steps % 7 = 1 then
        perform pg_temp.as_user(spammer);
        for k in 1..40 loop
          perform hint_ping(sid);
          begin perform hint_avancar(sid); exception when others then null; end;
        end loop;
        spam_ok := spam_ok + 1;
      end if;

      -- ===== jogo de verdade =====
      if fase = 'selecao' then
        if esc = vez then chooser := resp; else chooser := (teams->esc->>0)::uuid; end if;
        if chooser = sleeper or random() < 0.1 then
          update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid;
          expirados := expirados + 1;
          perform pg_temp.as_user(users[1 + floor(random() * n_j)::int]);
          perform hint_avancar(sid);
        else
          perform pg_temp.as_user(chooser);
          pick := est->>'obrigatoria_id';
          if pick is null then
            select c->>'id' into pick from jsonb_array_elements(est->'roda') c order by random() limit 1;
          end if;
          perform hint_escolher(sid, pick);
        end if;

      elsif fase = 'revelacao' then
        if resp = sleeper or random() < 0.1 then
          update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid;
          expirados := expirados + 1;
          perform pg_temp.as_user(users[1 + floor(random() * n_j)::int]);
          perform hint_avancar(sid);
        else
          perform pg_temp.as_user(resp);
          perform hint_comecar(sid);
        end if;

      elsif fase = 'jogando' then
        if resp = sleeper then
          update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid;
          expirados := expirados + 1;
          perform pg_temp.as_user(users[1 + floor(random() * n_j)::int]);
          perform hint_avancar(sid);
        else
          perform pg_temp.as_user(resp);
          for j in 0..4 loop
            if random() < 0.45 then perform hint_acertar(sid, j, true); end if;
          end loop;
          if random() < 0.3 then
            begin perform hint_acertar(sid, 0, false); exception when others then null; end;
          end if;
          if random() < 0.3 then
            begin perform hint_proibida(sid, true); exception when others then null; end;
          end if;
          -- entradas inválidas têm que falhar
          begin perform hint_acertar(sid, 7, true); unexpected := unexpected + 1; exception when others then null; end;
          begin perform hint_acertar(sid, -1, true); unexpected := unexpected + 1; exception when others then null; end;
          if est->'carta'->>'modalidade' = 'desenhar' then
            begin
              perform hint_desenhar(sid, (select jsonb_agg(jsonb_build_object('t','c')) from generate_series(1, 61)));
              unexpected := unexpected + 1;
            exception when others then null; end;
            begin perform hint_desenhar(sid, '[{"t":"s","id":"x","c":0,"w":4,"e":false,"p":[[9,9]]}]'::jsonb); unexpected := unexpected + 1; exception when others then null; end;
            perform hint_desenhar(sid, '[{"t":"s","id":"s1","c":1,"w":4,"e":false,"p":[[0.1,0.1],[0.5,0.6]]},{"t":"u"}]'::jsonb);
            desenhos := desenhos + 1;
          end if;
          if random() < 0.75 then
            perform hint_encerrar(sid);
          else
            update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid;
            expirados := expirados + 1;
            perform pg_temp.as_user(users[1 + floor(random() * n_j)::int]);
            perform hint_avancar(sid);
          end if;
        end if;

      elsif fase = 'palpite' then
        guesser := (teams->(case when vez = 'azul' then 'vermelha' else 'azul' end)->>0)::uuid;
        if guesser = sleeper or random() < 0.35 then
          update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid;
          expirados := expirados + 1;
          perform pg_temp.as_user(users[1 + floor(random() * n_j)::int]);
          perform hint_avancar(sid);
        else
          select carta into priv from hint_privado where sala_id = sid;
          k := floor(random() * 3)::int;
          txt := case k when 0 then priv->'respostas'->>(floor(random() * 5)::int) when 1 then priv->>'proibida' else repeat('chute ', 40) end;
          perform pg_temp.as_user(guesser);
          perform hint_palpite(sid, txt);
          palpites := palpites + 1;
        end if;

      else  -- resultado, rotacao
        update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid;
        perform pg_temp.as_user(users[1 + floor(random() * n_j)::int]);
        perform hint_avancar(sid);
      end if;
    end loop;

    select estado, status into est, st from salas where id = sid;
    if st = 'finalizado' then
      finished := finished + 1;
      turnos_tot := turnos_tot + (est->>'turno')::int;
      if (est->'placar'->>(est->>'vencedor'))::int < (est->>'meta')::int then
        out := out || 'FAIL sala ' || rm || ': vencedor sem a meta' || E'\n';
      end if;
      if exists (select 1 from jsonb_each(est->'stats') s, jsonb_each(s.value) v where (v.value)::text::int < 0) then
        out := out || 'FAIL sala ' || rm || ': estatística negativa' || E'\n';
      end if;
    else
      stuck := stuck + 1;
      out := out || 'FAIL sala ' || rm || ': travou em ' || (est->>'fase') || ' turno ' || (est->>'turno') || E'\n';
    end if;
  end loop;

  out := out || format('usuarios=%s salas=%s finalizadas=%s travadas=%s turnos_totais=%s', n_salas * n_j, n_salas, finished, stuck, turnos_tot) || E'\n';
  out := out || format('PASS/FAIL ações indevidas que funcionaram (esperado 0): %s', unexpected) || E'\n';
  out := out || format('PASS/FAIL vazamentos de resposta no estado público (esperado 0): %s', leaks) || E'\n';
  out := out || format('PASS/FAIL linhas secretas lidas pelo espião (esperado 0): %s', spyreads) || E'\n';
  out := out || format('prazos vencidos que o servidor resolveu sozinho: %s · palpites: %s · lotes de desenho: %s · rajadas do spammer: %s · nomes aceitos: %s', expirados, palpites, desenhos, spam_ok, nomes_ok) || E'\n';
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
