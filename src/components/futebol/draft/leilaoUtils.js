// Regras do leilão do lado da tela (puro, sem React nem Supabase). Quem decide de verdade é o servidor (db/046);
// aqui só se calcula o que mostrar e o que liberar.

export const COMPRAS = 15
export const SLOTS_BANCO = [12, 13, 14, 15]
export const ROTULO_BANCO = { 12: 'GOL', 13: 'DEF', 14: 'MEI', 15: 'ATA' }
export const ACEITA_BANCO = {
  12: ['GK'],
  13: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  14: ['CDM', 'CM', 'CAM', 'LM', 'RM'],
  15: ['ST', 'CF', 'LW', 'RW'],
}
const TITULARES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

export const slotsCheios = (time) => new Set([...(time?.picks ?? []), ...(time?.banco ?? [])].map((p) => p.slot))

// Banco só abre quando os 11 estão cheios.
export function vagasAbertas(cheios) {
  const titulares = TITULARES.filter((s) => !cheios.has(s))
  return titulares.length ? titulares : SLOTS_BANCO.filter((s) => !cheios.has(s))
}

// `aceitaDoSlot(slot)` devolve as posições aceitas por um titular (vem da formação).
export function vagasCompativeis(posicoes, cheios, aceitaDoSlot) {
  return vagasAbertas(cheios).filter((s) => (ACEITA_BANCO[s] ?? aceitaDoSlot(s) ?? []).some((p) => (posicoes ?? []).includes(p)))
}

// Maior lance possível: guarda 1 moeda para cada uma das outras compras que faltam.
export function calcularTeto(saldo, comprados, compras = COMPRAS) {
  const faltam = compras - comprados
  return faltam <= 0 ? 0 : Math.max(0, saldo - (faltam - 1))
}

export const lanceMinimo = (leilao) => (leilao.valor == null ? leilao.abertura : leilao.valor + 1)

// Botões +1, +5 e +10: somam sobre o lance atual (sem lance, sobre abertura - 1).
export const lanceRapido = (leilao, soma) => (leilao.valor ?? leilao.abertura - 1) + soma

export function erroDoLance(valor, minimo, teto) {
  if (!Number.isInteger(valor) || valor < minimo) return 'valor'
  if (valor > teto) return 'teto'
  return null
}

export function textoDoMotivo(motivo, teto) {
  const textos = {
    lote: 'Esse jogador já saiu do leilão.',
    jogada: 'O leilão andou antes do seu lance. Confira o valor.',
    vez: 'Ainda não é a sua vez.',
    cedo: 'O lote ainda está abrindo.',
    tempo: 'Tempo esgotado.',
    valor: 'Lance baixo demais.',
    teto: `Seu teto é ${teto ?? 0}: sobra 1 moeda para cada vaga que falta.`,
    pausa: 'Leilão retomado. Envie de novo.',
    lider: 'Quem está na frente não pode passar.',
  }
  return textos[motivo] ?? 'O servidor recusou a jogada.'
}

export function leilaoValido(l) {
  return !!(l && l.jogador && l.part && Array.isArray(l.ordem) && Number.isInteger(l.lote) && Number.isInteger(l.jogada) && Number.isFinite(Date.parse(l.prazo)))
}

// Situação de quem está olhando a tela. `semVaga` só quando a tela sabe que o jogador não cabe no time.
export function situacao(leilao, userId, semVaga = false) {
  const eu = leilao.part[userId]
  if (!eu) return 'fora'
  if (eu.ausente) return 'ausente'
  if (eu.comprados >= (leilao.compras ?? COMPRAS)) return 'completo' // antes da pausa: quem completou não a retoma
  if (leilao.pausado) return 'pausa'
  if (leilao.lider === userId) return 'lider'
  if ((leilao.passaram ?? []).includes(userId)) return 'passou'
  if (semVaga) return 'semvaga'
  if (calcularTeto(eu.saldo, eu.comprados, leilao.compras) < lanceMinimo(leilao)) return 'semmoeda'
  return leilao.vez === userId ? 'minhavez' : 'espera'
}

// Conta o lote atual. `sozinho` (lotes extras de quem ficou só com vaga) encurta o fim.
export const lotesRestantes = (l) => Math.max(0, Math.min((l.lotes_max ?? 0) - l.lote + 1, l.sozinho ?? Infinity))

// Resultado do lote que acabou de fechar (mostrado enquanto o próximo abre).
export const resultadoAnterior = (l) => (l.hist ?? []).find((h) => h.lote === l.lote - 1) ?? null

export const lancesDoMaior = (l) => [...(l.lances ?? [])].sort((a, b) => b.v - a.v)

// Quanto passou da hora de chamar fd_avancar (ms). Na vez, 1 s de folga; na pausa, o próprio prazo.
// Sala sem leilão (aberta antes da atualização) precisa chamar já: é essa chamada que a migra.
export function atrasoDoLeilao(leilao, agora) {
  if (!leilao) return Infinity
  const prazo = Date.parse(leilao.prazo)
  if (!Number.isFinite(prazo)) return null
  return agora - (prazo + (leilao.pausado ? 0 : 1000))
}

export const chaveDoAvanco = (leilao) => (leilao ? `${leilao.jogada}:${!!leilao.pausado}:${leilao.prazo}` : 'sem-leilao')
