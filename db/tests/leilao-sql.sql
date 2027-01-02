-- LEILÃO do Draft FC (db/050). Roda no banco local (npm run test:sql). Um bloco só: o erro final desfaz tudo.
-- O relógio não é esperado: pg_temp.abrir/vencer voltam abre_em/prazo no tempo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
end $f$;
create or replace function pg_temp.ok(cond boolean, nome text) returns text language sql as $f$
  select case when coalesce(cond, false) then 'PASS ' else 'FAIL ' end || nome || E'\n'
$f$;
create or replace function pg_temp.e(sid uuid) returns jsonb language sql as $f$ select estado from salas where id = sid $f$;
create or replace function pg_temp.l(sid uuid) returns jsonb language sql as $f$ select estado->'leilao' from salas where id = sid $f$;
create or replace function pg_temp.vez(sid uuid) returns uuid language sql as $f$ select (estado->'leilao'->>'vez')::uuid from salas where id = sid $f$;
create or replace function pg_temp.n(sid uuid, k text) returns int language sql as $f$ select (estado->'leilao'->>k)::int from salas where id = sid $f$;
create or replace function pg_temp.membro(sid uuid, i int) returns uuid language sql as $f$
  select (estado->'leilao'->'ordem'->>i)::uuid from salas where id = sid
$f$;
create or replace function pg_temp.set_l(sid uuid, caminho text[], v jsonb) returns void language sql as $f$
  update salas set estado = jsonb_set(estado, array['leilao'] || caminho, v) where id = sid
$f$;
create or replace function pg_temp.abrir(sid uuid) returns void language sql as $f$
  update salas set estado = jsonb_set(jsonb_set(estado, '{leilao,abre_em}', to_jsonb(clock_timestamp() - interval '1 second')),
    '{leilao,prazo}', to_jsonb(clock_timestamp() + interval '10 seconds')) where id = sid
$f$;
create or replace function pg_temp.vencer(sid uuid) returns void language sql as $f$
  update salas set estado = jsonb_set(estado, '{leilao,prazo}', to_jsonb(clock_timestamp() - interval '2 seconds')) where id = sid
$f$;
create or replace function pg_temp.lance(sid uuid, u uuid, v int, d_lote int default 0, d_jogada int default 0) returns jsonb language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  return fd_leilao_lance(sid, pg_temp.n(sid, 'lote') + d_lote, pg_temp.n(sid, 'jogada') + d_jogada, v);
end $f$;
create or replace function pg_temp.passar(sid uuid, u uuid) returns jsonb language plpgsql as $f$
begin
  perform pg_temp.as_user(u);
  return fd_leilao_passar(sid, pg_temp.n(sid, 'lote'));
end $f$;
create or replace function pg_temp.avancar(sid uuid) returns void language plpgsql as $f$
begin
  perform pg_temp.as_user((select user_id from sala_jogadores where sala_id = sid limit 1));
  perform fd_avancar(sid);
end $f$;
create or replace function pg_temp.estourar(sid uuid) returns void language plpgsql as $f$
begin
  perform pg_temp.vencer(sid); perform pg_temp.avancar(sid);
end $f$;

