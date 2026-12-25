import { NUMEROS } from '../dados/numeros.js'
import { hashSalgado } from './rng.js'
import { distancia } from './tabuleiro.js'
import { tabuleiros } from '../dados/tabuleiros.js'

// A visão é deliberadamente pública: sem semente nem estado do RNG.
export function visaoBot(estado) { const { rng, semente, ...visao } = estado; return JSON.parse(JSON.stringify(visao)) }
export function decidirBot(visao, aleatorio = null) {
  const d=visao.decisao; if(!d) return null; const r=aleatorio || ((sal, n=2) => hashSalgado(0, `${d.id}:${sal}`) % n)
  if(d.tipo==='minigame') {
    const participantes=d.dados.participantes, posicoes={}; const ordem=[...participantes].sort((a,b) => ((visao.jogadores[b].habilidade||0) * 100 + r(`todos:${b}`,100))-((visao.jogadores[a].habilidade||0) * 100 + r(`todos:${a}`,100))); ordem.forEach((id,i)=>posicoes[id]=i+1)
    if(d.dados.formato==='times') { const pontos=d.dados.times.map((time,i)=>time.reduce((n,id)=>n+(visao.jogadores[id].habilidade||0)*100+r(`time:${i}:${id}`,100),0)); return { tipo:'resultado', decisaoId:d.id, timeVencedor:pontos[0]===pontos[1]?null:(pontos[0]>pontos[1]?0:1) } }
    return { tipo:'resultado', decisaoId:d.id, posicoes }
  }
  const op=d.opcoes
  if(d.tipo==='trofeu') return {tipo:'escolher',jogador:d.jogador,decisaoId:d.id,opcao:'comprar'}
  if(d.tipo==='caminho') { const t=tabuleiros[visao.tabuleiroId]; const alvo=visao.trofeuCasa; const o=[...op].sort((a,b)=>distancia(t,a.id,alvo)-distancia(t,b.id,alvo))[0]; return {tipo:'escolher',jogador:d.jogador,decisaoId:d.id,opcao:o.id} }
  if(d.tipo==='loja') { const j=visao.jogadores[d.jogador], perto=distancia(tabuleiros[visao.tabuleiroId],j.casa,visao.trofeuCasa)<=NUMEROS.dadoMax, reserva=(perto?NUMEROS.custoTrofeu:0)+NUMEROS.reservaBot, serve=o=>o.id==='passeBonde'?j.moedas-o.preco>=NUMEROS.custoTrofeu:o.id!=='guardaSol'||!(j.guardaSol||j.itens.includes('guardaSol')), compra=op.filter(o=>o.id!=='sair'&&j.moedas-o.preco>=reserva&&serve(o)).sort((a,b)=>(a.id==='guardaSol')-(b.id==='guardaSol')||a.preco-b.preco)[0]; return {tipo:'escolher',jogador:d.jogador,decisaoId:d.id,opcao:(compra||op.find(o=>o.id==='sair')||op[0]).id} }
  if(d.tipo==='duelo') { const lider=[...visao.ordem].sort((a,b)=>visao.jogadores[b].trofeus-visao.jogadores[a].trofeus||visao.jogadores[b].moedas-visao.jogadores[a].moedas)[0]; const ataque=op.filter(o=>o.rival===lider).sort((a,b)=>a.aposta-b.aposta)[0]; return {tipo:'escolher',jogador:d.jogador,decisaoId:d.id,opcao:(ataque||op[0]).id} }
  const j=visao.jogadores[d.jogador], alvo=visao.trofeuCasa, dist=distancia(tabuleiros[visao.tabuleiroId],j.casa,alvo), longe=dist>NUMEROS.passeAntesTrofeu
  const lider=[...visao.ordem].sort((a,b)=>visao.jogadores[b].trofeus-visao.jogadores[a].trofeus||visao.jogadores[b].moedas-visao.jogadores[a].moedas)[0]
  const mao=op.find(o=>o.id===`maoLeve:${lider}`), passe=op.find(o=>o.id==='passeBonde'), duplo=op.find(o=>o.id==='dadoDuplo')
  const guarda=op.find(o=>o.id==='guardaSol'), passeVale=passe&&dist>NUMEROS.dadoMax&&j.moedas>=NUMEROS.custoTrofeu
  const opcao=mao?.id || (passeVale?'passeBonde':null) || (duplo&&longe?'dadoDuplo':null) || (guarda&&j.moedas>0?'guardaSol':null) || (op.find(o=>o.id==='dado')||op[0]).id
  return {tipo:'escolher',jogador:d.jogador,decisaoId:d.id,opcao}
}
