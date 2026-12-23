-- Regras online de Mímica e Tabu sobre o motor de rodadas (034). Depende de 036 (banco de cartas).
-- Fases: preparo -> jogando -> resumo -> próximo turno ou fim. Todas têm `fim`.
-- n = turno, carta_n = carta. A carta só existe em rodada_carta (mímico / descritor + fiscal);
-- salas.estado só recebe a palavra depois que a carta saiu de jogo (log).

-- Presença (rodada_presentes, na 034): janela curta (45 s) pra escolher vez/adivinha/fiscal;
-- janela larga (um turno inteiro parado) só pra decidir se a partida acabou por falta de gente.
create or replace function rodada_janela_larga(p_sala_id uuid)
returns interval language sql stable security definer set search_path = public, pg_temp as $$
  select make_interval(secs => 120 + coalesce((s.estado->'config'->>'tempo')::int, 60)) from salas s where s.id = p_sala_id
$$;

-- ritmo: ninguém julga uma carta em menos de 1 s (chamada antes disso é ignorada)
create or replace function rodada_cedo(p_estado jsonb)
returns boolean language sql volatile security definer set search_path = public, pg_temp as $$
  select coalesce(clock_timestamp() < (p_estado->>'carta_em')::timestamptz + interval '1 second', false)
$$;

create or replace function rodada_config_cartas(p_jogo text, p_config jsonb)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_tempo int; v_rodadas int; v_cats jsonb; v_max int;
begin
  if p_jogo = 'mimica' then v_max := 120; v_tempo := 60; else v_max := 180; v_tempo := 90; end if;
  v_tempo := coalesce((p_config->>'tempo')::int, v_tempo);
  v_rodadas := coalesce((p_config->>'rodadas')::int, 2);
  if v_tempo < 30 or v_tempo > v_max or v_tempo % 15 <> 0 then raise exception 'tempo invalido'; end if;
  if v_rodadas not between 1 and 5 then raise exception 'de 1 a 5 vezes por jogador'; end if;
  v_cats := p_config->'categorias';
  if v_cats is null or jsonb_typeof(v_cats) = 'null' then
    select jsonb_agg(distinct categoria) into v_cats from rodada_itens where jogo = p_jogo;
  end if;
  if v_cats is null or jsonb_typeof(v_cats) <> 'array' or jsonb_array_length(v_cats) = 0 then
    raise exception 'escolha pelo menos uma categoria';
  end if;
  if exists (select 1 from jsonb_array_elements_text(v_cats) c
              where not exists (select 1 from rodada_itens i where i.jogo = p_jogo and i.categoria = c)) then
    raise exception 'categoria desconhecida';
  end if;
  select jsonb_agg(distinct c) into v_cats from jsonb_array_elements_text(v_cats) c;
  return jsonb_build_object('tempo', v_tempo, 'rodadas', v_rodadas, 'categorias', v_cats);
end $$;

