import { mola } from './personagens/poses.js'

// Física só de enfeite: nada aqui decide o jogo. Dado e moedas são funções do tempo do evento (ms),
// então a pausa congela, recarregar a TV retoma no ponto certo e o resultado nunca muda. Sem three.
export const DADO_PARA = 2150 // dos 3000 ms do evento; depois o número segue sobre o personagem
const VOO = 540 // da mão ao pandeiro
export const dadoParou = (ev, agora) => agora >= ev.inicio + DADO_PARA

// Sorteio fixo por semente, de 0 a 1.
export const acaso = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

// Queda com quiques cada vez menores, parada em y = 0 no fim da duração.
// Devolve a altura, a força da última batida (0 antes da primeira) e há quantos ms ela foi.
export function quicar(t, { altura = 2, duracao = 1000, quiques = 3, resto = .55 } = {}) {
  if (t >= duracao) return { y: 0, forca: resto ** quiques, desde: t - duracao }
  let soma = 1
  for (let i = 1; i <= quiques; i++) soma += 2 * resto ** i
  const queda = duracao / soma
  if (t < queda) return { y: altura * (1 - (Math.max(0, t) / queda) ** 2), forca: 0, desde: 0 }
  let inicio = queda
  for (let i = 1; i <= quiques; i++) {
    const dura = 2 * queda * resto ** i
    if (t < inicio + dura) {
      const k = (t - inicio) / dura
      return { y: altura * resto ** (2 * i) * 4 * k * (1 - k), forca: resto ** (i - 1), desde: t - inicio }
    }
    inicio += dura
  }
  return { y: 0, forca: 0, desde: 0 }
}

// Arremesso do dado: arco da mão até o pandeiro, quiques com peso e parada.
// `lado` é a distância horizontal que falta (1 na mão, 0 parado; cai em POUSO); `giro` é a volta que falta (1 a 0).
const POUSO = .3
export function arremessar(t, duracao = DADO_PARA) {
  const chao = duracao - 150, resto = .6, quiques = 4, k = Math.min(1, Math.max(0, t / duracao)), giro = (1 - k) ** 1.7
  if (t < VOO) {
    const u = Math.max(0, t) / VOO
    return { y: .3 * (1 - u) + 6 * u * (1 - u), forca: 0, desde: 0, lado: 1 - (1 - POUSO) * u, giro }
  }
  let quicando = 0
  for (let i = 1; i <= quiques; i++) quicando += 2 * resto ** i
  const queda = (chao - VOO) / quicando
  return { ...quicar(t - VOO + queda, { altura: 5, duracao: queda * (1 + quicando), quiques, resto }), lado: POUSO * (1 - Math.min(1, (t - VOO) / (chao - VOO))) ** 2, giro }
}

// Achatar na batida e voltar balançando. Volume quase igual: o que perde em y ganha nos lados.
export function amassado({ forca, desde }, quanto = .3) {
  const a = forca * quanto * Math.exp(-desde / 80) * Math.cos(desde / 45)
  return { y: 1 - a, lado: 1 + a / 2 }
}

// Moeda i de n. Ganho: chove sobre o jogador. Perda: espirra dele para fora. Posição relativa aos pés.
export function moeda(i, n, t, ganho) {
  const atraso = i * 70, u = t - atraso, dura = 1300, giro = i * 2.4 + acaso(i) * .8
  const some = Math.max(0, Math.min(1, (2700 - t) / 300))
  if (u < 0 || !some) return { x: 0, y: 0, z: 0, giro: 0, escala: 0 }
  const k = Math.min(1, u / dura), raio = 1 + acaso(i + n) * .7
  const longe = ganho ? raio : raio * (.2 + 1.3 * (1 - (1 - k) ** 2))
  let y
  if (ganho) y = quicar(u, { altura: 4.2 + acaso(i + 9), duracao: dura, quiques: 3 }).y
  else { // sobe da cabeça antes de cair
    const sobe = 260, topo = 3.4 + acaso(i + 9) * .8
    y = u < sobe ? 1.6 + (topo - 1.6) * (1 - (1 - u / sobe) ** 2) : quicar(u - sobe, { altura: topo, duracao: dura - sobe }).y
  }
  return { x: Math.cos(giro) * longe, y, z: Math.sin(giro) * longe, giro: giro + (1 - (1 - k) ** 2) * 14, escala: Math.min(1, u / 90) * some }
}

// Palmeiras: mola com brisa; quem cai perto dá um tranco nelas. Devolve a inclinação em x e z (rad).
export function criarBalanco(lista) {
  const arvores = lista.map(({ x, z }, i) => ({ x, z, fase: i * 1.7, lado: { v: 0, d: 0 }, frente: { v: 0, d: 0 } }))
  return {
    empurrar(x, z, forca = 1) {
      for (const a of arvores) {
        const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz), f = forca * Math.max(0, 1 - d / 9) * 1.6
        if (d > 1e-3) { a.lado.d += dx / d * f; a.frente.d += dz / d * f }
      }
    },
    atualizar(tempo, dt) {
      const s = Math.min(.1, Math.max(0, dt / 1000))
      return arvores.map(a => {
        const brisa = .045 + .04 * Math.sin(tempo * .9 + a.fase) + .02 * Math.sin(tempo * 2.3 + a.fase * 2)
        return { lado: mola(a.lado, brisa, s, 40, 2.4), frente: mola(a.frente, brisa * .3, s, 40, 2.4) }
      })
    },
  }
}
