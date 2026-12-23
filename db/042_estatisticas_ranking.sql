-- 042: estatísticas entre jogadores (freguês, carrasco, duplas) e ranking geral.
-- Rodar depois de 041.
--
-- Contadores próprios, atualizados a cada linha nova do histórico: a limpeza do
-- histórico sem conta (30 dias) não diminui os números de quem tem conta.
-- Começam zerados: partidas anteriores a esta migração não contam.

create table if not exists historico_confrontos (
  user_id         uuid not null references auth.users (id) on delete cascade,
  outro_id        uuid not null references auth.users (id) on delete cascade,
  outro_nome      text not null,
  vitorias        int not null default 0,  -- vezes em que ganhei dessa pessoa
  derrotas        int not null default 0,  -- vezes em que ela ganhou de mim
  juntos_vitorias int not null default 0,
  juntos_derrotas int not null default 0,
  atualizado_em   timestamptz not null default now(),
  primary key (user_id, outro_id)
);
create index if not exists historico_confrontos_outro on historico_confrontos (outro_id);

-- só quem tem conta. 1 ponto por partida, +3 por vitória, até 30 partidas por dia.
create table if not exists ranking_jogadores (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  nome     text not null,
  pontos   int not null default 0,
  vitorias int not null default 0,
  partidas int not null default 0
);

-- Sem policy: ninguém lê direto; só pelas funções abaixo, que não devolvem uids.
alter table historico_confrontos enable row level security;
alter table ranking_jogadores enable row level security;
revoke all on historico_confrontos, ranking_jogadores from public, anon, authenticated;

-- ordem de entrada das linhas: num insert de várias linhas o gatilho já enxerga todas
alter table historico_partidas add column if not exists seq bigint generated always as identity;

create or replace function somar_estatisticas() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o record;
  v_nome text;
  v_outro_nome text;
  -- preenchida pelos gatilhos da 039/041; nula em insert direto
  v_sala uuid := nullif(current_setting('jogorole.sala', true), '')::uuid;
  -- só nestes jogos "mesmo resultado" quer dizer "mesmo time"
  v_em_time boolean := new.jogo in ('hint', 'papelitos', 'resistencia');
  v_venci int;
  v_perdi int;
  v_junto_v int;
  v_junto_d int;
begin
  if new.jogadores < 2 then return new; end if;

  -- partida abortada (gente saiu) não vale ponto nem confronto
  if exists (select 1 from salas s where s.id = v_sala
             and s.estado->>'aviso' like any (array['Ficaram menos de %', 'Os times ficaram sem %', 'Poucos papelitos%'])) then
    return new;
  end if;

  -- uma soma por vez: sem isso, duas salas com as mesmas pessoas podem travar uma à outra
  perform pg_advisory_xact_lock(hashtext('somar_estatisticas'));

  -- apelido usado na sala da partida; se já saiu dela, o da sala mais recente
  select nome into v_nome from sala_jogadores where user_id = new.user_id
  order by (sala_id = v_sala) desc nulls last, entrou_em desc limit 1;

  begin
    -- teto de 30 partidas pontuadas por dia: limita quem inventa partida para subir no ranking
    if exists (select 1 from auth.users u where u.id = new.user_id and not coalesce(u.is_anonymous, false))
       and (select count(*) from historico_partidas h
            where h.user_id = new.user_id and h.jogadores >= 2 and h.terminou_em > now() - interval '24 hours') <= 30 then
      insert into ranking_jogadores as r (user_id, nome, pontos, vitorias, partidas)
      values (new.user_id, coalesce(v_nome, 'Jogador'),
              case when new.resultado = 'vitoria' then 4 else 1 end,
              case when new.resultado = 'vitoria' then 1 else 0 end, 1)
      on conflict (user_id) do update set
        nome = coalesce(v_nome, r.nome),
        pontos = r.pontos + excluded.pontos,
        vitorias = r.vitorias + excluded.vitorias,
        partidas = r.partidas + 1;
    end if;
  exception when others then
    -- estatística nunca derruba o histórico nem o fim da partida
    raise warning 'ranking da partida % não somado: %', new.partida_id, sqlerrm;
  end;

  -- themind é todo mundo junto contra o jogo: não há rival nem dupla
  if new.jogo = 'themind' or new.resultado = 'sem_vencedor' then return new; end if;

  begin
    -- cada par é contado uma vez: quando a segunda linha dos dois entra
    for o in
      select h.user_id, h.resultado from historico_partidas h
      where h.partida_id = new.partida_id and h.user_id <> new.user_id and h.seq < new.seq and h.resultado <> 'sem_vencedor'
      order by h.user_id
    loop
      v_venci := (new.resultado = 'vitoria' and o.resultado = 'derrota')::int;
      v_perdi := (new.resultado = 'derrota' and o.resultado = 'vitoria')::int;
      v_junto_v := (v_em_time and new.resultado = 'vitoria' and o.resultado = 'vitoria')::int;
      v_junto_d := (v_em_time and new.resultado = 'derrota' and o.resultado = 'derrota')::int;
      continue when v_venci + v_perdi + v_junto_v + v_junto_d = 0;

      select nome into v_outro_nome from sala_jogadores where user_id = o.user_id
      order by (sala_id = v_sala) desc nulls last, entrou_em desc limit 1;

      insert into historico_confrontos as c
        (user_id, outro_id, outro_nome, vitorias, derrotas, juntos_vitorias, juntos_derrotas)
      values (new.user_id, o.user_id, coalesce(v_outro_nome, 'Jogador'), v_venci, v_perdi, v_junto_v, v_junto_d)
      on conflict (user_id, outro_id) do update set
        outro_nome = coalesce(v_outro_nome, c.outro_nome),
        vitorias = c.vitorias + excluded.vitorias,
        derrotas = c.derrotas + excluded.derrotas,
        juntos_vitorias = c.juntos_vitorias + excluded.juntos_vitorias,
        juntos_derrotas = c.juntos_derrotas + excluded.juntos_derrotas,
        atualizado_em = now();

      -- o mesmo confronto visto pela outra pessoa
      insert into historico_confrontos as c
        (user_id, outro_id, outro_nome, vitorias, derrotas, juntos_vitorias, juntos_derrotas)
      values (o.user_id, new.user_id, coalesce(v_nome, 'Jogador'), v_perdi, v_venci, v_junto_v, v_junto_d)
      on conflict (user_id, outro_id) do update set
        outro_nome = coalesce(v_nome, c.outro_nome),
        vitorias = c.vitorias + excluded.vitorias,
        derrotas = c.derrotas + excluded.derrotas,
        juntos_vitorias = c.juntos_vitorias + excluded.juntos_vitorias,
        juntos_derrotas = c.juntos_derrotas + excluded.juntos_derrotas,
        atualizado_em = now();
    end loop;
  exception when others then
    raise warning 'confrontos da partida % não somados: %', new.partida_id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists historico_somar_estatisticas on historico_partidas;
