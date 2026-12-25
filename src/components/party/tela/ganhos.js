// Contas do placar animado e do número sobre o personagem. Só leitura: tudo sai da apresentação e do relógio dela,
// então pausar congela e recarregar a TV retoma no ponto certo. JS puro (roda no node --test).
import { dadoParou } from '../cena/fisica.js'

export const VOO = 650 // ms de cada moeda até o placar
const SAIDA = 700, FILA = 90, PULSO = 260
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

// Em que ponto da apresentação a sala está.
export function momentoDe(host) {
  const quadros = host.ocupadoAte ? host.apresentacao : []
  if (!quadros.length) return { decorrido: 0, quadro: undefined, passados: [] }
  const decorrido = quadros.at(-1).fim - (host.ocupadoAte - (host.pausada ? host.ultimoTique : host.clock()))
  const achado = quadros.findIndex(q => decorrido < q.fim), indice = achado < 0 ? quadros.length - 1 : achado
  // Quem divide o mesmo momento (bônus empatado) aparece junto.
  return { decorrido, quadro: quadros[indice], passados: quadros.filter(q => q.inicio <= quadros[indice].inicio) }
}

export const quantasVoam = delta => Math.min(10, Math.abs(delta))
// Quanto do voo a peça i já fez (0 a 1), t ms depois do início do evento.
export const vooDaMoeda = (i, t) => limitar((t - SAIDA - i * FILA) / VOO)

// O contador muda a cada moeda que chega (ganho) ou assim que ela sai (perda).
function andamento(ev, t) {
  if (ev.tipo === 'trofeuComprado') { const chega = SAIDA + VOO; return { parte: t >= chega ? 1 : 0, pulso: t >= chega ? limitar(1 - (t - chega) / 500) : 0 } }
  const n = quantasVoam(ev.delta), base = ev.delta > 0 ? SAIDA + VOO : 250
  if (!n || t < base) return { parte: 0, pulso: 0 }
  const chegaram = Math.min(n, Math.floor((t - base) / FILA) + 1)
  return { parte: chegaram / n, pulso: limitar(1 - (t - base - (chegaram - 1) * FILA) / PULSO) }
}

// Placar no instante mostrado: { [id]: { moedas, trofeus, pulso, pulsoTrofeu, perdendo } }.
export function saldos(estado, passados, decorrido) {
  const r = Object.fromEntries(Object.entries(estado.jogadores).map(([id, j]) => [id, { moedas: j.moedas, trofeus: j.trofeus, pulso: 0, pulsoTrofeu: 0, perdendo: false }]))
  for (const ev of passados) {
    const j = r[ev.jogador]
    if (!j || !['moedas', 'trofeuComprado'].includes(ev.tipo)) continue
    const { parte, pulso } = andamento(ev, decorrido - ev.inicio)
    if (ev.tipo === 'moedas') { j.moedas += Math.round(ev.delta * parte); j.pulso = pulso; j.perdendo = ev.delta < 0 } else { j.trofeus += parte; j.pulsoTrofeu = pulso }
  }
  return r
}

// Casas que faltam andar, para o número sobre o personagem. Nulo quando não há o que contar.
export function restantes(estado, passados, quadro, decorrido) {
  const andando = estado.movimento
  if (!quadro) return estado.decisao?.tipo === 'caminho' && andando?.restam > 0 ? { jogador: andando.jogador, n: andando.restam } : null
  if (quadro.tipo === 'dado') return dadoParou(quadro, decorrido) ? { jogador: quadro.jogador, n: quadro.valor } : null
  if (quadro.tipo !== 'passo' || quadro.origem === 'passe') return null
  const ultimo = passados.findLastIndex(q => q.tipo === 'dado')
  const base = ultimo >= 0 ? passados[ultimo].valor : andando?.restam ?? 0
  const pousou = q => decorrido >= q.inicio + (q.fim - q.inicio) * .85
  const n = base - passados.slice(ultimo + 1).filter(q => q.tipo === 'passo' && pousou(q)).length
  return n > 0 ? { jogador: quadro.jogador, n } : null
}
