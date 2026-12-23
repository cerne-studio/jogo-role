-- Histórico também para Jogo da Nota, Quem Sou Eu e Papelitos online (040). O gatilho da 033 continua o mesmo.
alter table historico_partidas drop constraint if exists historico_partidas_jogo_check;
alter table historico_partidas add constraint historico_partidas_jogo_check
  check (jogo in ('manada', 'themind', 'pdf', 'respostas', 'hint', 'palpite', 'impostor', 'mimica', 'tabu', 'nota', 'quemsoueu', 'papelitos', 'resistencia'));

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
  if new.jogo not in ('manada', 'themind', 'pdf', 'hint', 'respostas', 'palpite', 'impostor', 'mimica', 'tabu', 'nota', 'quemsoueu', 'papelitos') then
    return new;
  end if;

  -- a 042 usa a sala para pegar apelidos e ignorar partida abortada
  perform set_config('jogorole.sala', new.id::text, true);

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

  elsif new.jogo in ('respostas', 'palpite', 'impostor', 'mimica', 'tabu', 'nota', 'quemsoueu', 'papelitos') then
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
               -- papelitos é por time: empate não tem vencedor
               when new.jogo = 'papelitos' and v_estado->'pontos'->'azul' = v_estado->'pontos'->'vermelha' then 'sem_vencedor'
               -- quem não entrou em time nenhum (saiu cedo ou chegou no fim) não perdeu
               when new.jogo = 'papelitos' and jsonb_typeof(v_estado->'equipes') = 'object'
                    and not jsonb_path_exists(v_estado->'equipes', '$.*[*] ? (@ == $u)', jsonb_build_object('u', r.user_id::text)) then 'sem_vencedor'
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
