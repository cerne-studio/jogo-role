import { simularCenario } from './simulacao.js'
import { NUMEROS } from '../dados/numeros.js'
const n=Number(process.env.PARTY_PARTIDAS || 10000), r10=simularCenario({partidas:n,rodadas:10}), r7=simularCenario({partidas:n,rodadas:7}), forte10=simularCenario({partidas:n,rodadas:10,forte:true}), forte7=simularCenario({partidas:n,rodadas:7,forte:true})
const alvo=NUMEROS.alvos, dentro=(v,[a,b])=>v>=a&&v<=b
console.log(JSON.stringify({ partidas:n, r10, r7, forte10, forte7, alvos:alvo },null,2))
const ok=r10.vitoriasPorId.every(v=>dentro(v,alvo.vitoria)) && r7.vitoriasPorId.every(v=>dentro(v,alvo.vitoria)) && r10.vitoriasPorOrdem.every(v=>dentro(v,alvo.vitoria)) && r7.vitoriasPorOrdem.every(v=>dentro(v,alvo.vitoria)) && dentro(r10.trofeus,alvo.trofeus10) && dentro(r7.trofeus,alvo.trofeus7) && r10.semTrofeu<alvo.semTrofeu && r7.semTrofeu<alvo.semTrofeu && dentro(r10.liderNaMetade,alvo.lider) && dentro(r7.liderNaMetade,alvo.lider) && dentro(forte10.vitoriaForte,alvo.forte) && dentro(forte7.vitoriaForte,alvo.forte) && dentro(r10.minutos,alvo.minutos10) && dentro(r7.minutos,alvo.minutos7)
if(!ok) process.exitCode=1
