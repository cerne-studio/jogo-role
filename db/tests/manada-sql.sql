-- Resistência online (035): regras de 5 a 10, papéis secretos, votos, missões, ausências. O erro final desfaz tudo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
create or replace function pg_temp.st(sid uuid) returns jsonb language sql as $f$ select estado from salas where id = sid $f$;
create or replace function pg_temp.ok(cond boolean, nome text) returns text language sql as $f$
  select case when coalesce(cond, false) then 'PASS ' else 'FAIL ' end || nome || E'\n'
$f$;
create or replace function pg_temp.resp(sid uuid, u uuid, t text) returns void language plpgsql as $f$
begin perform pg_temp.as_user(u); perform confirmar_resposta(sid, t); end $f$;
create or replace function pg_temp.rev(sid uuid, u uuid, acao text, dados jsonb default '{}') returns jsonb language plpgsql as $f$
begin perform pg_temp.as_user(u); return manada_revisar(sid, (pg_temp.st(sid)->>'n')::int, acao, dados); end $f$;
create or replace function pg_temp.recusa(u uuid, papel text, cmd text) returns boolean language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  begin
    execute format('set local role %I', papel); execute cmd; reset role; return false;
  exception when others then reset role; return true;
  end;
end $f$;
-- tamanhos dos grupos da revisão, do maior para o menor
create or replace function pg_temp.tam(sid uuid) returns text language sql as $f$
  select string_agg(g->>'tamanho', ',' order by (g->>'tamanho')::int desc) from jsonb_array_elements(pg_temp.st(sid)->'revisao'->'grupos') g
$f$;

do $$
declare
  out text := ''; p uuid[]; sid uuid; rr jsonb; i int; e jsonb; vistas text[] := '{}'; rep boolean := false;
