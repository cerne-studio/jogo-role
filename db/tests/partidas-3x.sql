-- Jogos online: 3 partidas completas cada. Os 8 com "Nova partida" (a 2ª com um jogador sumindo no meio),
-- toque duplo, ação fora da vez, leitura de segredo como authenticated e anon, e contagem dos sorteios.
-- No fim do arquivo, The Mind, PdF, draft e Palpite. The Mind, PdF e draft não têm "Nova partida":
-- a tela final só sai, então cada partida abre uma sala nova. O erro final de cada bloco desfaz tudo.
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $f$;
create or replace function pg_temp.st(sid uuid) returns jsonb language sql as $f$ select estado from salas where id = sid $f$;
create or replace function pg_temp.ok(cond boolean, nome text) returns text language sql as $f$
  select case when coalesce(cond, false) then 'PASS ' else 'FAIL ' end || nome || E'\n'
$f$;
create or replace function pg_temp.vencer(sid uuid) returns void language sql as $f$
  update salas set estado = jsonb_set(estado, '{fim}', to_jsonb(now() - interval '3 seconds')) where id = sid and estado ? 'fim'
$f$;
create or replace function pg_temp.presenca(sid uuid, u uuid, seg int) returns void language sql as $f$
  insert into sala_presenca(sala_id, user_id, visto) values (sid, u, clock_timestamp() - make_interval(secs => seg))
  on conflict (sala_id, user_id) do update set visto = excluded.visto
$f$;
create or replace function pg_temp.act(sid uuid, u uuid, acao text, dados jsonb default '{}') returns void language plpgsql as $f$
declare e jsonb := pg_temp.st(sid); jg text := (select jogo from salas where id = sid);
begin
  if e ? 'carta_em' then update salas set estado = jsonb_set(estado, '{carta_em}', to_jsonb(clock_timestamp() - interval '2 seconds')) where id = sid; end if;
  perform pg_temp.as_user(u);
  if jg = 'resistencia' then perform resist_acao(sid, (e->>'n')::int, acao, dados);
  else perform rodada_acao(sid, (e->>'n')::int, (e->>'carta_n')::int, acao, dados); end if;
end $f$;
-- prazo vencido: qualquer celular presente empurra
create or replace function pg_temp.avancar(sid uuid, u uuid) returns void language plpgsql as $f$
declare e jsonb; jg text := (select jogo from salas where id = sid);
begin
  perform pg_temp.vencer(sid); e := pg_temp.st(sid); perform pg_temp.as_user(u);
  if jg = 'resistencia' then perform resist_avancar(sid);
  elsif jg = 'manada' then perform manada_avancar(sid);
  else perform rodada_avancar(sid, (e->>'n')::int, (e->>'carta_n')::int); end if;
end $f$;
create or replace function pg_temp.iniciar(sid uuid, host uuid) returns void language plpgsql as $f$
declare jg text := (select jogo from salas where id = sid); cfg jsonb;
begin
  perform pg_temp.as_user(host);
  cfg := case jg when 'impostor' then '{"impostores":1,"discussao":60,"total":3}'
                 when 'mimica' then '{"rodadas":1,"tempo":60}' when 'tabu' then '{"rodadas":1,"tempo":60}'
                 when 'nota' then '{"rodadas":1,"tempo":60}' when 'quemsoueu' then '{"voltas":2,"tempo":60}'
                 when 'papelitos' then '{"quantidade":3,"tempo":30}' end::jsonb;
  if cfg is not null then perform rodada_config(sid, cfg); end if;
  if jg = 'resistencia' then perform resist_iniciar(sid);
  elsif jg = 'manada' then perform iniciar_partida(sid);
  else perform rodada_iniciar(sid); end if;
end $f$;

-- um passo legítimo, só com quem está presente (p[1] é o host e nunca some)
create or replace function pg_temp.passo(sid uuid, p uuid[], fora uuid) returns void language plpgsql as $f$
declare jg text := (select jogo from salas where id = sid); e jsonb := pg_temp.st(sid); fase text; vivos uuid[];
  u uuid; vez uuid; antes jsonb; i int; k int; j int;
