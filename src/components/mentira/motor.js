// Regras do Mar de Mentiras: blefe com J, Q, K, A e coringas, e a pistola de 6 câmaras.
// Tudo aqui é puro (estado entra, estado sai); quem cuida de tempo e rede é o anfitriao.js.

export const VALORES = ['J', 'Q', 'K', 'A']
export const CORINGA = '*'
export const NOMES = { J: 'Valete', Q: 'Dama', K: 'Rei', A: 'Ás' }
export const PLURAIS = { J: 'Valetes', Q: 'Damas', K: 'Reis', A: 'Ases' }
export const MIN_JOGADORES = 2
export const MAX_JOGADORES = 8
export const CARTAS_NA_MAO = 5
export const MAX_POR_JOGADA = 3
export const CAMARAS = 6

export const dizer = (n, valor) => `${n} ${n === 1 ? NOMES[valor] : PLURAIS[valor]}`

export function baralho(jogadores) {
  // até 4 jogadores: 6 de cada + 2 coringas; de 5 a 8, dois baralhos
  const vezes = jogadores > 4 ? 2 : 1
  const cartas = []
  for (const v of VALORES) for (let i = 0; i < 6 * vezes; i++) cartas.push(v)
  for (let i = 0; i < 2 * vezes; i++) cartas.push(CORINGA)
  return cartas
}

function embaralhar(lista, sorte) {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const copia = (e) => JSON.parse(JSON.stringify(e))
const achar = (e, id) => e.jogadores.find((j) => j.id === id)
export const vivos = (e) => e.jogadores.filter((j) => j.vivo)

// próximo vivo depois de `id` que passa no filtro (sentido horário = ordem da lista)
function proximo(e, id, filtro = () => true) {
  const i = e.jogadores.findIndex((j) => j.id === id)
  for (let k = 1; k <= e.jogadores.length; k++) {
    const j = e.jogadores[(i + k) % e.jogadores.length]
    if (j.vivo && filtro(j)) return j
  }
  return null
}

// Quem é o único com cartas não pode mais jogar: tem que duvidar.
export function obrigadoADuvidar(e) {
  return e.fase === 'jogando' && !!e.ultima && !e.jogadores.some((j) => j.vivo && j.id !== e.vez && j.mao.length)
}

function distribuir(e, quemComeca, sorte) {
  const cartas = embaralhar(baralho(e.jogadores.length), sorte)
  for (const j of e.jogadores) j.mao = j.vivo ? cartas.splice(0, CARTAS_NA_MAO) : []
  const antes = e.mesa
  const opcoes = VALORES.filter((v) => v !== antes)
  e.mesa = opcoes[Math.floor(sorte() * opcoes.length)]
  e.vez = quemComeca
  e.ultima = null
  e.duvida = null
  e.tiro = null
  e.pilha = 0
  e.rodada += 1
  e.fase = 'anuncio'
  e.turno += 1
}

export function novaPartida(participantes, sorte = Math.random) {
  if (participantes.length < MIN_JOGADORES || participantes.length > MAX_JOGADORES) throw new Error('número de jogadores inválido')
  const e = {
    jogadores: participantes.map((p) => ({ id: p.id, nome: p.nome, bicho: p.bicho, vivo: true, mao: [], bala: Math.floor(sorte() * CAMARAS), disparos: 0 })),
    rodada: 0,
    turno: 0,
    mesa: null,
    vencedor: null,
  }
  distribuir(e, e.jogadores[Math.floor(sorte() * e.jogadores.length)].id, sorte)
  return e
}

export function comecarRodada(estado) {
  if (estado.fase !== 'anuncio') return estado
  return { ...estado, fase: 'jogando' }
}

// `indices`: posições das cartas na mão. Devolve null se a jogada não vale.
export function jogar(estado, id, indices) {
  if (estado.fase !== 'jogando' || estado.vez !== id || obrigadoADuvidar(estado)) return null
  if (!Array.isArray(indices) || indices.length < 1 || indices.length > MAX_POR_JOGADA) return null
  const e = copia(estado)
  const j = achar(e, id)
  const unicos = new Set(indices)
  if (unicos.size !== indices.length || indices.some((i) => !Number.isInteger(i) || i < 0 || i >= j.mao.length)) return null
  const cartas = indices.map((i) => j.mao[i])
  j.mao = j.mao.filter((_, i) => !unicos.has(i))
  e.ultima = { de: id, cartas }
  e.pilha += cartas.length
  e.vez = proximo(e, id, (x) => x.mao.length > 0)?.id ?? proximo(e, id).id
  e.turno += 1
  return e
}

export function duvidar(estado, id) {
  if (estado.fase !== 'jogando' || estado.vez !== id || !estado.ultima) return null
  const e = copia(estado)
  const mentiu = e.ultima.cartas.some((c) => c !== e.mesa && c !== CORINGA)
  e.duvida = { quem: id, acusado: e.ultima.de, cartas: e.ultima.cartas, mentiu, perdedor: mentiu ? e.ultima.de : id }
  e.fase = 'revelando'
  e.turno += 1
  return e
}

export function mirar(estado) {
  if (estado.fase !== 'revelando') return estado
  const perdedor = achar(estado, estado.duvida.perdedor)
  return { ...estado, fase: 'mirando', tiro: { de: perdedor.id, camara: perdedor.disparos + 1, fatal: perdedor.disparos === perdedor.bala }, turno: estado.turno + 1 }
}

export function disparar(estado) {
  if (estado.fase !== 'mirando') return estado
  const e = copia(estado)
  const j = achar(e, e.tiro.de)
  j.disparos += 1
  if (e.tiro.fatal) { j.vivo = false; j.mao = [] }
  e.fase = 'disparo'
  e.turno += 1
  return e
}

export function seguir(estado, sorte = Math.random) {
  if (estado.fase !== 'disparo') return estado
  const e = copia(estado)
  const restam = vivos(e)
  if (restam.length === 1) {
    e.fase = 'fim'
    e.vencedor = restam[0].id
    e.turno += 1
    return e
  }
  const perdedor = achar(e, e.tiro.de)
  distribuir(e, perdedor.vivo ? perdedor.id : proximo(e, perdedor.id).id, sorte)
  return e
}

// Jogada automática para quem caiu ou demorou demais.
export function jogadaAutomatica(estado, sorte = Math.random) {
  if (estado.fase !== 'jogando') return estado
  if (obrigadoADuvidar(estado)) return duvidar(estado, estado.vez)
  const j = achar(estado, estado.vez)
  return jogar(estado, estado.vez, [Math.floor(sorte() * j.mao.length)])
}

// O que todo mundo pode ver. Mãos, balas e o resultado do tiro antes da hora ficam de fora.
export function publico(e) {
  if (!e) return null
  const aberto = ['revelando', 'mirando', 'disparo'].includes(e.fase)
  return {
    fase: e.fase,
    rodada: e.rodada,
    turno: e.turno,
    mesa: e.mesa,
    vez: e.vez,
    pilha: e.pilha,
    vencedor: e.vencedor,
    obrigado: obrigadoADuvidar(e),
    ultima: e.ultima ? { de: e.ultima.de, quantas: e.ultima.cartas.length } : null,
    duvida: aberto ? e.duvida : null,
    tiro: e.fase === 'mirando' ? { de: e.tiro.de, camara: e.tiro.camara } : e.fase === 'disparo' ? e.tiro : null,
    jogadores: e.jogadores.map((j) => ({ id: j.id, nome: j.nome, bicho: j.bicho, vivo: j.vivo, cartas: j.mao.length, disparos: j.disparos })),
  }
}
