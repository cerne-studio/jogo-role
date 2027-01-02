-- DRAFT FC: o draft por letra vira LEILÃO (15 compras: 11 titulares + 4 reservas). Rode depois de db/045_avatar_ranking.sql.
-- Idempotente. A fase continua 'draft'; o leilão público vive em salas.estado.leilao (a TV lê o estado inteiro: nada secreto lá).
--   leilao{lote, jogada, compras, solo, abertura, valor, lider, vez, abre_em, prazo, passaram[uid], jogador{...},
--          ordem[uid], part{uid:{saldo,comprados,ausente}}, pausado, sem_lance, sozinho (lotes que ainda restam), lotes_max,
--          lances[{u,v}], hist[{lote,pid,j,u,v}]}        estado.rodada = lote; estado.pegos = {pid:{u,v}}
-- Slots em fd_escolhas: 1..11 = formação; 12 GOL, 13 DEF, 14 MEI, 15 ATA = banco.
-- Toda RPC trava a sala (`for update`) antes de ler o relógio (clock_timestamp) ou a tabela secreta.

create table if not exists fd_leilao_segredo (
  sala_id uuid primary key references salas(id) on delete cascade,
  cortes int[] not null,                    -- overall nos percentis 10, 35, 40, 65, 85 e 95 do pool/liga da sala
  vistos int[] not null default '{}',       -- pids que já foram a lote
  abriu uuid,                               -- quem abriu o último lote
  tempos jsonb not null default '{}'::jsonb, -- {uid: tempos esgotados seguidos}
  lances_lote int not null default 0        -- lances do lote atual (o estado só guarda os 8 últimos)
);
alter table fd_leilao_segredo enable row level security;
revoke all on table fd_leilao_segredo from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Internas
-- ---------------------------------------------------------------------------------------------

create or replace function fd_leilao_config(p_participantes int)
returns jsonb
language sql
immutable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'moedas', 100, 'compras', 15,
    'vez', 10, 'vez_curta', 5, 'curta_apos', 12,   -- segundos por vez; curta depois do 12º lance do lote
    'abre', 2,                                     -- espera antes de o lote abrir (a tela mostra o vendido)
    'graca', 0.8, 'folga', 1, 'pausa', 45,
    'ausente_apos', 2, 'sem_lance_max', 8,
    'lotes_max', case when p_participantes <= 1 then 45 else (45 * p_participantes + 1) / 2 end,
    'tatica', 25)
$$;

create or replace function fd_aceita_banco(p_slot int)
returns text[]
language sql
immutable
security definer
set search_path = public
as $$
  select case p_slot
    when 12 then array['GK']
    when 13 then array['CB', 'LB', 'RB', 'LWB', 'RWB']
    when 14 then array['CDM', 'CM', 'CAM', 'LM', 'RM']
    when 15 then array['ST', 'CF', 'LW', 'RW']
    else array[]::text[] end
$$;

-- preço de abertura pela faixa do overall (cortes[3..6] = percentis 40, 65, 85 e 95)
create or replace function fd_leilao_abertura(p_overall int, p_cortes int[])
returns int
language sql
immutable            -- sem security definer/search_path para o Postgres embutir: roda uma vez por jogador do pool
as $$
  select case when p_overall >= p_cortes[6] then 12 when p_overall >= p_cortes[5] then 8
              when p_overall >= p_cortes[4] then 4 when p_overall >= p_cortes[3] then 2 else 1 end
$$;

-- maior lance possível: sobra sempre 1 moeda para cada compra que ainda falta depois desta
create or replace function fd_leilao_teto(p_saldo int, p_comprados int)
returns int
language sql
immutable
security definer
set search_path = public
as $$ select p_saldo - ((fd_leilao_config(2)->>'compras')::int - p_comprados - 1) $$;

-- vagas abertas: os titulares vazios; só se não houver nenhum, os bancos vazios
create or replace function fd_leilao_vagas(p_sala_id uuid, p_user uuid, p_estado jsonb)
returns table (slot int, aceita text[])
language sql
stable
security definer
set search_path = public
as $$
  with todas as (
    select i as slot, fd_aceita(f.slots[i]) as aceita
      from fd_formacoes f, generate_series(1, 11) i
      where f.nome = coalesce(p_estado->'formacoes'->>(p_user::text), '4-3-3')
    union all
    select i, fd_aceita_banco(i) from generate_series(12, 15) i
  ), livres as (
    select t.slot, t.aceita from todas t
    where not exists (select 1 from fd_escolhas e where e.sala_id = p_sala_id and e.user_id = p_user and e.slot = t.slot)
  )
  select l.slot, l.aceita from livres l
  where l.slot <= 11 or not exists (select 1 from livres x where x.slot <= 11)
$$;

-- presente, com compra sobrando, vaga compatível com o jogador do lote e teto que cobre o próximo lance
create or replace function fd_leilao_elegivel(p_sala_id uuid, p_user uuid, p_estado jsonb)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with l as (select p_estado->'leilao' as l), p as (select l, l->'part'->(p_user::text) as p from l)
  select coalesce(
    not (p->>'ausente')::boolean
    and (p->>'comprados')::int < (l->>'compras')::int
    and fd_leilao_teto((p->>'saldo')::int, (p->>'comprados')::int) >=
        case when l->>'lider' is null then (l->>'abertura')::int else (l->>'valor')::int + 1 end
    and exists (select 1 from fd_leilao_vagas(p_sala_id, p_user, p_estado) v
                where v.aceita && array(select jsonb_array_elements_text(l->'jogador'->'posicoes'))),
    false)
  from p
$$;

create or replace function fd_leilao_salvar(p_sala_id uuid, p_leilao jsonb)
returns void
language sql
security definer
set search_path = public
as $$ select fd_publicar(p_sala_id, jsonb_build_object('leilao', p_leilao, 'rodada', (p_leilao->>'lote')::int)) $$;