begin
  fase := e->>'fase'; antes := e;
  vivos := array(select x from unnest(p) with ordinality t(x, o) where x is distinct from fora order by o);
  k := cardinality(vivos); vez := nullif(e->>'vez', '')::uuid;
  if jg = 'manada' then
    if fase = 'respondendo' then
      j := 2 + ((e->>'rodada')::int % (k - 1));
      for i in 1..k loop
        exit when pg_temp.st(sid)->>'fase' <> 'respondendo';
        perform pg_temp.as_user(vivos[i]); perform confirmar_resposta(sid, case when i = j then 'verde' else 'azul' end);
      end loop;
    elsif fase = 'revisao' then perform pg_temp.as_user(p[1]); perform manada_revisar(sid, (e->>'n')::int, 'confirmar');
    else perform pg_temp.as_user(p[1]); perform proxima_rodada(sid);
    end if;
  elsif jg = 'resistencia' then
    if fase = 'papel' then foreach u in array vivos loop perform pg_temp.act(sid, u, 'pronto'); end loop;
    elsif fase = 'proposta' and (e->>'lider')::uuid = any(vivos) then
      perform pg_temp.act(sid, (e->>'lider')::uuid, 'equipe', jsonb_build_object('ids', to_jsonb(vivos[1:(e->>'tamanho')::int])));
    elsif fase = 'votacao' then foreach u in array vivos loop perform pg_temp.act(sid, u, 'voto', '{"sim":true}'); end loop;
    elsif fase = 'missao' then
      foreach u in array vivos loop
        if e->'equipe' ? u::text and pg_temp.st(sid)->>'fase' = 'missao' then perform pg_temp.act(sid, u, 'missao', '{"sabotar":false}'); end if;
      end loop;
    end if;
  else
    if fase = 'papel' then foreach u in array vivos loop perform pg_temp.act(sid, u, 'pronto'); end loop;
    elsif fase = 'discussao' then
      foreach u in array vivos loop exit when pg_temp.st(sid)->>'fase' <> 'discussao'; perform pg_temp.act(sid, u, 'querer_votar'); end loop;
    elsif fase = 'votacao' then
      for i in 1..k loop
        exit when pg_temp.st(sid)->>'fase' <> 'votacao';
        perform pg_temp.act(sid, vivos[i], 'voto', jsonb_build_object('alvo', vivos[case when i = 1 then 2 else 1 end]));
      end loop;
    elsif fase = 'chute' and (e->>'pego')::uuid = any(vivos) then perform pg_temp.act(sid, (e->>'pego')::uuid, 'chute', '{"texto":"qualquer"}');
    elsif fase = 'escrita' then
      for i in 1..k loop
        exit when pg_temp.st(sid) ? 'equipes';
        perform pg_temp.act(sid, vivos[i], 'enviar', jsonb_build_object('papeis', jsonb_build_array('zzsegredo'||i||'a', 'zzsegredo'||i||'b', 'zzsegredo'||i||'c')));
      end loop;
    elsif fase = 'preparo' and vez = any(vivos) then perform pg_temp.act(sid, vez, 'comecar');
    elsif fase in ('jogando', 'palpite') and vez = any(vivos) then
      u := (select x from unnest(vivos) x where x <> vez limit 1);
      if jg = 'nota' then
        foreach u in array vivos loop
          if u <> vez and pg_temp.st(sid)->>'fase' = 'palpite' then perform pg_temp.act(sid, u, 'palpite', '{"nota":5}'); end if;
        end loop;
      elsif jg = 'quemsoueu' then perform pg_temp.act(sid, u, 'acertou');
      elsif jg = 'papelitos' then perform pg_temp.act(sid, vez, 'acertou');
      else perform pg_temp.act(sid, vez, 'acertou', jsonb_build_object('quem', u));
      end if;
      if jg in ('mimica', 'tabu') then perform pg_temp.avancar(sid, p[1]); end if;
    elsif fase in ('resultado', 'resumo') and jg = 'impostor' then
      perform pg_temp.as_user(p[1]); perform rodada_proxima(sid);
    end if;
  end if;
  -- nada andou (vez de quem sumiu, tela de resultado...): o prazo vence
  if pg_temp.st(sid) = antes and (select status from salas where id = sid) = 'em_andamento' then
    perform pg_temp.avancar(sid, p[1]);
  end if;
