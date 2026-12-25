import test from 'node:test'
import assert from 'node:assert/strict'
import { novaPartida, aplicar } from './motor.js'
import { decidirBot, visaoBot } from './bot.js'
import { sortear } from './rng.js'
import { criarRng } from '../../kart/motor/corrida.js'
import { tabuleiros } from '../dados/tabuleiros.js'
import { validarTabuleiro } from './tabuleiro.js'

const congelar = o => { Object.freeze(o); Object.values(o).filter(v=>v&&typeof v==='object'&&!Object.isFrozen(v)).forEach(congelar); return o }
function jogar(semente=7) { let e=novaPartida({semente}); let limite=0; while(e.fase!=='fim'&&limite++<1000) { const a=decidirBot(visaoBot(e), (_,n)=>1%n); const r=aplicar(e,a); e=r.estado } return e }
function resultadoLegal(d, deslocamento=0) { const ids=d.dados.participantes; if(d.dados.formato==='times') return {tipo:'resultado',decisaoId:d.id,timeVencedor:[0,1,null][deslocamento%3]}; const p={}; ids.forEach((id,i)=>p[id]=((i+deslocamento)%ids.length)+1); return {tipo:'resultado',decisaoId:d.id,posicoes:p} }
function acaoLegal(e, n=0) { const d=e.decisao; return d.tipo==='minigame'?resultadoLegal(d,n):{tipo:'escolher',jogador:d.jogador,decisaoId:d.id,opcao:d.opcoes[n%d.opcoes.length].id} }
function turnoInicial(semente=1) { const e=novaPartida({semente}); return aplicar(e,resultadoLegal(e.decisao)).estado }
test('partida determinística e serializável em cada decisão', () => {
  const a=jogar(19), b=jogar(19); assert.deepEqual(a,b); assert.equal(a.fase,'fim')
  let e=novaPartida({semente:3}), n=0; while(e.fase!=='fim'&&n++<1000) { e=JSON.parse(JSON.stringify(e)); e=aplicar(e,decidirBot(visaoBot(e),(_,limite)=>0%limite)).estado } assert.equal(e.fase,'fim')
})
test('recusas preservam a mesma referência e entradas congeladas funcionam', () => {
  const e=congelar(novaPartida({semente:1})); const r=aplicar(e,{tipo:'escolher',jogador:'j1',decisaoId:'velha',opcao:'dado'}); assert.strictEqual(r.estado,e); assert.deepEqual(r.eventos,[])
  const c=aplicar(e,{tipo:'controle',jogador:'j1',controle:'humano'}); assert.notStrictEqual(c.estado,e); assert.equal(c.estado.jogadores.j1.controle,'humano')
})
test('invariantes do tabuleiro e RNG inteiro', () => {
  assert.deepEqual(validarTabuleiro(tabuleiros.santos),[]); const x=sortear(1,1,6), kart=criarRng(1)(); assert.equal(x.valor>=1&&x.valor<=6,true); assert.equal(Number.isInteger(x.rng),true); assert.equal(x.valor,1+Math.floor(kart*6))
})
test('moedas e mão permanecem em limites numa bateria curta', () => {
  for(let s=1;s<=80;s++) { const e=jogar(s); for(const j of Object.values(e.jogadores)) { assert.ok(j.moedas>=0); assert.ok(j.itens.length<=2) } }
})
test('rejeita ids perigosos, ações fora de fase e classificações impossíveis', () => {
  for(const id of ['__proto__','constructor','prototype','a:b']) assert.throws(()=>novaPartida({jogadores:[{id}]}))
  const abertura=novaPartida({semente:11}), escolha=aplicar(abertura,{tipo:'escolher',jogador:null,decisaoId:abertura.decisao.id,opcao:'resultado'}); assert.strictEqual(escolha.estado,abertura)
  const ruim=aplicar(abertura,{tipo:'resultado',decisaoId:abertura.decisao.id,posicoes:{j1:1,j2:1,j3:2,j4:3}}); assert.strictEqual(ruim.estado,abertura)
  const turno=turnoInicial(12), resultado=aplicar(turno,{tipo:'resultado',decisaoId:turno.decisao.id,posicoes:{}}); assert.strictEqual(resultado.estado,turno)
  const poluir=aplicar(turno,{tipo:'controle',jogador:'__proto__',controle:'humano'}); assert.strictEqual(poluir.estado,turno); assert.equal({}.controle,undefined)
})
test('mão leve não cria moedas através do guarda-sol e passe emite destino', () => {
  let e=turnoInicial(13); const j=e.jogadores[e.decisao.jogador], rival=e.ordem.find(id=>id!==j.id); j.itens=['maoLeve']; e.jogadores[rival].moedas=3; e.jogadores[rival].guardaSol=true; e.decisao.opcoes=[...e.decisao.opcoes,{id:`maoLeve:${rival}`}]; const antes=j.moedas
  let r=aplicar(e,{tipo:'escolher',jogador:j.id,decisaoId:e.decisao.id,opcao:`maoLeve:${rival}`}); assert.equal(r.estado.jogadores[j.id].moedas,antes); assert.equal(r.estado.jogadores[rival].moedas,3); assert.equal(r.estado.jogadores[rival].guardaSol,false)
  e=turnoInicial(14); const p=e.jogadores[e.decisao.jogador]; p.itens=['passeBonde']; e.trofeuCasa='20'; p.casa='0'; e.decisao.opcoes=[...e.decisao.opcoes,{id:'passeBonde'}]; r=aplicar(e,{tipo:'escolher',jogador:p.id,decisaoId:e.decisao.id,opcao:'passeBonde'}); assert.ok(r.eventos.some(x=>x.tipo==='passo'&&x.origem==='passe'))
})
test('fuzz legal de 2.000 partidas preserva invariantes a cada ação', { timeout: 120000 }, () => {
  for(let s=1;s<=2000;s++) { let e=novaPartida({semente:s,rodadas:s%2?7:10}), passos=0; while(e.fase!=='fim'&&passos++<1000) { const r=aplicar(e,acaoLegal(e,s+passos)); e=r.estado; assert.ok(Object.values(e.jogadores).every(j=>j.moedas>=0&&j.itens.length<=2)); assert.doesNotThrow(()=>JSON.stringify(e)); } assert.equal(e.fase,'fim') }
})
test('round-trip JSON mantém final e eventos idênticos ao percurso contínuo', () => {
  const executar=serializar => { let e=novaPartida({semente:91}), eventos=[], n=0; while(e.fase!=='fim'&&n++<1000) { if(serializar) e=JSON.parse(JSON.stringify(e)); const r=aplicar(e,acaoLegal(e,n)); e=r.estado; eventos.push(...r.eventos) } return {e,eventos} }
  assert.deepEqual(executar(false),executar(true))
})
