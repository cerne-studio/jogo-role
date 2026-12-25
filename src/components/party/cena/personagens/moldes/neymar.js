import { bola, comTinta, pos } from '../../../../kart/cena/geo.js'
import { esculpir } from '../../../../kart/cena/escultura.js'
import { cap, elip, par } from '../../../../kart/cena/pilotos.js'
import { aba, adesivo, bacia, bocaTriste, bocona, braco, cabeca, cano, calcado, corado, dez, mao, nariz, olhos, olhosFechados, oval, perna, sobrancelhas, traco, tronco } from '../fabrica.js'

const PELE = '#cf8d5f', BARBA = '#4a2c20', RASPADO = '#54352a', RAIZ = '#3b2318', LOIRO = '#f6cf62', AMARELO = '#ffd21c', VERDE = '#149a4a', AZUL = '#2258d6'

// Topete espetado: raiz escura e pontas loiras, curvas, jogadas para cima e para os lados
const MECHAS = [
  // x, z, para onde a ponta vai (x, z) e altura
  [-0.205, 0.15, -0.09, 0.1, 0.12], [-0.11, 0.215, -0.01, 0.13, 0.17], [0, 0.235, 0.07, 0.14, 0.21], [0.115, 0.21, 0.13, 0.11, 0.2], [0.21, 0.14, 0.17, 0.06, 0.15],
  [-0.22, 0.02, -0.12, 0.02, 0.13], [-0.12, 0.08, -0.02, 0.06, 0.21], [0.01, 0.1, 0.07, 0.06, 0.25], [0.125, 0.07, 0.13, 0.03, 0.23], [0.22, 0.02, 0.17, 0, 0.15],
  [-0.17, -0.12, -0.1, -0.08, 0.13], [-0.03, -0.08, 0.02, -0.06, 0.21], [0.11, -0.1, 0.1, -0.07, 0.19], [0, -0.2, 0.03, -0.12, 0.13], [0.17, -0.17, 0.12, -0.09, 0.12],
]
const topete = () => [
  esculpir([elip([0, 1.62, 0.02], [0.285, 0.115, 0.275], RAIZ, { k: 0.03 })], { passo: 0.0635, material: [0.8, 0, 0] }),
  ...MECHAS.map(([x, z, dx, dz, h]) => cano([[x * 0.95, 1.63, z * 0.95, 0.088, RAIZ], [x + dx * 0.1, 1.68, z + dz * 0.25, 0.088, '#a06c30'], [x + dx * 0.42, 1.7 + h * 0.5, z + dz * 0.7, 0.064, LOIRO], [x + dx * 1.15, 1.7 + h, z + dz * 0.9, 0.022, '#ffe08a']], LOIRO, { voltas: 7, passos: 5, ponta: [0.2, 1], material: [0.75, 0, 0] })),
]

export function neymar() {
  const rosto = cabeca(PELE, { queixo: [0.215, 0.135, 0.205], tintas: [
    ...par((l) => ({ p: [l * 0.37, 1.55, -0.06], r: [0.17, 0.17, 0.24], cor: RASPADO })),
    { p: [0, 1.5, -0.33], r: [0.4, 0.27, 0.2], cor: RASPADO },
    ...par((l) => ({ p: [l * 0.31, 1.19, 0.05], r: [0.1, 0.17, 0.11], cor: BARBA })),
    { p: [0, 1.035, 0.13], r: [0.3, 0.092, 0.24], cor: BARBA },
  ] })
  const camisa = tronco(AMARELO)
  const calcao = perna(1, PELE, { calca: AZUL, bainha: 0.32, folga: 0.13, barra: '#ffffff', meia: '#ffffff', alto: 0.22, faixa: VERDE })
  return [
    ['cabeca', rosto, nariz('#bd6f4c'), ...corado(rosto, '#d97e5b'),
      adesivo(rosto, oval(-0.06, 1.232, 0.062, 0.016, 0.14, 14), BARBA, { alto: 0.007 }), adesivo(rosto, oval(0.06, 1.232, 0.062, 0.016, -0.14, 14), BARBA, { alto: 0.007 }),
      ...par((l) => pos(bola(0.02, '#ffffff', 1, 1, 1, 8), l * 0.385, 1.255, 0.025)),
      ...[0, 1].map((i) => traco([[-0.337 + i * 0.008, 1.5 + i * 0.05, 0.13], [-0.36 + i * 0.012, 1.52 + i * 0.05, 0.02], [-0.345 + i * 0.012, 1.54 + i * 0.05, -0.1]], 0.008, PELE, { passos: 6, voltas: 4 }))],
    ...olhos('#4b2a17'), olhosFechados(), ...sobrancelhas('#2c1912', { r: 0.026, cai: 0.03 }),
    ['sorriso', ...bocona(rosto, { y: 1.19, w: 0.135, h: 0.105 })],
    ['aberta', ...bocona(rosto, { y: 1.2, w: 0.145, h: 0.13, lingua: false }),
      esculpir([cap([0, 1.115, 0.25], [0, 1.045, 0.345], 0.05, '#ee6468', { k: 0.02 }), cap([0, 1.07, 0.36], [0, 1.03, 0.385], 0.012, '#ee6468', { corta: true, k: 0.012 })], { passo: 0.0196, material: [0.35, 0, 0] })],
    bocaTriste(),
    ['solto', ...topete()],
    ['tronco', camisa, aba([0, 0.985, 0.004], [0, 1], 0.128, 0.016, VERDE), ...dez(camisa, 0, 0.8, 0.088, VERDE), ...dez(camisa, 0, 0.82, 0.1, VERDE, { costas: true })],
    bacia(AZUL),
    ...par((l) => braco(l, PELE, { manga: AMARELO, punho: VERDE, extra: l > 0 ? [0.695, 0.665].map((y) => aba([0.337 + (0.695 - y) * 0.35, y, 0.003], [0.3, -0.95], 0.0795, 0.004, '#6b4a3c')) : [aba([-0.343, 0.685, 0.003], [-0.3, -0.95], 0.0795, 0.009, '#6b4a3c')] })),
    ...par((l) => ['ante' + (l > 0 ? 'E' : 'D'), mao(l, PELE, 'aberta'), comTinta(aba([l * 0.366, 0.597, 0.01], [l * 0.12, -0.99], 0.083, 0.022, '#ffffff'))]),
    [...calcao, ...dez(calcao[2], 0.125, 0.41, 0.04, '#ffffff')],
    perna(-1, PELE, { calca: AZUL, bainha: 0.32, folga: 0.13, barra: '#ffffff', meia: '#ffffff', alto: 0.22, faixa: VERDE }),
    ...par((l) => calcado(l, '#ffcf1a', { sola: '#2b2b33', bico: '#ffe05c' })),
  ]
}
