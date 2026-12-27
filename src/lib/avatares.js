// Catálogo dos avatares. Os pontos de cada um também valem no banco (db/045_avatar_ranking.sql).
export const GRUPOS = [
  { nome: 'Iniciais', cor: '#C9FA30', itens: [['gamer', 'Gamer', 0], ['black', 'Black power', 0], ['mecha', 'Mecha rosa', 0], ['bone', 'Boné', 0]] },
  { nome: 'Raros', cor: '#2FC6F6', itens: [['espiao', 'Espião', 15], ['ovelha', 'Ovelha', 25], ['mimico', 'Mímico', 40], ['astronauta', 'Astronauta', 60]] },
  { nome: 'Épicos', cor: '#A740F5', itens: [['ninja', 'Ninja', 80], ['bruxa', 'Bruxa', 100], ['robo', 'Robô', 150], ['raposa', 'Raposa', 200]] },
  { nome: 'Lendários', cor: '#FFC531', itens: [['dragao', 'Dragão', 250], ['rainha', 'Rainha', 350], ['fenix', 'Fênix', 500], ['lenda', 'Lenda do Rolê', 750]] },
]

export const TODOS = GRUPOS.flatMap(({ cor, itens }) => itens.map(([id, nome, pts]) => ({ id, nome, pts, cor })))

export const avatarPorId = (id) => TODOS.find((a) => a.id === id) ?? TODOS[0]

export const CHAVE = 'role:avatar'
const chaveDoUsuario = (userId) => userId ? `${CHAVE}:${userId}` : null

export function lerSalvo(userId) {
  const chave = chaveDoUsuario(userId)
  if (!chave) return null
  try {
    const salvo = localStorage.getItem(chave)
    if (salvo) return salvo
    // Escolhas feitas antes de a conta ganhar avatar no ranking usavam a chave global.
    const legado = localStorage.getItem(CHAVE)
    if (!legado) return null
    localStorage.setItem(chave, legado)
    localStorage.removeItem(CHAVE)
    return legado
  } catch {
    return null
  }
}

export function salvarAvatar(userId, avatar) {
  const chave = chaveDoUsuario(userId)
  if (!chave) return
  try { localStorage.setItem(chave, avatar) } catch {}
}

export function limparAvatarLegado() {
  try { localStorage.removeItem(CHAVE) } catch {}
}

export function limparAvatarSalvo(userId) {
  const chave = chaveDoUsuario(userId)
  try {
    localStorage.removeItem(CHAVE)
    if (chave) localStorage.removeItem(chave)
  } catch {}
}