-- grava uma compra. Não valida nada: quem chama já validou.
create or replace function fd_leilao_registrar(p_sala_id uuid, p_user uuid, p_slot int, p_pid int, p_preco int, p_auto boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_l jsonb;
  v_p jsonb;
begin
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';
  v_p := v_l->'part'->(p_user::text);

  insert into fd_escolhas (sala_id, user_id, slot, jogador_pid, rodada, auto)
  values (p_sala_id, p_user, p_slot, p_pid, (v_l->>'lote')::int, p_auto);

  v_p := v_p || jsonb_build_object('saldo', (v_p->>'saldo')::int - p_preco, 'comprados', (v_p->>'comprados')::int + 1);
  v_l := v_l || jsonb_build_object('part', (v_l->'part') || jsonb_build_object(p_user::text, v_p));

  perform fd_publicar(p_sala_id, jsonb_build_object(
    'leilao', v_l,
    'pegos', coalesce(v_est->'pegos', '{}'::jsonb) || jsonb_build_object(p_pid::text, jsonb_build_object('u', p_user, 'v', p_preco))));
end;
$$;

-- vende o lote atual para o líder, no slot determinístico
create or replace function fd_leilao_vender(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_l jsonb;
  v_lider uuid;
  v_pos text[];
  v_slot int;
begin
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';
  v_lider := (v_l->>'lider')::uuid;
  v_pos := array(select jsonb_array_elements_text(v_l->'jogador'->'posicoes'));

  select v.slot into v_slot from fd_leilao_vagas(p_sala_id, v_lider, v_est) v
  where v.aceita && v_pos
  order by (v.aceita[1] = v_pos[1]) desc, cardinality(v.aceita), v.slot
  limit 1;

  if v_slot is not null then
    perform fd_leilao_registrar(p_sala_id, v_lider, v_slot, (v_l->'jogador'->>'pid')::int, (v_l->>'valor')::int, false);
  end if;
end;
$$;

-- preenche tudo que ficou vazio (titulares de todos antes de qualquer banco) e abre a tática
create or replace function fd_leilao_completar(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_pool text;
  v_liga text;
  v_cortes int[];
  v_vaga record;
  v_pid int;
  v_pegos jsonb;
  v_usados int[];
begin
  select estado into v_est from salas where id = p_sala_id;
  v_pool := fd_pool(v_est);
  v_liga := fd_liga(v_est);
  select cortes into v_cortes from fd_leilao_segredo where sala_id = p_sala_id;
  v_pegos := coalesce(v_est->'pegos', '{}'::jsonb);
  v_usados := array(select jogador_pid from fd_escolhas where sala_id = p_sala_id);

  -- só grava as linhas no laço e publica a sala uma vez no fim (cada update de salas vira um evento no realtime)
  for v_vaga in
    with todas as (
      select u.uid, i as slot, fd_aceita(f.slots[i]) as aceita
        from (select x::uuid as uid from jsonb_array_elements_text(v_est->'leilao'->'ordem') x) u
        join fd_formacoes f on f.nome = coalesce(v_est->'formacoes'->>(u.uid::text), '4-3-3')
        cross join generate_series(1, 11) i
      union all
      select x::uuid, i, fd_aceita_banco(i)
        from jsonb_array_elements_text(v_est->'leilao'->'ordem') x cross join generate_series(12, 15) i
    )
    select t.uid, t.slot, t.aceita from todas t
    where not exists (select 1 from fd_escolhas e where e.sala_id = p_sala_id and e.user_id = t.uid and e.slot = t.slot)
    order by (t.slot > 11), (t.aceita <> array['GK']), cardinality(t.aceita), random()
  loop
    -- percentil 10 a 35; sem candidato, o pior compatível; por último, o pior livre
    select j.pid into v_pid from fd_jogadores j
    where j.pool = v_pool and (v_liga is null or j.liga = v_liga) and j.posicoes && v_vaga.aceita
      and j.overall between v_cortes[1] and v_cortes[2] and not (j.pid = any (v_usados))
    order by random()
    limit 1;
    if v_pid is null then
      select j.pid into v_pid from fd_jogadores j
      where j.pool = v_pool and (v_liga is null or j.liga = v_liga) and not (j.pid = any (v_usados))
      order by not (j.posicoes && v_vaga.aceita), j.overall, random()
      limit 1;
    end if;
    if v_pid is not null then
      insert into fd_escolhas (sala_id, user_id, slot, jogador_pid, rodada, auto)
      values (p_sala_id, v_vaga.uid, v_vaga.slot, v_pid, (v_est->'leilao'->>'lote')::int, true);
      v_usados := v_usados || v_pid;
      v_pegos := v_pegos || jsonb_build_object(v_pid::text, jsonb_build_object('u', v_vaga.uid, 'v', 0));
    end if;
  end loop;

  perform fd_publicar(p_sala_id, jsonb_build_object(
    'leilao', (v_est->'leilao') || jsonb_build_object('vez', null, 'pausado', false, 'part', (
      select jsonb_object_agg(p.key, p.value || jsonb_build_object('comprados',
        (select count(*) from fd_escolhas e where e.sala_id = p_sala_id and e.user_id = p.key::uuid)))
      from jsonb_each(v_est->'leilao'->'part') p)),
    'pegos', v_pegos,
    'fase', 'tatica',
    'tatica_ate', now() + make_interval(secs => (fd_leilao_config(2)->>'tatica')::int),
    'taticas', '{}'::jsonb));
end;
$$;

-- sorteia o próximo lote: vaga de alguém presente, faixa de preço e jogador. Sem candidato, completa os times.
create or replace function fd_leilao_abrir_lote(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_l jsonb;
  v_cfg jsonb;
  v_seg fd_leilao_segredo%rowtype;
  v_pool text;
  v_liga text;
  v_vaga text[];
  v_faixa int;
  v_r float8;
  v_j fd_jogadores%rowtype;
  v_vez uuid;
  v_abre timestamptz;
  v_passo int;
  v_usados int[];
begin
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';
  v_cfg := fd_leilao_config(jsonb_array_length(v_l->'ordem'));
  select * into v_seg from fd_leilao_segredo where sala_id = p_sala_id;
  v_pool := fd_pool(v_est);
  v_liga := fd_liga(v_est);

  v_usados := array(select jogador_pid from fd_escolhas where sala_id = p_sala_id);

  -- (1) a vaga
  select v.aceita into v_vaga
  from jsonb_each(v_l->'part') p
  cross join lateral fd_leilao_vagas(p_sala_id, p.key::uuid, v_est) v
  where not (p.value->>'ausente')::boolean
  order by random()
  limit 1;
  if v_vaga is null then
    if exists (select 1 from jsonb_each(v_l->'part') p where (p.value->>'comprados')::int < (v_l->>'compras')::int) then
      -- só falta compra para quem está ausente: espera 45 s. vez nula = pausa entre lotes (o lote já foi encerrado);
      -- líder e valor saem para o vencimento não vender o mesmo jogador de novo
      perform fd_leilao_salvar(p_sala_id, v_l || jsonb_build_object(
        'pausado', true, 'jogada', (v_l->>'jogada')::int + 1, 'vez', null, 'lider', null, 'valor', null,
        'passaram', '[]'::jsonb, 'lances', '[]'::jsonb, 'abre_em', clock_timestamp(),
        'prazo', clock_timestamp() + make_interval(secs => (v_cfg->>'pausa')::int)));
    else
      perform fd_leilao_completar(p_sala_id);
    end if;
    return;
  end if;

  -- (2) a faixa
  v_r := random();
  v_faixa := case when v_r < 0.15 then 12 when v_r < 0.35 then 8 when v_r < 0.60 then 4 when v_r < 0.85 then 2 else 1 end;

  -- (3) o jogador: só vale quem alguém presente pode abrir. Prefere a vaga sorteada; dentro dela a faixa, a mais
  -- barata e por fim qualquer uma. Acabaram os não vistos: os vistos e não vendidos voltam.
  for v_passo in 1..2 loop
    with vagas as materialized (          -- uma linha por tipo de vaga, com o maior teto entre quem a tem
      select v.aceita, max(fd_leilao_teto((p.value->>'saldo')::int, (p.value->>'comprados')::int)) as teto
      from jsonb_each(v_l->'part') p
      cross join lateral fd_leilao_vagas(p_sala_id, p.key::uuid, v_est) v
      where not (p.value->>'ausente')::boolean
      group by v.aceita
    )
    select j.* into v_j
    from fd_jogadores j
    where j.pool = v_pool and (v_liga is null or j.liga = v_liga)
      and not (j.pid = any (v_seg.vistos || v_usados))
      and exists (select 1 from vagas v where j.posicoes && v.aceita and v.teto >= fd_leilao_abertura(j.overall, v_seg.cortes))
    order by not (j.posicoes && v_vaga),
             case fd_leilao_abertura(j.overall, v_seg.cortes) when v_faixa then 0 when 1 then 1 else 2 end,
             random()
    limit 1;
    exit when v_j.pid is not null or cardinality(v_seg.vistos) = 0;
    v_seg.vistos := '{}';
  end loop;

  if v_j.pid is null then
    perform fd_leilao_completar(p_sala_id);
    return;
  end if;

  v_abre := clock_timestamp() + make_interval(secs => (v_cfg->>'abre')::float8);
  v_l := v_l || jsonb_build_object(
    'lote', (v_l->>'lote')::int + 1,
    'jogada', (v_l->>'jogada')::int + 1,
    'abertura', fd_leilao_abertura(v_j.overall, v_seg.cortes),
    'valor', null, 'lider', null, 'passaram', '[]'::jsonb, 'lances', '[]'::jsonb,
    'pausado', false,
    'abre_em', v_abre,
    'prazo', v_abre + make_interval(secs => (v_cfg->>'vez')::float8),
    'jogador', jsonb_build_object(
      'pid', v_j.pid, 'nome', v_j.nome, 'posicoes', to_jsonb(v_j.posicoes), 'overall', v_j.overall,
      'clube', v_j.clube, 'liga', v_j.liga, 'pais', v_j.pais, 'ritmo', v_j.ritmo, 'chute', v_j.chute,
      'passe', v_j.passe, 'drible', v_j.drible, 'defesa', v_j.defesa, 'fisico', v_j.fisico));
  v_est := v_est || jsonb_build_object('leilao', v_l);

  -- abre o primeiro elegível depois de quem abriu o lote anterior (o filtro acima garante que existe um)
  select u.uid::uuid into v_vez
  from jsonb_array_elements_text(v_l->'ordem') with ordinality u(uid, o)
  left join jsonb_array_elements_text(v_l->'ordem') with ordinality a(uid, o) on a.uid = v_seg.abriu::text
  where fd_leilao_elegivel(p_sala_id, u.uid::uuid, v_est)
  order by u.o <= coalesce(a.o, 0), u.o
  limit 1;

  update fd_leilao_segredo
    set vistos = v_seg.vistos || v_j.pid, abriu = v_vez, lances_lote = 0
    where sala_id = p_sala_id;

  perform fd_leilao_salvar(p_sala_id, v_l || jsonb_build_object('vez', v_vez));
end;
$$;

-- encerra o lote (vende ao líder, se houver), confere o fim e abre o próximo
create or replace function fd_leilao_fechar(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_l jsonb;
  v_cfg jsonb;
  v_vendeu boolean;
  v_com_vaga int;
  v_faltam int;
  v_sozinho int;
  v_sem int;
  v_solo boolean;
  v_fim boolean;
begin
  select estado into v_est from salas where id = p_sala_id;
  v_vendeu := v_est->'leilao'->>'lider' is not null;
  if v_vendeu then
    perform fd_leilao_vender(p_sala_id);
    select estado into v_est from salas where id = p_sala_id;
  end if;
  v_l := v_est->'leilao';
  v_cfg := fd_leilao_config(jsonb_array_length(v_l->'ordem'));
  v_solo := (v_l->>'solo')::boolean;

  v_l := v_l || jsonb_build_object('hist', (
    select jsonb_agg(h order by o) from (
      select h, o from jsonb_array_elements(jsonb_build_array(jsonb_build_object(
          'lote', (v_l->>'lote')::int, 'pid', (v_l->'jogador'->>'pid')::int, 'j', v_l->'jogador'->>'nome',
          'u', v_l->>'lider', 'v', coalesce((v_l->>'valor')::int, 0))) || (v_l->'hist')) with ordinality t(h, o)
      order by o limit 12) s));

  v_sem := case when v_vendeu then 0 else (v_l->>'sem_lance')::int + 1 end;

  select count(*), max((v_l->>'compras')::int - (p.value->>'comprados')::int)
    into v_com_vaga, v_faltam
  from jsonb_each(v_l->'part') p
  where (p.value->>'comprados')::int < (v_l->>'compras')::int;

  v_sozinho := (v_l->>'sozinho')::int - 1;
  if v_sozinho is null and not v_solo and v_com_vaga = 1 then
    v_sozinho := 2 * v_faltam + 4;
  end if;
  v_l := v_l || jsonb_build_object('sem_lance', v_sem, 'sozinho', v_sozinho);

  v_fim := v_com_vaga = 0
    or (v_l->>'lote')::int >= (v_l->>'lotes_max')::int
    or (not v_solo and (v_sem >= (v_cfg->>'sem_lance_max')::int or coalesce(v_sozinho <= 0, false)));

  perform fd_leilao_salvar(p_sala_id, v_l);
  if v_fim then
    perform fd_leilao_completar(p_sala_id);
  else
    perform fd_leilao_abrir_lote(p_sala_id);
  end if;
end;
$$;

-- passa a vez para o próximo elegível depois de p_depois; não sobrando ninguém além do líder, fecha o lote
create or replace function fd_leilao_proximo(p_sala_id uuid, p_depois uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_l jsonb;
  v_cfg jsonb;
  v_vez uuid;
  v_lances int;
  v_seg int;
begin
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';

  select u.uid::uuid into v_vez
  from jsonb_array_elements_text(v_l->'ordem') with ordinality u(uid, o)
  left join jsonb_array_elements_text(v_l->'ordem') with ordinality a(uid, o) on a.uid = p_depois::text
  where u.uid is distinct from v_l->>'lider'
    and not (v_l->'passaram') ? u.uid
    and fd_leilao_elegivel(p_sala_id, u.uid::uuid, v_est)
  order by u.o <= coalesce(a.o, 0), u.o
  limit 1;

  if v_vez is null then
    perform fd_leilao_fechar(p_sala_id);
    return;
  end if;

  v_cfg := fd_leilao_config(jsonb_array_length(v_l->'ordem'));
  select lances_lote into v_lances from fd_leilao_segredo where sala_id = p_sala_id;
  v_seg := case when v_lances >= (v_cfg->>'curta_apos')::int then (v_cfg->>'vez_curta')::int else (v_cfg->>'vez')::int end;

  perform fd_leilao_salvar(p_sala_id, v_l || jsonb_build_object(
    'vez', v_vez, 'jogada', (v_l->>'jogada')::int + 1,
    'prazo', greatest(clock_timestamp(), (v_l->>'abre_em')::timestamptz) + make_interval(secs => v_seg)));
end;
$$;

-- abre o leilão da sala (também adota sala que estava no draft por letra: mantém o que já foi escolhido)
create or replace function fd_leilao_iniciar(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_cfg jsonb;
  v_pool text;
  v_liga text;
  v_cortes int[];
  v_ordem jsonb;
  v_part jsonb;
  v_pegos jsonb;
  v_n int;
  v_com_vaga int;
  v_faltam int;
  v_compras int;
begin
  select estado into v_est from salas where id = p_sala_id;
  v_pool := fd_pool(v_est);
  v_liga := fd_liga(v_est);

  select jsonb_agg(user_id order by random()), count(*) into v_ordem, v_n from sala_jogadores where sala_id = p_sala_id;
  v_cfg := fd_leilao_config(v_n);
  v_compras := (v_cfg->>'compras')::int;

  select jsonb_object_agg(sj.user_id::text, jsonb_build_object(
      'saldo', (v_cfg->>'moedas')::int,
      'comprados', (select count(*) from fd_escolhas e where e.sala_id = p_sala_id and e.user_id = sj.user_id),
      'ausente', false))
    into v_part
  from sala_jogadores sj where sj.sala_id = p_sala_id;

  select coalesce(jsonb_object_agg(jogador_pid::text, jsonb_build_object('u', user_id, 'v', 0)), '{}'::jsonb)
    into v_pegos from fd_escolhas where sala_id = p_sala_id;

  select coalesce(
      percentile_disc(array[0.10, 0.35, 0.40, 0.65, 0.85, 0.95]) within group (order by overall::int),
      array[0, 0, 0, 0, 0, 0])
    into v_cortes
  from fd_jogadores where pool = v_pool and (v_liga is null or liga = v_liga);

  delete from fd_leilao_segredo where sala_id = p_sala_id;
  insert into fd_leilao_segredo (sala_id, cortes) values (p_sala_id, v_cortes);

  select count(*), max(v_compras - (p.value->>'comprados')::int) into v_com_vaga, v_faltam
  from jsonb_each(v_part) p where (p.value->>'comprados')::int < v_compras;

  update salas
    set estado = estado - array['letra', 'letras', 'prazos', 'ja_escolheu', 'ext', 'escolha_ini', 'feed']
    where id = p_sala_id;

  perform fd_publicar(p_sala_id, jsonb_build_object(
    'fase', 'draft', 'rodada', 0, 'pegos', v_pegos,
    'leilao', jsonb_build_object(
      'lote', 0, 'jogada', 0, 'compras', v_compras, 'solo', v_n = 1,
      'abertura', 0, 'valor', null, 'lider', null, 'vez', null, 'abre_em', null, 'prazo', null,
      'passaram', '[]'::jsonb, 'jogador', null, 'ordem', v_ordem, 'part', v_part,
      'pausado', false, 'sem_lance', 0,
      'sozinho', case when v_n > 1 and v_com_vaga = 1 then 2 * v_faltam + 4 end,
      'lotes_max', (v_cfg->>'lotes_max')::int,
      'lances', '[]'::jsonb, 'hist', '[]'::jsonb)));

  perform fd_leilao_abrir_lote(p_sala_id);
end;
$$;

-- pausa vencida: quem estava ganhando leva, o resto é completado
create or replace function fd_leilao_encerrar_pausa(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select estado->'leilao'->>'lider' from salas where id = p_sala_id) is not null then
    perform fd_leilao_vender(p_sala_id);
  end if;
  perform fd_leilao_completar(p_sala_id);
end;
$$;

-- quem chamou deu sinal de vida: tira a ausência e, se estava tudo parado, retoma (a vez volta para ele, se puder)
create or replace function fd_leilao_presente(p_sala_id uuid, p_user uuid)
returns text            -- null = segue o jogo; 'retomou' | 'venceu' (a pausa) | 'pausado' (continua parado)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
  v_l jsonb;
  v_p jsonb;
  v_pausado boolean;
begin
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';
  v_p := v_l->'part'->(p_user::text);
  if v_p is null then
    raise exception 'voce nao esta nesse leilao';
  end if;
  v_pausado := (v_l->>'pausado')::boolean;
  if v_pausado and clock_timestamp() >= (v_l->>'prazo')::timestamptz then
    perform fd_leilao_encerrar_pausa(p_sala_id);
    return 'venceu';
  end if;

  update fd_leilao_segredo set tempos = tempos - p_user::text where sala_id = p_sala_id;
  if (v_p->>'ausente')::boolean then
    v_l := v_l || jsonb_build_object('part', (v_l->'part') || jsonb_build_object(p_user::text, v_p || '{"ausente": false}'));
    perform fd_leilao_salvar(p_sala_id, v_l);
  end if;
  if not v_pausado then
    return null;
  end if;
  -- quem já completou o elenco não retoma: sem um presente com compra sobrando, a pausa continua
  if not exists (select 1 from jsonb_each(v_l->'part') p
                 where not (p.value->>'ausente')::boolean and (p.value->>'comprados')::int < (v_l->>'compras')::int) then
    return 'pausado';
  end if;
  if v_l->>'vez' is null then          -- pausa entre lotes: abre o próximo
    perform fd_leilao_abrir_lote(p_sala_id);
    return 'retomou';
  end if;

  v_l := v_l || jsonb_build_object(
    'pausado', false, 'jogada', (v_l->>'jogada')::int + 1, 'abre_em', clock_timestamp(),
    'prazo', clock_timestamp() + make_interval(secs => (fd_leilao_config(2)->>'vez')::int));
  v_est := v_est || jsonb_build_object('leilao', v_l);
  perform fd_leilao_salvar(p_sala_id, v_l);

  if p_user::text is distinct from v_l->>'lider' and not (v_l->'passaram') ? p_user::text
     and fd_leilao_elegivel(p_sala_id, p_user, v_est) then
    perform fd_leilao_salvar(p_sala_id, v_l || jsonb_build_object('vez', p_user));
  else
    perform fd_leilao_proximo(p_sala_id, p_user);
  end if;
  return 'retomou';
end;
$$;

-- trava a sala e confere jogo, membro e fase (os únicos casos que dão erro nas RPCs do leilão)
create or replace function fd_leilao_travar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found or v_sala.jogo <> 'draft' then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if v_sala.estado->>'fase' is distinct from 'draft' then
    raise exception 'o leilao nao esta aberto';
  end if;
  return v_sala.estado;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Chamadas pelo cliente
-- ---------------------------------------------------------------------------------------------

create or replace function fd_leilao_lance(p_sala_id uuid, p_lote int, p_jogada int, p_valor int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_est jsonb;
  v_l jsonb;
  v_p jsonb;
  v_teto int;
  v_motivo text;
  v_agora timestamptz;
begin
  v_est := fd_leilao_travar(p_sala_id);
  if v_est->'leilao' is null then
    return jsonb_build_object('ok', false, 'motivo', 'lote');
  end if;

  v_motivo := fd_leilao_presente(p_sala_id, v_uid);
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';
  v_p := v_l->'part'->(v_uid::text);
  v_teto := fd_leilao_teto((v_p->>'saldo')::int, (v_p->>'comprados')::int);
  v_agora := clock_timestamp();

  v_motivo := case
    when v_motivo is not null then 'pausa'
    when p_lote is distinct from (v_l->>'lote')::int then 'lote'
    when p_jogada is distinct from (v_l->>'jogada')::int then 'jogada'
    when v_l->>'vez' is distinct from v_uid::text then 'vez'
    when v_agora < (v_l->>'abre_em')::timestamptz then 'cedo'
    when v_agora > (v_l->>'prazo')::timestamptz + make_interval(secs => (fd_leilao_config(2)->>'graca')::float8) then 'tempo'
    when p_valor is null or p_valor < (v_l->>'abertura')::int then 'valor'
    when p_valor <= (v_l->>'valor')::int then 'valor'
    when (v_l->>'solo')::boolean and p_valor <> (v_l->>'abertura')::int then 'valor'
    when p_valor > v_teto then 'teto'
  end;
  if v_motivo is not null then
    return jsonb_build_object('ok', false, 'motivo', v_motivo, 'teto', v_teto);
  end if;

  v_l := v_l || jsonb_build_object('lider', v_uid, 'valor', p_valor, 'lances', (
    select jsonb_agg(e order by o) from (
      select e, o from jsonb_array_elements((v_l->'lances') || jsonb_build_object('u', v_uid, 'v', p_valor))
        with ordinality t(e, o)
      order by o desc limit 8) s));
  update fd_leilao_segredo set lances_lote = lances_lote + 1 where sala_id = p_sala_id;
  perform fd_leilao_salvar(p_sala_id, v_l);
  perform fd_leilao_proximo(p_sala_id, v_uid);
  return jsonb_build_object('ok', true);
end;
$$;

-- passar vale fora da vez (menos para o líder) e só mexe na vez de quem estava jogando se o lote fechar
create or replace function fd_leilao_passar(p_sala_id uuid, p_lote int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_est jsonb;
  v_l jsonb;
begin
  v_est := fd_leilao_travar(p_sala_id);
  if v_est->'leilao' is null then
    return jsonb_build_object('ok', false, 'motivo', 'lote');
  end if;
  if fd_leilao_presente(p_sala_id, v_uid) is not null then
    return jsonb_build_object('ok', true);   -- o toque só retomou a pausa
  end if;
  select estado into v_est from salas where id = p_sala_id;
  v_l := v_est->'leilao';

  if p_lote is distinct from (v_l->>'lote')::int then
    return jsonb_build_object('ok', false, 'motivo', 'lote');
  end if;
  if v_l->>'lider' = v_uid::text then
    return jsonb_build_object('ok', false, 'motivo', 'lider');
  end if;
  if clock_timestamp() < (v_l->>'abre_em')::timestamptz then
    return jsonb_build_object('ok', false, 'motivo', 'cedo');
  end if;
  if (v_l->'passaram') ? v_uid::text then
    return jsonb_build_object('ok', true);
  end if;

  v_l := v_l || jsonb_build_object('passaram', (v_l->'passaram') || to_jsonb(v_uid));
  v_est := v_est || jsonb_build_object('leilao', v_l);
  perform fd_leilao_salvar(p_sala_id, v_l);

  if v_l->>'vez' = v_uid::text then
    perform fd_leilao_proximo(p_sala_id, v_uid);
  elsif not exists (
    select 1 from jsonb_array_elements_text(v_l->'ordem') u(uid)
    where u.uid is distinct from v_l->>'lider' and not (v_l->'passaram') ? u.uid
      and fd_leilao_elegivel(p_sala_id, u.uid::uuid, v_est)
  ) then
    perform fd_leilao_fechar(p_sala_id);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function fd_leilao_voltar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_est jsonb;
begin
  v_est := fd_leilao_travar(p_sala_id);
  if v_est->'leilao' is not null then
    perform fd_leilao_presente(p_sala_id, auth.uid());
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Resolve o que venceu (formação, vez do leilão, pausa, tática). Qualquer jogador da sala chama; é idempotente.
create or replace function fd_avancar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
  v_est jsonb;
  v_l jsonb;
  v_cfg jsonb;
  v_vez text;
  v_p jsonb;
  v_tempos int;
  v_taticas jsonb;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found or v_sala.jogo <> 'draft' then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then
    raise exception 'voce nao esta nessa sala';
  end if;
  v_est := v_sala.estado;

  if v_est->>'fase' = 'formacao' and now() >= (v_est->>'formacao_ate')::timestamptz then
    perform fd_publicar(p_sala_id, jsonb_build_object('formacoes', (
      select coalesce(jsonb_object_agg(sj.user_id::text, coalesce(v_est->'formacoes'->>(sj.user_id::text), '4-3-3')), '{}'::jsonb)
      from sala_jogadores sj where sj.sala_id = p_sala_id)));
    perform fd_leilao_iniciar(p_sala_id);

  elsif v_est->>'fase' = 'draft' and v_est->'leilao' is null then
    perform fd_leilao_iniciar(p_sala_id);    -- sala que estava no draft por letra quando a 050 entrou

  elsif v_est->>'fase' = 'draft' then
    v_l := v_est->'leilao';
    v_cfg := fd_leilao_config(jsonb_array_length(v_l->'ordem'));
    if (v_l->>'pausado')::boolean then
      if clock_timestamp() >= (v_l->>'prazo')::timestamptz then
        perform fd_leilao_encerrar_pausa(p_sala_id);
      end if;
    elsif clock_timestamp() >= (v_l->>'prazo')::timestamptz + make_interval(secs => (v_cfg->>'folga')::float8) then
      v_vez := v_l->>'vez';
      v_p := v_l->'part'->v_vez;
      select coalesce((tempos->>v_vez)::int, 0) + 1 into v_tempos from fd_leilao_segredo where sala_id = p_sala_id;
      if v_tempos >= (v_cfg->>'ausente_apos')::int then
        v_l := v_l || jsonb_build_object('part', (v_l->'part') || jsonb_build_object(v_vez, v_p || '{"ausente": true}'));
        v_tempos := 0;
      end if;
      update fd_leilao_segredo set tempos = tempos || jsonb_build_object(v_vez, v_tempos) where sala_id = p_sala_id;

      if not exists (select 1 from jsonb_each(v_l->'part') p
                     where not (p.value->>'ausente')::boolean and (p.value->>'comprados')::int < (v_l->>'compras')::int) then
        -- ninguém presente com compra sobrando: para tudo, sem fechar o lote
        perform fd_leilao_salvar(p_sala_id, v_l || jsonb_build_object(
          'pausado', true, 'jogada', (v_l->>'jogada')::int + 1,
          'prazo', clock_timestamp() + make_interval(secs => (v_cfg->>'pausa')::int)));
      else
        perform fd_leilao_salvar(p_sala_id, v_l || jsonb_build_object('passaram', (v_l->'passaram') || to_jsonb(v_vez)));
        perform fd_leilao_proximo(p_sala_id, v_vez::uuid);
      end if;
    end if;

  elsif v_est->>'fase' = 'tatica' and now() >= (v_est->>'tatica_ate')::timestamptz then
    select coalesce(jsonb_object_agg(sj.user_id::text, coalesce(v_est->'taticas'->>(sj.user_id::text), 'equilibrada')), '{}'::jsonb)
      into v_taticas from sala_jogadores sj where sj.sala_id = p_sala_id;
    perform fd_publicar(p_sala_id, jsonb_build_object('taticas', v_taticas, 'fase', 'prontos'));
  end if;

  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function fd_definir_formacao(p_sala_id uuid, p_formacao text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala salas%rowtype;
  v_humanos int;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found or v_sala.jogo <> 'draft' then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if v_sala.estado->>'fase' is distinct from 'formacao' then
    raise exception 'a formacao ja foi fechada';
  end if;
  if not exists (select 1 from fd_formacoes where nome = p_formacao) then
    raise exception 'formacao invalida';
  end if;

  perform fd_publicar(p_sala_id, jsonb_build_object(
    'formacoes', coalesce(v_sala.estado->'formacoes', '{}'::jsonb) || jsonb_build_object(v_uid::text, p_formacao)));

  select count(*) into v_humanos from sala_jogadores where sala_id = p_sala_id;
  if (select count(*) from jsonb_object_keys((select estado->'formacoes' from salas where id = p_sala_id))) >= v_humanos then
    perform fd_leilao_iniciar(p_sala_id);
  end if;
end;
$$;

-- o draft por letra acabou: celular com a página velha recebe o aviso
create or replace function fd_escolher(p_sala_id uuid, p_slot int, p_pid int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'atualize a página para jogar o leilão';
end;
$$;

create or replace function iniciar_partida_draft(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_config jsonb;
begin
  select coalesce(estado->'config', jsonb_build_object('modo', 'historico', 'torneio', 8)) into v_config
  from salas where id = p_sala_id;

  delete from fd_escolhas where sala_id = p_sala_id;
  delete from fd_leilao_segredo where sala_id = p_sala_id;
  delete from fd_partidas where sala_id = p_sala_id;
  delete from fd_torneio where sala_id = p_sala_id;

  update salas
    set status = 'em_andamento',
        estado = jsonb_build_object(
          'config', v_config,
          'fase', 'formacao',
          'formacoes', '{}'::jsonb,
          'formacao_ate', now() + interval '25 seconds',
          'rodada', 0,
          'pegos', '{}'::jsonb,
          'agora', now()
        ),
        atualizada_em = now()
    where id = p_sala_id;

  return (select estado from salas where id = p_sala_id);
end;
$$;

-- oferta mínima para 8 pessoas: 150 jogadores (120 são usados), 20 deles goleiros (16 usados)
create or replace function fd_leilao_oferta(p_pool text, p_liga text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select count(*) >= 150 and count(*) filter (where 'GK' = any (posicoes)) >= 20
  from fd_jogadores where pool = p_pool and (p_liga is null or liga = p_liga)
$$;

create or replace function fd_configurar(p_sala_id uuid, p_modo text, p_liga text, p_torneio int, p_dificuldade text default 'normal')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
  v_config jsonb;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found or v_sala.jogo <> 'draft' then
    raise exception 'sala nao encontrada';
  end if;
  if v_sala.host_id <> auth.uid() then
    raise exception 'so o host configura a partida';
  end if;
  if v_sala.status <> 'lobby' then
    raise exception 'essa partida ja comecou';
  end if;
  if p_modo not in ('historico', 'atual', 'liga') then
    raise exception 'modo invalido';
  end if;
  if p_torneio not in (8, 16, 20) then
    raise exception 'campeonato de 8, 16 ou 20 times';
  end if;
  if p_dificuldade not in ('facil', 'normal', 'dificil') then
    raise exception 'dificuldade invalida';
  end if;
  if p_modo = 'atual' and not exists (select 1 from fd_jogadores where pool = 'atual') then
    raise exception 'o modo atual ainda nao tem jogadores carregados';
  end if;
  if p_modo = 'liga' and (p_liga is null or not fd_leilao_oferta('hist', p_liga)) then
    raise exception 'liga sem jogadores suficientes';
  end if;
  if p_modo <> 'liga' and not fd_leilao_oferta(case when p_modo = 'atual' then 'atual' else 'hist' end, null) then
    raise exception 'esse modo ainda nao tem jogadores suficientes';
  end if;
  if p_modo = 'liga' and (select count(*) from fd_clubes where pool = 'hist' and liga = p_liga) < p_torneio - 1 then
    raise exception 'essa liga nao tem clubes suficientes pra um campeonato de % times', p_torneio;
  end if;

  v_config := jsonb_build_object('modo', p_modo, 'liga', case when p_modo = 'liga' then p_liga else null end,
                                 'torneio', p_torneio, 'dificuldade', p_dificuldade);
  perform fd_publicar(p_sala_id, jsonb_build_object('config', v_config));
  return v_config;
end;
$$;

create or replace function fd_ligas()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('liga', liga, 'total', n) order by n desc), '[]'::jsonb)
  from (select liga, count(*) n from fd_jogadores where pool = 'hist' and coalesce(liga, '') <> ''
        group by liga having fd_leilao_oferta('hist', liga)) s
$$;

-- Times de todos os humanos: picks = os 11 titulares (slots 1 a 11); banco = reservas (slots 12 a 15).
create or replace function fd_times(p_sala_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_est jsonb;
begin
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then
    raise exception 'voce nao esta nessa sala';
  end if;
  select estado into v_est from salas where id = p_sala_id;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', sj.user_id,
      'nome', sj.nome,
      'formacao', coalesce(v_est->'formacoes'->>(sj.user_id::text), '4-3-3'),
      'tatica', coalesce(v_est->'taticas'->>(sj.user_id::text), 'equilibrada'),
      'picks', e.picks,
      'banco', e.banco
    ) order by sj.entrou_em)
    from sala_jogadores sj
    cross join lateral (
      select
        coalesce(jsonb_agg(x.j order by x.slot) filter (where x.slot <= 11), '[]'::jsonb) as picks,
        coalesce(jsonb_agg(x.j order by x.slot) filter (where x.slot > 11), '[]'::jsonb) as banco
      from (
        select e.slot, jsonb_build_object(
          'slot', e.slot, 'rodada', e.rodada, 'auto', e.auto, 'pid', j.pid, 'nome', j.nome, 'nome_completo', j.nome_completo,
          'posicoes', to_jsonb(j.posicoes), 'clube', j.clube, 'liga', j.liga, 'pais', j.pais, 'overall', j.overall,
          'ritmo', j.ritmo, 'chute', j.chute, 'passe', j.passe, 'drible', j.drible, 'defesa', j.defesa, 'fisico', j.fisico,
          'agressividade', j.agressividade, 'penaltis', j.penaltis, 'goleiro', j.goleiro
        ) as j
        from fd_escolhas e join fd_jogadores j on j.pid = e.jogador_pid
        where e.sala_id = p_sala_id and e.user_id = sj.user_id
      ) x
    ) e
    where sj.sala_id = p_sala_id
  ), '[]'::jsonb);
end;
$$;

-- base: db/023_escudos.sql + 'banco' nos times humanos
create or replace function fd_torneio_preparar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
  v_est jsonb;
  v_cfg jsonb;
  v_tam int;
  v_humanos jsonb;
  v_bots jsonb;
  v_n int;
  v_pool text;
  v_liga text;
  v_dif text;
  v_vies numeric;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found or v_sala.jogo <> 'draft' then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if exists (select 1 from fd_torneio where sala_id = p_sala_id) then
    return jsonb_build_object('versao', (select versao from fd_torneio where sala_id = p_sala_id));
  end if;
  v_est := v_sala.estado;
  if coalesce(v_est->>'fase', '') <> 'prontos' then
    raise exception 'o draft ainda nao terminou';
  end if;

  v_cfg := v_est->'config';
  v_tam := coalesce((v_cfg->>'torneio')::int, 8);
  v_pool := fd_pool(v_est);
  v_liga := fd_liga(v_est);
  v_dif := coalesce(v_cfg->>'dificuldade', 'normal');
  v_vies := case v_dif when 'facil' then -0.8 when 'dificil' then 0.8 else 0 end;

  select jsonb_agg(jsonb_build_object(
    'id', 'h' || substr(t->>'user_id', 1, 8),
    'nome', (t->>'nome') || ' FC',
    'sigla', coalesce(v_est->'escudos'->(t->>'user_id')->>'sigla',
                      upper(left(coalesce(nullif(regexp_replace(t->>'nome', '[^A-Za-z]', '', 'g'), ''), 'XXX') || 'XXX', 3))),
    'tipo', 'humano', 'user_id', t->>'user_id',
    'escudo', v_est->'escudos'->(t->>'user_id'),
    'formacao', t->>'formacao', 'tatica', t->>'tatica', 'picks', t->'picks', 'banco', t->'banco'
  )) into v_humanos
  from jsonb_array_elements(fd_times(p_sala_id)) t;

  v_n := v_tam - jsonb_array_length(v_humanos);
  if v_n < 0 then
    raise exception 'humanos demais pro campeonato';
  end if;

  select coalesce(jsonb_agg(b), '[]'::jsonb) into v_bots from (
    select jsonb_build_object(
      'id', 'b' || c.clube_id, 'nome', c.nome, 'sigla', c.sigla, 'tipo', 'bot', 'clube_id', c.clube_id, 'liga', c.liga,
      'versao', c.versao, 'formacao', c.formacao, 'overall', c.overall, 'picks', c.picks,
      'tatica', (array['equilibrada', 'equilibrada', 'ofensiva', 'defensiva'])[1 + floor(random() * 4)::int]
    ) as b
    from (
      select *, percent_rank() over (order by overall) as pct
      from fd_clubes where pool = v_pool and (v_liga is null or liga = v_liga)
    ) c
    order by (random() + v_vies * c.pct) desc
    limit v_n
  ) s;

  if jsonb_array_length(v_bots) < v_n then
    raise exception 'faltam clubes pra completar o campeonato (carregue fd_clubes)';
  end if;

  insert into fd_torneio (sala_id, versao, dados)
  values (p_sala_id, 1, jsonb_build_object('times', v_humanos || v_bots, 'tamanho', v_tam, 'semente', p_sala_id::text));

  perform fd_publicar(p_sala_id, jsonb_build_object('fase', 'torneio', 'torneio_v', 1, 'prontos', '[]'::jsonb, 'ativos', '[]'::jsonb, 'liberado', false, 'etapa_desde', now()));
  return jsonb_build_object('versao', 1);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Sobras do draft por letra (para voltar atrás: db/rollback/050_rollback.sql)
-- ---------------------------------------------------------------------------------------------
drop function if exists fd_abrir_rodada(uuid, int);
drop function if exists fd_checar_fim_rodada(uuid);
drop function if exists fd_autoescolher(uuid, uuid);
drop function if exists fd_registrar_escolha(uuid, uuid, int, int, boolean);
drop function if exists fd_pode_algum(text[], text[]);
drop function if exists fd_rotulos_livres(uuid, uuid, jsonb);
drop function if exists fd_rodadas();
drop function if exists fd_segundos_escolha();
drop function if exists fd_elegiveis(uuid);
drop function if exists fd_casa_letra(text, text);

-- ---------------------------------------------------------------------------------------------
-- Permissões (os default privileges do Supabase liberam direto para anon/authenticated: revogar dos três)
-- ---------------------------------------------------------------------------------------------
revoke all on function fd_leilao_config(int) from public, anon, authenticated;
revoke all on function fd_aceita_banco(int) from public, anon, authenticated;
revoke all on function fd_leilao_abertura(int, int[]) from public, anon, authenticated;
revoke all on function fd_leilao_teto(int, int) from public, anon, authenticated;
revoke all on function fd_leilao_vagas(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function fd_leilao_elegivel(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function fd_leilao_salvar(uuid, jsonb) from public, anon, authenticated;
revoke all on function fd_leilao_registrar(uuid, uuid, int, int, int, boolean) from public, anon, authenticated;
revoke all on function fd_leilao_vender(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_completar(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_abrir_lote(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_fechar(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_proximo(uuid, uuid) from public, anon, authenticated;
revoke all on function fd_leilao_iniciar(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_encerrar_pausa(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_presente(uuid, uuid) from public, anon, authenticated;
revoke all on function fd_leilao_travar(uuid) from public, anon, authenticated;
revoke all on function fd_leilao_oferta(text, text) from public, anon, authenticated;
revoke all on function iniciar_partida_draft(uuid) from public, anon, authenticated;

revoke all on function fd_leilao_lance(uuid, int, int, int) from public, anon;
revoke all on function fd_leilao_passar(uuid, int) from public, anon;
revoke all on function fd_leilao_voltar(uuid) from public, anon;
grant execute on function fd_leilao_lance(uuid, int, int, int) to authenticated;
grant execute on function fd_leilao_passar(uuid, int) to authenticated;
grant execute on function fd_leilao_voltar(uuid) to authenticated;
