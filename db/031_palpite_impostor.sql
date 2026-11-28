-- Palpite e Impostor no modo "cada um no seu celular". Rode depois de db/030_tv.sql e antes de db/032_seed_palpite_impostor.sql.
-- Mesmo padrão do HINT: o estado PÚBLICO fica em salas.estado (vai pra todos da sala); o que é secreto (resposta
-- certa do Palpite, papel/palavra e votos do Impostor) fica em tabelas sem leitura ou só do dono; qualquer celular
-- avança os prazos (funções *_avancar idempotentes), então o host não é ponto único de falha.

alter table salas drop constraint if exists salas_jogo_check;
alter table salas add constraint salas_jogo_check check (jogo in ('manada', 'themind', 'pdf', 'draft', 'respostas', 'hint', 'palpite', 'impostor'));

create or replace function sala_max_jogadores(p_jogo text)
returns int
language sql
immutable
as $$
  select case p_jogo
    when 'manada' then 12
    when 'themind' then 12
    when 'pdf' then 20
    when 'draft' then 8
    when 'respostas' then 20
    when 'hint' then 12
    when 'palpite' then 20
    when 'impostor' then 12
    else 20 end
$$;

create or replace function criar_sala(p_jogo text, p_nome text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala_id uuid;
  v_codigo text;
begin
  if v_uid is null then
    raise exception 'sessao anonima ausente';
  end if;
  if p_jogo not in ('manada', 'themind', 'pdf', 'draft', 'respostas', 'hint', 'palpite', 'impostor') then
    raise exception 'jogo invalido: %', p_jogo;
  end if;
  if coalesce(trim(p_nome), '') = '' then
    raise exception 'nome obrigatorio';
  end if;
  if char_length(trim(p_nome)) > 24 then
    raise exception 'nome muito longo (maximo 24 letras)';
  end if;

  v_codigo := gerar_codigo_sala();

  insert into salas (codigo, jogo, status, host_id, estado)
  values (v_codigo, p_jogo, 'lobby', v_uid,
    case p_jogo
      when 'draft' then jsonb_build_object('config', jsonb_build_object('modo', 'historico', 'torneio', 8))
      when 'hint' then jsonb_build_object('config', hint_config_padrao(), 'equipes_manual', '{}'::jsonb)
      when 'palpite' then jsonb_build_object('config', jsonb_build_object('total', 10, 'tempo', 45))
      when 'impostor' then jsonb_build_object('config', jsonb_build_object('impostores', 1, 'discussao', 120, 'total', 5))
      else '{}'::jsonb end)
  returning id into v_sala_id;

  insert into sala_jogadores (sala_id, user_id, nome) values (v_sala_id, v_uid, trim(p_nome));

  return jsonb_build_object('sala_id', v_sala_id, 'codigo', v_codigo, 'jogo', p_jogo);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Presença genérica (host ausente) pra qualquer jogo
-- ---------------------------------------------------------------------------------------------
create table if not exists sala_presenca (
  sala_id uuid not null references salas(id) on delete cascade,
  user_id uuid not null,
  visto timestamptz not null default now(),
  primary key (sala_id, user_id)
);
alter table sala_presenca enable row level security;

create or replace function sala_ping(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then
    return;
  end if;
  insert into sala_presenca (sala_id, user_id, visto) values (p_sala_id, v_uid, now())
  on conflict (sala_id, user_id) do update set visto = now();
end;
$$;

create or replace function sala_host_ausente(p_sala_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then false
    else coalesce(
      (select now() - p.visto > interval '45 seconds' from sala_presenca p join salas s on s.id = p.sala_id and s.host_id = p.user_id where p.sala_id = p_sala_id),
      (select now() - s.atualizada_em > interval '45 seconds' from salas s where s.id = p_sala_id),
      false)
  end
$$;

create or replace function sala_assumir_host(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if v_s.host_id = v_uid then
    return jsonb_build_object('host_id', v_uid);
  end if;
  if not sala_host_ausente(p_sala_id) then
    raise exception 'o host ainda esta na sala';
  end if;
  update salas set host_id = v_uid, atualizada_em = now() where id = p_sala_id;
  return jsonb_build_object('host_id', v_uid);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- PALPITE
-- ---------------------------------------------------------------------------------------------
create table if not exists palpite_perguntas (
  id int primary key,
  categoria text not null,
  pergunta text not null,
  resposta numeric not null,
  unidade text not null
);
create table if not exists palpite_sala (
  sala_id uuid primary key references salas(id) on delete cascade,
  fila int[] not null default '{}',
  ptr int not null default 0,
  atual int
);
-- cada palpite fica trancado aqui até a revelação (ninguém lê: só as funções do jogo)
create table if not exists palpite_palpites (
  sala_id uuid not null references salas(id) on delete cascade,
  rodada int not null,
  user_id uuid not null,
  valor numeric not null,
  primary key (sala_id, rodada, user_id)
);
alter table palpite_perguntas enable row level security;
alter table palpite_sala enable row level security;
alter table palpite_palpites enable row level security;

create or replace function palpite_config(p_sala_id uuid, p_total int, p_tempo int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'palpite' then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host muda a configuracao'; end if;
  if v_s.status <> 'lobby' then raise exception 'a partida ja comecou'; end if;
  if p_total < 3 or p_total > 30 then raise exception 'escolha de 3 a 30 perguntas'; end if;
  if p_tempo not in (30, 45, 60, 90) then raise exception 'o tempo vai de 30 a 90 segundos'; end if;
  update salas set estado = estado || jsonb_build_object('config', jsonb_build_object('total', p_total, 'tempo', p_tempo)), atualizada_em = now() where id = p_sala_id;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function palpite_abrir(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_e jsonb;
  v_ps palpite_sala%rowtype;
  v_q palpite_perguntas%rowtype;
  v_n int;
begin
  select estado into v_e from salas where id = p_sala_id;
  select * into v_ps from palpite_sala where sala_id = p_sala_id for update;
  v_n := coalesce((v_e->>'n')::int, 0) + 1;
  if v_n > (v_e->>'total')::int or v_ps.ptr >= cardinality(v_ps.fila) then
    update salas set status = 'finalizado', estado = v_e || jsonb_build_object('fase', 'fim', 'fim', null), atualizada_em = now() where id = p_sala_id;
    return;
  end if;
  select * into v_q from palpite_perguntas where id = v_ps.fila[v_ps.ptr + 1];
  update palpite_sala set ptr = ptr + 1, atual = v_q.id where sala_id = p_sala_id;
  update salas
    set estado = v_e || jsonb_build_object(
          'fase', 'palpitando', 'n', v_n, 'categoria', v_q.categoria, 'pergunta', v_q.pergunta, 'unidade', v_q.unidade,
          'fim', to_jsonb(now() + make_interval(secs => (v_e->>'tempo')::int)),
          'enviaram', '[]'::jsonb, 'resultado', null),
        atualizada_em = now()
    where id = p_sala_id;
end;
$$;

create or replace function palpite_iniciar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
  v_cfg jsonb;
  v_fila int[];
  v_n int;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'palpite' then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pode iniciar a partida'; end if;
  if v_s.status <> 'lobby' then raise exception 'essa partida ja comecou'; end if;
  select count(*) into v_n from sala_jogadores where sala_id = p_sala_id;
  if v_n < 2 then raise exception 'precisa de pelo menos 2 jogadores'; end if;
  v_cfg := coalesce(v_s.estado->'config', jsonb_build_object('total', 10, 'tempo', 45));
  v_fila := array(select id from palpite_perguntas order by random() limit (v_cfg->>'total')::int);
  if cardinality(v_fila) < 3 then raise exception 'o banco de perguntas esta vazio'; end if;

  insert into palpite_sala (sala_id, fila, ptr, atual) values (p_sala_id, v_fila, 0, null)
  on conflict (sala_id) do update set fila = excluded.fila, ptr = 0, atual = null;
  delete from palpite_palpites where sala_id = p_sala_id;

  update salas
    set status = 'em_andamento',
        estado = jsonb_build_object(
          'config', v_cfg, 'total', least((v_cfg->>'total')::int, cardinality(v_fila)), 'tempo', (v_cfg->>'tempo')::int, 'n', 0,
          'placar', (select jsonb_object_agg(user_id::text, 0) from sala_jogadores where sala_id = p_sala_id),
          'enviaram', '[]'::jsonb, 'resultado', null),
        atualizada_em = now()
    where id = p_sala_id;
  perform palpite_abrir(p_sala_id);
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function palpite_resolver(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_e jsonb;
  v_q palpite_perguntas%rowtype;
  v_n int;
  v_exatos uuid[];
  v_venc uuid[];
  v_best numeric;
  v_tipo text;
  v_lista jsonb;
  v_placar jsonb;
  u uuid;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_n := (v_e->>'n')::int;
  select q.* into v_q from palpite_perguntas q join palpite_sala ps on ps.atual = q.id where ps.sala_id = p_sala_id;

  select array_agg(user_id) into v_exatos from palpite_palpites where sala_id = p_sala_id and rodada = v_n and valor = v_q.resposta;
  if v_exatos is not null then
    v_tipo := 'exato';
    v_venc := v_exatos;
  else
    select min(abs(valor - v_q.resposta)) into v_best from palpite_palpites where sala_id = p_sala_id and rodada = v_n;
    if v_best is null then
      v_tipo := 'ninguem';
      v_venc := '{}';
    else
      v_tipo := 'proximo';
      v_venc := array(select user_id from palpite_palpites where sala_id = p_sala_id and rodada = v_n and abs(valor - v_q.resposta) = v_best);
    end if;
  end if;

  v_placar := v_e->'placar';
  foreach u in array v_venc loop
    v_placar := jsonb_set(v_placar, array[u::text], to_jsonb(coalesce((v_placar->>u::text)::int, 0) + case when v_tipo = 'exato' then 2 else 1 end));
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('uid', sj.user_id, 'valor', pp.valor, 'diff', abs(pp.valor - v_q.resposta))
                            order by (pp.valor is null), abs(pp.valor - v_q.resposta)), '[]'::jsonb)
    into v_lista
  from sala_jogadores sj
  left join palpite_palpites pp on pp.sala_id = sj.sala_id and pp.rodada = v_n and pp.user_id = sj.user_id
  where sj.sala_id = p_sala_id;

  update salas
    set estado = v_e || jsonb_build_object(
          'fase', 'revelacao', 'fim', to_jsonb(now() + interval '15 seconds'), 'placar', v_placar,
          'resultado', jsonb_build_object('resposta', v_q.resposta, 'unidade', v_q.unidade, 'tipo', v_tipo, 'vencedores', to_jsonb(v_venc), 'palpites', v_lista)),
        atualizada_em = now()
    where id = p_sala_id;
end;
$$;

create or replace function palpite_enviar(p_sala_id uuid, p_valor numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_e jsonb;
  v_n int;
  v_total int;
  v_env int;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'palpite' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  v_e := v_s.estado;
  if v_s.status <> 'em_andamento' or v_e->>'fase' <> 'palpitando' then raise exception 'agora nao e hora de palpitar'; end if;
  if now() > (v_e->>'fim')::timestamptz + interval '2 seconds' then raise exception 'o tempo acabou'; end if;
  if p_valor is null or p_valor = 'NaN'::numeric or abs(p_valor) > 1000000000000000 then raise exception 'numero invalido'; end if;
  v_n := (v_e->>'n')::int;
  if exists (select 1 from palpite_palpites where sala_id = p_sala_id and rodada = v_n and user_id = v_uid) then
    raise exception 'voce ja enviou o palpite dessa rodada';
  end if;
  insert into palpite_palpites (sala_id, rodada, user_id, valor) values (p_sala_id, v_n, v_uid, p_valor);
  update salas set estado = estado || jsonb_build_object('enviaram', coalesce(estado->'enviaram', '[]'::jsonb) || to_jsonb(v_uid)), atualizada_em = now() where id = p_sala_id;
  select count(*) into v_total from sala_jogadores where sala_id = p_sala_id;
  select count(*) into v_env from palpite_palpites where sala_id = p_sala_id and rodada = v_n;
  if v_env >= v_total then
    perform palpite_resolver(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function palpite_avancar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
  v_e jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'palpite' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  v_e := v_s.estado;
  if v_s.status <> 'em_andamento' or v_e->>'fim' is null or now() < (v_e->>'fim')::timestamptz then
    return v_e;
  end if;
  if v_e->>'fase' = 'palpitando' then
    perform palpite_resolver(p_sala_id);
  elsif v_e->>'fase' = 'revelacao' then
    perform palpite_abrir(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

-- o host pula a revelação
create or replace function palpite_proxima(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'palpite' then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pula a revelacao'; end if;
  if v_s.status = 'em_andamento' and v_s.estado->>'fase' = 'revelacao' then
    perform palpite_abrir(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function palpite_nova_partida(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'palpite' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'finalizado' then raise exception 'a partida ainda nao terminou'; end if;
  if v_s.host_id <> auth.uid() then
    if not sala_host_ausente(p_sala_id) then raise exception 'so o host comeca uma nova partida'; end if;
    update salas set host_id = auth.uid() where id = p_sala_id;
  end if;
  delete from palpite_palpites where sala_id = p_sala_id;
  update salas set status = 'lobby', estado = jsonb_build_object('config', coalesce(v_s.estado->'config', jsonb_build_object('total', 10, 'tempo', 45))), atualizada_em = now() where id = p_sala_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- IMPOSTOR
-- ---------------------------------------------------------------------------------------------
create table if not exists impostor_palavras (
  id int primary key,
  categoria text not null,
  base text not null,
  impostor text not null
);
create table if not exists impostor_sala (
  sala_id uuid primary key references salas(id) on delete cascade,
  fila int[] not null default '{}',
  ptr int not null default 0,
  impostores uuid[] not null default '{}',
  base text,
  palavra_impostor text
);
-- o papel e a palavra de cada um: só o dono lê (RLS)
create table if not exists impostor_privado (
  sala_id uuid not null references salas(id) on delete cascade,
  user_id uuid not null,
  rodada int not null,
  papel text not null check (papel in ('normal', 'impostor')),
  palavra text not null,
  primary key (sala_id, user_id)
);
create table if not exists impostor_votos (
  sala_id uuid not null references salas(id) on delete cascade,
  rodada int not null,
  votante uuid not null,
  alvo uuid not null,
  primary key (sala_id, rodada, votante)
);
alter table impostor_palavras enable row level security;
alter table impostor_sala enable row level security;
alter table impostor_privado enable row level security;
alter table impostor_votos enable row level security;
drop policy if exists "so o dono ve o papel" on impostor_privado;
create policy "so o dono ve o papel" on impostor_privado for select using (user_id = auth.uid());

create or replace function impostor_config(p_sala_id uuid, p_impostores int, p_discussao int, p_total int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host muda a configuracao'; end if;
  if v_s.status <> 'lobby' then raise exception 'a partida ja comecou'; end if;
  if p_impostores < 1 or p_impostores > 4 then raise exception 'de 1 a 4 impostores'; end if;
  if p_discussao not in (60, 120, 180, 300) then raise exception 'a discussao tem 1, 2, 3 ou 5 minutos'; end if;
  if p_total < 1 or p_total > 20 then raise exception 'de 1 a 20 rodadas'; end if;
  update salas set estado = estado || jsonb_build_object('config', jsonb_build_object('impostores', p_impostores, 'discussao', p_discussao, 'total', p_total)), atualizada_em = now() where id = p_sala_id;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_abrir_rodada(p_sala_id uuid, p_n int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
  v_is impostor_sala%rowtype;
  v_cfg jsonb;
  v_ids uuid[];
  v_imp uuid[];
  v_qtd int;
  v_p impostor_palavras%rowtype;
  v_uid uuid;
begin
  select * into v_s from salas where id = p_sala_id;
  v_cfg := v_s.estado->'config';
  select * into v_is from impostor_sala where sala_id = p_sala_id for update;
  if v_is.ptr >= cardinality(v_is.fila) then
    v_is.fila := array(select id from impostor_palavras order by random());
    v_is.ptr := 0;
  end if;
  select * into v_p from impostor_palavras where id = v_is.fila[v_is.ptr + 1];

  select array_agg(user_id order by random()) into v_ids from sala_jogadores where sala_id = p_sala_id;
  v_qtd := greatest(1, least((v_cfg->>'impostores')::int, (cardinality(v_ids) - 1) / 2));
  v_imp := v_ids[1:v_qtd];

  update impostor_sala set fila = v_is.fila, ptr = v_is.ptr + 1, impostores = v_imp, base = v_p.base, palavra_impostor = v_p.impostor where sala_id = p_sala_id;
  delete from impostor_votos where sala_id = p_sala_id;
  foreach v_uid in array v_ids loop
    insert into impostor_privado (sala_id, user_id, rodada, papel, palavra)
    values (p_sala_id, v_uid, p_n, case when v_uid = any(v_imp) then 'impostor' else 'normal' end, case when v_uid = any(v_imp) then v_p.impostor else v_p.base end)
    on conflict (sala_id, user_id) do update set rodada = excluded.rodada, papel = excluded.papel, palavra = excluded.palavra;
  end loop;

  update salas
    set estado = estado || jsonb_build_object(
          'fase', 'papel', 'rodada', p_n, 'categoria', v_p.categoria, 'qtd_impostores', v_qtd,
          'quem_comeca', to_jsonb(v_ids[1 + floor(random() * cardinality(v_ids))::int]),
          'fim', to_jsonb(now() + interval '45 seconds'),
          'prontos', '[]'::jsonb, 'quer_votar', '[]'::jsonb, 'votaram', '[]'::jsonb, 'pego', null, 'resultado', null),
        atualizada_em = now()
    where id = p_sala_id;
end;
$$;

create or replace function impostor_iniciar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
  v_n int;
  v_cfg jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pode iniciar a partida'; end if;
  if v_s.status <> 'lobby' then raise exception 'essa partida ja comecou'; end if;
  select count(*) into v_n from sala_jogadores where sala_id = p_sala_id;
  if v_n < 3 then raise exception 'precisa de pelo menos 3 jogadores'; end if;
  v_cfg := coalesce(v_s.estado->'config', jsonb_build_object('impostores', 1, 'discussao', 120, 'total', 5));

  insert into impostor_sala (sala_id, fila, ptr) values (p_sala_id, array(select id from impostor_palavras order by random()), 0)
  on conflict (sala_id) do update set fila = excluded.fila, ptr = 0, impostores = '{}', base = null, palavra_impostor = null;
  delete from impostor_votos where sala_id = p_sala_id;

  update salas
    set status = 'em_andamento',
        estado = jsonb_build_object(
          'config', v_cfg, 'total', (v_cfg->>'total')::int, 'discussao', (v_cfg->>'discussao')::int, 'rodada', 0,
          'placar', (select jsonb_object_agg(user_id::text, 0) from sala_jogadores where sala_id = p_sala_id)),
        atualizada_em = now()
    where id = p_sala_id;
  perform impostor_abrir_rodada(p_sala_id, 1);
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_ir_discussao(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update salas
    set estado = estado || jsonb_build_object('fase', 'discussao', 'fim', to_jsonb(now() + make_interval(secs => (estado->>'discussao')::int))),
        atualizada_em = now()
    where id = p_sala_id;
end;
$$;

create or replace function impostor_ir_votacao(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update salas
    set estado = estado || jsonb_build_object('fase', 'votacao', 'fim', to_jsonb(now() + interval '60 seconds'), 'votaram', '[]'::jsonb),
        atualizada_em = now()
    where id = p_sala_id;
end;
$$;

-- Fecha a rodada: pontos, revelação de tudo (palavra, impostores, quem votou em quem).
-- impostores vencem: cada impostor +2. grupo vence: cada inocente +1. Quem votou num impostor leva +1 de bônus.
create or replace function impostor_fechar(p_sala_id uuid, p_venc text, p_chute jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_e jsonb;
  v_is impostor_sala%rowtype;
  v_placar jsonb;
  v_pontos jsonb := '{}'::jsonb;
  v_votos jsonb;
  v_cont jsonb;
  r record;
  v_d int;
begin
  select estado into v_e from salas where id = p_sala_id;
  select * into v_is from impostor_sala where sala_id = p_sala_id;
  v_placar := v_e->'placar';

  for r in select user_id from sala_jogadores where sala_id = p_sala_id loop
    v_d := 0;
    if r.user_id = any(v_is.impostores) then
      if p_venc = 'impostores' then v_d := 2; end if;
    else
      if p_venc = 'grupo' then v_d := 1; end if;
      if exists (select 1 from impostor_votos v where v.sala_id = p_sala_id and v.rodada = (v_e->>'rodada')::int and v.votante = r.user_id and v.alvo = any(v_is.impostores)) then
        v_d := v_d + 1;
      end if;
    end if;
    v_pontos := v_pontos || jsonb_build_object(r.user_id::text, v_d);
    v_placar := jsonb_set(v_placar, array[r.user_id::text], to_jsonb(coalesce((v_placar->>r.user_id::text)::int, 0) + v_d));
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('votante', votante, 'alvo', alvo)), '[]'::jsonb) into v_votos
    from impostor_votos where sala_id = p_sala_id and rodada = (v_e->>'rodada')::int;
  select coalesce(jsonb_object_agg(alvo::text, n), '{}'::jsonb) into v_cont
    from (select alvo, count(*) n from impostor_votos where sala_id = p_sala_id and rodada = (v_e->>'rodada')::int group by alvo) t;

  update salas
    set estado = v_e || jsonb_build_object(
          'fase', 'resultado', 'fim', to_jsonb(now() + interval '25 seconds'), 'placar', v_placar,
          'resultado', jsonb_build_object(
            'vencedor', p_venc, 'palavra_base', v_is.base, 'palavra_impostor', v_is.palavra_impostor,
            'impostores', to_jsonb(v_is.impostores), 'votos', v_votos, 'contagem', v_cont,
            'pego', v_e->'pego', 'chute', p_chute, 'pontos', v_pontos)),
        atualizada_em = now()
    where id = p_sala_id;
end;
$$;

create or replace function impostor_apurar(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_e jsonb;
  v_is impostor_sala%rowtype;
  v_top int;
  v_qtd_top int;
  v_alvo uuid;
begin
  select estado into v_e from salas where id = p_sala_id;
  select * into v_is from impostor_sala where sala_id = p_sala_id;
  select max(n) into v_top from (select count(*) n from impostor_votos where sala_id = p_sala_id and rodada = (v_e->>'rodada')::int group by alvo) t;
  if v_top is null then
    perform impostor_fechar(p_sala_id, 'impostores', null);
    return;
  end if;
  select count(*), max(alvo::text)::uuid into v_qtd_top, v_alvo
    from (select alvo, count(*) n from impostor_votos where sala_id = p_sala_id and rodada = (v_e->>'rodada')::int group by alvo having count(*) = v_top) t;
  if v_qtd_top = 1 and v_alvo = any(v_is.impostores) then
    -- pego: tem 30 s pra tentar adivinhar a palavra e virar o jogo
    update salas
      set estado = v_e || jsonb_build_object('fase', 'chute', 'pego', to_jsonb(v_alvo), 'fim', to_jsonb(now() + interval '30 seconds')),
          atualizada_em = now()
      where id = p_sala_id;
  else
    perform impostor_fechar(p_sala_id, 'impostores', null);
  end if;
end;
$$;

create or replace function impostor_proxima_rodada(p_sala_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_e jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  if (v_e->>'rodada')::int >= (v_e->>'total')::int then
    update salas set status = 'finalizado', estado = v_e || jsonb_build_object('fase', 'fim', 'fim', null), atualizada_em = now() where id = p_sala_id;
  else
    perform impostor_abrir_rodada(p_sala_id, (v_e->>'rodada')::int + 1);
  end if;
end;
$$;

create or replace function impostor_pronto(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_n int;
  v_p jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'em_andamento' or v_s.estado->>'fase' <> 'papel' then raise exception 'agora nao e hora disso'; end if;
  v_p := coalesce(v_s.estado->'prontos', '[]'::jsonb);
  if not (v_p ? v_uid::text) then
    v_p := v_p || to_jsonb(v_uid);
    update salas set estado = estado || jsonb_build_object('prontos', v_p), atualizada_em = now() where id = p_sala_id;
  end if;
  select count(*) into v_n from sala_jogadores where sala_id = p_sala_id;
  if jsonb_array_length(v_p) >= v_n then
    perform impostor_ir_discussao(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

-- "já deu, vamos votar": com mais da metade pedindo, a votação abre antes do tempo
create or replace function impostor_querer_votar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_n int;
  v_q jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'em_andamento' or v_s.estado->>'fase' <> 'discussao' then raise exception 'agora nao e hora disso'; end if;
  v_q := coalesce(v_s.estado->'quer_votar', '[]'::jsonb);
  if not (v_q ? v_uid::text) then
    v_q := v_q || to_jsonb(v_uid);
    update salas set estado = estado || jsonb_build_object('quer_votar', v_q), atualizada_em = now() where id = p_sala_id;
  end if;
  select count(*) into v_n from sala_jogadores where sala_id = p_sala_id;
  if jsonb_array_length(v_q) * 2 > v_n then
    perform impostor_ir_votacao(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_votar(p_sala_id uuid, p_alvo uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_n int;
  v_votaram jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'em_andamento' or v_s.estado->>'fase' <> 'votacao' then raise exception 'agora nao e hora de votar'; end if;
  if now() > (v_s.estado->>'fim')::timestamptz + interval '2 seconds' then raise exception 'o tempo acabou'; end if;
  if p_alvo = v_uid then raise exception 'voce nao pode votar em si mesmo'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = p_alvo) then raise exception 'esse jogador nao esta na sala'; end if;
  insert into impostor_votos (sala_id, rodada, votante, alvo) values (p_sala_id, (v_s.estado->>'rodada')::int, v_uid, p_alvo)
  on conflict (sala_id, rodada, votante) do update set alvo = excluded.alvo;
  v_votaram := coalesce(v_s.estado->'votaram', '[]'::jsonb);
  if not (v_votaram ? v_uid::text) then
    v_votaram := v_votaram || to_jsonb(v_uid);
  end if;
  update salas set estado = estado || jsonb_build_object('votaram', v_votaram), atualizada_em = now() where id = p_sala_id;
  select count(*) into v_n from sala_jogadores where sala_id = p_sala_id;
  if jsonb_array_length(v_votaram) >= v_n then
    perform impostor_apurar(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_chutar(p_sala_id uuid, p_texto text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_is impostor_sala%rowtype;
  v_ok boolean;
  v_txt text := left(trim(coalesce(p_texto, '')), 60);
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if v_s.status <> 'em_andamento' or v_s.estado->>'fase' <> 'chute' then raise exception 'agora nao e hora de chutar'; end if;
  if (v_s.estado->>'pego')::uuid is distinct from v_uid then raise exception 'so o impostor pego chuta a palavra'; end if;
  if now() > (v_s.estado->>'fim')::timestamptz + interval '2 seconds' then raise exception 'o tempo acabou'; end if;
  if v_txt = '' then raise exception 'digite um palpite'; end if;
  select * into v_is from impostor_sala where sala_id = p_sala_id;
  v_ok := respostas_confere(v_txt, v_is.base, '{}'::text[]);
  perform impostor_fechar(p_sala_id, case when v_ok then 'impostores' else 'grupo' end, jsonb_build_object('texto', v_txt, 'certo', v_ok));
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_avancar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
  v_e jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  v_e := v_s.estado;
  if v_s.status <> 'em_andamento' or v_e->>'fim' is null or now() < (v_e->>'fim')::timestamptz then
    return v_e;
  end if;
  case v_e->>'fase'
    when 'papel' then perform impostor_ir_discussao(p_sala_id);
    when 'discussao' then perform impostor_ir_votacao(p_sala_id);
    when 'votacao' then perform impostor_apurar(p_sala_id);
    when 'chute' then perform impostor_fechar(p_sala_id, 'grupo', jsonb_build_object('texto', null, 'certo', false));
    when 'resultado' then perform impostor_proxima_rodada(p_sala_id);
    else null;
  end case;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_proxima(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pula pra proxima rodada'; end if;
  if v_s.status = 'em_andamento' and v_s.estado->>'fase' = 'resultado' then
    perform impostor_proxima_rodada(p_sala_id);
  end if;
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function impostor_nova_partida(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'impostor' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'finalizado' then raise exception 'a partida ainda nao terminou'; end if;
  if v_s.host_id <> auth.uid() then
    if not sala_host_ausente(p_sala_id) then raise exception 'so o host comeca uma nova partida'; end if;
    update salas set host_id = auth.uid() where id = p_sala_id;
  end if;
  delete from impostor_votos where sala_id = p_sala_id;
  delete from impostor_privado where sala_id = p_sala_id;
  update salas set status = 'lobby', estado = jsonb_build_object('config', coalesce(v_s.estado->'config', jsonb_build_object('impostores', 1, 'discussao', 120, 'total', 5))), atualizada_em = now() where id = p_sala_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões (o default do Supabase libera tudo pra anon; aqui só o que o app chama, só pra quem fez login)
-- ---------------------------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as f, p.proname
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and (p.proname like 'palpite\_%' or p.proname like 'impostor\_%' or p.proname like 'sala\_%' or p.proname in ('criar_sala'))
  loop
    execute format('revoke execute on function %s from public, anon', r.f);
    execute format('grant execute on function %s to authenticated', r.f);
  end loop;
end $$;

-- internas: só as funções do jogo chamam
revoke execute on function palpite_abrir(uuid), palpite_resolver(uuid) from authenticated;
revoke execute on function impostor_abrir_rodada(uuid, int), impostor_ir_discussao(uuid), impostor_ir_votacao(uuid), impostor_fechar(uuid, text, jsonb),
  impostor_apurar(uuid), impostor_proxima_rodada(uuid) from authenticated;
revoke execute on function sala_max_jogadores(text) from authenticated;
