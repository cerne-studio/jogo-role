-- Resistência online (cada um no seu celular), sobre as tabelas do motor de rodadas (034).
-- Segredos: o papel vai só em rodada_carta (cada um lê o seu); voto de equipe e carta de missão
-- ficam em rodada_resposta (sem policy) até a apuração. salas.estado é público (a TV lê).
-- Fases: papel -> proposta -> votacao -> (missao -> resultado) -> proposta ... -> fim.
-- estado.n sobe a cada fase: é a chave das respostas privadas e o que rearma o relógio do cliente.

-- Regras, iguais às de src/data/resistenciaTable.js
create or replace function resist_regra(p_jogadores int)
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select case p_jogadores
    when 5 then '{"traidores":2,"missoes":[2,3,2,3,3],"falhas":[1,1,1,1,1]}'::jsonb
    when 6 then '{"traidores":2,"missoes":[2,3,4,3,4],"falhas":[1,1,1,1,1]}'::jsonb
    when 7 then '{"traidores":3,"missoes":[2,3,3,4,4],"falhas":[1,1,1,2,1]}'::jsonb
    when 8 then '{"traidores":3,"missoes":[3,4,4,5,5],"falhas":[1,1,1,2,1]}'::jsonb
    when 9 then '{"traidores":3,"missoes":[3,4,4,5,5],"falhas":[1,1,1,2,1]}'::jsonb
    when 10 then '{"traidores":4,"missoes":[3,4,4,5,5],"falhas":[1,1,1,2,1]}'::jsonb
  end
$$;

