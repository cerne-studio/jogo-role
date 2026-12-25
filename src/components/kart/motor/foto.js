// Formato deliberadamente sem nomes repetidos por kart: uma foto precisa caber
// com folga no broadcast de reserva.
export const CAMPOS = [
  'x', 'y', 'z', 'ang', 'dir', 'v', 'vy', 'noAr', 'tAr', 'idx', 's', 'd', 'prog', 'chao',
  'drift', 'carga', 'turbo', 'forcaTurbo', 'manobra', 'pedido', 'truque', 'salto', 'rodando', 'imune', 'lento', 'afogado', 'giro', 'corte', 'gigante', 'jato', 'ima', 'congelado', 'grudado', 'achatado', 'invencivel', 'escudo', 'vacuo',
  'item', 'usos', 'roleta', 'volante', 'fora', 'ré', 'fatorBot', 'puloAntes', 'itemAntes', 'sacodeAntes', 'pos', 'habilidade', 'lugar', 'posto', 'voltasFeitas', 'inicioVolta', 'melhorVolta', 'tempoFinal', 'posFinal', 'pisouEm', 'imaAlvo', 'ausente', 'chegou', 'eliminado', 'bot',
]
const PRECISOS = new Set(['x', 'y', 'z', 'ang', 'dir'])
const redondo = (campo, v) => typeof v === 'number' && PRECISOS.has(campo) ? Math.round(v * 1000) / 1000 : v ?? null
const copiar = (o) => o == null ? o : JSON.parse(JSON.stringify(o))

export function fotografar(corrida, { k, n, acks = {}, entradas = {}, eventos = [], segurando = false, rapido = false } = {}) {
  const ks = corrida.karts.map((kart) => {
    const estado = CAMPOS.map((campo) => redondo(campo, kart[campo]))
    if (kart.humano) {
      const e = entradas[kart.id] ?? [0, 0]
      const a = acks[kart.id] ?? [0, 0]
      estado.push([Math.round(e.v ?? e[0] ?? 0), e.b ?? e[1] ?? 0], [a.n ?? a[0] ?? 0, a.idade ?? a[1] ?? 0])
    }
    return estado
  })
  return {
    t: 'f', k, n, p: corrida.passos, tempo: corrida.tempo, fase: corrida.fase, seg: !!segurando, rap: !!rapido, ks,
    pj: corrida.projeteis.map(copiar), ol: corrida.oleos.map(copiar), cx: corrida.caixas.reduce((lista, c, i) => { if (c.volta > corrida.tempo) lista.push([i, c.volta]); return lista }, []),
    ev: eventos, cruzaram: copiar(corrida.cruzaram), voltasCortadas: corrida.voltasCortadas, nChegaram: corrida.nChegaram, tVencedor: corrida.tVencedor ?? null, ultimo: corrida.ultimo,
  }
}

export function aplicar(corrida, foto, { exceto } = {}) {
  if (!foto?.ks) return corrida
  const fases = { largada: 0, correndo: 1, fim: 2 }
  for (let i = 0; i < corrida.karts.length; i++) {
    const kart = corrida.karts[i], estado = foto.ks[i]
    if (!estado || kart.id === exceto) continue
    CAMPOS.forEach((campo, j) => { if (estado[j] !== undefined) kart[campo] = copiar(estado[j]) })
    if (kart.humano) kart.entradaFoto = estado[CAMPOS.length] ?? kart.entradaFoto
  }
  const porId = (lista) => new Map(lista.map((o) => [o.id, o]))
  const casar = (nome, lista) => {
    const atuais = porId(corrida[nome])
    corrida[nome] = lista.map((novo) => Object.assign(atuais.get(novo.id) ?? {}, copiar(novo)))
  }
  casar('projeteis', foto.pj ?? [])
  casar('oleos', foto.ol ?? [])
  for (const caixa of corrida.caixas) caixa.volta = 0
  for (const [i, volta] of foto.cx ?? []) if (corrida.caixas[i]) corrida.caixas[i].volta = volta
  corrida.tempo = foto.tempo ?? corrida.tempo
  corrida.passos = Math.max(corrida.passos, foto.p ?? 0)
  if ((fases[foto.fase] ?? 0) > (fases[corrida.fase] ?? 0)) corrida.fase = foto.fase
  for (const campo of ['cruzaram', 'voltasCortadas', 'nChegaram', 'tVencedor', 'ultimo']) if (foto[campo] !== undefined) corrida[campo] = copiar(foto[campo])
  corrida.classificar()
  return corrida
}
