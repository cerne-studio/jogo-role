-- Testes do Palpite e do Impostor online (partidas completas por impersonação). Tudo desfeito no fim.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;

do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 6));
  out text := ''; sid uuid; code text; rr jsonb; s jsonb; k int; n int; i int; txt text;
  resp numeric; certo numeric; imp uuid[]; pego uuid; v_base text; priv record; r jsonb; antes jsonb;
  esp uuid := gen_random_uuid();
begin
  -- ================= PALPITE =================
  perform pg_temp.as_user(p[1]);
  rr := criar_sala('palpite', 'Ana'); sid := (rr->>'sala_id')::uuid; code := rr->>'codigo';
  for i in 2..4 loop perform pg_temp.as_user(p[i]); perform entrar_sala(code, 'J' || i); end loop;
  perform pg_temp.as_user(p[1]);
  begin perform palpite_config(sid, 2, 45); exception when others then out := out || 'FAIL P00 config ' || sqlerrm || E'\n'; end;
  perform pg_temp.as_user(p[2]);
  begin perform palpite_iniciar(sid); out := out || 'FAIL P01 não-host iniciou' || E'\n';
  exception when others then out := out || case when sqlerrm like '%so o host%' then 'PASS ' else 'FAIL ' end || 'P01 só o host inicia' || E'\n'; end;
  perform pg_temp.as_user(p[1]);
  s := palpite_iniciar(sid);
  out := out || case when s->>'fase' = 'palpitando' and (s->>'n') = '1' and (s->>'total') = '2' then 'PASS ' else 'FAIL ' end || 'P02 partida inicia na pergunta 1 de 2' || E'\n';
  out := out || case when s::text !~ '"resposta"' then 'PASS ' else 'FAIL ' end || 'P03 estado público não tem a resposta certa durante os palpites' || E'\n';

  -- espião lê as tabelas secretas
  perform pg_temp.as_user(p[2]);
  set local role authenticated;
  select count(*) into n from palpite_palpites; select count(*) + n into n from palpite_perguntas; select count(*) + n into n from palpite_sala;
  reset role;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'P04 jogador não lê resposta, fila nem palpites dos outros (' || n || ')' || E'\n';

  select q.resposta into resp from palpite_perguntas q join palpite_sala ps on ps.atual = q.id where ps.sala_id = sid;
  -- Ana chuta exato; Beto longe; Caio perto; Duda não envia (tempo acaba)
  perform pg_temp.as_user(p[1]); perform palpite_enviar(sid, resp);
  perform pg_temp.as_user(p[2]); perform palpite_enviar(sid, resp * 100 + 7);
  begin perform palpite_enviar(sid, 5); out := out || 'FAIL P05 enviou duas vezes' || E'\n';
  exception when others then out := out || case when sqlerrm like '%ja enviou%' then 'PASS ' else 'FAIL ' end || 'P05 só um palpite por rodada' || E'\n'; end;
  perform pg_temp.as_user(p[3]); perform palpite_enviar(sid, resp + 1);
  perform pg_temp.as_user(esp);
  begin perform palpite_enviar(sid, 1); out := out || 'FAIL P06 estranho enviou' || E'\n';
  exception when others then out := out || case when sqlerrm like '%nao esta nessa sala%' then 'PASS ' else 'FAIL ' end || 'P06 estranho não palpita' || E'\n'; end;
  perform pg_temp.as_user(p[4]);
  begin perform palpite_enviar(sid, 'NaN'::numeric); out := out || 'FAIL P07 NaN aceito' || E'\n';
  exception when others then out := out || case when sqlerrm like '%numero invalido%' then 'PASS ' else 'FAIL ' end || 'P07 número inválido recusado' || E'\n'; end;
  -- tempo acaba: qualquer um avança
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid;
  perform pg_temp.as_user(p[3]);
  s := palpite_avancar(sid);
  out := out || case when s->>'fase' = 'revelacao' and s->'resultado'->>'tipo' = 'exato' then 'PASS ' else 'FAIL ' end || 'P08 tempo acabou: revela, e quem acertou em cheio ganha' || E'\n';
  out := out || case when (s->'placar'->>(p[1]::text))::int = 2 and (s->'placar'->>(p[2]::text))::int = 0 and (s->'placar'->>(p[3]::text))::int = 0 then 'PASS ' else 'FAIL ' end || 'P09 exato vale 2 pontos só pra quem acertou' || E'\n';
  out := out || case when (s->'resultado'->>'resposta')::numeric = resp then 'PASS ' else 'FAIL ' end || 'P10 revelação mostra a resposta certa' || E'\n';
  -- revelação vencida -> pergunta 2
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid;
  s := palpite_avancar(sid);
  out := out || case when s->>'fase' = 'palpitando' and (s->>'n') = '2' then 'PASS ' else 'FAIL ' end || 'P11 revelação vencida abre a pergunta 2' || E'\n';
  -- ninguém envia: ninguém pontua
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid;
  antes := s->'placar';
  s := palpite_avancar(sid);
  out := out || case when s->'resultado'->>'tipo' = 'ninguem' and s->'placar' = antes then 'PASS ' else 'FAIL ' end || 'P12 ninguém palpitou: ninguém pontua' || E'\n';
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid;
  s := palpite_avancar(sid);
  out := out || case when s->>'fase' = 'fim' and (select status from salas where id = sid) = 'finalizado' then 'PASS ' else 'FAIL ' end || 'P13 acabou o total de perguntas: fim de jogo' || E'\n';
  perform pg_temp.as_user(p[2]);
  begin perform palpite_nova_partida(sid); out := out || 'FAIL P14 jogador tomou a nova partida com host ativo' || E'\n';
  exception when others then out := out || case when sqlerrm like '%so o host%' then 'PASS ' else 'FAIL ' end || 'P14 só o host começa nova partida' || E'\n'; end;
  perform pg_temp.as_user(p[1]); perform palpite_nova_partida(sid);
  out := out || case when (select status from salas where id = sid) = 'lobby' then 'PASS ' else 'FAIL ' end || 'P15 nova partida volta pro lobby' || E'\n';

  -- ================= IMPOSTOR =================
  perform pg_temp.as_user(p[1]);
  rr := criar_sala('impostor', 'Ana'); sid := (rr->>'sala_id')::uuid; code := rr->>'codigo';
  for i in 2..5 loop perform pg_temp.as_user(p[i]); perform entrar_sala(code, 'J' || i); end loop;
  perform pg_temp.as_user(p[1]);
  perform impostor_config(sid, 1, 60, 2);
  perform pg_temp.as_user(p[2]);
  begin perform impostor_iniciar(sid); out := out || 'FAIL I01 não-host iniciou' || E'\n';
  exception when others then out := out || case when sqlerrm like '%so o host%' then 'PASS ' else 'FAIL ' end || 'I01 só o host inicia' || E'\n'; end;
  perform pg_temp.as_user(p[1]);
  s := impostor_iniciar(sid);
  out := out || case when s->>'fase' = 'papel' and (s->>'rodada') = '1' and (s->>'qtd_impostores') = '1' then 'PASS ' else 'FAIL ' end || 'I02 rodada 1 abre na fase de papéis com 1 impostor' || E'\n';
  select impostores, impostor_sala.base into imp, v_base from impostor_sala where sala_id = sid;
  out := out || case when s::text not like '%' || v_base || '%' and coalesce(s->'resultado', 'null'::jsonb) = 'null'::jsonb then 'PASS ' else 'FAIL ' end || 'I03 estado público não tem a palavra nem quem é o impostor' || E'\n';

  -- cada um só lê o próprio papel
  n := 0;
  for i in 1..5 loop
    perform pg_temp.as_user(p[i]);
    set local role authenticated;
    select count(*) into k from impostor_privado where sala_id = sid;
    select count(*) + n into n from impostor_privado where sala_id = sid and user_id <> p[i];
    reset role;
    if k <> 1 then out := out || 'FAIL I04 jogador ' || i || ' leu ' || k || ' linhas' || E'\n'; end if;
  end loop;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'I04 cada jogador lê só o próprio papel/palavra (' || n || ' vazamentos)' || E'\n';
  perform pg_temp.as_user(esp);
  set local role authenticated;
  select count(*) into n from impostor_privado; select count(*) + n into n from impostor_sala; select count(*) + n into n from impostor_votos;
  reset role;
  out := out || case when n = 0 then 'PASS ' else 'FAIL ' end || 'I05 estranho e tabelas secretas: 0 linhas' || E'\n';

  -- todos prontos -> discussão
  for i in 1..5 loop perform pg_temp.as_user(p[i]); s := impostor_pronto(sid); end loop;
  out := out || case when s->>'fase' = 'discussao' then 'PASS ' else 'FAIL ' end || 'I06 todos prontos: começa a discussão' || E'\n';
  -- maioria quer votar
  for i in 1..2 loop perform pg_temp.as_user(p[i]); s := impostor_querer_votar(sid); end loop;
  out := out || case when s->>'fase' = 'discussao' then 'PASS ' else 'FAIL ' end || 'I07 2 de 5 pedindo votação não basta' || E'\n';
  perform pg_temp.as_user(p[3]); s := impostor_querer_votar(sid);
  out := out || case when s->>'fase' = 'votacao' then 'PASS ' else 'FAIL ' end || 'I08 maioria pediu: abre a votação' || E'\n';

  -- votação: ninguém vota em si; todos no impostor
  perform pg_temp.as_user(p[1]);
  begin perform impostor_votar(sid, p[1]); out := out || 'FAIL I09 votou em si' || E'\n';
  exception when others then out := out || case when sqlerrm like '%si mesmo%' then 'PASS ' else 'FAIL ' end || 'I09 não vota em si mesmo' || E'\n'; end;
  for i in 1..5 loop
    perform pg_temp.as_user(p[i]);
    if p[i] <> imp[1] then s := impostor_votar(sid, imp[1]); else s := impostor_votar(sid, case when p[1] = imp[1] then p[2] else p[1] end); end if;
  end loop;
  out := out || case when s->>'fase' = 'chute' and (s->>'pego')::uuid = imp[1] then 'PASS ' else 'FAIL ' end || 'I10 todos votaram: impostor pego vai pro chute da palavra' || E'\n';
  pego := imp[1];
  perform pg_temp.as_user(case when p[1] = pego then p[2] else p[1] end);
  begin perform impostor_chutar(sid, v_base); out := out || 'FAIL I11 inocente chutou' || E'\n';
  exception when others then out := out || case when sqlerrm like '%so o impostor pego%' then 'PASS ' else 'FAIL ' end || 'I11 só o impostor pego chuta' || E'\n'; end;
  perform pg_temp.as_user(pego);
  s := impostor_chutar(sid, 'palavra-errada-qualquer');
  r := s->'resultado';
  out := out || case when s->>'fase' = 'resultado' and r->>'vencedor' = 'grupo' and r->>'palavra_base' = v_base then 'PASS ' else 'FAIL ' end || 'I12 chute errado: grupo vence e a palavra é revelada' || E'\n';
  n := 0; for i in 1..5 loop if p[i] <> pego then n := n + (s->'placar'->>(p[i]::text))::int; end if; end loop;
  out := out || case when n = 8 and (s->'placar'->>(pego::text))::int = 0 then 'PASS ' else 'FAIL ' end || 'I13 grupo vence: inocentes +1 e +1 por ter votado certo (8 no total, impostor 0) [' || n || ']' || E'\n';

  -- rodada 2 (última): ninguém vota -> impostores vencem; chute certo também
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid;
  perform pg_temp.as_user(p[3]); s := impostor_avancar(sid);
  out := out || case when s->>'fase' = 'papel' and (s->>'rodada') = '2' then 'PASS ' else 'FAIL ' end || 'I14 resultado vencido: abre a rodada 2' || E'\n';
  select impostores, impostor_sala.base into imp, v_base from impostor_sala where sala_id = sid;
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid; s := impostor_avancar(sid);  -- papel -> discussão
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid; s := impostor_avancar(sid);  -- discussão -> votação
  out := out || case when s->>'fase' = 'votacao' then 'PASS ' else 'FAIL ' end || 'I15 tempos vencidos levam até a votação sozinhos' || E'\n';
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid; s := impostor_avancar(sid);
  out := out || case when s->>'fase' = 'resultado' and s->'resultado'->>'vencedor' = 'impostores' then 'PASS ' else 'FAIL ' end || 'I16 ninguém votou: impostor escapa' || E'\n';
  out := out || case when (s->'resultado'->'pontos'->>(imp[1]::text))::int = 2 then 'PASS ' else 'FAIL ' end || 'I17 impostor que escapou ganha 2' || E'\n';
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = sid; s := impostor_avancar(sid);
  out := out || case when s->>'fase' = 'fim' and (select status from salas where id = sid) = 'finalizado' then 'PASS ' else 'FAIL ' end || 'I18 última rodada acabou: fim de jogo' || E'\n';
  perform pg_temp.as_user(p[1]); perform impostor_nova_partida(sid);
  out := out || case when (select status from salas where id = sid) = 'lobby' and not exists (select 1 from impostor_privado where sala_id = sid) then 'PASS ' else 'FAIL ' end || 'I19 nova partida: volta pro lobby e apaga papéis' || E'\n';

  -- host ausente (genérico)
  perform pg_temp.as_user(p[2]);
  begin perform sala_assumir_host(sid); out := out || 'FAIL G01 assumiu host ativo' || E'\n';
  exception when others then out := out || case when sqlerrm like '%ainda esta%' then 'PASS ' else 'FAIL ' end || 'G01 host ativo não é tomado' || E'\n'; end;
  update salas set atualizada_em = now() - interval '2 minutes' where id = sid;
  perform sala_assumir_host(sid);
  out := out || case when (select host_id from salas where id = sid) = p[2] then 'PASS ' else 'FAIL ' end || 'G02 host sumiu: outro jogador assume' || E'\n';

  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
