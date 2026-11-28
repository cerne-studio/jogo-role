-- Modo TV: uma tela só de leitura (abre com ?tv=CODIGO num navegador de TV, Chromecast ou espelhamento) que mostra
-- a partida em tamanho grande. Não entra na sala como jogador e NUNCA lê tabela secreta: só o mesmo "estado" público
-- que já viaja pra todos os celulares da sala. Funciona sem login (anon), por isso as funções são entregues
-- de forma explícita a anon e authenticated. Rode depois de db/029_hardening_revisao.sql.

create or replace function tv_estado(p_codigo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
begin
  if coalesce(p_codigo, '') !~ '^[0-9]{6}$' then
    raise exception 'codigo invalido';
  end if;
  select * into v_sala from salas where codigo = p_codigo;
  if not found then
    raise exception 'sala nao encontrada';
  end if;
  return jsonb_build_object(
    'sala_id', v_sala.id,
    'codigo', v_sala.codigo,
    'jogo', v_sala.jogo,
    'status', v_sala.status,
    'host_id', v_sala.host_id,
    'estado', v_sala.estado,
    'atualizada_em', v_sala.atualizada_em,
    'agora', now(),
    'jogadores', coalesce((select jsonb_agg(jsonb_build_object('user_id', user_id, 'nome', nome) order by entrou_em)
                           from sala_jogadores where sala_id = v_sala.id), '[]'::jsonb));
end;
$$;

-- Traços do quadro do HINT (só o turno atual), em lotes a partir do último id que a TV já viu.
create or replace function tv_tracos(p_codigo text, p_apos bigint default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sala salas%rowtype;
begin
  if coalesce(p_codigo, '') !~ '^[0-9]{6}$' then
    raise exception 'codigo invalido';
  end if;
  select * into v_sala from salas where codigo = p_codigo and jogo = 'hint';
  if not found then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'ops', ops) order by id)
    from (select id, ops from hint_tracos
          where sala_id = v_sala.id and turno = coalesce((v_sala.estado->>'turno')::int, 0) and id > p_apos
          order by id limit 300) t), '[]'::jsonb);
end;
$$;

revoke all on function tv_estado(text) from public;
revoke all on function tv_tracos(text, bigint) from public;
grant execute on function tv_estado(text) to anon, authenticated;
grant execute on function tv_tracos(text, bigint) to anon, authenticated;
