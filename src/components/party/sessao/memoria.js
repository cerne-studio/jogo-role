import { casaDe, tabuleiros } from '../dados/tabuleiros.js'

export const CHAVE_TV = 'jogo-role:party:tv'
export const VERSAO = 2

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
  const estado = valor?.estado, ids = Object.keys(estado?.jogadores ?? {}), mapa = tabuleiros[estado?.tabuleiroId]
  return !!valor && valor.versao === VERSAO && /^[A-Z]{4}$/.test(valor.code) && Number.isInteger(valor.rev) &&
    Number.isInteger(valor.partida) && valor.partida >= 1 && valor.seats && Array.isArray(valor.jogados) && ids.length >= 4 && Object.keys(valor.seats).length >= ids.length && ids.every(id => valor.seats[id] && typeof valor.seats[id].nome === 'string') &&
    mapa && tabuleiros[valor.tabuleiroId] && ids.every(id => mapa.casas.includes(casaDe(estado.jogadores[id].casa))) && Array.isArray(estado.ordem) && estado.ordem.length === ids.length &&
    new Set(estado.ordem).size === ids.length && ids.every(id => estado.ordem.includes(id)) &&
    ['ordem', 'turnos', 'fim'].includes(estado.fase) && (estado.decisao === null || (typeof estado.decisao === 'object' && typeof estado.decisao.id === 'string')) &&
    ['lobby', 'partida'].includes(valor.fase || 'partida')
}
