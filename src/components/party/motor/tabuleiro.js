import { NUMEROS } from '../dados/numeros.js'

export function porId(tabuleiro) { return Object.fromEntries(tabuleiro.casas.map(c => [c.id, c])) }
// O tabuleiro não muda depois de pronto: as distâncias a partir de cada casa são feitas uma vez.
const feitas = new WeakMap()
function aPartirDe(tabuleiro, origem) {
  if (!feitas.has(tabuleiro)) feitas.set(tabuleiro, { mapa: porId(tabuleiro), de: new Map() })
  const { mapa, de } = feitas.get(tabuleiro)
  if (de.has(origem)) return de.get(origem)
  const passos = new Map([[origem, 0]]), fila = [origem]
  for (let i = 0; i < fila.length; i++) for (const x of mapa[fila[i]]?.saidas || []) if (!passos.has(x)) { passos.set(x, passos.get(fila[i]) + 1); fila.push(x) }
  de.set(origem, passos)
  return passos
}
export const distancia = (tabuleiro, origem, destino) => aPartirDe(tabuleiro, origem).get(destino) ?? Infinity
export function antesDe(tabuleiro, destino, passos) {
  const candidatos = tabuleiro.casas.filter(c => distancia(tabuleiro, c.id, destino) === passos).map(c => c.id).sort((a,b) => Number(a)-Number(b)); return candidatos[0] || null
}
export function validarTabuleiro(tabuleiro, numeros = NUMEROS) {
  const erros = [], casas = porId(tabuleiro), inicio = tabuleiro.casas.find(c => c.tipo === 'largada')?.id
  if (Object.keys(casas).length !== tabuleiro.casas.length) erros.push('id de casa repetida')
  for (const c of tabuleiro.casas) { if (!c.saidas?.length) erros.push(`sem saída: ${c.id}`); for (const x of c.saidas || []) if (!casas[x]) erros.push(`alvo ausente: ${c.id}->${x}`) }
  if (!inicio) erros.push('sem largada'); else for (const c of tabuleiro.casas) { if (!Number.isFinite(distancia(tabuleiro, inicio, c.id))) erros.push(`inalcançável: ${c.id}`); if (!Number.isFinite(distancia(tabuleiro, c.id, inicio))) erros.push(`não retorna à largada: ${c.id}`) }
  if (!tabuleiro.casas.some(c => c.saidas.length > 1)) erros.push('não há bifurcação')
  const trofeus = tabuleiro.casas.filter(c => c.podeTrofeu)
  if (!trofeus.length) erros.push('sem casa de troféu')
  for (const comprador of tabuleiro.casas) if (!trofeus.some(t => distancia(tabuleiro, comprador.id, t.id) >= numeros.distanciaTrofeu)) erros.push(`sem troféu distante para: ${comprador.id}`)
  for (const t of trofeus) if (!antesDe(tabuleiro, t.id, numeros.passeAntesTrofeu)) erros.push(`sem casa ${numeros.passeAntesTrofeu} antes do troféu: ${t.id}`)
  return erros
}
