// Regras do Golpe. Funções puras: cada jogada devolve um estado novo, ou o mesmo se não vale.
export const MIN_JOGADORES = 3
export const MAX_JOGADORES = 8

export const PAPEIS = {
  tesoureiro: { nome: 'Tesoureiro', cor: '#2ee6c5', poder: 'Pega 3 moedas. Barra a ajuda dos outros.' },
  ladrao: { nome: 'Ladrão', cor: '#58a9ff', poder: 'Rouba 2 moedas. Barra outro ladrão.' },
  matador: { nome: 'Matador', cor: '#ff5a6e', poder: 'Paga 3 e derruba um cargo.' },
  guarda: { nome: 'Guarda-costas', cor: '#ffc857', poder: 'Barra o matador.' },
  informante: { nome: 'Informante', cor: '#b48cff', poder: 'Troca cartas com o baralho. Barra o ladrão.' },
}
export const CARGOS = Object.keys(PAPEIS)

// papel: quem a pessoa diz ter (pode ser mentira). bloqueiam: cargos que barram a ação.
export const ACOES = {
  salario: { nome: 'Salário', efeito: '+1 moeda' },
  ajuda: { nome: 'Ajuda de custo', efeito: '+2 moedas', bloqueiam: ['tesoureiro'] },
  golpe: { nome: 'Dar o golpe', efeito: 'paga 7, sem defesa', custo: 7, alvo: true },
  tesoureiro: { nome: 'Tesouro', efeito: '+3 moedas', papel: 'tesoureiro' },
  ladrao: { nome: 'Roubar', efeito: 'tira 2 de alguém', papel: 'ladrao', alvo: true, bloqueiam: ['ladrao', 'informante'] },
  matador: { nome: 'Matar', efeito: 'paga 3', papel: 'matador', custo: 3, alvo: true, bloqueiam: ['guarda'] },
  informante: { nome: 'Trocar cartas', efeito: 'com o baralho', papel: 'informante' },
}

