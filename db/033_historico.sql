-- Histórico de partidas concluídas. Esta migração é aditiva: os jogos continuam
-- funcionando mesmo quando ela ainda não foi aplicada.

create table if not exists historico_partidas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  partida_id uuid not null,
  jogo text not null check (jogo in ('manada', 'themind', 'pdf', 'respostas', 'hint', 'palpite', 'impostor', 'mimica', 'tabu')),
  resultado text not null check (resultado in ('vitoria', 'derrota', 'sem_vencedor')),
  pontos int,
  jogadores int not null,
  terminou_em timestamptz not null default now(),
  unique (partida_id, user_id)
);

create index if not exists historico_partidas_user_terminou_em_idx
  on historico_partidas (user_id, terminou_em desc);

alter table historico_partidas enable row level security;
drop policy if exists "historico proprio" on historico_partidas;
create policy "historico proprio" on historico_partidas for select using (user_id = auth.uid());
revoke all on table historico_partidas from public, anon, authenticated;
grant select on table historico_partidas to authenticated;

-- Nunca deixa um problema de histórico interferir com a conclusão de uma partida.
create or replace function registrar_historico_partida()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_partida uuid := gen_random_uuid();
  v_estado jsonb := new.estado;
  v_jogadores int;
  v_vencedor text;
  v_equipe text;
  v_pontos int;
  v_top int;
  v_tem_pontos boolean;
  r record;
begin
  if old.status <> 'em_andamento' or new.status <> 'finalizado' then
    return new;
  end if;

  -- Migrações de jogos podem chegar depois deste histórico. Nunca deixe uma
  -- sala ainda desconhecida impedir sua própria finalização.
  if new.jogo not in ('manada', 'themind', 'pdf', 'hint', 'respostas', 'palpite', 'impostor', 'mimica', 'tabu') then
    return new;
  end if;

  select count(*) into v_jogadores from sala_jogadores where sala_id = new.id;

  if new.jogo in ('manada', 'pdf') then
    v_vencedor := v_estado->>'vencedor';
    for r in
      select sj.user_id
      from sala_jogadores sj
      where sj.sala_id = new.id
        and exists (select 1 from auth.users u where u.id = sj.user_id)
    loop
      begin
        v_pontos := nullif(v_estado->'pontuacoes'->>r.user_id::text, '')::int;
        insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
        values (r.user_id, v_partida, new.jogo,
          case when v_vencedor is null then 'sem_vencedor'
               when v_vencedor = r.user_id::text then 'vitoria' else 'derrota' end,
          v_pontos, v_jogadores);
      exception when others then
        raise warning 'histórico da partida % não foi registrado para %: %', new.id, r.user_id, sqlerrm;
      end;
    end loop;

  elsif new.jogo = 'themind' then
    for r in
      select sj.user_id
      from sala_jogadores sj
      where sj.sala_id = new.id
        and exists (select 1 from auth.users u where u.id = sj.user_id)
    loop
      begin
        insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
        values (r.user_id, v_partida, new.jogo,
          case when v_estado->'vencedor' = 'true'::jsonb then 'vitoria'
               when v_estado->'vencedor' = 'false'::jsonb then 'derrota'
               else 'sem_vencedor' end,
          nullif(v_estado->>'rodada', '')::int, v_jogadores);
      exception when others then
        raise warning 'histórico da partida % não foi registrado para %: %', new.id, r.user_id, sqlerrm;
      end;
    end loop;

  elsif new.jogo = 'hint' then
    v_vencedor := v_estado->>'vencedor';
    for r in
      select sj.user_id,
        case when coalesce(v_estado->'equipes'->'azul', '[]'::jsonb) ? sj.user_id::text then 'azul'
             when coalesce(v_estado->'equipes'->'vermelha', '[]'::jsonb) ? sj.user_id::text then 'vermelha'
             else null end as equipe
      from sala_jogadores sj
      where sj.sala_id = new.id
        and exists (select 1 from auth.users u where u.id = sj.user_id)
    loop
      begin
        v_pontos := nullif(v_estado->'placar'->>r.equipe, '')::int;
        insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
        values (r.user_id, v_partida, new.jogo,
          case when v_vencedor is null or r.equipe is null then 'sem_vencedor'
               when v_vencedor = r.equipe then 'vitoria' else 'derrota' end,
          v_pontos, v_jogadores);
      exception when others then
        raise warning 'histórico da partida % não foi registrado para %: %', new.id, r.user_id, sqlerrm;
      end;
    end loop;

  elsif new.jogo in ('respostas', 'palpite', 'impostor', 'mimica', 'tabu') then
    -- Um placar malformado não pode impedir o registro dos demais jogadores.
    select coalesce(max(pontos), 0), coalesce(bool_or(pontos <> 0), false)
      into v_top, v_tem_pontos
      from (
        select case when value #>> '{}' ~ '^-?[0-9]+$' then (value #>> '{}')::int end as pontos
        from jsonb_each(case when jsonb_typeof(v_estado->'placar') = 'object' then v_estado->'placar' else '{}'::jsonb end)
      ) placar;
    for r in
      select sj.user_id
      from sala_jogadores sj
      where sj.sala_id = new.id
        and exists (select 1 from auth.users u where u.id = sj.user_id)
    loop
      begin
        v_pontos := coalesce(nullif(v_estado->'placar'->>r.user_id::text, '')::int, 0);
        insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
        values (r.user_id, v_partida, new.jogo,
          case when not v_tem_pontos then 'sem_vencedor'
               when v_pontos = v_top then 'vitoria' else 'derrota' end,
          v_pontos, v_jogadores);
      exception when others then
        raise warning 'histórico da partida % não foi registrado para %: %', new.id, r.user_id, sqlerrm;
      end;
    end loop;
  end if;

  return new;
