-- 046: todo jogo vale para o competitivo. Liga Draft FC, Nitro Rumble, Brasil Party e Mar de Mentiras ao histórico
-- (o gatilho da 042 soma o ranking a partir dele). Rodar depois de 045. Pode rodar de novo sem estragar nada.

alter table historico_partidas drop constraint if exists historico_partidas_jogo_check;
alter table historico_partidas add constraint historico_partidas_jogo_check
  check (jogo in ('manada', 'themind', 'pdf', 'respostas', 'hint', 'palpite', 'impostor', 'mimica', 'tabu', 'nota',
                  'quemsoueu', 'papelitos', 'resistencia', 'draft', 'kart', 'party', 'mentira'));

-- ------------------------------------------------------------------ Draft FC: conta quando sai o campeão
create or replace function registrar_historico_draft() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_partida uuid := gen_random_uuid();
  v_campeao text := new.dados->>'campeaoId';
  v_jogadores int;
  r record;
begin
  select count(*) into v_jogadores from sala_jogadores where sala_id = new.sala_id;
  perform set_config('jogorole.sala', new.sala_id::text, true);
  for r in
    select sj.user_id, t->>'id' as time_id
    from jsonb_array_elements(new.dados->'times') t
    join sala_jogadores sj on sj.sala_id = new.sala_id and sj.user_id::text = t->>'user_id'
    where exists (select 1 from auth.users u where u.id = sj.user_id)
  loop
    insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
    values (r.user_id, v_partida, 'draft', case when r.time_id = v_campeao then 'vitoria' else 'derrota' end, null, v_jogadores);
  end loop;
  return new;
exception when others then
  -- o histórico nunca derruba o campeonato
  raise warning 'histórico do draft % não registrado: %', new.sala_id, sqlerrm;
  return new;
end;
$$;

drop trigger if exists draft_registrar_historico on fd_torneio;
create trigger draft_registrar_historico
after update on fd_torneio
for each row
when (old.dados->>'campeaoId' is null and new.dados->>'campeaoId' is not null)
execute function registrar_historico_draft();

-- ------------------------------------------------------------------ Jogos comandados pela TV (sem sala no banco)
-- A tela que comanda abre a partida, cada celular se inscreve com a própria sessão e só quem abriu encerra.
create table if not exists partidas_locais (
  id uuid primary key default gen_random_uuid(),
  jogo text not null check (jogo in ('kart', 'party', 'mentira')),
  criada_por uuid not null,
  criada_em timestamptz not null default now(),
  encerrada_em timestamptz
);
create table if not exists partidas_locais_inscritos (
  partida_id uuid not null references partidas_locais (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  chave text not null,
  nome text not null,
  primary key (partida_id, user_id),
  unique (partida_id, chave)
);
alter table partidas_locais enable row level security;
alter table partidas_locais_inscritos enable row level security;
revoke all on partidas_locais, partidas_locais_inscritos from public, anon, authenticated;

create or replace function abrir_partida_local(p_jogo text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'sessao ausente'; end if;
  if (select count(*) from partidas_locais where criada_por = auth.uid() and criada_em > now() - interval '1 hour') >= 30 then
    raise exception 'partidas demais em pouco tempo';
  end if;
  delete from partidas_locais where criada_em < now() - interval '2 days';
  insert into partidas_locais (jogo, criada_por) values (p_jogo, auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function entrar_partida_local(p_partida uuid, p_chave text, p_nome text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'sessao ausente'; end if;
  if coalesce(length(p_chave), 0) not between 1 and 64 then raise exception 'chave invalida'; end if;
  if not exists (select 1 from partidas_locais where id = p_partida and encerrada_em is null and criada_em > now() - interval '6 hours') then
    return;
  end if;
  insert into partidas_locais_inscritos (partida_id, user_id, chave, nome)
  values (p_partida, auth.uid(), p_chave, left(coalesce(nullif(trim(p_nome), ''), 'Jogador'), 24))
  on conflict do nothing;
end;
$$;

-- p_resultados: {"<chave>": {"resultado": "vitoria"|"derrota", "pontos": 10}}
create or replace function encerrar_partida_local(p_partida uuid, p_resultados jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v partidas_locais%rowtype;
  v_jogadores int;
  r record;
begin
  select * into v from partidas_locais where id = p_partida for update;
  if not found or v.criada_por <> auth.uid() or v.encerrada_em is not null then return; end if;
  -- partida de menos de um minuto não é partida
  if now() - v.criada_em < interval '60 seconds' then return; end if;
  update partidas_locais set encerrada_em = now() where id = p_partida;

  select count(*) into v_jogadores from partidas_locais_inscritos where partida_id = p_partida and p_resultados ? chave;
  perform set_config('jogorole.sala', '', true);
  for r in
    select user_id, nome, p_resultados->chave as res from partidas_locais_inscritos
    where partida_id = p_partida and p_resultados ? chave
  loop
    insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
    values (r.user_id, p_partida, v.jogo,
            case when r.res->>'resultado' in ('vitoria', 'derrota') then r.res->>'resultado' else 'sem_vencedor' end,
            case when r.res->>'pontos' ~ '^-?[0-9]{1,6}$' then (r.res->>'pontos')::int end, v_jogadores);
    -- quem nunca jogou em sala não tem apelido gravado: usa o desta partida
    update ranking_jogadores set nome = r.nome where user_id = r.user_id and nome = 'Jogador';
  end loop;
  update historico_confrontos c set outro_nome = i.nome
  from partidas_locais_inscritos i where i.partida_id = p_partida and i.user_id = c.outro_id and c.outro_nome = 'Jogador';
end;
$$;

revoke all on function registrar_historico_draft() from public, anon, authenticated;
revoke all on function abrir_partida_local(text) from public, anon;
revoke all on function entrar_partida_local(uuid, text, text) from public, anon;
revoke all on function encerrar_partida_local(uuid, jsonb) from public, anon;
grant execute on function abrir_partida_local(text) to authenticated;
grant execute on function entrar_partida_local(uuid, text, text) to authenticated;
grant execute on function encerrar_partida_local(uuid, jsonb) to authenticated;
