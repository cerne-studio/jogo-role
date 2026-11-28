-- Correções da revisão de 28/11/2026 (segurança, sala, limites). Rode depois de db/028_seed_hint.sql.
--  1. anon (sem login) não executa mais nenhuma função de jogo (antes dava pra iniciar/avançar sala alheia)
--  2. funções internas (gerar_codigo_sala, normalizar_resposta) fechadas pro cliente
--  3. leitura de salas/sala_jogadores/fd_escolhas só pra quem é da sala (antes: qualquer um listava todas as salas)
--  4. entrar_sala: nome até 24 letras, limite de jogadores por jogo, expulsos não voltam, atividade da sala atualizada
--  5. sair_sala (lobby) e expulsar_jogador (host) — antes sair não tirava ninguém da sala
--  6. confirmar_resposta / usar_shuriken: só quem é da sala
--  7. hint_desenhar: u/c não aceitam campos extras
--  8. fd_torneio_publicar: só o host e com tamanho limitado
--  9. limpeza de salas paradas há 2 dias (pg_cron, se disponível)

-- ---------------------------------------------------------------------------------------------
-- 3. quem é da sala (helper usado nas policies; security definer evita recursão de RLS)
-- ---------------------------------------------------------------------------------------------
create or replace function eh_membro(p_sala uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from sala_jogadores where sala_id = p_sala and user_id = auth.uid())
$$;

drop policy if exists "sala publica" on salas;
drop policy if exists "sala dos membros" on salas;
create policy "sala dos membros" on salas for select using (host_id = auth.uid() or eh_membro(id));

drop policy if exists "roster publico" on sala_jogadores;
drop policy if exists "roster dos membros" on sala_jogadores;
create policy "roster dos membros" on sala_jogadores for select using (eh_membro(sala_id));

drop policy if exists "escolhas publicas draft" on fd_escolhas;
drop policy if exists "escolhas dos membros" on fd_escolhas;
create policy "escolhas dos membros" on fd_escolhas for select using (eh_membro(sala_id));

-- ---------------------------------------------------------------------------------------------
-- 4/5. entrar, sair, expulsar
-- ---------------------------------------------------------------------------------------------
create table if not exists sala_expulsos (
  sala_id uuid not null references salas(id) on delete cascade,
  user_id uuid not null,
  primary key (sala_id, user_id)
);
alter table sala_expulsos enable row level security;

-- nomes novos só até 24 caracteres (linhas antigas ficam como estão)
do $$
begin
  alter table sala_jogadores add constraint sala_jogadores_nome_curto check (char_length(nome) between 1 and 24) not valid;
exception when duplicate_object then null;
end $$;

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
    else 20 end
$$;

