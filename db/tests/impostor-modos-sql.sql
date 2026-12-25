-- Impostor: votos múltiplos e modos (043), pelas RPCs de verdade.
-- Rodar apenas num Postgres local/descartável depois de 001-043. O erro final desfaz tudo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
-- erro esperado com a mensagem certa (erro por outro motivo não conta)
create or replace function pg_temp.recusa(cmd text, msg text) returns boolean language plpgsql as $f$
begin
  begin execute cmd; return false; exception when others then return sqlerrm like '%' || msg || '%'; end;
end $f$;
create or replace function pg_temp.ok(c boolean, nome text) returns text language sql as $f$
  select case when c then 'PASS ' else 'FAIL ' end || nome || E'\n'
$f$;
-- sala com a rodada 1 aberta e já na votação; p[1] é o host
create or replace function pg_temp.partida(p uuid[], cfg jsonb) returns uuid language plpgsql as $f$
declare rr jsonb; i int; sid uuid;
begin
  perform pg_temp.as_user(p[1]); rr := criar_sala('impostor', 'J1'); sid := (rr->>'sala_id')::uuid;
  for i in 2..cardinality(p) loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  perform pg_temp.as_user(p[1]);
  perform rodada_config(sid, cfg); perform rodada_iniciar(sid);
  update salas set estado = estado || '{"fase":"votacao"}' where id = sid;
  return sid;
end $f$;
-- impostores primeiro, depois inocentes
create or replace function pg_temp.ordem(sid uuid, p uuid[]) returns uuid[] language sql as $f$
  select array_agg(u order by not (rs.segredo->'impostores' ? u::text), u) from rodada_sala rs, unnest(p) u where rs.sala_id = sid
$f$;
create or replace function pg_temp.agir(sid uuid, u uuid, acao text, dados jsonb) returns jsonb language plpgsql as $f$
declare e jsonb;
begin
  perform pg_temp.as_user(u); select estado into e from salas where id = sid;
  return rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, acao, dados);
end $f$;
create or replace function pg_temp.votar(sid uuid, u uuid, variadic a uuid[]) returns jsonb language sql as $f$
  select pg_temp.agir(sid, u, 'voto', jsonb_build_object('alvos', to_jsonb(a)))
$f$;
create or replace function pg_temp.chutar(sid uuid, u uuid, t text) returns jsonb language sql as $f$
  select pg_temp.agir(sid, u, 'chute', jsonb_build_object('texto', t))
$f$;
-- os três inocentes votam nos dois impostores; os impostores votam em dois inocentes
create or replace function pg_temp.pegar_dois(sid uuid, o uuid[]) returns jsonb language plpgsql as $f$
begin
  perform pg_temp.votar(sid, o[1], o[3], o[4]); perform pg_temp.votar(sid, o[2], o[3], o[4]);
  perform pg_temp.votar(sid, o[3], o[1], o[2]); perform pg_temp.votar(sid, o[4], o[1], o[2]);
  return pg_temp.votar(sid, o[5], o[1], o[2]);
end $f$;
-- o estado público mostra papel ou palavra da rodada?
create or replace function pg_temp.vaza(sid uuid, e jsonb) returns boolean language sql as $f$
  select (e - 'config') ?| array['impostores', 'segredo', 'base', 'impostor', 'palavra', 'papel']
      or position(to_jsonb(rs.segredo->>'base')::text in (e - 'categoria')::text) > 0
      or position(to_jsonb(rs.segredo->>'impostor')::text in (e - 'categoria')::text) > 0
      or coalesce(e->'resultado', 'null') <> 'null' or coalesce(e->'pego', 'null') <> 'null'
  from rodada_sala rs where rs.sala_id = sid
$f$;

do $$
declare
  p uuid[] := array(select gen_random_uuid() from generate_series(1, 5));
  k2 jsonb := '{"impostores":2,"discussao":60,"total":3}'; k1 jsonb := '{"impostores":1,"discussao":60,"total":3}';
  sid uuid; o uuid[]; e jsonb; r jsonb; out text := ''; q int; q2 int; i int; base text; bom boolean; cartas jsonb; antes jsonb;
