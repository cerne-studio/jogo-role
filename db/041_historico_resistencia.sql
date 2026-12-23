-- Histórico também para a Resistência online (035). Rode depois de db/039.
-- Gatilho próprio: a função da 033/039 ignora jogo desconhecido e não precisa ser copiada de novo.
alter table historico_partidas drop constraint if exists historico_partidas_jogo_check;
alter table historico_partidas add constraint historico_partidas_jogo_check
  check (jogo in ('manada', 'themind', 'pdf', 'respostas', 'hint', 'palpite', 'impostor', 'mimica', 'tabu', 'nota', 'quemsoueu', 'papelitos', 'resistencia'));

create or replace function registrar_historico_resistencia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_partida uuid := gen_random_uuid();
  v_jogadores int := jsonb_array_length(coalesce(new.estado->'participantes', '[]'::jsonb));
  v_uid uuid;
begin
  -- a 042 usa a sala para pegar os apelidos
  perform set_config('jogorole.sala', new.id::text, true);

  -- quem entrou depois do sorteio não jogou essa partida
  for v_uid in
    -- quem saiu antes do fim continua contando: sair não apaga a derrota
    select u.id from jsonb_array_elements_text(coalesce(new.estado->'participantes', '[]'::jsonb)) x
      join auth.users u on u.id = x::uuid
  loop
    begin
      insert into historico_partidas (user_id, partida_id, jogo, resultado, pontos, jogadores)
      values (v_uid, v_partida, new.jogo,
        case when new.estado->>'vencedor' is null then 'sem_vencedor'
             when new.estado->'placar'->>v_uid::text = '1' then 'vitoria' else 'derrota' end,
        coalesce((new.estado->'placar'->>v_uid::text)::int, 0), v_jogadores);
    exception when others then
      raise warning 'histórico da partida % não foi registrado para %: %', new.id, v_uid, sqlerrm;
    end;
  end loop;
  return new;
exception when others then
  raise warning 'histórico da partida % não foi registrado: %', new.id, sqlerrm;
  return new;
end;
$$;

revoke all on function registrar_historico_resistencia() from public, anon, authenticated;

drop trigger if exists salas_registrar_historico_resistencia on salas;
create trigger salas_registrar_historico_resistencia
  after update of status on salas
  for each row
  when (old.status = 'em_andamento' and new.status = 'finalizado' and new.jogo = 'resistencia')
  execute function registrar_historico_resistencia();
