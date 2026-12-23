-- Jogo da Nota, Quem Sou Eu e Papelitos online (cada um no seu celular), no motor de rodadas da 034.
-- Os portões em 034 chamam as funções rodada_*_grupo daqui.
-- Segredos só em rodada_carta (RLS: cada um lê a própria linha), rodada_resposta e rodada_sala (fechadas).
-- salas.estado é público: nunca recebe nota, personagem ou papel antes da revelação.

-- ------------------------------------------------------------------ configuração (só chaves conhecidas)
create or replace function rodada_int(p_config jsonb, p_chave text, p_padrao int)
returns int language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if not p_config ? p_chave then return p_padrao; end if;
  if jsonb_typeof(p_config->p_chave) <> 'number' or (p_config->>p_chave) !~ '^[0-9]{1,4}$' then
    raise exception 'configuracao invalida';
  end if;
  return (p_config->>p_chave)::int;
end $$;

create or replace function rodada_config_grupo(p_jogo text, p_config jsonb)
returns jsonb language plpgsql immutable security definer set search_path = public, pg_temp as $$
declare v_tempo int; v_n int;
begin
  if p_jogo = 'papelitos' then
    v_tempo := rodada_int(p_config, 'tempo', 60);
    v_n := rodada_int(p_config, 'quantidade', 4);
    if v_tempo < 30 or v_tempo > 90 or v_tempo % 15 <> 0 then raise exception 'tempo invalido'; end if;
    if v_n not between 3 and 6 then raise exception 'de 3 a 6 papelitos por pessoa'; end if;
    return jsonb_build_object('tempo', v_tempo, 'quantidade', v_n);
  elsif p_jogo = 'quemsoueu' then
    v_tempo := rodada_int(p_config, 'tempo', 90);
    v_n := rodada_int(p_config, 'voltas', 3);
    if v_tempo < 30 or v_tempo > 180 or v_tempo % 30 <> 0 then raise exception 'tempo invalido'; end if;
    if v_n not between 1 and 5 then raise exception 'de 1 a 5 voltas'; end if;
    return jsonb_build_object('tempo', v_tempo, 'voltas', v_n);
  end if;
  v_tempo := rodada_int(p_config, 'tempo', 90);
  v_n := rodada_int(p_config, 'rodadas', 2);
  if v_tempo < 30 or v_tempo > 180 or v_tempo % 30 <> 0 then raise exception 'tempo invalido'; end if;
  if v_n not between 1 and 3 then raise exception 'de 1 a 3 vezes por jogador'; end if;
  return jsonb_build_object('tempo', v_tempo, 'rodadas', v_n);
end $$;

-- ------------------------------------------------------------------ comum
create or replace function rodada_fim_grupo(p_sala_id uuid, p_aviso text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update salas set status = 'finalizado',
         estado = estado || jsonb_build_object('fase', 'fim', 'fim', null, 'vez', null, 'aviso', p_aviso),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function rodada_pontuar(p_placar jsonb, p_uid uuid, p_pontos int)
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select coalesce(p_placar, '{}'::jsonb)
         || jsonb_build_object(p_uid::text, coalesce((p_placar->>p_uid::text)::int, 0) + p_pontos)
$$;

-- Próxima pessoa entre os candidatos: menos vezes primeiro, depois a ordem de entrada após a última.
-- Quem chega no meio começa no mínimo atual.
create or replace function rodada_escolher(p_sala_id uuid, p_estado jsonb, p_candidatos uuid[], p_limite int,
  out vez uuid, out vez_entrou timestamptz, out turnos jsonb)
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_min int; u uuid; v_ult uuid; v_ult_t timestamptz; v_cands uuid[];
begin
  -- no começo entram com zero todos da janela larga, para quem está com a tela apagada não perder a vez
  turnos := coalesce(nullif(p_estado->'turnos', '{}'::jsonb), (select coalesce(jsonb_object_agg(x::text, 0), '{}'::jsonb)
    from unnest(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) x));
  select coalesce(min((turnos->>x::text)::int), 0) into v_min from unnest(p_candidatos) x where turnos ? x::text;
  foreach u in array p_candidatos loop
    if not turnos ? u::text then turnos := turnos || jsonb_build_object(u::text, v_min); end if;
  end loop;
  v_ult := (p_estado->>'ultimo')::uuid;
  v_ult_t := (p_estado->>'ultimo_entrou')::timestamptz;
  if v_ult is null then
    -- ninguém jogou ainda: sorteia entre quem tem menos vezes
    select array_agg(x) into v_cands from unnest(p_candidatos) x
     where (turnos->>x::text)::int < p_limite
       and (turnos->>x::text)::int = (select min((turnos->>y::text)::int) from unnest(p_candidatos) y);
    if v_cands is not null then
      vez := (sorteio_justo(p_sala_id, 'quem_comeca', v_cands, 1))[1];
      select entrou_em into vez_entrou from sala_jogadores where sala_id = p_sala_id and user_id = vez;
      turnos := turnos || jsonb_build_object(vez::text, (turnos->>vez::text)::int + 1);
    end if;
    return;
  end if;
  select j.user_id, j.entrou_em into vez, vez_entrou from sala_jogadores j
   where j.sala_id = p_sala_id and j.user_id = any(p_candidatos) and (turnos->>j.user_id::text)::int < p_limite
   order by (turnos->>j.user_id::text)::int,
            (j.entrou_em, j.user_id) <= (v_ult_t, v_ult),
            j.entrou_em, j.user_id
   limit 1;
  if vez is not null then
    turnos := turnos || jsonb_build_object(vez::text, (turnos->>vez::text)::int + 1);
  end if;
end $$;

-- quem está na sala agora (janela curta); se ninguém deu sinal, a janela larga
create or replace function rodada_aqui(p_sala_id uuid)
returns uuid[] language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid[];
begin
  v := rodada_presentes(p_sala_id);
  if cardinality(v) = 0 then v := rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id)); end if;
  return v;
