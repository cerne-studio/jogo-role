export const NOMES = {
  manada: 'Efeito Manada',
  themind: 'The Mind',
  pdf: 'P.D.F',
  respostas: 'Respostas sem Perguntas',
  hint: 'HINT',
  palpite: 'Palpite',
  impostor: 'Impostor',
  mimica: 'Mímica',
  tabu: 'Tabu',
  papelitos: 'Papelitos',
  quemsoueu: 'Quem Sou Eu',
  nota: 'Jogo da Nota',
  resistencia: 'Resistência',
  draft: 'Draft FC',
  kart: 'Nitro Rumble',
  party: 'Brasil Party',
  mentira: 'Mar de Mentiras',
  agentes: 'Agentes Secretos',
  golpe: 'Golpe',
}

export function nomeDoJogo(id) {
  return NOMES[id] ?? 'Outro jogo'
}

function percentual(parte, total) {
  return total ? Math.round((parte * 100) / total) : 0
}

function compararPor(...campos) {
  return (a, b) => {
    for (const [campo, crescente = false] of campos) {
      const diferenca = a[campo] - b[campo]
      if (diferenca) return crescente ? diferenca : -diferenca
    }
    return String(a.jogo).localeCompare(String(b.jogo))
  }
}

export function agregarPorJogo(linhas) {
  const porJogo = new Map()
  let partidas = 0
  let vitorias = 0
  let derrotas = 0

  for (const { jogo, resultado } of linhas ?? []) {
    const id = jogo ?? ''
    const atual = porJogo.get(id) ?? { jogo: id, partidas: 0, vitorias: 0, derrotas: 0, semVencedor: 0 }
    atual.partidas += 1
    partidas += 1
    if (resultado === 'vitoria') {
      atual.vitorias += 1
      vitorias += 1
    } else if (resultado === 'derrota') {
      atual.derrotas += 1
      derrotas += 1
    } else {
      atual.semVencedor += 1
    }
    porJogo.set(id, atual)
  }

  const jogos = [...porJogo.values()]
    .map((jogo) => ({
      ...jogo,
      taxaVitoria: percentual(jogo.vitorias, jogo.partidas),
      taxaDerrota: percentual(jogo.derrotas, jogo.partidas),
    }))
    .sort(compararPor(['partidas'], ['vitorias']))

  const comQuantidade = (ordenacao, campo) => {
    const candidatos = jogos.filter((jogo) => jogo[campo] > 0).sort(compararPor(...ordenacao))
    return candidatos[0] ?? null
  }

  return {
    partidas,
    vitorias,
    derrotas,
    taxa: percentual(vitorias, partidas),
    jogos,
    maisJogado: comQuantidade([['partidas'], ['vitorias']], 'partidas'),
    maisGanho: comQuantidade([['vitorias'], ['taxaVitoria'], ['partidas']], 'vitorias'),
    maisPerdido: comQuantidade([['derrotas'], ['taxaDerrota'], ['partidas']], 'derrotas'),
  }
}

export async function lerTudo(buscarPagina, tamanho = 1000) {
  const linhas = []
  let de = 0
  let total = Infinity

  while (de < total) {
    const pagina = await buscarPagina(de, de + tamanho - 1)
    const recebidas = pagina?.linhas ?? []
    if (pagina?.total == null) throw new Error('Contagem exata do histórico indisponível')
    total = pagina.total
    linhas.push(...recebidas)
    if (recebidas.length === 0) break
    de += recebidas.length
  }
  return linhas
}
