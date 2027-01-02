-- Rode depois de db/046. Pode rodar de novo.
-- HINT como no jogo de mesa: um só +1 opcional na roda, os dois times jogam o mesmo número de vezes,
-- cartas de falar mais difíceis e proibida = a resposta mais óbvia. Papelitos: até 10 por pessoa.

begin;

create or replace function hint_vitoria(p_e jsonb)
returns jsonb
language plpgsql
immutable
as $$
declare
  a int := coalesce((p_e->'placar'->>'azul')::int, 0);
  b int := coalesce((p_e->'placar'->>'vermelha')::int, 0);
  m int := (p_e->>'meta')::int;
  v_vez text := p_e->>'vez';
  v_jogou text[];
begin
  if jsonb_typeof(p_e->'desempate') = 'object' then
    v_jogou := array(select jsonb_array_elements_text(p_e->'desempate'->'jogou'));
    if not (v_vez = any(v_jogou)) then
      v_jogou := v_jogou || v_vez;
    end if;
    if cardinality(v_jogou) < 2 then
      return jsonb_build_object('vencedor', null, 'desempate', jsonb_build_object('jogou', to_jsonb(v_jogou)));
    end if;
    if greatest(a, b) < m then
      return jsonb_build_object('vencedor', null, 'desempate', null);
    end if;
    if a <> b then
      return jsonb_build_object('vencedor', case when a > b then 'azul' else 'vermelha' end, 'desempate', null);
    end if;
    return jsonb_build_object('vencedor', null, 'desempate', jsonb_build_object('jogou', '[]'::jsonb));
  end if;

  -- As duas equipes jogam o mesmo número de vezes: quem começou fecha o turno e a outra ainda joga.
  if v_vez = p_e->>'vez_inicial' then
    return jsonb_build_object('vencedor', null, 'desempate', null);
  end if;

  if a >= m and b >= m then
    if a <> b then
      return jsonb_build_object('vencedor', case when a > b then 'azul' else 'vermelha' end, 'desempate', null);
    end if;
    return jsonb_build_object('vencedor', null, 'desempate', jsonb_build_object('jogou', '[]'::jsonb));
  end if;
  if a >= m then
    return jsonb_build_object('vencedor', 'azul', 'desempate', null);
  end if;
  if b >= m then
    return jsonb_build_object('vencedor', 'vermelha', 'desempate', null);
  end if;
  return jsonb_build_object('vencedor', null, 'desempate', null);
end;
$$;

