import { novaPartida, aplicar } from './motor.js'
import { decidirBot, visaoBot } from './bot.js'
import { hashSalgado } from './rng.js'
import { NUMEROS } from '../dados/numeros.js'

function acaoSimulada(e, habilidades) { const v=visaoBot(e); Object.keys(v.jogadores).forEach((id,i)=>{ v.jogadores[id].habilidade=habilidades[i] }); return decidirBot(v, (sal,n) => hashSalgado(e.semente, `${e.decisao.id}:${sal}`) % n) }
function duracao(e) { const d=e.decisao; if(!d) return 0; if(d.tipo==='minigame') return d.dados.proposito==='ordem'?NUMEROS.segundos.abertura:d.dados.proposito==='duelo'?NUMEROS.segundos.duelo:NUMEROS.segundos.minigame; if(d.tipo==='turno') return NUMEROS.segundos.turno; if(d.tipo==='caminho') return NUMEROS.segundos.escolha; return NUMEROS.segundos.escolha }
export function simularPartida({ semente, rodadas=10, habilidades=[.5,.5,.5,.5], tabuleiroId='santos' } = {}) {
  let estado=novaPartida({semente,rodadas,tabuleiroId,jogadores:habilidades.map((_,i)=>({id:`j${i+1}`,nome:`Jogador ${i+1}`}))}), passos=0, eventos=[], segundos=0
  let liderNaMetade=[]; const corte=rodadas===7?5:6
  while(estado.fase!=='fim' && passos++ < 2000) { segundos+=duracao(estado); const r=aplicar(estado,acaoSimulada(estado,habilidades)); estado=r.estado; eventos.push(...r.eventos); segundos+=r.eventos.filter(x=>x.tipo==='passo').length*NUMEROS.segundos.passo+(r.eventos.filter(x=>['item','sorteio','duelo','semMoedas'].includes(x.tipo)||(['moedas','protegido'].includes(x.tipo)&&x.motivo==='casa')).length)*NUMEROS.segundos.efeito+r.eventos.filter(x=>x.tipo==='dado').length*NUMEROS.segundos.dado; if(!liderNaMetade.length && estado.rodada===corte) { const maior=Math.max(...estado.ordem.map(id=>estado.jogadores[id].trofeus*10000+estado.jogadores[id].moedas)); liderNaMetade=estado.ordem.filter(id=>estado.jogadores[id].trofeus*10000+estado.jogadores[id].moedas===maior) } }
  if(passos>=2000) throw new Error('simulação não terminou')
  segundos+=NUMEROS.segundos.final; return { estado, eventos, passos, segundos, liderNaMetade, trofeus: Object.values(estado.jogadores).reduce((n,j)=>n+j.trofeus,0) }
}
export function simularCenario({ partidas=10000, rodadas=10, forte=false, tabuleiroId='santos', mesa=4 }={}) {
  const wins=Array(mesa).fill(0), winsOrdem=Array(mesa).fill(0), trofeus=[]; let sem=0, segundos=0, liderVenceu=0, lideres=0, forteVenceu=0
  for(let s=1;s<=partidas;s++) { const posForte=forte?(s-1)%mesa:-1, habilidades=Array(mesa).fill(.5); if(forte) habilidades[posForte]=.8; const r=simularPartida({semente:s,rodadas,habilidades,tabuleiroId}), vencedores=r.estado.resultadoFinal.vencedores, parte=1/vencedores.length; trofeus.push(r.trofeus); if(!r.trofeus) sem++; vencedores.forEach(id=>{ wins[Number(id.slice(1))-1]+=parte; winsOrdem[r.estado.ordem.indexOf(id)]+=parte }); r.liderNaMetade.forEach(id=>{ lideres++; if(vencedores.includes(id)) liderVenceu+=parte }); if(forte && vencedores.includes(`j${posForte+1}`)) forteVenceu+=parte; segundos+=r.segundos }
  return { partidas, vitoriasPorId:wins.map(x=>x/partidas*100), vitoriasPorOrdem:winsOrdem.map(x=>x/partidas*100), trofeus:trofeus.reduce((a,b)=>a+b,0)/partidas, semTrofeu:sem/partidas*100, liderNaMetade:lideres?liderVenceu/lideres*100:0, vitoriaForte:forte?forteVenceu/partidas*100:null, minutos:segundos/60/partidas }
}