end $$;

-- sorteia um item do banco sem repetir na sala (rodada_sala.usadas->jogo)
create or replace function rodada_sortear_itens(p_sala_id uuid, p_jogo text, p_qtd int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_usadas jsonb; v_itens jsonb;
begin
  select coalesce(usadas->p_jogo, '[]'::jsonb) into v_usadas from rodada_sala where sala_id = p_sala_id;
  if (select count(*) from rodada_itens i where i.jogo = p_jogo and not v_usadas ? (i.conteudo->>'palavra')) < p_qtd then
    v_usadas := '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(conteudo), '[]'::jsonb) into v_itens from (
    select conteudo from rodada_itens i where i.jogo = p_jogo and not v_usadas ? (i.conteudo->>'palavra')
     order by random() limit p_qtd) t;
  if jsonb_array_length(v_itens) < p_qtd then raise exception 'o banco de % esta vazio', p_jogo; end if;
  update rodada_sala set usadas = usadas || jsonb_build_object(p_jogo,
           v_usadas || (select jsonb_agg(x->'palavra') from jsonb_array_elements(v_itens) x))
   where sala_id = p_sala_id;
  return v_itens;
end $$;

-- ------------------------------------------------------------------ Jogo da Nota
create or replace function nota_abrir(p_sala_id uuid, p_n int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_aqui uuid[]; v_vez uuid; v_t timestamptz; v_turnos jsonb; v_tema jsonb; v_rodadas int; v_total int;
begin
  select estado into v_e from salas where id = p_sala_id;
  if cardinality(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) < 3 then
    perform rodada_fim_grupo(p_sala_id, 'Ficaram menos de 3 jogadores na sala.'); return;
  end if;
  v_aqui := rodada_aqui(p_sala_id);
  v_rodadas := (v_e->'config'->>'rodadas')::int;
  select e.vez, e.vez_entrou, e.turnos into v_vez, v_t, v_turnos from rodada_escolher(p_sala_id, v_e, v_aqui, v_rodadas) e;
  if v_vez is null then
    -- antes de encerrar, quem está com a tela apagada ainda tem a vez
    v_aqui := rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id));
    select e.vez, e.vez_entrou, e.turnos into v_vez, v_t, v_turnos from rodada_escolher(p_sala_id, v_e, v_aqui, v_rodadas) e;
  end if;
  if v_vez is null then perform rodada_fim_grupo(p_sala_id); return; end if;
  select p_n + coalesce(sum(greatest(v_rodadas - (v_turnos->>x::text)::int, 0)), 0) into v_total from unnest(v_aqui) x;
  v_tema := rodada_sortear_itens(p_sala_id, 'nota', 1)->0;
  insert into rodada_carta(sala_id, n, user_id, conteudo)
  values (p_sala_id, p_n, v_vez, jsonb_build_object('nota', floor(random() * 11)::int));
  update salas set estado = estado || jsonb_build_object('fase', 'palpite', 'n', p_n, 'carta_n', p_n, 'vez', v_vez,
           'ultimo', v_vez, 'ultimo_entrou', v_t, 'turnos', v_turnos, 'total', v_total,
           'tema', jsonb_build_object('tema', v_tema->>'palavra', 'zero', v_tema->>'zero', 'dez', v_tema->>'dez'),
           'responderam', '[]'::jsonb, 'resultado', null,
           'fim', to_jsonb(now() + make_interval(secs => (v_e->'config'->>'tempo')::int))),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function nota_revelar(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_vez uuid; v_nota int; v_palpites jsonb; v_placar jsonb; v_acertos jsonb := '[]'::jsonb;
        v_sumiu boolean; r record;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_vez := (v_e->>'vez')::uuid;
  v_placar := v_e->'placar';
  select (conteudo->>'nota')::int into v_nota from rodada_carta
   where sala_id = p_sala_id and n = (v_e->>'n')::int and user_id = v_vez;
  select coalesce(jsonb_object_agg(user_id::text, (dados->>'nota')::int), '{}'::jsonb) into v_palpites
    from rodada_resposta where sala_id = p_sala_id and n = (v_e->>'n')::int;
  v_sumiu := not v_vez = any(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id)));
  if not v_sumiu then
    for r in select user_id from rodada_resposta
              where sala_id = p_sala_id and n = (v_e->>'n')::int and (dados->>'nota')::int = v_nota order by user_id loop
      v_acertos := v_acertos || to_jsonb(r.user_id);
      v_placar := rodada_pontuar(v_placar, r.user_id, 1);
    end loop;
    v_placar := rodada_pontuar(v_placar, v_vez, jsonb_array_length(v_acertos));
  end if;
  update salas set estado = estado || jsonb_build_object('carta_n', (estado->>'carta_n')::int + 1, 'fase', 'resumo', 'placar', v_placar,
           'resultado', jsonb_build_object('nota', v_nota, 'palpites', v_palpites, 'acertos', v_acertos, 'anulada', v_sumiu),
           'fim', to_jsonb(now() + interval '15 seconds')),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function nota_acao(p_sala_id uuid, p_acao text, p_dados jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_e jsonb; v_lista jsonb; v_n int;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_n := (v_e->>'n')::int;
  if p_acao <> 'palpite' then raise exception 'acao invalida'; end if;
  if v_e->>'fase' <> 'palpite' then raise exception 'agora nao e hora disso'; end if;
  if (v_e->>'vez')::uuid = v_uid then raise exception 'quem tem a nota nao da palpite'; end if;
  if jsonb_typeof(p_dados->'nota') is distinct from 'number' or (p_dados->>'nota') !~ '^(10|[0-9])$' then
    raise exception 'o palpite vai de 0 a 10';
  end if;
  insert into rodada_resposta(sala_id, n, user_id, dados)
  values (p_sala_id, v_n, v_uid, jsonb_build_object('nota', (p_dados->>'nota')::int))
  on conflict (sala_id, n, user_id) do update set dados = excluded.dados;
  v_lista := v_e->'responderam';
  if not v_lista ? v_uid::text then
    v_lista := v_lista || to_jsonb(v_uid);
    update salas set estado = estado || jsonb_build_object('responderam', v_lista), atualizada_em = clock_timestamp()
     where id = p_sala_id;
  end if;
  if not exists (select 1 from unnest(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) x
                  where x <> (v_e->>'vez')::uuid and not v_lista ? x::text) then
    perform nota_revelar(p_sala_id);
  end if;
end $$;

-- ------------------------------------------------------------------ Quem Sou Eu
-- n = a volta (uma distribuição de personagens); carta_n = o turno.
-- A linha de cada pessoa em rodada_carta traz os personagens DOS OUTROS, nunca o dela.
create or replace function quemsoueu_cartas(p_sala_id uuid, p_n int, p_personagens jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into rodada_carta(sala_id, n, user_id, conteudo)
  select p_sala_id, p_n, j.user_id, jsonb_build_object('personagens', p_personagens - j.user_id::text)
    from sala_jogadores j where j.sala_id = p_sala_id
  on conflict (sala_id, n, user_id) do nothing;
end $$;

create or replace function quemsoueu_abrir(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_aqui uuid[]; v_n int; v_carta_n int; v_vez uuid; v_t timestamptz; v_mapa jsonb;
        v_itens jsonb; v_part jsonb; v_jogaram jsonb; v_dentro uuid[]; v_ult uuid; v_ult_t timestamptz;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_dentro := rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id));
  if cardinality(v_dentro) < 3 then
    perform rodada_fim_grupo(p_sala_id, 'Ficaram menos de 3 jogadores na sala.'); return;
  end if;
  v_aqui := rodada_aqui(p_sala_id);
  v_ult := (v_e->>'vez')::uuid;
  v_ult_t := (v_e->>'vez_entrou')::timestamptz;
  v_n := coalesce((v_e->>'n')::int, 0);
  v_carta_n := coalesce((v_e->>'carta_n')::int, 0) + 1;
  v_part := coalesce(v_e->'participantes', '[]'::jsonb);
  v_jogaram := coalesce(v_e->'jogaram', '[]'::jsonb);
  -- roda a partir de quem jogou por último; tela apagada vai para o fim da volta, mas não perde a vez
  select j.user_id, j.entrou_em into v_vez, v_t from sala_jogadores j
   where j.sala_id = p_sala_id and j.user_id = any(v_dentro) and v_part ? j.user_id::text and not v_jogaram ? j.user_id::text
   order by not (j.user_id = any(v_aqui)),
            case when v_ult is null then false else (j.entrou_em, j.user_id) <= (v_ult_t, v_ult) end,
            j.entrou_em, j.user_id limit 1;

  if v_vez is null then
    -- volta completa (ou primeira): personagens novos para quem está aqui
    if v_n >= (v_e->'config'->>'voltas')::int then perform rodada_fim_grupo(p_sala_id); return; end if;
    v_n := v_n + 1;
    v_itens := rodada_sortear_itens(p_sala_id, 'quemsoueu', cardinality(v_dentro));
    select jsonb_object_agg(x.u::text, v_itens->(x.i::int - 1)->>'palavra') into v_mapa
      from unnest(v_dentro) with ordinality x(u, i);
    v_part := to_jsonb(v_dentro);
    v_jogaram := '[]'::jsonb;
    perform quemsoueu_cartas(p_sala_id, v_n, v_mapa);
    -- o mapa completo fica na sala privada, para revelar; quem chega no meio espera a próxima volta
    update rodada_sala set fila = jsonb_build_array(v_mapa) where sala_id = p_sala_id;
    if v_ult is null then
      v_vez := (sorteio_justo(p_sala_id, 'quem_comeca', v_aqui, 1))[1];
      select entrou_em into v_t from sala_jogadores where sala_id = p_sala_id and user_id = v_vez;
    else
      select j.user_id, j.entrou_em into v_vez, v_t from sala_jogadores j
       where j.sala_id = p_sala_id and j.user_id = any(v_aqui)
       order by (j.entrou_em, j.user_id) <= (v_ult_t, v_ult), j.entrou_em, j.user_id limit 1;
    end if;
  end if;

  update salas set estado = estado || jsonb_build_object('fase', 'jogando', 'n', v_n, 'carta_n', v_carta_n,
           'vez', v_vez, 'vez_entrou', v_t, 'participantes', v_part, 'jogaram', v_jogaram || to_jsonb(v_vez), 'resultado', null,
           'carta_em', clock_timestamp(),
           'fim', to_jsonb(now() + make_interval(secs => (v_e->'config'->>'tempo')::int))),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function quemsoueu_revelar(p_sala_id uuid, p_acertou boolean, p_quem uuid default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_vez uuid; v_nome text; v_placar jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_vez := (v_e->>'vez')::uuid;
  select fila->0->>(v_vez::text) into v_nome from rodada_sala where sala_id = p_sala_id;
  v_placar := v_e->'placar';
  if p_acertou then v_placar := rodada_pontuar(v_placar, v_vez, 1); end if;
  update salas set estado = estado || jsonb_build_object('carta_n', (estado->>'carta_n')::int + 1, 'fase', 'resumo', 'placar', v_placar,
           'resultado', jsonb_build_object('uid', v_vez, 'personagem', v_nome, 'acertou', p_acertou, 'por', p_quem),
           'fim', to_jsonb(now() + interval '12 seconds')),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function quemsoueu_acao(p_sala_id uuid, p_acao text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_e jsonb; v_vez uuid;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_vez := (v_e->>'vez')::uuid;
  if p_acao not in ('acertou', 'passar') then raise exception 'acao invalida'; end if;
  if v_e->>'fase' <> 'jogando' then raise exception 'agora nao e hora disso'; end if;
  if p_acao = 'acertou' then
    if v_uid = v_vez then raise exception 'outra pessoa confirma o acerto'; end if;
    -- só quem recebeu os personagens sabe se a resposta está certa
    if not exists (select 1 from rodada_carta where sala_id = p_sala_id and n = (v_e->>'n')::int and user_id = v_uid) then
      raise exception 'voce entra no proximo turno';
    end if;
    if rodada_cedo(v_e) then return; end if;
    perform quemsoueu_revelar(p_sala_id, true, v_uid);
  else
    if v_uid <> v_vez and v_uid <> (select host_id from salas where id = p_sala_id) then
      raise exception 'so quem esta na vez ou o host passa';
    end if;
    if rodada_cedo(v_e) then return; end if;
    perform quemsoueu_revelar(p_sala_id, false, null);
  end if;
end $$;

-- ------------------------------------------------------------------ Papelitos
-- rodada_sala.fila = papéis que faltam na rodada (o primeiro é o da vez);
-- rodada_sala.usadas->'papelitos_todos' = o monte inteiro, embaralhado de novo a cada rodada.
create or replace function papelitos_misturar(p_lista jsonb)
returns jsonb language sql volatile set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x order by random()), '[]'::jsonb) from jsonb_array_elements(p_lista) x
$$;

-- abre o turno da equipe pedida; a rodada nova recomeça o monte
create or replace function papelitos_abrir_turno(p_sala_id uuid, p_n int, p_equipe text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_largos uuid[]; v_aqui uuid[]; v_eq jsonb; v_azul jsonb; v_verm jsonb; u uuid;
        v_na int; v_nv int; v_time uuid[]; v_vez uuid; v_t timestamptz; v_turnos jsonb; v_rodada int; v_placar jsonb;
        v_mov text; v_fila jsonb; v_outra text;
begin
  select estado into v_e from salas where id = p_sala_id;
  v_largos := rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id));
  if cardinality(v_largos) < 4 then
    perform rodada_fim_grupo(p_sala_id, 'Ficaram menos de 4 jogadores na sala.'); return;
  end if;
  v_azul := v_e->'equipes'->'azul';
  v_verm := v_e->'equipes'->'vermelha';
  -- quem chegou no meio entra no time menor
  for u in select j.user_id from sala_jogadores j where j.sala_id = p_sala_id and j.user_id = any(v_largos)
              and not v_azul ? j.user_id::text and not v_verm ? j.user_id::text order by j.entrou_em, j.user_id loop
    select count(*) into v_na from unnest(v_largos) x where v_azul ? x::text;
    select count(*) into v_nv from unnest(v_largos) x where v_verm ? x::text;
    if v_na <= v_nv then v_azul := v_azul || to_jsonb(u); else v_verm := v_verm || to_jsonb(u); end if;
  end loop;
  -- time com menos de 2 pessoas presentes recebe alguém do outro (há pelo menos 4 na sala)
  loop
    select count(*) into v_na from unnest(v_largos) x where v_azul ? x::text;
    select count(*) into v_nv from unnest(v_largos) x where v_verm ? x::text;
    exit when v_na >= 2 and v_nv >= 2;
    if v_na < v_nv then
      select x::text into v_mov from unnest(v_largos) with ordinality t(x, i) where v_verm ? x::text order by i desc limit 1;
      v_verm := v_verm - v_mov; v_azul := v_azul || to_jsonb(v_mov);
    else
      select x::text into v_mov from unnest(v_largos) with ordinality t(x, i) where v_azul ? x::text order by i desc limit 1;
      v_azul := v_azul - v_mov; v_verm := v_verm || to_jsonb(v_mov);
    end if;
  end loop;
  v_eq := jsonb_build_object('azul', v_azul, 'vermelha', v_verm);

  v_rodada := (v_e->>'rodada')::int;
  select fila into v_fila from rodada_sala where sala_id = p_sala_id;
  if jsonb_array_length(v_fila) = 0 then
    if v_rodada >= 3 then perform rodada_fim_grupo(p_sala_id); return; end if;
    v_rodada := v_rodada + 1;
    update rodada_sala set fila = papelitos_misturar(usadas->'papelitos_todos') where sala_id = p_sala_id;
  end if;

  -- o placar individual espelha o do time (ranking, histórico)
  v_placar := '{}'::jsonb;
  for u in select j.user_id from sala_jogadores j where j.sala_id = p_sala_id loop
    if v_azul ? u::text then v_placar := rodada_pontuar(v_placar, u, (v_e->'pontos'->>'azul')::int);
    elsif v_verm ? u::text then v_placar := rodada_pontuar(v_placar, u, (v_e->'pontos'->>'vermelha')::int);
    end if;
  end loop;

  -- quem dá as pistas: presente agora, no time da vez; se ninguém deu sinal há pouco, passa pro outro
  v_aqui := rodada_aqui(p_sala_id);
  v_time := array(select x from unnest(v_aqui) x where (v_eq->p_equipe) ? x::text);
  if cardinality(v_time) = 0 then
    v_outra := case p_equipe when 'azul' then 'vermelha' else 'azul' end;
    p_equipe := v_outra;
    v_time := array(select x from unnest(v_aqui) x where (v_eq->p_equipe) ? x::text);
  end if;
  select e.vez, e.vez_entrou, e.turnos into v_vez, v_t, v_turnos
    from rodada_escolher(p_sala_id, (v_e - 'ultimo') || jsonb_build_object(
           'ultimo', v_e->'ultimos'->p_equipe->'uid', 'ultimo_entrou', v_e->'ultimos'->p_equipe->'em'), v_time, 100000) e;
  if v_vez is null then perform rodada_fim_grupo(p_sala_id, 'Os times ficaram sem jogadores.'); return; end if;

  update salas set estado = estado || jsonb_build_object('fase', 'preparo', 'n', p_n, 'vez', v_vez,
           'equipe', p_equipe, 'equipes', v_eq, 'rodada', v_rodada, 'turnos', v_turnos, 'placar', v_placar,
           'ultimos', coalesce(v_e->'ultimos', '{}'::jsonb) || jsonb_build_object(p_equipe, jsonb_build_object('uid', v_vez, 'em', v_t)),
           'log', '[]'::jsonb, 'restam', (select jsonb_array_length(fila) from rodada_sala where sala_id = p_sala_id),
           'fim', to_jsonb(now() + interval '45 seconds')),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

