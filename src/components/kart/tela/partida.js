import { CORES, CORES_JOGADOR, KARTS, NOMES_BOT, PILOTOS, ROUPAS_BOT } from '../dados/garagem.js'
import { PISTAS, pistaPorId } from '../dados/pistas.js'
import { classificar, somarCorrida } from '../motor/campeonato.js'
import { criarRng } from '../motor/corrida.js'

export const MODOS = {
  copa: { nome: 'Campeonato', desc: 'Várias corridas somando pontos até o pódio' },
  eliminacao: { nome: 'Eliminação', desc: '5 voltas: passam 16, 12, 8, 4 e a última decide' },
  corrida: { nome: 'Corrida única', desc: 'Uma pista, quem chegar primeiro leva' },
}
export const CONFIG_PADRAO = { modo: 'copa', pista: 'costa', corridas: 4, voltas: 3, cc: 100, dificuldade: 'medio', grid: 24, itens: true }
export const OPCOES = { corridas: [3, 4, 6], voltas: [2, 3, 5], cc: [50, 100, 150, 200], dificuldade: ['facil', 'medio', 'dificil'], grid: [8, 12, 16, 20, 24] }

// Só aceita valor conhecido: a configuração pode vir do celular.
export function limparConfig(c) {
  const r = { ...CONFIG_PADRAO, ...c }
  for (const [k, v] of Object.entries(OPCOES)) if (!v.includes(r[k])) r[k] = CONFIG_PADRAO[k]
  if (!MODOS[r.modo]) r.modo = 'copa'
  if (!PISTAS.some((p) => p.id === r.pista)) r.pista = 'costa'
  r.itens = !!r.itens
  return r
}

const embaralhar = (l, rng) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

// Uma partida = uma corrida, uma eliminação ou um campeonato inteiro com os mesmos bots.
export function criarPartida(config, jogadores, semente = Date.now()) {
  const rng = criarRng(semente)
  const total = config.modo === 'eliminacao' ? 24 : config.grid
  const usados = new Set(jogadores.map((j) => j.piloto))
  // reveza o elenco inteiro antes de repetir; quem é de jogador entra por último
  const pilotos = [...embaralhar(PILOTOS.filter((p) => !usados.has(p.id)), rng), ...embaralhar(PILOTOS.filter((p) => !usados.has(p.id)), rng), ...embaralhar(PILOTOS, rng)]
  const roupas = embaralhar(ROUPAS_BOT, rng)
  const nomes = embaralhar(NOMES_BOT, rng)
  const cores = CORES.filter((c) => !CORES_JOGADOR.slice(0, jogadores.length).includes(c))
  const bots = Array.from({ length: Math.max(0, total - jogadores.length) }, (_, i) => ({ id: `bot${i}`, nome: nomes[i % nomes.length], piloto: pilotos[i].id, kart: KARTS[Math.floor(rng() * KARTS.length)].id, cor: cores[i % cores.length], roupa: roupas[i % roupas.length], humano: false, habilidade: rng() }))
  const humanos = jogadores.map((j) => ({ id: j.id, nome: j.nome, piloto: j.piloto, kart: j.kart, cor: j.cor, humano: true }))
  const inicio = PISTAS.findIndex((p) => p.id === config.pista)
  const n = config.modo === 'copa' ? config.corridas : 1
  return {
    config, semente, n: 0, total: n,
    pistas: Array.from({ length: n }, (_, i) => PISTAS[(inicio + i) % PISTAS.length].id),
    grid: [...embaralhar(bots, rng), ...humanos], // na primeira corrida os jogadores largam atrás
    tabela: {},
  }
}
export const pistaAtual = (p) => pistaPorId(p.pistas[p.n])

// Recebe a ordem de chegada (ids) e devolve a partida com os pontos somados e o resultado pra mostrar.
export function encerrarCorrida(p, ordemIds) {
  const tabela = somarCorrida(p.tabela, ordemIds)
  const porId = Object.fromEntries(p.grid.map((g) => [g.id, g]))
  const geral = classificar(tabela)
  return { ...p, tabela, acabou: p.n + 1 >= p.total, resultado: { ordem: ordemIds.map((id, i) => ({ ...porId[id], pos: i + 1, ganhou: tabela[id].ganhou, pontos: tabela[id].pontos })), geral: geral.map((t, i) => ({ ...porId[t.id], pos: i + 1, ganhou: t.ganhou, pontos: t.pontos })) } }
}
// Próxima corrida: larga na ordem inversa da classificação geral, pra dar briga.
export function proximaCorrida(p) {
  const ordem = p.resultado.geral.map((g) => g.id).reverse()
  const porId = Object.fromEntries(p.grid.map((g) => [g.id, g]))
  return { ...p, n: p.n + 1, grid: ordem.map((id) => porId[id]), resultado: null }
}
