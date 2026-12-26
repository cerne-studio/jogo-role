import { NUMEROS } from '../dados/numeros.js'
import { distancia, porId } from './tabuleiro.js'

// Quantas rodadas, em média, um dado leva para andar `casas` (basta chegar ou passar). Conta exata.
const media = [0]
export function rodadasAte(casas) {
  if (!Number.isFinite(casas)) return Infinity
  const { dadoMin, dadoMax } = NUMEROS
  for (let n = media.length; n <= casas; n++) {
    let soma = 0
    for (let d = dadoMin; d <= dadoMax; d++) soma += media[Math.max(0, n - d)]
    media[n] = 1 + soma / (dadoMax - dadoMin + 1)
  }
  return media[Math.max(0, casas)]
}

// Distância de quem está parado até o troféu. Em cima dele, a próxima compra pede a volta inteira.
export function ateTrofeu(tabuleiro, casa, trofeu) {
  const mapa = porId(tabuleiro)
  const casas = casa === trofeu ? 1 + Math.min(...mapa[casa].saidas.map(s => distancia(tabuleiro, s, trofeu))) : distancia(tabuleiro, casa, trofeu)
  return { casas, rodadas: Math.max(1, Math.round(rodadasAte(casas))) }
}

const TETO = 9 // casas mostradas de cada caminho
// As saídas de uma bifurcação: por onde passam até se juntarem e quanto falta para o troféu por ali.
export function rotas(tabuleiro, casa, trofeu, saidas) {
  const mapa = porId(tabuleiro), lista = saidas ?? mapa[casa].saidas
  const trilhas = lista.map(id => { const t = [id]; while (t.length < TETO && mapa[t.at(-1)].saidas.length === 1) t.push(mapa[t.at(-1)].saidas[0]); return t })
  return lista.map((id, i) => {
    const encontro = trilhas[i].findIndex(c => trilhas.some((t, k) => k !== i && t.includes(c)))
    const casas = encontro < 0 ? trilhas[i] : trilhas[i].slice(0, Math.max(1, encontro))
    const tipos = {}
    for (const c of casas) tipos[mapa[c].tipo] = (tipos[mapa[c].tipo] || 0) + 1
    const falta = 1 + distancia(tabuleiro, id, trofeu), info = tabuleiro.rotas?.[id]
    return { id, letra: 'ABCDE'[i], nome: info?.nome ?? mapa[id].nome, dica: info?.dica ?? '', casas, tipos, falta, rodadas: Math.max(1, Math.round(rodadasAte(falta))), passa: casas.includes(trofeu) }
  }).map((r, _, todas) => ({ ...r, melhor: r.falta === Math.min(...todas.map(t => t.falta)) }))
}
