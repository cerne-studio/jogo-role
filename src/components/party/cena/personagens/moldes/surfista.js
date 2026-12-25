import { aro, bola, caixa, comTinta, pos } from '../../../../kart/cena/geo.js'
import { esculpir } from '../../../../kart/cena/escultura.js'
import { elip, par } from '../../../../kart/cena/pilotos.js'
import { aba, adesivo, bacia, bocaTriste, bocona, braco, cabeca, cano, casco, corado, descalco, dobra, mao, nariz, olhos, olhosFechados, perna, sobrancelhas, traco, tronco } from '../fabrica.js'

const PELE = '#cb8557', CABELO = '#3d2417', MEL = '#8f5a2b', AZUL = '#12a5a0', AMARELO = '#ffc81e', OURO = '#f4b824'

// Mecha ondulada: raiz escura e ponta queimada de sol
const mecha = (pontos, r = 0.07) => cano(pontos.map((p, i) => [...p, r * (i === pontos.length - 1 ? 0.35 : 1 - i * 0.06), i < pontos.length - 2 ? CABELO : MEL]), CABELO, { voltas: 8, passos: 9, ponta: [0.8, 1.2], material: [0.68, 0, 0] })
// Crista de onda desenhada no peito
const ONDA = [[-0.17, 0.7], [-0.09, 0.71], [0, 0.7], [0.09, 0.71], [0.17, 0.72], [0.17, 0.77], [0.12, 0.8], [0.06, 0.79], [0.035, 0.825], [0.07, 0.85], [0.045, 0.885], [-0.02, 0.885], [-0.07, 0.845], [-0.11, 0.785], [-0.17, 0.75]]

export function surfista() {
  const rosto = cabeca(PELE, { queixo: [0.215, 0.135, 0.2] }), malha = tronco(AZUL)
  return [
    ['cabeca', rosto, nariz('#b8683f'), ...corado(rosto, '#d9734c'), casco(CABELO, { testa: 1.585, largo: 0.3 }),
      ...par((l) => pos(aro(0.042, 0.011, OURO, 14), l * 0.388, 1.2, 0.05, 0, l * 0.5)),
      // óculos brancos no alto da cabeça
      ...par((l) => [pos(aro(0.088, 0.022, '#ffffff', 18), l * 0.115, 1.67, 0.235, -0.85, l * 0.2), pos(bola(0.085, '#1b3550', 1, 1, 0.3, 12), l * 0.115, 1.668, 0.232, -0.85, l * 0.2), cano([[l * 0.2, 1.68, 0.21, 0.016], [l * 0.31, 1.64, 0.1, 0.016], [l * 0.37, 1.52, -0.04, 0.014]], '#ffffff', { voltas: 6, passos: 4 })]).flat(),
      pos(caixa(0.05, 0.026, 0.026, '#ffffff', 0.01), 0, 1.69, 0.245, -0.85),
      // meio coque
      esculpir([elip([0.02, 1.8, -0.13], [0.125, 0.105, 0.12], CABELO, { k: 0.03 }), elip([0.09, 1.87, -0.16], [0.05, 0.06, 0.05], MEL, { k: 0.03 })], { passo: 0.0485, material: [0.68, 0, 0] }), comTinta(aba([0.01, 1.745, -0.12], [0.1, 0.95, -0.2], 0.1, 0.012, '#ffffff'))],
    ...olhos('#3f7a4c'), olhosFechados(), ...sobrancelhas(CABELO, { r: 0.024 }),
    ['sorriso', ...bocona(rosto, { y: 1.2, w: 0.14, h: 0.1 })], ['aberta', ...bocona(rosto, { y: 1.205, w: 0.15, h: 0.135 })], bocaTriste(),
    [dobra('solto', 'cabeca', 1.05, 1.42), ...par((l) => [
      mecha([[l * 0.23, 1.66, 0.08], [l * 0.35, 1.5, 0.11], [l * 0.38, 1.32, 0.05], [l * 0.35, 1.16, 0.09], [l * 0.39, 1.0, 0.05], [l * 0.35, 0.88, 0.08]], 0.066),
      mecha([[l * 0.26, 1.62, -0.06], [l * 0.38, 1.42, -0.05], [l * 0.36, 1.2, -0.09], [l * 0.41, 1.02, -0.07], [l * 0.37, 0.86, -0.1]], 0.085),
      mecha([[l * 0.2, 1.5, -0.28], [l * 0.25, 1.28, -0.32], [l * 0.21, 1.08, -0.28], [l * 0.26, 0.92, -0.33], [l * 0.22, 0.78, -0.29]], 0.1)]).flat(),
    mecha([[0, 1.5, -0.32], [0.03, 1.26, -0.34], [-0.03, 1.04, -0.31], [0.03, 0.88, -0.35], [0, 0.74, -0.31]], 0.115)],
    ['tronco', malha, aba([0, 0.985, 0.004], [0, 1], 0.126, 0.016, '#0d7f7f'), adesivo(malha, ONDA, '#ffffff', { alto: 0.006, aneis: 5 }), traco([[-0.16, 0.73, 0.165], [-0.06, 0.74, 0.192], [0.05, 0.738, 0.192], [0.16, 0.752, 0.165]], 0.008, AZUL, { passos: 8, voltas: 4 }),
      // colar de conchas
      ...Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return pos(bola(0.02, i === 4 ? '#ffb59a' : '#fff4df', 1, 1.25, 0.8, 6), t * 0.125, 0.965 - (1 - t * t) * 0.045, 0.085 + (1 - t * t) * 0.075) })],
    // prancha nas costas, presa na diagonal
    ['tronco', esculpir([{ p: [-0.03, 0.88, -0.44], r: [0.25, 0.76, 0.05], cor: '#fff3d6', k: 0.01, rot: [0, 0, 0.16] }], { passo: 0.0578, material: [0.38, 0, 0],
      tintas: [{ p: [0.09, 1.5, -0.44], r: [0.4, 0.27, 0.3], cor: AZUL }, { p: [-0.15, 0.2, -0.44], r: [0.4, 0.25, 0.3], cor: AMARELO }] }), comTinta(pos(caixa(0.05, 1.18, 0.112, '#ffffff', 0.02), -0.03, 0.88, -0.44, 0, 0, 0.16))],
    bacia(AMARELO),
    ...par((l) => braco(l, PELE, { manga: AZUL, longa: true, punho: '#ffffff' })),
    ...par((l) => ['ante' + (l > 0 ? 'E' : 'D'), mao(l, PELE, l > 0 ? 'shaka' : 'solta')]),
    ...par((l) => perna(l, PELE, { calca: AMARELO, bainha: 0.33, folga: 0.13, barra: '#ffffff' })), ...par((l) => descalco(l, PELE)),
  ]
}
