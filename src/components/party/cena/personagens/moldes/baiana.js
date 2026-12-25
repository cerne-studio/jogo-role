import { aro, bola, comTinta, pos } from '../../../../kart/cena/geo.js'
import { esculpir } from '../../../../kart/cena/escultura.js'
import { cap, elip, par } from '../../../../kart/cena/pilotos.js'
import { aba, babado, bacia, bocaTriste, bocona, braco, cabeca, cano, corado, descalco, mao, nariz, olhos, olhosFechados, perna, sobrancelhas, tronco } from '../fabrica.js'

const PELE = '#8a5232', BRANCO = '#fffaf0', RENDA = '#eadcc4', OURO = '#f4b824'
const FIOS = [[0.045, 0.125, ['#e5322d', '#ffffff']], [0.095, 0.15, ['#ffc91f', '#1f9e4d']], [0.15, 0.17, ['#2b7de0', '#ffffff', '#e5322d']]]

// Colares de contas, deitados sobre o peito
const colares = () => FIOS.flatMap(([desce, larg, cores], k) => Array.from({ length: 9 + k }, (_, i) => {
  const t = i / (8 + k) * 2 - 1, x = t * larg, y = 0.955 - (1 - t * t) * desce * 1.25
  return pos(bola(0.0215, cores[i % cores.length], 1, 1, 1, 6), x, y, 0.028 + 0.185 * Math.sqrt(Math.max(0, 1 - (x / 0.25) ** 2 - ((y - 0.79) / 0.29) ** 2)))
}))
const fita = (a, r = 0.05) => cano(a.map((p) => [...p, r, BRANCO]), BRANCO, { voltas: 8, passos: 8, ponta: [0.6, 0.6], material: [0.85, 0, 0] })

export function baiana() {
  const rosto = cabeca(PELE, { queixo: [0.235, 0.14, 0.21], bochecha: 1.12 })
  return [
    ['cabeca', rosto, nariz('#743f27', 0.056), ...corado(rosto, '#b0573d'),
      ...par((l) => pos(aro(0.062, 0.014, OURO, 16), l * 0.392, 1.185, 0.03, 0, l * 0.5)),
      // turbante: base e voltas cruzadas na testa
      esculpir([elip([0, 1.6, -0.035], [0.385, 0.185, 0.35], BRANCO, { k: 0.04 }), elip([0, 1.44, -0.17], [0.36, 0.25, 0.23], BRANCO, { k: 0.05 })], { passo: 0.052, material: [0.85, 0, 0] }),
      fita([[-0.375, 1.5, 0.06], [-0.23, 1.575, 0.265], [0, 1.655, 0.335], [0.22, 1.715, 0.2], [0.3, 1.72, 0]]), fita([[0.375, 1.5, 0.06], [0.23, 1.575, 0.265], [0, 1.655, 0.335], [-0.22, 1.715, 0.2], [-0.3, 1.72, 0]]),
      comTinta(aba([0, 1.525, -0.02], [0, 0.97, 0.12], 0.366, 0.014, '#ffffff', { voltas: 26, oval: 0.94 }))],
    ...olhos('#3a1f12', { cilios: true, r: 0.08 }), olhosFechados(), ...sobrancelhas('#23130d', { r: 0.018 }),
    ['sorriso', ...bocona(rosto, { y: 1.195, w: 0.12, h: 0.085 })], ['aberta', ...bocona(rosto, { y: 1.205, w: 0.135, h: 0.125 })], bocaTriste(),
    // laço alto do turbante, com a ponta de renda
    ['solto', pos(babado([0, 0.06], [0.13, 0.2], BRANCO, { beira: RENDA, ondas: 8, voltas: 32, amp: 0.028 }), 0, 1.72, 0.06),
      esculpir([elip([0, 1.77, 0.05], [0.12, 0.1, 0.12], BRANCO, { k: 0.02 }), cap([-0.03, 1.8, 0.05], [-0.12, 1.92, 0.03], [0.07, 0.035], BRANCO, { k: 0.03 }), cap([0.03, 1.8, 0.05], [0.13, 1.9, 0.03], [0.07, 0.035], BRANCO, { k: 0.03 })], { passo: 0.0416, material: [0.85, 0, 0] })],
    ['tronco', tronco(BRANCO, { barriga: 1.1 }), esculpir([elip([0, 0.945, 0.005], [0.19, 0.075, 0.15], PELE)], { passo: 0.052, material: [0.62, 0, 0] }),
      babado([0.945, 0.17], [0.835, 0.3], BRANCO, { beira: RENDA, ondas: 11, voltas: 44, amp: 0.016, fundo: 0.8 }), ...colares()],
    bacia(BRANCO, 1.05),
    ...par((l) => braco(l, PELE, { manga: BRANCO, punho: RENDA, r: 0.084 })),
    ...par((l) => ['ante' + (l > 0 ? 'E' : 'D'), mao(l, PELE, 'solta'), ...[0, 0.03, 0.06].map((d, i) => aba([l * (0.366 - d * 0.1), 0.595 + d, 0.01], [l * 0.12, -0.99], 0.085, 0.009, i === 1 ? BRANCO : OURO, { material: i === 1 ? [0.6, 0, 0] : [0.35, 0.35, 0] }))]),
    // saia rodada em três babados de renda
    ['pende', babado([0.66, 0.19], [0.43, 0.345], BRANCO, { beira: RENDA, ondas: 10 }), babado([0.5, 0.28], [0.28, 0.42], BRANCO, { beira: RENDA, ondas: 12, voltas: 48 }), babado([0.35, 0.35], [0.12, 0.485], BRANCO, { beira: RENDA, ondas: 14, voltas: 56 })],
    ['quadril', comTinta(aba([0, 0.655, 0], [0, 1], 0.232, 0.026, '#ffffff', { voltas: 24, oval: 0.88 }))],
    ...par((l) => perna(l, PELE)), ...par((l) => descalco(l, PELE, [aba([l * 0.122, 0.085, 0.1], [0, 0.45, 0.9], 0.081, 0.016, BRANCO, { oval: 0.75 })])),
  ]
}
