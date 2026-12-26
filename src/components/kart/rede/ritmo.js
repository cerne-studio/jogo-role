// Ritmo da reserva de broadcast. Estes valores são deliberadamente conservadores:
// com oito celulares, a pior janela de 1 s fica abaixo do teto Free de 100 envios.
export function ritmo(nReserva = 0, nSala = 0) {
  const oito = nReserva >= 8
  return {
    fotoHz: oito ? 3 : 4,
    entradaMs: oito ? 334 : 250,
    entradaMudouMs: oito ? 334 : 200,
    vivo: !oito,
    treme: !oito,
    estadoMs: oito ? 3000 : 900,
    // Uma foto no canal da sala custa 1 + N; no privado custa 2 por celular.
    privadoFoto: nSala > 0 && 2 * nSala < 1 + nSala,
  }
}

// Cada broadcast conta o envio e cada assinante. Modelo da pior janela móvel
// de 1 s na reserva: corrida com todos acelerando, oito entradas no lobby e largada.
export function piorJanelaReserva(n = 8) {
  const r = ritmo(n, n)
  const fotos = Math.ceil(r.fotoHz) * (r.privadoFoto ? 2 * n : 1 + n)
  const entradas = Math.ceil(1000 / r.entradaMs) * 2 * n
  const estado = 2 * n // mudança de fase/estado enviado uma vez na janela
  return {
    corrida: fotos + entradas + estado,
    entrando: 4 * n, // oi e confirmação individual, nos dois sentidos
    largada: fotos + entradas + estado,
  }
}
