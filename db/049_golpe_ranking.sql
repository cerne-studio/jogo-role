-- Golpe entra no ranking. Rodar depois do 047.
begin;
alter table historico_partidas drop constraint if exists historico_partidas_jogo_check;
alter table historico_partidas add constraint historico_partidas_jogo_check
  check (jogo in ('manada', 'themind', 'pdf', 'respostas', 'hint', 'palpite', 'impostor', 'mimica', 'tabu', 'nota',
                  'quemsoueu', 'papelitos', 'resistencia', 'draft', 'kart', 'party', 'mentira', 'agentes', 'golpe'));
alter table partidas_locais drop constraint if exists partidas_locais_jogo_check;
alter table partidas_locais add constraint partidas_locais_jogo_check
  check (jogo in ('kart', 'party', 'mentira', 'agentes', 'golpe'));
commit;