function embaralhar(lista, sorte) {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function novaPartida(pessoas, sorte = Math.random) {
  const copias = pessoas.length > 6 ? 4 : 3
  const baralho = embaralhar(CARGOS.flatMap((p) => Array(copias).fill(p)), sorte)
  const jogadores = pessoas.map(({ id, nome }) => ({ id, nome, moedas: 2, cartas: [{ p: baralho.pop(), morta: false }, { p: baralho.pop(), morta: false }] }))
  return {
    jogadores, baralho, semente: Math.floor(sorte() * 2147483646) + 1,
    vez: jogadores[Math.floor(sorte() * jogadores.length)].id,
    fase: 'acao', acao: null, bloqueio: null, passaram: [], perder: null, troca: null,
    log: [], seq: 1, vencedor: null,
  }
}

export const pessoa = (j, id) => j.jogadores.find((x) => x.id === id)
export const vivo = (x) => !!x && x.cartas.some((c) => !c.morta)
export const vivos = (j) => j.jogadores.filter(vivo)
const nome = (j, id) => pessoa(j, id).nome
const temCargo = (x, papel) => x.cartas.some((c) => !c.morta && c.p === papel)

// aleatório reproduzível guardado no estado, para as funções continuarem puras
function sortear(j) {
  const semente = (j.semente * 48271) % 2147483647
  return [semente / 2147483647, semente]
}

const copiar = (j) => ({
  ...j, jogadores: j.jogadores.map((x) => ({ ...x, cartas: x.cartas.map((c) => ({ ...c })) })),
  baralho: [...j.baralho], log: [...j.log], seq: j.seq + 1,
})
const anotar = (j, texto) => { j.log = [...j.log, texto].slice(-8) }

// devolve a carta mostrada ao baralho e dá outra
function renovar(j, id, papel) {
  const carta = pessoa(j, id).cartas.find((c) => !c.morta && c.p === papel)
  let s = j.semente
  j.baralho = embaralhar([...j.baralho, papel], () => { s = (s * 48271) % 2147483647; return s / 2147483647 })
  j.semente = s
  carta.p = j.baralho.pop()
}

/** Quem ainda pode reagir: precisa que todos eles deixem passar. */
export function esperando(j) {
  if (j.fase === 'bloqueio') return vivos(j).filter((x) => x.id !== j.bloqueio.de && !j.passaram.includes(x.id)).map((x) => x.id)
  if (j.fase !== 'reacao') return []
  // depois de uma dúvida perdida só resta ao alvo bloquear
  const quem = j.acao.semDuvida && ACOES[j.acao.tipo].alvo ? [j.acao.alvo] : vivos(j).map((x) => x.id)
  return quem.filter((id) => id !== j.acao.de && !j.passaram.includes(id) && vivo(pessoa(j, id)))
}

export const podeDuvidar = (j, id) => {
  if (!vivo(pessoa(j, id)) || !esperando(j).includes(id)) return false
  return j.fase === 'bloqueio' || (!!ACOES[j.acao.tipo].papel && !j.acao.semDuvida)
}

/** Com quais cargos `id` pode barrar a ação agora. */
export function podeBloquear(j, id) {
  if (j.fase !== 'reacao' || !esperando(j).includes(id)) return []
  const acao = ACOES[j.acao.tipo]
  if (acao.alvo && j.acao.alvo !== id) return []
  return acao.bloqueiam ?? []
}

function fimDaVez(j) {
  const restam = vivos(j)
  Object.assign(j, { acao: null, bloqueio: null, passaram: [], perder: null, troca: null })
  if (restam.length === 1) {
    j.fase = 'fim'
    j.vencedor = restam[0].id
    anotar(j, `${restam[0].nome} ficou com o poder.`)
    return j
  }
  const ordem = j.jogadores
  let i = ordem.findIndex((x) => x.id === j.vez)
  do i = (i + 1) % ordem.length
  while (!vivo(ordem[i]))
  j.vez = ordem[i].id
  j.fase = 'acao'
  return j
}

// o que acontece depois de alguém perder uma carta
function seguir(j, depois) {
  if (vivos(j).length === 1) return fimDaVez(j)
  if (depois === 'resolver') return resolver(j)
  if (depois === 'posDuvida') {
    const acao = ACOES[j.acao.tipo]
    if (acao.bloqueiam && (!acao.alvo || vivo(pessoa(j, j.acao.alvo)))) {
      Object.assign(j, { fase: 'reacao', passaram: [], bloqueio: null })
      j.acao = { ...j.acao, semDuvida: true }
      return j
    }
    return resolver(j)
  }
  return fimDaVez(j)
}

function mandarPerder(j, quem, depois) {
  const x = pessoa(j, quem)
  const abertas = x.cartas.filter((c) => !c.morta)
  if (abertas.length === 0) return seguir(j, depois)
  if (abertas.length === 1) {
    abertas[0].morta = true
    anotar(j, `${x.nome} saiu do jogo (era ${PAPEIS[abertas[0].p].nome}).`)
    return seguir(j, depois)
  }
  Object.assign(j, { fase: 'perder', perder: { quem, depois }, passaram: [] })
  return j
}

function resolver(j) {
  const { tipo, de, alvo } = j.acao
  const eu = pessoa(j, de)
  if (!vivo(eu)) return fimDaVez(j)
  if (tipo === 'salario') eu.moedas += 1
  else if (tipo === 'ajuda') eu.moedas += 2
  else if (tipo === 'tesoureiro') eu.moedas += 3
  else if (tipo === 'ladrao') {
    const outro = pessoa(j, alvo)
    const n = Math.min(2, outro.moedas)
    outro.moedas -= n
    eu.moedas += n
    anotar(j, `${eu.nome} levou ${n} de ${outro.nome}.`)
  } else if (tipo === 'golpe' || tipo === 'matador') {
    return mandarPerder(j, alvo, 'fim')
  } else if (tipo === 'informante') {
    const novas = [j.baralho.pop(), j.baralho.pop()].filter(Boolean)
    const abertas = eu.cartas.filter((c) => !c.morta).map((c) => c.p)
    Object.assign(j, { fase: 'troca', troca: { quem: de, opcoes: [...abertas, ...novas], ficam: abertas.length }, passaram: [] })
    return j
  }
  return fimDaVez(j)
}

export function agir(j, de, tipo, alvo = null) {
  const acao = ACOES[tipo]
  const eu = pessoa(j, de)
  if (j.fase !== 'acao' || j.vez !== de || !acao || !vivo(eu)) return j
  if (eu.moedas >= 10 && tipo !== 'golpe') return j
  if ((acao.custo ?? 0) > eu.moedas) return j
  if (acao.alvo && (alvo === de || !vivo(pessoa(j, alvo)))) return j
  const n = copiar(j)
  pessoa(n, de).moedas -= acao.custo ?? 0
  n.acao = { tipo, de, alvo: acao.alvo ? alvo : null }
  n.passaram = []
  anotar(n, `${eu.nome}: ${acao.nome}${acao.alvo ? ` em ${nome(n, alvo)}` : ''}${acao.papel ? ` (diz ser ${PAPEIS[acao.papel].nome})` : ''}.`)
  if (tipo === 'salario' || tipo === 'golpe') return resolver(n)
  n.fase = 'reacao'
  return n
}

export function passar(j, id) {
  if (!esperando(j).includes(id)) return j
  const n = copiar(j)
  n.passaram = [...n.passaram, id]
  if (esperando(n).length) return n
  if (n.fase === 'reacao') return resolver(n)
  anotar(n, `${nome(n, n.bloqueio.de)} barrou.`)
  return fimDaVez(n)
}

export function bloquear(j, id, papel) {
  if (!podeBloquear(j, id).includes(papel)) return j
  const n = copiar(j)
  Object.assign(n, { fase: 'bloqueio', bloqueio: { de: id, papel }, passaram: [] })
  anotar(n, `${nome(n, id)} tenta barrar (diz ser ${PAPEIS[papel].nome}).`)
  return n
}

export function duvidar(j, id) {
  if (!podeDuvidar(j, id)) return j
  const n = copiar(j)
  const noBloqueio = n.fase === 'bloqueio'
  const acusado = noBloqueio ? n.bloqueio.de : n.acao.de
  const papel = noBloqueio ? n.bloqueio.papel : ACOES[n.acao.tipo].papel
  if (temCargo(pessoa(n, acusado), papel)) {
    anotar(n, `${nome(n, id)} duvidou, mas ${nome(n, acusado)} era ${PAPEIS[papel].nome} mesmo.`)
    renovar(n, acusado, papel)
    // bloqueio verdadeiro: a ação morre. Ação verdadeira: segue, ainda sujeita a bloqueio.
    return mandarPerder(n, id, noBloqueio ? 'fim' : 'posDuvida')
  }
  anotar(n, `${nome(n, id)} pegou a mentira: ${nome(n, acusado)} não era ${PAPEIS[papel].nome}.`)
  // matador desmascarado não paga
  if (!noBloqueio) pessoa(n, acusado).moedas += ACOES[n.acao.tipo].custo ?? 0
  return mandarPerder(n, acusado, noBloqueio ? 'resolver' : 'fim')
}

export function perder(j, id, indice) {
  if (j.fase !== 'perder' || j.perder.quem !== id || pessoa(j, id).cartas[indice]?.morta !== false) return j
  const n = copiar(j)
  const { depois } = n.perder
  const carta = pessoa(n, id).cartas[indice]
  carta.morta = true
  n.perder = null
  anotar(n, `${nome(n, id)} perdeu o ${PAPEIS[carta.p].nome}.`)
  return seguir(n, depois)
}

export function trocar(j, id, indices) {
  const t = j.troca
  if (j.fase !== 'troca' || t.quem !== id || !Array.isArray(indices)) return j
  const escolha = [...new Set(indices)].filter((i) => t.opcoes[i] !== undefined)
  if (escolha.length !== t.ficam) return j
  const n = copiar(j)
  const abertas = pessoa(n, id).cartas.filter((c) => !c.morta)
  abertas.forEach((c, k) => { c.p = t.opcoes[escolha[k]] })
  const [r, semente] = sortear(n)
  n.semente = semente
  const sobra = t.opcoes.filter((_, i) => !escolha.includes(i))
  const corte = Math.floor(r * n.baralho.length)
  n.baralho.splice(corte, 0, ...sobra)
  anotar(n, `${nome(n, id)} trocou as cartas.`)
  return fimDaVez(n)
}

// quem saiu da sala não pode travar a mesa: perde a vez das cartas
export function desistir(j, id) {
  if (!vivo(pessoa(j, id)) || j.fase === 'fim') return j
  const n = copiar(j)
  for (const c of pessoa(n, id).cartas) c.morta = true
  anotar(n, `${nome(n, id)} abandonou a mesa.`)
  if (vivos(n).length === 1 || n.vez === id || n.acao?.de === id || n.perder?.quem === id) return fimDaVez(n)
  return n
}
