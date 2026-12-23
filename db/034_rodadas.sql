-- Motor compartilhado de rodadas. Segredos nunca entram em salas.estado.
-- Os jogos futuros usam as mesmas cartas, respostas e memória de sorteio; nesta
-- migração apenas o Impostor é ligado ao motor.

alter table salas drop constraint if exists salas_jogo_check;
alter table salas add constraint salas_jogo_check check (jogo in (
  'manada', 'themind', 'pdf', 'draft', 'respostas', 'hint', 'palpite', 'impostor',
  'mimica', 'tabu', 'papelitos', 'quemsoueu', 'nota', 'resistencia'
));

create or replace function sala_max_jogadores(p_jogo text)
returns int language sql immutable as $$
  select case p_jogo
    when 'manada' then 12 when 'themind' then 12 when 'pdf' then 20
    when 'draft' then 8 when 'respostas' then 20 when 'hint' then 12
    when 'palpite' then 20 when 'impostor' then 12 when 'mimica' then 20
    when 'tabu' then 20 when 'papelitos' then 20 when 'quemsoueu' then 20
    when 'nota' then 20 when 'resistencia' then 10 else 20 end
$$;

create or replace function criar_sala(p_jogo text, p_nome text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_sala_id uuid; v_codigo text;
begin
  if v_uid is null then raise exception 'sessao anonima ausente'; end if;
  if p_jogo not in ('manada','themind','pdf','draft','respostas','hint','palpite','impostor','mimica','tabu','papelitos','quemsoueu','nota','resistencia') then
    raise exception 'jogo invalido: %', p_jogo;
  end if;
  if coalesce(trim(p_nome), '') = '' then raise exception 'nome obrigatorio'; end if;
  if char_length(trim(p_nome)) > 24 then raise exception 'nome muito longo (maximo 24 letras)'; end if;
  v_codigo := gerar_codigo_sala();
  insert into salas (codigo, jogo, status, host_id, estado) values
    (v_codigo, p_jogo, 'lobby', v_uid,
      case p_jogo when 'impostor' then jsonb_build_object('config', jsonb_build_object('impostores',1,'discussao',120,'total',5))
                  when 'draft' then jsonb_build_object('config', jsonb_build_object('modo','historico','torneio',8))
                  when 'hint' then jsonb_build_object('config', hint_config_padrao(), 'equipes_manual','{}'::jsonb)
                  when 'palpite' then jsonb_build_object('config', jsonb_build_object('total',10,'tempo',45))
                  else '{}'::jsonb end)
  returning id into v_sala_id;
  insert into sala_jogadores (sala_id, user_id, nome) values (v_sala_id, v_uid, trim(p_nome));
  return jsonb_build_object('sala_id',v_sala_id,'codigo',v_codigo,'jogo',p_jogo);
end $$;

create table if not exists rodada_sala (
  sala_id uuid primary key references salas(id) on delete cascade,
  fila jsonb not null default '[]'::jsonb,
  ponteiro int not null default 0 check (ponteiro >= 0),
  usadas jsonb not null default '{}'::jsonb
);
create table if not exists rodada_carta (
  sala_id uuid not null references salas(id) on delete cascade,
  n int not null check (n > 0), user_id uuid not null, conteudo jsonb not null,
  primary key (sala_id, n, user_id)
);
create table if not exists sorteio_historico (
  sala_id uuid not null references salas(id) on delete cascade,
  tipo text not null, user_id uuid not null, vezes int not null default 0 check (vezes >= 0),
  primary key (sala_id, tipo, user_id)
);
create table if not exists rodada_resposta (
  sala_id uuid not null references salas(id) on delete cascade,
  n int not null, user_id uuid not null, dados jsonb not null,
  primary key (sala_id, n, user_id)
);
create table if not exists rodada_itens (
  jogo text not null, categoria text not null default '', conteudo jsonb not null,
  primary key (jogo, categoria, conteudo)
);
create table if not exists sinonimos (termo text primary key, canonico text not null);

alter table rodada_sala enable row level security;
alter table rodada_carta enable row level security;
alter table sorteio_historico enable row level security;
alter table rodada_resposta enable row level security;
alter table rodada_itens enable row level security;
alter table sinonimos enable row level security;
drop policy if exists "dono le a propria carta" on rodada_carta;
create policy "dono le a propria carta" on rodada_carta for select using (user_id = auth.uid());
revoke all on table rodada_sala, rodada_carta, sorteio_historico, rodada_resposta, rodada_itens, sinonimos from public, anon, authenticated;
grant select on rodada_carta to authenticated;

-- Menor chave vence. O peso cai por 8 a cada vez acima do mínimo, sem tornar
-- uma repetição impossível. A expressão usa exponencial negativa, não sort enviesado.
create or replace function sorteio_justo(p_sala_id uuid, p_tipo text, p_ids uuid[], p_qtd int default 1)
returns uuid[] language plpgsql security definer set search_path = public, pg_temp as $$
declare v_min int; v_escolhidos uuid[];
begin
  if p_qtd < 1 or p_ids is null or cardinality(p_ids) < p_qtd then raise exception 'sorteio invalido'; end if;
  -- quem nunca foi sorteado entra com o mínimo atual da sala (senão o novato sai sempre)
  select coalesce(min(vezes), 0) into v_min from sorteio_historico where sala_id=p_sala_id and tipo=p_tipo and user_id=any(p_ids);
  insert into sorteio_historico (sala_id,tipo,user_id,vezes)
  select p_sala_id,p_tipo,x,v_min from unnest(p_ids) x on conflict (sala_id,tipo,user_id) do nothing;
  select coalesce(array_agg(id order by chave), '{}'::uuid[]) into v_escolhidos
  from (
    select h.user_id as id, -ln(1 - random()) / power(8::float8, -(h.vezes-v_min)) as chave
    from sorteio_historico h where h.sala_id=p_sala_id and h.tipo=p_tipo and h.user_id=any(p_ids)
    order by chave limit p_qtd
  ) sorteio;
  update sorteio_historico set vezes=vezes+1 where sala_id=p_sala_id and tipo=p_tipo and user_id=any(v_escolhidos);
  return v_escolhidos;
end $$;

-- quem pingou dentro da janela. visto nulo (ainda não pingou) vale a partir de entrou_em.
create or replace function rodada_presentes(p_sala_id uuid, p_janela interval default interval '45 seconds')
returns uuid[] language sql volatile security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(j.user_id order by j.entrou_em, j.user_id), '{}'::uuid[])
    from sala_jogadores j left join sala_presenca p on p.sala_id=j.sala_id and p.user_id=j.user_id
   where j.sala_id=p_sala_id and coalesce(p.visto, j.entrou_em) > clock_timestamp() - p_janela
