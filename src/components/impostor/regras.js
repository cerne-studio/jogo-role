export const MODOS = {
  palpite: 'palpite',
  sem_palpite: 'sem_palpite',
  secreto: 'secreto',
}

export function maxImpostores(jogadores) {
  return Math.max(1, Math.floor((Number(jogadores) - 1) / 2))
}

const alvosDe = (voto) => voto?.alvos ?? (voto?.alvo ? [voto.alvo] : [])

// Um empate na última vaga não captura ninguém daquele empate.
export function apurar(votos, limite) {
  const contagem = {}
  for (const voto of votos ?? []) {
    for (const alvo of alvosDe(voto)) {
      if (alvo) contagem[alvo] = (contagem[alvo] ?? 0) + 1
    }
  }
  const pegos = Object.entries(contagem)
    .filter(([, n]) => n > 0 && Object.values(contagem).filter((outro) => outro >= n).length <= limite)
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
    .map(([id]) => id)
  return { contagem, pegos }
}

export function pontuar({ jogadores, impostores, pegos = [], votos = [], chutes = {}, modo = MODOS.palpite, presentes = jogadores }) {
  const ativos = impostores.filter((id) => presentes.includes(id))
  // Se todos os impostores abandonaram, preserva o resultado legado: eles escapam.
  const julgados = ativos.length ? ativos : impostores
  const escaparam = julgados.filter((id) => !pegos.includes(id) || (modo === MODOS.palpite && chutes[id] === true))
  const vencedor = escaparam.length === 0 ? 'grupo' : 'impostores'
  const pontos = Object.fromEntries(jogadores.map((id) => {
    if (impostores.includes(id)) return [id, escaparam.includes(id) ? 2 : 0]
    const acertos = alvosDe(votos.find((v) => v.votante === id)).filter((alvo) => impostores.includes(alvo)).length
    return [id, (vencedor === 'grupo' ? 1 : 0) + acertos]
  }))
  return { vencedor, escaparam, pontos }
}
