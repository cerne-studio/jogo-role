import test from 'node:test';
import assert from 'node:assert/strict';
import { novaPartida, aplicar, sortearPonderado, CATEGORIAS_BONUS } from './motor.js';
import { classificar } from './ranking.js';
import { decidirBot, visaoBot } from './bot.js';
import { validarTabuleiro } from './tabuleiro.js';
import { tabuleiros } from '../dados/tabuleiros.js';
import { NUMEROS } from '../dados/numeros.js';

const novo = (semente = 1, jogadores = [{}, {}, {}, {}]) => novaPartida({ tabuleiroId: 'santos', jogadores, rodadas: 7, semente });
const resultado = (e, posicoes) => {
  const a = { tipo: 'resultado', decisaoId: e.decisao.id };
  const r = aplicar(e, { ...a, posicoes: posicoes ?? Object.fromEntries(e.ordem.map((id, i) => [id, i + 1])) });
  return r.estado === e ? aplicar(e, { ...a, timeVencedor: null }) : r;
};
const escolher = (e, opcao) => aplicar(e, { tipo: 'escolher', jogador: e.decisao.jogador, decisaoId: e.decisao.id, opcao });

const daRodada = e => e.decisao.tipo === 'minigame' && !['ordem', 'duelo'].includes(e.decisao.dados.proposito);
// Estado na decisão de minigame da última rodada, com stats definidos à mão.
function final(semente, preparar) {
  let e = novo(semente);
  for (let i = 0; !daRodada(e) && i < 500; i++) e = aplicar(e, decidirBot(visaoBot(e))).estado;
  assert.ok(daRodada(e));
  const x = structuredClone(e);
  x.rodada = x.rodadas;
  for (const j of Object.values(x.jogadores)) { j.moedas = 0; j.trofeus = 0; j.trofeusBonus = 0; j.stats = { minigames: 0, casas: 0, eventos: 0 }; }
  preparar?.(x);
  return x;
}
const fim = e => resultado(e).estado;
const bonus = e => Object.values(e.jogadores).map(j => j.trofeusBonus);

const zerado = { minigames: 0, casas: 0, eventos: 0, ganhas: 0, perdidas: 0, itens: 0, duelos: 0, vices: 0 };

test('bônus distintos, empate paga todos', () => {
  const cheio = Object.fromEntries(CATEGORIAS_BONUS.map(c => [c, 50]));
  // Empate de times paga igual para todos, então ninguém se destaca em categoria nenhuma.
  const x = final(3, x => { for (const j of Object.values(x.jogadores)) j.stats = { ...cheio }; });
  x.decisao.dados = { formato: 'times', proposito: 'rodada', participantes: x.ordem, times: [x.ordem.slice(0, 2), x.ordem.slice(2)] };
  const e = aplicar(x, { tipo: 'resultado', decisaoId: x.decisao.id, timeVencedor: null }).estado, n = NUMEROS.bonusFinais;
  assert.equal(e.fase, 'fim');
  assert.equal(new Set(e.resultadoFinal.bonus.map(b => b.categoria)).size, n);
  assert.deepEqual(bonus(e), [n, n, n, n]);
  assert.deepEqual(e.resultadoFinal.vencedores, e.ordem);
  assert.deepEqual(e.resultadoFinal.ranking.map(l => l.posicao), [1, 1, 1, 1]);
});

test('um jogador leva todos os bônus e vira o placar', () => {
  const x = final(3, x => {
    const [a, b] = x.ordem;
    x.jogadores[a].stats = Object.fromEntries(CATEGORIAS_BONUS.map(c => [c, 90]));
    x.jogadores[b].trofeus = 1;
  });
  const e = fim(x);
  const a = e.jogadores[x.ordem[0]];
  assert.equal(a.trofeusBonus, NUMEROS.bonusFinais);
  assert.deepEqual(e.resultadoFinal.vencedores, [a.id]);
  assert.equal(e.resultadoFinal.ranking[0].trofeus, NUMEROS.bonusFinais);
});