-- entrega o papel da vez só a quem está dando as pistas
create or replace function papelitos_dar_carta(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_palavra text; v_carta_n int;
begin
  select estado into v_e from salas where id = p_sala_id;
  select fila->>0 into v_palavra from rodada_sala where sala_id = p_sala_id;
  v_carta_n := (v_e->>'carta_n')::int + 1;
  insert into rodada_carta(sala_id, n, user_id, conteudo)
  values (p_sala_id, (v_e->>'n')::int, (v_e->>'vez')::uuid, jsonb_build_object('palavra', v_palavra, 'carta_n', v_carta_n))
  on conflict (sala_id, n, user_id) do update set conteudo = excluded.conteudo;
  update salas set estado = estado || jsonb_build_object('carta_n', v_carta_n, 'carta_em', clock_timestamp()),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

create or replace function papelitos_fechar_turno(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  delete from rodada_carta where sala_id = p_sala_id and n = (v_e->>'n')::int;
  update salas set estado = estado || jsonb_build_object('carta_n', (estado->>'carta_n')::int + 1, 'fase', 'resumo', 'fim', to_jsonb(now() + interval '12 seconds'),
           'restam', (select jsonb_array_length(fila) from rodada_sala where sala_id = p_sala_id)),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
end $$;

-- o monte está completo (ou o prazo venceu): sorteia os times e começa
create or replace function papelitos_comecar(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_todos jsonb; v_azul jsonb; v_verm jsonb;
begin
  select estado into v_e from salas where id = p_sala_id;
  select coalesce(jsonb_agg(p), '[]'::jsonb) into v_todos
    from rodada_resposta r, jsonb_array_elements(r.dados->'papeis') p where r.sala_id = p_sala_id and r.n = 1;
  if jsonb_array_length(v_todos) < 6 then
    perform rodada_fim_grupo(p_sala_id, 'Poucos papelitos foram escritos.'); return;
  end if;
  select coalesce(jsonb_agg(u) filter (where i % 2 = 1), '[]'::jsonb), coalesce(jsonb_agg(u) filter (where i % 2 = 0), '[]'::jsonb)
    into v_azul, v_verm
    from (select u, row_number() over (order by random()) i from unnest(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) u) t;
  update rodada_sala set usadas = usadas || jsonb_build_object('papelitos_todos', v_todos),
         fila = papelitos_misturar(v_todos) where sala_id = p_sala_id;
  update salas set estado = estado || jsonb_build_object('equipes', jsonb_build_object('azul', v_azul, 'vermelha', v_verm),
           'rodada', 1, 'pontos', jsonb_build_object('azul', 0, 'vermelha', 0)) where id = p_sala_id;
  perform papelitos_abrir_turno(p_sala_id, 2, case when random() < 0.5 then 'azul' else 'vermelha' end);
end $$;

create or replace function papelitos_acao(p_sala_id uuid, p_acao text, p_dados jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_e jsonb; v_q int; v_papeis jsonb; v_norm text[]; v_lista jsonb; v_fila jsonb;
        v_palavra text; v_eq text; v_u text; v_placar jsonb; v_pontos int;
begin
  select estado into v_e from salas where id = p_sala_id;

  if p_acao = 'enviar' then
    if v_e->>'fase' <> 'escrita' then raise exception 'agora nao e hora de escrever'; end if;
    if exists (select 1 from rodada_resposta where sala_id = p_sala_id and n = 1 and user_id = v_uid) then return; end if;
    v_q := (v_e->'config'->>'quantidade')::int;
    v_papeis := p_dados->'papeis';
    if jsonb_typeof(v_papeis) is distinct from 'array' then raise exception 'escreva os % papelitos', v_q; end if;
    -- incompleto só vale no fim do prazo (o app manda sozinho o que já estava escrito)
    if jsonb_array_length(v_papeis) not between 1 and v_q
       or (jsonb_array_length(v_papeis) < v_q and now() < (v_e->>'fim')::timestamptz - interval '10 seconds') then
      raise exception 'escreva os % papelitos', v_q;
    end if;
    if exists (select 1 from jsonb_array_elements(v_papeis) p
                where jsonb_typeof(p) <> 'string' or char_length(trim(p #>> '{}')) not between 1 and 40
                   or respostas_norm(p #>> '{}') = '') then
      raise exception 'cada papelito tem de 1 a 40 letras';
    end if;
    select jsonb_agg(trim(p)), array_agg(respostas_norm(p)) into v_papeis, v_norm from jsonb_array_elements_text(v_papeis) p;
    if (select count(distinct x) from unnest(v_norm) x) < cardinality(v_norm)
       or exists (select 1 from rodada_resposta r, jsonb_array_elements_text(r.dados->'papeis') p
                   where r.sala_id = p_sala_id and r.n = 1 and respostas_norm(p) = any(v_norm)) then
      raise exception 'tem papelito repetido, troque por outro';
    end if;
    insert into rodada_resposta(sala_id, n, user_id, dados) values (p_sala_id, 1, v_uid, jsonb_build_object('papeis', v_papeis));
    v_lista := v_e->'enviaram' || to_jsonb(v_uid);
    update salas set estado = estado || jsonb_build_object('enviaram', v_lista), atualizada_em = clock_timestamp()
     where id = p_sala_id;
    if cardinality(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) >= 4
       and not exists (select 1 from unnest(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) x where not v_lista ? x::text) then
      perform papelitos_comecar(p_sala_id);
    end if;
    return;
  end if;

  if (v_e->>'vez')::uuid is distinct from v_uid then raise exception 'so quem esta na vez'; end if;
  if p_acao = 'comecar' then
    if v_e->>'fase' <> 'preparo' then raise exception 'agora nao e hora disso'; end if;
    update salas set estado = estado || jsonb_build_object('fase', 'jogando',
             'fim', to_jsonb(now() + make_interval(secs => (estado->'config'->>'tempo')::int))) where id = p_sala_id;
    perform papelitos_dar_carta(p_sala_id);
    return;
  end if;
  if p_acao not in ('acertou', 'pular') then raise exception 'acao invalida'; end if;
  if v_e->>'fase' <> 'jogando' then raise exception 'agora nao e hora disso'; end if;
  if now() >= (v_e->>'fim')::timestamptz then
    -- acabou o tempo: nada de papelito novo
    update rodada_sala set fila = (fila - 0) || (fila->0) where sala_id = p_sala_id and jsonb_array_length(fila) > 1;
    perform papelitos_fechar_turno(p_sala_id);
    return;
  end if;
  if rodada_cedo(v_e) then return; end if;
  select fila, fila->>0 into v_fila, v_palavra from rodada_sala where sala_id = p_sala_id;
  if p_acao = 'pular' then
    if jsonb_array_length(v_fila) < 2 then return; end if;
    update rodada_sala set fila = (v_fila - 0) || (v_fila->0) where sala_id = p_sala_id;
    perform papelitos_dar_carta(p_sala_id);
    return;
  end if;

  update rodada_sala set fila = v_fila - 0 where sala_id = p_sala_id;
  v_eq := v_e->>'equipe';
  v_pontos := (v_e->'pontos'->>v_eq)::int + 1;
  v_placar := v_e->'placar';
  for v_u in select jsonb_array_elements_text(v_e->'equipes'->v_eq) loop
    v_placar := coalesce(v_placar, '{}'::jsonb) || jsonb_build_object(v_u, v_pontos);
  end loop;
  -- só o que foi acertado vira público
  update salas set estado = estado || jsonb_build_object('pontos', jsonb_set(estado->'pontos', array[v_eq], to_jsonb(v_pontos)),
           'placar', v_placar, 'log', (estado->'log') || to_jsonb(v_palavra), 'restam', jsonb_array_length(v_fila) - 1)
   where id = p_sala_id;
  if jsonb_array_length(v_fila) = 1 then perform papelitos_fechar_turno(p_sala_id);
  else perform papelitos_dar_carta(p_sala_id); end if;
end $$;

-- ------------------------------------------------------------------ portões (chamados pela 034)
create or replace function rodada_iniciar_grupo(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_cfg jsonb;
begin
  select * into v_s from salas where id = p_sala_id;
  if v_s.jogo = 'papelitos' and (select count(*) from sala_jogadores where sala_id = p_sala_id) < 4 then
    raise exception 'precisa de pelo menos 4 jogadores';
  end if;
  v_cfg := rodada_config_grupo(v_s.jogo, coalesce(v_s.estado->'config', '{}'::jsonb));
  -- nada da partida anterior sobra (usadas fica: evita repetir tema e personagem)
  update rodada_sala set fila = '[]'::jsonb, ponteiro = 0, usadas = usadas - 'papelitos_todos' where sala_id = p_sala_id;
  delete from rodada_resposta where sala_id = p_sala_id;
  delete from rodada_carta where sala_id = p_sala_id;
  update salas set status = 'em_andamento',
         estado = jsonb_build_object('config', v_cfg, 'turnos', '{}'::jsonb,
           'placar', (select jsonb_object_agg(user_id::text, 0) from sala_jogadores where sala_id = p_sala_id)),
         atualizada_em = clock_timestamp()
   where id = p_sala_id;
  if cardinality(rodada_presentes(p_sala_id, rodada_janela_larga(p_sala_id))) < (case when v_s.jogo = 'papelitos' then 4 else 3 end) then
    raise exception 'precisa de pelo menos % jogadores presentes', case when v_s.jogo = 'papelitos' then 4 else 3 end;
  end if;
  if v_s.jogo = 'nota' then perform nota_abrir(p_sala_id, 1);
  elsif v_s.jogo = 'quemsoueu' then perform quemsoueu_abrir(p_sala_id);
  else
    update salas set estado = estado || jsonb_build_object('fase', 'escrita', 'n', 1, 'carta_n', 1, 'vez', null,
             'enviaram', '[]'::jsonb, 'fim', to_jsonb(now() + interval '180 seconds'))
     where id = p_sala_id;
  end if;
end $$;

create or replace function rodada_acao_grupo(p_sala_id uuid, p_acao text, p_dados jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_jogo text;
begin
  select jogo into v_jogo from salas where id = p_sala_id;
  if octet_length(coalesce(p_dados, '{}'::jsonb)::text) > 2000 then raise exception 'dados grandes demais'; end if;
  if v_jogo = 'nota' then perform nota_acao(p_sala_id, p_acao, p_dados);
  elsif v_jogo = 'quemsoueu' then perform quemsoueu_acao(p_sala_id, p_acao);
  else perform papelitos_acao(p_sala_id, p_acao, p_dados);
  end if;
end $$;

-- prazo vencido (rodada_avancar já conferiu o relógio)
create or replace function rodada_avancar_grupo(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_e jsonb; v_outra text;
begin
  select * into v_s from salas where id = p_sala_id;
  v_e := v_s.estado;
  if v_s.jogo = 'nota' then
    if v_e->>'fase' = 'palpite' then perform nota_revelar(p_sala_id);
    elsif v_e->>'fase' = 'resumo' then perform nota_abrir(p_sala_id, (v_e->>'n')::int + 1);
    end if;
  elsif v_s.jogo = 'quemsoueu' then
    if v_e->>'fase' = 'jogando' then perform quemsoueu_revelar(p_sala_id, false, null);
    elsif v_e->>'fase' = 'resumo' then perform quemsoueu_abrir(p_sala_id);
    end if;
  else
    v_outra := case v_e->>'equipe' when 'azul' then 'vermelha' else 'azul' end;
    case v_e->>'fase'
      when 'escrita' then perform papelitos_comecar(p_sala_id);
      when 'jogando' then
        -- o papel que ficou na mão vai para o fim do monte, sem ser revelado
        update rodada_sala set fila = (fila - 0) || (fila->0) where sala_id = p_sala_id and jsonb_array_length(fila) > 1;
        perform papelitos_fechar_turno(p_sala_id);
      -- preparo vencido = pessoa ausente: a vez passa
      when 'preparo' then perform papelitos_abrir_turno(p_sala_id, (v_e->>'n')::int + 1, v_outra);
      when 'resumo' then perform papelitos_abrir_turno(p_sala_id, (v_e->>'n')::int + 1, v_outra);
      else null;
    end case;
  end if;
end $$;

-- host não espera quem saiu ou travou: fecha a fase que aguarda todo mundo
create or replace function rodada_seguir(p_sala_id uuid, p_n int, p_carta_n int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_fase text;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pode seguir sem quem falta'; end if;
  v_fase := v_s.estado->>'fase';
  if v_s.status <> 'em_andamento' or p_n is distinct from (v_s.estado->>'n')::int
     or p_carta_n is distinct from (v_s.estado->>'carta_n')::int
     or not coalesce((v_s.jogo = 'impostor' and v_fase in ('papel', 'votacao'))
                  or (v_s.jogo = 'nota' and v_fase = 'palpite')
                  or (v_s.jogo = 'papelitos' and v_fase = 'escrita'), false) then
    return v_s.estado;
  end if;
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '1 second')) where id = p_sala_id;
  return rodada_avancar(p_sala_id, p_n, p_carta_n);
end $$;

-- o próprio palpite, para a tela voltar certa depois de recarregar
create or replace function nota_meu_palpite(p_sala_id uuid, p_n int)
returns int language sql stable security definer set search_path = public, pg_temp as $$
  select (dados->>'nota')::int from rodada_resposta where sala_id = p_sala_id and n = p_n and user_id = auth.uid()
$$;

revoke all on function rodada_seguir(uuid,int,int), nota_meu_palpite(uuid,int) from public, anon;
grant execute on function rodada_seguir(uuid,int,int), nota_meu_palpite(uuid,int) to authenticated;

revoke all on function
  rodada_int(jsonb,text,int), rodada_config_grupo(text,jsonb), rodada_fim_grupo(uuid,text), rodada_pontuar(jsonb,uuid,int),
  rodada_escolher(uuid,jsonb,uuid[],int), rodada_aqui(uuid), rodada_sortear_itens(uuid,text,int),
  nota_abrir(uuid,int), nota_revelar(uuid), nota_acao(uuid,text,jsonb),
  quemsoueu_cartas(uuid,int,jsonb), quemsoueu_abrir(uuid), quemsoueu_revelar(uuid,boolean,uuid), quemsoueu_acao(uuid,text),
  papelitos_misturar(jsonb), papelitos_abrir_turno(uuid,int,text), papelitos_dar_carta(uuid), papelitos_fechar_turno(uuid),
  papelitos_comecar(uuid), papelitos_acao(uuid,text,jsonb),
  rodada_iniciar_grupo(uuid), rodada_acao_grupo(uuid,text,jsonb), rodada_avancar_grupo(uuid)
  from public, anon, authenticated;
