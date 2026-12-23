-- Motor 034: isolamento dos segredos, ações idempotentes e sorteio justo.
-- O erro final desfaz cada sala e cada contagem de teste.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;

do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 4)); esp uuid := gen_random_uuid();
  sid uuid; code text; rr jsonb; s jsonb; out text := ''; n int; i int; antes jsonb; faltou int := 0;
  totais int[] := array[0,0,0,0]; escolhidos uuid[]; serie int; rodada int;
begin
  perform pg_temp.as_user(p[1]); rr := criar_sala('impostor','Ana'); sid := (rr->>'sala_id')::uuid; code:=rr->>'codigo';
  for i in 2..4 loop perform pg_temp.as_user(p[i]); perform entrar_sala(code,'J' || i); end loop;
  perform pg_temp.as_user(p[1]); perform rodada_config(sid,jsonb_build_object('impostores',1,'discussao',60,'total',3)); s:=rodada_iniciar(sid);
  out:=out || case when s->>'fase'='papel' and s ? 'carta_n' and s::text !~ 'palavra' then 'PASS ' else 'FAIL ' end || 'R01 estado público não revela cartas' || E'\n';

  -- Quem está na sala lê só a própria carta; tabelas privadas e anon não leem nada.
  perform pg_temp.as_user(p[2]); set local role authenticated; select count(*) into n from rodada_carta where sala_id=sid; reset role;
  out:=out || case when n=1 then 'PASS ' else 'FAIL ' end || 'R02 jogador lê só a própria carta' || E'\n';
  perform pg_temp.as_user(p[2]); set local role authenticated; select count(*) into n from rodada_carta where sala_id=sid and user_id<>p[2]; reset role;
  out:=out || case when n=0 then 'PASS ' else 'FAIL ' end || 'R03 jogador não lê cartas dos outros' || E'\n';
  perform pg_temp.as_user(esp); set local role authenticated; select count(*) into n from rodada_carta where sala_id=sid; reset role;
  out:=out || case when n=0 then 'PASS ' else 'FAIL ' end || 'R03a estranho não lê carta' || E'\n';
  begin
    set local role anon; perform count(*) from rodada_carta; reset role;
    out:=out || 'FAIL R04 anon leu carta' || E'\n';
  exception when others then reset role; out:=out || 'PASS R04 anon não lê carta' || E'\n'; end;
  begin
    perform pg_temp.as_user(p[2]); set local role authenticated; perform count(*) from rodada_sala; reset role;
    out:=out || 'FAIL R05 jogador leu tabela privada' || E'\n';
  exception when others then reset role; out:=out || 'PASS R05 tabelas privadas sem leitura direta' || E'\n'; end;

  -- Fora da fase não age; toque duplicado não duplica o estado.
  perform pg_temp.as_user(p[1]);
  begin perform rodada_acao(sid,1,1,'voto',jsonb_build_object('alvo',p[2])); out:=out || 'FAIL R06 voto fora da vez' || E'\n';
  exception when others then out:=out || 'PASS R06 ação fora da vez recusada' || E'\n'; end;
  s:=rodada_acao(sid,1,1,'pronto','{}'); antes:=s->'prontos'; s:=rodada_acao(sid,1,1,'pronto','{}');
  out:=out || case when s->'prontos'=antes and jsonb_array_length(antes)=1 then 'PASS ' else 'FAIL ' end || 'R07 toque duplo é idempotente' || E'\n';
  -- Um jogador sai do elenco: os restantes conseguem abrir a discussão.
  perform pg_temp.as_user(p[2]); perform rodada_acao(sid,1,1,'pronto','{}');
  delete from sala_jogadores where sala_id=sid and user_id=p[4];
  perform pg_temp.as_user(p[3]); s:=rodada_acao(sid,1,1,'pronto','{}');
  out:=out || case when s->>'fase'='discussao' then 'PASS ' else 'FAIL ' end || 'R08 saída de jogador não trava a rodada' || E'\n';
  -- Evento atrasado de uma carta antiga não muda a rodada atual.
  update salas set estado=jsonb_set(estado,'{fim}',to_jsonb(now()-interval '1 second')) where id=sid;
  s:=rodada_avancar(sid,1,1); antes:=s; s:=rodada_acao(sid,0,0,'querer_votar','{}');
  out:=out || case when s=antes then 'PASS ' else 'FAIL ' end || 'R09 ação atrasada é ignorada' || E'\n';
  -- Nova partida não recria a fila: a próxima palavra consome a posição seguinte.
  select ponteiro into n from rodada_sala where sala_id=sid;
  update salas set status='finalizado' where id=sid;
  perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid); perform rodada_iniciar(sid);
  out:=out || case when (select ponteiro from rodada_sala where sala_id=sid)=n+1 then 'PASS ' else 'FAIL ' end || 'R09a fila de palavras sobrevive à nova partida' || E'\n';

  -- 1.000 séries independentes de 10 sorteios para 4 pessoas.
  for serie in 1..1000 loop
    delete from sorteio_historico where sala_id=sid and tipo='teste';
    for rodada in 1..10 loop
      escolhidos:=sorteio_justo(sid,'teste',p,1);
      totais[array_position(p,escolhidos[1])]:=totais[array_position(p,escolhidos[1])]+1;
    end loop;
    if (select count(*) from unnest(p) u where not exists(select 1 from sorteio_historico h where h.sala_id=sid and h.tipo='teste' and h.user_id=u and h.vezes>0))>0 then faltou:=faltou+1; end if;
  end loop;
  out:=out || case when faltou < 5 then 'PASS ' else 'FAIL ' end || 'R10 1000x10: menos de 0,5% sem impostor (' || faltou || ')' || E'\n';
  out:=out || case when (select max(x)-min(x) from unnest(totais) x) <= 200 then 'PASS ' else 'FAIL ' end || 'R11 1000x10: cotas por posição até 25% ±1pp (' || array_to_string(totais,',') || ')' || E'\n';
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