test('categoria zerada não é sorteada; semente repete o sorteio', () => {
  for (let s = 1; s <= 12; s++) {
    const x = final(s, x => { for (const j of Object.values(x.jogadores)) j.stats = { ...zerado }; x.jogadores[x.ordem[1]].stats.duelos = 1; });
    x.decisao.dados = { formato: 'times', proposito: 'rodada', participantes: x.ordem, times: [x.ordem.slice(0, 2), x.ordem.slice(2)] };
    const r = () => aplicar(x, { tipo: 'resultado', decisaoId: x.decisao.id, timeVencedor: null }).estado;
    // Só o duelo e as moedas do último minigame pontuaram.
    assert.deepEqual(r().resultadoFinal.bonus.map(b => b.categoria).sort(), ['duelos', 'ganhas']);
    assert.deepEqual(r().resultadoFinal, r().resultadoFinal);
  }
});

test('com tudo pontuado sai no máximo um bônus de habilidade', () => {
  for (let s = 1; s <= 12; s++) {
    const e = fim(final(s, x => { for (const j of Object.values(x.jogadores)) j.stats = Object.fromEntries(CATEGORIAS_BONUS.map(c => [c, 50])); }));
    const cats = e.resultadoFinal.bonus.map(b => b.categoria);
    assert.equal(cats.length, NUMEROS.bonusFinais);
    assert.equal(cats.filter(c => ['minigames', 'ganhas', 'duelos', 'vices'].includes(c)).length, 1);
  }
});

test('partida salva com contadores antigos termina sem NaN', () => {
  const e = fim(final(3));
  for (const j of Object.values(e.jogadores)) assert.ok(Object.values(j.stats).every(Number.isFinite) && Number.isFinite(j.trofeusBonus));
  for (const b of e.resultadoFinal.bonus) assert.ok(b.valor > 0 && b.vencedores.length);
});

test('ranking divide a posição no empate e pula a seguinte', () => {
  const linha = (id, trofeus, trofeusBonus, moedas, minigames) => [id, { trofeus, trofeusBonus, moedas, stats: { minigames } }];
  const estado = { ordem: ['a', 'b', 'c', 'd'], jogadores: Object.fromEntries([linha('a', 1, 0, 5, 0), linha('b', 1, 1, 3, 2), linha('c', 2, 0, 3, 2), linha('d', 1, 0, 9, 0)]) };
  assert.deepEqual(classificar(estado).map(l => [l.jogador, l.posicao]), [['b', 1], ['c', 1], ['d', 3], ['a', 4]]);
  delete estado.jogadores.a.stats;
  assert.equal(classificar(estado)[3].jogador, 'a');
});

test('duelo conta vitória, ganho e perda uma vez; compra não vira azar', () => {
  const x = final(3, x => { for (const j of Object.values(x.jogadores)) j.moedas = 10; }), [a, b] = x.ordem;
  x.vez = 0;
  x.decisao = { id: x.decisao.id, tipo: 'duelo', jogador: a, opcoes: [{ id: 'sair' }, { id: `${b}:3` }], dados: {} };
  const aposta = escolher(x, `${b}:3`).estado;
  const r = aplicar(aposta, { tipo: 'resultado', decisaoId: aposta.decisao.id, posicoes: { [a]: 2, [b]: 1 } }).estado;
  assert.deepEqual([r.jogadores[b].stats.duelos, r.jogadores[b].stats.ganhas, r.jogadores[b].stats.perdidas ?? 0], [1, 3, 0]);
  assert.deepEqual([r.jogadores[a].stats.duelos ?? 0, r.jogadores[a].stats.ganhas ?? 0, r.jogadores[a].stats.perdidas], [0, 0, 3]);
  const y = structuredClone(x), item = NUMEROS.itens[0]; y.jogadores[a].moedas = 99;
  y.decisao = { id: x.decisao.id, tipo: 'loja', jogador: a, opcoes: [{ id: 'sair' }, { id: item }], dados: {} };
  assert.equal(escolher(y, item).estado.jogadores[a].stats.perdidas ?? 0, 0);
});