end $f$;

-- linhas visíveis pra um papel do Postgres; bloqueado por permissão conta como zero
create or replace function pg_temp.ve(u uuid, papel text, q text) returns bigint language plpgsql as $f$
declare c bigint;
begin
  if papel = 'anon' then
    perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  else perform pg_temp.as_user(u); end if;
  begin
    execute format('set local role %I', papel); execute q into c; reset role; return c;
  exception when insufficient_privilege then reset role; return 0;
  end;
end $f$;
create or replace function pg_temp.vazamentos(sid uuid, p uuid[]) returns bigint language plpgsql as $f$
declare u uuid; t bigint := 0; q text;
begin
  foreach u in array p loop
    t := t + pg_temp.ve(u, 'authenticated', format('select count(*) from rodada_carta where sala_id = %L and user_id <> %L', sid, u));
    foreach q in array array['rodada_resposta', 'rodada_sala', 'manada_respostas', 'sorteio_historico'] loop
      t := t + pg_temp.ve(u, 'authenticated', format('select count(*) from %I where sala_id = %L %s', q, sid,
             case when q in ('rodada_resposta', 'manada_respostas') then format('and user_id <> %L', u) else '' end));
    end loop;
  end loop;
  foreach q in array array['rodada_carta', 'rodada_resposta', 'rodada_sala', 'manada_respostas', 'sorteio_historico', 'salas', 'sala_jogadores'] loop
    t := t + pg_temp.ve(p[1], 'anon', format('select count(*) from %I', q));
  end loop;
  return t;
end $f$;
-- true se a ação foi recusada ou não mudou nada
create or replace function pg_temp.inerte(sid uuid, u uuid, acao text, n int, carta int, dados jsonb default '{}') returns boolean language plpgsql as $f$
declare antes jsonb := pg_temp.st(sid); jg text := (select jogo from salas where id = sid);
begin
  perform pg_temp.as_user(u);
  begin
    if jg = 'resistencia' then perform resist_acao(sid, n, acao, dados);
    elsif jg = 'manada' then
      if acao = 'proxima' then perform proxima_rodada(sid); else perform manada_revisar(sid, n, acao, dados); end if;
    else perform rodada_acao(sid, n, carta, acao, dados); end if;
  exception when others then return true; end;
  return pg_temp.st(sid) - 'carta_em' = antes - 'carta_em';
end $f$;

do $$
declare
  out text := ''; jg text; p uuid[]; sid uuid; rr jsonb; i int; partida int; passos int; fora uuid; e jsonb;
  vaz bigint; fim boolean; foravez boolean; duplo boolean; segredo boolean; fez_fora boolean; fez_duplo boolean; alvo uuid; velho jsonb;
  ultq jsonb; vistos uuid[];