create or replace function resist_fase(p_sala_id uuid, p_fase text, p_segundos int, p_extra jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public, pg_temp as $$
  update salas set estado = estado || p_extra || jsonb_build_object(
      'fase', p_fase,
      'n', coalesce((estado->>'n')::int, 0) + 1,
      'fim', to_jsonb(clock_timestamp() + make_interval(secs => p_segundos))),
    atualizada_em = clock_timestamp()
  where id = p_sala_id
$$;

create or replace function resist_encerrar(p_sala_id uuid, p_vencedor text, p_motivo text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_papeis jsonb; v_placar jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  -- só agora os papéis ficam públicos
  select coalesce(jsonb_object_agg(user_id::text, conteudo->>'papel'), '{}'::jsonb),
         coalesce(jsonb_object_agg(user_id::text, case when (conteudo->>'papel' = 'traidor') = (p_vencedor = 'traidores') then 1 else 0 end), '{}'::jsonb)
    into v_papeis, v_placar
    from rodada_carta where sala_id = p_sala_id and n = (v_e->>'papel_n')::int;
  delete from rodada_resposta where sala_id = p_sala_id;
  update salas set status = 'finalizado',
      estado = estado || jsonb_build_object('fase', 'fim', 'fim', null, 'n', coalesce((estado->>'n')::int, 0) + 1,
        'vencedor', p_vencedor, 'motivo', p_motivo, 'papeis', v_papeis, 'placar', v_placar),
      atualizada_em = clock_timestamp()
    where id = p_sala_id;
end $$;

-- abre a próxima proposta: o líder passa pro próximo da ordem que esteja presente
create or replace function resist_abrir_proposta(p_sala_id uuid, p_passar boolean default true, p_aviso text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_ordem jsonb; v_total int; v_i int; v_j int; v_presentes uuid[]; v_missao int; v_regra jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_ordem := v_e->'participantes';
  v_total := jsonb_array_length(v_ordem);
  v_i := (v_e->>'lider_i')::int;
  if p_passar then
    v_presentes := rodada_presentes(p_sala_id);
    v_j := (v_i + 1) % v_total;
    for k in 1..v_total loop
      exit when (v_ordem->>((v_i + k) % v_total))::uuid = any(v_presentes);
      v_j := (v_i + k + 1) % v_total;
    end loop;
    v_i := v_j;
  end if;
  v_missao := (v_e->>'missao')::int;
  v_regra := resist_regra(v_total);
  perform resist_fase(p_sala_id, 'proposta', 90, jsonb_build_object(
    'lider_i', v_i, 'lider', v_ordem->>v_i, 'equipe', '[]'::jsonb, 'votaram', '[]'::jsonb, 'cumpriram', '[]'::jsonb,
    'tamanho', (v_regra->'missoes'->>(v_missao - 1))::int,
    'falhas_necessarias', (v_regra->'falhas'->>(v_missao - 1))::int,
    'aviso', p_aviso));
end $$;

create or replace function resist_apurar_voto(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_votos jsonb; v_sim int; v_nao int; v_aprovada boolean; v_rej int; v_ultimo jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  select coalesce(jsonb_object_agg(user_id::text, (dados->>'sim')::boolean), '{}'::jsonb),
         count(*) filter (where (dados->>'sim')::boolean),
         count(*) filter (where not (dados->>'sim')::boolean)
    into v_votos, v_sim, v_nao
    from rodada_resposta where sala_id = p_sala_id and n = (v_e->>'n')::int;
  delete from rodada_resposta where sala_id = p_sala_id;
  -- ninguém votou: não conta como rejeição, só passa a vez
  if v_sim + v_nao = 0 then
    perform resist_abrir_proposta(p_sala_id, true, 'Ninguém votou a tempo. A liderança passou.');
    return;
  end if;
  v_aprovada := v_sim > v_nao; -- empate reprova; quem não votou não conta
  v_ultimo := jsonb_build_object('votos', v_votos, 'aprovada', v_aprovada, 'equipe', v_e->'equipe', 'lider', v_e->>'lider');
  if v_aprovada then
    perform resist_fase(p_sala_id, 'missao', 30, jsonb_build_object('ultimo_voto', v_ultimo, 'rejeicoes', 0, 'cumpriram', '[]'::jsonb, 'aviso', null));
    return;
  end if;
  v_rej := coalesce((v_e->>'rejeicoes')::int, 0) + 1;
  update salas set estado = estado || jsonb_build_object('ultimo_voto', v_ultimo, 'rejeicoes', v_rej) where id = p_sala_id;
  if v_rej >= 5 then
    perform resist_encerrar(p_sala_id, 'traidores', 'rejeicoes');
  else
    perform resist_abrir_proposta(p_sala_id, true, 'Equipe reprovada.');
  end if;
end $$;

create or replace function resist_apurar_missao(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_falhas int; v_sucesso boolean; v_hist jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  -- quem não jogou a carta conta como sucesso; só o total de sabotagens é publicado
  select count(*) into v_falhas from rodada_resposta
    where sala_id = p_sala_id and n = (v_e->>'n')::int and (dados->>'sabotar')::boolean;
  delete from rodada_resposta where sala_id = p_sala_id;
  v_sucesso := v_falhas < (v_e->>'falhas_necessarias')::int;
  v_hist := coalesce(v_e->'missoes', '[]'::jsonb) || jsonb_build_object('equipe', v_e->'equipe', 'falhas', v_falhas, 'sucesso', v_sucesso);
  perform resist_fase(p_sala_id, 'resultado', 12, jsonb_build_object('missoes', v_hist));
end $$;

create or replace function resist_depois_da_missao(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_ok int; v_mal int;
begin
  select estado into v_e from salas where id = p_sala_id;
  select count(*) filter (where (m->>'sucesso')::boolean), count(*) filter (where not (m->>'sucesso')::boolean)
    into v_ok, v_mal from jsonb_array_elements(v_e->'missoes') m;
  if v_ok >= 3 then
    perform resist_encerrar(p_sala_id, 'leais', 'missoes');
  elsif v_mal >= 3 then
    perform resist_encerrar(p_sala_id, 'traidores', 'missoes');
  else
    update salas set estado = jsonb_set(estado, '{missao}', to_jsonb(v_ok + v_mal + 1)) where id = p_sala_id;
    perform resist_abrir_proposta(p_sala_id, true, null);
  end if;
end $$;

create or replace function resist_iniciar(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_ids uuid[]; v_total int; v_regra jsonb; v_espioes uuid[]; v_lider uuid; v_ordem uuid[]; v_partida int; v_papel_n int;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.jogo <> 'resistencia' then raise exception 'essa sala e de outro jogo'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host comeca a partida'; end if;
  if v_s.status <> 'lobby' then raise exception 'a partida ja comecou'; end if;
  -- todos da sala jogam (quem está com a tela bloqueada também); 5 precisam estar por perto
  select coalesce(array_agg(user_id order by entrou_em, user_id), '{}'::uuid[]) into v_ids from sala_jogadores where sala_id = p_sala_id;
  v_total := cardinality(v_ids);
  if cardinality(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) < 5 then raise exception 'a Resistencia precisa de pelo menos 5 jogadores com o jogo aberto'; end if;
  if v_total > 10 then raise exception 'a Resistencia vai ate 10 jogadores'; end if;
  v_regra := resist_regra(v_total);

  -- número da partida nesta sala: chave do cartão de papel, pra nunca reaproveitar o da partida anterior
  insert into rodada_sala (sala_id) values (p_sala_id) on conflict (sala_id) do nothing;
  update rodada_sala set usadas = jsonb_set(usadas, '{partidas}', to_jsonb(coalesce((usadas->>'partidas')::int, 0) + 1))
    where sala_id = p_sala_id returning (usadas->>'partidas')::int into v_partida;
  v_papel_n := 100000 + v_partida;

  v_espioes := sorteio_justo(p_sala_id, 'espiao', v_ids, (v_regra->>'traidores')::int);
  v_lider := (sorteio_justo(p_sala_id, 'turno', v_ids, 1))[1];
  select array_agg(x order by random()) into v_ordem from unnest(v_ids) x;

  delete from rodada_resposta where sala_id = p_sala_id;
  delete from rodada_carta where sala_id = p_sala_id;
  insert into rodada_carta (sala_id, n, user_id, conteudo)
  select p_sala_id, v_papel_n, x, jsonb_build_object(
      'carta_n', v_papel_n,
      'papel', case when x = any(v_espioes) then 'traidor' else 'leal' end,
      'comparsas', case when x = any(v_espioes) then to_jsonb(array_remove(v_espioes, x)) else '[]'::jsonb end)
    from unnest(v_ids) x;

  update salas set status = 'em_andamento',
      estado = jsonb_build_object('config', coalesce(estado->'config', '{}'::jsonb), 'n', 0, 'papel_n', v_papel_n,
        'participantes', to_jsonb(v_ordem), 'lider_i', array_position(v_ordem, v_lider) - 1, 'lider', v_lider,
        'total_espioes', cardinality(v_espioes), 'tamanhos', v_regra->'missoes', 'falhas_por_missao', v_regra->'falhas',
        'missao', 1, 'rejeicoes', 0, 'missoes', '[]'::jsonb, 'prontos', '[]'::jsonb, 'equipe', '[]'::jsonb)
    where id = p_sala_id;
  perform resist_fase(p_sala_id, 'papel', 30);
  return (select estado from salas where id = p_sala_id);
end $$;

create or replace function resist_acao(p_sala_id uuid, p_n int, p_acao text, p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_e jsonb; v_uid uuid := auth.uid(); v_lista jsonb; v_equipe uuid[]; v_presentes uuid[]; v_papel text; v_sim boolean;
begin
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or octet_length(p_dados::text) > 1000 then raise exception 'dados invalidos'; end if;
  select * into v_s from salas where id = p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.jogo <> 'resistencia' then raise exception 'essa sala e de outro jogo'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  v_e := v_s.estado;
  -- toque atrasado de uma fase que já passou: ignora
  if v_s.status <> 'em_andamento' or p_n is distinct from (v_e->>'n')::int
     or clock_timestamp() > (v_e->>'fim')::timestamptz + interval '2 seconds' then return v_e; end if;
  if not (v_e->'participantes') ? v_uid::text then raise exception 'voce entra na proxima partida'; end if;

  if p_acao = 'pronto' then
    if v_e->>'fase' <> 'papel' then raise exception 'agora nao e hora disso'; end if;
    v_lista := v_e->'prontos';
    if not v_lista ? v_uid::text then v_lista := v_lista || to_jsonb(v_uid); end if;
    update salas set estado = estado || jsonb_build_object('prontos', v_lista), atualizada_em = clock_timestamp() where id = p_sala_id;
    -- só fecha antes do prazo quando todos que seguem na sala agiram (celular bloqueado não conta como ausente)
    if not exists (select 1 from jsonb_array_elements_text(v_e->'participantes') x
                    join sala_jogadores j on j.sala_id = p_sala_id and j.user_id = x::uuid
                    where not v_lista ? x) then
      perform resist_abrir_proposta(p_sala_id, false);
    end if;

  elsif p_acao = 'equipe' then
    if v_e->>'fase' <> 'proposta' then raise exception 'agora nao e hora disso'; end if;
    if (v_e->>'lider')::uuid <> v_uid then raise exception 'so o lider escolhe a equipe'; end if;
    if jsonb_typeof(p_dados->'ids') is distinct from 'array' or jsonb_array_length(p_dados->'ids') <> (v_e->>'tamanho')::int
      then raise exception 'escolha exatamente % pessoas', v_e->>'tamanho'; end if;
    select array_agg(distinct x::uuid) into v_equipe from jsonb_array_elements_text(p_dados->'ids') x
      where (v_e->'participantes') ? x;
    if cardinality(v_equipe) is distinct from (v_e->>'tamanho')::int then raise exception 'equipe invalida'; end if;
    v_presentes := rodada_presentes(p_sala_id);
    if not v_equipe <@ v_presentes
       and (select count(*) from jsonb_array_elements_text(v_e->'participantes') x where x::uuid = any(v_presentes)) >= (v_e->>'tamanho')::int
      then raise exception 'tem gente ausente nessa equipe'; end if;
    perform resist_fase(p_sala_id, 'votacao', 45, jsonb_build_object('equipe', to_jsonb(v_equipe), 'votaram', '[]'::jsonb, 'aviso', null));

  elsif p_acao = 'voto' then
    if v_e->>'fase' <> 'votacao' then raise exception 'agora nao e hora de votar'; end if;
    if jsonb_typeof(p_dados->'sim') is distinct from 'boolean' then raise exception 'voto invalido'; end if;
    v_sim := (p_dados->>'sim')::boolean;
    insert into rodada_resposta (sala_id, n, user_id, dados) values (p_sala_id, p_n, v_uid, jsonb_build_object('sim', v_sim))
      on conflict (sala_id, n, user_id) do update set dados = excluded.dados;
    v_lista := v_e->'votaram';
    if not v_lista ? v_uid::text then v_lista := v_lista || to_jsonb(v_uid); end if;
    update salas set estado = estado || jsonb_build_object('votaram', v_lista), atualizada_em = clock_timestamp() where id = p_sala_id;
    -- só fecha antes do prazo quando todos que seguem na sala agiram (celular bloqueado não conta como ausente)
    if not exists (select 1 from jsonb_array_elements_text(v_e->'participantes') x
                    join sala_jogadores j on j.sala_id = p_sala_id and j.user_id = x::uuid
                    where not v_lista ? x) then
      perform resist_apurar_voto(p_sala_id);
    end if;

  elsif p_acao = 'missao' then
    if v_e->>'fase' <> 'missao' then raise exception 'agora nao e hora disso'; end if;
    if not (v_e->'equipe') ? v_uid::text then raise exception 'voce nao esta na equipe'; end if;
    if jsonb_typeof(p_dados->'sabotar') is distinct from 'boolean' then raise exception 'carta invalida'; end if;
    select conteudo->>'papel' into v_papel from rodada_carta where sala_id = p_sala_id and n = (v_e->>'papel_n')::int and user_id = v_uid;
    if (p_dados->>'sabotar')::boolean and v_papel is distinct from 'traidor' then raise exception 'so traidor pode sabotar'; end if;
    insert into rodada_resposta (sala_id, n, user_id, dados) values (p_sala_id, p_n, v_uid, jsonb_build_object('sabotar', (p_dados->>'sabotar')::boolean))
      on conflict (sala_id, n, user_id) do nothing; -- carta jogada não volta
    v_lista := v_e->'cumpriram';
    if not v_lista ? v_uid::text then v_lista := v_lista || to_jsonb(v_uid); end if;
    update salas set estado = estado || jsonb_build_object('cumpriram', v_lista), atualizada_em = clock_timestamp() where id = p_sala_id;
    -- só fecha antes do prazo quando todos que seguem na sala agiram (celular bloqueado não conta como ausente)
    if not exists (select 1 from jsonb_array_elements_text(v_e->'equipe') x
                    join sala_jogadores j on j.sala_id = p_sala_id and j.user_id = x::uuid
                    where not v_lista ? x) then
      perform resist_apurar_missao(p_sala_id);
    end if;

  elsif p_acao = 'seguir' then
    if v_e->>'fase' <> 'resultado' then raise exception 'agora nao e hora disso'; end if;
    if v_s.host_id <> v_uid and not sala_host_ausente(p_sala_id) then raise exception 'so o host segue antes do tempo'; end if;
    perform resist_depois_da_missao(p_sala_id);

  else raise exception 'acao invalida';
  end if;
  return (select estado from salas where id = p_sala_id);
end $$;

-- relógio: qualquer jogador da sala pode chamar; só age quando o prazo do servidor venceu
create or replace function resist_avancar(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_e jsonb;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  v_e := v_s.estado;
  if v_s.jogo <> 'resistencia' or v_s.status <> 'em_andamento' or v_e->>'fim' is null
     or clock_timestamp() < (v_e->>'fim')::timestamptz then return v_e; end if;
  case v_e->>'fase'
    when 'papel' then perform resist_abrir_proposta(p_sala_id, false);
    when 'proposta' then perform resist_abrir_proposta(p_sala_id, true, 'O líder não escolheu a tempo. A liderança passou.');
    when 'votacao' then perform resist_apurar_voto(p_sala_id);
    when 'missao' then perform resist_apurar_missao(p_sala_id);
    when 'resultado' then perform resist_depois_da_missao(p_sala_id);
    else null;
  end case;
  return (select estado from salas where id = p_sala_id);
end $$;

-- líder saiu da sala durante a proposta: passa a liderança na hora
create or replace function resist_lider_saiu()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype;
begin
  select * into v_s from salas where id = old.sala_id for update;
  if found and v_s.jogo = 'resistencia' and v_s.status = 'em_andamento'
     and v_s.estado->>'fase' = 'proposta' and v_s.estado->>'lider' = old.user_id::text then
    perform resist_abrir_proposta(old.sala_id, true, 'O líder saiu. A liderança passou.');
  end if;
  return old;
end $$;
drop trigger if exists sala_jogadores_resist_lider on sala_jogadores;
create trigger sala_jogadores_resist_lider after delete on sala_jogadores
  for each row execute function resist_lider_saiu();

revoke all on function resist_lider_saiu() from public, anon, authenticated;
revoke all on function resist_regra(int), resist_fase(uuid,text,int,jsonb), resist_encerrar(uuid,text,text),
  resist_abrir_proposta(uuid,boolean,text), resist_apurar_voto(uuid), resist_apurar_missao(uuid), resist_depois_da_missao(uuid)
  from public, anon, authenticated;
revoke all on function resist_iniciar(uuid), resist_acao(uuid,int,text,jsonb), resist_avancar(uuid) from public, anon;
grant execute on function resist_iniciar(uuid), resist_acao(uuid,int,text,jsonb), resist_avancar(uuid) to authenticated;