test('sorteio ponderado aceita fração e recusa pesos inválidos', () => {
  const e = { rng: novo(1).rng };
  const vistos = new Set();
  for (let i = 0; i < 200; i++) vistos.add(sortearPonderado(e, [0.5, 0, 0.25]));
  assert.deepEqual([...vistos].sort(), ['0', '2']);
  assert.throws(() => sortearPonderado(e, [0, 0]));
  assert.throws(() => sortearPonderado(e, [-1, 2]));
  assert.throws(() => sortearPonderado(e, [NaN, 1]));
});

test('assentos: ids sem colisão, no mínimo 4, até 8', () => {
  assert.equal(new Set(novo(1, [{ id: 'j2' }, {}]).ordem).size, 4);
  assert.equal(novo(1, [{}, {}]).ordem.length, 4);
  assert.equal(novo(1, Array.from({ length: 8 }, () => ({}))).ordem.length, 8);
  assert.throws(() => novo(1, Array.from({ length: 9 }, () => ({}))));
});

test('validador usa os números recebidos', () => {
  assert.deepEqual(validarTabuleiro(tabuleiros.santos), []);
  assert.notDeepEqual(validarTabuleiro(tabuleiros.santos, { ...NUMEROS, distanciaTrofeu: 999 }), []);
});

test('bot: não compra passe sem dinheiro para o troféu nem guarda-sol repetido', () => {
  let e = novo(1);
  for (let i = 0; e.decisao.tipo !== 'turno' && i < 50; i++) e = resultado(e).estado;
  const base = visaoBot(e);
  const loja = { tipo: 'loja', jogador: e.decisao.jogador, id: 'x', opcoes: [{ id: 'sair' }, ...['passeBonde', 'guardaSol'].map(id => ({ id, preco: NUMEROS.precos[id] }))], dados: {} };
  for (let s = 0; s < 50; s++) {
    const v = structuredClone(base);
    v.rng = s;
    const j = v.jogadores[loja.jogador];
    j.moedas = NUMEROS.precos.passeBonde; j.guardaSol = true;
    v.decisao = loja;
    const op = decidirBot(v).opcao;
    assert.equal(op, 'sair');
  }
});

test('mensagem velha ou torta não muda o estado', () => {
  const e = novo(2);
  const d = e.decisao;
  for (const a of [null, {}, { tipo: 'escolher', jogador: 'x', decisaoId: d.id, opcao: 'dado' }, { tipo: 'resultado', decisaoId: d.id + 99 }, { tipo: 'resultado', decisaoId: d.id, posicoes: { z: 1 } }, { tipo: 'controle', jogador: 'z', controle: 'bot' }])
    assert.equal(aplicar(e, a).estado, e);
});

function noTurno(semente = 1) {
  let e = novo(semente);
  for (let i = 0; e.decisao.tipo !== 'turno' && i < 50; i++) e = resultado(e).estado;
  assert.equal(e.decisao.tipo, 'turno');
  return structuredClone(e);
}
// Põe o jogador da vez a um passo de `destino`, com `restam` passos.
function rumo(destino, preparar, restam = 1, origem = 'dado') {
  const x = noTurno();
  const id = x.decisao.jogador, j = x.jogadores[id];
  x.movimento = { jogador: id, restam, origem, comprouTrofeu: false, comprouLoja: false };
  x.decisao = { id: x.decisao.id, tipo: 'caminho', jogador: id, opcoes: [{ id: destino, casa: destino }], dados: {} };
  x.trofeuCasa = '30';
  preparar?.(x, j);
  return { id, ...escolher(x, destino) };
}
const casas = Object.values(tabuleiros.santos.casas);
const doTipo = t => casas.find(c => c.tipo === t).id;
const antes = alvo => casas.find(c => c.saidas.length === 1 && c.saidas[0] === alvo).id;
function comPesos(pesos, f) {
  const originais = NUMEROS.pesosEvento;
  NUMEROS.pesosEvento = Array.isArray(originais) ? originais.map(o => ({ ...o, peso: pesos[o.id] ?? 0 })) : pesos;
  try { return f(); } finally { NUMEROS.pesosEvento = originais; }
}

