import { NUMEROS } from '../dados/numeros.js'
import { tabuleiros } from '../dados/tabuleiros.js'
import { classificar } from './ranking.js'
import { sortear } from './rng.js'
import { antesDe, distancia, porId, validarTabuleiro } from './tabuleiro.js'

const copiar = v => JSON.parse(JSON.stringify(v))
const escolha = (e, tipo, jogador, opcoes, dados = {}) => { e.decisao = { id: `d${e.proxDecisao++}`, tipo, jogador, opcoes, dados }; return e.decisao }
const add = (ev, tipo, jogador, extra = {}) => ev.push({ tipo, jogador, ...extra })
const tab = e => tabuleiros[e.tabuleiroId]
const casas = e => porId(tab(e))
const atual = e => e.jogadores[e.ordem[e.vez]]
const tem = (j, item) => j.itens.includes(item)
const tirar = (j, item) => { const i = j.itens.indexOf(item); if (i >= 0) j.itens.splice(i, 1) }
const ultimoTerco = e => e.rodada > e.rodadas - 3

function aleatorio(e, min, max) { const r = sortear(e.rng, min, max); e.rng = r.rng; return r.valor }
// Partida salva por versão antiga não tem todos os contadores.
const contar = (j, chave, n = 1) => { j.stats[chave] = (j.stats[chave] ?? 0) + n }
// Compra não é azar, e o duelo é contado pelo saldo final em resultadoMini.
const GANHOS = ['casa', 'turistas', 'maoLeve', 'minigame'], PERDAS = ['casa', 'mare', 'maoLeve']
function pagar(e, ev, id, delta, motivo) { const j = e.jogadores[id]; const real = Math.max(-j.moedas, delta); j.moedas += real; if (real > 0 && GANHOS.includes(motivo)) contar(j, 'ganhas', real); if (real < 0 && PERDAS.includes(motivo)) contar(j, 'perdidas', -real); if (real) add(ev, 'moedas', id, { delta: real, motivo }); return real }
function perder(e, ev, id, valor, motivo) { const j = e.jogadores[id]; if (j.guardaSol && valor > 0 && j.moedas > 0) { j.guardaSol = false; add(ev, 'protegido', id, { motivo }); return 0 } return pagar(e, ev, id, -valor, motivo) }
export function sortearPonderado(e, pesos) {
  const todos = Object.entries(pesos)
  if (todos.some(([, p]) => !Number.isFinite(p) || p < 0)) throw new Error('peso inválido')
  const itens = todos.filter(([, p]) => p > 0), total = itens.reduce((n, [, p]) => n + p, 0)
  if (!(total > 0)) throw new Error('sem peso positivo')
  let sorte = aleatorio(e, 0, 0x7fffffff) / 0x80000000 * total
  for (const [id, p] of itens) { sorte -= p; if (sorte < 0) return id }
  return itens[itens.length - 1][0]
}
function embaralhar(e, lista) { const l = [...lista]; for (let i = l.length - 1; i > 0; i--) { const k = aleatorio(e, 0, i); [l[i], l[k]] = [l[k], l[i]] } return l }
// Prêmio por colocação: a tabela cresce com a mesa.
export const premios = n => n > 4 ? NUMEROS.premiosMuitos.slice(0, n) : NUMEROS.premiosTodos
const compraveis = j => j.itens.length < NUMEROS.maoMaxima ? NUMEROS.itens.filter(i => j.moedas >= NUMEROS.precos[i]) : []
const abrirLoja = (e, j, dados) => escolha(e, 'loja', j.id, [{ id: 'sair' }, ...compraveis(j).map(i => ({ id: i, preco: NUMEROS.precos[i] }))], dados)
function opcoesTurno(e, j, permiteItem = true) {
  const o = [{ id: 'dado', nome: 'Jogar dado' }]
  if (!permiteItem) return o
  if (tem(j, 'dadoDuplo')) o.push({ id: 'dadoDuplo', nome: 'Dado duplo' })
  if (tem(j, 'passeBonde') && distancia(tab(e), j.casa, e.trofeuCasa) > NUMEROS.passeAntesTrofeu) o.push({ id: 'passeBonde', nome: 'Passe de bonde' })
  if (tem(j, 'maoLeve')) for (const r of e.ordem.filter(id => id !== j.id && e.jogadores[id].moedas > 0)) o.push({ id: `maoLeve:${r}`, nome: 'Mão leve', alvo: r })
  if (tem(j, 'guardaSol') && !j.guardaSol) o.push({ id: 'guardaSol', nome: 'Usar guarda-sol' })
  return o
}
function iniciarTurno(e, usouItem = false) { const j = atual(e); escolha(e, 'turno', j.id, opcoesTurno(e, j, !usouItem), { usouItem }); return e }
function trocarTrofeu(e, ev, comprador) {
  const op = tab(e).casas.filter(c => c.podeTrofeu && distancia(tab(e), comprador.casa, c.id) >= NUMEROS.distanciaTrofeu)
  if (!op.length) throw new Error('sem casa válida para o troféu')
  e.trofeuCasa = op[aleatorio(e, 0, op.length - 1)].id; add(ev, 'trofeuMudou', comprador.id, { casa: e.trofeuCasa })
}
function verificarTrofeu(e, ev, j) {
  if (j.casa === e.trofeuCasa && !e.movimento.comprouTrofeu && j.moedas >= NUMEROS.custoTrofeu) {
    return escolha(e, 'trofeu', j.id, [{ id: 'comprar', preco: NUMEROS.custoTrofeu }, { id: 'seguir' }], { casa: e.trofeuCasa })
  }
  return null
}
// Avança uma casa; devolve true se parou numa decisão (troféu ou loja).
function dar(e, ev, j, para) {
  const m = e.movimento, de = j.casa
  j.casa = para; m.restam--; contar(j, 'casas'); add(ev, 'passo', j.id, { de, para })
  if (verificarTrofeu(e, ev, j)) return true
  if (casas(e)[para].tipo === 'loja' && !m.comprouLoja && compraveis(j).length) { abrirLoja(e, j, { emMovimento: true }); return true }
  return false
}
function andar(e, ev) {
  const m = e.movimento, j = e.jogadores[m.jogador], mapa = casas(e)
  let guarda = 0
  while (m.restam > 0 && ++guarda <= NUMEROS.tetoPassos) {
    const saidas = mapa[j.casa].saidas
    if (saidas.length > 1) { escolha(e, 'caminho', j.id, saidas.map(id => ({ id, casa: id }))); return }
    if (dar(e, ev, j, saidas[0])) return
  }
  if (guarda > NUMEROS.tetoPassos) throw new Error('teto de passos excedido')
  const contexto={ comprouTrofeu:m.comprouTrofeu, comprouLoja:m.comprouLoja }; e.movimento = null; resolverCasa(e, ev, j, m.origem, contexto)
}
function iniciarMovimento(e, ev, j, restam, origem, contexto = {}) { e.movimento = { jogador: j.id, restam, origem, comprouTrofeu: !!contexto.comprouTrofeu, comprouLoja: !!contexto.comprouLoja }; andar(e, ev) }
function resolverCasa(e, ev, j, origem, contexto = {}) {
  const c = casas(e)[j.casa]
  if (origem === 'bonde' && c.tipo === 'evento') return encerrarTurno(e, ev)
  if (c.tipo === 'moeda') pagar(e, ev, j.id, ultimoTerco(e) ? NUMEROS.ganhoMoedaFinal : NUMEROS.ganhoMoeda, 'casa')
  if (c.tipo === 'perde' && !perder(e, ev, j.id, NUMEROS.perdaMoeda, 'casa') && !j.moedas) add(ev, 'semMoedas', j.id)
  if (c.tipo === 'item') {
    if (j.itens.length < NUMEROS.maoMaxima) { const item = sortearPonderado(e, NUMEROS.pesosItens); j.itens.push(item); add(ev, 'item', j.id, { item, motivo: 'casa' }) }
  }
  if (c.tipo === 'loja' && !contexto.comprouLoja && compraveis(j).length) return abrirLoja(e, j)
  if (c.tipo === 'evento') return eventoSantos(e, ev, j, contexto)
  if (c.tipo === 'duelo') return oferecerDuelo(e, ev, j)
  encerrarTurno(e, ev)
}
function eventoSantos(e, ev, j, contexto = {}) {
  const qual = sortearPonderado(e, NUMEROS.pesosEvento); contar(j, 'eventos'); add(ev, 'sorteio', j.id, { evento: qual, casa: j.casa })
  if (qual === 'mare') e.ordem.forEach(id => perder(e, ev, id, NUMEROS.perdaMare, 'mare'))
  else if (qual === 'turistas') pagar(e, ev, j.id, NUMEROS.ganhoTuristas, 'turistas')
  else { iniciarMovimento(e, ev, j, NUMEROS.bondePassos, 'bonde', contexto); return }
  encerrarTurno(e, ev)
}
function oferecerDuelo(e, ev, j) {
  const rivais = e.ordem.filter(id => id !== j.id && e.jogadores[id].moedas > 0 && j.moedas > 0)
  if (!rivais.length) return encerrarTurno(e, ev)
  const opcoes = rivais.flatMap(r => Array.from({ length: Math.min(NUMEROS.apostaMaxima, j.moedas, e.jogadores[r].moedas) }, (_, n) => ({ id: `${r}:${n + 1}`, rival: r, aposta: n + 1 })))
  escolha(e, 'duelo', j.id, [{ id: 'sair' }, ...opcoes])
}
function encerrarTurno(e, ev) {
  e.decisao = null; e.vez++
  if (e.vez < e.ordem.length) return iniciarTurno(e)
  e.vez = 0; const todos = [...e.ordem]
  if (!e.saco?.length) e.saco = embaralhar(e, NUMEROS.sacoFormatos)
  const formato = e.saco.pop(), dados = { proposito: 'rodada', formato: 'todos', participantes: todos }
  if (formato === 'times') { const mesa = embaralhar(e, todos); Object.assign(dados, { formato, times: [mesa.filter((_, i) => i % 2 === 0), mesa.filter((_, i) => i % 2 === 1)] }) }
  // 1 contra todos usa o formato de times; quem já ficou sozinho espera a vez dos outros.
  if (formato === 'solo') {
    const menos = Math.min(...todos.map(id => e.jogadores[id].sozinho ?? 0)), vagas = todos.filter(id => (e.jogadores[id].sozinho ?? 0) === menos), solo = vagas[aleatorio(e, 0, vagas.length - 1)]
    e.jogadores[solo].sozinho = menos + 1
    Object.assign(dados, { formato: 'times', solo, times: [[solo], todos.filter(id => id !== solo)] })
  }
  escolha(e, 'minigame', null, [{ id: 'resultado' }], dados)
}
function abrirOrdem(e) { escolha(e, 'minigame', null, [{ id: 'resultado' }], { proposito: 'ordem', formato: 'todos', participantes: e.ordem }) }
// Habilidade premia quem já joga bem; por isso só entra uma vez e o resto do sorteio vem do acaso.
const HABILIDADE = ['minigames', 'ganhas', 'duelos', 'vices'], ACASO = ['casas', 'eventos', 'perdidas', 'itens']
export const CATEGORIAS_BONUS = [...HABILIDADE, ...ACASO]
function fim(e, ev) {
  const maior = cat => Math.max(...e.ordem.map(id => e.jogadores[id].stats[cat] ?? 0))
  // Só concorre categoria em que alguém pontuou: o troféu sorteado sempre tem dono.
  const bonus = [], valem = grupo => grupo.filter(cat => maior(cat) > 0 && !bonus.some(b => b.categoria === cat))
  const sortear = (grupo, ate) => {
    for (let resta = valem(grupo); bonus.length < ate && resta.length; resta = valem(grupo)) {
      const categoria = resta[aleatorio(e, 0, resta.length - 1)], valor = maior(categoria)
      bonus.push({ categoria, valor, vencedores: e.ordem.filter(id => (e.jogadores[id].stats[categoria] ?? 0) === valor) })
    }
  }
  sortear(ACASO, NUMEROS.bonusFinais - 1)
  sortear(HABILIDADE, bonus.length + 1)
  sortear(CATEGORIAS_BONUS, NUMEROS.bonusFinais) // um grupo quase zerado é completado pelo outro
  for (const { categoria, valor, vencedores } of bonus) for (const id of vencedores) { e.jogadores[id].trofeusBonus++; add(ev, 'bonus', id, { categoria, valor }) }
  const ranking = classificar(e), vencedores = ranking.filter(l => l.posicao === 1).map(l => l.jogador)
  e.fase = 'fim'; e.resultadoFinal = { bonus, ranking, vencedores }; add(ev, 'fim', null, { vencedores })
}
function validarResultado(d, a) {
  if (!a || a.decisaoId !== d.id) return false
  if (d.dados.formato === 'times') return a.timeVencedor === 0 || a.timeVencedor === 1 || a.timeVencedor === null
  const p = a.posicoes; const ids = d.dados.participantes
  return p && typeof p === 'object' && Object.keys(p).length === ids.length && ids.every(id => Number.isInteger(p[id]) && p[id] >= 1 && p[id] <= ids.length && p[id] === 1 + ids.filter(outro => p[outro] < p[id]).length)
}
function resultadoMini(e, ev, a) {
  const d = e.decisao; if (!validarResultado(d,a)) return false
  if (d.dados.proposito === 'ordem') { const desempate=Object.fromEntries(e.ordem.map(id=>[id,aleatorio(e,0,0x7fffffff)])); e.ordem.sort((x,y) => a.posicoes[x]-a.posicoes[y] || desempate[x]-desempate[y]); e.decisao=null; e.fase='turnos'; iniciarTurno(e); return true }
  if (d.dados.proposito === 'duelo') {
    const [aId,bId]=d.dados.participantes, pa=a.posicoes[aId], pb=a.posicoes[bId], valor=d.dados.aposta
    if (pa === pb) { pagar(e,ev,aId,valor,'dueloEmpate'); pagar(e,ev,bId,valor,'dueloEmpate'); add(ev,'duelo',aId,{rival:bId,aposta:valor,vencedor:null}) }
    else { const vencedor=pa<pb?aId:bId; const perdedor=vencedor===aId?bId:aId; pagar(e,ev,vencedor,valor*2,'duelo'); contar(e.jogadores[vencedor],'duelos'); contar(e.jogadores[vencedor],'ganhas',valor); contar(e.jogadores[perdedor],'perdidas',valor); add(ev,'duelo',aId,{rival:bId,aposta:valor,vencedor}) }
    e.decisao=null; encerrarTurno(e,ev); return true
  }
  if (d.dados.formato === 'times') { if (a.timeVencedor === null) e.ordem.forEach(id => pagar(e,ev,id,NUMEROS.premioTimesEmpate,'minigame')); else e.ordem.forEach(id => { const ganhou=d.dados.times[a.timeVencedor].includes(id), s=NUMEROS.premioSolo; pagar(e,ev,id,d.dados.solo?(!ganhou?s.derrota:id===d.dados.solo?s.sozinho:s.grupo):ganhou?NUMEROS.premioTimes[0]:NUMEROS.premioTimes[1],'minigame'); if(ganhou) contar(e.jogadores[id],'minigames') }); add(ev,'minigame',null,{formato:'times',vencedor:a.timeVencedor,...(d.dados.solo?{solo:d.dados.solo}:{})}) }
  else { for (const id of e.ordem) { const lugar=a.posicoes[id], premio=premios(e.ordem.length)[lugar-1] || 0; pagar(e,ev,id,premio,'minigame'); if(lugar===1) contar(e.jogadores[id],'minigames'); if(lugar===2) contar(e.jogadores[id],'vices') } add(ev,'minigame',null,{formato:'todos'}) }
  e.decisao=null; e.rodada++; add(ev,'rodada',null,{rodada:e.rodada-1}); if(e.rodada>e.rodadas) fim(e,ev); else iniciarTurno(e); return true
}
export function novaPartida({ semente = 1, jogadores = [], rodadas = 10, tabuleiroId = 'santos' } = {}) {
  const b=tabuleiros[tabuleiroId]; if(!b) throw new Error('tabuleiro inexistente'); const erros=validarTabuleiro(b); if(erros.length) throw new Error(erros.join('; '));
  if(jogadores.length > NUMEROS.maxJogadores) throw new Error(`no máximo ${NUMEROS.maxJogadores} jogadores`)
  const explicitos=jogadores.map(j=>j?.id); let n=0; const proximo=()=>{ do n++; while(explicitos.includes(`j${n}`)); return `j${n}` }
  const ids = Array.from({length:Math.max(NUMEROS.minJogadores,jogadores.length)},(_,i)=>jogadores[i]?.id || proximo()); if(new Set(ids).size!==ids.length || ids.some(id => typeof id !== 'string' || !id || id.includes(':') || id === '__proto__' || id === 'constructor' || id === 'prototype')) throw new Error('id inválido ou repetido')
  const e={ versao:1,tabuleiroId,semente:Number(semente)>>>0,rng:Number(semente)>>>0,rodada:1,rodadas:rodadas===7?7:10,fase:'ordem',ordem:ids,vez:0,jogadores:{},trofeuCasa:null,movimento:null,decisao:null,proxDecisao:1,resultadoFinal:null,saco:[] }
  ids.forEach((id,i)=> e.jogadores[id]={ id,nome:jogadores[i]?.nome || id,controle:jogadores[i]?.controle==='humano'?'humano':'bot',casa:b.casas.find(c=>c.tipo==='largada').id,moedas:NUMEROS.moedasIniciais,trofeus:0,trofeusBonus:0,itens:[],guardaSol:false,stats:Object.fromEntries(CATEGORIAS_BONUS.map(c=>[c,0])) })
  const op=b.casas.filter(c=>c.podeTrofeu); e.trofeuCasa=op[aleatorio(e,0,op.length-1)].id; abrirOrdem(e); return e
}
export function aplicar(estado, acao) {
  if (!estado || !acao || typeof acao !== 'object') return { estado, eventos: [] }
  if (acao.tipo === 'controle') { if(!Object.hasOwn(estado.jogadores || {}, acao.jogador) || !['humano','bot'].includes(acao.controle)) return {estado,eventos:[]}; const e=copiar(estado); e.jogadores[acao.jogador].controle=acao.controle; return {estado:e,eventos:[]} }
  const d=estado.decisao; if(!d || estado.fase==='fim') return {estado,eventos:[]}; const e=copiar(estado), ev=[]; const de=e.decisao
  if (acao.tipo === 'resultado') { if(de.tipo !== 'minigame' || !resultadoMini(e,ev,acao)) return {estado,eventos:[]}; return {estado:e,eventos:ev} }
  if (de.tipo === 'minigame') return {estado,eventos:[]}
  if (acao.tipo !== 'escolher' || acao.decisaoId!==de.id || acao.jogador!==de.jogador || !de.opcoes.some(o=>o.id===acao.opcao)) return {estado,eventos:[]}
  const j=e.jogadores[acao.jogador]
  if(de.tipo==='turno') {
    if(acao.opcao==='guardaSol') { tirar(j,'guardaSol'); contar(j,'itens'); j.guardaSol=true; add(ev,'item',j.id,{item:'guardaSol'}); iniciarTurno(e, true); return {estado:e,eventos:ev} }
    if(acao.opcao.startsWith('maoLeve:')) { const r=acao.opcao.split(':')[1]; tirar(j,'maoLeve'); contar(j,'itens'); const perdido=-perder(e,ev,r,NUMEROS.maoLeve,'maoLeve'); pagar(e,ev,j.id,perdido,'maoLeve'); add(ev,'item',j.id,{item:'maoLeve'}); iniciarTurno(e, true); return {estado:e,eventos:ev} }
    if(acao.opcao==='passeBonde') { tirar(j,'passeBonde'); contar(j,'itens'); const deCasa=j.casa; j.casa=antesDe(tab(e),e.trofeuCasa,NUMEROS.passeAntesTrofeu); add(ev,'passo',j.id,{de:deCasa,para:j.casa,origem:'passe'}); add(ev,'item',j.id,{item:'passeBonde'}); iniciarTurno(e, true); return {estado:e,eventos:ev} }
    const duplo=acao.opcao==='dadoDuplo'; if(duplo) { tirar(j,'dadoDuplo'); contar(j,'itens') } const n=aleatorio(e,NUMEROS.dadoMin,NUMEROS.dadoMax)+(duplo?aleatorio(e,NUMEROS.dadoMin,NUMEROS.dadoMax):0); add(ev,'dado',j.id,{valor:n,duplo}); iniciarMovimento(e,ev,j,n,'dado')
  } else if(de.tipo==='caminho') { if(!dar(e,ev,j,acao.opcao)) andar(e,ev)
  } else if(de.tipo==='trofeu') { if(acao.opcao==='comprar') { pagar(e,ev,j.id,-NUMEROS.custoTrofeu,'trofeu'); j.trofeus++; e.movimento.comprouTrofeu=true; add(ev,'trofeuComprado',j.id); trocarTrofeu(e,ev,j) } andar(e,ev)
  } else if(de.tipo==='loja') { if(acao.opcao!=='sair') { pagar(e,ev,j.id,-NUMEROS.precos[acao.opcao],'loja'); j.itens.push(acao.opcao); add(ev,'item',j.id,{item:acao.opcao,motivo:'loja'}) } if(e.movimento) { e.movimento.comprouLoja=true; andar(e,ev) } else encerrarTurno(e,ev)
  } else if(de.tipo==='duelo') { if(acao.opcao==='sair') encerrarTurno(e,ev); else { const [r,aposta]=acao.opcao.split(':'); const a=Number(aposta); pagar(e,ev,j.id,-a,'duelo'); pagar(e,ev,r,-a,'duelo'); escolha(e,'minigame',null,[{id:'resultado'}],{proposito:'duelo',formato:'duelo',participantes:[j.id,r],aposta:a,desafio:true}) } }
  return {estado:e,eventos:ev}
}
