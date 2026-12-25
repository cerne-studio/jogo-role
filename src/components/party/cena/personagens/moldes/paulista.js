import { aro, bola, caixa, comTinta, pos } from '../../../../kart/cena/geo.js'
import { esculpir } from '../../../../kart/cena/escultura.js'
import { elip, par } from '../../../../kart/cena/pilotos.js'
import { aba, bacia, bocaTriste, bocona, braco, cabeca, calcado, cano, casco, corado, dobra, mao, nariz, olhos, olhosFechados, perna, sobrancelhas, tronco } from '../fabrica.js'

const PELE = '#f0b48d', RAIZ = '#8a5a26', LOIRO = '#f3c04a', CLARO = '#ffdc82', CORAL = '#ff6a55', JEANS = '#3f73b8', PRETO = '#25242c', PRATA = '#dfe5ee'

// Mecha comprida e ondulada: raiz escura, ponta clara
const mecha = (pontos, r = 0.08) => cano(pontos.map((p, i) => [...p, r * (i === pontos.length - 1 ? 0.3 : i ? 1 : 0.8), i ? (i > pontos.length - 3 ? CLARO : LOIRO) : RAIZ]), LOIRO, { voltas: 8, passos: 10, ponta: [0.8, 1.3], material: [0.62, 0, 0] })

export function paulista() {
  const rosto = cabeca(PELE, { queixo: [0.2, 0.13, 0.195] }), blusa = esculpir([elip([0, 0.755, 0.004], [0.238, 0.17, 0.195], CORAL, { k: 0.04 }), elip([0, 0.665, 0.005], [0.236, 0.12, 0.196], CORAL, { k: 0.04 })], { passo: 0.0462, material: [0.8, 0, 0] })
  return [
    ['cabeca', rosto, nariz('#e58f70', 0.046), ...corado(rosto, '#f58a78'),
      casco(LOIRO, { testa: 1.58, tintas: [{ p: [0, 1.8, 0.02], r: [0.07, 0.16, 0.5], cor: RAIZ }] }),
      pos(aro(0.018, 0.005, PRATA, 10), -0.044, 1.268, 0.352, 0, -0.5), ...par((l) => pos(aro(0.055, 0.011, PRATA, 14), l * 0.375, 1.19, 0.12, 0, l * 0.4))],
    ...olhos('#7a4522', { r: 0.092, cilios: true }), olhosFechados(0.135, 1.37, 0.085), ...sobrancelhas('#8a5a2a', { r: 0.017, y: 1.525 }),
    ['sorriso', ...bocona(rosto, { y: 1.195, w: 0.125, h: 0.095 })], ['aberta', ...bocona(rosto, { y: 1.2, w: 0.14, h: 0.13 })], bocaTriste(),
    // franja aberta no meio e mechas da frente
    ['cabeca', ...par((l) => mecha([[l * 0.03, 1.765, 0.1], [l * 0.17, 1.7, 0.25], [l * 0.31, 1.55, 0.22], [l * 0.37, 1.4, 0.13]], 0.075))],
    [dobra('solto', 'cabeca', 1.02, 1.42), ...par((l) => [
      mecha([[l * 0.3, 1.58, 0.15], [l * 0.385, 1.4, 0.13], [l * 0.36, 1.22, 0.16], [l * 0.41, 1.05, 0.13], [l * 0.34, 0.9, 0.17], [l * 0.37, 0.77, 0.14]], 0.07),
      mecha([[l * 0.25, 1.66, -0.04], [l * 0.4, 1.42, 0], [l * 0.4, 1.2, -0.05], [l * 0.45, 1.0, -0.02], [l * 0.39, 0.84, -0.06], [l * 0.42, 0.7, -0.04]], 0.095)]).flat()],
    [dobra('solto2', 'solto', 0.72, 1.12), ...[-0.24, -0.08, 0.08, 0.24].map((x, i) => { const s = i % 2 ? 1 : -1; return mecha([[x * 0.8, 1.55, -0.26], [x * 1.1 + s * 0.02, 1.3, -0.34], [x * 1.2 - s * 0.03, 1.08, -0.31], [x * 1.25 + s * 0.03, 0.87, -0.35], [x * 1.2 - s * 0.03, 0.7, -0.31], [x * 1.2, 0.56, -0.33]], 0.115) })],
    ['tronco', tronco(PELE, { barriga: 0.95, quadril: PELE }), blusa,
      ...par((l) => cano([[l * 0.115, 0.84, 0.165, 0.026], [l * 0.13, 0.94, 0.115, 0.026], [l * 0.13, 0.985, 0, 0.026], [l * 0.125, 0.92, -0.12, 0.026], [l * 0.115, 0.82, -0.17, 0.026]], CORAL, { voltas: 7, passos: 9 })),
      // alça da bolsa atravessada
      cano([[-0.13, 0.985, 0.03, 0.017], [-0.07, 0.92, 0.165, 0.017], [0.06, 0.78, 0.212, 0.017], [0.19, 0.64, 0.15, 0.017], [0.25, 0.58, 0.05, 0.017]], PRETO, { voltas: 6, passos: 12 }),
      cano([[-0.13, 0.985, 0.03, 0.017], [-0.09, 0.92, -0.14, 0.017], [0.06, 0.78, -0.205, 0.017], [0.2, 0.64, -0.14, 0.017], [0.25, 0.58, -0.02, 0.017]], PRETO, { voltas: 6, passos: 10 })],
    ['pende', pos(caixa(0.1, 0.19, 0.24, PRETO, 0.04), 0.31, 0.5, 0.03, 0, 0, 0.08), comTinta(pos(caixa(0.112, 0.085, 0.25, '#ffffff', 0.03), 0.313, 0.555, 0.03, 0, 0, 0.08)), pos(bola(0.02, '#f4c33c', 0.6, 1, 1, 8), 0.374, 0.51, 0.03)],
    bacia(JEANS), ['quadril', aba([0, 0.61, 0.003], [0, 1], 0.226, 0.018, '#2f5a96', { voltas: 22, oval: 0.86 })],
    ...par((l) => braco(l, PELE, { r: 0.074 })),
    ['anteE', mao(1, PELE, 'solta'), aba([0.366, 0.597, 0.01], [0.12, -0.99], 0.079, 0.01, PRATA, { material: [0.35, 0.3, 0] })],
    ['anteD', mao(-1, PELE, 'segura'), comTinta(pos(caixa(0.115, 0.225, 0.026, '#ffffff', 0.012), -0.374, 0.43, -0.05)), pos(caixa(0.1, 0.205, 0.008, '#1a2233', 0.003), -0.374, 0.43, -0.064), pos(bola(0.012, '#1a2233', 1, 1, 0.5, 6), -0.408, 0.5, -0.036)],
    ...par((l) => perna(l, PELE, { calca: JEANS, bainha: 0.165, folga: 0.128, barra: '#b9d3f0' })), ...par((l) => calcado(l, '#ffffff', { sola: '#f1ede4', bico: '#ffffff', extra: [pos(caixa(0.232, 0.018, 0.392, '#ff8a70', 0.008), l * 0.124, 0.052, 0.052)] })),
  ]
}