begin
  foreach jg in array array['impostor', 'mimica', 'tabu', 'papelitos', 'quemsoueu', 'nota', 'resistencia', 'manada'] loop
    p := array(select gen_random_uuid() from generate_series(1, 5));
    perform pg_temp.as_user(p[1]); rr := criar_sala(jg, 'Ana'); sid := (rr->>'sala_id')::uuid;
    for i in 2..5 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
    for partida in 1..3 loop
      for i in 1..5 loop perform pg_temp.presenca(sid, p[i], 0); end loop;
      if partida > 1 then perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid); end if;
      perform pg_temp.iniciar(sid, p[1]);
      passos := 0; fora := null; vaz := 0; foravez := true; duplo := true; segredo := true; fez_fora := false; fez_duplo := false; ultq := null; vistos := '{}';
      while (select status from salas where id = sid) = 'em_andamento' and passos < 250 loop
        e := pg_temp.st(sid);
        if jg = 'quemsoueu' and e->>'fase' = 'jogando' then
          vistos := vistos || (e->>'vez')::uuid;
          -- o caso perigoso: toque atrasado do turno anterior quando já é a vez de outra pessoa
          if not fez_duplo and ultq is not null and ultq->>'vez' <> e->>'vez' then
            duplo := pg_temp.inerte(sid, (select x from unnest(p) x where x <> (e->>'vez')::uuid limit 1), 'acertou', (ultq->>'n')::int, (ultq->>'carta_n')::int);
            fez_duplo := true;
          end if;
          ultq := e;
        end if;
        if partida = 2 and passos = 3 then fora := p[5]; perform pg_temp.presenca(sid, fora, 600); end if;
        if passos in (0, 2, 5) then vaz := vaz + pg_temp.vazamentos(sid, p); end if;
        if e::text like '%zzsegredo%' and e->>'fase' = 'preparo' and passos < 3 then segredo := false; end if;
        if jg in ('impostor', 'resistencia') and e->>'fase' in ('papel', 'proposta', 'discussao') and e::text ~ '"(traidor|impostor|espioes|papel)":' and jg = 'resistencia' then segredo := false; end if;
        -- fora da vez
        if not fez_fora and passos >= 1 then
          alvo := null;
          if jg = 'resistencia' and e->>'fase' = 'proposta' then
            alvo := (select x from unnest(p) x where x <> (e->>'lider')::uuid limit 1);
            foravez := pg_temp.inerte(sid, alvo, 'equipe', (e->>'n')::int, 0, jsonb_build_object('ids', to_jsonb(p[1:(e->>'tamanho')::int])));
          elsif jg = 'manada' and e->>'fase' = 'revelado' then
            alvo := p[2]; foravez := pg_temp.inerte(sid, alvo, 'proxima', 0, 0);
          elsif jg = 'impostor' and e->>'fase' = 'discussao' then
            alvo := p[2]; foravez := pg_temp.inerte(sid, alvo, 'voto', (e->>'n')::int, (e->>'carta_n')::int, jsonb_build_object('alvo', p[1]));
          elsif jg = 'nota' and e->>'fase' = 'palpite' then
            alvo := (e->>'vez')::uuid; foravez := pg_temp.inerte(sid, alvo, 'palpite', (e->>'n')::int, (e->>'carta_n')::int, '{"nota":5}');
          elsif jg = 'quemsoueu' and e->>'fase' = 'jogando' then
            alvo := (select x from unnest(p) x where x <> (e->>'vez')::uuid limit 1);
            foravez := pg_temp.inerte(sid, alvo, 'passar', (e->>'n')::int, (e->>'carta_n')::int);
          elsif e->>'fase' = 'preparo' then
            alvo := (select x from unnest(p) x where x <> (e->>'vez')::uuid limit 1);
            foravez := pg_temp.inerte(sid, alvo, 'comecar', (e->>'n')::int, (e->>'carta_n')::int);
          end if;
          fez_fora := alvo is not null;
        end if;
        velho := e;
        perform pg_temp.passo(sid, p, fora);
        passos := passos + 1;
        -- toque duplo: repetir com o número da tela anterior não muda nada
        e := pg_temp.st(sid);
        if not fez_duplo and (select status from salas where id = sid) = 'em_andamento' and e->>'n' is not null then
          if jg = 'resistencia' and e->>'n' <> velho->>'n' then
            duplo := pg_temp.inerte(sid, p[1], 'pronto', (velho->>'n')::int, 0); fez_duplo := true;
          elsif jg = 'manada' and velho->>'fase' = 'revisao' then
            duplo := pg_temp.inerte(sid, p[1], 'confirmar', (velho->>'n')::int, 0); fez_duplo := true;
          elsif jg = 'nota' and velho->>'fase' = 'palpite' and e->>'fase' <> 'palpite' then
            duplo := pg_temp.inerte(sid, (select x from unnest(p) x where x <> (velho->>'vez')::uuid limit 1),
                       'palpite', (velho->>'n')::int, (velho->>'carta_n')::int, '{"nota":1}');
            fez_duplo := true;
          elsif jg not in ('resistencia', 'manada', 'quemsoueu') and velho->>'fase' in ('preparo', 'papel') and e->>'fase' <> velho->>'fase' then
            duplo := pg_temp.inerte(sid, coalesce(nullif(velho->>'vez', '')::uuid, p[1]),
                       case when velho->>'fase' = 'preparo' then 'comecar' else 'pronto' end, (velho->>'n')::int, (velho->>'carta_n')::int);
            fez_duplo := true;
          end if;
        end if;
      end loop;
      fim := (select status from salas where id = sid) = 'finalizado';
      if partida <> 2 and jg = 'quemsoueu' then
        out := out || pg_temp.ok((select count(distinct x) = 5 from unnest(vistos) x), format('quemsoueu partida %s: todos os 5 tiveram vez', partida));
      elsif partida <> 2 and jg in ('mimica', 'tabu', 'nota') then
        out := out || pg_temp.ok((select count(*) = 5 and count(distinct value) = 1 from jsonb_each_text(pg_temp.st(sid)->'turnos')),
          format('%s partida %s: vezes por pessoa %s', jg, partida, (select array_agg(value) from jsonb_each_text(pg_temp.st(sid)->'turnos'))));
      end if;
      out := out || pg_temp.ok(fim and vaz = 0 and segredo and fez_fora and foravez and fez_duplo and duplo,
        format('%s partida %s%s%s: fim=%s passos=%s vazamentos=%s fora_da_vez=%s toque_duplo=%s (fase %s)', jg, partida,
          case when partida > 1 then ' (Nova partida)' else '' end, case when partida = 2 then ' com 1 sumido' else '' end,
          fim, passos, vaz, fez_fora and foravez, fez_duplo and duplo, pg_temp.st(sid)->>'fase'));
    end loop;
  end loop;
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