test('troféu: compra ao passar, no máximo um por turno', () => {
  const passa = rumo('5', (x, j) => { x.trofeuCasa = '5'; j.moedas = 50; }, 3);
  assert.equal(passa.estado.decisao.tipo, 'trofeu');
  const segundo = rumo('5', (x, j) => { x.trofeuCasa = '5'; j.moedas = 50; x.movimento.comprouTrofeu = true; }, 1, 'bonde');
  assert.notEqual(segundo.estado.decisao?.tipo, 'trofeu');
});

test('guarda-sol sem moedas não é gasto', () => {
  const perde = doTipo('perde');
  const sem = rumo(perde, (x, j) => { j.moedas = 0; j.guardaSol = true; });
  assert.equal(sem.estado.jogadores[sem.id].guardaSol, true);
  const com = rumo(perde, (x, j) => { j.moedas = 9; j.guardaSol = true; });
  assert.equal(com.estado.jogadores[com.id].guardaSol, false);
  assert.equal(com.estado.jogadores[com.id].moedas, 9);
});

test('loja: só abre com o que comprar e uma vez por movimento', () => {
  const loja = doTipo('loja');
  assert.notEqual(rumo(antes(loja), (x, j) => { j.moedas = 0; }, 3).estado.decisao?.tipo, 'loja');
  const r = rumo(antes(loja), (x, j) => { j.moedas = 50; }, 3, 'bonde');
  assert.equal(r.estado.decisao.tipo, 'loja');
  const s = escolher(r.estado, 'sair').estado;
  assert.notEqual(s.decisao?.tipo, 'loja');
});

test('evento bonde anda e conta casas percorridas', () => {
  const evento = doTipo('evento');
  const r = comPesos({ bonde: 1, mare: 0, turistas: 0 }, () => rumo(evento, (x, j) => { j.moedas = 0; }));
  assert.ok(r.estado.jogadores[r.id].stats.casas >= 1 + NUMEROS.bondePassos);
});

test('empate em 2 contra 2 paga todos', () => {
  const x = noTurno();
  const [a, b, c, d] = x.ordem;
  x.decisao = { id: x.decisao.id, tipo: 'minigame', jogador: null, opcoes: [{ id: 'resultado' }], dados: { formato: 'times', proposito: 'rodada', participantes: x.ordem, times: [[a, b], [c, d]] } };
  const e = aplicar(x, { tipo: 'resultado', decisaoId: x.decisao.id, timeVencedor: null }).estado;
  for (const id of x.ordem) assert.equal(e.jogadores[id].moedas, x.jogadores[id].moedas + NUMEROS.premioTimesEmpate);
});

test('guarda-sol usado no turno gera evento; bot usa itens com critério', () => {
  const x = noTurno();
  const j = x.jogadores[x.decisao.jogador];
  j.itens = ['guardaSol'];
  x.decisao.opcoes = [{ id: 'dado' }, { id: 'guardaSol' }];
  assert.ok(escolher(x, 'guardaSol').eventos.some(ev => JSON.stringify(ev).includes('guardaSol')));
  const passe = moedas => { const v = visaoBot(x); v.trofeuCasa = '30'; v.jogadores[j.id].casa = '0'; v.jogadores[j.id].moedas = moedas; v.jogadores[j.id].guardaSol = false; v.decisao.opcoes = [{ id: 'dado' }, { id: 'passeBonde' }]; return decidirBot(v).opcao; };
  assert.equal(passe(50), 'passeBonde');
  assert.equal(passe(0), 'dado');
});