$$;

create or replace function rodada_config(p_sala_id uuid, p_config jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_i int; v_d int; v_t int;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host muda a configuracao'; end if;
  if v_s.status <> 'lobby' then raise exception 'a partida ja comecou'; end if;
  if v_s.jogo not in ('impostor','mimica','tabu','nota','quemsoueu','papelitos') then raise exception 'as regras deste jogo ainda nao foram publicadas'; end if;
  p_config:=coalesce(p_config,'{}'::jsonb);
  if jsonb_typeof(p_config) <> 'object' or octet_length(p_config::text) > 2000 then raise exception 'configuracao invalida'; end if;
  if v_s.jogo in ('mimica','tabu') then p_config:=rodada_config_cartas(v_s.jogo,coalesce(p_config,'{}'::jsonb)); end if; -- 037
  if v_s.jogo in ('nota','quemsoueu','papelitos') then p_config:=rodada_config_grupo(v_s.jogo,p_config); end if; -- 040
  if v_s.jogo <> 'impostor' then
    update salas set estado=estado || jsonb_build_object('config',p_config),atualizada_em=clock_timestamp() where id=p_sala_id;
    return (select estado from salas where id=p_sala_id);
  end if;
  v_i:=coalesce((p_config->>'impostores')::int,1); v_d:=coalesce((p_config->>'discussao')::int,120); v_t:=coalesce((p_config->>'total')::int,5);
  if v_i not between 1 and 4 then raise exception 'de 1 a 4 impostores'; end if;
  if v_d not in (60,120,180,300) then raise exception 'a discussao tem 1, 2, 3 ou 5 minutos'; end if;
  if v_t not between 1 and 20 then raise exception 'de 1 a 20 rodadas'; end if;
  update salas set estado=estado || jsonb_build_object('config',jsonb_build_object('impostores',v_i,'discussao',v_d,'total',v_t)),atualizada_em=clock_timestamp() where id=p_sala_id;
  return (select estado from salas where id=p_sala_id);
end $$;

create or replace function rodada_abrir_impostor(p_sala_id uuid, p_n int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_rs rodada_sala%rowtype; v_fila int[]; v_id int; v_cat text; v_base text; v_imp_palavra text;
  v_ids uuid[]; v_imp uuid[]; v_qtd int; v_uid uuid;
begin
  select * into v_s from salas where id=p_sala_id;
  select * into v_rs from rodada_sala where sala_id=p_sala_id for update;
  select array_agg(value::int) into v_fila from jsonb_array_elements_text(v_rs.fila);
  if v_rs.ponteiro >= coalesce(cardinality(v_fila),0) then
    select array_agg(id order by random()) into v_fila from impostor_palavras;
    v_rs.fila:=to_jsonb(coalesce(v_fila,'{}'::int[])); v_rs.ponteiro:=0;
  end if;
  v_id:=v_fila[v_rs.ponteiro+1];
  select categoria,base,impostor into v_cat,v_base,v_imp_palavra from impostor_palavras where id=v_id;
  if v_id is null then raise exception 'o banco de palavras esta vazio'; end if;
  v_ids:=rodada_presentes(p_sala_id);
  -- conversa na mesa trava o celular: faltando gente, vale a janela larga antes de desistir
  if cardinality(v_ids) < 3 then
    v_ids:=rodada_presentes(p_sala_id, make_interval(secs => 120 + coalesce((v_s.estado->'config'->>'discussao')::int, 60)));
  end if;
  if cardinality(v_ids) < 3 then
    if p_n = 1 then raise exception 'precisa de pelo menos 3 jogadores presentes'; end if;
    update salas set status='finalizado',estado=estado || jsonb_build_object('fase','fim','fim',null,'aviso','Ficaram menos de 3 jogadores na sala.'),atualizada_em=clock_timestamp() where id=p_sala_id;
    return;
  end if;
  v_qtd:=greatest(1,least((v_s.estado->'config'->>'impostores')::int,(cardinality(v_ids)-1)/2));
  v_imp:=sorteio_justo(p_sala_id,'impostor',v_ids,v_qtd);
  update rodada_sala set fila=v_rs.fila,ponteiro=v_rs.ponteiro+1 where sala_id=p_sala_id;
  foreach v_uid in array v_ids loop
    insert into rodada_carta(sala_id,n,user_id,conteudo) values (p_sala_id,p_n,v_uid,jsonb_build_object('papel',case when v_uid=any(v_imp) then 'impostor' else 'normal' end,'palavra',case when v_uid=any(v_imp) then v_imp_palavra else v_base end))
    on conflict (sala_id,n,user_id) do update set conteudo=excluded.conteudo;
  end loop;
  update salas set estado=estado || jsonb_build_object('fase','papel','rodada',p_n,'n',p_n,'carta_n',p_n,'participantes',to_jsonb(v_ids),'categoria',v_cat,'qtd_impostores',v_qtd,
      'quem_comeca',to_jsonb((sorteio_justo(p_sala_id,'quem_comeca',v_ids,1))[1]),'fim',to_jsonb(now()+interval '45 seconds'),'prontos','[]'::jsonb,'quer_votar','[]'::jsonb,'votaram','[]'::jsonb,'pego',null,'resultado',null),atualizada_em=clock_timestamp() where id=p_sala_id;
end $$;

create or replace function rodada_iniciar(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_n int; v_cfg jsonb;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pode iniciar a partida'; end if;
  if v_s.status <> 'lobby' then raise exception 'essa partida ja comecou'; end if;
  select count(*) into v_n from sala_jogadores where sala_id=p_sala_id;
  if v_n < 3 then raise exception 'precisa de pelo menos 3 jogadores'; end if;
  if v_s.jogo not in ('impostor','mimica','tabu','nota','quemsoueu','papelitos') then raise exception 'as regras de % ainda nao foram publicadas', v_s.jogo; end if;
  v_cfg:=coalesce(v_s.estado->'config',jsonb_build_object('impostores',1,'discussao',120,'total',5));
  insert into rodada_sala(sala_id) values(p_sala_id) on conflict(sala_id) do nothing;
  if v_s.jogo = 'impostor' then
    update salas set status='em_andamento',estado=jsonb_build_object('config',v_cfg,'total',(v_cfg->>'total')::int,'discussao',(v_cfg->>'discussao')::int,'rodada',0,'placar',(select jsonb_object_agg(user_id::text,0) from sala_jogadores where sala_id=p_sala_id)),atualizada_em=clock_timestamp() where id=p_sala_id;
    perform rodada_abrir_impostor(p_sala_id,1);
  elsif v_s.jogo in ('nota','quemsoueu','papelitos') then
    perform rodada_iniciar_grupo(p_sala_id); -- 040
  else
    perform rodada_iniciar_cartas(p_sala_id); -- 037
  end if;
  return (select estado from salas where id=p_sala_id);
end $$;

create or replace function rodada_fechar_impostor(p_sala_id uuid, p_venc text, p_chute jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_e jsonb; v_placar jsonb; v_pontos jsonb:='{}'::jsonb; v_votos jsonb; v_cont jsonb; v_base text; v_imp_palavra text; v_imp uuid[]; r record; v_d int;
begin
  select * into v_s from salas where id=p_sala_id; v_e:=v_s.estado; v_placar:=v_e->'placar';
  select array_agg(c.user_id) filter(where c.conteudo->>'papel'='impostor'), max(c.conteudo->>'palavra') filter(where c.conteudo->>'papel'='normal'), max(c.conteudo->>'palavra') filter(where c.conteudo->>'papel'='impostor') into v_imp,v_base,v_imp_palavra from rodada_carta c where c.sala_id=p_sala_id and c.n=(v_e->>'carta_n')::int;
  for r in select user_id from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text loop
    v_d:=case when r.user_id=any(v_imp) then case when p_venc='impostores' then 2 else 0 end else case when p_venc='grupo' then 1 else 0 end end;
    if r.user_id <> all(v_imp) and exists(select 1 from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and user_id=r.user_id and dados->>'acao'='voto' and (dados->>'alvo')::uuid=any(v_imp)) then v_d:=v_d+1; end if;
    v_pontos:=v_pontos || jsonb_build_object(r.user_id::text,v_d); v_placar:=jsonb_set(v_placar,array[r.user_id::text],to_jsonb(coalesce((v_placar->>r.user_id::text)::int,0)+v_d));
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('votante',user_id,'alvo',dados->>'alvo')),'[]'::jsonb) into v_votos from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and dados->>'acao'='voto';
  select coalesce(jsonb_object_agg(alvo,n),'{}'::jsonb) into v_cont from (select dados->>'alvo' alvo,count(*) n from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and dados->>'acao'='voto' group by dados->>'alvo') q;
  update salas set estado=v_e || jsonb_build_object('fase','resultado','fim',to_jsonb(now()+interval '25 seconds'),'placar',v_placar,'resultado',jsonb_build_object('vencedor',p_venc,'palavra_base',v_base,'palavra_impostor',v_imp_palavra,'impostores',to_jsonb(v_imp),'votos',v_votos,'contagem',v_cont,'pego',v_e->'pego','chute',p_chute,'pontos',v_pontos)),atualizada_em=clock_timestamp() where id=p_sala_id;
end $$;

create or replace function rodada_apurar_impostor(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_imp uuid[]; v_top int; v_n int; v_alvo uuid;
begin
  select estado into v_e from salas where id=p_sala_id;
  select array_agg(user_id) into v_imp from rodada_carta where sala_id=p_sala_id and n=(v_e->>'carta_n')::int and conteudo->>'papel'='impostor';
  select max(qtd) into v_top from (select count(*) qtd from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and dados->>'acao'='voto' group by dados->>'alvo') q;
  if v_top is null then perform rodada_fechar_impostor(p_sala_id,'impostores',null); return; end if;
  select count(*),max(alvo)::uuid into v_n,v_alvo from (select dados->>'alvo' alvo,count(*) qtd from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and dados->>'acao'='voto' group by dados->>'alvo' having count(*)=v_top) q;
  if v_n=1 and v_alvo=any(v_imp) then update salas set estado=v_e || jsonb_build_object('fase','chute','pego',to_jsonb(v_alvo),'fim',to_jsonb(now()+interval '30 seconds')),atualizada_em=clock_timestamp() where id=p_sala_id;
  else perform rodada_fechar_impostor(p_sala_id,'impostores',null); end if;
end $$;

create or replace function rodada_acao(p_sala_id uuid, p_n int, p_carta_n int, p_acao text, p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid:=auth.uid(); v_s salas%rowtype; v_e jsonb; v_lista jsonb; v_total int; v_votos int; v_alvo uuid; v_base text; v_ok boolean;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if not exists(select 1 from sala_jogadores where sala_id=p_sala_id and user_id=v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  v_e:=v_s.estado;
  if v_s.jogo not in ('impostor','mimica','tabu','nota','quemsoueu','papelitos') then raise exception 'as regras deste jogo ainda nao foram publicadas'; end if;
  if v_s.status <> 'em_andamento' or p_n is distinct from (v_e->>'n')::int or p_carta_n is null or p_carta_n is distinct from (v_e->>'carta_n')::int then return v_e; end if;
  if now() > coalesce((v_e->>'fim')::timestamptz,now()+interval '1 day')+interval '2 seconds' then return v_e; end if;
  if v_s.jogo in ('mimica','tabu') then perform rodada_acao_cartas(p_sala_id,p_acao,p_dados); return (select estado from salas where id=p_sala_id); end if; -- 037
  if v_s.jogo in ('nota','quemsoueu','papelitos') then perform rodada_acao_grupo(p_sala_id,p_acao,p_dados); return (select estado from salas where id=p_sala_id); end if; -- 040
  -- quem não recebeu carta nesta rodada não joga nem conta
  if not coalesce((v_e->'participantes') ? v_uid::text, false) then raise exception 'voce entra na proxima rodada'; end if;
  if p_acao='pronto' then
    if v_e->>'fase' <> 'papel' then raise exception 'agora nao e hora disso'; end if;
    v_lista:=coalesce(v_e->'prontos','[]'::jsonb); if not (v_lista ? v_uid::text) then v_lista:=v_lista || to_jsonb(v_uid); update salas set estado=estado || jsonb_build_object('prontos',v_lista),atualizada_em=clock_timestamp() where id=p_sala_id; end if;
    select count(*) into v_total from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text;
    if jsonb_array_length(v_lista)>=v_total then update salas set estado=estado || jsonb_build_object('fase','discussao','fim',to_jsonb(now()+make_interval(secs=>(estado->>'discussao')::int))) where id=p_sala_id; end if;
  elsif p_acao='querer_votar' then
    if v_e->>'fase' <> 'discussao' then raise exception 'agora nao e hora disso'; end if;
    v_lista:=coalesce(v_e->'quer_votar','[]'::jsonb); if not (v_lista ? v_uid::text) then v_lista:=v_lista || to_jsonb(v_uid); update salas set estado=estado || jsonb_build_object('quer_votar',v_lista),atualizada_em=clock_timestamp() where id=p_sala_id; end if;
    select count(*) into v_total from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text; if jsonb_array_length(v_lista)*2>v_total then update salas set estado=estado || jsonb_build_object('fase','votacao','fim',to_jsonb(now()+interval '60 seconds'),'votaram','[]'::jsonb) where id=p_sala_id; end if;
  elsif p_acao='voto' then
    if v_e->>'fase' <> 'votacao' then raise exception 'agora nao e hora de votar'; end if;
    v_alvo:=nullif(p_dados->>'alvo','')::uuid; if v_alvo is null or v_alvo=v_uid or not (v_e->'participantes') ? v_alvo::text or not exists(select 1 from sala_jogadores where sala_id=p_sala_id and user_id=v_alvo) then raise exception 'voto invalido'; end if;
    insert into rodada_resposta(sala_id,n,user_id,dados) values(p_sala_id,p_n,v_uid,jsonb_build_object('acao','voto','alvo',v_alvo)) on conflict(sala_id,n,user_id) do update set dados=excluded.dados;
    v_lista:=coalesce(v_e->'votaram','[]'::jsonb); if not (v_lista ? v_uid::text) then v_lista:=v_lista || to_jsonb(v_uid); update salas set estado=estado || jsonb_build_object('votaram',v_lista),atualizada_em=clock_timestamp() where id=p_sala_id; end if;
    select count(*) into v_total from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text; select count(*) into v_votos from rodada_resposta where sala_id=p_sala_id and n=p_n and dados->>'acao'='voto'; if v_votos>=v_total then perform rodada_apurar_impostor(p_sala_id); end if;
  elsif p_acao='chute' then
    if v_e->>'fase' <> 'chute' or (v_e->>'pego')::uuid is distinct from v_uid then raise exception 'so o impostor pego chuta a palavra'; end if;
    select conteudo->>'palavra' into v_base from rodada_carta where sala_id=p_sala_id and n=p_carta_n and conteudo->>'papel'='normal' limit 1;
    if trim(coalesce(p_dados->>'texto',''))='' then raise exception 'digite um palpite'; end if;
    v_ok:=respostas_confere(left(trim(p_dados->>'texto'),60),v_base,'{}'::text[]); perform rodada_fechar_impostor(p_sala_id,case when v_ok then 'impostores' else 'grupo' end,jsonb_build_object('texto',left(trim(p_dados->>'texto'),60),'certo',v_ok));
  else raise exception 'acao invalida'; end if;
  return (select estado from salas where id=p_sala_id);
end $$;

create or replace function rodada_avancar(p_sala_id uuid, p_n int default null, p_carta_n int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_e jsonb;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if not exists(select 1 from sala_jogadores where sala_id=p_sala_id and user_id=auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  v_e:=v_s.estado;
  if v_s.jogo not in ('impostor','mimica','tabu','nota','quemsoueu','papelitos') then return v_e; end if;
  if v_s.status <> 'em_andamento' or (p_n is not null and p_n<>(v_e->>'n')::int) or (p_carta_n is not null and p_carta_n<>(v_e->>'carta_n')::int) or v_e->>'n' is null or v_e->>'carta_n' is null or v_e->>'fim' is null or now()<(v_e->>'fim')::timestamptz then return v_e; end if;
  if v_s.jogo in ('mimica','tabu') then perform rodada_avancar_cartas(p_sala_id); return (select estado from salas where id=p_sala_id); end if; -- 037
  if v_s.jogo in ('nota','quemsoueu','papelitos') then perform rodada_avancar_grupo(p_sala_id); return (select estado from salas where id=p_sala_id); end if; -- 040
  case v_e->>'fase'
    when 'papel' then update salas set estado=estado || jsonb_build_object('fase','discussao','fim',to_jsonb(now()+make_interval(secs=>(estado->>'discussao')::int))) where id=p_sala_id;
    when 'discussao' then update salas set estado=estado || jsonb_build_object('fase','votacao','fim',to_jsonb(now()+interval '60 seconds'),'votaram','[]'::jsonb) where id=p_sala_id;
    when 'votacao' then perform rodada_apurar_impostor(p_sala_id);
    when 'chute' then perform rodada_fechar_impostor(p_sala_id,'grupo',jsonb_build_object('texto',null,'certo',false));
    when 'resultado' then if (v_e->>'rodada')::int >= (v_e->>'total')::int then update salas set status='finalizado',estado=estado || jsonb_build_object('fase','fim','fim',null),atualizada_em=clock_timestamp() where id=p_sala_id; else perform rodada_abrir_impostor(p_sala_id,(v_e->>'rodada')::int+1); end if;
  end case;
  return (select estado from salas where id=p_sala_id);
end $$;

create or replace function rodada_proxima(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host pula pra proxima rodada'; end if;
  if v_s.status='em_andamento' and ((v_s.jogo='impostor' and v_s.estado->>'fase'='resultado') or (v_s.jogo in ('mimica','tabu','nota','quemsoueu','papelitos') and v_s.estado->>'fase'='resumo')) then
    update salas set estado=jsonb_set(estado,'{fim}',to_jsonb(now()-interval '1 second')) where id=p_sala_id;
    return rodada_avancar(p_sala_id,null,null);
  end if;
  return v_s.estado;
end $$;

create or replace function rodada_nova_partida(p_sala_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if not exists(select 1 from sala_jogadores where sala_id=p_sala_id and user_id=auth.uid()) then raise exception 'voce nao esta nessa sala'; end if;
  if v_s.status <> 'finalizado' then raise exception 'a partida ainda nao terminou'; end if;
  if v_s.host_id<>auth.uid() then if not sala_host_ausente(p_sala_id) then raise exception 'so o host comeca uma nova partida'; end if; update salas set host_id=auth.uid() where id=p_sala_id; end if;
  delete from rodada_resposta where sala_id=p_sala_id; delete from rodada_carta where sala_id=p_sala_id;
  update salas set status='lobby',estado=jsonb_build_object('config',coalesce(v_s.estado->'config',case when v_s.jogo='impostor' then jsonb_build_object('impostores',1,'discussao',120,'total',5) else '{}'::jsonb end)),atualizada_em=clock_timestamp() where id=p_sala_id;
  return jsonb_build_object('ok',true);
end $$;

revoke all on function sorteio_justo(uuid,text,uuid[],int), rodada_abrir_impostor(uuid,int), rodada_fechar_impostor(uuid,text,jsonb), rodada_apurar_impostor(uuid), rodada_presentes(uuid,interval) from public, anon, authenticated;

-- o motor antigo do Impostor (031) escreve o mesmo estado num formato incompatível: fechado pro cliente.
-- Os iniciadores internos da Manada/The Mind também (sem checagem de host nem de jogo); o front usa iniciar_partida.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace='public'::regnamespace
    and (p.proname like 'impostor\_%' or p.proname in ('iniciar_partida_manada','iniciar_partida_themind','calcular_resultado_manada','distribuir_rodada_themind'))
  loop execute format('revoke execute on function %s from public, anon, authenticated', r.f); end loop;
end $$;
revoke all on function rodada_config(uuid,jsonb), rodada_iniciar(uuid), rodada_acao(uuid,int,int,text,jsonb), rodada_avancar(uuid,int,int), rodada_proxima(uuid), rodada_nova_partida(uuid) from public, anon;
grant execute on function rodada_config(uuid,jsonb), rodada_iniciar(uuid), rodada_acao(uuid,int,int,text,jsonb), rodada_avancar(uuid,int,int), rodada_proxima(uuid), rodada_nova_partida(uuid) to authenticated;
revoke execute on function sala_max_jogadores(text) from authenticated;

-- Impostor começado no motor antigo não tem carta_n e travaria: volta pro lobby, mantendo a config.
update salas set status = 'lobby', estado = '{}'::jsonb, atualizada_em = clock_timestamp()
 where jogo = 'impostor' and status = 'em_andamento' and not coalesce(estado ? 'carta_n', false);