-- Sorteios pela entrada real (iniciar + "Nova partida"): 200 partidas, 5 pessoas.
do $$
declare
  out text := ''; jg text; p uuid[]; sid uuid; rr jsonb; i int; m int; e jsonb;
  c1 int[]; c2 int[]; seq1 text; seq2 text; n constant int := 200; u uuid;
begin
  foreach jg in array array['impostor', 'resistencia', 'mimica', 'tabu', 'nota', 'quemsoueu'] loop
    p := array(select gen_random_uuid() from generate_series(1, 5));
    perform pg_temp.as_user(p[1]); rr := criar_sala(jg, 'Ana'); sid := (rr->>'sala_id')::uuid;
    for i in 2..5 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
    for i in 1..5 loop update sala_jogadores set entrou_em = now() + make_interval(secs => i) where sala_id = sid and user_id = p[i]; end loop;
    c1 := array[0,0,0,0,0]; c2 := array[0,0,0,0,0]; seq1 := ''; seq2 := '';
    for m in 1..n loop
      for i in 1..5 loop perform pg_temp.presenca(sid, p[i], 0); end loop;
      if m > 1 then
        update salas set status = 'finalizado' where id = sid;   -- encerra sem jogar; o sorteio é o que se mede
        perform pg_temp.as_user(p[1]); perform rodada_nova_partida(sid);
      end if;
      perform pg_temp.iniciar(sid, p[1]);
      e := pg_temp.st(sid);
      for i in 1..5 loop
        if jg = 'impostor' then
          if exists (select 1 from rodada_carta where sala_id = sid and user_id = p[i] and conteudo->>'papel' = 'impostor') then c1[i] := c1[i] + 1; end if;
          if e->>'quem_comeca' = p[i]::text then c2[i] := c2[i] + 1; end if;
        elsif jg = 'resistencia' then
          if exists (select 1 from rodada_carta where sala_id = sid and user_id = p[i] and conteudo->>'papel' = 'traidor') then c1[i] := c1[i] + 1; end if;
          if e->>'lider' = p[i]::text or (e->>'lider' is null and e->'ordem'->>0 = p[i]::text) then c2[i] := c2[i] + 1; end if;
        elsif e->>'vez' = p[i]::text then c1[i] := c1[i] + 1;
        end if;
      end loop;
      if jg = 'resistencia' and m <= 20 then
        seq1 := seq1 || ' ' || coalesce(array_position(p, coalesce(e->>'lider', e->'ordem'->>0)::uuid)::text, '?');
        seq2 := seq2 || ' ' || coalesce((select string_agg(array_position(p, user_id)::text, '' order by array_position(p, user_id)) from rodada_carta rc where rc.sala_id = sid and rc.conteudo->>'papel' = 'traidor'), '?');
      end if;
    end loop;
    if jg = 'impostor' then
      out := out || pg_temp.ok((select min(x) >= 20 and max(x) <= 60 and sum(x) = n from unnest(c1) x), format('sorteio impostor em %s partidas: por pessoa %s (esperado 40)', n, c1));
      out := out || pg_temp.ok((select min(x) >= 20 and max(x) <= 60 and sum(x) = n from unnest(c2) x), format('sorteio quem comeca (impostor): %s (esperado 40)', c2));
    elsif jg = 'resistencia' then
      out := out || pg_temp.ok((select min(x) >= 40 and max(x) <= 120 and sum(x) = 2 * n from unnest(c1) x), format('sorteio espiao em %s partidas: por pessoa %s (esperado 80)', n, c1));
      out := out || pg_temp.ok((select min(x) >= 20 and max(x) <= 60 and sum(x) = n from unnest(c2) x), format('sorteio 1o lider: %s (esperado 40)', c2));
      out := out || format('ACHADO sequencia das 20 primeiras, lider:%s | espioes:%s', seq1, seq2) || E'\n';
    else
      out := out || pg_temp.ok((select min(x) >= 20 and max(x) <= 60 and sum(x) = n from unnest(c1) x), format('sorteio 1o da vez (%s) em %s partidas: %s (esperado 40)', jg, n, c1));
    end if;
  end loop;
  raise exception 'RESULTADO:%', E'\n' || out;