test('fuzz: empates em posições e ações inválidas no meio da partida', { timeout: 60000 }, () => {
  for (let s = 0; s < 200; s++) {
    let e = novo(s + 1000);
    let passos = 0;
    while (e.fase !== 'fim') {
      assert.ok(++passos < 2000);
      const d = e.decisao;
      if (passos % 9 === 0) {
        for (const a of [{ tipo: 'escolher', jogador: d.jogador, decisaoId: d.id - 1, opcao: 'dado' }, { tipo: 'escolher', jogador: d.jogador, decisaoId: d.id, opcao: 'inexistente' }, { tipo: 'resultado', decisaoId: d.id, posicoes: {} }])
          assert.equal(aplicar(e, a).estado, e);
      }
      let acao;
      if (d.tipo === 'minigame' && d.dados.formato !== 'times') {
        const ids = d.dados.participantes, notas = ids.map((_, i) => (s + passos * 7 + i * i) % 3);
        const posicoes = Object.fromEntries(ids.map((id, i) => [id, 1 + notas.filter(n => n < notas[i]).length]));
        acao = { tipo: 'resultado', decisaoId: d.id, posicoes };
      } else if (d.tipo === 'minigame') acao = { tipo: 'resultado', decisaoId: d.id, timeVencedor: [0, 1, null][(s + passos) % 3] };
      else acao = { tipo: 'escolher', jogador: d.jogador, decisaoId: d.id, opcao: d.opcoes[(s + passos) % d.opcoes.length].id };
      const proximo = aplicar(e, acao).estado;
      assert.equal(aplicar(proximo, acao).estado, proximo); // ação já consumida
      assert.notEqual(proximo, e);
      e = proximo;
      for (const j of Object.values(e.jogadores)) assert.ok(j.moedas >= 0 && j.itens.length <= NUMEROS.maoMaxima);
    }
    assert.equal(e.resultadoFinal.bonus.length, NUMEROS.bonusFinais);
  }
});

const comBoard = (mudar, fn) => {
  const original = tabuleiros.santos, copia = structuredClone(original);
  mudar(copia); tabuleiros.santos = copia;
  try { return fn(copia); } finally { tabuleiros.santos = original; }
};

test('partida começa na casa do tipo largada, seja qual for o id', () => {
  comBoard(t => {
    for (const c of t.casas) { if (c.id === '0') c.id = 'inicio'; c.saidas = c.saidas.map(x => x === '0' ? 'inicio' : x); }
  }, () => assert.ok(Object.values(novo().jogadores).every(j => j.casa === 'inicio')));
});

test('validador recusa id de casa repetido', () => {
  const t = structuredClone(tabuleiros.santos);
  t.casas.push(structuredClone(t.casas[1]));
  assert.ok(validarTabuleiro(t).includes('id de casa repetida'));
});

test('loja na primeira casa depois da bifurcação abre', () => {
  const mapa = Object.fromEntries(tabuleiros.santos.casas.map(c => [c.id, c]));
  const fork = tabuleiros.santos.casas.find(c => c.saidas.length > 1), destino = fork.saidas[0];
  comBoard(t => { t.casas.find(c => c.id === destino).tipo = 'loja'; }, () => {
    let e = novo(3);
    for (let i = 0; e.decisao.tipo !== 'turno' && i < 50; i++) e = aplicar(e, decidirBot(visaoBot(e))).estado;
    const x = structuredClone(e), j = x.jogadores[x.decisao.jogador];
    j.moedas = 99; j.itens = [];
    x.movimento = { jogador: j.id, restam: 3, origem: 'dado', comprouTrofeu: true, comprouLoja: false };
    j.casa = fork.id;
    x.decisao = { id: x.decisao.id, tipo: 'caminho', jogador: j.id, opcoes: mapa[fork.id].saidas.map(id => ({ id, casa: id })), dados: {} };
    const r = escolher(x, destino).estado;
    assert.equal(r.decisao.tipo, 'loja');
    assert.equal(r.jogadores[j.id].casa, destino);
  });
});