begin
  -- secreto: cartas, RLS e estado
  sid := pg_temp.partida(p, k2 || '{"modo":"secreto"}'); o := pg_temp.ordem(sid, p);
  select count(*), count(*) filter (where conteudo->>'papel' = 'oculto' and conteudo ? 'palavra' and conteudo - 'papel' - 'palavra' = '{}')
    into q, q2 from rodada_carta where sala_id = sid;
  out := out || pg_temp.ok(q = 5 and q2 = 5, 'M01 secreto: toda carta é só papel oculto + palavra');
  perform pg_temp.as_user(o[3]);
  set local role authenticated;
  select count(*), jsonb_agg(conteudo) into q, cartas from rodada_carta where sala_id = sid;
  reset role;
  bom := not has_table_privilege('authenticated', 'rodada_sala', 'select') and not has_table_privilege('authenticated', 'rodada_resposta', 'select');
  out := out || pg_temp.ok(q = 1 and cartas->0->>'papel' = 'oculto' and bom, 'M02 secreto: jogador lê só a própria carta; segredo e votos fechados');
  select estado into e from salas where id = sid; bom := not pg_temp.vaza(sid, e);
  e := pg_temp.votar(sid, o[1], o[3], o[4]); bom := bom and not pg_temp.vaza(sid, e) and jsonb_array_length(e->'pegos') = 0;
  out := out || pg_temp.ok(bom, 'M03 secreto: estado não vaza papel nem palavra antes do resultado');

  -- secreto: dois pegos vão direto ao resultado
  e := pg_temp.pegar_dois(sid, o); r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->>'vencedor' = 'grupo' and jsonb_array_length(r->'pegos') = 2
    and r->'escaparam' = '[]' and r->'chutes' = '[]' and r->'chute' = 'null'
    and r->'pontos' = jsonb_build_object(o[1], 0, o[2], 0, o[3], 3, o[4], 3, o[5], 3), 'M04 secreto: dois pegos, grupo vence, sem palpite');

  -- secreto: o lado do par varia entre rodadas
  q := 0; q2 := 0;
  for i in 2..41 loop
    perform rodada_abrir_impostor(sid, i);
    if exists (select 1 from rodada_sala rs join impostor_palavras w on w.base = rs.segredo->>'base' and w.impostor = rs.segredo->>'impostor' where rs.sala_id = sid)
      then q := q + 1; else q2 := q2 + 1; end if;
  end loop;
  out := out || pg_temp.ok(q > 0 and q2 > 0, 'M05 secreto: lados do par trocam (' || q || ' normais, ' || q2 || ' trocados)');

  -- palpite: um acerta, outro erra
  sid := pg_temp.partida(p, k2); o := pg_temp.ordem(sid, p);
  select segredo->>'base' into base from rodada_sala where sala_id = sid;
  e := pg_temp.pegar_dois(sid, o);
  out := out || pg_temp.ok(e->>'fase' = 'chute' and e->>'modo' = 'palpite' and jsonb_array_length(e->'pegos') = 2 and not pg_temp.vaza(sid, e), 'M06 palpite é o padrão e dois pegos abrem o palpite sem apontar impostor');
  out := out || pg_temp.ok(pg_temp.recusa(format('select pg_temp.chutar(%L,%L,''x'')', sid, o[3]), 'so impostor pego chuta'), 'M07 inocente não chuta');
  select to_jsonb(s) into antes from salas s where id = sid;
  e := pg_temp.chutar(sid, o[1], base);
  out := out || pg_temp.ok(e->>'fase' = 'chute' and (select to_jsonb(s) from salas s where id = sid) = antes, 'M08 palpite dado não muda nada na sala pública');
  out := out || pg_temp.ok(pg_temp.recusa(format('select pg_temp.chutar(%L,%L,''x'')', sid, o[1]), 'uma vez'), 'M09 cada pego chuta uma vez');
  e := pg_temp.chutar(sid, o[2], 'zzqqxx'); r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->>'vencedor' = 'impostores' and r->'escaparam' = to_jsonb(array[o[1]])
    and r->'pontos' = jsonb_build_object(o[1], 2, o[2], 0, o[3], 2, o[4], 2, o[5], 2)
    and r->'chutes' @> jsonb_build_array(jsonb_build_object('jogador', o[1], 'texto', base, 'certo', true), jsonb_build_object('jogador', o[2], 'texto', 'zzqqxx', 'certo', false)),
    'M10 um acerta e outro erra: impostores vencem, só quem acertou pontua');

  -- palpite: tempo esgotado vale erro
  sid := pg_temp.partida(p, k2); o := pg_temp.ordem(sid, p);
  perform pg_temp.pegar_dois(sid, o); perform pg_temp.chutar(sid, o[1], 'zzqqxx');
  perform rodada_avancar(sid);
  out := out || pg_temp.ok((select estado->>'fase' from salas where id = sid) = 'chute', 'M11 não fecha antes do tempo');
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 minute')) where id = sid;
  e := rodada_avancar(sid); r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->>'vencedor' = 'grupo' and jsonb_array_length(r->'chutes') = 2
    and r->'chutes' @> jsonb_build_array(jsonb_build_object('jogador', o[2], 'texto', null, 'certo', false)), 'M12 sem palpite no tempo conta como erro');

  -- sem_palpite
  sid := pg_temp.partida(p, k2 || '{"modo":"sem_palpite"}'); o := pg_temp.ordem(sid, p);
  e := pg_temp.pegar_dois(sid, o);
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and e->'resultado'->>'vencedor' = 'grupo' and e->'resultado'->'chutes' = '[]'
    and (select count(*) from rodada_carta where sala_id = sid and conteudo->>'papel' = 'impostor') = 2, 'M13 sem_palpite: papéis na carta e resultado direto');

  -- captura mista: um impostor e um inocente
  sid := pg_temp.partida(p, k2); o := pg_temp.ordem(sid, p);
  perform pg_temp.votar(sid, o[1], o[3]); perform pg_temp.votar(sid, o[2], o[3]); perform pg_temp.votar(sid, o[3], o[1]);
  perform pg_temp.votar(sid, o[4], o[3], o[1]); e := pg_temp.votar(sid, o[5], o[3]);
  out := out || pg_temp.ok(e->>'fase' = 'chute' and e->'pegos' = to_jsonb(array[o[3], o[1]]) and not pg_temp.vaza(sid, e)
    and (select segredo->>'pego' from rodada_sala where sala_id = sid) = o[1]::text, 'M14 misto: pegos por votos; quem é impostor só no segredo');
  bom := pg_temp.recusa(format('select pg_temp.chutar(%L,%L,''x'')', sid, o[3]), 'so impostor pego chuta');
  e := pg_temp.chutar(sid, o[1], 'zzqqxx'); r := e->'resultado';
  out := out || pg_temp.ok(bom and e->>'fase' = 'resultado' and r->>'vencedor' = 'impostores' and r->'escaparam' = to_jsonb(array[o[2]])
    and jsonb_array_length(r->'chutes') = 1 and r->'chutes'->0->>'jogador' = o[1]::text and r->>'pego' = o[1]::text and r->'pontos'->>o[2]::text = '2', 'M15 misto: inocente pego não chuta nem segura a rodada');

  -- K=1: inocente na frente e empate, como na 034
  sid := pg_temp.partida(p, k1); o := pg_temp.ordem(sid, p);
  perform pg_temp.votar(sid, o[1], o[2]); perform pg_temp.votar(sid, o[2], o[1]);
  for i in 3..5 loop e := pg_temp.votar(sid, o[i], o[2]); end loop; r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->'pego' = 'null' and r->'pegos' = to_jsonb(array[o[2]]) and r->>'vencedor' = 'impostores' and r->'chutes' = '[]', 'M16 K=1: inocente pego não vira pego nem abre palpite');
  sid := pg_temp.partida(p, k1); o := pg_temp.ordem(sid, p);
  perform pg_temp.votar(sid, o[1], o[2]); perform pg_temp.votar(sid, o[2], o[1]); perform pg_temp.votar(sid, o[3], o[1]);
  perform pg_temp.votar(sid, o[4], o[2]); e := pg_temp.votar(sid, o[5], o[3]); r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->'pegos' = '[]' and r->'pego' = 'null' and r->>'vencedor' = 'impostores', 'M17 K=1: empate não pega ninguém');

  -- cliente antigo manda alvo, em rodada aberta antes da migração
  sid := pg_temp.partida(p, k1); o := pg_temp.ordem(sid, p);
  update rodada_sala set segredo = '{}' where sala_id = sid;
  update salas set estado = estado - 'pegos' - 'max_votos' - 'modo' where id = sid;
  perform pg_temp.agir(sid, o[1], 'voto', jsonb_build_object('alvo', o[2]));
  update rodada_resposta set dados = dados - 'alvos' where sala_id = sid;
  for i in 2..5 loop e := pg_temp.agir(sid, o[i], 'voto', jsonb_build_object('alvo', o[1])); end loop;
  bom := e->>'fase' = 'chute' and e->>'pego' = o[1]::text;
  e := pg_temp.chutar(sid, o[1], 'zzqqxx'); r := e->'resultado';
  out := out || pg_temp.ok(bom and r->>'vencedor' = 'grupo' and r->>'pego' = o[1]::text and r->'chute'->>'certo' = 'false'
    and r->'pontos' = jsonb_build_object(o[1], 0, o[2], 2, o[3], 2, o[4], 2, o[5], 2), 'M18 alvo antigo e rodada aberta antes da 043');

  -- votos inválidos
  sid := pg_temp.partida(p, k2); o := pg_temp.ordem(sid, p);
  bom := true;
  foreach e in array array[
    jsonb_build_object('alvos', array[o[3]]), jsonb_build_object('alvos', array[o[1], o[1]]), jsonb_build_object('alvos', array[o[1], o[2], o[4]]),
    '{"alvos":[]}', '{"alvos":[null]}', '{}', jsonb_build_object('alvos', array[gen_random_uuid()]), jsonb_build_object('alvo', o[3])]
  loop
    if not pg_temp.recusa(format('select pg_temp.agir(%L,%L,''voto'',%L)', sid, o[3], e), 'voto invalido') then
      bom := false; out := out || 'aceitou ou deu outro erro: ' || e::text || E'\n';
    end if;
  end loop;
  out := out || pg_temp.ok(bom and not exists (select 1 from rodada_resposta where sala_id = sid), 'M19 voto próprio, repetido, demais, vazio ou de fora recusado');

  -- impostor pego sai durante o palpite: basta o que ficou
  -- (sair_sala não remove ninguém com a partida rolando; aqui a linha some direto)
  perform pg_temp.pegar_dois(sid, o);
  delete from sala_jogadores where sala_id = sid and user_id = o[2];
  e := pg_temp.chutar(sid, o[1], 'zzqqxx'); r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->>'vencedor' = 'grupo' and not r->'pontos' ? o[2]::text, 'M20 pego que saiu não segura o palpite');

  -- impostor pego sai antes da apuração: pego aponta para quem ficou
  sid := pg_temp.partida(p, k2); o := pg_temp.ordem(sid, p);
  perform pg_temp.votar(sid, o[3], o[1], o[2]); perform pg_temp.votar(sid, o[4], o[1], o[2]); perform pg_temp.votar(sid, o[5], o[1], o[2]);
  delete from sala_jogadores where sala_id = sid and user_id = o[1];
  e := pg_temp.votar(sid, o[2], o[3]);
  out := out || pg_temp.ok(e->>'fase' = 'chute' and not pg_temp.vaza(sid, e) and (select segredo->>'pego' from rodada_sala where sala_id = sid) = o[2]::text, 'M21 pego que saiu antes não é o pego da vez');

  -- único pego saiu: sem fase de palpite
  sid := pg_temp.partida(p, k1); o := pg_temp.ordem(sid, p);
  for i in 2..4 loop perform pg_temp.votar(sid, o[i], o[1]); end loop;
  delete from sala_jogadores where sala_id = sid and user_id = o[1];
  e := pg_temp.votar(sid, o[5], o[2]); r := e->'resultado';
  out := out || pg_temp.ok(e->>'fase' = 'resultado' and r->>'vencedor' = 'grupo' and r->'chutes' = '[]', 'M22 único pego saiu: direto ao resultado');

  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
