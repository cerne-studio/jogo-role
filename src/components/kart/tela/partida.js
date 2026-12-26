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
export function limparConfig(c, online = false, tvGeral = false) {
  const r = { ...CONFIG_PADRAO, ...c }
  for (const [k, v] of Object.entries(OPCOES)) if (!v.includes(r[k])) r[k] = CONFIG_PADRAO[k]
  if (!MODOS[r.modo]) r.modo = 'copa'
  if (online && r.modo === 'eliminacao') r.modo = 'corrida'
  if (tvGeral && ![8, 12, 16].includes(r.grid)) r.grid = 12
  if (!PISTAS.some((p) => p.id === r.pista)) r.pista = 'costa'
  r.itens = !!r.itens
  return r
}

const embaralhar = (l, rng) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

// Os 24 bots da sessão: a mesma semente dá sempre os mesmos nomes, karts e forças; outra noite, outros favoritos.
function elenco(sessao) {
  const rng = criarRng(sessao)
  const nomes = embaralhar(NOMES_BOT, rng), roupas = embaralhar(ROUPAS_BOT, rng)
  const pilotos = [...embaralhar(PILOTOS, rng), ...embaralhar(PILOTOS, rng)]
  return nomes.map((nome, i) => ({ id: `bot${i}`, nome, piloto: pilotos[i].id, kart: KARTS[Math.floor(rng() * KARTS.length)].id, roupa: roupas[i % roupas.length], humano: false, forca: rng() }))
}

// Uma partida = uma corrida, uma eliminação ou um campeonato inteiro com os mesmos bots.
export function criarPartida(config, jogadores, semente = Date.now(), sessao = semente) {
  const rng = criarRng(semente)
  const total = config.modo === 'eliminacao' ? 24 : config.grid
  const usados = new Set(jogadores.map((j) => j.piloto))
  const livres = PILOTOS.filter((p) => !usados.has(p.id))
  const cores = CORES.filter((c) => !jogadores.some((j) => j.cor === c))
  // bot com o mesmo piloto de um jogador troca de personagem; as forças viram uma escada regular, do pior (0) ao melhor (1)
  const bots = elenco(sessao).slice(0, Math.max(0, total - jogadores.length)).map((b, i) => ({ ...b, piloto: usados.has(b.piloto) ? livres[i % livres.length].id : b.piloto, cor: cores[i % cores.length] }))
  ;[...bots].sort((a, b) => a.forca - b.forca).forEach((b, i, l) => { b.habilidade = l.length > 1 ? i / (l.length - 1) : 1 })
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
