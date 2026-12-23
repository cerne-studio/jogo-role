-- Histórico da Resistência (041). O erro final desfaz tudo.
do $$
declare out text := ''; p uuid[] := array(select gen_random_uuid() from generate_series(1, 6)); sid uuid; rr jsonb; i int; u uuid;
begin
  foreach u in array p loop insert into auth.users (id) values (u); end loop;
  perform set_config('request.jwt.claim.sub', p[1]::text, true);
  rr := criar_sala('resistencia', 'Ana'); sid := (rr->>'sala_id')::uuid;
  for i in 2..6 loop perform set_config('request.jwt.claim.sub', p[i]::text, true); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  update salas set status = 'em_andamento' where id = sid;
  -- o sexto entrou depois do sorteio; o quinto saiu antes do fim e leva a derrota mesmo assim
  delete from sala_jogadores where sala_id = sid and user_id = p[5];
  update salas set status = 'finalizado', estado = jsonb_build_object('participantes', to_jsonb(p[1:5]), 'vencedor', 'leais',
    'placar', jsonb_build_object(p[1]::text, 1, p[2]::text, 1, p[3]::text, 1, p[4]::text, 0, p[5]::text, 0)) where id = sid;
  out := out || case when (select count(*) from historico_partidas where jogo = 'resistencia' and user_id = any(p)) = 5
    and (select count(*) from historico_partidas where user_id = any(p) and resultado = 'vitoria') = 3
    then 'PASS 5 registros, 3 vitorias' else 'FAIL historico da resistencia' end;
  raise exception E'RESULTADO\n%', out;
end $$;
