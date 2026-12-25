export const CHAVE_TV = 'jogo-role:party:tv'
export const VERSAO = 1

export function memoria(storage, chave = CHAVE_TV) {
  return {
    ler() {
      try { const valor = storage?.getItem(chave); return valor ? JSON.parse(valor) : null } catch { return null }
    },
    salvar(valor) {
      try { storage?.setItem(chave, JSON.stringify(valor)) } catch { /* armazenamento é opcional */ }
    },
    apagar() { try { storage?.removeItem(chave) } catch { /* armazenamento é opcional */ } },
  }
}

export function estadoSalvavel(valor) {
  const ids = ['j1', 'j2', 'j3', 'j4'], estado = valor?.estado
  return !!valor && valor.versao === VERSAO && /^[A-Z]{4}$/.test(valor.code) && Number.isInteger(valor.rev) &&
    Number.isInteger(valor.partida) && valor.partida >= 1 && valor.seats && ids.every(id => valor.seats[id] && typeof valor.seats[id].nome === 'string') &&
    estado && ids.every(id => estado.jogadores?.[id]) && Array.isArray(estado.ordem) && estado.ordem.length === 4 &&
    new Set(estado.ordem).size === 4 && ids.every(id => estado.ordem.includes(id)) &&
    ['ordem', 'turnos', 'fim'].includes(estado.fase) && (estado.decisao === null || (typeof estado.decisao === 'object' && typeof estado.decisao.id === 'string')) &&
    ['lobby', 'partida'].includes(valor.fase || 'partida')
}