create or replace function entrar_sala(p_codigo text, p_nome text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala salas%rowtype;
  v_nome text := trim(coalesce(p_nome, ''));
  v_nome_existe boolean;
  v_ja_na_sala boolean;
begin
  if v_uid is null then
    raise exception 'sessao anonima ausente';
  end if;
  if v_nome = '' then
    raise exception 'nome obrigatorio';
  end if;
  if char_length(v_nome) > 24 then
    raise exception 'nome muito longo (maximo 24 letras)';
  end if;

  select * into v_sala from salas where codigo = p_codigo for update;
  if not found then
    raise exception 'sala nao encontrada';
  end if;
  if exists (select 1 from sala_expulsos where sala_id = v_sala.id and user_id = v_uid) then
    raise exception 'voce foi removido dessa sala';
  end if;

  select exists(select 1 from sala_jogadores where sala_id = v_sala.id and user_id = v_uid) into v_ja_na_sala;

  if v_sala.status <> 'lobby' and not v_ja_na_sala then
    raise exception 'essa partida ja comecou';
  end if;

  if not v_ja_na_sala
     and (select count(*) from sala_jogadores where sala_id = v_sala.id) >= sala_max_jogadores(v_sala.jogo) then
    raise exception 'sala cheia (maximo de % jogadores)', sala_max_jogadores(v_sala.jogo);
  end if;

  select exists(
    select 1 from sala_jogadores
    where sala_id = v_sala.id and lower(nome) = lower(v_nome) and user_id <> v_uid
  ) into v_nome_existe;
  if v_nome_existe then
    raise exception 'ja existe alguem com esse nome nessa sala';
  end if;

  insert into sala_jogadores (sala_id, user_id, nome)
  values (v_sala.id, v_uid, v_nome)
  on conflict (sala_id, user_id) do update set nome = excluded.nome;

  update salas set atualizada_em = now() where id = v_sala.id;

  return jsonb_build_object('sala_id', v_sala.id, 'codigo', v_sala.codigo, 'jogo', v_sala.jogo, 'host_id', v_sala.host_id);
end;
$$;

-- Sai da sala. No lobby tira o jogador de verdade (e passa o comando ou apaga a sala vazia); com a partida
-- rolando só devolve ok (quem fecha o app volta com o mesmo código, os jogos tratam o ausente).
create or replace function sair_sala(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala salas%rowtype;
  v_novo uuid;
begin
  if v_uid is null then
    raise exception 'sessao anonima ausente';
  end if;
  select * into v_sala from salas where id = p_sala_id for update;
  if not found then
    return jsonb_build_object('ok', true);
  end if;
  if v_sala.status <> 'lobby' then
    return jsonb_build_object('ok', true, 'removido', false);
  end if;

  delete from sala_jogadores where sala_id = p_sala_id and user_id = v_uid;
  select user_id into v_novo from sala_jogadores where sala_id = p_sala_id order by entrou_em limit 1;
  if v_novo is null then
    delete from salas where id = p_sala_id;
  elsif v_sala.host_id = v_uid then
    update salas set host_id = v_novo, atualizada_em = now() where id = p_sala_id;
  else
    update salas set atualizada_em = now() where id = p_sala_id;
  end if;
  return jsonb_build_object('ok', true, 'removido', true);
end;
$$;

create or replace function expulsar_jogador(p_sala_id uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala salas%rowtype;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found then
    raise exception 'sala nao encontrada';
  end if;
  if v_sala.host_id is distinct from v_uid then
    raise exception 'so o host expulsa jogadores';
  end if;
  if p_user = v_uid then
    raise exception 'voce nao pode se expulsar';
  end if;
  if v_sala.status <> 'lobby' then
    raise exception 'so da pra expulsar no lobby';
  end if;
  delete from sala_jogadores where sala_id = p_sala_id and user_id = p_user;
  insert into sala_expulsos (sala_id, user_id) values (p_sala_id, p_user) on conflict do nothing;
  update salas set atualizada_em = now() where id = p_sala_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. só quem é da sala age (Manada: confirmar_resposta · The Mind: usar_shuriken)
-- ---------------------------------------------------------------------------------------------
create or replace function confirmar_resposta(p_sala_id uuid, p_texto text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala salas%rowtype;
  v_rodada int;
  v_normalizada text;
  v_total_jogadores int;
  v_confirmados int;
  v_resultado jsonb;
  v_novo_status text;
begin
  if v_uid is null then
    raise exception 'sessao anonima ausente';
  end if;
  if coalesce(trim(p_texto), '') = '' then
    raise exception 'resposta nao pode ser vazia';
  end if;

  select * into v_sala from salas where id = p_sala_id for update;
  if not found then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if v_sala.status <> 'em_andamento' then
    raise exception 'partida nao esta em andamento';
  end if;
  if coalesce((v_sala.estado->>'revelado')::boolean, false) then
    raise exception 'a rodada atual ja foi revelada';
  end if;

  v_rodada := (v_sala.estado->>'rodada')::int;
  v_normalizada := normalizar_resposta(left(p_texto, 200));

  insert into manada_respostas (sala_id, rodada, user_id, resposta_texto, resposta_normalizada, confirmada)
  values (p_sala_id, v_rodada, v_uid, left(trim(p_texto), 200), v_normalizada, true)
  on conflict (sala_id, rodada, user_id)
  do update set resposta_texto = excluded.resposta_texto,
                resposta_normalizada = excluded.resposta_normalizada,
                confirmada = true;

  select count(*) into v_total_jogadores from sala_jogadores where sala_id = p_sala_id;
  select count(*) into v_confirmados from manada_respostas
    where sala_id = p_sala_id and rodada = v_rodada and confirmada;

  if v_confirmados >= v_total_jogadores then
    v_resultado := calcular_resultado_manada(p_sala_id, v_rodada);
    v_novo_status := case when v_resultado->>'vencedor' is not null then 'finalizado' else v_sala.status end;

    update salas
      set status = v_novo_status,
          estado = estado || jsonb_build_object(
            'jogadores_confirmados', v_confirmados,
            'total_jogadores', v_total_jogadores,
            'revelado', true,
            'resultado_rodada', v_resultado->'resultado_rodada',
            'pontuacoes', v_resultado->'pontuacoes',
            'vaca_rosa', v_resultado->'vaca_rosa',
            'vencedor', v_resultado->'vencedor'
          ),
          atualizada_em = now()
      where id = p_sala_id;
  else
    update salas
      set estado = estado || jsonb_build_object(
            'jogadores_confirmados', v_confirmados,
            'total_jogadores', v_total_jogadores
          ),
          atualizada_em = now()
      where id = p_sala_id;
  end if;

  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function usar_shuriken(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sala salas%rowtype;
  v_rodada int;
  v_shurikens int;
  v_registro record;
  v_menor int;
  v_historico jsonb;
  v_cartas_restantes jsonb;
  v_todas_vazias boolean;
begin
  if v_uid is null then
    raise exception 'sessao anonima ausente';
  end if;

  select * into v_sala from salas where id = p_sala_id for update;
  if not found then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if v_sala.status <> 'em_andamento' then
    raise exception 'partida nao esta em andamento';
  end if;

  v_shurikens := (v_sala.estado->>'shurikens')::int;
  if v_shurikens <= 0 then
    raise exception 'nao ha mais shurikens';
  end if;

  v_rodada := (v_sala.estado->>'rodada')::int;
  v_historico := coalesce(v_sala.estado->'historico', '[]'::jsonb);

  for v_registro in
    select tm.user_id, tm.cartas, sj.nome
    from themind_maos tm
    join sala_jogadores sj on sj.sala_id = tm.sala_id and sj.user_id = tm.user_id
    where tm.sala_id = p_sala_id and tm.rodada = v_rodada and array_length(tm.cartas, 1) > 0
  loop
    select min(c) into v_menor from unnest(v_registro.cartas) as c;
    update themind_maos set cartas = array_remove(cartas, v_menor)
      where sala_id = p_sala_id and rodada = v_rodada and user_id = v_registro.user_id;
    v_historico := v_historico || jsonb_build_object('valor', v_menor, 'nome', v_registro.nome, 'tipo', 'shuriken');
  end loop;

  select jsonb_object_agg(user_id::text, coalesce(array_length(cartas, 1), 0))
    into v_cartas_restantes
  from themind_maos
  where sala_id = p_sala_id and rodada = v_rodada;

  select not exists(
    select 1 from themind_maos
    where sala_id = p_sala_id and rodada = v_rodada and array_length(cartas, 1) > 0
  ) into v_todas_vazias;

  if v_todas_vazias then
    if v_rodada >= 7 then
      update salas set status = 'finalizado',
        estado = estado || jsonb_build_object(
          'shurikens', v_shurikens - 1, 'historico', v_historico,
          'cartas_restantes', v_cartas_restantes, 'vencedor', true
        ),
        atualizada_em = now()
        where id = p_sala_id;
      return (select estado from salas where id = p_sala_id);
    end if;

    perform distribuir_rodada_themind(p_sala_id, v_rodada + 1);
    select jsonb_object_agg(user_id::text, v_rodada + 1) into v_cartas_restantes
      from sala_jogadores where sala_id = p_sala_id;

    update salas set estado = jsonb_build_object(
        'rodada', v_rodada + 1,
        'vidas', (v_sala.estado->>'vidas')::int + 1,
        'shurikens', v_shurikens - 1,
        'cartas_restantes', v_cartas_restantes,
        'historico', '[]'::jsonb,
        'vencedor', null
      ),
      atualizada_em = now()
      where id = p_sala_id;
    return (select estado from salas where id = p_sala_id);
  end if;

  update salas set estado = estado || jsonb_build_object(
      'shurikens', v_shurikens - 1, 'historico', v_historico, 'cartas_restantes', v_cartas_restantes
    ),
    atualizada_em = now()
    where id = p_sala_id;

  return (select estado from salas where id = p_sala_id);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. hint_desenhar: operações u/c não aceitam campos extras (era um jeito de entupir o quadro)
-- ---------------------------------------------------------------------------------------------
create or replace function hint_desenhar(p_sala_id uuid, p_ops jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_e jsonb;
  op jsonb;
  pt jsonb;
begin
  select * into v_s from salas where id = p_sala_id;
  if not found or v_s.jogo <> 'hint' then
    raise exception 'sala nao encontrada';
  end if;
  v_e := v_s.estado;
  if v_s.status <> 'em_andamento' or v_e->>'fase' <> 'jogando' then
    raise exception 'o quadro esta fechado';
  end if;
  if (v_e->>'responsavel')::uuid <> v_uid then
    raise exception 'so o responsavel desenha';
  end if;
  if v_e->'carta'->>'modalidade' <> 'desenhar' then
    raise exception 'essa carta nao e de desenhar';
  end if;
  if now() > (v_e->>'fim')::timestamptz + interval '2 seconds' then
    raise exception 'o tempo acabou';
  end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) < 1 or jsonb_array_length(p_ops) > 60 then
    raise exception 'lote de desenho invalido';
  end if;
  if (select count(*) from hint_tracos where sala_id = p_sala_id and turno = (v_e->>'turno')::int) > 4000 then
    raise exception 'o quadro encheu, limpe e continue';
  end if;

  for op in select x from jsonb_array_elements(p_ops) x loop
    if jsonb_typeof(op) <> 'object' or op->>'t' not in ('s', 'u', 'c') then
      raise exception 'operacao de desenho invalida';
    end if;
    if op->>'t' in ('u', 'c') then
      if op <> jsonb_build_object('t', op->>'t') then
        raise exception 'operacao de desenho invalida';
      end if;
    else
      if jsonb_typeof(op->'p') <> 'array' or jsonb_array_length(op->'p') > 150 or length(op::text) > 6000 then
        raise exception 'traco invalido';
      end if;
      for pt in select y from jsonb_array_elements(op->'p') y loop
        if jsonb_typeof(pt) <> 'array' or jsonb_array_length(pt) <> 2
           or (pt->>0)::numeric not between -0.05 and 1.05 or (pt->>1)::numeric not between -0.05 and 1.05 then
          raise exception 'ponto fora do quadro';
        end if;
      end loop;
    end if;
  end loop;

  insert into hint_tracos (sala_id, turno, ops) values (p_sala_id, (v_e->>'turno')::int, p_ops);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Draft: só o host publica o resultado do campeonato, com tamanho limitado
-- ---------------------------------------------------------------------------------------------
create or replace function fd_torneio_publicar(p_sala_id uuid, p_versao int, p_dados jsonb, p_partidas jsonb, p_ativos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
  v_atual int;
  v_jogo text;
begin
  select * into v_sala from salas where id = p_sala_id for update;
  if not found or v_sala.jogo <> 'draft' then
    raise exception 'sala nao encontrada';
  end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then
    raise exception 'voce nao esta nessa sala';
  end if;
  if pg_column_size(p_dados) > 400000 or pg_column_size(p_partidas) > 1500000 or pg_column_size(coalesce(p_ativos, '[]'::jsonb)) > 20000 then
    raise exception 'dados do campeonato grandes demais';
  end if;
  select versao into v_atual from fd_torneio where sala_id = p_sala_id;
  if v_atual is null or v_atual <> p_versao then
    return jsonb_build_object('ok', false, 'motivo', 'desatualizado');
  end if;

  update fd_torneio set dados = p_dados, versao = v_atual + 1, atualizado_em = now() where sala_id = p_sala_id;
  for v_jogo in select jsonb_object_keys(coalesce(p_partidas, '{}'::jsonb)) loop
    insert into fd_partidas (sala_id, jogo_id, sim) values (p_sala_id, v_jogo, p_partidas->v_jogo)
    on conflict (sala_id, jogo_id) do update set sim = excluded.sim;
  end loop;

  perform fd_publicar(p_sala_id, jsonb_build_object(
    'torneio_v', v_atual + 1, 'prontos', '[]'::jsonb, 'ativos', coalesce(p_ativos, '[]'::jsonb), 'liberado', false, 'etapa_desde', now()));
  return jsonb_build_object('ok', true, 'versao', v_atual + 1);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. limpeza: sala parada há 2 dias some (cascata apaga jogadores e dados da partida)
-- ---------------------------------------------------------------------------------------------
create or replace function limpar_salas_antigas()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  delete from salas where atualizada_em < now() - interval '2 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('limpar-salas-antigas', '17 4 * * *', 'select public.limpar_salas_antigas()');
exception when others then
  raise notice 'pg_cron indisponivel: %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 1/2. permissões: nada de função de jogo pra quem não fez login; internas fechadas
-- ---------------------------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as f, has_function_privilege('authenticated', p.oid, 'execute') as auth_antes
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon', r.f);
    if r.auth_antes then
      execute format('grant execute on function %s to authenticated', r.f);
    end if;
  end loop;
end $$;

revoke execute on function gerar_codigo_sala() from authenticated;
revoke execute on function normalizar_resposta(text) from authenticated;
revoke execute on function limpar_salas_antigas() from authenticated;
revoke execute on function sala_max_jogadores(text) from authenticated;
grant execute on function eh_membro(uuid) to authenticated;
grant execute on function sair_sala(uuid) to authenticated;
grant execute on function expulsar_jogador(uuid, uuid) to authenticated;
grant execute on function entrar_sala(text, text) to authenticated;
grant execute on function confirmar_resposta(uuid, text) to authenticated;
grant execute on function usar_shuriken(uuid) to authenticated;
grant execute on function hint_desenhar(uuid, jsonb) to authenticated;
grant execute on function fd_torneio_publicar(uuid, int, jsonb, jsonb, jsonb) to authenticated;