create or replace function hint_iniciar(p_sala_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_s salas%rowtype;
  v_cfg jsonb;
  v_ids uuid[];
  v_az uuid[] := '{}';
  v_ve uuid[] := '{}';
  v_map jsonb;
  v_mods text[];
  v_fila text[];
  v_regras jsonb;
  v_meta int;
  v_reta int;
  u uuid;
  i int;
  v_roda jsonb := '[]'::jsonb;
  v_id text;
  v_card hint_cartas%rowtype;
  v_n int;
begin
  select * into v_s from salas where id = p_sala_id for update;
  if not found or v_s.jogo <> 'hint' then
    raise exception 'sala nao encontrada';
  end if;
  if v_s.host_id <> v_uid then
    raise exception 'so o host pode iniciar a partida';
  end if;
  if v_s.status <> 'lobby' then
    raise exception 'essa partida ja comecou';
  end if;

  select array_agg(user_id order by random()) into v_ids from sala_jogadores where sala_id = p_sala_id;
  v_n := coalesce(cardinality(v_ids), 0);
  if v_n < 4 then
    raise exception 'precisa de pelo menos 4 jogadores';
  end if;
  if v_n > 12 then
    raise exception 'o maximo e 12 jogadores';
  end if;

  v_cfg := coalesce(v_s.estado->'config', hint_config_padrao());
  v_map := case when v_cfg->>'equipes_modo' = 'sorteio' then '{}'::jsonb else coalesce(v_s.estado->'equipes_manual', '{}'::jsonb) end;

  foreach u in array v_ids loop
    if (v_map->>u::text) = 'azul' then
      v_az := v_az || u;
    elsif (v_map->>u::text) = 'vermelha' then
      v_ve := v_ve || u;
    end if;
  end loop;
  -- quem ficou sem equipe (ou todo mundo, no sorteio) entra na menor
  foreach u in array v_ids loop
    if not (u = any(v_az)) and not (u = any(v_ve)) then
      if cardinality(v_az) <= cardinality(v_ve) then
        v_az := v_az || u;
      else
        v_ve := v_ve || u;
      end if;
    end if;
  end loop;
  if cardinality(v_az) < 2 or cardinality(v_ve) < 2 then
    raise exception 'cada equipe precisa de pelo menos 2 jogadores';
  end if;

  v_mods := array(select jsonb_array_elements_text(v_cfg->'modalidades'));
  v_fila := array(select id from hint_cartas where ativo and modalidade = any(v_mods) order by random());
  if cardinality(v_fila) < 12 then
    raise exception 'o baralho tem poucas cartas nessas modalidades';
  end if;

  insert into hint_sala (sala_id, fila, ptr, atual) values (p_sala_id, v_fila, 0, null)
  on conflict (sala_id) do update set fila = excluded.fila, ptr = 0, atual = null;
  delete from hint_privado where sala_id = p_sala_id;
  delete from hint_tracos where sala_id = p_sala_id;

  v_regras := case when (v_cfg->>'personalizado')::boolean then v_cfg->'regras' else hint_config_padrao()->'regras' end;
  v_meta := (v_cfg->>'meta')::int;
  v_reta := ceil(v_meta * (v_cfg->>'reta_pct')::int / 100.0)::int;

  update salas
    set status = 'em_andamento',
        estado = jsonb_build_object(
          'config', v_cfg,
          'regras', v_regras,
          'meta', v_meta,
          'reta', v_reta,
          'tempo', (v_cfg->>'tempo')::int,
          'equipes', jsonb_build_object('azul', to_jsonb(v_az), 'vermelha', to_jsonb(v_ve)),
          'idx', jsonb_build_object('azul', 0, 'vermelha', 0),
          'placar', jsonb_build_object('azul', 0, 'vermelha', 0),
          'stats', jsonb_build_object(
            'azul', jsonb_build_object('acertos', 0, 'bonus', 0, 'penalidades', 0, 'palpites_certos', 0, 'palpites_erros', 0, 'pontos_palpite', 0),
            'vermelha', jsonb_build_object('acertos', 0, 'bonus', 0, 'penalidades', 0, 'palpites_certos', 0, 'palpites_erros', 0, 'pontos_palpite', 0)),
          'zonas', jsonb_build_object('entrada', 0, 'bonus', jsonb_build_array(3), 'obrigatoria', 4),
          'turno', 0,
          'vez_inicial', case when random() < 0.5 then 'azul' else 'vermelha' end,
          'roda', '[]'::jsonb,
          'vencedor', null,
          'vencedor_pendente', null,
          'desempate', null
        ),
        atualizada_em = now()
    where id = p_sala_id;

  for i in 0..2 loop
    v_id := hint_sacar(p_sala_id, '{}');
    select * into v_card from hint_cartas where id = v_id;
    v_roda := v_roda || jsonb_build_object('pos', i, 'id', v_card.id, 'tema', v_card.tema, 'modalidade', v_card.modalidade);
  end loop;
  update salas set estado = estado || jsonb_build_object('roda', v_roda) where id = p_sala_id;

  perform hint_abrir_turno(p_sala_id, true);
  return (select estado from salas where id = p_sala_id);
end;
$$;

create or replace function rodada_config_grupo(p_jogo text, p_config jsonb)
returns jsonb language plpgsql immutable security definer set search_path = public, pg_temp as $$
declare v_tempo int; v_n int;
begin
  if p_jogo = 'papelitos' then
    v_tempo := rodada_int(p_config, 'tempo', 60);
    v_n := rodada_int(p_config, 'quantidade', 4);
    if v_tempo < 30 or v_tempo > 90 or v_tempo % 15 <> 0 then raise exception 'tempo invalido'; end if;
    if v_n not between 3 and 10 then raise exception 'de 3 a 10 papelitos por pessoa'; end if;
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

insert into hint_cartas (id, tema, modalidade, respostas, proibida, dificuldade) values
  ('f001', 'Frutas vermelhas', 'falar', '[{"t":"Cereja","a":[]},{"t":"Framboesa","a":[]},{"t":"Amora","a":[]},{"t":"Acerola","a":[]},{"t":"Pitanga","a":[]}]'::jsonb, '{"t":"Morango","a":[]}'::jsonb, 'media'),
  ('f002', 'Coisas que se vê na praia', 'falar', '[{"t":"Guarda-sol","a":[]},{"t":"Concha","a":[]},{"t":"Canga","a":[]},{"t":"Salva-vidas","a":[]},{"t":"Quiosque","a":[]}]'::jsonb, '{"t":"Areia","a":[]}'::jsonb, 'media'),
  ('f003', 'Países da América do Sul', 'falar', '[{"t":"Uruguai","a":[]},{"t":"Paraguai","a":[]},{"t":"Bolívia","a":[]},{"t":"Equador","a":[]},{"t":"Suriname","a":[]}]'::jsonb, '{"t":"Argentina","a":[]}'::jsonb, 'media'),
  ('f004', 'Esportes com bola', 'falar', '[{"t":"Handebol","a":[]},{"t":"Rúgbi","a":[]},{"t":"Golfe","a":[]},{"t":"Polo aquático","a":[]},{"t":"Boliche","a":[]}]'::jsonb, '{"t":"Futebol","a":[]}'::jsonb, 'media'),
  ('f005', 'Super-heróis', 'falar', '[{"t":"Flash","a":[]},{"t":"Aquaman","a":[]},{"t":"Lanterna Verde","a":[]},{"t":"Pantera Negra","a":[]},{"t":"Doutor Estranho","a":[]}]'::jsonb, '{"t":"Batman","a":[]}'::jsonb, 'media'),
  ('f006', 'Animais de fazenda', 'falar', '[{"t":"Cabra","a":[]},{"t":"Peru","a":[]},{"t":"Ganso","a":[]},{"t":"Jumento","a":[]},{"t":"Coelho","a":[]}]'::jsonb, '{"t":"Vaca","a":[]}'::jsonb, 'media'),
  ('f007', 'Comidas brasileiras', 'falar', '[{"t":"Moqueca","a":[]},{"t":"Vatapá","a":[]},{"t":"Baião de dois","a":[]},{"t":"Barreado","a":[]},{"t":"Galinhada","a":[]}]'::jsonb, '{"t":"Feijoada","a":[]}'::jsonb, 'media'),
  ('f008', 'Roupas de frio', 'falar', '[{"t":"Cachecol","a":[]},{"t":"Ceroula","a":[]},{"t":"Sobretudo","a":[]},{"t":"Pantufa","a":[]},{"t":"Cardigã","a":[]}]'::jsonb, '{"t":"Casaco","a":[]}'::jsonb, 'media'),
  ('f009', 'Profissões da saúde', 'falar', '[{"t":"Fonoaudiólogo","a":[]},{"t":"Radiologista","a":[]},{"t":"Obstetra","a":[]},{"t":"Socorrista","a":[]},{"t":"Farmacêutico","a":[]}]'::jsonb, '{"t":"Médico","a":[]}'::jsonb, 'media'),
  ('f010', 'Coisas do banheiro', 'falar', '[{"t":"Ralo","a":[]},{"t":"Cortina","a":[]},{"t":"Descarga","a":[]},{"t":"Tapete","a":[]},{"t":"Cesto de roupa","a":[]}]'::jsonb, '{"t":"Chuveiro","a":[]}'::jsonb, 'media'),
  ('f011', 'Redes sociais e apps de conversa', 'falar', '[{"t":"Telegram","a":[]},{"t":"Pinterest","a":[]},{"t":"Snapchat","a":[]},{"t":"Discord","a":[]},{"t":"LinkedIn","a":[]}]'::jsonb, '{"t":"Instagram","a":[]}'::jsonb, 'media'),
  ('f012', 'Frutas cítricas', 'falar', '[{"t":"Tangerina","a":[]},{"t":"Lima","a":[]},{"t":"Toranja","a":[]},{"t":"Kiwi","a":[]},{"t":"Cidra","a":[]}]'::jsonb, '{"t":"Laranja","a":[]}'::jsonb, 'dificil'),
  ('f013', 'Coisas do sistema solar', 'falar', '[{"t":"Cometa","a":[]},{"t":"Asteroide","a":[]},{"t":"Saturno","a":[]},{"t":"Netuno","a":[]},{"t":"Plutão","a":[]}]'::jsonb, '{"t":"Marte","a":[]}'::jsonb, 'media'),
  ('f014', 'Bebidas quentes', 'falar', '[{"t":"Chimarrão","a":[]},{"t":"Capuccino","a":[]},{"t":"Quentão","a":[]},{"t":"Chocolate quente","a":[]},{"t":"Vinho quente","a":[]}]'::jsonb, '{"t":"Café","a":[]}'::jsonb, 'media'),
  ('f015', 'Festa junina', 'falar', '[{"t":"Quadrilha","a":[]},{"t":"Fogueira","a":[]},{"t":"Correio elegante","a":[]},{"t":"Pescaria","a":[]},{"t":"Bandeirinha","a":[]}]'::jsonb, '{"t":"Paçoca","a":[]}'::jsonb, 'media'),
  ('f016', 'Animais do mar', 'falar', '[{"t":"Polvo","a":[]},{"t":"Lula","a":[]},{"t":"Arraia","a":[]},{"t":"Cavalo-marinho","a":[]},{"t":"Água-viva","a":[]}]'::jsonb, '{"t":"Tubarão","a":[]}'::jsonb, 'media'),
  ('f017', 'Meios de transporte', 'falar', '[{"t":"Balsa","a":[]},{"t":"Teleférico","a":[]},{"t":"Patinete","a":[]},{"t":"Charrete","a":[]},{"t":"Helicóptero","a":[]}]'::jsonb, '{"t":"Ônibus","a":[]}'::jsonb, 'media'),
  ('f018', 'Material escolar', 'falar', '[{"t":"Apontador","a":[]},{"t":"Compasso","a":[]},{"t":"Transferidor","a":[]},{"t":"Corretivo","a":[]},{"t":"Marca-texto","a":[]}]'::jsonb, '{"t":"Caderno","a":[]}'::jsonb, 'media'),
  ('f019', 'Brinquedos e brincadeiras', 'falar', '[{"t":"Peteca","a":[]},{"t":"Bambolê","a":[]},{"t":"Ioiô","a":[]},{"t":"Bolinha de gude","a":[]},{"t":"Perna de pau","a":[]}]'::jsonb, '{"t":"Bola","a":[]}'::jsonb, 'media'),
  ('f020', 'Capitais do Brasil', 'falar', '[{"t":"Cuiabá","a":[]},{"t":"Palmas","a":[]},{"t":"Aracaju","a":[]},{"t":"Teresina","a":[]},{"t":"Macapá","a":[]}]'::jsonb, '{"t":"Brasília","a":[]}'::jsonb, 'dificil'),
  ('f021', 'Instrumentos musicais', 'falar', '[{"t":"Sanfona","a":[]},{"t":"Cuíca","a":[]},{"t":"Berimbau","a":[]},{"t":"Harpa","a":[]},{"t":"Oboé","a":[]}]'::jsonb, '{"t":"Violão","a":[]}'::jsonb, 'media'),
  ('f022', 'Coisas que aparecem no céu', 'falar', '[{"t":"Arco-íris","a":[]},{"t":"Pipa","a":[]},{"t":"Drone","a":[]},{"t":"Balão","a":[]},{"t":"Relâmpago","a":[]}]'::jsonb, '{"t":"Sol","a":[]}'::jsonb, 'media'),
  ('f023', 'Filmes de animação', 'falar', '[{"t":"Ratatouille","a":[]},{"t":"Madagascar","a":[]},{"t":"Up","a":[]},{"t":"Valente","a":[]},{"t":"Divertida Mente","a":[]}]'::jsonb, '{"t":"Frozen","a":[]}'::jsonb, 'media'),
  ('f024', 'Sobremesas', 'falar', '[{"t":"Manjar","a":[]},{"t":"Pavê","a":[]},{"t":"Petit gâteau","a":[]},{"t":"Quindim","a":[]},{"t":"Romeu e Julieta","a":[]}]'::jsonb, '{"t":"Pudim","a":[]}'::jsonb, 'media'),
  ('f025', 'Ferramentas', 'falar', '[{"t":"Alicate","a":[]},{"t":"Serrote","a":[]},{"t":"Trena","a":[]},{"t":"Espátula","a":[]},{"t":"Chave inglesa","a":[]}]'::jsonb, '{"t":"Martelo","a":[]}'::jsonb, 'media'),
  ('f026', 'Partes do corpo', 'falar', '[{"t":"Cotovelo","a":[]},{"t":"Canela","a":[]},{"t":"Axila","a":[]},{"t":"Tornozelo","a":[]},{"t":"Nuca","a":[]}]'::jsonb, '{"t":"Joelho","a":[]}'::jsonb, 'media'),
  ('f027', 'Salgados de boteco', 'falar', '[{"t":"Bolovo","a":[]},{"t":"Croquete","a":[]},{"t":"Torresmo","a":[]},{"t":"Enroladinho","a":[]},{"t":"Bolinho de bacalhau","a":[]}]'::jsonb, '{"t":"Coxinha","a":[]}'::jsonb, 'media'),
  ('f028', 'Destinos no Brasil', 'falar', '[{"t":"Jericoacoara","a":[]},{"t":"Bonito","a":[]},{"t":"Ouro Preto","a":[]},{"t":"Fernando de Noronha","a":[]},{"t":"Chapada Diamantina","a":[]}]'::jsonb, '{"t":"Rio de Janeiro","a":[]}'::jsonb, 'media'),
  ('f029', 'Coisas da hora de dormir', 'falar', '[{"t":"Abajur","a":[]},{"t":"Despertador","a":[]},{"t":"Ronco","a":[]},{"t":"Pesadelo","a":[]},{"t":"Sonâmbulo","a":[]}]'::jsonb, '{"t":"Travesseiro","a":[]}'::jsonb, 'media'),
  ('f030', 'Times de futebol', 'falar', '[{"t":"Botafogo","a":[]},{"t":"Bahia","a":[]},{"t":"Fortaleza","a":[]},{"t":"Athletico","a":[]},{"t":"Vitória","a":[]}]'::jsonb, '{"t":"Flamengo","a":[]}'::jsonb, 'media'),
  ('f031', 'Marcas de bebida', 'falar', '[{"t":"Dolly","a":[]},{"t":"Tubaína","a":[]},{"t":"Sukita","a":[]},{"t":"Kuat","a":[]},{"t":"Del Valle","a":[]}]'::jsonb, '{"t":"Coca-Cola","a":[]}'::jsonb, 'media'),
  ('f032', 'Eletrodomésticos', 'falar', '[{"t":"Batedeira","a":[]},{"t":"Sanduicheira","a":[]},{"t":"Secadora","a":[]},{"t":"Umidificador","a":[]},{"t":"Cafeteira","a":[]}]'::jsonb, '{"t":"Geladeira","a":[]}'::jsonb, 'media'),
  ('f033', 'Festa de aniversário', 'falar', '[{"t":"Língua de sogra","a":[]},{"t":"Chapéu","a":[]},{"t":"Lembrancinha","a":[]},{"t":"Convite","a":[]},{"t":"Pinhata","a":[]}]'::jsonb, '{"t":"Bolo","a":[]}'::jsonb, 'media'),
  ('f034', 'Animais que botam ovos', 'falar', '[{"t":"Jacaré","a":[]},{"t":"Ornitorrinco","a":[]},{"t":"Avestruz","a":[]},{"t":"Tartaruga","a":[]},{"t":"Sapo","a":[]}]'::jsonb, '{"t":"Galinha","a":[]}'::jsonb, 'dificil'),
  ('f035', 'Verbos de movimento', 'falar', '[{"t":"Rastejar","a":[]},{"t":"Escalar","a":[]},{"t":"Mergulhar","a":[]},{"t":"Tropeçar","a":[]},{"t":"Rodopiar","a":[]}]'::jsonb, '{"t":"Correr","a":[]}'::jsonb, 'media'),
  ('f036', 'Folclore brasileiro', 'falar', '[{"t":"Boitatá","a":[]},{"t":"Curupira","a":[]},{"t":"Iara","a":[]},{"t":"Boto","a":[]},{"t":"Cuca","a":[]}]'::jsonb, '{"t":"Saci","a":[]}'::jsonb, 'media'),
  ('f037', 'Turma da Mônica', 'falar', '[{"t":"Franjinha","a":[]},{"t":"Anjinho","a":[]},{"t":"Marina","a":[]},{"t":"Rosinha","a":[]},{"t":"Xaveco","a":[]}]'::jsonb, '{"t":"Cebolinha","a":[]}'::jsonb, 'dificil'),
  ('f038', 'Coisas geladas', 'falar', '[{"t":"Iglu","a":[]},{"t":"Pinguim","a":[]},{"t":"Iceberg","a":[]},{"t":"Raspadinha","a":[]},{"t":"Açaí","a":[]}]'::jsonb, '{"t":"Sorvete","a":[]}'::jsonb, 'media'),
  ('f039', 'Lugares pra comprar', 'falar', '[{"t":"Quitanda","a":[]},{"t":"Sebo","a":[]},{"t":"Brechó","a":[]},{"t":"Camelô","a":[]},{"t":"Atacadão","a":[]}]'::jsonb, '{"t":"Shopping","a":[]}'::jsonb, 'media'),
  ('f040', 'Frutas tropicais', 'falar', '[{"t":"Caju","a":[]},{"t":"Graviola","a":[]},{"t":"Carambola","a":[]},{"t":"Jaca","a":[]},{"t":"Cupuaçu","a":[]}]'::jsonb, '{"t":"Manga","a":[]}'::jsonb, 'media'),
  ('f041', 'Coisas de computador', 'falar', '[{"t":"Cabo","a":[]},{"t":"Cooler","a":[]},{"t":"Pendrive","a":[]},{"t":"Webcam","a":[]},{"t":"Roteador","a":[]}]'::jsonb, '{"t":"Mouse","a":[]}'::jsonb, 'media'),
  ('f042', 'Matérias e cursos', 'falar', '[{"t":"Filosofia","a":[]},{"t":"Sociologia","a":[]},{"t":"Artes","a":[]},{"t":"Química","a":[]},{"t":"Redação","a":[]}]'::jsonb, '{"t":"Matemática","a":[]}'::jsonb, 'media'),
  ('f043', 'Ritmos musicais', 'falar', '[{"t":"Frevo","a":[]},{"t":"Maracatu","a":[]},{"t":"Xote","a":[]},{"t":"Arrocha","a":[]},{"t":"Brega funk","a":[]}]'::jsonb, '{"t":"Samba","a":[]}'::jsonb, 'media'),
  ('f044', 'Bichos de estimação', 'falar', '[{"t":"Hamster","a":[]},{"t":"Calopsita","a":[]},{"t":"Porquinho-da-índia","a":[]},{"t":"Iguana","a":[]},{"t":"Furão","a":[]}]'::jsonb, '{"t":"Cachorro","a":[]}'::jsonb, 'media'),
  ('f045', 'Coisas que cheiram bem', 'falar', '[{"t":"Café passado","a":[]},{"t":"Pão quente","a":[]},{"t":"Chuva na terra","a":[]},{"t":"Amaciante","a":[]},{"t":"Bebê","a":[]}]'::jsonb, '{"t":"Perfume","a":[]}'::jsonb, 'media'),
  ('f046', 'Jogos de mesa', 'falar', '[{"t":"Dominó","a":[]},{"t":"Gamão","a":[]},{"t":"Ludo","a":[]},{"t":"Detetive","a":[]},{"t":"War","a":[]}]'::jsonb, '{"t":"Xadrez","a":[]}'::jsonb, 'media'),
  ('f047', 'Coisas de casamento', 'falar', '[{"t":"Padrinho","a":[]},{"t":"Buquê","a":[]},{"t":"Lua de mel","a":[]},{"t":"Daminha","a":[]},{"t":"Brinde","a":[]}]'::jsonb, '{"t":"Aliança","a":[]}'::jsonb, 'media'),
  ('f048', 'Coisas de hospital', 'falar', '[{"t":"Maca","a":[]},{"t":"Soro","a":[]},{"t":"Gesso","a":[]},{"t":"Crachá","a":[]},{"t":"Jaleco","a":[]}]'::jsonb, '{"t":"Injeção","a":[]}'::jsonb, 'media'),
  ('f049', 'Coisas de escritório', 'falar', '[{"t":"Grampeador","a":[]},{"t":"Crachá","a":[]},{"t":"Planilha","a":[]},{"t":"Reunião","a":[]},{"t":"Bebedouro","a":[]}]'::jsonb, '{"t":"Computador","a":[]}'::jsonb, 'media'),
  ('f050', 'Coisas de academia', 'falar', '[{"t":"Anilha","a":[]},{"t":"Esteira","a":[]},{"t":"Barra fixa","a":[]},{"t":"Colchonete","a":[]},{"t":"Squeeze","a":[]}]'::jsonb, '{"t":"Halter","a":[]}'::jsonb, 'media'),
  ('d001', 'Coisas que voam', 'desenhar', '[{"t":"Pássaro","a":[]},{"t":"Balão","a":[]},{"t":"Foguete","a":[]},{"t":"Helicóptero","a":[]},{"t":"Borboleta","a":[]}]'::jsonb, '{"t":"Avião","a":[]}'::jsonb, 'facil'),
  ('d002', 'Frutas amarelas', 'desenhar', '[{"t":"Limão","a":[]},{"t":"Abacaxi","a":[]},{"t":"Maracujá","a":[]},{"t":"Manga","a":[]},{"t":"Melão","a":[]}]'::jsonb, '{"t":"Banana","a":[]}'::jsonb, 'facil'),
  ('d003', 'Partes de uma casa', 'desenhar', '[{"t":"Janela","a":[]},{"t":"Telhado","a":[]},{"t":"Chaminé","a":[]},{"t":"Cerca","a":[]},{"t":"Parede","a":[]}]'::jsonb, '{"t":"Porta","a":[]}'::jsonb, 'facil'),
  ('d004', 'Bichos que vivem na água', 'desenhar', '[{"t":"Baleia","a":[]},{"t":"Polvo","a":[]},{"t":"Tubarão","a":[]},{"t":"Caranguejo","a":[]},{"t":"Golfinho","a":[]}]'::jsonb, '{"t":"Peixe","a":[]}'::jsonb, 'facil'),
  ('d005', 'Instrumentos musicais', 'desenhar', '[{"t":"Piano","a":[]},{"t":"Tambor","a":[]},{"t":"Trompete","a":[]},{"t":"Violino","a":[]},{"t":"Guitarra","a":[]}]'::jsonb, '{"t":"Violão","a":[]}'::jsonb, 'media'),
  ('d006', 'Veículos com roda', 'desenhar', '[{"t":"Bicicleta","a":[]},{"t":"Moto","a":[]},{"t":"Ônibus","a":[]},{"t":"Patinete","a":[]},{"t":"Caminhão","a":[]}]'::jsonb, '{"t":"Carro","a":[]}'::jsonb, 'facil'),
  ('d007', 'Coisas de Natal', 'desenhar', '[{"t":"Presente","a":[]},{"t":"Papai Noel","a":[]},{"t":"Estrela","a":[]},{"t":"Meia","a":[]},{"t":"Rena","a":[]}]'::jsonb, '{"t":"Árvore de Natal","a":[]}'::jsonb, 'facil'),
  ('d008', 'Coisas de Páscoa', 'desenhar', '[{"t":"Coelho","a":[]},{"t":"Cesta","a":[]},{"t":"Cenoura","a":[]},{"t":"Chocolate","a":[]},{"t":"Cruz","a":[]}]'::jsonb, '{"t":"Ovo de Páscoa","a":[]}'::jsonb, 'facil'),
  ('d009', 'Coisas numa mesa de jantar', 'desenhar', '[{"t":"Garfo","a":[]},{"t":"Copo","a":[]},{"t":"Faca","a":[]},{"t":"Guardanapo","a":[]},{"t":"Colher","a":[]}]'::jsonb, '{"t":"Prato","a":[]}'::jsonb, 'facil'),
  ('d010', 'Coisas do espaço', 'desenhar', '[{"t":"Lua","a":[]},{"t":"Planeta","a":[]},{"t":"Estrela","a":[]},{"t":"Astronauta","a":[]},{"t":"Sol","a":[]}]'::jsonb, '{"t":"Foguete","a":[]}'::jsonb, 'facil'),
  ('d011', 'Fenômenos do clima', 'desenhar', '[{"t":"Chuva","a":[]},{"t":"Nuvem","a":[]},{"t":"Raio","a":[]},{"t":"Arco-íris","a":[]},{"t":"Neve","a":[]}]'::jsonb, '{"t":"Sol","a":[]}'::jsonb, 'media'),
  ('d012', 'Objetos de escritório', 'desenhar', '[{"t":"Grampeador","a":[]},{"t":"Computador","a":[]},{"t":"Cadeira","a":[]},{"t":"Telefone","a":[]},{"t":"Lápis","a":[]}]'::jsonb, '{"t":"Caneta","a":[]}'::jsonb, 'facil'),
  ('d013', 'Animais de estimação', 'desenhar', '[{"t":"Cachorro","a":[]},{"t":"Peixe","a":[]},{"t":"Coelho","a":[]},{"t":"Tartaruga","a":[]},{"t":"Hamster","a":[]}]'::jsonb, '{"t":"Gato","a":[]}'::jsonb, 'facil'),
  ('d014', 'Peças de roupa e acessórios', 'desenhar', '[{"t":"Calça","a":[]},{"t":"Chapéu","a":[]},{"t":"Sapato","a":[]},{"t":"Óculos","a":[]},{"t":"Vestido","a":[]}]'::jsonb, '{"t":"Camisa","a":[]}'::jsonb, 'facil'),
  ('d015', 'Insetos', 'desenhar', '[{"t":"Abelha","a":[]},{"t":"Formiga","a":[]},{"t":"Joaninha","a":[]},{"t":"Mosquito","a":[]},{"t":"Barata","a":[]}]'::jsonb, '{"t":"Borboleta","a":[]}'::jsonb, 'media'),
  ('d016', 'Coisas do mar', 'desenhar', '[{"t":"Âncora","a":[]},{"t":"Concha","a":[]},{"t":"Estrela-do-mar","a":[]},{"t":"Farol","a":[]},{"t":"Peixe","a":[]}]'::jsonb, '{"t":"Barco","a":[]}'::jsonb, 'media'),
  ('d017', 'Móveis de casa', 'desenhar', '[{"t":"Mesa","a":[]},{"t":"Sofá","a":[]},{"t":"Armário","a":[]},{"t":"Cadeira","a":[]},{"t":"Estante","a":[]}]'::jsonb, '{"t":"Cama","a":[]}'::jsonb, 'facil'),
  ('d018', 'Coisas de circo', 'desenhar', '[{"t":"Trapézio","a":[]},{"t":"Barraca","a":[]},{"t":"Leão","a":[]},{"t":"Malabarista","a":[]},{"t":"Mágico","a":[]}]'::jsonb, '{"t":"Palhaço","a":[]}'::jsonb, 'media'),
  ('d019', 'Coisas do campo', 'desenhar', '[{"t":"Celeiro","a":[]},{"t":"Espantalho","a":[]},{"t":"Cerca","a":[]},{"t":"Vaca","a":[]},{"t":"Cavalo","a":[]}]'::jsonb, '{"t":"Trator","a":[]}'::jsonb, 'media'),
  ('d020', 'Símbolos de amor', 'desenhar', '[{"t":"Cupido","a":[]},{"t":"Flecha","a":[]},{"t":"Rosa","a":[]},{"t":"Aliança","a":[]},{"t":"Beijo","a":[]}]'::jsonb, '{"t":"Coração","a":[]}'::jsonb, 'facil'),
  ('d021', 'Veículos de emergência', 'desenhar', '[{"t":"Caminhão de bombeiros","a":[]},{"t":"Viatura","a":[]},{"t":"Helicóptero de resgate","a":[]},{"t":"Barco salva-vidas","a":[]},{"t":"Guincho","a":[]}]'::jsonb, '{"t":"Ambulância","a":[]}'::jsonb, 'media'),
  ('d022', 'Coisas pontudas', 'desenhar', '[{"t":"Agulha","a":[]},{"t":"Cacto","a":[]},{"t":"Espada","a":[]},{"t":"Foguete","a":[]},{"t":"Faca","a":[]}]'::jsonb, '{"t":"Lápis","a":[]}'::jsonb, 'media'),
  ('d023', 'Partes de uma árvore', 'desenhar', '[{"t":"Folha","a":[]},{"t":"Raiz","a":[]},{"t":"Galho","a":[]},{"t":"Fruto","a":[]},{"t":"Flor","a":[]}]'::jsonb, '{"t":"Tronco","a":[]}'::jsonb, 'media'),
  ('d024', 'Esportes de raquete', 'desenhar', '[{"t":"Badminton","a":[]},{"t":"Pingue-pongue","a":[]},{"t":"Squash","a":[]},{"t":"Frescobol","a":[]},{"t":"Beach tennis","a":[]}]'::jsonb, '{"t":"Tênis","a":[]}'::jsonb, 'media'),
  ('d025', 'Construções', 'desenhar', '[{"t":"Hospital","a":[]},{"t":"Igreja","a":[]},{"t":"Castelo","a":[]},{"t":"Farol","a":[]},{"t":"Prédio","a":[]}]'::jsonb, '{"t":"Escola","a":[]}'::jsonb, 'media'),
  ('d026', 'Coisas redondas', 'desenhar', '[{"t":"Relógio","a":[]},{"t":"Pizza","a":[]},{"t":"Lua","a":[]},{"t":"Moeda","a":[]},{"t":"Bola","a":[]}]'::jsonb, '{"t":"Roda","a":[]}'::jsonb, 'facil'),
  ('d027', 'Coisas de pirata', 'desenhar', '[{"t":"Tesouro","a":[]},{"t":"Papagaio","a":[]},{"t":"Mapa do tesouro","a":[]},{"t":"Bandeira pirata","a":[]},{"t":"Caveira","a":[]}]'::jsonb, '{"t":"Navio pirata","a":[]}'::jsonb, 'media'),
  ('d028', 'Utensílios de limpeza', 'desenhar', '[{"t":"Balde","a":[]},{"t":"Rodo","a":[]},{"t":"Esponja","a":[]},{"t":"Aspirador","a":[]},{"t":"Pano","a":[]}]'::jsonb, '{"t":"Vassoura","a":[]}'::jsonb, 'facil'),
  ('d029', 'Partes do rosto', 'desenhar', '[{"t":"Nariz","a":[]},{"t":"Boca","a":[]},{"t":"Orelha","a":[]},{"t":"Sobrancelha","a":[]},{"t":"Queixo","a":[]}]'::jsonb, '{"t":"Olho","a":[]}'::jsonb, 'facil'),
  ('d030', 'Material de pintura', 'desenhar', '[{"t":"Tinta","a":[]},{"t":"Tela","a":[]},{"t":"Paleta","a":[]},{"t":"Cavalete","a":[]},{"t":"Lápis","a":[]}]'::jsonb, '{"t":"Pincel","a":[]}'::jsonb, 'media'),
  ('d031', 'Coisas de praia', 'desenhar', '[{"t":"Prancha","a":[]},{"t":"Bola","a":[]},{"t":"Balde de areia","a":[]},{"t":"Chinelo","a":[]},{"t":"Sol","a":[]}]'::jsonb, '{"t":"Guarda-sol","a":[]}'::jsonb, 'facil'),
  ('d032', 'Coisas de bebê', 'desenhar', '[{"t":"Chupeta","a":[]},{"t":"Berço","a":[]},{"t":"Fralda","a":[]},{"t":"Chocalho","a":[]},{"t":"Carrinho","a":[]}]'::jsonb, '{"t":"Mamadeira","a":[]}'::jsonb, 'facil'),
  ('d033', 'Esportes na água', 'desenhar', '[{"t":"Surfe","a":[]},{"t":"Remo","a":[]},{"t":"Mergulho","a":[]},{"t":"Polo aquático","a":[]},{"t":"Canoagem","a":[]}]'::jsonb, '{"t":"Natação","a":[]}'::jsonb, 'media'),
  ('d034', 'Aves', 'desenhar', '[{"t":"Pato","a":[]},{"t":"Galinha","a":[]},{"t":"Coruja","a":[]},{"t":"Pavão","a":[]},{"t":"Papagaio","a":[]}]'::jsonb, '{"t":"Pinguim","a":[]}'::jsonb, 'media'),
  ('d035', 'Ferramentas de jardim', 'desenhar', '[{"t":"Regador","a":[]},{"t":"Enxada","a":[]},{"t":"Cortador de grama","a":[]},{"t":"Mangueira","a":[]},{"t":"Rastelo","a":[]}]'::jsonb, '{"t":"Pá","a":[]}'::jsonb, 'media'),
  ('d036', 'Coisas de Halloween', 'desenhar', '[{"t":"Fantasma","a":[]},{"t":"Bruxa","a":[]},{"t":"Morcego","a":[]},{"t":"Vassoura","a":[]},{"t":"Vampiro","a":[]}]'::jsonb, '{"t":"Abóbora","a":[]}'::jsonb, 'facil'),
  ('d037', 'Coisas de academia', 'desenhar', '[{"t":"Esteira","a":[]},{"t":"Corda de pular","a":[]},{"t":"Bicicleta ergométrica","a":[]},{"t":"Bola de pilates","a":[]},{"t":"Barra","a":[]}]'::jsonb, '{"t":"Halter","a":[]}'::jsonb, 'media'),
  ('d038', 'Aparelhos de tecnologia', 'desenhar', '[{"t":"Notebook","a":[]},{"t":"Fone de ouvido","a":[]},{"t":"Câmera","a":[]},{"t":"Drone","a":[]},{"t":"Tablet","a":[]}]'::jsonb, '{"t":"Celular","a":[]}'::jsonb, 'facil'),
  ('d039', 'Pré-história', 'desenhar', '[{"t":"Tricerátopo","a":[]},{"t":"Mamute","a":[]},{"t":"Vulcão","a":[]},{"t":"Caverna","a":[]},{"t":"Dinossauro","a":[]}]'::jsonb, '{"t":"T-Rex","a":[]}'::jsonb, 'media'),
  ('d040', 'Flores', 'desenhar', '[{"t":"Girassol","a":[]},{"t":"Margarida","a":[]},{"t":"Tulipa","a":[]},{"t":"Orquídea","a":[]},{"t":"Lírio","a":[]}]'::jsonb, '{"t":"Rosa","a":[]}'::jsonb, 'facil'),
  ('d041', 'Utensílios de cozinha', 'desenhar', '[{"t":"Frigideira","a":[]},{"t":"Garfo","a":[]},{"t":"Colher","a":[]},{"t":"Ralador","a":[]},{"t":"Faca","a":[]}]'::jsonb, '{"t":"Panela","a":[]}'::jsonb, 'facil'),
  ('d042', 'Símbolos de sorte', 'desenhar', '[{"t":"Ferradura","a":[]},{"t":"Dado","a":[]},{"t":"Estrela cadente","a":[]},{"t":"Pé de coelho","a":[]},{"t":"Figa","a":[]}]'::jsonb, '{"t":"Trevo","a":[]}'::jsonb, 'media'),
  ('d043', 'Mundo medieval', 'desenhar', '[{"t":"Cavaleiro","a":[]},{"t":"Dragão","a":[]},{"t":"Espada","a":[]},{"t":"Coroa","a":[]},{"t":"Rei","a":[]}]'::jsonb, '{"t":"Castelo","a":[]}'::jsonb, 'media'),
  ('d044', 'Partes de um carro', 'desenhar', '[{"t":"Pneu","a":[]},{"t":"Farol","a":[]},{"t":"Porta","a":[]},{"t":"Retrovisor","a":[]},{"t":"Motor","a":[]}]'::jsonb, '{"t":"Volante","a":[]}'::jsonb, 'media'),
  ('d045', 'Itens de super-herói', 'desenhar', '[{"t":"Máscara","a":[]},{"t":"Escudo","a":[]},{"t":"Martelo","a":[]},{"t":"Teia","a":[]},{"t":"Cinto","a":[]}]'::jsonb, '{"t":"Capa","a":[]}'::jsonb, 'media'),
  ('d046', 'Objetos mágicos', 'desenhar', '[{"t":"Chapéu de bruxo","a":[]},{"t":"Bola de cristal","a":[]},{"t":"Poção","a":[]},{"t":"Tapete voador","a":[]},{"t":"Caldeirão","a":[]}]'::jsonb, '{"t":"Varinha","a":[]}'::jsonb, 'media'),
  ('d047', 'Paisagens da natureza', 'desenhar', '[{"t":"Rio","a":[]},{"t":"Cachoeira","a":[]},{"t":"Vulcão","a":[]},{"t":"Floresta","a":[]},{"t":"Praia","a":[]}]'::jsonb, '{"t":"Montanha","a":[]}'::jsonb, 'media'),
  ('d048', 'Lanches', 'desenhar', '[{"t":"Cachorro-quente","a":[]},{"t":"Pizza","a":[]},{"t":"Sanduíche","a":[]},{"t":"Batata frita","a":[]},{"t":"Coxinha","a":[]}]'::jsonb, '{"t":"Hambúrguer","a":[]}'::jsonb, 'facil'),
  ('d049', 'Coisas de dentista', 'desenhar', '[{"t":"Escova de dente","a":[]},{"t":"Fio dental","a":[]},{"t":"Aparelho","a":[]},{"t":"Sorriso","a":[]},{"t":"Pasta de dente","a":[]}]'::jsonb, '{"t":"Dente","a":[]}'::jsonb, 'media'),
  ('d050', 'Coisas do inverno', 'desenhar', '[{"t":"Gorro","a":[]},{"t":"Cachecol","a":[]},{"t":"Lareira","a":[]},{"t":"Trenó","a":[]},{"t":"Luva","a":[]}]'::jsonb, '{"t":"Boneco de neve","a":[]}'::jsonb, 'facil'),
  ('m001', 'Profissões', 'mimica', '[{"t":"Bombeiro","a":[]},{"t":"Cozinheiro","a":[]},{"t":"Dentista","a":[]},{"t":"Cabeleireiro","a":[]},{"t":"Policial","a":[]}]'::jsonb, '{"t":"Médico","a":[]}'::jsonb, 'facil'),
  ('m002', 'Esportes', 'mimica', '[{"t":"Boxe","a":[]},{"t":"Golfe","a":[]},{"t":"Surfe","a":[]},{"t":"Basquete","a":[]},{"t":"Futebol","a":[]}]'::jsonb, '{"t":"Natação","a":[]}'::jsonb, 'facil'),
  ('m003', 'Animais', 'mimica', '[{"t":"Elefante","a":[]},{"t":"Cobra","a":[]},{"t":"Pinguim","a":[]},{"t":"Canguru","a":[]},{"t":"Coelho","a":[]}]'::jsonb, '{"t":"Macaco","a":[]}'::jsonb, 'facil'),
  ('m004', 'Rotina da manhã', 'mimica', '[{"t":"Tomar banho","a":[]},{"t":"Tomar café","a":[]},{"t":"Acordar","a":[]},{"t":"Se vestir","a":[]},{"t":"Espreguiçar","a":[]}]'::jsonb, '{"t":"Escovar os dentes","a":[]}'::jsonb, 'facil'),
  ('m005', 'Ações de cozinha', 'mimica', '[{"t":"Mexer a panela","a":[]},{"t":"Bater ovos","a":[]},{"t":"Abrir lata","a":[]},{"t":"Lavar louça","a":[]},{"t":"Fritar ovo","a":[]}]'::jsonb, '{"t":"Cortar cebola","a":[]}'::jsonb, 'media'),
  ('m006', 'Tocar instrumento', 'mimica', '[{"t":"Bateria","a":[]},{"t":"Trompete","a":[]},{"t":"Piano","a":[]},{"t":"Violino","a":[]},{"t":"Guitarra","a":[]}]'::jsonb, '{"t":"Violão","a":[]}'::jsonb, 'media'),
  ('m007', 'Emoções', 'mimica', '[{"t":"Raiva","a":[]},{"t":"Medo","a":[]},{"t":"Tristeza","a":[]},{"t":"Surpresa","a":[]},{"t":"Nojo","a":[]}]'::jsonb, '{"t":"Alegria","a":[]}'::jsonb, 'facil'),
  ('m008', 'Exercícios de academia', 'mimica', '[{"t":"Correr na esteira","a":[]},{"t":"Pular corda","a":[]},{"t":"Alongar","a":[]},{"t":"Remar","a":[]},{"t":"Agachar","a":[]}]'::jsonb, '{"t":"Levantar peso","a":[]}'::jsonb, 'media'),
  ('m009', 'Filmes com animais', 'mimica', '[{"t":"Rei Leão","a":[]},{"t":"King Kong","a":[]},{"t":"Procurando Nemo","a":[]},{"t":"101 Dálmatas","a":[]},{"t":"Madagascar","a":[]}]'::jsonb, '{"t":"Tubarão","a":[]}'::jsonb, 'media'),
  ('m010', 'Tarefas domésticas', 'mimica', '[{"t":"Passar roupa","a":[]},{"t":"Lavar louça","a":[]},{"t":"Regar planta","a":[]},{"t":"Estender roupa","a":[]},{"t":"Passar pano","a":[]}]'::jsonb, '{"t":"Varrer","a":[]}'::jsonb, 'facil'),
  ('m011', 'Coisas que se faz na praia', 'mimica', '[{"t":"Surfar","a":[]},{"t":"Fazer castelo de areia","a":[]},{"t":"Passar protetor","a":[]},{"t":"Jogar frescobol","a":[]},{"t":"Tomar sol","a":[]}]'::jsonb, '{"t":"Nadar","a":[]}'::jsonb, 'facil'),
  ('m012', 'Super-heróis', 'mimica', '[{"t":"Batman","a":[]},{"t":"Homem-Aranha","a":[]},{"t":"Hulk","a":[]},{"t":"Mulher-Maravilha","a":[]},{"t":"Capitão América","a":[]}]'::jsonb, '{"t":"Super-Homem","a":[]}'::jsonb, 'facil'),
  ('m013', 'Ações de viagem', 'mimica', '[{"t":"Tirar foto","a":[]},{"t":"Pegar táxi","a":[]},{"t":"Fazer check-in","a":[]},{"t":"Ler mapa","a":[]},{"t":"Pegar avião","a":[]}]'::jsonb, '{"t":"Arrumar mala","a":[]}'::jsonb, 'media'),
  ('m014', 'Animais de fazenda', 'mimica', '[{"t":"Galinha","a":[]},{"t":"Porco","a":[]},{"t":"Cavalo","a":[]},{"t":"Ovelha","a":[]},{"t":"Boi","a":[]}]'::jsonb, '{"t":"Vaca","a":[]}'::jsonb, 'facil'),
  ('m015', 'Danças', 'mimica', '[{"t":"Forró","a":[]},{"t":"Balé","a":[]},{"t":"Break","a":[]},{"t":"Valsa","a":[]},{"t":"Tango","a":[]}]'::jsonb, '{"t":"Samba","a":[]}'::jsonb, 'media'),
  ('m016', 'Trabalho de escritório', 'mimica', '[{"t":"Atender telefone","a":[]},{"t":"Imprimir","a":[]},{"t":"Carimbar","a":[]},{"t":"Grampear","a":[]},{"t":"Escrever","a":[]}]'::jsonb, '{"t":"Digitar","a":[]}'::jsonb, 'media'),
  ('m017', 'Coisas do trânsito', 'mimica', '[{"t":"Frear","a":[]},{"t":"Buzinar","a":[]},{"t":"Pedir carona","a":[]},{"t":"Trocar pneu","a":[]},{"t":"Estacionar","a":[]}]'::jsonb, '{"t":"Dirigir","a":[]}'::jsonb, 'media'),
  ('m018', 'Hobbies', 'mimica', '[{"t":"Pintar","a":[]},{"t":"Fotografar","a":[]},{"t":"Jardinar","a":[]},{"t":"Tocar violão","a":[]},{"t":"Ler","a":[]}]'::jsonb, '{"t":"Pescar","a":[]}'::jsonb, 'facil'),
  ('m019', 'Famosos reais', 'mimica', '[{"t":"Charlie Chaplin","a":[]},{"t":"Elvis Presley","a":[]},{"t":"Michael Jackson","a":[]},{"t":"Rei Pelé","a":[]},{"t":"Neymar","a":[]}]'::jsonb, '{"t":"Tarzan","a":[]}'::jsonb, 'dificil'),
  ('m020', 'Coisas que bebê faz', 'mimica', '[{"t":"Chorar","a":[]},{"t":"Chupar chupeta","a":[]},{"t":"Dar tchau","a":[]},{"t":"Dormir","a":[]},{"t":"Mamar","a":[]}]'::jsonb, '{"t":"Engatinhar","a":[]}'::jsonb, 'facil'),
  ('m021', 'Consulta médica', 'mimica', '[{"t":"Examinar garganta","a":[]},{"t":"Tomar injeção","a":[]},{"t":"Ouvir o coração","a":[]},{"t":"Engessar","a":[]},{"t":"Medir febre","a":[]}]'::jsonb, '{"t":"Medir pressão","a":[]}'::jsonb, 'media'),
  ('m022', 'Lutas e artes marciais', 'mimica', '[{"t":"Judô","a":[]},{"t":"Karatê","a":[]},{"t":"Capoeira","a":[]},{"t":"Esgrima","a":[]},{"t":"Jiu-jitsu","a":[]}]'::jsonb, '{"t":"Boxe","a":[]}'::jsonb, 'media'),
  ('m023', 'Animais selvagens', 'mimica', '[{"t":"Girafa","a":[]},{"t":"Gorila","a":[]},{"t":"Crocodilo","a":[]},{"t":"Tigre","a":[]},{"t":"Macaco","a":[]}]'::jsonb, '{"t":"Leão","a":[]}'::jsonb, 'facil'),
  ('m024', 'Coisas de festa', 'mimica', '[{"t":"Cantar parabéns","a":[]},{"t":"Abrir presente","a":[]},{"t":"Estourar balão","a":[]},{"t":"Dançar","a":[]},{"t":"Comer bolo","a":[]}]'::jsonb, '{"t":"Soprar vela","a":[]}'::jsonb, 'facil'),
  ('m025', 'Quando faz frio', 'mimica', '[{"t":"Esquiar","a":[]},{"t":"Fazer boneco de neve","a":[]},{"t":"Tomar chocolate quente","a":[]},{"t":"Vestir casaco","a":[]},{"t":"Esfregar as mãos","a":[]}]'::jsonb, '{"t":"Tremer","a":[]}'::jsonb, 'facil'),
  ('m026', 'Quando faz calor', 'mimica', '[{"t":"Se abanar","a":[]},{"t":"Tomar sorvete","a":[]},{"t":"Nadar","a":[]},{"t":"Passar protetor","a":[]},{"t":"Suar","a":[]}]'::jsonb, '{"t":"Tomar sol","a":[]}'::jsonb, 'facil'),
  ('m027', 'Ações no mercado', 'mimica', '[{"t":"Pesar fruta","a":[]},{"t":"Passar no caixa","a":[]},{"t":"Escolher produto","a":[]},{"t":"Embalar compras","a":[]},{"t":"Pegar fila","a":[]}]'::jsonb, '{"t":"Empurrar carrinho","a":[]}'::jsonb, 'media'),
  ('m028', 'Rotina da noite', 'mimica', '[{"t":"Vestir pijama","a":[]},{"t":"Apagar a luz","a":[]},{"t":"Ler antes de dormir","a":[]},{"t":"Ressonar","a":[]},{"t":"Dormir","a":[]}]'::jsonb, '{"t":"Escovar os dentes","a":[]}'::jsonb, 'facil'),
  ('m029', 'Coisas que se faz no celular', 'mimica', '[{"t":"Digitar mensagem","a":[]},{"t":"Atender ligação","a":[]},{"t":"Jogar","a":[]},{"t":"Ouvir música","a":[]},{"t":"Mandar áudio","a":[]}]'::jsonb, '{"t":"Tirar selfie","a":[]}'::jsonb, 'facil'),
  ('m030', 'Aventuras', 'mimica', '[{"t":"Mergulhar","a":[]},{"t":"Pular de paraquedas","a":[]},{"t":"Acampar","a":[]},{"t":"Andar de balão","a":[]},{"t":"Fazer trilha","a":[]}]'::jsonb, '{"t":"Escalar","a":[]}'::jsonb, 'media'),
  ('m031', 'Esportes de raquete', 'mimica', '[{"t":"Pingue-pongue","a":[]},{"t":"Badminton","a":[]},{"t":"Squash","a":[]},{"t":"Frescobol","a":[]},{"t":"Beach tennis","a":[]}]'::jsonb, '{"t":"Tênis","a":[]}'::jsonb, 'media'),
  ('m032', 'Brincadeiras de rua', 'mimica', '[{"t":"Soltar pipa","a":[]},{"t":"Brincar de pega-pega","a":[]},{"t":"Jogar bolinha de gude","a":[]},{"t":"Pular corda","a":[]},{"t":"Jogar bola","a":[]}]'::jsonb, '{"t":"Pular amarelinha","a":[]}'::jsonb, 'facil'),
  ('m033', 'Receitas', 'mimica', '[{"t":"Fazer pipoca","a":[]},{"t":"Fazer café","a":[]},{"t":"Fazer bolo","a":[]},{"t":"Fazer omelete","a":[]},{"t":"Fazer pão","a":[]}]'::jsonb, '{"t":"Fazer pizza","a":[]}'::jsonb, 'media'),
  ('m034', 'Cuidados no banheiro', 'mimica', '[{"t":"Pentear o cabelo","a":[]},{"t":"Tomar banho","a":[]},{"t":"Fazer a barba","a":[]},{"t":"Lavar as mãos","a":[]},{"t":"Lavar o rosto","a":[]}]'::jsonb, '{"t":"Escovar os dentes","a":[]}'::jsonb, 'facil'),
  ('m035', 'Gestos', 'mimica', '[{"t":"Aplaudir","a":[]},{"t":"Fazer joinha","a":[]},{"t":"Mandar beijo","a":[]},{"t":"Piscar","a":[]},{"t":"Fazer coração","a":[]}]'::jsonb, '{"t":"Dar tchau","a":[]}'::jsonb, 'facil'),
  ('m036', 'Veículos', 'mimica', '[{"t":"Helicóptero","a":[]},{"t":"Barco a remo","a":[]},{"t":"Trem","a":[]},{"t":"Bicicleta","a":[]},{"t":"Carro","a":[]}]'::jsonb, '{"t":"Moto","a":[]}'::jsonb, 'media'),
  ('m037', 'Personagens de desenho', 'mimica', '[{"t":"Mônica","a":[]},{"t":"Bob Esponja","a":[]},{"t":"Pikachu","a":[]},{"t":"Homer Simpson","a":[]},{"t":"Mickey","a":[]}]'::jsonb, '{"t":"Chaves","a":[]}'::jsonb, 'media'),
  ('m038', 'Artistas de circo', 'mimica', '[{"t":"Palhaço","a":[]},{"t":"Equilibrista","a":[]},{"t":"Mágico","a":[]},{"t":"Domador de leão","a":[]},{"t":"Trapezista","a":[]}]'::jsonb, '{"t":"Malabarista","a":[]}'::jsonb, 'media'),
  ('m039', 'Esportes de bola', 'mimica', '[{"t":"Vôlei","a":[]},{"t":"Basquete","a":[]},{"t":"Handebol","a":[]},{"t":"Tênis","a":[]},{"t":"Queimada","a":[]}]'::jsonb, '{"t":"Futebol","a":[]}'::jsonb, 'facil'),
  ('m040', 'Comendo e bebendo', 'mimica', '[{"t":"Tomar sopa","a":[]},{"t":"Comer melancia","a":[]},{"t":"Mascar chiclete","a":[]},{"t":"Descascar laranja","a":[]},{"t":"Tomar sorvete","a":[]}]'::jsonb, '{"t":"Comer espaguete","a":[]}'::jsonb, 'media'),
  ('m041', 'Animais do mar', 'mimica', '[{"t":"Caranguejo","a":[]},{"t":"Polvo","a":[]},{"t":"Foca","a":[]},{"t":"Tartaruga","a":[]},{"t":"Peixe","a":[]}]'::jsonb, '{"t":"Tubarão","a":[]}'::jsonb, 'media'),
  ('m042', 'Cenas românticas', 'mimica', '[{"t":"Beijar a mão","a":[]},{"t":"Pedir em casamento","a":[]},{"t":"Dançar valsa","a":[]},{"t":"Fazer serenata","a":[]},{"t":"Abraçar","a":[]}]'::jsonb, '{"t":"Dar flores","a":[]}'::jsonb, 'media'),
  ('m043', 'Cenas de sala de aula', 'mimica', '[{"t":"Escrever no quadro","a":[]},{"t":"Fazer prova","a":[]},{"t":"Apagar o quadro","a":[]},{"t":"Ler em voz alta","a":[]},{"t":"Colar na prova","a":[]}]'::jsonb, '{"t":"Levantar a mão","a":[]}'::jsonb, 'facil'),
  ('m044', 'Bebidas', 'mimica', '[{"t":"Tomar café","a":[]},{"t":"Beber água","a":[]},{"t":"Servir chá","a":[]},{"t":"Espremer limão","a":[]},{"t":"Tomar suco","a":[]}]'::jsonb, '{"t":"Brindar","a":[]}'::jsonb, 'facil'),
  ('m045', 'Esportes radicais', 'mimica', '[{"t":"Paraquedismo","a":[]},{"t":"Bungee jump","a":[]},{"t":"Rafting","a":[]},{"t":"Surfe","a":[]},{"t":"Asa-delta","a":[]}]'::jsonb, '{"t":"Skate","a":[]}'::jsonb, 'media'),
  ('m046', 'Ofícios', 'mimica', '[{"t":"Pintor","a":[]},{"t":"Jardineiro","a":[]},{"t":"Eletricista","a":[]},{"t":"Sapateiro","a":[]},{"t":"Mecânico","a":[]}]'::jsonb, '{"t":"Pedreiro","a":[]}'::jsonb, 'media'),
  ('m047', 'Cuidados pessoais', 'mimica', '[{"t":"Fazer a barba","a":[]},{"t":"Pintar a unha","a":[]},{"t":"Secar o cabelo","a":[]},{"t":"Passar perfume","a":[]},{"t":"Pentear o cabelo","a":[]}]'::jsonb, '{"t":"Passar maquiagem","a":[]}'::jsonb, 'facil'),
  ('m048', 'Torcida no estádio', 'mimica', '[{"t":"Bater palma","a":[]},{"t":"Vaiar o juiz","a":[]},{"t":"Balançar bandeira","a":[]},{"t":"Cantar na arquibancada","a":[]},{"t":"Gritar","a":[]}]'::jsonb, '{"t":"Comemorar gol","a":[]}'::jsonb, 'facil'),
  ('m049', 'Brincadeiras de criança', 'mimica', '[{"t":"Andar de balanço","a":[]},{"t":"Escorregar","a":[]},{"t":"Subir em árvore","a":[]},{"t":"Brincar de esconde-esconde","a":[]},{"t":"Pular corda","a":[]}]'::jsonb, '{"t":"Andar de bicicleta","a":[]}'::jsonb, 'facil'),
  ('m050', 'Sons de bicho', 'mimica', '[{"t":"Miar","a":[]},{"t":"Ronronar","a":[]},{"t":"Cacarejar","a":[]},{"t":"Uivar","a":[]},{"t":"Mugir","a":[]}]'::jsonb, '{"t":"Latir","a":[]}'::jsonb, 'facil'),
  ('c001', 'Músicas do Roberto Carlos', 'cantarolar', '[{"t":"Emoções","a":[]},{"t":"O Calhambeque","a":[]},{"t":"Como é Grande o Meu Amor por Você","a":[]},{"t":"Jesus Cristo","a":[]},{"t":"Esse Cara Sou Eu","a":[]}]'::jsonb, '{"t":"Detalhes","a":[]}'::jsonb, 'media'),
  ('c002', 'Músicas da Legião Urbana', 'cantarolar', '[{"t":"Tempo Perdido","a":[]},{"t":"Eduardo e Mônica","a":[]},{"t":"Faroeste Caboclo","a":[]},{"t":"Será","a":[]},{"t":"Que País É Este","a":[]}]'::jsonb, '{"t":"Pais e Filhos","a":[]}'::jsonb, 'media'),
  ('c003', 'Músicas dos Beatles', 'cantarolar', '[{"t":"Let It Be","a":[]},{"t":"Hey Jude","a":[]},{"t":"Help!","a":[]},{"t":"Come Together","a":[]},{"t":"Here Comes the Sun","a":[]}]'::jsonb, '{"t":"Yesterday","a":[]}'::jsonb, 'media'),
  ('c004', 'Músicas de Natal', 'cantarolar', '[{"t":"Jingle Bells","a":[]},{"t":"Bate o Sino","a":[]},{"t":"Então é Natal","a":[]},{"t":"Boas Festas","a":[]},{"t":"All I Want for Christmas Is You","a":[]}]'::jsonb, '{"t":"Noite Feliz","a":[]}'::jsonb, 'facil'),
  ('c005', 'Cantigas infantis', 'cantarolar', '[{"t":"Cai Cai Balão","a":[]},{"t":"Escravos de Jó","a":[]},{"t":"Pirulito que Bate Bate","a":[]},{"t":"O Cravo Brigou com a Rosa","a":[]},{"t":"Atirei o Pau no Gato","a":[]}]'::jsonb, '{"t":"Ciranda Cirandinha","a":[]}'::jsonb, 'facil'),
  ('c006', 'Músicas do Queen', 'cantarolar', '[{"t":"We Will Rock You","a":[]},{"t":"Another One Bites the Dust","a":[]},{"t":"Don''t Stop Me Now","a":[]},{"t":"Somebody to Love","a":[]},{"t":"We Are the Champions","a":[]}]'::jsonb, '{"t":"Bohemian Rhapsody","a":[]}'::jsonb, 'media'),
  ('c007', 'Músicas do Michael Jackson', 'cantarolar', '[{"t":"Thriller","a":[]},{"t":"Beat It","a":[]},{"t":"Smooth Criminal","a":[]},{"t":"Bad","a":[]},{"t":"Black or White","a":[]}]'::jsonb, '{"t":"Billie Jean","a":[]}'::jsonb, 'media'),
  ('c008', 'Músicas dos Titãs', 'cantarolar', '[{"t":"Comida","a":[]},{"t":"Sonífera Ilha","a":[]},{"t":"Polícia","a":[]},{"t":"Flores","a":[]},{"t":"Marvin","a":[]}]'::jsonb, '{"t":"Epitáfio","a":[]}'::jsonb, 'media'),
  ('c009', 'Músicas do Tim Maia', 'cantarolar', '[{"t":"Do Leme ao Pontal","a":[]},{"t":"Descobridor dos Sete Mares","a":[]},{"t":"Gostava Tanto de Você","a":[]},{"t":"Primavera","a":[]},{"t":"Não Quero Dinheiro","a":[]}]'::jsonb, '{"t":"Azul da Cor do Mar","a":[]}'::jsonb, 'media'),
  ('c010', 'Músicas do Skank', 'cantarolar', '[{"t":"Jackie Tequila","a":[]},{"t":"Vou Deixar","a":[]},{"t":"Resposta","a":[]},{"t":"Ainda Gosto Dela","a":[]},{"t":"Te Ver","a":[]}]'::jsonb, '{"t":"Garota Nacional","a":[]}'::jsonb, 'media'),
  ('c011', 'Músicas do Charlie Brown Jr.', 'cantarolar', '[{"t":"Só os Loucos Sabem","a":[]},{"t":"Lugar ao Sol","a":[]},{"t":"Proibida pra Mim","a":[]},{"t":"Dias de Luta, Dias de Glória","a":[]},{"t":"Céu Azul","a":[]}]'::jsonb, '{"t":"Zóio de Lula","a":[]}'::jsonb, 'media'),
  ('c012', 'Músicas da Anitta', 'cantarolar', '[{"t":"Vai Malandra","a":[]},{"t":"Girl from Rio","a":[]},{"t":"Show das Poderosas","a":[]},{"t":"Bang","a":[]},{"t":"Paradinha","a":[]}]'::jsonb, '{"t":"Envolver","a":[]}'::jsonb, 'facil'),
  ('c013', 'Músicas do Djavan', 'cantarolar', '[{"t":"Sina","a":[]},{"t":"Se","a":[]},{"t":"Faltando um Pedaço","a":[]},{"t":"Esquinas","a":[]},{"t":"Flor de Lis","a":[]}]'::jsonb, '{"t":"Oceano","a":[]}'::jsonb, 'dificil'),
  ('c014', 'Bossa nova', 'cantarolar', '[{"t":"Chega de Saudade","a":[]},{"t":"Corcovado","a":[]},{"t":"Desafinado","a":[]},{"t":"Wave","a":[]},{"t":"Águas de Março","a":[]}]'::jsonb, '{"t":"Garota de Ipanema","a":[]}'::jsonb, 'media'),
  ('c015', 'Músicas do Luiz Gonzaga', 'cantarolar', '[{"t":"Baião","a":[]},{"t":"Qui Nem Jiló","a":[]},{"t":"Olha pro Céu","a":[]},{"t":"Vozes da Seca","a":[]},{"t":"O Xote das Meninas","a":[]}]'::jsonb, '{"t":"Asa Branca","a":[]}'::jsonb, 'media'),
  ('c016', 'Músicas do Cazuza', 'cantarolar', '[{"t":"Codinome Beija-Flor","a":[]},{"t":"O Tempo Não Para","a":[]},{"t":"Ideologia","a":[]},{"t":"Brasil","a":[]},{"t":"Faz Parte do Meu Show","a":[]}]'::jsonb, '{"t":"Exagerado","a":[]}'::jsonb, 'media'),
  ('c017', 'Músicas dos Mamonas Assassinas', 'cantarolar', '[{"t":"Vira-Vira","a":[]},{"t":"Robocop Gay","a":[]},{"t":"1406","a":[]},{"t":"Lá Vem o Alemão","a":[]},{"t":"Mundo Animal","a":[]}]'::jsonb, '{"t":"Pelados em Santos","a":[]}'::jsonb, 'facil'),
  ('c018', 'Músicas da Ivete Sangalo', 'cantarolar', '[{"t":"Festa","a":[]},{"t":"Abalou","a":[]},{"t":"Na Base do Beijo","a":[]},{"t":"Quando a Chuva Passar","a":[]},{"t":"Arerê","a":[]}]'::jsonb, '{"t":"Sorte Grande","a":[]}'::jsonb, 'media'),
  ('c019', 'Músicas dos Paralamas do Sucesso', 'cantarolar', '[{"t":"Meu Erro","a":[]},{"t":"Lourinha Bombril","a":[]},{"t":"Vital e Sua Moto","a":[]},{"t":"Uma Brasileira","a":[]},{"t":"Lanterna dos Afogados","a":[]}]'::jsonb, '{"t":"Alagados","a":[]}'::jsonb, 'media'),
  ('c020', 'Sertanejo clássico', 'cantarolar', '[{"t":"Fio de Cabelo","a":[]},{"t":"Pense em Mim","a":[]},{"t":"Boate Azul","a":[]},{"t":"É o Amor","a":[]},{"t":"Entre Tapas e Beijos","a":[]}]'::jsonb, '{"t":"Evidências","a":[]}'::jsonb, 'media'),
  ('c021', 'Músicas de filmes da Disney', 'cantarolar', '[{"t":"Hakuna Matata","a":[]},{"t":"Can You Feel the Love Tonight","a":[]},{"t":"A Whole New World","a":[]},{"t":"How Far I''ll Go","a":[]},{"t":"Amigo Estou Aqui","a":[]}]'::jsonb, '{"t":"Let It Go","a":[]}'::jsonb, 'facil'),
  ('c022', 'Músicas do ABBA', 'cantarolar', '[{"t":"Mamma Mia","a":[]},{"t":"Waterloo","a":[]},{"t":"Fernando","a":[]},{"t":"Gimme Gimme Gimme","a":[]},{"t":"The Winner Takes It All","a":[]}]'::jsonb, '{"t":"Dancing Queen","a":[]}'::jsonb, 'media'),
  ('c023', 'Músicas do Elvis Presley', 'cantarolar', '[{"t":"Jailhouse Rock","a":[]},{"t":"Can''t Help Falling in Love","a":[]},{"t":"Suspicious Minds","a":[]},{"t":"Hound Dog","a":[]},{"t":"Always on My Mind","a":[]}]'::jsonb, '{"t":"Love Me Tender","a":[]}'::jsonb, 'media'),
  ('c024', 'Músicas de festa junina', 'cantarolar', '[{"t":"Olha pro Céu","a":[]},{"t":"Capelinha de Melão","a":[]},{"t":"Esperando na Janela","a":[]},{"t":"Chegou a Hora da Fogueira","a":[]},{"t":"Cai Cai Balão","a":[]}]'::jsonb, '{"t":"Pula Fogueira","a":[]}'::jsonb, 'facil'),
  ('c025', 'Músicas do Raul Seixas', 'cantarolar', '[{"t":"Sociedade Alternativa","a":[]},{"t":"Gita","a":[]},{"t":"Metamorfose Ambulante","a":[]},{"t":"Ouro de Tolo","a":[]},{"t":"Tente Outra Vez","a":[]}]'::jsonb, '{"t":"Maluco Beleza","a":[]}'::jsonb, 'media'),
  ('c026', 'Músicas do Gilberto Gil', 'cantarolar', '[{"t":"Andar com Fé","a":[]},{"t":"Realce","a":[]},{"t":"Domingo no Parque","a":[]},{"t":"Expresso 2222","a":[]},{"t":"Vamos Fugir","a":[]}]'::jsonb, '{"t":"Aquele Abraço","a":[]}'::jsonb, 'media'),
  ('c027', 'Músicas da Beyoncé', 'cantarolar', '[{"t":"Crazy in Love","a":[]},{"t":"Single Ladies","a":[]},{"t":"Irreplaceable","a":[]},{"t":"Formation","a":[]},{"t":"If I Were a Boy","a":[]}]'::jsonb, '{"t":"Halo","a":[]}'::jsonb, 'media'),
  ('c028', 'Músicas da Rihanna', 'cantarolar', '[{"t":"Diamonds","a":[]},{"t":"We Found Love","a":[]},{"t":"Work","a":[]},{"t":"Only Girl","a":[]},{"t":"Don''t Stop the Music","a":[]}]'::jsonb, '{"t":"Umbrella","a":[]}'::jsonb, 'media'),
  ('c029', 'Músicas do Coldplay', 'cantarolar', '[{"t":"Viva la Vida","a":[]},{"t":"Fix You","a":[]},{"t":"Clocks","a":[]},{"t":"The Scientist","a":[]},{"t":"Paradise","a":[]}]'::jsonb, '{"t":"Yellow","a":[]}'::jsonb, 'media'),
  ('c030', 'Músicas do Oasis', 'cantarolar', '[{"t":"Don''t Look Back in Anger","a":[]},{"t":"Champagne Supernova","a":[]},{"t":"Live Forever","a":[]},{"t":"Supersonic","a":[]},{"t":"Stop Crying Your Heart Out","a":[]}]'::jsonb, '{"t":"Wonderwall","a":[]}'::jsonb, 'media'),
  ('c031', 'Músicas do Nirvana', 'cantarolar', '[{"t":"Come as You Are","a":[]},{"t":"Lithium","a":[]},{"t":"Heart-Shaped Box","a":[]},{"t":"All Apologies","a":[]},{"t":"About a Girl","a":[]}]'::jsonb, '{"t":"Smells Like Teen Spirit","a":[]}'::jsonb, 'media'),
  ('c032', 'Músicas da Madonna', 'cantarolar', '[{"t":"Vogue","a":[]},{"t":"Material Girl","a":[]},{"t":"La Isla Bonita","a":[]},{"t":"Holiday","a":[]},{"t":"Like a Virgin","a":[]}]'::jsonb, '{"t":"Like a Prayer","a":[]}'::jsonb, 'media'),
  ('c033', 'Músicas da Britney Spears', 'cantarolar', '[{"t":"...Baby One More Time","a":[]},{"t":"Oops!... I Did It Again","a":[]},{"t":"Gimme More","a":[]},{"t":"Stronger","a":[]},{"t":"Womanizer","a":[]}]'::jsonb, '{"t":"Toxic","a":[]}'::jsonb, 'media'),
  ('c034', 'Músicas do Bruno Mars', 'cantarolar', '[{"t":"Just the Way You Are","a":[]},{"t":"Grenade","a":[]},{"t":"Locked Out of Heaven","a":[]},{"t":"The Lazy Song","a":[]},{"t":"When I Was Your Man","a":[]}]'::jsonb, '{"t":"Uptown Funk","a":[]}'::jsonb, 'facil'),
  ('c035', 'Músicas do Ed Sheeran', 'cantarolar', '[{"t":"Perfect","a":[]},{"t":"Thinking Out Loud","a":[]},{"t":"Photograph","a":[]},{"t":"Castle on the Hill","a":[]},{"t":"Bad Habits","a":[]}]'::jsonb, '{"t":"Shape of You","a":[]}'::jsonb, 'facil'),
  ('c036', 'Músicas da Taylor Swift', 'cantarolar', '[{"t":"Blank Space","a":[]},{"t":"Love Story","a":[]},{"t":"Anti-Hero","a":[]},{"t":"Bad Blood","a":[]},{"t":"Cruel Summer","a":[]}]'::jsonb, '{"t":"Shake It Off","a":[]}'::jsonb, 'facil'),
  ('c037', 'Músicas da Adele', 'cantarolar', '[{"t":"Someone Like You","a":[]},{"t":"Rolling in the Deep","a":[]},{"t":"Skyfall","a":[]},{"t":"Easy on Me","a":[]},{"t":"Set Fire to the Rain","a":[]}]'::jsonb, '{"t":"Hello","a":[]}'::jsonb, 'facil'),
  ('c038', 'Músicas que animam qualquer festa', 'cantarolar', '[{"t":"Ai Se Eu Te Pego","a":[]},{"t":"Macarena","a":[]},{"t":"Lepo Lepo","a":[]},{"t":"Aquarela","a":[]},{"t":"Evidências","a":[]}]'::jsonb, '{"t":"Parabéns pra Você","a":[]}'::jsonb, 'facil'),
  ('c039', 'Rock brasileiro dos anos 80', 'cantarolar', '[{"t":"Bete Balanço","a":[]},{"t":"Óculos","a":[]},{"t":"Pro Dia Nascer Feliz","a":[]},{"t":"Selvagem","a":[]},{"t":"Tempo Perdido","a":[]}]'::jsonb, '{"t":"Inútil","a":[]}'::jsonb, 'media'),
  ('c040', 'Samba clássico', 'cantarolar', '[{"t":"Mas que Nada","a":[]},{"t":"Deixa a Vida Me Levar","a":[]},{"t":"Trem das Onze","a":[]},{"t":"Alvorada","a":[]},{"t":"Não Deixe o Samba Morrer","a":[]}]'::jsonb, '{"t":"Aquarela do Brasil","a":[]}'::jsonb, 'media'),
  ('c041', 'Músicas de trilha de filme', 'cantarolar', '[{"t":"Eye of the Tiger","a":[]},{"t":"I Will Always Love You","a":[]},{"t":"Gonna Fly Now","a":[]},{"t":"Circle of Life","a":[]},{"t":"Shallow","a":[]}]'::jsonb, '{"t":"My Heart Will Go On","a":[]}'::jsonb, 'media'),
  ('c042', 'Hits dos anos 80', 'cantarolar', '[{"t":"Africa","a":[]},{"t":"Girls Just Want to Have Fun","a":[]},{"t":"Livin'' on a Prayer","a":[]},{"t":"Sweet Child o'' Mine","a":[]},{"t":"Billie Jean","a":[]}]'::jsonb, '{"t":"Take On Me","a":[]}'::jsonb, 'media'),
  ('c043', 'Músicas da Marisa Monte', 'cantarolar', '[{"t":"Amor I Love You","a":[]},{"t":"Beija Eu","a":[]},{"t":"Ainda Bem","a":[]},{"t":"Segue o Seco","a":[]},{"t":"Bem Que Se Quis","a":[]}]'::jsonb, '{"t":"Ainda Lembro","a":[]}'::jsonb, 'dificil'),
  ('c044', 'Hinos e marchas', 'cantarolar', '[{"t":"Hino da Independência","a":[]},{"t":"Marcha Soldado","a":[]},{"t":"Ode à Alegria","a":[]},{"t":"Marcha Nupcial","a":[]},{"t":"Marcha Fúnebre","a":[]}]'::jsonb, '{"t":"Hino Nacional Brasileiro","a":[]}'::jsonb, 'media'),
  ('c045', 'Músicas com bicho', 'cantarolar', '[{"t":"Baby Shark","a":[]},{"t":"Eye of the Tiger","a":[]},{"t":"Atirei o Pau no Gato","a":[]},{"t":"Sapo Cururu","a":[]},{"t":"O Sapo Não Lava o Pé","a":[]}]'::jsonb, '{"t":"Boi da Cara Preta","a":[]}'::jsonb, 'facil'),
  ('c046', 'Rap internacional', 'cantarolar', '[{"t":"In da Club","a":[]},{"t":"Empire State of Mind","a":[]},{"t":"Gangsta''s Paradise","a":[]},{"t":"Stan","a":[]},{"t":"The Real Slim Shady","a":[]}]'::jsonb, '{"t":"Lose Yourself","a":[]}'::jsonb, 'media'),
  ('c047', 'Músicas da Pitty', 'cantarolar', '[{"t":"Admirável Chip Novo","a":[]},{"t":"Na Minha Pele","a":[]},{"t":"Me Adora","a":[]},{"t":"Equalize","a":[]},{"t":"Na Sua Estante","a":[]}]'::jsonb, '{"t":"Máscara","a":[]}'::jsonb, 'media'),
  ('c048', 'Músicas do Bob Marley', 'cantarolar', '[{"t":"Three Little Birds","a":[]},{"t":"No Woman No Cry","a":[]},{"t":"Redemption Song","a":[]},{"t":"Is This Love","a":[]},{"t":"Could You Be Loved","a":[]}]'::jsonb, '{"t":"One Love","a":[]}'::jsonb, 'media'),
  ('c049', 'Músicas do Frank Sinatra', 'cantarolar', '[{"t":"New York New York","a":[]},{"t":"Fly Me to the Moon","a":[]},{"t":"Strangers in the Night","a":[]},{"t":"Come Fly with Me","a":[]},{"t":"The Way You Look Tonight","a":[]}]'::jsonb, '{"t":"My Way","a":[]}'::jsonb, 'media'),
  ('c050', 'Músicas do Jota Quest', 'cantarolar', '[{"t":"Fácil","a":[]},{"t":"Do Seu Lado","a":[]},{"t":"Encontrar Alguém","a":[]},{"t":"Oxigênio","a":[]},{"t":"Só Hoje","a":[]}]'::jsonb, '{"t":"Dias Melhores","a":[]}'::jsonb, 'media')
on conflict (id) do update
  set tema = excluded.tema, modalidade = excluded.modalidade, respostas = excluded.respostas,
      proibida = excluded.proibida, dificuldade = excluded.dificuldade, ativo = true;

-- ------------------------------------------------------------------ Agentes Secretos entra no ranking
alter table historico_partidas drop constraint if exists historico_partidas_jogo_check;
alter table historico_partidas add constraint historico_partidas_jogo_check
  check (jogo in ('manada', 'themind', 'pdf', 'respostas', 'hint', 'palpite', 'impostor', 'mimica', 'tabu', 'nota',
                  'quemsoueu', 'papelitos', 'resistencia', 'draft', 'kart', 'party', 'mentira', 'agentes'));
alter table partidas_locais drop constraint if exists partidas_locais_jogo_check;
alter table partidas_locais add constraint partidas_locais_jogo_check
  check (jogo in ('kart', 'party', 'mentira', 'agentes'));

commit;