create trigger historico_somar_estatisticas
after insert on historico_partidas
for each row execute function somar_estatisticas();

create or replace function minhas_estatisticas() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'fregues', (select jsonb_build_object('nome', outro_nome, 'vezes', vitorias)
                from historico_confrontos where user_id = auth.uid() and vitorias > 0
                order by vitorias desc, derrotas, outro_nome, outro_id limit 1),
    'carrasco', (select jsonb_build_object('nome', outro_nome, 'vezes', derrotas)
                 from historico_confrontos where user_id = auth.uid() and derrotas > 0
                 order by derrotas desc, vitorias, outro_nome, outro_id limit 1),
    'dupla_favorita', (select jsonb_build_object('nome', outro_nome, 'vezes', juntos_vitorias + juntos_derrotas)
                       from historico_confrontos where user_id = auth.uid() and juntos_vitorias + juntos_derrotas > 0
                       order by juntos_vitorias + juntos_derrotas desc, juntos_vitorias desc, outro_nome, outro_id limit 1),
    'dupla_vencedora', (select jsonb_build_object('nome', outro_nome, 'vezes', juntos_vitorias)
                        from historico_confrontos where user_id = auth.uid() and juntos_vitorias > 0
                        order by juntos_vitorias desc, juntos_derrotas, outro_nome, outro_id limit 1)
  );
$$;

-- 50 primeiros, e a própria posição mesmo fora deles.
create or replace function ranking_geral() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with ordem as (
    select row_number() over (order by pontos desc, vitorias desc, partidas, nome, user_id) as posicao,
           nome, pontos, vitorias, partidas, coalesce(user_id = auth.uid(), false) as eu
    from ranking_jogadores
  )
  select coalesce(jsonb_agg(to_jsonb(ordem) order by posicao), '[]'::jsonb)
  from ordem where posicao <= 50 or eu;
$$;

-- a limpeza de quem não tem conta passa a apagar também os contadores dele
create or replace function limpar_historico_anonimo() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  -- mesma trava do gatilho, para a limpeza não travar com o fim de uma partida
  perform pg_advisory_xact_lock(hashtext('somar_estatisticas'));

  delete from historico_confrontos c
  using auth.users u
  where u.id = c.user_id and u.is_anonymous and c.atualizado_em < now() - interval '30 days';

  delete from historico_partidas h
  using auth.users u
  where u.id = h.user_id and u.is_anonymous and h.terminou_em < now() - interval '30 days';
  get diagnostics n = row_count;

  -- o apelido de quem não tem conta também sai das estatísticas dos outros
  update historico_confrontos c set outro_nome = 'Jogador'
  from auth.users u
  where u.id = c.outro_id and u.is_anonymous and c.atualizado_em < now() - interval '30 days'
    and c.outro_nome <> 'Jogador';
  return n;
end;
$$;

revoke all on function somar_estatisticas() from public, anon, authenticated;
revoke all on function limpar_historico_anonimo() from public, anon, authenticated;
revoke all on function minhas_estatisticas() from public, anon;
revoke all on function ranking_geral() from public, anon;
grant execute on function minhas_estatisticas() to authenticated;
grant execute on function ranking_geral() to authenticated;
