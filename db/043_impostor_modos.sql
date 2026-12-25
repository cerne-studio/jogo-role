-- Impostor: votos múltiplos e modos. Aplicar depois da 034; não expor segredo em salas.estado.
begin;

alter table rodada_sala add column if not exists segredo jsonb not null default '{}'::jsonb;

create or replace function rodada_config(p_sala_id uuid, p_config jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_i int; v_d int; v_t int; v_m text;
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if v_s.host_id is distinct from auth.uid() then raise exception 'so o host muda a configuracao'; end if;
  if v_s.status <> 'lobby' then raise exception 'a partida ja comecou'; end if;
  if v_s.jogo not in ('impostor','mimica','tabu','nota','quemsoueu','papelitos') then raise exception 'as regras deste jogo ainda nao foram publicadas'; end if;
  p_config:=coalesce(p_config,'{}'::jsonb);
  if jsonb_typeof(p_config) <> 'object' or octet_length(p_config::text) > 2000 then raise exception 'configuracao invalida'; end if;
  if v_s.jogo in ('mimica','tabu') then p_config:=rodada_config_cartas(v_s.jogo,p_config); end if;
  if v_s.jogo in ('nota','quemsoueu','papelitos') then p_config:=rodada_config_grupo(v_s.jogo,p_config); end if;
  if v_s.jogo <> 'impostor' then
    update salas set estado=estado || jsonb_build_object('config',p_config),atualizada_em=clock_timestamp() where id=p_sala_id;
    return (select estado from salas where id=p_sala_id);
  end if;
  v_i:=coalesce((p_config->>'impostores')::int,1); v_d:=coalesce((p_config->>'discussao')::int,120); v_t:=coalesce((p_config->>'total')::int,5);
  v_m:=coalesce(nullif(p_config->>'modo',''),'palpite');
  if v_i not between 1 and 4 then raise exception 'de 1 a 4 impostores'; end if;
  if v_d not in (60,120,180,300) then raise exception 'a discussao tem 1, 2, 3 ou 5 minutos'; end if;
  if v_t not between 1 and 20 then raise exception 'de 1 a 20 rodadas'; end if;
  if v_m not in ('palpite','sem_palpite','secreto') then raise exception 'modo invalido'; end if;
  update salas set estado=estado || jsonb_build_object('config',jsonb_build_object('impostores',v_i,'discussao',v_d,'total',v_t,'modo',v_m)),atualizada_em=clock_timestamp() where id=p_sala_id;
  return (select estado from salas where id=p_sala_id);
end $$;

create or replace function rodada_abrir_impostor(p_sala_id uuid, p_n int)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_rs rodada_sala%rowtype; v_fila int[]; v_id int; v_cat text; v_base text; v_imp_palavra text;
  v_ids uuid[]; v_imp uuid[]; v_qtd int; v_uid uuid; v_modo text;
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
  if cardinality(v_ids) < 3 then v_ids:=rodada_presentes(p_sala_id,make_interval(secs=>120+coalesce((v_s.estado->'config'->>'discussao')::int,60))); end if;
  if cardinality(v_ids) < 3 then
    if p_n = 1 then raise exception 'precisa de pelo menos 3 jogadores presentes'; end if;
    update salas set status='finalizado',estado=estado || jsonb_build_object('fase','fim','fim',null,'aviso','Ficaram menos de 3 jogadores na sala.'),atualizada_em=clock_timestamp() where id=p_sala_id;
    return;
  end if;
  v_qtd:=greatest(1,least((v_s.estado->'config'->>'impostores')::int,(cardinality(v_ids)-1)/2));
  v_modo:=coalesce(v_s.estado->'config'->>'modo','palpite');
  -- no secreto ninguém sabe o papel: troca os lados do par para o banco de palavras não denunciar quem é quem
  if v_modo='secreto' and random()<0.5 then select v_imp_palavra,v_base into v_base,v_imp_palavra; end if;
  v_imp:=sorteio_justo(p_sala_id,'impostor',v_ids,v_qtd);
  update rodada_sala set fila=v_rs.fila,ponteiro=v_rs.ponteiro+1,segredo=jsonb_build_object('n',p_n,'impostores',to_jsonb(v_imp),'base',v_base,'impostor',v_imp_palavra) where sala_id=p_sala_id;
  foreach v_uid in array v_ids loop
    insert into rodada_carta(sala_id,n,user_id,conteudo) values (p_sala_id,p_n,v_uid,
      case when v_modo='secreto' then jsonb_build_object('papel','oculto','palavra',case when v_uid=any(v_imp) then v_imp_palavra else v_base end)
           else jsonb_build_object('papel',case when v_uid=any(v_imp) then 'impostor' else 'normal' end,'palavra',case when v_uid=any(v_imp) then v_imp_palavra else v_base end) end)
    on conflict (sala_id,n,user_id) do update set conteudo=excluded.conteudo;
  end loop;
  update salas set estado=estado || jsonb_build_object('fase','papel','rodada',p_n,'n',p_n,'carta_n',p_n,'participantes',to_jsonb(v_ids),'categoria',v_cat,'qtd_impostores',v_qtd,'modo',v_modo,'max_votos',v_qtd,
    'quem_comeca',to_jsonb((sorteio_justo(p_sala_id,'quem_comeca',v_ids,1))[1]),'fim',to_jsonb(now()+interval '45 seconds'),'prontos','[]'::jsonb,'quer_votar','[]'::jsonb,'votaram','[]'::jsonb,'pegos','[]'::jsonb,'pego',null,'resultado',null),atualizada_em=clock_timestamp() where id=p_sala_id;
end $$;

create or replace function rodada_fechar_impostor(p_sala_id uuid, p_venc text, p_chute jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_s salas%rowtype; v_rs rodada_sala%rowtype; v_e jsonb; v_placar jsonb; v_pontos jsonb:='{}'::jsonb; v_votos jsonb; v_cont jsonb; v_chutes jsonb;
  v_base text; v_imp_palavra text; v_imp uuid[]; v_pegos uuid[]; v_esc uuid[]:='{}'::uuid[]; v_ativos uuid[]; v_modo text; v_venc text; r record; v_uid uuid; v_d int; v_acertou boolean; v_pego uuid;
begin
  select * into v_s from salas where id=p_sala_id; v_e:=v_s.estado; v_placar:=v_e->'placar'; v_modo:=coalesce(v_e->>'modo','palpite');
  select * into v_rs from rodada_sala where sala_id=p_sala_id;
  select coalesce(array_agg(value::uuid),'{}'::uuid[]) into v_pegos from jsonb_array_elements_text(coalesce(v_e->'pegos',case when (v_e ? 'pego') and (v_e->'pego' <> 'null'::jsonb) then jsonb_build_array(v_e->>'pego') else '[]'::jsonb end));
  if coalesce((v_rs.segredo->>'n')::int,-1)=(v_e->>'carta_n')::int then
    select coalesce(array_agg(value::uuid),'{}'::uuid[]) into v_imp from jsonb_array_elements_text(coalesce(v_rs.segredo->'impostores','[]'::jsonb));
    v_base:=v_rs.segredo->>'base'; v_imp_palavra:=v_rs.segredo->>'impostor';
  end if;
  if coalesce(cardinality(v_imp),0)=0 then
    select array_agg(c.user_id) filter(where c.conteudo->>'papel'='impostor'),max(c.conteudo->>'palavra') filter(where c.conteudo->>'papel'='normal'),max(c.conteudo->>'palavra') filter(where c.conteudo->>'papel'='impostor') into v_imp,v_base,v_imp_palavra from rodada_carta c where c.sala_id=p_sala_id and c.n=(v_e->>'carta_n')::int;
  end if;
  select coalesce(array_agg(i),'{}'::uuid[]) into v_ativos from unnest(v_imp) i where exists(select 1 from sala_jogadores j where j.sala_id=p_sala_id and j.user_id=i);
  if cardinality(v_ativos)=0 then v_ativos:=v_imp; end if;
  foreach v_uid in array v_ativos loop
    select coalesce((dados->'chute'->>'certo')::boolean,false) into v_acertou from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and user_id=v_uid;
    if not (v_uid=any(v_pegos)) or (v_modo='palpite' and v_acertou) then v_esc:=array_append(v_esc,v_uid); end if;
  end loop;
  v_venc:=case when cardinality(v_esc)=0 then 'grupo' else 'impostores' end;
  for r in select user_id from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text loop
    if r.user_id=any(v_imp) then v_d:=case when r.user_id=any(v_esc) then 2 else 0 end;
    else
      v_d:=case when v_venc='grupo' then 1 else 0 end;
      v_d:=v_d+(select count(*) from rodada_resposta rr cross join lateral jsonb_array_elements_text(coalesce(rr.dados->'alvos',jsonb_build_array(rr.dados->>'alvo'))) a where rr.sala_id=p_sala_id and rr.n=(v_e->>'n')::int and rr.user_id=r.user_id and a.value::uuid=any(v_imp));
    end if;
    v_pontos:=v_pontos || jsonb_build_object(r.user_id::text,v_d); v_placar:=jsonb_set(v_placar,array[r.user_id::text],to_jsonb(coalesce((v_placar->>r.user_id::text)::int,0)+v_d));
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('votante',user_id,'alvo',dados->>'alvo','alvos',coalesce(dados->'alvos',jsonb_build_array(dados->>'alvo')))),'[]'::jsonb) into v_votos from rodada_resposta where sala_id=p_sala_id and n=(v_e->>'n')::int and dados->>'acao'='voto';
  select coalesce(jsonb_object_agg(alvo,qtd),'{}'::jsonb) into v_cont from (select a.value alvo,count(*) qtd from rodada_resposta rr cross join lateral jsonb_array_elements_text(coalesce(rr.dados->'alvos',jsonb_build_array(rr.dados->>'alvo'))) a where rr.sala_id=p_sala_id and rr.n=(v_e->>'n')::int and rr.dados->>'acao'='voto' group by a.value) q;
  -- pego/chute (clientes antigos) falam sempre de um impostor pego; chutes só existem se houve a fase de palpite
  v_pego:=coalesce(v_rs.segredo->>'pego',v_e->>'pego')::uuid;
  select coalesce(jsonb_agg(jsonb_build_object('jogador',u,'texto',rr.dados->'chute'->>'texto','certo',coalesce((rr.dados->'chute'->>'certo')::boolean,false)) order by ord),'[]'::jsonb) into v_chutes from unnest(v_pegos) with ordinality p(u,ord) left join rodada_resposta rr on rr.sala_id=p_sala_id and rr.n=(v_e->>'n')::int and rr.user_id=u and rr.dados ? 'chute' where v_e->>'fase'='chute' and u=any(v_imp);
  update salas set estado=v_e || jsonb_build_object('fase','resultado','fim',to_jsonb(now()+interval '25 seconds'),'placar',v_placar,'resultado',jsonb_build_object('vencedor',v_venc,'palavra_base',v_base,'palavra_impostor',v_imp_palavra,'impostores',to_jsonb(v_imp),'votos',v_votos,'contagem',v_cont,'pegos',to_jsonb(v_pegos),'escaparam',to_jsonb(v_esc),'chutes',v_chutes,'pego',v_pego,'chute',coalesce(p_chute,(select c-'jogador' from jsonb_array_elements(v_chutes) c where (c->>'jogador')::uuid=v_pego)),'pontos',v_pontos)),atualizada_em=clock_timestamp() where id=p_sala_id;
