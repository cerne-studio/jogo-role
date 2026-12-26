import { CONTAGEM_MS } from '../minigames/base.js'
import { momentoDe } from '../tela/ganhos.js'
import { DO_TABULEIRO, temaDoJogo } from './temas.js'

// O que mudou na sala desde a última olhada, em música e efeitos. Só leitura do anfitrião; JS puro (roda no node --test).
export const memoriaNova = () => ({ quadro: null, corrida: null, tocados: [], tema: null, conta: null, placar: {}, vidas: {}, acabou: false, decisao: null, passos: 0, segundo: null, fim: false })
const EVENTO = { trofeuComprado: 'trofeu', trofeuMudou: 'trofeuMudou', item: 'item', protegido: 'item', sorteio: 'sorteio', duelo: 'duelo', minigame: 'vitoria', bonus: 'rufo', fim: 'fim' }

export function novidades(host, m, sorte) {
  const sons = [], { quadro } = momentoDe(host), estado = host.estadoExibido(), c = host.corrida, toca = (nome, n) => sons.push([nome, n])
  if (host.fase === 'lobby') { Object.assign(m, memoriaNova(), { tocados: m.tocados }); return { tema: 'orla', pressa: false, sons } }

  if (quadro && quadro !== m.quadro) {
    const junto = quadro.tipo === 'bonus' && m.quadro?.tipo === 'bonus' && m.quadro.inicio === quadro.inicio
    if (quadro.tipo === 'dado') { m.passos = 0; toca('dado') }
    else if (quadro.tipo === 'passo') toca('passo', m.passos++)
    else if (quadro.tipo === 'moedas') toca(quadro.delta > 0 ? 'ganhou' : 'perdeu', Math.min(10, Math.abs(quadro.delta)))
    else if (EVENTO[quadro.tipo] && !junto) toca(EVENTO[quadro.tipo])
  }
  m.quadro = quadro ?? null

  const d = quadro ? null : estado.decisao
  if (d && d.id !== m.decisao) { if (d.tipo === 'caminho') toca('caminho'); else if (d.tipo !== 'minigame') toca('vez') }
  if (d) m.decisao = d.id

  if (c && !quadro) {
    if (c.nonce !== m.corrida) { Object.assign(m, { corrida: c.nonce, tema: temaDoJogo(c.jogo, m.tocados, sorte), placar: {}, vidas: {}, conta: null, acabou: false, segundo: null }); m.tocados = [...m.tocados, m.tema].slice(-8) }
    if (c.fase === 'contagem') { const n = Math.ceil(((c.jogo === 'caranguejo' ? 3000 : CONTAGEM_MS) - c.tempo) / 1000); if (n <= 3 && n !== m.conta) { m.conta = n; toca('conta') } }
    else if (m.conta !== 0) { m.conta = 0; toca('ja') }
    if (c.fase === 'correndo' && c.bonecos) {
      const subiu = []
      let machucou = false
      c.participantes.forEach((id, i) => {
        const v = c.bonecos[id]?.vidas, p = c.placar?.(id) ?? 0
        if (v !== undefined) { if (v < m.vidas[id]) machucou = true; m.vidas[id] = v } else { if (p > m.placar[id]) subiu.push(i); m.placar[id] = p }
      })
      if (machucou) toca('ai')
      if (subiu.length && subiu.length <= Math.max(1, c.participantes.length / 2)) toca('ponto', subiu[0]) // todos juntos é relógio, não lance
      const s = Math.ceil(c.falta / 1000); if (s <= 5 && s > 0 && s !== m.segundo && c.fimEm === null) { m.segundo = s; toca('tictac') }
    }
    if (c.fimEm != null && !m.acabou) { m.acabou = true; toca('apito') }
    return { tema: m.tema, pressa: c.fase === 'correndo' && c.falta < 10000, sons }
  }
  if (!quadro && estado.fase === 'fim') return { tema: 'samba', pressa: false, sons }
  return { tema: DO_TABULEIRO[(Math.max(1, estado.rodada) - 1) % DO_TABULEIRO.length], pressa: false, sons }
}