-- Sorteia uma carta inédita na sala e entrega só a quem pode ver.
create or replace function rodada_dar_carta(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_usadas jsonb; v_cats text[]; v_carta jsonb; v_ultima text; v_carta_n int;
begin
  select * into v_s from salas where id = p_sala_id;
  select coalesce(usadas->v_s.jogo, '[]'::jsonb) into v_usadas from rodada_sala where sala_id = p_sala_id for update;
  select array_agg(value) into v_cats from jsonb_array_elements_text(v_s.estado->'config'->'categorias');
  select conteudo into v_carta from rodada_itens
   where jogo = v_s.jogo and categoria = any(v_cats) and not (v_usadas ? (conteudo->>'palavra'))
   order by random() limit 1;
  if v_carta is null then
    -- Banco escolhido esgotado: libera só essas categorias, sem repetir a última carta.
    v_ultima := v_usadas->>-1;
    select coalesce(jsonb_agg(u.value order by u.ordinality), '[]'::jsonb) into v_usadas
      from jsonb_array_elements(v_usadas) with ordinality u
     where not exists (select 1 from rodada_itens i where i.jogo = v_s.jogo and i.categoria = any(v_cats)
                          and i.conteudo->>'palavra' = u.value #>> '{}');
    select conteudo into v_carta from rodada_itens
     where jogo = v_s.jogo and categoria = any(v_cats) and conteudo->>'palavra' is distinct from v_ultima
     order by random() limit 1;
  end if;
  if v_carta is null then raise exception 'o banco de cartas esta vazio'; end if;
  update rodada_sala set usadas = usadas || jsonb_build_object(v_s.jogo, v_usadas || to_jsonb(v_carta->>'palavra'))
   where sala_id = p_sala_id;
  v_carta_n := (v_s.estado->>'carta_n')::int + 1;
  insert into rodada_carta(sala_id, n, user_id, conteudo)
  select p_sala_id, (v_s.estado->>'n')::int, u::uuid, v_carta || jsonb_build_object('carta_n', v_carta_n)
    from unnest(array[v_s.estado->>'vez', v_s.estado->>'fiscal']) u
   where u is not null
  on conflict (sala_id, n, user_id) do update set conteudo = excluded.conteudo;
  update salas set estado = estado || jsonb_build_object('carta_n', v_carta_n, 'carta_em', clock_timestamp()), atualizada_em = clock_timestamp() where id = p_sala_id;
end $$;

-- Tabu: descritor, adivinha e fiscal são três pessoas; o adivinha gira a cada vez do descritor.
create or replace function rodada_papeis_tabu(p_sala_id uuid, p_vez uuid, p_giro int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_outros uuid[]; v_m int; v_t timestamptz;
begin
  select entrou_em into v_t from sala_jogadores where sala_id = p_sala_id and user_id = p_vez;
  -- primeiro quem está mesmo presente; só completa com a janela larga se faltar gente
  select array_agg(j.user_id order by not (j.user_id = any(rodada_presentes(p_sala_id))),
                   ((j.entrou_em, j.user_id) < (v_t, p_vez)), j.entrou_em, j.user_id)
    into v_outros from sala_jogadores j
   where j.sala_id = p_sala_id and j.user_id <> p_vez
     and j.user_id = any(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id)));
  select count(*) into v_m from unnest(rodada_presentes(p_sala_id)) u where u <> p_vez;
  v_outros := v_outros[1:greatest(v_m, 2)];
  v_m := coalesce(cardinality(v_outros), 0);
  if v_m < 2 then return null; end if;
  return jsonb_build_object('adivinha', v_outros[(p_giro % v_m) + 1], 'fiscal', v_outros[((p_giro + 1) % v_m) + 1]);
end $$;

create or replace function rodada_encerrar_cartas(p_sala_id uuid, p_aviso text default null)
returns void language sql security definer set search_path = public, pg_temp as $$
  update salas set status = 'finalizado',
         estado = estado || jsonb_build_object('fase', 'fim', 'fim', null, 'aviso', p_aviso),
         atualizada_em = clock_timestamp()
   where id = p_sala_id
$$;

create or replace function rodada_abrir_turno(p_sala_id uuid, p_n int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_e jsonb; v_vez uuid; v_t timestamptz; v_giro int := 0; v_papeis jsonb := '{}'::jsonb;
        v_aqui uuid[]; v_turnos jsonb; v_min int; v_rodadas int; v_total int; u uuid;
begin
  select * into v_s from salas where id = p_sala_id;
  v_e := v_s.estado;
  if cardinality(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) < 3 then
    perform rodada_encerrar_cartas(p_sala_id, 'Ficaram menos de 3 jogadores na sala.'); return;
  end if;
  v_aqui := rodada_presentes(p_sala_id);
  if cardinality(v_aqui) = 0 then v_aqui := rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id)); end if;
  -- vezes jogadas nesta partida; quem chega no meio começa no mínimo atual
  v_turnos := coalesce(v_e->'turnos', '{}'::jsonb);
  v_rodadas := (v_e->'config'->>'rodadas')::int;
  select coalesce(min((v_turnos->>x::text)::int), 0) into v_min from unnest(v_aqui) x where v_turnos ? x::text;
  foreach u in array v_aqui loop
    if not v_turnos ? u::text then v_turnos := v_turnos || jsonb_build_object(u::text, v_min); end if;
  end loop;
  select p_n - 1 + coalesce(sum(greatest(v_rodadas - (v_turnos->>x::text)::int, 0)), 0) into v_total from unnest(v_aqui) x;
  -- primeira vez da partida: sorteio; depois a ordem de entrada segue a partir de quem saiu
  if v_e->>'vez' is null and v_rodadas > 0 then
    v_vez := (sorteio_justo(p_sala_id, 'quem_comeca', v_aqui, 1))[1];
    select entrou_em into v_t from sala_jogadores where sala_id = p_sala_id and user_id = v_vez;
  else
  -- menos vezes primeiro; no empate, o próximo depois de quem jogou por último
  select j.user_id, j.entrou_em into v_vez, v_t from sala_jogadores j
   where j.sala_id = p_sala_id and j.user_id = any(v_aqui) and (v_turnos->>j.user_id::text)::int < v_rodadas
   order by (v_turnos->>j.user_id::text)::int,
            case when v_e->>'vez' is null then false
                 else (j.entrou_em, j.user_id) <= ((v_e->>'vez_entrou')::timestamptz, (v_e->>'vez')::uuid) end,
            j.entrou_em, j.user_id
   limit 1;
  end if;
  if v_vez is null then perform rodada_encerrar_cartas(p_sala_id); return; end if;
  v_turnos := v_turnos || jsonb_build_object(v_vez::text, (v_turnos->>v_vez::text)::int + 1);
  if v_s.jogo = 'tabu' then
    select coalesce(max(vezes), 0) into v_giro from sorteio_historico
     where sala_id = p_sala_id and tipo = 'tabu_desc' and user_id = v_vez;
    v_papeis := rodada_papeis_tabu(p_sala_id, v_vez, v_giro);
  end if;
  update salas set estado = estado || jsonb_build_object('fase', 'preparo', 'n', p_n, 'vez', v_vez, 'vez_entrou', v_t,
           'turnos', v_turnos, 'total', v_total,
           'log', '[]'::jsonb, 'fim', to_jsonb(now() + interval '45 seconds')) || v_papeis,
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function rodada_iniciar_cartas(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_cfg jsonb; v_qtd int;
begin
  select * into v_s from salas where id = p_sala_id;
  v_cfg := rodada_config_cartas(v_s.jogo, coalesce(v_s.estado->'config', '{}'::jsonb));
  select count(*) into v_qtd from sala_jogadores where sala_id = p_sala_id;
  update salas set status = 'em_andamento',
         estado = jsonb_build_object('config', v_cfg, 'total', (v_cfg->>'rodadas')::int * v_qtd, 'n', 0, 'carta_n', 0,
           'turnos', (select jsonb_object_agg(user_id::text, 0) from sala_jogadores where sala_id = p_sala_id),
           'placar', (select jsonb_object_agg(user_id::text, 0) from sala_jogadores where sala_id = p_sala_id)),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
  if cardinality(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) < 3 then
    raise exception 'precisa de pelo menos 3 jogadores presentes';
  end if;
  perform rodada_abrir_turno(p_sala_id, 1);
end $$;

-- Registra o destino da carta atual (só então a palavra vira pública) e pontua.
create or replace function rodada_baixar_carta(p_sala_id uuid, p_res text, p_quem uuid default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_palavra text; v_placar jsonb; v_delta int; v_uid text;
begin
  select estado into v_e from salas where id = p_sala_id;
  select conteudo->>'palavra' into v_palavra from rodada_carta
   where sala_id = p_sala_id and n = (v_e->>'n')::int and user_id = (v_e->>'vez')::uuid;
  v_placar := v_e->'placar';
  v_delta := case p_res when 'acerto' then 1 when 'proibida' then -1 else 0 end;
  if v_delta <> 0 then
    foreach v_uid in array array[v_e->>'vez', p_quem::text] loop
      v_placar := v_placar || jsonb_build_object(v_uid, coalesce((v_placar->>v_uid)::int, 0) + v_delta);
    end loop;
  end if;
  update salas set estado = estado || jsonb_build_object('placar', v_placar,
           'log', coalesce(estado->'log', '[]'::jsonb) || jsonb_build_object('palavra', v_palavra, 'res', p_res, 'quem', p_quem)),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function rodada_fechar_turno(p_sala_id uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update salas set estado = estado || jsonb_build_object('fase', 'resumo', 'fim', to_jsonb(now() + interval '12 seconds')),
         atualizada_em = clock_timestamp()
   where id = p_sala_id
$$;

-- Chamada por rodada_acao depois de travar a sala e descartar n/carta_n velhos.
create or replace function rodada_acao_cartas(p_sala_id uuid, p_acao text, p_dados jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_s salas%rowtype; v_e jsonb; v_quem uuid; v_giro int; v_papeis jsonb;
begin
  select * into v_s from salas where id = p_sala_id;
  v_e := v_s.estado;
  if p_acao = 'comecar' then
    if v_e->>'fase' <> 'preparo' then return; end if;
    if (v_e->>'vez')::uuid <> v_uid then raise exception 'nao e a sua vez'; end if;
    if v_s.jogo = 'tabu' then
      select coalesce(max(vezes), 0) into v_giro from sorteio_historico
       where sala_id = p_sala_id and tipo = 'tabu_desc' and user_id = v_uid;
      v_papeis := rodada_papeis_tabu(p_sala_id, v_uid, v_giro);
      if v_papeis is null then raise exception 'precisa de pelo menos 3 jogadores na sala'; end if;
      insert into sorteio_historico(sala_id, tipo, user_id, vezes) values (p_sala_id, 'tabu_desc', v_uid, 1)
      on conflict (sala_id, tipo, user_id) do update set vezes = sorteio_historico.vezes + 1;
      update salas set estado = estado || v_papeis where id = p_sala_id;
    end if;
    update salas set estado = estado || jsonb_build_object('fase', 'jogando',
             'fim', to_jsonb(now() + make_interval(secs => (v_e->'config'->>'tempo')::int)))
     where id = p_sala_id;
    perform rodada_dar_carta(p_sala_id);
    return;
  end if;

  if p_acao not in ('acertou', 'pular', 'proibida') then raise exception 'acao invalida'; end if;
  if v_e->>'fase' <> 'jogando' then return; end if;
  if p_acao = 'proibida' then
    if v_s.jogo <> 'tabu' or v_uid is distinct from (v_e->>'fiscal')::uuid then raise exception 'so o fiscal marca palavra proibida'; end if;
    if rodada_cedo(v_e) then return; end if;
    perform rodada_baixar_carta(p_sala_id, 'proibida', (v_e->>'adivinha')::uuid);
  else
    if v_uid is distinct from (v_e->>'vez')::uuid then raise exception 'nao e a sua vez'; end if;
    if rodada_cedo(v_e) then return; end if;
    if p_acao = 'pular' then
      perform rodada_baixar_carta(p_sala_id, 'pulo');
    elsif v_s.jogo = 'tabu' then
      perform rodada_baixar_carta(p_sala_id, 'acerto', (v_e->>'adivinha')::uuid);
    else
      v_quem := nullif(p_dados->>'quem', '')::uuid;
      if v_quem is null or v_quem = v_uid or not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_quem) then
        raise exception 'escolha quem acertou';
      end if;
      perform rodada_baixar_carta(p_sala_id, 'acerto', v_quem);
    end if;
  end if;
  -- Dentro da tolerância depois do tempo ainda pontua, mas não sai carta nova.
  -- teto de 60 cartas por turno mantém o estado pequeno
  if now() < (v_e->>'fim')::timestamptz and jsonb_array_length(v_e->'log') < 59 then perform rodada_dar_carta(p_sala_id); else perform rodada_fechar_turno(p_sala_id); end if;
end $$;

-- Chamada por rodada_avancar quando o `fim` venceu.
create or replace function rodada_avancar_cartas(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  case v_e->>'fase'
    when 'jogando' then
      perform rodada_baixar_carta(p_sala_id, 'tempo');
      perform rodada_fechar_turno(p_sala_id);
    -- preparo vencido = pessoa ausente: o turno conta e a vez passa.
    when 'preparo' then perform rodada_abrir_turno(p_sala_id, (v_e->>'n')::int + 1);
    when 'resumo' then perform rodada_abrir_turno(p_sala_id, (v_e->>'n')::int + 1);
    else null;
  end case;
end $$;

revoke all on function rodada_cedo(jsonb), rodada_janela_larga(uuid), rodada_config_cartas(text,jsonb), rodada_dar_carta(uuid), rodada_papeis_tabu(uuid,uuid,int),
  rodada_encerrar_cartas(uuid,text), rodada_abrir_turno(uuid,int), rodada_iniciar_cartas(uuid), rodada_baixar_carta(uuid,text,uuid),
  rodada_fechar_turno(uuid), rodada_acao_cartas(uuid,text,jsonb), rodada_avancar_cartas(uuid) from public, anon, authenticated;
