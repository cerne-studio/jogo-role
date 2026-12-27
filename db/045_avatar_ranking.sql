-- Avatar do jogador no ranking geral.
-- Tabela separada de ranking_jogadores: escolher avatar não cria linha no ranking.
-- Os pontos de cada avatar espelham src/lib/avatares.js (há teste que compara os dois).

create table if not exists public.avatar_jogadores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  avatar text not null
);
alter table public.avatar_jogadores enable row level security;
revoke all on table public.avatar_jogadores from public, anon, authenticated;

create or replace function public.definir_avatar(p_avatar text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_custo int;
begin
  if v_uid is null or not exists (
    select 1 from auth.users u where u.id = v_uid and not coalesce(u.is_anonymous, false)
  ) then
    raise exception 'conta necessaria' using errcode = '42501';
  end if;

  select c.pts into v_custo from (values
    ('gamer', 0), ('black', 0), ('mecha', 0), ('bone', 0),
    ('espiao', 15), ('ovelha', 25), ('mimico', 40), ('astronauta', 60),
    ('ninja', 80), ('bruxa', 100), ('robo', 150), ('raposa', 200),
    ('dragao', 250), ('rainha', 350), ('fenix', 500), ('lenda', 750)
  ) as c(id, pts) where c.id = p_avatar;

  if v_custo is null then
    raise exception 'avatar invalido' using errcode = '22023';
  end if;
  if v_custo > coalesce((select r.pontos from ranking_jogadores r where r.user_id = v_uid), 0) then
    raise exception 'avatar bloqueado' using errcode = '22023';
  end if;

  insert into avatar_jogadores (user_id, avatar) values (v_uid, p_avatar)
  on conflict (user_id) do update set avatar = excluded.avatar;
end;
$$;
revoke all on function public.definir_avatar(text) from public, anon;
grant execute on function public.definir_avatar(text) to authenticated;

-- Mesma ordem e mesmo corte (50 + você) de 042; só ganha a chave avatar.
create or replace function public.ranking_geral()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with ordem as (
    select row_number() over (order by r.pontos desc, r.vitorias desc, r.partidas, r.nome, r.user_id) as posicao,
           r.nome, r.pontos, r.vitorias, r.partidas, coalesce(r.user_id = auth.uid(), false) as eu, a.avatar
    from ranking_jogadores r
    left join avatar_jogadores a on a.user_id = r.user_id
  )
  select coalesce(jsonb_agg(to_jsonb(ordem) order by posicao), '[]'::jsonb)
  from ordem where posicao <= 50 or eu;
$$;