begin
  out := out || pg_temp.ok(manada_chave('Os Cachorros') = manada_chave('cachorro'), 'artigo e plural');
  out := out || pg_temp.ok(manada_chave('limões') = manada_chave('limão') and manada_chave('flores') = manada_chave('flor')
    and manada_chave('pães') = manada_chave('pão') and manada_chave('animais') = manada_chave('animal'), 'plurais irregulares');
  out := out || pg_temp.ok((select count(*) from sinonimos) > 400, 'sinonimos semeados');
  out := out || pg_temp.ok((select manada_chave(termo) = manada_chave(canonico) from sinonimos order by termo limit 1), 'sinonimo vale');
  out := out || pg_temp.ok(manada_chave('😀') <> manada_chave('🐶') and manada_chave('🐶') <> '', 'emoji nao vira vazio');
  out := out || pg_temp.ok(manada_chave('gato') <> manada_chave('pato') and manada_chave('mala') <> manada_chave('bala')
    and not manada_digitacao('mala','bala') and not manada_parecida('mala','bala') and not manada_parecida('gato','pato'), 'gato/pato e mala/bala separados');
  out := out || pg_temp.ok(manada_digitacao('chocolate','chocolte') and manada_digitacao('chocolte','chocolate')
    and not manada_digitacao('sorvet','sorvete') and manada_parecida('gato','gata'), 'digitacao simetrica; genero so sugere');

  p := array(select gen_random_uuid() from generate_series(1, 5));
  perform pg_temp.as_user(p[1]); rr := criar_sala('manada', 'Ana'); sid := (rr->>'sala_id')::uuid;
  for i in 2..5 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  perform pg_temp.as_user(p[1]); perform iniciar_partida(sid);
  e := pg_temp.st(sid);
  out := out || pg_temp.ok(e->>'fase' = 'respondendo' and e->>'fim' is not null, 'comeca com relogio');

  perform pg_temp.resp(sid, p[1], 'chocolate'); perform pg_temp.resp(sid, p[2], 'Chocolate!'); perform pg_temp.resp(sid, p[3], 'chocolte');
  perform pg_temp.resp(sid, p[4], 'gato');
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'respondendo' and not pg_temp.st(sid) ? 'revisao_vazia' and pg_temp.st(sid)->>'revisao' is null, 'respostas secretas antes de fechar');
  perform pg_temp.resp(sid, p[5], 'gata');
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'revisao' and pg_temp.tam(sid) = '3,1,1', 'junta digitacao, abre revisao');
  out := out || pg_temp.ok(jsonb_array_length(pg_temp.st(sid)->'revisao'->'sugestoes') = 1, 'sugere gato/gata');
  out := out || pg_temp.ok(pg_temp.recusa(p[2], 'authenticated', format('select manada_revisar(%L, %s, ''confirmar'')', sid, pg_temp.st(sid)->>'n')), 'nao-host nao confirma antes de 30s');
  out := out || pg_temp.ok(pg_temp.recusa(p[2], 'authenticated', format('select manada_revisar(%L, %s, ''juntar'', ''{}'')', sid, pg_temp.st(sid)->>'n')), 'nao-host nao junta');
  perform pg_temp.rev(sid, p[1], 'juntar', '{"de":"gata","para":"gato"}');
  out := out || pg_temp.ok(pg_temp.tam(sid) = '3,2', 'host junta com um toque');
  perform pg_temp.rev(sid, p[1], 'separar', jsonb_build_object('user', p[3]));
  out := out || pg_temp.ok(pg_temp.tam(sid) = '2,2,1', 'host separa');
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '2 seconds')) where id = sid;
  perform pg_temp.rev(sid, p[2], 'confirmar');
  e := pg_temp.st(sid);
  out := out || pg_temp.ok(e->>'fase' = 'revelado' and (e->>'revelado')::boolean and e->'pontuacoes' = '{}'::jsonb and e->>'vaca_rosa' = p[3]::text,
    'qualquer um confirma depois de 30s; empate nao pontua; vaca rosa');
  out := out || pg_temp.ok((pg_temp.rev(sid, p[1], 'confirmar')->>'ignorado')::boolean, 'toque duplo ignorado');
  out := out || pg_temp.ok(pg_temp.recusa(p[2], 'authenticated', format('select proxima_rodada(%L)', sid)), 'nao-host nao avanca');

  -- prazo sem todos; ausente não segura a rodada
  perform pg_temp.as_user(p[1]); perform proxima_rodada(sid);
  out := out || pg_temp.ok((proxima_rodada(sid)->>'ignorado')::boolean and pg_temp.st(sid)->>'rodada' = '2', 'proxima dupla ignorada');
  perform pg_temp.as_user(p[1]); perform manada_avancar(sid);
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'respondendo', 'antes do prazo nao anda');
  perform pg_temp.resp(sid, p[1], 'azul');
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '2 seconds')) where id = sid;
  perform pg_temp.as_user(p[2]); perform manada_avancar(sid);
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'revisao', 'prazo abre revisao');
  out := out || pg_temp.ok(pg_temp.recusa(p[2], 'authenticated', format('select confirmar_resposta(%L, ''tarde'')', sid)), 'resposta atrasada recusada');

  -- 40 perguntas sem repetir
  for i in 1..40 loop
    if pg_temp.st(sid)->>'pergunta' = any(vistas) then rep := true; end if;
    vistas := vistas || (pg_temp.st(sid)->>'pergunta');
    perform manada_nova_pergunta(sid, i);
  end loop;
  out := out || pg_temp.ok(not rep, 'sem pergunta repetida');

  -- 8+ pontos: empate no topo joga mais uma; depois o maior vence
  update salas set estado = estado || jsonb_build_object('pontuacoes', jsonb_build_object(p[1]::text, 8, p[2]::text, 8), 'vaca_rosa', null) where id = sid;
  perform pg_temp.resp(sid, p[3], 'um'); perform pg_temp.resp(sid, p[4], 'dois'); perform pg_temp.resp(sid, p[1], 'sol'); perform pg_temp.resp(sid, p[2], 'sol');
  perform pg_temp.resp(sid, p[5], 'mar');
  perform pg_temp.rev(sid, p[1], 'confirmar');
  out := out || pg_temp.ok((select status from salas where id = sid) = 'em_andamento', 'empate 9x9 segue');
  perform pg_temp.as_user(p[1]); perform proxima_rodada(sid);
  update salas set estado = jsonb_set(estado, array['pontuacoes', p[2]::text], '11') where id = sid;
  for i in 1..5 loop perform pg_temp.resp(sid, p[i], 'lua'); end loop;
  perform pg_temp.rev(sid, p[1], 'confirmar');
  out := out || pg_temp.ok((select status from salas where id = sid) = 'finalizado' and pg_temp.st(sid)->>'vencedor' = p[2]::text, 'maior placar vence');

  perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid); perform iniciar_partida(sid);
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'respondendo' and not exists (select 1 from manada_respostas where sala_id = sid)
    and pg_temp.st(sid)->'pontuacoes' = '{}'::jsonb, 'nova partida limpa');

  out := out || pg_temp.ok(pg_temp.recusa(p[2], 'authenticated', 'select * from sinonimos')
    and pg_temp.recusa(p[2], 'anon', format('select manada_avancar(%L)', sid))
    and pg_temp.recusa(p[2], 'authenticated', format('select manada_quadro(%L, 1)', sid))
    and pg_temp.recusa(p[2], 'authenticated', format('select manada_abrir_revisao(%L)', sid))
    and pg_temp.recusa(p[2], 'authenticated', format('select calcular_resultado_manada(%L, 1)', sid)), 'internas fechadas');
  raise exception E'RESULTADO\n%', out;