-- sala de draft com n pessoas, já no leilão (a primeira é o host)
create or replace function pg_temp.sala(p_n int) returns uuid language plpgsql as $f$
declare u uuid[] := '{}'; i int; rr jsonb; sid uuid; forms text[] := array['4-3-3','4-4-2','4-2-3-1','3-5-2','4-5-1','5-3-2','3-4-3'];
begin
  for i in 1..p_n loop u := u || gen_random_uuid(); insert into auth.users(id) values (u[i]); end loop;
  perform pg_temp.as_user(u[1]); rr := criar_sala('draft', 'J1'); sid := (rr->>'sala_id')::uuid;
  for i in 2..p_n loop perform pg_temp.as_user(u[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  perform pg_temp.as_user(u[1]); perform fd_configurar(sid, 'historico', null, 8); perform iniciar_partida(sid);
  for i in 1..p_n loop perform pg_temp.as_user(u[i]); perform fd_definir_formacao(sid, forms[1 + (i - 1) % 7]); end loop;
  return sid;
end $f$;

-- põe a sala no estado "draft por letra em andamento", com q[i] slots já escolhidos pelo i-ésimo jogador
create or replace function pg_temp.antiga(sid uuid, q int[]) returns uuid[] language plpgsql as $f$
declare u uuid[] := array(select user_id from sala_jogadores where sala_id = sid order by nome); i int; s int; p int;
begin
  delete from fd_escolhas where sala_id = sid;
  for i in 1..cardinality(u) loop
    for s in 1..q[i] loop
      select j.pid into p from fd_jogadores j
      where not exists (select 1 from fd_escolhas x where x.sala_id = sid and x.jogador_pid = j.pid)
        and j.posicoes && (case when s > 11 then fd_aceita_banco(s) else
          (select fd_aceita(f.slots[s]) from fd_formacoes f where f.nome = pg_temp.e(sid)->'formacoes'->>(u[i]::text)) end)
      order by random() limit 1;
      insert into fd_escolhas(sala_id, user_id, slot, jogador_pid, rodada) values (sid, u[i], s, p, 1);
    end loop;
  end loop;
  update salas set estado = (estado - 'leilao') || '{"fase":"draft","rodada":3,"letra":"A","letras":["A"],"prazos":{},"ja_escolheu":[],"ext":[],"feed":[],"escolha_ini":"2020-01-01T00:00:00Z"}' where id = sid;
  perform pg_temp.avancar(sid);
  return u;
end $f$;

-- invariantes; devolve '' quando está tudo certo
create or replace function pg_temp.inv(sid uuid) returns text language plpgsql as $f$
declare est jsonb := pg_temp.e(sid); r record; n int; s text := ''; cod text;
begin
  for r in select key::uuid as u, (value->>'saldo')::int as saldo, (value->>'comprados')::int as c from jsonb_each(est->'leilao'->'part') loop
    select count(*) into n from fd_escolhas where sala_id = sid and user_id = r.u;
    if n <> r.c then s := s || format(' comprados %s<>%s;', r.c, n); end if;
    if r.saldo < 0 then s := s || ' saldo negativo;'; end if;
    if r.saldo < 15 - r.c then s := s || format(' teto não cobre (saldo %s, comprados %s);', r.saldo, r.c); end if;
    if exists (select 1 from fd_escolhas where sala_id = sid and user_id = r.u and (slot < 1 or slot > 15)) then s := s || ' slot fora;'; end if;
    if exists (select 1 from fd_escolhas where sala_id = sid and user_id = r.u and slot > 11)
       and (select count(*) from fd_escolhas where sala_id = sid and user_id = r.u and slot <= 11) < 11 then s := s || ' reserva com titular vazio;'; end if;
  end loop;
  if (select count(*) <> count(distinct jogador_pid) from fd_escolhas where sala_id = sid) then s := s || ' jogador repetido;'; end if;
  if (select count(*) from jsonb_object_keys(est->'pegos')) <> (select count(*) from fd_escolhas where sala_id = sid) then s := s || ' pegos;'; end if;
  select codigo into cod from salas where id = sid;
  if (est::text || tv_estado(cod)::text) ~ '"(vistos|cortes|tempos|abriu)"' then s := s || ' segredo no estado;'; end if;
  return s;
end $f$;

create or replace function pg_temp.cheio(sid uuid) returns boolean language sql as $f$
  select not exists (
    select 1 from sala_jogadores sj where sj.sala_id = sid and
      (select array_agg(e.slot::int order by e.slot) from fd_escolhas e where e.sala_id = sid and e.user_id = sj.user_id)
      is distinct from array(select generate_series(1, 15)))
$f$;

-- joga o leilão ao acaso até sair da fase 'draft'
create or replace function pg_temp.jogar(sid uuid) returns text language plpgsql as $f$
declare passos int := 0; u uuid; o uuid; r jsonb; v int; x float8; s text := ''; n int;
begin
  while pg_temp.e(sid)->>'fase' = 'draft' and passos < 6000 loop
    passos := passos + 1;
    n := jsonb_array_length(pg_temp.l(sid)->'ordem');
    if (pg_temp.l(sid)->>'pausado')::boolean then
      -- quem completou o elenco não retoma a pausa: volta alguém com compra sobrando
      perform pg_temp.as_user((select key::uuid from jsonb_each(pg_temp.l(sid)->'part') where (value->>'comprados')::int < 15 limit 1));
      perform fd_leilao_voltar(sid);
    else
      u := pg_temp.vez(sid); x := random();
      perform pg_temp.abrir(sid);
      if x < 0.02 then
        perform pg_temp.estourar(sid);
      elsif x < 0.10 then
        o := pg_temp.membro(sid, floor(random() * n)::int);
        perform pg_temp.passar(sid, o);
      else
        v := coalesce((pg_temp.l(sid)->>'valor')::int + 1, pg_temp.n(sid, 'abertura'));
        if x < (case when pg_temp.l(sid)->>'lider' is null then 0.85 else 0.55 end) then
          r := pg_temp.lance(sid, u, v);
          if not (r->>'ok')::boolean then
            if r->>'motivo' <> 'teto' then s := s || ' lance recusado ' || r::text; exit; end if;
            perform pg_temp.passar(sid, u);
          end if;
        else
          perform pg_temp.passar(sid, u);
        end if;
      end if;
    end if;
    s := s || pg_temp.inv(sid);
    exit when s <> '';
  end loop;
  if pg_temp.e(sid)->>'fase' = 'draft' then s := s || ' travou em draft'; end if;
  return s;
end $f$;

do $$
declare
  out text := ''; sid uuid; sid2 uuid; a uuid; b uuid; c uuid; u uuid[]; r jsonb; r2 jsonb; antes jsonb; x jsonb;
  i int; k int; j int; v int; lote int; jog int; s text; n int; cod text; host uuid; papel text; q text;
  pos text[] := array['{CB}', '{LB,LWB}', '{RB,RWB}', '{CDM,CM}', '{CM,CAM}', '{CAM,CF}', '{LM,LW}', '{RM,RW}', '{ST}', '{LW,ST}', '{RW,RM}', '{CB,CDM}'];
begin
  insert into fd_jogadores(pool, id_fonte, nome, nome_completo, letras, posicoes, overall, liga)
    select 'hist', 800000 + g, 'Leilao ' || g, 'Leilao ' || g, 'L',
      case when g % 8 = 0 then array['GK'] else (pos[1 + (g - g / 8) % 12])::text[] end, 60 + (g * 7) % 33, 'Teste'
    from generate_series(1, 384) g;
  insert into fd_jogadores(pool, id_fonte, nome, nome_completo, letras, posicoes, overall, liga)
    select 'hist', 810000 + g, 'Curto ' || g, 'Curto ' || g, 'C',
      case when g % 10 = 0 then array['GK'] else (pos[1 + g % 12])::text[] end, 60 + g % 30, 'Curta'
    from generate_series(1, 30) g;
  insert into fd_clubes(pool, clube_id, nome, sigla, liga, formacao, overall, picks)
    select 'hist', 800000 + g, 'Clube ' || g, 'C' || g, 'Teste', '4-3-3', 70, '[]'::jsonb from generate_series(1, 20) g;

  out := out || pg_temp.ok(
    (fd_leilao_config(1)->>'lotes_max')::int = 45 and (fd_leilao_config(2)->>'lotes_max')::int = 45
    and (fd_leilao_config(4)->>'lotes_max')::int = 90 and (fd_leilao_config(8)->>'lotes_max')::int = 180
    and fd_leilao_teto(100, 0) = 86, 'config: lotes_max 45/45/90/180 e teto inicial 86');

  -- lances inválidos, token, passe na vez e fora da vez
  sid := pg_temp.sala(3);
  r := pg_temp.l(sid);
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'draft' and r->>'vez' is not null and pg_temp.n(sid, 'lote') = 1
    and (r->>'abre_em')::timestamptz >= now() + interval '1.5 seconds' and r->'jogador'->>'pid' is not null
    and not pg_temp.e(sid) ?| array['letra', 'prazos', 'feed', 'ja_escolheu'], 'início: lote 1 aberto, sem chaves do draft por letra');
  a := pg_temp.vez(sid); v := pg_temp.n(sid, 'abertura');
  b := pg_temp.membro(sid, 1); c := pg_temp.membro(sid, 2);   -- vez do 1º lote = ordem[0]
  x := pg_temp.l(sid);
  r := pg_temp.lance(sid, a, v); r2 := pg_temp.passar(sid, a);
  out := out || pg_temp.ok(a = pg_temp.membro(sid, 0) and r->>'motivo' = 'cedo' and r2->>'motivo' = 'cedo' and pg_temp.l(sid) = x,
    'lance e passe antes de abre_em: cedo, nada muda');
  perform pg_temp.abrir(sid);
  r := pg_temp.lance(sid, a, v);
  out := out || pg_temp.ok((r->>'ok')::boolean and pg_temp.l(sid)->>'lider' = a::text and pg_temp.vez(sid) = b
    and pg_temp.n(sid, 'jogada') = 2, 'lance de abertura aceito e a vez roda pela ordem');
  x := pg_temp.l(sid);
  out := out || pg_temp.ok(pg_temp.lance(sid, b, v)->>'motivo' = 'valor', 'lance igual ao atual recusado');
  out := out || pg_temp.ok(pg_temp.lance(sid, b, v - 1)->>'motivo' = 'valor', 'lance abaixo do atual recusado');
  out := out || pg_temp.ok(pg_temp.lance(sid, b, 0)->>'motivo' = 'valor' and pg_temp.lance(sid, b, -5)->>'motivo' = 'valor'
    and pg_temp.lance(sid, b, null)->>'motivo' = 'valor', 'lance zero, negativo e nulo recusados');
  r := pg_temp.lance(sid, b, 87);
  out := out || pg_temp.ok(r->>'motivo' = 'teto' and (r->>'teto')::int = 86, 'acima do teto recusado com o teto');
  out := out || pg_temp.ok(pg_temp.lance(sid, c, v + 1)->>'motivo' = 'vez', 'lance fora da vez recusado');
  out := out || pg_temp.ok(pg_temp.lance(sid, b, v + 1, 0, -1)->>'motivo' = 'jogada' and pg_temp.lance(sid, b, v + 1, -1)->>'motivo' = 'lote',
    'jogada velha e lote velho recusados');
  out := out || pg_temp.ok(pg_temp.passar(sid, a)->>'motivo' = 'lider', 'passe do líder recusado');
  out := out || pg_temp.ok(pg_temp.l(sid) = x, 'recusas não alteraram o leilão');
  r := pg_temp.passar(sid, c);
  out := out || pg_temp.ok((r->>'ok')::boolean and (pg_temp.l(sid)->'passaram') ? c::text and pg_temp.n(sid, 'jogada') = 2
    and pg_temp.vez(sid) = b, 'passe fora da vez não mexe na jogada de quem está na vez');
  out := out || pg_temp.ok((pg_temp.passar(sid, c)->>'ok')::boolean, 'repetir o passe é inofensivo');
  r := pg_temp.lance(sid, b, v + 1);
  out := out || pg_temp.ok((r->>'ok')::boolean and pg_temp.vez(sid) = a, 'lance em voo vale e quem passou é pulado');
  perform pg_temp.passar(sid, a);
  out := out || pg_temp.ok(pg_temp.n(sid, 'lote') = 2 and (pg_temp.l(sid)->'part'->(b::text)->>'saldo')::int = 100 - v - 1
    and (pg_temp.l(sid)->'part'->(b::text)->>'comprados')::int = 1 and pg_temp.l(sid)->'hist'->0->>'u' = b::text
    and (pg_temp.e(sid)->'pegos'->(pg_temp.l(sid)->'hist'->0->>'pid')->>'v')::int = v + 1 and pg_temp.inv(sid) = '',
    'passe na vez fecha o lote: venda, saldo, hist e pegos');
  out := out || pg_temp.ok(pg_temp.vez(sid) = b, 'quem abre muda a cada lote');

  -- 5 s depois do 12º lance
  sid := pg_temp.sala(2); s := ''; k := pg_temp.n(sid, 'abertura');
  for i in 0..12 loop
    perform pg_temp.abrir(sid); perform pg_temp.lance(sid, pg_temp.vez(sid), k + i);
    j := round(extract(epoch from (pg_temp.l(sid)->>'prazo')::timestamptz - clock_timestamp()));
    s := s || j || ' ';
  end loop;
  out := out || pg_temp.ok(j = 5 and s like '10 %' and jsonb_array_length(pg_temp.l(sid)->'lances') = 8,
    format('tempo cai para 5 s depois do 12º lance; guarda 8 lances (%s)', s));

  -- tempo esgotado, 2 tempos = ausente, voltar
  sid := pg_temp.sala(2);
  a := pg_temp.vez(sid); b := pg_temp.membro(sid, 1);
  perform pg_temp.abrir(sid); perform pg_temp.vencer(sid);
  out := out || pg_temp.ok(pg_temp.lance(sid, a, pg_temp.n(sid, 'abertura'))->>'motivo' = 'tempo', 'lance depois do prazo: tempo');
  perform pg_temp.avancar(sid);
  out := out || pg_temp.ok(pg_temp.vez(sid) = b and (pg_temp.l(sid)->'passaram') ? a::text, 'tempo esgotado = passe');
  x := pg_temp.l(sid); perform pg_temp.avancar(sid);
  out := out || pg_temp.ok(pg_temp.l(sid) = x, 'fd_avancar repetido não faz nada');
  -- o lance acima zerou a contagem de a; são precisos dois tempos seguidos
  perform pg_temp.abrir(sid); perform pg_temp.passar(sid, b);
  perform pg_temp.abrir(sid); perform pg_temp.passar(sid, b);
  out := out || pg_temp.ok(pg_temp.vez(sid) = a, 'lote 2: depois do passe de b é a vez de a');
  perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  out := out || pg_temp.ok((pg_temp.l(sid)->'part'->(a::text)->>'ausente')::boolean, '2 tempos seguidos: ausente');
  s := '';
  for i in 1..3 loop
    if pg_temp.vez(sid) is distinct from b then s := 'ausente teve a vez'; end if;
    perform pg_temp.abrir(sid); perform pg_temp.passar(sid, b);
  end loop;
  out := out || pg_temp.ok(s = '', 'ausente é pulado');
  perform pg_temp.as_user(a); perform fd_leilao_voltar(sid);
  out := out || pg_temp.ok(not (pg_temp.l(sid)->'part'->(a::text)->>'ausente')::boolean, 'voltar tira a ausência');

  -- líder ausente ganha
  sid := pg_temp.sala(2);
  a := pg_temp.vez(sid); b := pg_temp.membro(sid, 1);
  perform pg_temp.abrir(sid); perform pg_temp.lance(sid, a, pg_temp.n(sid, 'abertura'));
  perform pg_temp.as_user(a); perform sair_sala(sid);
  perform pg_temp.set_l(sid, array['part', a::text, 'ausente'], 'true');
  perform pg_temp.passar(sid, b);
  out := out || pg_temp.ok((select count(*) from fd_escolhas where sala_id = sid and user_id = a) = 1, 'líder ausente mantém o lance e ganha');

  -- todos ausentes: pausa, retomada e vencimento
  sid := pg_temp.sala(2);
  for i in 1..8 loop
    exit when (pg_temp.l(sid)->>'pausado')::boolean;
    perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  end loop;
  r := pg_temp.l(sid);
  out := out || pg_temp.ok((r->>'pausado')::boolean and r->>'vez' is not null
    and (r->>'prazo')::timestamptz between clock_timestamp() + interval '40 seconds' and clock_timestamp() + interval '46 seconds',
    'todos ausentes: pausa de 45 s');
  perform pg_temp.avancar(sid);
  out := out || pg_temp.ok(pg_temp.l(sid) = r, 'na pausa fd_avancar não joga');
  a := pg_temp.membro(sid, 0); b := pg_temp.membro(sid, 1); j := pg_temp.n(sid, 'jogada');
  perform pg_temp.as_user(b); perform fd_leilao_voltar(sid);
  out := out || pg_temp.ok(not (pg_temp.l(sid)->>'pausado')::boolean and pg_temp.vez(sid) = b and pg_temp.n(sid, 'jogada') > j
    and (pg_temp.l(sid)->>'prazo')::timestamptz > clock_timestamp() + interval '8 seconds', 'voltar retoma e reabre a vez');
  for i in 1..10 loop
    exit when (pg_temp.l(sid)->>'pausado')::boolean;
    perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  end loop;
  r := pg_temp.lance(sid, a, 1);
  out := out || pg_temp.ok(r->>'motivo' = 'pausa' and not (pg_temp.l(sid)->>'pausado')::boolean, 'lance na pausa só retoma');
  for i in 1..10 loop
    exit when (pg_temp.l(sid)->>'pausado')::boolean;
    perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  end loop;
  perform pg_temp.estourar(sid);
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.cheio(sid) and pg_temp.inv(sid) = '', 'pausa vencida completa os times');

  -- 8 lotes seguidos sem lance
  sid := pg_temp.sala(2);
  for i in 1..40 loop
    exit when pg_temp.e(sid)->>'fase' <> 'draft';
    perform pg_temp.abrir(sid); perform pg_temp.passar(sid, pg_temp.vez(sid));
  end loop;
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.n(sid, 'lote') = 8 and pg_temp.cheio(sid)
    and (select bool_and(auto) from fd_escolhas where sala_id = sid) and pg_temp.inv(sid) = '', '8 lotes sem lance: completa');

  -- elegível único: compra na hora ou passa
  sid := pg_temp.sala(2);
  a := pg_temp.membro(sid, 0); b := pg_temp.membro(sid, 1);
  perform pg_temp.set_l(sid, array['part', b::text, 'ausente'], 'true');
  perform pg_temp.abrir(sid); perform pg_temp.lance(sid, a, pg_temp.n(sid, 'abertura'));
  out := out || pg_temp.ok(pg_temp.n(sid, 'lote') = 2 and (pg_temp.l(sid)->'part'->(a::text)->>'comprados')::int = 1,
    'elegível único compra na hora');
  perform pg_temp.abrir(sid); perform pg_temp.passar(sid, a);
  out := out || pg_temp.ok(pg_temp.n(sid, 'lote') = 3 and (pg_temp.l(sid)->'part'->(a::text)->>'comprados')::int = 1,
    'elegível único passa e o lote fecha sem venda');

  -- última pessoa com vaga (sala antiga com 1 compra faltando): 2 x 1 + 4 = 6 lotes extras
  sid := pg_temp.sala(2);
  u := pg_temp.antiga(sid, array[14, 15]);
  out := out || pg_temp.ok(pg_temp.n(sid, 'sozinho') = 6 and pg_temp.vez(sid) = u[1]
    and (pg_temp.l(sid)->'part'->(u[1]::text)->>'comprados')::int = 14 and (pg_temp.l(sid)->'part'->(u[1]::text)->>'saldo')::int = 100
    and not pg_temp.e(sid) ?| array['letra', 'letras', 'prazos', 'ja_escolheu', 'ext', 'escolha_ini', 'feed']
    and pg_temp.inv(sid) = '', 'sala antiga em draft vira leilão mantendo as escolhas');
  for i in 1..20 loop
    exit when pg_temp.e(sid)->>'fase' <> 'draft';
    perform pg_temp.abrir(sid); perform pg_temp.passar(sid, u[1]);
  end loop;
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.n(sid, 'lote') = 6 and pg_temp.cheio(sid),
    'última pessoa com vaga esgota os 6 lotes extras');

  -- todo presente completo e um ausente com compra faltando: pausa em vez de completar
  sid := pg_temp.sala(2);
  u := pg_temp.antiga(sid, array[14, 10]);
  perform pg_temp.set_l(sid, array['part', u[2]::text, 'ausente'], 'true');
  perform fd_leilao_abrir_lote(sid);   -- o 1º lote pode não servir para u1; o novo só considera presentes
  perform pg_temp.abrir(sid); r := pg_temp.lance(sid, u[1], pg_temp.n(sid, 'abertura'));
  x := pg_temp.l(sid);
  out := out || pg_temp.ok((r->>'ok')::boolean and pg_temp.e(sid)->>'fase' = 'draft' and (x->>'pausado')::boolean
    and x->>'lider' is null and x->>'vez' is null and x->'jogador'->>'pid' is not null
    and (x->>'prazo')::timestamptz between clock_timestamp() + interval '40 seconds' and clock_timestamp() + interval '46 seconds'
    and pg_temp.inv(sid) = '', 'presentes completos e ausente com compra: pausa de 45 s');
  perform pg_temp.as_user(u[1]); perform fd_leilao_voltar(sid);
  r := pg_temp.passar(sid, u[1]); r2 := pg_temp.lance(sid, u[1], 1);
  out := out || pg_temp.ok((r->>'ok')::boolean and r2->>'motivo' = 'pausa' and pg_temp.l(sid) = x
    and pg_temp.e(sid)->>'fase' = 'draft', 'quem completou não retoma a pausa (voltar, passar, lance)');
  k := pg_temp.n(sid, 'lote');
  perform pg_temp.as_user(u[2]); perform fd_leilao_voltar(sid);
  out := out || pg_temp.ok(not (pg_temp.l(sid)->>'pausado')::boolean and pg_temp.vez(sid) = u[2] and pg_temp.n(sid, 'lote') = k + 1
    and jsonb_array_length(pg_temp.l(sid)->'hist') = 1 and pg_temp.inv(sid) = '', 'o ausente volta: abre o próximo lote para ele');
  -- o ausente estoura 2 vezes seguidas: pausa de novo, sem completar; vencida, completa
  for i in 1..4 loop
    exit when (pg_temp.l(sid)->>'pausado')::boolean;
    perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  end loop;
  out := out || pg_temp.ok((pg_temp.l(sid)->>'pausado')::boolean and pg_temp.e(sid)->>'fase' = 'draft'
    and (pg_temp.l(sid)->'part'->(u[2]::text)->>'ausente')::boolean, 'tempo esgotado do único com compra: pausa');
  perform pg_temp.estourar(sid);
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.cheio(sid) and pg_temp.inv(sid) = '',
    'pausa vencida com presentes completos: completa os times');

  -- banco só abre com os 11 cheios; o mesmo lote vale titular para um e banco para outro
  sid := pg_temp.sala(2);
  u := pg_temp.antiga(sid, array[11, 10]);
  out := out || pg_temp.ok(
    (select array_agg(slot order by slot) from fd_leilao_vagas(sid, u[1], pg_temp.e(sid))) = array[12, 13, 14, 15]
    and (select array_agg(slot) from fd_leilao_vagas(sid, u[2], pg_temp.e(sid))) = array[11], 'banco só abre com os 11 cheios');
  s := 'nenhum lote disputado';
  for i in 1..7 loop
    exit when pg_temp.e(sid)->>'fase' <> 'draft';
    perform pg_temp.abrir(sid);
    if fd_leilao_elegivel(sid, u[1], pg_temp.e(sid)) and fd_leilao_elegivel(sid, u[2], pg_temp.e(sid)) then
      a := pg_temp.vez(sid); b := case when a = u[1] then u[2] else u[1] end;
      v := pg_temp.n(sid, 'abertura'); k := (pg_temp.l(sid)->'jogador'->>'pid')::int;
      r := pg_temp.lance(sid, a, v); r2 := pg_temp.lance(sid, b, v + 1); perform pg_temp.passar(sid, a);
      select slot into j from fd_escolhas where sala_id = sid and user_id = b and jogador_pid = k;
      if (r->>'ok')::boolean and (r2->>'ok')::boolean and (case when b = u[1] then j >= 12 else j = 11 end) then s := ''; end if;
      exit;
    end if;
    perform pg_temp.passar(sid, pg_temp.vez(sid));
  end loop;
  out := out || pg_temp.ok(s = '' and pg_temp.inv(sid) = '', 'mesmo lote disputado para titular e para banco ' || s);

  -- não vistos esgotados: os vistos voltam
  sid := pg_temp.sala(2);
  update fd_leilao_segredo set vistos = array(select pid from fd_jogadores) where sala_id = sid;
  perform pg_temp.abrir(sid); perform pg_temp.passar(sid, pg_temp.vez(sid));
  perform pg_temp.abrir(sid); perform pg_temp.passar(sid, pg_temp.vez(sid));
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'draft' and pg_temp.n(sid, 'lote') = 2
    and (select cardinality(vistos) from fd_leilao_segredo where sala_id = sid) = 1, 'não vistos esgotados: vistos não vendidos voltam');

  -- solo
  sid := pg_temp.sala(1); a := pg_temp.membro(sid, 0); perform pg_temp.abrir(sid);
  v := pg_temp.n(sid, 'abertura'); r := pg_temp.lance(sid, a, v + 1);
  out := out || pg_temp.ok((pg_temp.l(sid)->>'solo')::boolean and r->>'motivo' = 'valor' and pg_temp.n(sid, 'lote') = 1,
    'solo: valor acima da abertura recusado');
  s := '';
  for i in 1..60 loop
    exit when pg_temp.e(sid)->>'fase' <> 'draft';
    perform pg_temp.abrir(sid); r := pg_temp.lance(sid, a, pg_temp.n(sid, 'abertura'));
    if not (r->>'ok')::boolean then s := s || r::text; exit; end if;
    s := s || pg_temp.inv(sid);
  end loop;
  out := out || pg_temp.ok(s = '' and pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.n(sid, 'lote') = 15 and pg_temp.cheio(sid)
    and not (select bool_or(auto) from fd_escolhas where sala_id = sid), 'solo comprando tudo: 15 lotes ' || s);

  sid := pg_temp.sala(1); a := pg_temp.membro(sid, 0);
  for i in 1..60 loop
    exit when pg_temp.e(sid)->>'fase' <> 'draft';
    perform pg_temp.abrir(sid); perform pg_temp.passar(sid, a);
  end loop;
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.n(sid, 'lote') = 45 and pg_temp.cheio(sid)
    and pg_temp.inv(sid) = '', 'solo só passando: vai até o lote 45 e completa');

  sid := pg_temp.sala(1);
  perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  perform pg_temp.abrir(sid); perform pg_temp.estourar(sid);
  out := out || pg_temp.ok((pg_temp.l(sid)->>'pausado')::boolean and pg_temp.n(sid, 'lote') = 2, 'solo: 2 tempos esgotados pausam');
  perform pg_temp.estourar(sid);
  out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'tatica' and pg_temp.cheio(sid), 'solo: pausa vencida completa');

  -- simulações completas até o campeonato; a de 2 faz revanche
  foreach n in array array[1, 2, 4, 8] loop
    for k in 1..(case n when 8 then 2 else 4 end) loop
      sid := pg_temp.sala(n);
      s := pg_temp.jogar(sid);
      out := out || pg_temp.ok(s = '' and pg_temp.cheio(sid),
        format('%s pessoa(s): leilão %s terminou íntegro (lote %s, automáticos %s) %s', n, k, pg_temp.n(sid, 'lote'),
          (select count(*) from fd_escolhas where sala_id = sid and auto), s));
    end loop;
    for r in select jsonb_build_object('u', user_id) from sala_jogadores where sala_id = sid loop
      exit when pg_temp.e(sid)->>'fase' <> 'tatica';
      perform pg_temp.as_user((r->>'u')::uuid); perform fd_definir_tatica(sid, 'equilibrada');
    end loop;
    a := pg_temp.membro(sid, 0); perform pg_temp.as_user(a);
    x := fd_times(sid);
    out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'prontos' and jsonb_array_length(x) = n and not exists (
      select 1 from jsonb_array_elements(x) t where jsonb_array_length(t->'picks') <> 11 or jsonb_array_length(t->'banco') <> 4
        or (t->'banco'->0->>'slot')::int <> 12 or (t->'picks'->10->>'slot')::int <> 11),
      format('%s pessoa(s): prontos, fd_times com 11 picks e 4 no banco', n));
    perform fd_torneio_preparar(sid);
    out := out || pg_temp.ok((select count(*) = n from fd_torneio f, jsonb_array_elements(f.dados->'times') t
        where f.sala_id = sid and t->>'tipo' = 'humano' and jsonb_array_length(t->'picks') = 11 and jsonb_array_length(t->'banco') = 4)
      and pg_temp.inv(sid) = '', format('%s pessoa(s): torneio leva picks 11 e banco 4', n));

    if n = 2 then
      update salas set status = 'lobby' where id = sid;
      select host_id into host from salas where id = sid;
      insert into fd_partidas (sala_id, jogo_id, sim) values (sid, 'jogo-velho', '{}');
      perform pg_temp.as_user(host); perform iniciar_partida(sid);
      out := out || pg_temp.ok(pg_temp.e(sid)->>'fase' = 'formacao' and pg_temp.l(sid) is null
        and not exists (select 1 from fd_escolhas where sala_id = sid)
        and not exists (select 1 from fd_torneio where sala_id = sid)
        and not exists (select 1 from fd_partidas where sala_id = sid)
        and not exists (select 1 from fd_leilao_segredo where sala_id = sid), 'revanche limpa escolhas, segredo, leilão e torneio');
      update salas set estado = jsonb_set(estado, '{formacao_ate}', to_jsonb(now() - interval '1 second')) where id = sid;
      perform pg_temp.avancar(sid);
      out := out || pg_temp.ok(pg_temp.n(sid, 'lote') = 1 and (pg_temp.l(sid)->'part'->(a::text)->>'saldo')::int = 100,
        'revanche: fd_avancar fecha a formação e abre o leilão');
    end if;
  end loop;

  -- pool curto
  sid := pg_temp.sala(1); select host_id into host from salas where id = sid;
  update salas set status = 'lobby' where id = sid;
  perform pg_temp.as_user(host);
  begin perform fd_configurar(sid, 'liga', 'Curta', 8); s := 'aceitou';
  exception when others then s := sqlerrm; end;
  out := out || pg_temp.ok(s = 'liga sem jogadores suficientes' and not fd_ligas() @> '[{"liga":"Curta"}]'
    and fd_ligas() @> '[{"liga":"Teste"}]', 'pool curto recusado na configuração e fora de fd_ligas: ' || s);
  -- mesmo forçando um pool curto, o leilão termina (30 jogadores para 8 pessoas)
  sid := pg_temp.sala(8);
  delete from fd_escolhas where sala_id = sid;
  update salas set estado = (estado - 'leilao') || '{"config":{"modo":"liga","liga":"Curta","torneio":8}}' where id = sid;
  perform pg_temp.avancar(sid);
  s := pg_temp.jogar(sid);
  out := out || pg_temp.ok(s = '' and (select count(*) from fd_escolhas where sala_id = sid) = 30,
    'pool que acaba: distribui os 30 e sai do draft ' || s);

  -- permissões
  sid := pg_temp.sala(2); a := pg_temp.membro(sid, 0); s := '';
  foreach papel in array array['anon', 'authenticated'] loop
    foreach q in array array[
      'select * from fd_leilao_segredo', 'select fd_leilao_config(2)', 'select fd_aceita_banco(12)',
      'select fd_leilao_iniciar(%L)', 'select fd_leilao_teto(100, 0)', 'select * from fd_leilao_vagas(%L, %L, ''{}'')',
      'select fd_leilao_elegivel(%L, %L, ''{}'')', 'select fd_leilao_abrir_lote(%L)', 'select fd_leilao_proximo(%L, %L)',
      'select fd_leilao_fechar(%L)', 'select fd_leilao_vender(%L)', 'select fd_leilao_completar(%L)',
      'select fd_leilao_registrar(%L, %L, 1, 1, 0, false)', 'select fd_leilao_salvar(%L, ''{}'')',
      'select fd_leilao_presente(%L, %L)', 'select fd_leilao_encerrar_pausa(%L)', 'select fd_leilao_travar(%L)',
      'select iniciar_partida_draft(%L)'] loop
      begin
        execute 'set local role ' || papel;
        execute format(q, sid, a);
        s := s || format(' %s executou %s;', papel, q);
        execute 'reset role';
      exception when insufficient_privilege then execute 'reset role';
      end;
    end loop;
  end loop;
  out := out || pg_temp.ok(s = '', 'anon e authenticated não executam internas nem leem o segredo' || s);
  out := out || pg_temp.ok(to_regprocedure('fd_elegiveis(uuid)') is null and to_regprocedure('fd_casa_letra(text, text)') is null,
    'fd_elegiveis e fd_casa_letra removidas');
  s := '';
  foreach q in array array['select fd_leilao_lance(%L, 1, 1, 1)', 'select fd_leilao_passar(%L, 1)', 'select fd_leilao_voltar(%L)'] loop
    begin
      set local role anon; execute format(q, sid); s := s || ' anon ' || q; reset role;
    exception when insufficient_privilege then reset role;
    end;
    perform pg_temp.as_user(gen_random_uuid());
    begin
      set local role authenticated; execute format(q, sid); s := s || ' intruso ' || q; reset role;
    exception when others then
      reset role;
      if sqlerrm <> 'voce nao esta nessa sala' then s := s || ' ' || sqlerrm; end if;
    end;
  end loop;
  out := out || pg_temp.ok(s = '', 'anon sem acesso às RPCs e não membro recusado' || s);
  perform pg_temp.as_user(a);
  set local role authenticated; r := fd_leilao_passar(sid, 1); reset role;
  out := out || pg_temp.ok(r->>'motivo' = 'cedo', 'membro autenticado chama as RPCs');
  begin perform fd_escolher(sid, 1, 1); s := 'aceitou'; exception when others then s := sqlerrm; end;
  out := out || pg_temp.ok(s = 'atualize a página para jogar o leilão', 'fd_escolher avisa para atualizar a página');

  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