exception when others then
  raise warning 'histórico da partida % não foi registrado: %', new.id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists salas_registrar_historico on salas;
create trigger salas_registrar_historico
after update on salas
for each row
when (old.status = 'em_andamento' and new.status = 'finalizado')
execute function registrar_historico_partida();

-- A exclusão preserva as salas antigas sem deixar o nome da pessoa nelas.
create or replace function excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_estado jsonb;
  v_resultado jsonb;
  v_historico jsonb;
  v_grupos jsonb;
  v_dados jsonb;
  v_mudou boolean;
  r record;
begin
  if v_uid is null then
    raise exception 'sessão obrigatória';
  end if;
  -- Alguns estados finais conservam nomes para exibir o resultado após a sala
  -- acabar. Troca-os antes de anonimizar a linha do elenco.
  for r in
    select sj.sala_id, sj.nome, s.jogo
    from sala_jogadores sj
    join salas s on s.id = sj.sala_id
    where sj.user_id = v_uid
  loop
    select estado into v_estado from salas where id = r.sala_id for update;
    if jsonb_typeof(v_estado) <> 'object' then
      continue;
    end if;
    v_mudou := false;
    if r.jogo = 'themind' and jsonb_typeof(v_estado->'historico') = 'array' then
      select coalesce(jsonb_agg(
        case when jsonb_typeof(item) = 'object' and item->>'nome' = r.nome then jsonb_set(item, '{nome}', to_jsonb('Jogador'::text)) else item end order by pos
      ), '[]'::jsonb)
      into v_historico
      from jsonb_array_elements(coalesce(v_estado->'historico', '[]'::jsonb)) with ordinality as h(item, pos);
      v_estado := jsonb_set(v_estado, '{historico}', v_historico);
      v_mudou := true;
    elsif r.jogo = 'manada' and jsonb_typeof(v_estado->'resultado_rodada') = 'object'
          and jsonb_typeof(v_estado->'resultado_rodada'->'grupos') = 'array' then
      v_resultado := v_estado->'resultado_rodada';
      select coalesce(jsonb_agg(
        case when jsonb_typeof(grupo) = 'object' and jsonb_typeof(grupo->'membros') = 'array' then jsonb_set(grupo, '{membros}', (
          select coalesce(jsonb_agg(
            case when jsonb_typeof(membro) = 'object' and membro->>'user_id' = v_uid::text then jsonb_set(membro, '{nome}', to_jsonb('Jogador'::text)) else membro end order by membro_pos
          ), '[]'::jsonb)
          from jsonb_array_elements(grupo->'membros') with ordinality as m(membro, membro_pos)
        )) else grupo end order by grupo_pos
      ), '[]'::jsonb)
      into v_grupos
      from jsonb_array_elements(v_resultado->'grupos') with ordinality as g(grupo, grupo_pos);
      v_resultado := jsonb_set(v_resultado, '{grupos}', v_grupos);
      v_estado := jsonb_set(v_estado, '{resultado_rodada}', v_resultado);
      v_mudou := true;
    elsif r.jogo = 'pdf' then
      -- pdf_iniciar_rodada grava resultado como JSON null; nunca trate escalar como objeto.
      if jsonb_typeof(v_estado->'resultado') = 'object' then
        v_resultado := v_estado->'resultado';
        if jsonb_typeof(v_resultado->'todas') = 'array' then
          select coalesce(jsonb_agg(
            case when jsonb_typeof(item) = 'object' and item->>'user_id' = v_uid::text then jsonb_set(item, '{nome}', to_jsonb('Jogador'::text)) else item end order by pos
          ), '[]'::jsonb)
          into v_historico
          from jsonb_array_elements(v_resultado->'todas') with ordinality as t(item, pos);
          v_resultado := jsonb_set(v_resultado, '{todas}', v_historico);
        end if;
        if v_resultado->>'vencedor_id' = v_uid::text then
          v_resultado := jsonb_set(v_resultado, '{vencedor_nome}', to_jsonb('Jogador'::text));
        end if;
        v_estado := jsonb_set(v_estado, '{resultado}', v_resultado);
        v_mudou := true;
      end if;
      if jsonb_typeof(v_estado->'preta') = 'object' and jsonb_typeof(v_estado->'preta'->'texto') = 'string' then
        v_estado := jsonb_set(v_estado, '{preta,texto}', to_jsonb(replace(v_estado->'preta'->>'texto', r.nome, 'Jogador')));
        v_mudou := true;
      end if;
    elsif r.jogo = 'draft' then
      select dados into v_dados from fd_torneio where sala_id = r.sala_id for update;
      if jsonb_typeof(v_dados) = 'object' and jsonb_typeof(v_dados->'times') = 'array' then
        select coalesce(jsonb_agg(
          case when jsonb_typeof(item) = 'object' and item->>'user_id' = v_uid::text then jsonb_set(item, '{nome}', to_jsonb('Jogador'::text)) else item end order by pos
        ), '[]'::jsonb)
        into v_historico
        from jsonb_array_elements(v_dados->'times') with ordinality as t(item, pos);
        update fd_torneio set dados = jsonb_set(v_dados, '{times}', v_historico), atualizado_em = now() where sala_id = r.sala_id;
      end if;
    end if;
    if v_mudou then
      update salas set estado = v_estado where id = r.sala_id;
    end if;
  end loop;
  update sala_jogadores set nome = 'Jogador' where user_id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

create or replace function limpar_historico_anonimo()
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int;
begin
  delete from historico_partidas h
  using auth.users u
  where u.id = h.user_id
    and u.is_anonymous
    and h.terminou_em < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end;
$$;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'limpar-historico-anonimo';
  perform cron.schedule('limpar-historico-anonimo', '23 4 * * *', 'select public.limpar_historico_anonimo()');
exception when others then
  raise notice 'pg_cron indisponível: %', sqlerrm;
end $$;

revoke all on function registrar_historico_partida() from public, anon, authenticated;
revoke all on function limpar_historico_anonimo() from public, anon, authenticated;
revoke all on function excluir_minha_conta() from public, anon;
grant execute on function excluir_minha_conta() to authenticated;
