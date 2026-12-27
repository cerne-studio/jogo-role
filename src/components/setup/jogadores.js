// Lógica pura das linhas de jogadores: sem React, localStorage nem assets.
export const MAX_NOME = 20

let ultimoId = 0

const chave = (nome) => nome.trim().toLowerCase()

export function nomeLivre(linhas) {
  const usados = new Set(linhas.map((l) => chave(l.nome)))
  let n = 1
  while (usados.has(`jogador ${n}`)) n += 1
  return `Jogador ${n}`
}

function novaLinha(nome, placeholder) {
  ultimoId += 1
  return { id: ultimoId, nome, placeholder }
}

function completar(linhas, min) {
  const lista = [...linhas]
  while (lista.length < min) lista.push(novaLinha(nomeLivre(lista), true))
  return lista
}

export function criarLinhas(min) {
  return completar([], min)
}

export function adicionar(linhas, max) {
  if (max && linhas.length >= max) return linhas
  return completar(linhas, linhas.length + 1)
}

export function remover(linhas, id, min) {
  if (linhas.length <= min) return linhas
  return linhas.filter((l) => l.id !== id)
}

// Os jogos guardam placar e papéis pelo nome: nome repetido embaralha tudo
export function confirmar(linhas, id, texto) {
  const nome = texto.trim().slice(0, MAX_NOME).trim()
  if (!nome) return { linhas, erro: '' }
  if (linhas.some((l) => l.id !== id && chave(l.nome) === chave(nome))) {
    return { linhas, erro: `Já tem alguém chamado "${nome}". Use um apelido pra diferenciar.` }
  }
  return { linhas: linhas.map((l) => (l.id === id ? { ...l, nome, placeholder: false } : l)), erro: '' }
}

export function aplicarTurma(grupo, min, max) {
  const salvos = (max ? grupo.slice(0, max) : grupo).map((nome) => novaLinha(nome, false))
  return completar(salvos, min)
}

export function temPlaceholder(linhas) {
  return linhas.some((l) => l.placeholder)
}