end $$;

do $$
declare out text := ''; p uuid[] := array(select gen_random_uuid() from generate_series(1, 4)); sid uuid; rr jsonb; i int; n int; r jsonb;
begin
  out := out || pg_temp.ok(not manada_digitacao(manada_base('copa 2014'), manada_base('copa 2018')) and not manada_digitacao(manada_base('vizinho'), manada_base('vizinha'))
    and not manada_digitacao(manada_base('cachorro'), manada_base('cachorra')) and not manada_digitacao(manada_base('quinta-feira'), manada_base('quarta-feira')), 'numero, genero e palavra diferente não juntam sozinhos');
  out := out || pg_temp.ok(manada_chave('pais') <> manada_chave('pai') and manada_chave('luzes') = manada_chave('luz')
    and manada_chave('cores') = manada_chave('cor'), 'pais não é pai; luzes e cores');
  perform pg_temp.as_user(p[1]); rr := criar_sala('manada', 'Ana'); sid := (rr->>'sala_id')::uuid;
  for i in 2..4 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  perform pg_temp.as_user(p[1]); perform iniciar_partida(sid);
  insert into sala_presenca(sala_id, user_id, visto) values (sid, p[4], now() - interval '60 seconds')
    on conflict (sala_id, user_id) do update set visto = excluded.visto;
  n := (pg_temp.st(sid)->>'n')::int;
  perform pg_temp.as_user(p[1]); r := confirmar_resposta(sid, 'velha', n - 1);
  out := out || pg_temp.ok((r->>'ignorado')::boolean and not exists (select 1 from manada_respostas where sala_id = sid), 'resposta de fase antiga é ignorada');
  for i in 1..3 loop perform pg_temp.resp(sid, p[i], 'gato'); end loop;
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'respondendo', 'revisão espera o celular bloqueado');
  perform pg_temp.resp(sid, p[4], 'gato');
  out := out || pg_temp.ok(pg_temp.st(sid)->>'fase' = 'revisao', 'todos responderam: abre a revisão');
  -- cópia do bloco final da 038 (partida sem fase volta pro lobby)
  update salas set status = 'em_andamento', estado = '{}'::jsonb where id = sid;
  delete from manada_respostas where sala_id in (select id from salas where jogo = 'manada' and status = 'em_andamento' and estado->>'fase' is null);
  update salas set status = 'lobby', estado = '{}'::jsonb, atualizada_em = clock_timestamp()
   where jogo = 'manada' and status = 'em_andamento' and estado->>'fase' is null;
  out := out || pg_temp.ok((select status from salas where id = sid) = 'lobby', 'partida antiga sem fase volta pro lobby');
  out := out || pg_temp.ok(not manada_digitacao('professor','professora') and not manada_digitacao('jogadora','jogador'), 'genero com a sobrando nao junta sozinho');
  out := out || pg_temp.ok(not has_table_privilege('anon','manada_perguntas','insert') and not has_table_privilege('authenticated','manada_perguntas','update')
    and (select relrowsecurity from pg_class where oid = 'manada_perguntas'::regclass), 'perguntas fechadas pro cliente');
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