end $$;

create or replace function rodada_apurar_impostor(p_sala_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_e jsonb; v_rs rodada_sala%rowtype; v_imp uuid[]; v_pegos uuid[]; v_modo text; v_k int; v_pego uuid; v_presente boolean;
begin
  select estado into v_e from salas where id=p_sala_id; select * into v_rs from rodada_sala where sala_id=p_sala_id;
  v_k:=coalesce((v_e->>'max_votos')::int,1); v_modo:=coalesce(v_e->>'modo','palpite');
  if coalesce((v_rs.segredo->>'n')::int,-1)=(v_e->>'carta_n')::int then select coalesce(array_agg(value::uuid),'{}'::uuid[]) into v_imp from jsonb_array_elements_text(coalesce(v_rs.segredo->'impostores','[]'::jsonb)); end if;
  if coalesce(cardinality(v_imp),0)=0 then select coalesce(array_agg(user_id),'{}'::uuid[]) into v_imp from rodada_carta where sala_id=p_sala_id and n=(v_e->>'carta_n')::int and conteudo->>'papel'='impostor'; end if;
  select coalesce(array_agg(c.alvo::uuid order by c.qtd desc,c.alvo::uuid),'{}'::uuid[]) into v_pegos from (
    select a.value alvo,count(*) qtd from rodada_resposta rr cross join lateral jsonb_array_elements_text(coalesce(rr.dados->'alvos',jsonb_build_array(rr.dados->>'alvo'))) a
    where rr.sala_id=p_sala_id and rr.n=(v_e->>'n')::int and rr.dados->>'acao'='voto' group by a.value
  ) c where c.qtd>0 and (select count(*) from (
    select a2.value alvo,count(*) qtd from rodada_resposta rr2 cross join lateral jsonb_array_elements_text(coalesce(rr2.dados->'alvos',jsonb_build_array(rr2.dados->>'alvo'))) a2
    where rr2.sala_id=p_sala_id and rr2.n=(v_e->>'n')::int and rr2.dados->>'acao'='voto' group by a2.value
  ) d where d.qtd>=c.qtd)<=v_k;
  -- impostor pego que ainda está na sala vem primeiro; inocente pego nunca vira 'pego'
  select u,presente into v_pego,v_presente from (
    select u,ord,exists(select 1 from sala_jogadores j where j.sala_id=p_sala_id and j.user_id=u) presente from unnest(v_pegos) with ordinality p(u,ord) where u=any(v_imp)
  ) q order by presente desc,ord limit 1;
  -- com mais de um pego, dizer qual é impostor entregaria o papel no estado público: fica no segredo até o resultado
  update rodada_sala set segredo=coalesce(segredo,'{}'::jsonb) || jsonb_build_object('pego',v_pego) where sala_id=p_sala_id;
  if v_modo='palpite' and v_presente then
    update salas set estado=v_e || jsonb_build_object('fase','chute','pegos',to_jsonb(v_pegos),'pego',case when cardinality(v_pegos)=1 then v_pego end,'fim',to_jsonb(now()+interval '30 seconds')),atualizada_em=clock_timestamp() where id=p_sala_id;
  else
    update salas set estado=v_e || jsonb_build_object('pegos',to_jsonb(v_pegos),'pego',case when cardinality(v_pegos)=1 then v_pego end) where id=p_sala_id;
    perform rodada_fechar_impostor(p_sala_id,'',null);
  end if;
end $$;

create or replace function rodada_acao(p_sala_id uuid, p_n int, p_carta_n int, p_acao text, p_dados jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid:=auth.uid(); v_s salas%rowtype; v_e jsonb; v_lista jsonb; v_total int; v_votos int; v_alvos jsonb; v_k int; v_base text; v_ok boolean; v_pegos uuid[];
begin
  select * into v_s from salas where id=p_sala_id for update;
  if not found then raise exception 'sala nao encontrada'; end if;
  if not exists(select 1 from sala_jogadores where sala_id=p_sala_id and user_id=v_uid) then raise exception 'voce nao esta nessa sala'; end if;
  v_e:=v_s.estado;
  if v_s.jogo not in ('impostor','mimica','tabu','nota','quemsoueu','papelitos') then raise exception 'as regras deste jogo ainda nao foram publicadas'; end if;
  if v_s.status <> 'em_andamento' or p_n is distinct from (v_e->>'n')::int or p_carta_n is null or p_carta_n is distinct from (v_e->>'carta_n')::int then return v_e; end if;
  if now()>coalesce((v_e->>'fim')::timestamptz,now()+interval '1 day')+interval '2 seconds' then return v_e; end if;
  if v_s.jogo in ('mimica','tabu') then perform rodada_acao_cartas(p_sala_id,p_acao,p_dados); return (select estado from salas where id=p_sala_id); end if;
  if v_s.jogo in ('nota','quemsoueu','papelitos') then perform rodada_acao_grupo(p_sala_id,p_acao,p_dados); return (select estado from salas where id=p_sala_id); end if;
  if not coalesce((v_e->'participantes') ? v_uid::text,false) then raise exception 'voce entra na proxima rodada'; end if;
  if p_acao='pronto' then
    if v_e->>'fase'<>'papel' then raise exception 'agora nao e hora disso'; end if;
    v_lista:=coalesce(v_e->'prontos','[]'::jsonb); if not (v_lista ? v_uid::text) then v_lista:=v_lista || to_jsonb(v_uid); update salas set estado=estado || jsonb_build_object('prontos',v_lista),atualizada_em=clock_timestamp() where id=p_sala_id; end if;
    select count(*) into v_total from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text;
    if jsonb_array_length(v_lista)>=v_total then update salas set estado=estado || jsonb_build_object('fase','discussao','fim',to_jsonb(now()+make_interval(secs=>(estado->>'discussao')::int))) where id=p_sala_id; end if;
  elsif p_acao='querer_votar' then
    if v_e->>'fase'<>'discussao' then raise exception 'agora nao e hora disso'; end if;
    v_lista:=coalesce(v_e->'quer_votar','[]'::jsonb); if not (v_lista ? v_uid::text) then v_lista:=v_lista || to_jsonb(v_uid); update salas set estado=estado || jsonb_build_object('quer_votar',v_lista),atualizada_em=clock_timestamp() where id=p_sala_id; end if;
    select count(*) into v_total from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text;
    if jsonb_array_length(v_lista)*2>v_total then update salas set estado=estado || jsonb_build_object('fase','votacao','fim',to_jsonb(now()+interval '60 seconds'),'votaram','[]'::jsonb) where id=p_sala_id; end if;
  elsif p_acao='voto' then
    if v_e->>'fase'<>'votacao' then raise exception 'agora nao e hora de votar'; end if;
    v_k:=coalesce((v_e->>'max_votos')::int,1); v_alvos:=case when jsonb_typeof(p_dados->'alvos')='array' then p_dados->'alvos' else jsonb_build_array(p_dados->>'alvo') end;
    if jsonb_array_length(v_alvos) not between 1 and v_k or exists(select 1 from jsonb_array_elements_text(v_alvos) a where nullif(a.value,'') is null or a.value::uuid=v_uid or not (v_e->'participantes') ? a.value or not exists(select 1 from sala_jogadores where sala_id=p_sala_id and user_id=a.value::uuid)) or (select count(distinct value) from jsonb_array_elements_text(v_alvos))<>jsonb_array_length(v_alvos) then raise exception 'voto invalido'; end if;
    insert into rodada_resposta(sala_id,n,user_id,dados) values(p_sala_id,p_n,v_uid,jsonb_build_object('acao','voto','alvo',v_alvos->>0,'alvos',v_alvos)) on conflict(sala_id,n,user_id) do update set dados=excluded.dados;
    v_lista:=coalesce(v_e->'votaram','[]'::jsonb); if not (v_lista ? v_uid::text) then v_lista:=v_lista || to_jsonb(v_uid); update salas set estado=estado || jsonb_build_object('votaram',v_lista),atualizada_em=clock_timestamp() where id=p_sala_id; end if;
    select count(*) into v_total from sala_jogadores where sala_id=p_sala_id and (v_e->'participantes') ? user_id::text; select count(*) into v_votos from rodada_resposta where sala_id=p_sala_id and n=p_n and dados->>'acao'='voto'; if v_votos>=v_total then perform rodada_apurar_impostor(p_sala_id); end if;
  elsif p_acao='chute' then
    if v_e->>'fase'<>'chute' then raise exception 'agora nao e hora disso'; end if;
    select coalesce(array_agg(value::uuid),'{}'::uuid[]) into v_pegos from jsonb_array_elements_text(coalesce(v_e->'pegos',jsonb_build_array(v_e->>'pego')));
    -- só impostor pego chuta; o papel vem do segredo (ou da carta, em rodada aberta antes desta migração)
    select coalesce(array_agg(p order by ord),'{}'::uuid[]) into v_pegos from unnest(v_pegos) with ordinality q(p,ord) where exists(
      select 1 from rodada_sala rs where rs.sala_id=p_sala_id and (rs.segredo->>'n')::int=p_carta_n and rs.segredo->'impostores' ? p::text
      union all select 1 from rodada_carta c where c.sala_id=p_sala_id and c.n=p_carta_n and c.user_id=p and c.conteudo->>'papel'='impostor');
    if not (v_uid=any(v_pegos)) or exists(select 1 from rodada_resposta where sala_id=p_sala_id and n=p_n and user_id=v_uid and dados ? 'chute') then raise exception 'so impostor pego chuta, e uma vez'; end if;
    if trim(coalesce(p_dados->>'texto',''))='' then raise exception 'digite um palpite'; end if;
    select segredo->>'base' into v_base from rodada_sala where sala_id=p_sala_id and (segredo->>'n')::int=p_carta_n;
    if v_base is null then select conteudo->>'palavra' into v_base from rodada_carta where sala_id=p_sala_id and n=p_carta_n and conteudo->>'papel'='normal' limit 1; end if;
    v_ok:=respostas_confere(left(trim(p_dados->>'texto'),60),v_base,'{}'::text[]);
    insert into rodada_resposta(sala_id,n,user_id,dados) values(p_sala_id,p_n,v_uid,jsonb_build_object('chute',jsonb_build_object('texto',left(trim(p_dados->>'texto'),60),'certo',v_ok))) on conflict(sala_id,n,user_id) do update set dados=rodada_resposta.dados || excluded.dados;
    -- a sala não muda aqui: avisar que alguém chutou, ou só tocar na linha, mostraria aos outros que há mais impostor entre os pegos
    if not exists(select 1 from sala_jogadores j where j.sala_id=p_sala_id and j.user_id=any(v_pegos)
      and not exists(select 1 from rodada_resposta rr where rr.sala_id=p_sala_id and rr.n=p_n and rr.user_id=j.user_id and rr.dados ? 'chute')) then perform rodada_fechar_impostor(p_sala_id,'',null); end if;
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
  if v_s.status<>'em_andamento' or (p_n is not null and p_n<>(v_e->>'n')::int) or (p_carta_n is not null and p_carta_n<>(v_e->>'carta_n')::int) or v_e->>'n' is null or v_e->>'carta_n' is null or v_e->>'fim' is null or now()<(v_e->>'fim')::timestamptz then return v_e; end if;
  if v_s.jogo in ('mimica','tabu') then perform rodada_avancar_cartas(p_sala_id); return (select estado from salas where id=p_sala_id); end if;
  if v_s.jogo in ('nota','quemsoueu','papelitos') then perform rodada_avancar_grupo(p_sala_id); return (select estado from salas where id=p_sala_id); end if;
  case v_e->>'fase'
    when 'papel' then update salas set estado=estado || jsonb_build_object('fase','discussao','fim',to_jsonb(now()+make_interval(secs=>(estado->>'discussao')::int))) where id=p_sala_id;
    when 'discussao' then update salas set estado=estado || jsonb_build_object('fase','votacao','fim',to_jsonb(now()+interval '60 seconds'),'votaram','[]'::jsonb) where id=p_sala_id;
    when 'votacao' then perform rodada_apurar_impostor(p_sala_id);
    when 'chute' then perform rodada_fechar_impostor(p_sala_id,'',null);
    when 'resultado' then if (v_e->>'rodada')::int>=(v_e->>'total')::int then update salas set status='finalizado',estado=estado || jsonb_build_object('fase','fim','fim',null),atualizada_em=clock_timestamp() where id=p_sala_id; else perform rodada_abrir_impostor(p_sala_id,(v_e->>'rodada')::int+1); end if;
  end case;
  return (select estado from salas where id=p_sala_id);
end $$;

revoke all on function rodada_abrir_impostor(uuid,int), rodada_fechar_impostor(uuid,text,jsonb), rodada_apurar_impostor(uuid) from public, anon, authenticated;
revoke all on function rodada_config(uuid,jsonb), rodada_iniciar(uuid), rodada_acao(uuid,int,int,text,jsonb), rodada_avancar(uuid,int,int), rodada_proxima(uuid), rodada_nova_partida(uuid) from public, anon;
grant execute on function rodada_config(uuid,jsonb), rodada_iniciar(uuid), rodada_acao(uuid,int,int,text,jsonb), rodada_avancar(uuid,int,int), rodada_proxima(uuid), rodada_nova_partida(uuid) to authenticated;

commit;
