-- Efeito Manada: resposta parecida vale, fase de revisão do host, relógio e pergunta sem repetir (B8).
-- Rode depois de db/037. Aplicar sem partida de Manada em andamento (as fases mudaram).

-- Singular aproximado, palavra por palavra. Só serve de CHAVE: basta singular e plural darem no mesmo.
create or replace function manada_palavra(w text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case
    when length(w) <= 3 then w
    when w in ('pais', 'mare') then w
    when w = 'paises' then 'pais'
    when w = 'maes' then 'mae'
    when w ~ '(oes|aes)$' then left(w, -3) || 'ao'
    when length(w) >= 5 and w ~ '(ais|eis|ois)$' then left(w, -2) || 'l'
    when w ~ 'ns$' then left(w, -2) || 'm'
    else case when regexp_replace(w, 's$', '') ~ '^.{2,}[rz]e$' then left(regexp_replace(w, 's$', ''), -1)
              else regexp_replace(w, 's$', '') end
  end
$$;

create or replace function manada_base(p_texto text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select coalesce(string_agg(manada_palavra(w), ' ' order by i), '')
    from unnest(string_to_array(respostas_sem_artigo(respostas_norm(p_texto)), ' ')) with ordinality t(w, i)
$$;

-- Resposta só de emoji/símbolo não vira vazio (senão todas cairiam no mesmo grupo).
create or replace function manada_chave(p_texto text)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when manada_base(p_texto) = '' then lower(regexp_replace(coalesce(p_texto, ''), '\s+', '', 'g'))
    else coalesce((select canonico from sinonimos where termo = manada_base(p_texto)), manada_base(p_texto)) end
$$;

-- Erro de digitação que junta sozinho, palavra por palavra. Nunca junta se os números mudam ou se a
-- diferença é só o a/o final (gênero só sugere). Palavra diferente precisa ter 7+ letras (quinta/quarta não).
create or replace function manada_digitacao(a text, b text)
returns boolean language sql immutable set search_path = public, pg_temp as $$
  select regexp_replace(a, '\D', '', 'g') = regexp_replace(b, '\D', '', 'g') and (
    (length(replace(a, ' ', '')) >= 7 and replace(a, ' ', '') = replace(b, ' ', ''))
    or (cardinality(string_to_array(a, ' ')) = cardinality(string_to_array(b, ' '))
      and (select count(*) filter (where x <> y) = 1
             and bool_and(x = y or (least(length(x), length(y)) >= 7
                   and not (length(x) = length(y) and left(x, -1) = left(y, -1) and right(x, 1) in ('a','o') and right(y, 1) in ('a','o'))
                   and y <> x || 'a' and x <> y || 'a'
                   and respostas_dist(x, y) <= case when least(length(x), length(y)) >= 12 then 2 else 1 end))
             from unnest(string_to_array(a, ' '), string_to_array(b, ' ')) t(x, y))))
$$;

-- Só SUGERE ao host: gênero (gato/gata) ou 1 letra em palavra curta com a mesma inicial (gato/pato não entra).
create or replace function manada_parecida(a text, b text)
returns boolean language sql immutable set search_path = public, pg_temp as $$
  select (length(a) = length(b) and length(a) >= 4 and left(a, -1) = left(b, -1) and right(a, 1) in ('a','o') and right(b, 1) in ('a','o'))
      or (least(length(a), length(b)) >= 4 and left(a, 1) = left(b, 1) and respostas_dist(a, b) = 1)
$$;

-- Grupos e sugestões da revisão, sempre recalculados das respostas guardadas.
create or replace function manada_quadro(p_sala_id uuid, p_rodada int)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with g as (
    select r.resposta_normalizada as id, count(*) as tamanho,
           count(distinct manada_chave(r.resposta_texto)) > 1 as juntou,
           jsonb_agg(jsonb_build_object('user_id', r.user_id, 'nome', j.nome, 'resposta_texto', r.resposta_texto) order by j.entrou_em, r.user_id) as membros
      from manada_respostas r join sala_jogadores j on j.sala_id = r.sala_id and j.user_id = r.user_id
     where r.sala_id = p_sala_id and r.rodada = p_rodada
     group by r.resposta_normalizada)
  select jsonb_build_object(
    'grupos', coalesce((select jsonb_agg(to_jsonb(g) order by tamanho desc, id) from g), '[]'::jsonb),
    'sugestoes', coalesce((select jsonb_agg(jsonb_build_array(a.id, b.id) order by a.id, b.id)
                             from g a join g b on a.id < b.id and manada_parecida(a.id, b.id)), '[]'::jsonb))
$$;

-- Fecha as respostas: junta os erros de digitação e abre a revisão.
create or replace function manada_abrir_revisao(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_rod int;
begin
  select * into v_s from salas where id = p_sala_id;
  v_rod := (v_s.estado->>'rodada')::int;
  -- foto dos grupos de chave igual; cada grupo liga no MAIOR parecido (empate: alfabético). Sem corrente:
  -- quem recebe outro não é movido.
  with g as (
    select resposta_normalizada as chave, count(*) as tam, array_agg(distinct manada_base(resposta_texto)) as bases
      from manada_respostas
     where sala_id = p_sala_id and rodada = v_rod group by resposta_normalizada),
  alvo as (
    select a.chave as de, (
      select b.chave from g b
       where (b.tam > a.tam or (b.tam = a.tam and b.chave < a.chave))
         -- compara o que foi digitado, não só o canônico do sinônimo
         and exists (select 1 from unnest(a.bases) x, unnest(b.bases) y where manada_digitacao(x, y))
       order by b.tam desc, b.chave limit 1) as para
      from g a)
  update manada_respostas r set resposta_normalizada = x.para
    from alvo x
   where r.sala_id = p_sala_id and r.rodada = v_rod and r.resposta_normalizada = x.de and x.para is not null
     and not exists (select 1 from alvo y where y.de = x.para and y.para is not null);

  update salas set estado = estado || jsonb_build_object('fase', 'revisao', 'n', coalesce((estado->>'n')::int, 0) + 1,
      'fim', clock_timestamp() + interval '30 seconds', 'revisao', manada_quadro(p_sala_id, v_rod)),
    atualizada_em = clock_timestamp() where id = p_sala_id;
end $$;

-- Pergunta nova, sem repetir na sala (a lista sobrevive a "Nova partida").
create or replace function manada_nova_pergunta(p_sala_id uuid, p_rodada int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_usadas jsonb; v_id int; v_texto text;
begin
  insert into rodada_sala (sala_id) values (p_sala_id) on conflict (sala_id) do nothing;
  select coalesce(usadas->'manada', '[]'::jsonb) into v_usadas from rodada_sala where sala_id = p_sala_id;
  select id, texto into v_id, v_texto from manada_perguntas where not v_usadas @> to_jsonb(id) order by random() limit 1;
  if v_id is null then
    v_usadas := '[]'::jsonb;
    select id, texto into v_id, v_texto from manada_perguntas
     where texto is distinct from (select estado->>'pergunta' from salas where id = p_sala_id) order by random() limit 1;
  end if;
  update rodada_sala set usadas = jsonb_set(coalesce(usadas, '{}'::jsonb), '{manada}', v_usadas || to_jsonb(v_id)) where sala_id = p_sala_id;
  update salas set estado = estado || jsonb_build_object('rodada', p_rodada, 'pergunta', v_texto, 'fase', 'respondendo',
      'n', coalesce((estado->>'n')::int, 0) + 1, 'fim', clock_timestamp() + interval '60 seconds',
      'jogadores_confirmados', 0, 'total_jogadores', (select count(*) from sala_jogadores where sala_id = p_sala_id),
      'revelado', false, 'resultado_rodada', null, 'revisao', null),
    atualizada_em = clock_timestamp() where id = p_sala_id;
end $$;

create or replace function iniciar_partida_manada(p_sala_id uuid, p_total_jogadores int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from manada_respostas where sala_id = p_sala_id;
  update salas set status = 'em_andamento',
      estado = jsonb_build_object('pontuacoes', '{}'::jsonb, 'vaca_rosa', null, 'vencedor', null),
      atualizada_em = clock_timestamp()
   where id = p_sala_id;
  perform manada_nova_pergunta(p_sala_id, 1);
  update salas set estado = estado || jsonb_build_object('total_jogadores', p_total_jogadores) where id = p_sala_id;
  return (select estado from salas where id = p_sala_id);
end $$;

create or replace function calcular_resultado_manada(p_sala_id uuid, p_rodada int)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sala salas%rowtype; v_grupos jsonb; v_max int; v_no_max int; v_sozinhos int; v_manada text;
  v_pontos jsonb; v_vaca uuid; v_vencedor uuid; v_uid uuid;
begin
  select * into v_sala from salas where id = p_sala_id;
  v_grupos := manada_quadro(p_sala_id, p_rodada)->'grupos';
  select max((g->>'tamanho')::int), count(*) filter (where (g->>'tamanho')::int = 1)
    into v_max, v_sozinhos from jsonb_array_elements(v_grupos) g;
  select count(*), min(g->>'id') into v_no_max, v_manada from jsonb_array_elements(v_grupos) g where (g->>'tamanho')::int = v_max;
  if v_no_max is distinct from 1 then v_manada := null; end if;   -- empate no topo: ninguém pontua

  v_pontos := coalesce(v_sala.estado->'pontuacoes', '{}'::jsonb);
  for v_uid in
    select (m->>'user_id')::uuid from jsonb_array_elements(v_grupos) g, jsonb_array_elements(g->'membros') m where g->>'id' = v_manada
  loop
    v_pontos := jsonb_set(v_pontos, array[v_uid::text], to_jsonb(coalesce((v_pontos->>(v_uid::text))::int, 0) + 1));
  end loop;

  if v_sozinhos = 1 then
    select (g->'membros'->0->>'user_id')::uuid into v_vaca from jsonb_array_elements(v_grupos) g where (g->>'tamanho')::int = 1;
  else
    v_vaca := nullif(v_sala.estado->>'vaca_rosa', '')::uuid;
  end if;

  -- 8+ e sem a Vaca Rosa: o MAIOR placar vence; empate no topo joga mais uma.
  with c as (
    select key::uuid as uid, value::int as pts from jsonb_each_text(v_pontos)
     where value::int >= 8 and key::uuid is distinct from v_vaca
       and exists (select 1 from sala_jogadores j where j.sala_id = p_sala_id and j.user_id = key::uuid))
  select case when count(*) = 1 then (array_agg(uid))[1] end into v_vencedor from c where pts = (select max(pts) from c);

  return jsonb_build_object(
    'resultado_rodada', jsonb_build_object('rodada', p_rodada,
      'grupos', (select coalesce(jsonb_agg(g || jsonb_build_object('normalizada', g->>'id')), '[]'::jsonb) from jsonb_array_elements(v_grupos) g),
      'manada_normalizada', v_manada, 'vaca_rosa_transferida', v_sozinhos = 1),
    'pontuacoes', v_pontos, 'vaca_rosa', v_vaca, 'vencedor', v_vencedor);
end $$;

-- p_n = número da fase que o celular estava vendo: resposta em voo não cai na pergunta trocada
drop function if exists confirmar_resposta(uuid,text);
create or replace function confirmar_resposta(p_sala_id uuid, p_texto text, p_n int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_s salas%rowtype; v_rod int; v_texto text := btrim(left(btrim(coalesce(p_texto, '')), 60)); v_resp int;
begin
  if v_uid is null then raise exception 'sessao anonima ausente'; end if;
  if v_texto = '' then raise exception 'resposta nao pode ser vazia'; end if;
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'manada' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'em_andamento' then raise exception 'partida nao esta em andamento'; end if;
  if v_s.estado->>'fase' is distinct from 'respondendo' then raise exception 'o tempo de responder acabou'; end if;
  if p_n is not null and p_n is distinct from (v_s.estado->>'n')::int then return jsonb_build_object('ignorado', true); end if;
  v_rod := (v_s.estado->>'rodada')::int;
  insert into manada_respostas (sala_id, rodada, user_id, resposta_texto, resposta_normalizada, confirmada)
  values (p_sala_id, v_rod, v_uid, v_texto, manada_chave(v_texto), true)
  on conflict (sala_id, rodada, user_id) do update
    set resposta_texto = excluded.resposta_texto, resposta_normalizada = excluded.resposta_normalizada, confirmada = true;
  -- quem responde está presente, mesmo sem batimento recente
  insert into sala_presenca (sala_id, user_id, visto) values (p_sala_id, v_uid, clock_timestamp())
    on conflict (sala_id, user_id) do update set visto = excluded.visto;
  select count(*) into v_resp from manada_respostas where sala_id = p_sala_id and rodada = v_rod;
  update salas set estado = estado || jsonb_build_object('jogadores_confirmados', v_resp, 'total_jogadores', (select count(*) from sala_jogadores where sala_id = p_sala_id)),
    atualizada_em = clock_timestamp() where id = p_sala_id;
  -- antes do prazo só fecha quando todos da sala responderam
  if not exists (select 1 from sala_jogadores j where j.sala_id = p_sala_id and not exists (
       select 1 from manada_respostas r where r.sala_id = p_sala_id and r.rodada = v_rod and r.user_id = j.user_id)) then
    perform manada_abrir_revisao(p_sala_id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Prazo das respostas (qualquer celular chama; repetir não faz nada).
create or replace function manada_avancar(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_rod int;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'manada' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'em_andamento' or v_s.estado->>'fase' is distinct from 'respondendo'
     or clock_timestamp() < (v_s.estado->>'fim')::timestamptz then return jsonb_build_object('ok', false); end if;
  v_rod := (v_s.estado->>'rodada')::int;
  if exists (select 1 from manada_respostas where sala_id = p_sala_id and rodada = v_rod) then
    perform manada_abrir_revisao(p_sala_id);
  else
    perform manada_nova_pergunta(p_sala_id, v_rod);   -- ninguém respondeu: troca a pergunta
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Revisão: p_acao = 'juntar' {de, para} | 'separar' {user} | 'confirmar'. Só ids, nunca grupos vindos do cliente.
create or replace function manada_revisar(p_sala_id uuid, p_n int, p_acao text, p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_s salas%rowtype; v_rod int; v_manda boolean; v_r jsonb; v_de text; v_para text;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'manada' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'em_andamento' or v_s.estado->>'fase' is distinct from 'revisao'
     or p_n is distinct from (v_s.estado->>'n')::int then return jsonb_build_object('ignorado', true); end if;
  v_rod := (v_s.estado->>'rodada')::int;
  v_manda := v_s.host_id = v_uid or sala_host_ausente(p_sala_id);

  if p_acao = 'confirmar' then
    if not v_manda and clock_timestamp() < (v_s.estado->>'fim')::timestamptz then raise exception 'so o host confirma por enquanto'; end if;
    v_r := calcular_resultado_manada(p_sala_id, v_rod);
    update salas set status = case when v_r->>'vencedor' is not null then 'finalizado' else status end,
        estado = (estado - 'revisao') || jsonb_build_object('fase', 'revelado', 'n', p_n + 1, 'fim', null, 'revelado', true,
          'resultado_rodada', v_r->'resultado_rodada', 'pontuacoes', v_r->'pontuacoes', 'vaca_rosa', v_r->'vaca_rosa', 'vencedor', v_r->'vencedor'),
        atualizada_em = clock_timestamp()
     where id = p_sala_id;
    return jsonb_build_object('ok', true);
  end if;

  if not v_manda then raise exception 'so o host junta ou separa respostas'; end if;
  if p_acao = 'juntar' then
    v_de := p_dados->>'de'; v_para := p_dados->>'para';
    if v_de = v_para or not exists (select 1 from manada_respostas where sala_id = p_sala_id and rodada = v_rod and resposta_normalizada = v_para) then
      return jsonb_build_object('ignorado', true);
    end if;
    update manada_respostas set resposta_normalizada = v_para where sala_id = p_sala_id and rodada = v_rod and resposta_normalizada = v_de;
  elsif p_acao = 'separar' then
    -- chave própria ("#" nunca sai de manada_chave de texto com letra)
    update manada_respostas set resposta_normalizada = '#' || user_id::text
     where sala_id = p_sala_id and rodada = v_rod and user_id::text = p_dados->>'user';
  else
    raise exception 'acao invalida';
  end if;
  update salas set estado = estado || jsonb_build_object('revisao', manada_quadro(p_sala_id, v_rod)), atualizada_em = clock_timestamp()
   where id = p_sala_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function proxima_rodada(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'manada' then raise exception 'sala nao encontrada'; end if;
  if not exists (select 1 from sala_jogadores where sala_id = p_sala_id and user_id = auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.host_id is distinct from auth.uid() and not sala_host_ausente(p_sala_id) then raise exception 'so o host pode avancar a rodada'; end if;
  if v_s.status <> 'em_andamento' or not coalesce((v_s.estado->>'revelado')::boolean, false) then return jsonb_build_object('ignorado', true); end if;
  perform manada_nova_pergunta(p_sala_id, (v_s.estado->>'rodada')::int + 1);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function manada_palavra(text), manada_base(text), manada_chave(text), manada_digitacao(text,text), manada_parecida(text,text),
  manada_quadro(uuid,int), manada_abrir_revisao(uuid), manada_nova_pergunta(uuid,int), iniciar_partida_manada(uuid,int), calcular_resultado_manada(uuid,int)
  from public, anon, authenticated;
revoke all on function confirmar_resposta(uuid,text,int), manada_avancar(uuid), manada_revisar(uuid,int,text,jsonb), proxima_rodada(uuid) from public, anon;
grant execute on function confirmar_resposta(uuid,text,int), manada_avancar(uuid), manada_revisar(uuid,int,text,jsonb), proxima_rodada(uuid) to authenticated;

-- Partida começada antes desta migration não tem fase: volta pro lobby em vez de travar.
delete from manada_respostas where sala_id in (select id from salas where jogo = 'manada' and status = 'em_andamento' and estado->>'fase' is null);
update salas set status = 'lobby', estado = '{}'::jsonb, atualizada_em = clock_timestamp()
 where jogo = 'manada' and status = 'em_andamento' and estado->>'fase' is null;

-- Sinônimos (gerado de src/data/sinonimos.js). Chave e canônico passam pela mesma normalização da resposta.
insert into sinonimos (termo, canonico)
select distinct on (manada_base(t)) manada_base(t), manada_base(c)
  from (values
  ('aipim', 'mandioca'),
  ('macaxeira', 'mandioca'),
  ('mexerica', 'tangerina'),
  ('bergamota', 'tangerina'),
  ('mimosa', 'tangerina'),
  ('poncã', 'tangerina'),
  ('ponkan', 'tangerina'),
  ('jerimum', 'abóbora'),
  ('pãozinho', 'pão francês'),
  ('cacetinho', 'pão francês'),
  ('pão de sal', 'pão francês'),
  ('carioquinha', 'pão francês'),
  ('média de padaria', 'pão francês'),
  ('pãozinho de queijo', 'pão de queijo'),
  ('pdq', 'pão de queijo'),
  ('cachorro quente', 'cachorro-quente'),
  ('hot dog', 'cachorro-quente'),
  ('hotdog', 'cachorro-quente'),
  ('dogão', 'cachorro-quente'),
  ('hamburger', 'hambúrguer'),
  ('burger', 'hambúrguer'),
  ('hamburguer artesanal', 'hambúrguer'),
  ('xis burguer', 'x-burguer'),
  ('cheeseburger', 'x-burguer'),
  ('cheeseburguer', 'x-burguer'),
  ('cheese salada', 'x-salada'),
  ('xis salada', 'x-salada'),
  ('xis tudo', 'x-tudo'),
  ('batata-frita', 'batata frita'),
  ('fritas', 'batata frita'),
  ('batatinha frita', 'batata frita'),
  ('batatinha', 'batata frita'),
  ('polentinha', 'polenta frita'),
  ('linguicinha', 'linguiça'),
  ('picanhazinha', 'picanha'),
  ('vazio', 'fraldinha'),
  ('coraçãozinho', 'coração de frango'),
  ('coração de galinha', 'coração de frango'),
  ('coraçãozinho de frango', 'coração de frango'),
  ('galinha assada', 'frango'),
  ('franguinho', 'frango'),
  ('boi ralado', 'carne moída'),
  ('guisado', 'carne moída'),
  ('carne de sol', 'carne seca'),
  ('charque', 'carne seca'),
  ('jabá', 'carne seca'),
  ('churras', 'churrasco'),
  ('churrasquinho', 'churrasco'),
  ('churrascada', 'churrasco'),
  ('espeto', 'espetinho'),
  ('churrasquinho de gato', 'espetinho'),
  ('feijuca', 'feijoada'),
  ('arroz com feijão', 'arroz e feijão'),
  ('feijão com arroz', 'arroz e feijão'),
  ('feijão e arroz', 'arroz e feijão'),
  ('macarronada', 'macarrão'),
  ('massa', 'macarrão'),
  ('lazanha', 'lasanha'),
  ('strogonoff', 'estrogonofe'),
  ('strogonofe', 'estrogonofe'),
  ('estrogonoff', 'estrogonofe'),
  ('stroganoff', 'estrogonofe'),
  ('parmigiana', 'parmegiana'),
  ('à parmegiana', 'parmegiana'),
  ('bife à parmegiana', 'parmegiana'),
  ('risotto', 'risoto'),
  ('susho', 'sushi'),
  ('comida japonesa', 'sushi'),
  ('japa', 'sushi'),
  ('yakissoba', 'yakisoba'),
  ('yakisoba de frango', 'yakisoba'),
  ('macarrão instantâneo', 'miojo'),
  ('lamen', 'miojo'),
  ('nissin', 'miojo'),
  ('calabresa', 'pizza de calabresa'),
  ('mussarela', 'pizza de mussarela'),
  ('muçarela', 'pizza de mussarela'),
  ('mozarela', 'pizza de mussarela'),
  ('mozzarella', 'pizza de mussarela'),
  ('marguerita', 'pizza de marguerita'),
  ('margherita', 'pizza de marguerita'),
  ('margarita', 'pizza de marguerita'),
  ('quatro queijos', 'pizza de quatro queijos'),
  ('4 queijos', 'pizza de quatro queijos'),
  ('portuguesa', 'pizza portuguesa'),
  ('frango com catupiry', 'pizza de frango com catupiry'),
  ('frango catupiry', 'pizza de frango com catupiry'),
  ('requeijão cremoso', 'catupiry'),
  ('requeijão', 'catupiry'),
  ('peperoni', 'pepperoni'),
  ('peperone', 'pepperoni'),
  ('pizza doce de chocolate', 'pizza de chocolate'),
  ('anchova', 'aliche'),
  ('alici', 'aliche'),
  ('pastel de carne moída', 'pastel de carne'),
  ('pastel de mussarela', 'pastel de queijo'),
  ('coxinha de frango', 'coxinha'),
  ('kibe', 'quibe'),
  ('esfirra', 'esfiha'),
  ('sfiha', 'esfiha'),
  ('esfiha aberta', 'esfiha'),
  ('pastel de bacalhau português', 'bolinho de bacalhau'),
  ('torresminho', 'torresmo'),
  ('amendoinzinho', 'amendoim'),
  ('mendorato', 'amendoim'),
  ('chips', 'salgadinho'),
  ('cheetos', 'salgadinho'),
  ('fandangos', 'salgadinho'),
  ('elma chips', 'salgadinho'),
  ('salgadinho de festa', 'salgado'),
  ('sanduba', 'sanduíche'),
  ('sandes', 'sanduíche'),
  ('lanche natural', 'sanduíche'),
  ('misto-quente', 'misto quente'),
  ('queijo quente com presunto', 'misto quente'),
  ('beiju', 'tapioca'),
  ('tapioquinha', 'tapioca'),
  ('cuscuz nordestino', 'cuscuz'),
  ('mungunzá', 'canjica'),
  ('munguzá', 'canjica'),
  ('canjiquinha doce', 'curau'),
  ('pamonhinha', 'pamonha'),
  ('milho cozido', 'milho verde'),
  ('espiga de milho', 'milho verde'),
  ('milho', 'milho verde'),
  ('quentao de vinho', 'quentão'),
  ('vinho quente junino', 'vinho quente'),
  ('paçoquinha', 'paçoca'),
  ('paçoca rolha', 'paçoca'),
  ('pé-de-moleque', 'pé de moleque'),
  ('brigadeirão', 'brigadeiro'),
  ('negrinho', 'brigadeiro'),
  ('branquinho', 'beijinho'),
  ('cajuzinho de festa', 'cajuzinho'),
  ('pudim de leite', 'pudim'),
  ('pudim de leite condensado', 'pudim'),
  ('pudim de leite moça', 'pudim'),
  ('leite moça', 'leite condensado'),
  ('dulce de leche', 'doce de leite'),
  ('goiabada com queijo', 'romeu e julieta'),
  ('queijo com goiabada', 'romeu e julieta'),
  ('petit gâteau com sorvete', 'petit gâteau'),
  ('petit', 'petit gâteau'),
  ('musse de maracujá', 'mousse de maracujá'),
  ('torta limão', 'torta de limão'),
  ('pavê de chocolate', 'pavê'),
  ('açaí na tigela', 'açaí'),
  ('gelado', 'sorvete'),
  ('sorvete de massa', 'sorvete'),
  ('chup chup gelado no palito', 'picolé'),
  ('sacolé', 'geladinho'),
  ('chup-chup', 'geladinho'),
  ('dindin', 'geladinho'),
  ('gelinho', 'geladinho'),
  ('juju', 'geladinho'),
  ('flocos', 'sorvete de flocos'),
  ('chocolate', 'sorvete de chocolate'),
  ('creme', 'sorvete de creme'),
  ('morango', 'sorvete de morango'),
  ('napolitano', 'sorvete de napolitano'),
  ('pistache', 'sorvete de pistache'),
  ('pistacho', 'sorvete de pistache'),
  ('passas ao rum', 'sorvete de passas ao rum'),
  ('passas', 'sorvete de passas ao rum'),
  ('uva passa', 'sorvete de passas ao rum'),
  ('uva-passa', 'sorvete de passas ao rum'),
  ('hortelã', 'menta'),
  ('mint', 'menta'),
  ('chicle', 'chiclete'),
  ('goma de mascar', 'chiclete'),
  ('trident', 'chiclete'),
  ('balinha', 'bala'),
  ('caramelo de chupar', 'bala'),
  ('chupa chups', 'pirulito'),
  ('chupa-chups', 'pirulito'),
  ('nescau', 'achocolatado'),
  ('toddy', 'achocolatado'),
  ('toddynho', 'achocolatado'),
  ('yogurte', 'iogurte'),
  ('danone', 'iogurte'),
  ('iorgute', 'iogurte'),
  ('qualy', 'margarina'),
  ('mayonese', 'maionese'),
  ('maionesi', 'maionese'),
  ('catchup', 'ketchup'),
  ('catupe', 'ketchup'),
  ('quetchup', 'ketchup'),
  ('mostardinha', 'mostarda'),
  ('pimentinha', 'pimenta'),
  ('alhinho', 'alho'),
  ('cheiro verde', 'cheiro-verde'),
  ('salsinha e cebolinha', 'cheiro-verde'),
  ('sal de cozinha', 'sal'),
  ('salzinho', 'sal'),
  ('orégão', 'orégano'),
  ('sazón', 'tempero pronto'),
  ('quiabinho', 'quiabo'),
  ('gilo', 'jiló'),
  ('xuxu', 'chuchu'),
  ('machucho', 'chuchu'),
  ('beringela', 'berinjela'),
  ('beterrava', 'beterraba'),
  ('brócoli', 'brócolis'),
  ('brócolos', 'brócolis'),
  ('couve flor', 'couve-flor'),
  ('pepininho', 'pepino'),
  ('coento', 'coentro'),
  ('bananinha', 'banana'),
  ('banana prata', 'banana'),
  ('banana nanica', 'banana'),
  ('maçãzinha', 'maçã'),
  ('laranjinha', 'laranja'),
  ('meloa', 'melão'),
  ('ananás', 'abacaxi'),
  ('moranguinho', 'morango fruta'),
  ('manguinha', 'manga'),
  ('papaia', 'mamão'),
  ('mamão papaia', 'mamão'),
  ('avocado', 'abacate'),
  ('goiabinha', 'goiaba'),
  ('cereja das antilhas', 'acerola'),
  ('pinha', 'fruta-do-conde'),
  ('ata', 'fruta-do-conde'),
  ('breja', 'cerveja'),
  ('cerva', 'cerveja'),
  ('gelada', 'cerveja'),
  ('loira gelada', 'cerveja'),
  ('birra', 'cerveja'),
  ('chopp', 'chope'),
  ('chopinho', 'chope'),
  ('choppinho', 'chope'),
  ('pinga', 'cachaça'),
  ('caninha', 'cachaça'),
  ('aguardente', 'cachaça'),
  ('marvada', 'cachaça'),
  ('caipira de limão', 'caipirinha'),
  ('vodka', 'vodca'),
  ('whisky', 'uísque'),
  ('whiskey', 'uísque'),
  ('vinhozinho', 'vinho'),
  ('champagne', 'champanhe'),
  ('champanha', 'champanhe'),
  ('espumante', 'champanhe'),
  ('refri', 'refrigerante'),
  ('refrigereco', 'refrigerante'),
  ('coca', 'coca-cola'),
  ('coca cola', 'coca-cola'),
  ('cocacola', 'coca-cola'),
  ('coquinha', 'coca-cola'),
  ('guaraná', 'guaraná antarctica'),
  ('guaraná antártica', 'guaraná antarctica'),
  ('pepsi cola', 'pepsi'),
  ('pepsi-cola', 'pepsi'),
  ('fanta', 'fanta laranja'),
  ('soda limonada', 'sprite'),
  ('sucão', 'suco'),
  ('sumo', 'suco'),
  ('suco de limão', 'limonada'),
  ('laranjada', 'suco de laranja'),
  ('h2o', 'água'),
  ('aguinha', 'água'),
  ('agua de côco natural', 'água de coco'),
  ('água gaseificada', 'água com gás'),
  ('cafezinho', 'café'),
  ('pingado', 'café com leite'),
  ('red bull', 'energético'),
  ('redbull', 'energético'),
  ('monster', 'energético'),
  ('chazinho', 'chá'),
  ('mate amargo', 'chimarrão'),
  ('mate gelado', 'chá mate'),
  ('matte leão', 'chá mate'),
  ('desjejum', 'café da manhã'),
  ('breakfast', 'café da manhã'),
  ('almocinho', 'almoço'),
  ('janta', 'jantar'),
  ('feriadão', 'feriado prolongado'),
  ('cão', 'cachorro'),
  ('cachorrinho', 'cachorro'),
  ('dog', 'cachorro'),
  ('doguinho', 'cachorro'),
  ('au-au', 'cachorro'),
  ('cusco', 'cachorro'),
  ('gatinho', 'gato'),
  ('bichano', 'gato'),
  ('felino doméstico', 'gato'),
  ('miau', 'gato'),
  ('viralata', 'vira-lata'),
  ('srd', 'vira-lata'),
  ('caramelo', 'vira-lata'),
  ('vira lata caramelo', 'vira-lata'),
  ('baratinha', 'barata'),
  ('cascuda', 'barata'),
  ('ratazana', 'rato'),
  ('camundongo', 'rato'),
  ('ratinho', 'rato'),
  ('serpente', 'cobra'),
  ('aranhazinha', 'aranha'),
  ('aracnídeo', 'aranha'),
  ('lacrau', 'escorpião'),
  ('centopeia', 'lacraia'),
  ('muriçoca', 'pernilongo'),
  ('carapanã', 'pernilongo'),
  ('mosquito', 'pernilongo'),
  ('mosquinha', 'mosca'),
  ('taruíra', 'lagartixa'),
  ('osga', 'lagartixa'),
  ('briba', 'lagartixa'),
  ('sapinho', 'sapo'),
  ('rela', 'perereca'),
  ('crocodilo', 'jacaré'),
  ('aligátor', 'jacaré'),
  ('leãozinho', 'leão'),
  ('onça-pintada', 'onça'),
  ('jaguar', 'onça'),
  ('puma', 'suçuarana'),
  ('onça-parda', 'suçuarana'),
  ('leão-baio', 'suçuarana'),
  ('elefantinho', 'elefante'),
  ('mico', 'macaco'),
  ('macaquinho', 'macaco'),
  ('símio', 'macaco'),
  ('delfim', 'golfinho'),
  ('panda', 'urso panda'),
  ('pandinha', 'urso panda'),
  ('coelhinho', 'coelho'),
  ('láparo', 'coelho'),
  ('ramster', 'hamster'),
  ('hamister', 'hamster'),
  ('louro', 'papagaio'),
  ('loro', 'papagaio'),
  ('calopsita amarela', 'calopsita'),
  ('caturra', 'calopsita'),
  ('cavalinho', 'cavalo'),
  ('equino', 'cavalo'),
  ('suíno', 'porco'),
  ('leitão', 'porco'),
  ('vaquinha', 'vaca'),
  ('capi', 'capivara'),
  ('carpincho', 'capivara'),
  ('preguiça', 'bicho-preguiça'),
  ('bicho preguiça', 'bicho-preguiça'),
  ('chita', 'guepardo'),
  ('cheetah', 'guepardo'),
  ('falcão', 'falcão-peregrino'),
  ('falcão peregrino', 'falcão-peregrino'),
  ('corujinha', 'coruja'),
  ('pomba', 'pombo'),
  ('pombinho', 'pombo'),
  ('abutre', 'urubu'),
  ('morceguinho', 'morcego'),
  ('filhotinho', 'filhote de cachorro'),
  ('filhote', 'filhote de cachorro'),
  ('telemóvel', 'celular'),
  ('smartphone', 'celular'),
  ('fone celular', 'celular'),
  ('cel', 'celular'),
  ('telefone', 'celular'),
  ('aparelho', 'celular'),
  ('aifone', 'iphone'),
  ('ifone', 'iphone'),
  ('televisor', 'televisão'),
  ('tv', 'televisão'),
  ('tevê', 'televisão'),
  ('telinha', 'televisão'),
  ('refrigerador', 'geladeira'),
  ('frigorífico', 'geladeira'),
  ('congelador', 'freezer'),
  ('frízer', 'freezer'),
  ('microondas', 'micro-ondas'),
  ('forno de micro-ondas', 'micro-ondas'),
  ('air fryer', 'airfryer'),
  ('fritadeira elétrica', 'airfryer'),
  ('fritadeira sem óleo', 'airfryer'),
  ('fritadeira', 'airfryer'),
  ('liquidificadora', 'liquidificador'),
  ('batedeira elétrica', 'batedeira'),
  ('lavadora', 'máquina de lavar'),
  ('máquina de lavar roupa', 'máquina de lavar'),
  ('lava-roupas', 'máquina de lavar'),
  ('tanquinho', 'máquina de lavar'),
  ('lava-louças', 'máquina de lavar louça'),
  ('lava louça', 'máquina de lavar louça'),
  ('lavadora de louças', 'máquina de lavar louça'),
  ('ar condicionado', 'ar-condicionado'),
  ('split', 'ar-condicionado'),
  ('ventoinha', 'ventilador'),
  ('máquina de café', 'cafeteira'),
  ('grill', 'sanduicheira'),
  ('misteira', 'sanduicheira'),
  ('aspirador', 'aspirador de pó'),
  ('ferro', 'ferro de passar'),
  ('ferro de passar roupa', 'ferro de passar'),
  ('pc', 'computador'),
  ('computer', 'computador'),
  ('laptop', 'notebook'),
  ('note', 'notebook'),
  ('video game', 'videogame'),
  ('console', 'videogame'),
  ('controle', 'controle remoto'),
  ('comando', 'controle remoto'),
  ('carregador de celular', 'carregador'),
  ('fone', 'fone de ouvido'),
  ('fones', 'fone de ouvido'),
  ('headphone', 'fone de ouvido'),
  ('auricular', 'fone de ouvido'),
  ('airpods', 'fone de ouvido'),
  ('porta-notas', 'carteira'),
  ('grana', 'dinheiro'),
  ('bufunfa', 'dinheiro'),
  ('din din', 'dinheiro'),
  ('tutu', 'dinheiro'),
  ('pila', 'dinheiro'),
  ('cascalho', 'dinheiro'),
  ('chaves', 'chave'),
  ('chaveiro', 'chave'),
  ('molho de chaves', 'chave'),
  ('documentos', 'documento'),
  ('rg', 'documento'),
  ('identidade', 'documento'),
  ('carteira de identidade', 'documento'),
  ('óculos de grau', 'óculos'),
  ('sombrinha', 'guarda-chuva'),
  ('guarda chuva', 'guarda-chuva'),
  ('facão', 'faca'),
  ('canivete', 'faca'),
  ('acendedor', 'isqueiro'),
  ('palito de fósforo', 'fósforo'),
  ('lanterninha', 'lanterna'),
  ('tenda', 'barraca'),
  ('filtro solar', 'protetor solar'),
  ('bloqueador solar', 'protetor solar'),
  ('escova de dente', 'escova de dentes'),
  ('baton', 'batom'),
  ('batom labial', 'batom'),
  ('alcool gel', 'álcool em gel'),
  ('modess', 'absorvente'),
  ('bombril', 'esponja de aço'),
  ('palha de aço', 'esponja de aço'),
  ('gilete', 'lâmina de barbear'),
  ('gillette', 'lâmina de barbear'),
  ('band-aid', 'curativo'),
  ('bandaid', 'curativo'),
  ('maisena', 'amido de milho'),
  ('maizena', 'amido de milho'),
  ('durex', 'fita adesiva'),
  ('caneta', 'caneta esferográfica'),
  ('bic', 'caneta esferográfica'),
  ('xerox', 'fotocópia'),
  ('meu quarto', 'quarto'),
  ('dormitório', 'quarto'),
  ('caminha', 'cama'),
  ('minha cama', 'cama'),
  ('sofazinho', 'sofá'),
  ('wc', 'banheiro'),
  ('toalete', 'banheiro'),
  ('toilette', 'banheiro'),
  ('privada', 'banheiro'),
  ('sala de estar', 'sala'),
  ('copa cozinha', 'cozinha'),
  ('sacada', 'varanda'),
  ('terreiro', 'quintal'),
  ('lavar a louça', 'lavar louça'),
  ('louça', 'lavar louça'),
  ('lavar pratos', 'lavar louça'),
  ('limpar banheiro', 'lavar banheiro'),
  ('limpar o banheiro', 'lavar banheiro'),
  ('faxinar o banheiro', 'lavar banheiro'),
  ('passar a roupa', 'passar roupa'),
  ('lavar a roupa', 'lavar roupa'),
  ('varrer', 'varrer a casa'),
  ('vassoura', 'varrer a casa'),
  ('limpeza pesada', 'faxina'),
  ('limpar a casa', 'faxina'),
  ('fazer a cama', 'arrumar a cama'),
  ('tirar o lixo', 'levar o lixo'),
  ('botar o lixo pra fora', 'levar o lixo'),
  ('jogar o lixo fora', 'levar o lixo'),
  ('fazer comida', 'cozinhar'),
  ('fazer almoço', 'cozinhar'),
  ('litoral', 'praia'),
  ('beira-mar', 'praia'),
  ('ascensor', 'elevador'),
  ('cadeia', 'prisão'),
  ('xadrez da polícia', 'prisão'),
  ('presídio', 'prisão'),
  ('cana', 'prisão'),
  ('engarrafamento', 'trânsito'),
  ('congestionamento', 'trânsito'),
  ('tráfego', 'trânsito'),
  ('filas', 'fila'),
  ('chácara', 'sítio'),
  ('roça', 'sítio'),
  ('fazendinha', 'fazenda'),
  ('pronto-socorro', 'hospital'),
  ('pronto socorro', 'hospital'),
  ('ps', 'hospital'),
  ('gym', 'academia'),
  ('ginásio de musculação', 'academia'),
  ('colégio', 'escola'),
  ('universidade', 'faculdade'),
  ('facul', 'faculdade'),
  ('uni', 'faculdade'),
  ('firma', 'escritório'),
  ('trampo', 'escritório'),
  ('shopping center', 'shopping'),
  ('xópin', 'shopping'),
  ('supermercado', 'mercado'),
  ('mercadinho', 'mercado'),
  ('bar', 'boteco'),
  ('botequim', 'boteco'),
  ('barzinho', 'boteco'),
  ('buteco', 'boteco'),
  ('lancheria', 'lanchonete'),
  ('panificadora', 'padaria'),
  ('padoca', 'padaria'),
  ('boate', 'balada'),
  ('night', 'balada'),
  ('baladinha', 'balada'),
  ('discoteca', 'balada'),
  ('cine', 'cinema'),
  ('cineminha', 'cinema'),
  ('restô', 'restaurante'),
  ('serra', 'montanha'),
  ('sp', 'são paulo'),
  ('sampa', 'são paulo'),
  ('são paulo capital', 'são paulo'),
  ('rio', 'rio de janeiro'),
  ('rj', 'rio de janeiro'),
  ('cidade maravilhosa', 'rio de janeiro'),
  ('bh', 'belo horizonte'),
  ('beagá', 'belo horizonte'),
  ('bsb', 'brasília'),
  ('df', 'brasília'),
  ('ssa', 'salvador'),
  ('soterópolis', 'salvador'),
  ('poa', 'porto alegre'),
  ('portinho', 'porto alegre'),
  ('floripa', 'florianópolis'),
  ('hellcife', 'recife'),
  ('fortal', 'fortaleza'),
  ('bc', 'balneário camboriú'),
  ('balneário', 'balneário camboriú'),
  ('noronha', 'fernando de noronha'),
  ('jeri', 'jericoacoara'),
  ('arraial', 'arraial do cabo'),
  ('foz', 'foz do iguaçu'),
  ('gramado rs', 'gramado'),
  ('eua', 'estados unidos'),
  ('usa', 'estados unidos'),
  ('estados unidos da américa', 'estados unidos'),
  ('reino unido', 'inglaterra'),
  ('uk', 'inglaterra'),
  ('países baixos', 'holanda'),
  ('switzerland', 'suíça'),
  ('japan', 'japão'),
  ('italy', 'itália'),
  ('nova iorque', 'nova york'),
  ('new york', 'nova york'),
  ('ny', 'nova york'),
  ('nyc', 'nova york'),
  ('cidade luz', 'paris'),
  ('london', 'londres'),
  ('disney', 'orlando'),
  ('disneylândia', 'orlando'),
  ('ilhas maldivas', 'maldivas'),
  ('busão', 'ônibus'),
  ('buzão', 'ônibus'),
  ('busu', 'ônibus'),
  ('coletivo', 'ônibus'),
  ('autocarro', 'ônibus'),
  ('buzu', 'ônibus'),
  ('metropolitano', 'metrô'),
  ('comboio', 'trem'),
  ('automóvel', 'carro'),
  ('carango', 'carro'),
  ('possante', 'carro'),
  ('auto', 'carro'),
  ('motocicleta', 'moto'),
  ('motoca', 'moto'),
  ('bike', 'bicicleta'),
  ('bici', 'bicicleta'),
  ('magrela', 'bicicleta'),
  ('zica', 'bicicleta'),
  ('aeronave', 'avião'),
  ('99', 'uber'),
  ('aplicativo de corrida', 'uber'),
  ('andando', 'a pé'),
  ('caminhando', 'a pé'),
  ('vw', 'volkswagen'),
  ('volks', 'volkswagen'),
  ('chevy', 'chevrolet'),
  ('gm', 'chevrolet'),
  ('mercedes', 'mercedes-benz'),
  ('benz', 'mercedes-benz'),
  ('bê eme dáblio', 'bmw'),
  ('toiota', 'toyota'),
  ('ronda', 'honda'),
  ('zap', 'whatsapp'),
  ('zapzap', 'whatsapp'),
  ('wpp', 'whatsapp'),
  ('whats', 'whatsapp'),
  ('watsapp', 'whatsapp'),
  ('insta', 'instagram'),
  ('ig', 'instagram'),
  ('tik tok', 'tiktok'),
  ('tik-tok', 'tiktok'),
  ('face', 'facebook'),
  ('fb', 'facebook'),
  ('x', 'twitter'),
  ('tuíter', 'twitter'),
  ('you tube', 'youtube'),
  ('yt', 'youtube'),
  ('netiflix', 'netflix'),
  ('netflics', 'netflix'),
  ('spotfy', 'spotify'),
  ('gugou', 'google'),
  ('bateria fraca', 'bateria acabando'),
  ('bateria descarregando', 'bateria acabando'),
  ('sem bateria', 'bateria acabando'),
  ('bateria', 'bateria acabando'),
  ('internet ruim', 'sem internet'),
  ('internet caindo', 'sem internet'),
  ('sem sinal', 'sem internet'),
  ('falta de sinal', 'sem internet'),
  ('fake news', 'notícia falsa'),
  ('fakenews', 'notícia falsa'),
  ('anúncio', 'propaganda'),
  ('publicidade', 'propaganda'),
  ('ads', 'propaganda'),
  ('ligação de telemarketing', 'spam'),
  ('telemarketing', 'spam'),
  ('😂', 'emoji de risada'),
  ('kkkk', 'emoji de risada'),
  ('❤️', 'emoji de coração'),
  ('coraçãozinho vermelho', 'emoji de coração'),
  ('homem aranha', 'homem-aranha'),
  ('spider-man', 'homem-aranha'),
  ('spiderman', 'homem-aranha'),
  ('miranha', 'homem-aranha'),
  ('peter parker', 'homem-aranha'),
  ('homem-morcego', 'batman'),
  ('homem morcego', 'batman'),
  ('bruce wayne', 'batman'),
  ('super-homem', 'superman'),
  ('super homem', 'superman'),
  ('clark kent', 'superman'),
  ('iron man', 'homem de ferro'),
  ('tony stark', 'homem de ferro'),
  ('mulher maravilha', 'mulher-maravilha'),
  ('wonder woman', 'mulher-maravilha'),
  ('avengers', 'vingadores'),
  ('os vingadores', 'vingadores'),
  ('ultimato', 'vingadores ultimato'),
  ('endgame', 'vingadores ultimato'),
  ('titanique', 'titanic'),
  ('avatar do james cameron', 'avatar'),
  ('hp', 'harry potter'),
  ('saga harry potter', 'harry potter'),
  ('o senhor dos anéis', 'senhor dos anéis'),
  ('lotr', 'senhor dos anéis'),
  ('guerra nas estrelas', 'star wars'),
  ('velozes', 'velozes e furiosos'),
  ('fast and furious', 'velozes e furiosos'),
  ('branquelas', 'as branquelas'),
  ('white chicks', 'as branquelas'),
  ('the conjuring', 'invocação do mal'),
  ('exorcista', 'o exorcista'),
  ('brba', 'breaking bad'),
  ('got', 'game of thrones'),
  ('guerra dos tronos', 'game of thrones'),
  ('fráends', 'friends'),
  ('office', 'the office'),
  ('casa de papel', 'la casa de papel'),
  ('strange things', 'stranger things'),
  ('bob esponja calça quadrada', 'bob esponja'),
  ('spongebob', 'bob esponja'),
  ('tom & jerry', 'tom e jerry'),
  ('dragon ball z', 'dragon ball'),
  ('dbz', 'dragon ball'),
  ('pica pau', 'pica-pau'),
  ('av brasil', 'avenida brasil'),
  ('clone', 'o clone'),
  ('bbb', 'big brother brasil'),
  ('big brother', 'big brother brasil'),
  ('jn', 'jornal nacional'),
  ('faustão', 'domingão do faustão'),
  ('domingão', 'domingão do faustão'),
  ('sílvio', 'silvio santos'),
  ('gta', 'grand theft auto'),
  ('gta v', 'grand theft auto'),
  ('gta 5', 'grand theft auto'),
  ('cs', 'counter-strike'),
  ('csgo', 'counter-strike'),
  ('cs2', 'counter-strike'),
  ('ff', 'free fire'),
  ('freefire', 'free fire'),
  ('lol', 'league of legends'),
  ('mine', 'minecraft'),
  ('mario', 'super mario'),
  ('mario bros', 'super mario'),
  ('ea fc', 'fifa'),
  ('fc 25', 'fifa'),
  ('monopoly', 'banco imobiliário'),
  ('game of life', 'jogo da vida'),
  ('chess', 'xadrez'),
  ('jogo uno', 'uno'),
  ('truquinho', 'truco'),
  ('solitário', 'paciência'),
  ('pif paf', 'pife'),
  ('cacheta', 'pife'),
  ('o rei roberto', 'roberto carlos'),
  ('beatles', 'the beatles'),
  ('os beatles', 'the beatles'),
  ('banda queen', 'queen'),
  ('mj', 'michael jackson'),
  ('parabéns pra você', 'parabéns'),
  ('sertanejo universitário', 'sertanejo'),
  ('niver', 'aniversário'),
  ('festa de aniversário', 'aniversário'),
  ('ano novo', 'réveillon'),
  ('virada', 'réveillon'),
  ('virada do ano', 'réveillon'),
  ('carna', 'carnaval'),
  ('carnis', 'carnaval'),
  ('noite de natal', 'natal'),
  ('são joão', 'festa junina'),
  ('arraiá', 'festa junina'),
  ('dia de finados', 'finados'),
  ('fut', 'futebol'),
  ('futibol', 'futebol'),
  ('futebol de salão', 'futsal'),
  ('voleibol', 'vôlei'),
  ('volley', 'vôlei'),
  ('basquetebol', 'basquete'),
  ('basket', 'basquete'),
  ('tennis', 'tênis'),
  ('ping pong', 'pingue-pongue'),
  ('tênis de mesa', 'pingue-pongue'),
  ('golf', 'golfe'),
  ('f1', 'fórmula 1'),
  ('formula um', 'fórmula 1'),
  ('mma', 'ufc'),
  ('puxar ferro', 'musculação'),
  ('malhar', 'musculação'),
  ('arqueiro', 'goleiro'),
  ('guarda-redes', 'goleiro'),
  ('beque', 'zagueiro'),
  ('zaga', 'zagueiro'),
  ('centroavante', 'atacante'),
  ('mengão', 'flamengo'),
  ('mengo', 'flamengo'),
  ('fla', 'flamengo'),
  ('timão', 'corinthians'),
  ('coringão', 'corinthians'),
  ('curintia', 'corinthians'),
  ('verdão', 'palmeiras'),
  ('parmera', 'palmeiras'),
  ('spfc', 'são paulo futebol clube'),
  ('são paulo fc', 'são paulo futebol clube'),
  ('tricolor paulista', 'são paulo futebol clube'),
  ('vascão', 'vasco'),
  ('vasco da gama', 'vasco'),
  ('peixe santista', 'santos'),
  ('santos fc', 'santos'),
  ('imortal tricolor', 'grêmio'),
  ('inter', 'internacional'),
  ('colorado', 'internacional'),
  ('galo', 'atlético mineiro'),
  ('atlético-mg', 'atlético mineiro'),
  ('cabuloso', 'cruzeiro'),
  ('rei pelé', 'pelé'),
  ('lionel messi', 'messi'),
  ('leo messi', 'messi'),
  ('cr7', 'cristiano ronaldo'),
  ('cristiano', 'cristiano ronaldo'),
  ('ney', 'neymar'),
  ('neymar jr', 'neymar'),
  ('fenômeno', 'ronaldo fenômeno'),
  ('r9', 'ronaldo fenômeno'),
  ('ronaldinho', 'ronaldinho gaúcho'),
  ('r10', 'ronaldinho gaúcho'),
  ('phelps', 'michael phelps'),
  ('bolt', 'usain bolt'),
  ('senna', 'ayrton senna'),
  ('doutor', 'médico'),
  ('medicina', 'médico'),
  ('prof', 'professor'),
  ('docente', 'professor'),
  ('professora', 'professor'),
  ('polícia', 'policial'),
  ('pm', 'policial'),
  ('bombeira', 'bombeiro'),
  ('adv', 'advogado'),
  ('advocacia', 'advogado'),
  ('odontologista', 'dentista'),
  ('enfermeira', 'enfermeiro'),
  ('enfermagem', 'enfermeiro'),
  ('chofer', 'motorista'),
  ('condutor', 'motorista'),
  ('motorista de caminhão', 'caminhoneiro'),
  ('motoqueiro', 'motoboy'),
  ('entregador de moto', 'motoboy'),
  ('servente de obra', 'pedreiro'),
  ('faxineira', 'faxineiro'),
  ('diarista', 'faxineiro'),
  ('jogador', 'jogador de futebol'),
  ('futebolista', 'jogador de futebol'),
  ('desenvolvedor', 'programador'),
  ('dev', 'programador'),
  ('influencer', 'influenciador'),
  ('blogueiro', 'influenciador'),
  ('blogueira', 'influenciador'),
  ('mat', 'matemática'),
  ('língua portuguesa', 'português'),
  ('ed física', 'educação física'),
  ('ed. física', 'educação física'),
  ('bio', 'biologia'),
  ('geo', 'geografia'),
  ('colegial', 'ensino médio'),
  ('segundo grau', 'ensino médio'),
  ('fundamental', 'ensino fundamental'),
  ('primeiro grau', 'ensino fundamental'),
  ('morrer', 'morte'),
  ('falecer', 'morte'),
  ('ficar sozinho', 'solidão'),
  ('abandono', 'solidão'),
  ('medo de altura', 'altura'),
  ('acrofobia', 'altura'),
  ('escuridão', 'escuro'),
  ('falso', 'falsidade'),
  ('duas caras', 'falsidade'),
  ('mentiroso', 'mentira'),
  ('mentir', 'mentira'),
  ('egoísta', 'egoísmo'),
  ('arrogante', 'arrogância'),
  ('soberba', 'arrogância'),
  ('prepotência', 'arrogância'),
  ('metido', 'arrogância'),
  ('invejoso', 'inveja'),
  ('grosso', 'grosseria'),
  ('ignorância', 'grosseria'),
  ('falta de educação', 'grosseria'),
  ('fofoqueiro', 'fofoca'),
  ('futrica', 'fofoca'),
  ('honesto', 'honestidade'),
  ('sinceridade', 'honestidade'),
  ('humilde', 'humildade'),
  ('empático', 'empatia'),
  ('bem-humorado', 'bom humor'),
  ('engraçado', 'bom humor'),
  ('barulhento', 'vizinho barulhento'),
  ('barulho alto do vizinho', 'vizinho barulhento'),
  ('cheiro de pé', 'chulé'),
  ('peido', 'pum'),
  ('flatulência', 'pum'),
  ('bufa', 'pum'),
  ('fezes', 'cocô'),
  ('bosta', 'cocô'),
  ('cheiro de esgoto', 'esgoto'),
  ('fossa', 'esgoto'),
  ('cc', 'cecê'),
  ('sovaco fedido', 'cecê'),
  ('terra molhada', 'cheiro de chuva'),
  ('cheiro de terra molhada', 'cheiro de chuva'),
  ('roncar', 'ronco'),
  ('roncos', 'ronco'),
  ('alarme', 'despertador'),
  ('buzinaço', 'buzina'),
  ('resfriado', 'gripe'),
  ('constipação', 'gripe'),
  ('diarreia', 'dor de barriga'),
  ('piriri', 'dor de barriga'),
  ('caganeira', 'dor de barriga'),
  ('agulha', 'injeção'),
  ('transferência pix', 'pix'),
  ('boletos', 'boleto'),
  ('contas pra pagar', 'boleto'),
  ('impostos', 'imposto'),
  ('tributos', 'imposto'),
  ('segunda', 'segunda-feira'),
  ('2ª feira', 'segunda-feira'),
  ('terça', 'terça-feira'),
  ('quarta', 'quarta-feira'),
  ('quinta', 'quinta-feira'),
  ('sexta', 'sexta-feira'),
  ('sextou', 'sexta-feira'),
  ('sabadão', 'sábado'),
  ('domingão de sol', 'domingo'),
  ('friozinho', 'inverno'),
  ('estação das flores', 'primavera'),
  ('estação das folhas', 'outono'),
  ('calorão', 'calor'),
  ('quentura', 'calor'),
  ('friaca', 'frio'),
  ('frieza do tempo', 'frio'),
  ('chuvarada', 'chuva'),
  ('toró', 'chuva'),
  ('aguaceiro', 'chuva'),
  ('chuvisco', 'garoa'),
  ('soneca', 'dormir'),
  ('cochilo', 'dormir'),
  ('nanar', 'dormir'),
  ('tirar um cochilo', 'dormir'),
  ('peguei engarrafamento', 'peguei trânsito'),
  ('meu despertador não tocou', 'despertador não tocou'),
  ('o alarme não tocou', 'despertador não tocou'),
  ('teleporte', 'teletransporte'),
  ('teletransportar', 'teletransporte'),
  ('ficar invisível', 'invisibilidade'),
  ('ser invisível', 'invisibilidade'),
  ('voo', 'voar'),
  ('poder de voar', 'voar'),
  ('ler pensamentos', 'ler mentes'),
  ('telepatia', 'ler mentes'),
  ('super força', 'superforça'),
  ('supervelocidade', 'super velocidade'),
  ('viagem no tempo', 'voltar no tempo'),
  ('viajar no tempo', 'voltar no tempo'),
  ('azulzinho', 'azul'),
  ('encarnado', 'vermelho'),
  ('cor de rosa', 'rosa'),
  ('cor-de-rosa', 'rosa'),
  ('pink', 'rosa'),
  ('lilás', 'roxo'),
  ('meias', 'meia'),
  ('peúga', 'meia'),
  ('chinela', 'chinelo'),
  ('havaianas', 'chinelo'),
  ('sandália de dedo', 'chinelo')
  ) v(t, c)
 where manada_base(t) <> '' and manada_base(c) <> '' and manada_base(t) <> manada_base(c)
 order by manada_base(t), manada_base(c)
on conflict (termo) do update set canonico = excluded.canonico;

-- O banco de perguntas é só do servidor (a 002 criou sem RLS, aberto pra escrita pelo cliente).
alter table manada_perguntas enable row level security;
revoke all on manada_perguntas from anon, authenticated;