end $$;

-- The Mind, PdF, draft e Palpite: 3 partidas completas cada, pelas mesmas RPCs que as telas usam
do $$
declare
  out text := ''; p uuid[]; sid uuid; rr jsonb; m int; i int; k int; passos int; e jsonb; u uuid; c int; dup boolean;
  cartas int[]; j int; v int;

begin
  p := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];

  -- The Mind: sempre joga a menor carta da mesa, até vencer a rodada 7
  for m in 1..3 loop
    perform pg_temp.as_user(p[1]); rr := criar_sala('themind', 'Ana'); sid := (rr->>'sala_id')::uuid;
    for i in 2..3 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
    perform pg_temp.as_user(p[1]); perform iniciar_partida(sid);
    passos := 0; dup := null;
    while (select status from salas where id = sid) = 'em_andamento' and passos < 120 loop
      passos := passos + 1; e := pg_temp.st(sid);
      if m = 2 and passos = 5 then
        perform pg_temp.as_user(p[1]); perform usar_shuriken(sid); continue;
      end if;
      select t.user_id, x into u, c from themind_maos t, unnest(t.cartas) x
        where t.sala_id = sid and t.rodada = (e->>'rodada')::int order by x limit 1;
      perform pg_temp.as_user(u); perform jogar_carta(sid, c);
      if dup is null then
        begin perform jogar_carta(sid, c); dup := false; exception when others then dup := true; end;
      end if;
    end loop;
    out := out || pg_temp.ok((select status from salas where id = sid) = 'finalizado' and (pg_temp.st(sid)->>'vencedor')::boolean
      and (pg_temp.st(sid)->>'rodada')::int = 7 and dup, format('themind partida %s: venceu a rodada 7, carta repetida recusada (%s jogadas)', m, passos));
  end loop;

  -- PdF até 3 pontos
  for m in 1..3 loop
    perform pg_temp.as_user(p[1]); rr := criar_sala('pdf', 'Ana'); sid := (rr->>'sala_id')::uuid;
    for i in 2..3 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
    perform pg_temp.as_user(p[1]); perform pdf_definir_meta(sid, 3); perform iniciar_partida(sid);
    passos := 0; dup := null;
    while (select status from salas where id = sid) = 'em_andamento' and passos < 40 loop
      passos := passos + 1; e := pg_temp.st(sid);
      if e->>'fase' = 'jogando' then
        foreach u in array p loop
          continue when u = (e->>'juiz_id')::uuid;
          select array_agg(carta_id) into cartas from (select carta_id from pdf_maos where sala_id = sid and user_id = u
            limit greatest((e->'preta'->>'lacunas')::int, 1)) q;
          perform pg_temp.as_user(u); perform pdf_jogar(sid, cartas);
          if dup is null then
            begin perform pdf_jogar(sid, cartas); dup := false; exception when others then dup := true; end;
          end if;
        end loop;
      elsif e->>'fase' = 'julgando' then
        perform pg_temp.as_user((e->>'juiz_id')::uuid);
        perform pdf_escolher(sid, (select min(ordem) from pdf_jogadas where sala_id = sid and rodada = (e->>'rodada')::int));
      else
        perform pg_temp.as_user((e->>'juiz_id')::uuid); perform pdf_proxima(sid);
      end if;
    end loop;
    out := out || pg_temp.ok((select status from salas where id = sid) = 'finalizado' and dup,
      format('pdf partida %s: terminou em 3 pontos, jogada dobrada recusada (rodada %s)', m, pg_temp.st(sid)->>'rodada'));
  end loop;

  -- Draft: jogadores e clubes de mentira (o banco de teste não tem a carga); leilão, tática e campeonato
  insert into fd_jogadores(pool, id_fonte, nome, nome_completo, letras, posicoes, overall)
    select 'hist', 900000 + g, 'Teste ' || g, 'Teste ' || g, 'T',
      case when g % 8 = 0 then array['GK'] else
        (array['{CB}', '{LB,LWB}', '{RB,RWB}', '{CDM,CM}', '{CM,CAM}', '{LM,LW}', '{RM,RW}', '{ST}', '{CAM,CF}'])[1 + (g - g / 8) % 9]::text[] end,
      60 + (g * 7) % 33
    from generate_series(1, 240) g;
  insert into fd_clubes(pool, clube_id, nome, sigla, liga, formacao, overall, picks)
    select 'hist', 900000 + g, 'Clube ' || g, 'C' || g, 'Teste', '4-3-3', 70, '[]'::jsonb from generate_series(1, 8) g;
  for m in 1..3 loop
    perform pg_temp.as_user(p[1]); rr := criar_sala('draft', 'Ana'); sid := (rr->>'sala_id')::uuid;
    for i in 2..3 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
    perform pg_temp.as_user(p[1]); perform fd_configurar(sid, 'historico', null, 8); perform iniciar_partida(sid);
    foreach u in array p[1:3] loop perform pg_temp.as_user(u); perform fd_definir_formacao(sid, '4-3-3'); end loop;
    passos := 0; dup := null;
    while pg_temp.st(sid)->>'fase' = 'draft' and passos < 400 loop
      passos := passos + 1;
      update salas set estado = jsonb_set(estado, '{leilao,abre_em}', to_jsonb(now() - interval '1 second')) where id = sid;
      e := pg_temp.st(sid)->'leilao'; u := (e->>'vez')::uuid; perform pg_temp.as_user(u);
      if e->>'lider' is null then
        rr := fd_leilao_lance(sid, (e->>'lote')::int, (e->>'jogada')::int, (e->>'abertura')::int);
        if dup is null then
          dup := (fd_leilao_lance(sid, (e->>'lote')::int, (e->>'jogada')::int, (e->>'abertura')::int + 1)->>'ok')::boolean = false;
        end if;
        if not (rr->>'ok')::boolean then perform fd_leilao_passar(sid, (e->>'lote')::int); end if;
      else
        perform fd_leilao_passar(sid, (e->>'lote')::int);
      end if;
    end loop;
    foreach u in array p[1:3] loop
      exit when pg_temp.st(sid)->>'fase' <> 'tatica';
      perform pg_temp.as_user(u); perform fd_definir_tatica(sid, 'equilibrada');
    end loop;
    e := pg_temp.st(sid);
    out := out || pg_temp.ok(e->>'fase' = 'prontos' and dup and (select count(*) from fd_escolhas where sala_id = sid) = 45,
      format('draft partida %s: 45 compras e fase prontos (fase %s)', m, e->>'fase'));
    perform pg_temp.as_user(p[1]); rr := fd_torneio_preparar(sid); v := (rr->>'versao')::int;
    rr := fd_torneio_publicar(sid, v, '{"campeao":"teste"}'::jsonb, '{}'::jsonb, jsonb_build_array(p[1], p[2], p[3]));
    foreach u in array p[1:3] loop perform pg_temp.as_user(u); perform fd_torneio_continuar(sid); end loop;
    e := pg_temp.st(sid);
    out := out || pg_temp.ok(e->>'fase' = 'torneio' and (rr->>'ok')::boolean and (e->>'liberado')::boolean,
      format('draft partida %s: campeonato publicado e liberado', m));
  end loop;

  -- Palpite: mesma sala, "Nova partida (mesmo grupo)" entre as partidas
  perform pg_temp.as_user(p[1]); rr := criar_sala('palpite', 'Ana'); sid := (rr->>'sala_id')::uuid;
  for i in 2..3 loop perform pg_temp.as_user(p[i]); perform entrar_sala(rr->>'codigo', 'J' || i); end loop;
  perform pg_temp.as_user(p[1]); perform palpite_config(sid, 5, 30);
  for m in 1..3 loop
    perform pg_temp.as_user(p[1]); perform palpite_iniciar(sid);
    passos := 0; dup := null; k := 0;
    while (select status from salas where id = sid) = 'em_andamento' and passos < 30 loop
      passos := passos + 1; e := pg_temp.st(sid);
      if e->>'fase' = 'palpitando' then
        k := k + 1; j := 0;
        foreach u in array p loop
          j := j + 1; perform pg_temp.as_user(u); perform palpite_enviar(sid, 10 * j);
          if dup is null then
            begin perform palpite_enviar(sid, 10 * j); dup := false; exception when others then dup := true; end;
          end if;
        end loop;
        if pg_temp.st(sid)->>'fase' = 'palpitando' then perform pg_temp.vencer(sid); perform palpite_avancar(sid); end if;
      else
        perform pg_temp.as_user(p[1]); perform palpite_proxima(sid);
      end if;
    end loop;
    out := out || pg_temp.ok((select status from salas where id = sid) = 'finalizado' and k = 5 and dup,
      format('palpite partida %s: 5 perguntas e fim, palpite dobrado recusado (%s)', m, k));
    perform pg_temp.as_user(p[2]);
    if m < 3 then
      perform pg_temp.as_user(p[1]); perform palpite_nova_partida(sid);
      out := out || pg_temp.ok((select status from salas where id = sid) = 'lobby', format('palpite nova partida %s volta pro lobby', m));
    end if;
  end loop;

  raise exception 'RESULTADO:%', E'\n' || out;
end $$;
