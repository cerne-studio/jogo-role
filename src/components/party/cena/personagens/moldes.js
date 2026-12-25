import { aro, bola, caixa, comAcento, comTinta, cone, pos, tubo } from '../../../kart/cena/geo.js'
import { esculpir } from '../../../kart/cena/escultura.js'
import { cap, elip, olhos, par } from '../../../kart/cena/pilotos.js'
import { baiana } from './moldes/baiana.js'
import { neymar } from './moldes/neymar.js'
import { paulista } from './moldes/paulista.js'
import { rei } from './moldes/rei.js'
import { surfista } from './moldes/surfista.js'

// Moldes do elenco, em coordenadas absolutas na pose de descanso (ver esqueleto.js).
// Cada molde devolve [osso, ...peças]; `osso` também pode ser uma função (x, y, z) → [ossoA, ossoB, pesoB].
// Tinta 1 = cor do jogador, 2 = tom claro dela, 3 = anel do chão (cor cheia, sem escurecer).
const B = '#ffffff', PRETO = '#0c0d12', OURO = '#e8c14a', TRAJE = { material: [0.72, 0, 1] }
const LADO = (l) => (l > 0 ? 'E' : 'D')
const faixa = (v, a, b) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }
const roda = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i))
// Fita em volta de um chapéu de cantos redondos (q = raio do canto)
const fita = (rx, y, rz, q, g, z) => {
  // meio gomo de giro: nenhum vértice cai no eixo, onde o lado seria ambíguo
  const f = aro(1, g, B, 40).rotateZ(Math.PI / 40).rotateX(Math.PI / 2), p = f.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), w = p.getZ(i), d = Math.hypot(x, w), k = (q + d - 1) / d
    p.setXYZ(i, Math.sign(x) * (rx - q) + x * k, y + p.getY(i) * 1.5, Math.sign(w) * (rz - q) + w * k + z)
  }
  return comTinta(f)
}
const cinta = (rx, y, rz, g, cor, z = 0) => pos(aro(1, g / rx, cor, 40).scale(rx, rz, rx), 0, y, z, Math.PI / 2)

const anel = () => { const g = comTinta(pos(aro(0.44, 0.035, B, 40), 0, 0.03, 0, Math.PI / 2)), m = g.attributes.mat; for (let i = 0; i < m.count; i++) m.setXYZ(i, 0.35, 0, 3); return ['anel', g] }

function cabeca({ pele, corado, iris, cabelo, nariz = corado, extra = [], tintas = [], r = 0.08, larg = 1, sobrancelha = 0.032 }) {
  const [e, d] = olhos({ x: 0.125, y: 1.345, z: 0.268, r, iris })
  const arcoBoca = (centro) => aro(0.078, 0.0135, '#5b1f22', 16, 2.1).rotateZ(centro - 1.05)
  return [
    ['cabeca', esculpir([
      elip([0, 1.33, 0], [0.335 * larg, 0.325, 0.315], pele), ...par((l) => elip([l * 0.14, 1.215, 0.1], [0.17 * larg, 0.135, 0.18], pele, { k: 0.1 })),
      ...par((l) => elip([l * 0.335 * larg, 1.3, -0.01], [0.05, 0.075, 0.045], pele, { k: 0.03 })), cap([0, 0.96, 0], [0, 1.1, 0], 0.095, pele, { k: 0.05 }), ...extra,
    ], { passo: 0.04, tintas: [...par((l) => elip([l * 0.215, 1.225, 0.24], [0.062, 0.045, 0.12], corado)), ...tintas], material: [0.6, 0, 0] }), pos(bola(0.045, nariz, 1.15, 0.85, 0.95, 14), 0, 1.262, 0.325)],
    ['olhos', e[0], d[0]], ['pupilas', ...e.slice(1), ...d.slice(1)],
    ...par((l) => ['sobr' + LADO(l), pos(caixa(0.13, sobrancelha, 0.05, cabelo, 0.015), l * 0.125, 1.465, 0.28, -0.25, l * 0.3)]),
    ['sorriso', pos(arcoBoca(-Math.PI / 2), 0, 1.225, 0.292, 0.12)],
    ['triste', pos(arcoBoca(Math.PI / 2), 0, 1.115, 0.272, 0.12)],
    ['aberta', pos(bola(0.082, '#6b1a22', 1.05, 0.85, 0.4, 18), 0, 1.165, 0.276, 0.12), pos(caixa(0.1, 0.026, 0.022, B, 0.009), 0, 1.205, 0.303, 0.12), pos(bola(0.046, '#f0737f', 1.1, 0.6, 0.45, 12), 0, 1.128, 0.29, 0.12)],
  ]
}
function tronco({ larg = 1, extra = [], tintas = [], barriga = 0 }) {
  return ['tronco', esculpir([
    elip([0, 0.79, 0], [0.215 * larg, 0.24, 0.165 * larg], B, TRAJE), cap([-0.155 * larg, 0.895, 0], [0.155 * larg, 0.895, 0], 0.09, B, { ...TRAJE, k: 0.08 }), elip([0, 0.655 + barriga * 0.05, barriga * 0.05], [(0.21 + barriga * 0.02) * larg, 0.12 + barriga * 0.04, 0.17 * larg], B, { ...TRAJE, k: 0.08 }), ...extra,
  ], { passo: 0.04, tintas }), comAcento(pos(aro(0.108, 0.027, B, 22), 0, 0.99, 0.004, Math.PI / 2 + 0.12))]
}
const quadril = (cor, larg = 1) => ['quadril', esculpir([elip([0, 0.555, 0], [0.205 * larg, 0.105, 0.16 * larg], cor), ...par((l) => elip([l * 0.105, 0.53, 0], [0.11, 0.09, 0.12], cor, { k: 0.05 }))], { passo: 0.042, material: [0.75, 0, 0] })]
const peso = (a, b, y0, y1) => (x, y) => [a, b, 1 - faixa(y, y0, y1)]
// Perna inteira numa malha só; o joelho dobra em curva. meia(l): [altura, cor]
function pernas({ pele, calca, bainha = 0.37, meia, larg = 1 }) {
  return par((l) => {
    const x = l * 0.11, s = LADO(l), m = meia?.(l)
    return [peso('coxa' + s, 'canela' + s, 0.27, 0.39), esculpir([
      cap([x, 0.35, 0], [x, 0.12, 0], [0.07 * larg, 0.06 * larg], pele, { k: 0.02 }), cap([x, 0.54, 0], [x, bainha, 0], [0.105 * larg, 0.098 * larg], calca, { k: 0.02 }), m && cap([x, m[0], 0], [x, 0.12, 0], [0.076 * larg, 0.068 * larg], m[1], { k: 0.015 }),
    ], { passo: 0.036, material: [0.72, 0, 0] })]
  })
}
const pes = (cor, { sola = '#f4efe6', cadarco = null, grande = 1 } = {}) => par((l) => {
  const x = l * 0.115, c = typeof cor === 'function' ? cor(l) : cor
  return ['pe' + LADO(l), esculpir([
    elip([x, 0.082, 0.05], [0.084 * grande, 0.068, 0.135 * grande], c), elip([x, 0.115, -0.015], [0.075, 0.07, 0.078], c, { k: 0.04 }), sola && { t: 'bloco', p: [x, 0.024, 0.045], r: [0.082 * grande, 0.024, 0.142 * grande], canto: 0.022, cor: sola, k: 0.012 },
    { t: 'bloco', p: [x, -0.1, 0], r: [0.3, 0.1, 0.4], canto: 0.01, k: 0.005, corta: true },
  ], { passo: 0.034, material: [0.5, 0, 0] }), cadarco && [0.05, 0.085].map((z) => pos(caixa(0.075, 0.014, 0.018, cadarco, 0.006), x, 0.148 - (z - 0.05) * 0.35, z, 0.35))]
})
const pesDescalcos = (pele) => par((l) => ['pe' + LADO(l), esculpir([elip([l * 0.115, 0.05, 0.05], [0.068, 0.05, 0.125], pele), cap([l * 0.11, 0.13, 0], [l * 0.112, 0.06, -0.01], 0.06, pele, { k: 0.04 }), ...[-1, 0, 1].map((d) => elip([l * 0.115 + d * 0.042, 0.035, 0.165 - Math.abs(d) * 0.012], [0.026, 0.026, 0.03], pele, { k: 0.015 }))], { passo: 0.032, material: [0.62, 0, 0] })])
// manga: 'curta' | 'longa'
function bracos({ pele, luva = pele, manga = 'curta', larg = 1 }) {
  const longa = manga === 'longa', g = longa ? { cor: B, ...TRAJE } : { cor: pele }
  return par((l) => {
    const s = LADO(l)
    return [peso('braco' + s, 'ante' + s, 0.66, 0.78), esculpir([
      cap([l * 0.2, 0.9, 0], [l * 0.293, 0.775, 0], [0.09 * larg, 0.084 * larg], B, { ...TRAJE, k: 0.03 }), { ...cap([l * 0.3, 0.765, 0], [l * 0.33, 0.71, 0], 0.062 * larg, g.cor, g), k: 0.02 }, { ...cap([l * 0.33, 0.715, 0], [l * 0.365, 0.575, 0.012], [0.063 * larg, 0.054 * larg], g.cor, g), k: 0.02 },
      elip([l * 0.376, 0.5, 0.02], [0.066, 0.075, 0.068], luva, { k: 0.03 }), cap([l * 0.352, 0.525, 0.06], [l * 0.33, 0.487, 0.098], [0.03, 0.026], luva, { k: 0.025 }),
    ], { passo: 0.034, material: [0.62, 0, 0] })]
  })
}
const cachos = (n, rx, y, rz, r, cor, fase = 0, z = 0) => roda(n, (a) => elip([Math.cos(a + fase) * rx, y, Math.sin(a + fase) * rz + z], [r, r, r], cor, { k: 0.035 }))
// Tira o cabelo da frente do rosto
const recorte = (y = 1.24, z = 0.32, ry = 0.24, rx = 0.27) => elip([0, y, z], [rx, ry, 0.27], null, { k: 0.03, corta: true })
const LISO = [0.42, 0, 0], FOSCO = [0.82, 0, 0]

export const MOLDES = {
  neymar, baiana, surfista, paulista, rei,
  canela() {
    const P = '#b8744a', C = '#3a211a', meiao = '#f7f3e8'
    const gomos = roda(5, (a) => elip([0.158 * Math.cos(a + 0.3) * 0.88, 0.7 + 0.158 * Math.sin(a + 0.3) * 0.88, -0.41], [0.05, 0.05, 0.06], '#23262d'))
    return [
      ...cabeca({ pele: P, corado: '#a85a3c', iris: '#5b3518', cabelo: C, r: 0.084 }),
      ['cabeca',
        esculpir([elip([0, 1.44, -0.05], [0.33, 0.24, 0.3], C), ...cachos(9, 0.27, 1.55, 0.24, 0.1, C, 0.2, -0.04), ...cachos(5, 0.14, 1.67, 0.13, 0.105, C, 0.5, -0.03), ...cachos(7, 0.31, 1.42, 0.25, 0.085, C, 3.15 + 0.1, -0.1).filter((q) => q.p[2] < 0.06), recorte(1.27, 0.34, 0.215, 0.33)], { passo: 0.055, material: FOSCO }),
        comAcento(cinta(0.368, 1.5, 0.345, 0.034, B, -0.012)),
        ...par((l) => [[0.19, 1.262], [0.235, 1.275], [0.215, 1.236]].map(([x, y]) => pos(bola(0.0095, '#8a4a2c', 1, 1, 0.6, 6), l * x, y, 0.266 - (x - 0.19) * 0.5)))],
      tronco({ tintas: [{ t: 'bloco', p: [0, 0.76, 0], r: [0.055, 0.3, 0.3], canto: 0.01, cor: B, material: [0.72, 0, 2] }] }), quadril('#fbfaf5'), ...bracos({ pele: P }),
      ...pernas({ pele: P, calca: '#fbfaf5', meia: (l) => (l > 0 ? [0.29, meiao] : [0.17, meiao]) }), ...pes((l) => (l > 0 ? '#c6f135' : '#ff4f9a'), { sola: '#23262d', cadarco: B }),
      // bola na rede, pendurada nas costas
      ['solto', esculpir([elip([0, 0.7, -0.33], [0.158, 0.158, 0.158], '#f6f4ec')], { passo: 0.04, tintas: [...gomos, elip([0, 0.7, -0.5], [0.055, 0.055, 0.06], '#23262d')], material: [0.4, 0, 0] }), ...[0, 1, 2].map((i) => pos(aro(0.163, 0.007, '#e9d9a8', 22), 0, 0.7, -0.33, 0, (i * Math.PI) / 3)), pos(tubo(0.012, 0.012, 0.17, '#e9d9a8', 6), 0, 0.9, -0.255, 0.85)],
    ]
  },
  mare() {
    const P = '#d99a6c', C = '#eef0f2', S = '#cfd6dd', X = '#1f3a4d'
    const trancas = [[0.2, 1.24, -0.12], [0.25, 1.1, -0.1], [0.265, 0.97, -0.06], [0.26, 0.85, -0.02]]
    return [
      ...cabeca({ pele: P, corado: '#c97050', iris: '#2b8fa8', cabelo: S, r: 0.074 }),
      ['cabeca',
        esculpir([elip([0, 1.43, -0.05], [0.35, 0.26, 0.32], C), elip([0, 1.27, -0.14], [0.33, 0.24, 0.23], C, { k: 0.08 }), cap([-0.06, 1.62, 0.18], [0.25, 1.47, 0.2], [0.1, 0.05], C, { k: 0.05 }), cap([-0.08, 1.62, 0.16], [-0.29, 1.45, 0.14], [0.09, 0.05], S, { k: 0.05 }), recorte(1.235, 0.35, 0.25, 0.28)], { passo: 0.042, material: LISO }),
        // óculos escuros no alto da cabeça
        ...par((l) => [pos(bola(0.092, '#10141c', 1.1, 0.8, 0.35, 16), l * 0.115, 1.615, 0.235, -0.75), pos(aro(0.088, 0.014, '#ff7a59', 18).scale(1.1, 0.8, 1), l * 0.115, 1.615, 0.24, -0.75)]), pos(tubo(0.012, 0.012, 0.08, '#ff7a59', 6), 0, 1.625, 0.25, 0, 0, Math.PI / 2),
        pos(bola(0.03, OURO, 1, 1, 1, 10), -0.345, 1.215, 0.0), pos(elipse5('#ff5d8f'), -0.29, 1.4, 0.17, 0.1, -0.9)],
      ['solto', esculpir([...trancas.slice(1).map((b, i) => cap(trancas[i], b, [0.07 - i * 0.008, 0.062 - i * 0.01], i % 2 ? S : C, { k: 0.012 })), elip([0.257, 0.79, 0], [0.035, 0.055, 0.035], C, { k: 0.01 })], { passo: 0.036, material: LISO }), comAcento(pos(aro(0.04, 0.016, B, 12), 0.26, 0.835, -0.015, Math.PI / 2))],
      tronco({ tintas: [{ t: 'bloco', p: [0, 0.69, 0], r: [0.4, 0.055, 0.4], canto: 0.01, cor: B, material: [0.7, 0, 2] }] }), quadril(X), ...bracos({ pele: P, manga: 'longa' }), ...pernas({ pele: P, calca: X, bainha: 0.3 }), ...pesDescalcos(P),
      // prancha nas costas
      ['tronco', esculpir([{ p: [-0.02, 0.9, -0.27], r: [0.235, 0.74, 0.045], cor: '#ff7a59', k: 0.01, rot: [0, 0, 0.1] }, elip([0.045, 0.27, -0.31], [0.02, 0.08, 0.07], '#24b3a8', { k: 0.02 })], { passo: 0.05, material: [0.22, 0, 0], tintas: [{ t: 'bloco', p: [-0.03, 1.02, -0.26], r: [0.05, 1, 0.2], canto: 0.01, rot: [0, 0, 0.1], cor: '#fff3d6' }, { t: 'bloco', p: [0.03, 0.42, -0.26], r: [0.5, 0.05, 0.2], canto: 0.01, rot: [0, 0, 0.1], cor: '#24b3a8' }] })],
    ]
  },
  batuque() {
    const P = '#6f4128', C = '#1d1514', PALHA = '#f0d9a0', L = 1.16
    const tambor = (y, r, h, c) => pos(tubo(r, r, h, c, 26), 0, y, 0)
    const caixaTambor = [tambor(0, 0.175, 0.23, B)].map((g) => comTinta(g)).concat([tambor(0.122, 0.17, 0.02, '#fbf6ea'), tambor(-0.122, 0.17, 0.02, '#fbf6ea'), ...[0.112, -0.112].map((y) => pos(aro(0.178, 0.018, '#c9d1db', 28), 0, y, 0, Math.PI / 2)), ...roda(8, (a) => pos(tubo(0.008, 0.008, 0.22, '#c9d1db', 6), Math.cos(a) * 0.187, 0, Math.sin(a) * 0.187))])
    return [
      ...cabeca({ pele: P, corado: '#8c4a2f', iris: '#3c2413', cabelo: C, larg: 1.05, sobrancelha: 0.04, r: 0.076 }),
      ['cabeca',
        // barba: contorna o queixo e deixa a boca livre
        esculpir([elip([0, 1.18, 0.06], [0.335, 0.2, 0.275], C), elip([0, 1.35, 0.1], [0.5, 0.115, 0.5], null, { k: 0.03, corta: true }), elip([0, 1.17, 0.32], [0.125, 0.085, 0.14], null, { k: 0.03, corta: true })], { passo: 0.038, material: FOSCO }),
        // chapéu de palha de aba curta, com fita
        esculpir([elip([0, 1.52, -0.02], [0.44, 0.03, 0.42], PALHA, { rot: [-0.08, 0, 0] }), { t: 'bloco', p: [0, 1.65, -0.03], r: [0.28, 0.13, 0.265], canto: 0.12, cor: PALHA, k: 0.05 }, elip([0, 1.81, -0.03], [0.17, 0.05, 0.1], null, { k: 0.05, corta: true })], { passo: 0.044, material: FOSCO }),
        fita(0.284, 1.59, 0.269, 0.12, 0.026, -0.03),
        pos(cone(0.045, 0.26, '#ff8a3c', 10).scale(1, 1, 0.35), 0.28, 1.72, 0.02, 0, 0, -0.35)],
      tronco({ larg: L, barriga: 1 }), quadril('#f3ead8', L), ...bracos({ pele: P, larg: 1.12 }), ...pernas({ pele: P, calca: '#f3ead8', bainha: 0.2, larg: 1.06 }), ...pes('#d8452c', { cadarco: B }),
      ['tronco', cinta(0.272, 0.62, 0.215, 0.024, '#5b3b28', 0.025)], // cinto que segura o tambor
      ['solto', ...caixaTambor.map((g) => g.rotateX(0.32).translate(0, 0.62, 0.36))],
      // baqueta de ponta macia na mão direita, vassourinha na esquerda
      ...par((l) => ['ante' + LADO(l), pos(tubo(0.014, 0.014, 0.27, '#d9a765', 8), l * 0.372, 0.5, 0.15, Math.PI / 2), pos(bola(l < 0 ? 0.05 : 0.026, l < 0 ? '#fbf6ea' : '#d9a765', 1, 1, 1, 12), l * 0.372, 0.5, 0.285)]),
    ]
  },
  pipoca() {
    const P = '#8d5433', C = '#2a1712', AV = '#fff6e6'
    const caixote = esculpir([{ t: 'bloco', p: [0, 1.66, -0.02], r: [0.25, 0.135, 0.23], canto: 0.05, cor: B, material: [0.5, 0, 1] }], { passo: 0.04, tintas: [-0.2, 0, 0.2].map((x) => ({ t: 'bloco', p: [x, 1.66, -0.02], r: [0.05, 0.3, 0.3], canto: 0.005, cor: AV, material: [0.5, 0, 0] })) })
    // abre a boca da caixa: mais larga em cima
    const p = caixote.attributes.position
    for (let i = 0; i < p.count; i++) { const k = 1 + (p.getY(i) - 1.56) * 0.75; p.setX(i, p.getX(i) * k); p.setZ(i, (p.getZ(i) + 0.02) * k - 0.02) }
    const graos = [[0, 0, 1.86, 0.1], ...roda(6, (a) => [Math.cos(a) * 0.15, Math.sin(a) * 0.14, 1.84, 0.088]), ...roda(9, (a, i) => [Math.cos(a + 0.3) * 0.255, Math.sin(a + 0.3) * 0.24, 1.795 + (i % 3) * 0.012, 0.072]), [0.06, 0.05, 1.955, 0.075], [-0.07, -0.03, 1.945, 0.08]]
    return [
      ...cabeca({ pele: P, corado: '#a5523a', iris: '#4a2a14', cabelo: C, r: 0.088 }),
      ['cabeca',
        esculpir([elip([0, 1.42, -0.05], [0.35, 0.26, 0.315], C), ...par((l) => [elip([l * 0.36, 1.36, -0.1], [0.135, 0.14, 0.13], C, { k: 0.03 }), ...cachos(5, 0.09, 1.36, 0.08, 0.075, C, 0.4, -0.1).map((q) => ({ ...q, p: [q.p[0] + l * 0.375, q.p[1] + Math.sin(q.p[0] * 40) * 0.05, q.p[2]] }))]), recorte(1.255, 0.35, 0.235, 0.3)], { passo: 0.052, material: FOSCO }),
        ...par((l) => comAcento(pos(aro(0.075, 0.026, B, 16), l * 0.285, 1.375, -0.07, 0, Math.PI / 2))), ...par((l) => pos(aro(0.034, 0.009, OURO, 14), l * 0.345, 1.19, 0.01))],
      // chapéu: caixa de pipoca transbordando; balança como mola
      ['solto', caixote, esculpir(graos.map(([x, z, y, r], i) => elip([x, y, z - 0.02], [r, r * 0.88, r], i % 4 === 1 ? '#ffe08a' : '#fff8e2', { k: 0.018 })), { passo: 0.038, material: [0.75, 0, 0] })],
      tronco({ larg: 1.04 }), quadril('#2f6f8f', 1.04), ...bracos({ pele: P }), ...pernas({ pele: P, calca: '#2f6f8f', bainha: 0.36, meia: () => [0.17, AV] }), ...pes('#ffc53a', { cadarco: B }),
      // avental com bolso
      ['tronco', esculpir([{ p: [0, 0.71, 0.02], r: [0.215, 0.25, 0.212], cor: AV }, { t: 'bloco', p: [0, 0.7, -0.17], r: [0.4, 0.4, 0.2], canto: 0.01, k: 0.01, corta: true }, { t: 'bloco', p: [0, 0.665, 0.22], r: [0.095, 0.06, 0.03], canto: 0.02, cor: '#ffd9a0', k: 0.01 }], { passo: 0.036, material: FOSCO }), ...par((l) => pos(tubo(0.013, 0.013, 0.17, AV, 6), l * 0.11, 0.93, 0.115, -0.35, 0, l * 0.1))],
    ]
  },
  trilho() {
    const P = '#e6b48c', C = '#8d8f96', N = '#24365c'
    return [
      ...cabeca({ pele: P, corado: '#d98068', iris: '#4c6b8a', cabelo: C, larg: 0.96, sobrancelha: 0.045, r: 0.07, nariz: '#d98f72' }),
      ['cabeca',
        esculpir([elip([0, 1.37, -0.08], [0.335, 0.23, 0.275], C), recorte(1.24, 0.3, 0.32, 0.32)], { passo: 0.042, material: FOSCO }),
        // bigodão de pontas viradas
        esculpir(par((l) => [cap([0, 1.215, 0.335], [l * 0.12, 1.2, 0.315], [0.044, 0.04], '#a9abb2', { k: 0.03 }), cap([l * 0.12, 1.2, 0.315], [l * 0.215, 1.25, 0.265], [0.038, 0.012], '#a9abb2', { k: 0.03 })]), { passo: 0.03, material: FOSCO }),
        // quepe
        esculpir([{ t: 'bloco', p: [0, 1.6, -0.03], r: [0.315, 0.075, 0.3], canto: 0.07, cor: N }, elip([0, 1.7, -0.02], [0.37, 0.07, 0.35], N, { k: 0.03, rot: [0.1, 0, 0] })], { passo: 0.04, material: [0.7, 0, 0] }),
        esculpir([{ p: [0, 1.55, 0.28], r: [0.24, 0.026, 0.14], cor: '#10141c', rot: [0.25, 0, 0] }], { passo: 0.03, material: [0.18, 0, 0] }),
        fita(0.316, 1.59, 0.301, 0.08, 0.022, -0.03), pos(bola(0.045, OURO, 1, 1, 0.45, 16), 0, 1.655, 0.305), pos(aro(0.045, 0.01, '#fff1b8', 18), 0, 1.655, 0.315),
        // óculos redondos
        ...par((l) => pos(aro(0.095, 0.0095, OURO, 24), l * 0.125, 1.345, 0.33)), pos(tubo(0.008, 0.008, 0.07, OURO, 6), 0, 1.36, 0.335, 0, 0, Math.PI / 2)],
      tronco({ larg: 0.98, extra: [cap([0, 0.62, -0.08], [0, 0.49, -0.11], [0.15, 0.14], B, { ...TRAJE, k: 0.05 })], tintas: [{ t: 'bloco', p: [0, 0.93, 0.17], r: [0.055, 0.09, 0.1], canto: 0.02, cor: '#fbf6ea', material: [0.7, 0, 0] }] }),
      ['tronco', ...[0.82, 0.74, 0.66].flatMap((y) => par((l) => pos(bola(0.019, OURO, 1, 1, 0.6, 10), l * 0.055, y, 0.172 - (y > 0.8 ? 0.008 : 0)))), ...par((l) => pos(cone(0.045, 0.085, N, 6), l * 0.045, 0.945, 0.15, 0, 0, l * Math.PI / 2)), pos(bola(0.022, N), 0, 0.945, 0.158)],
      quadril(N), ...bracos({ pele: P, manga: 'longa', luva: '#fbf6ea' }), ...par((l) => ['ante' + LADO(l), comAcento(pos(aro(0.054, 0.018, B, 16), l * 0.366, 0.572, 0.012, Math.PI / 2, 0, 0))]), ...pernas({ pele: N, calca: N, bainha: 0.2 }), ...pes('#2b2320', { sola: '#15110f' }),
      // relógio de bolso
      ['solto', ...[0, 1, 2, 3].map((i) => pos(aro(0.014, 0.005, OURO, 8), 0.09, 0.735 - i * 0.022, 0.19, 0, i % 2 ? Math.PI / 2 : 0)), pos(tubo(0.045, 0.045, 0.02, OURO, 20), 0.09, 0.625, 0.2, Math.PI / 2), pos(tubo(0.036, 0.036, 0.022, '#fdfaf0', 20), 0.09, 0.625, 0.202, Math.PI / 2), pos(caixa(0.006, 0.026, 0.006, PRETO, 0), 0.09, 0.635, 0.214)],
    ]
  },
  iara() {
    const P = '#a9653f', C = '#15131c', COLETE = [0.6, 0, 1]
    const rabo = [[0, 1.6, -0.25], [0.02, 1.7, -0.36], [0.05, 1.5, -0.45], [0.05, 1.22, -0.42], [0.02, 0.98, -0.37]]
    return [
      ...cabeca({ pele: P, corado: '#b95b45', iris: '#2f7d4f', cabelo: C, r: 0.082 }),
      ['cabeca',
        esculpir([elip([0, 1.43, -0.04], [0.352, 0.265, 0.325], C), elip([0, 1.3, -0.16], [0.31, 0.2, 0.2], C, { k: 0.06 }), recorte(1.255, 0.35, 0.235, 0.29), ...[-0.19, -0.065, 0.065, 0.19].map((x) => cap([x, 1.63, 0.17], [x * 1.12, 1.505, 0.285 - Math.abs(x) * 0.35], [0.075, 0.045], C, { k: 0.02 })), ...par((l) => cap([l * 0.3, 1.45, 0.1], [l * 0.325, 1.12, 0.1], [0.06, 0.03], C, { k: 0.04 }))], { passo: 0.042, material: LISO }),
        // óculos de pilotagem
        ...par((l) => [pos(aro(0.098, 0.026, '#c9d1db', 20), l * 0.115, 1.655, 0.24, -0.8), pos(bola(0.088, '#ffb02e', 1, 1, 0.32, 16), l * 0.115, 1.65, 0.235, -0.8)]), pos(aro(0.33, 0.024, '#5b3b28', 28), 0, 1.565, -0.035, Math.PI / 2 - 0.2),
        // pintura geométrica simples nas bochechas e brinco de penas
        ...par((l) => pos(caixa(0.075, 0.013, 0.012, '#e23b2e', 0.004), l * 0.225, 1.245, 0.258, 0, l * 0.72)),
        ...[['#e23b2e', 0], ['#ffc53a', 0.035], ['#2f7fe0', -0.035]].map(([c, d]) => pos(cone(0.022, 0.13, c, 8).scale(1, 1, 0.4), 0.35 + Math.abs(d) * 0.1, 1.15 + Math.abs(d) * 0.5, 0.04 + d, Math.PI + d * 6))],
      ['solto', esculpir([...rabo.slice(1).map((b, i) => cap(rabo[i], b, [[0.07, 0.1], [0.1, 0.115], [0.115, 0.095], [0.095, 0.02]][i], C, { k: 0.05 }))], { passo: 0.044, material: LISO }), comAcento(pos(aro(0.07, 0.03, B, 16), 0.005, 1.625, -0.28, 0.75))],
      tronco({}),
      // colete salva-vidas estufado, na cor do jogador
      ['tronco', esculpir([...[0.7, 0.8, 0.9].flatMap((y) => par((l) => [cap([l * 0.055, y, 0.165], [l * 0.17, y, 0.09], 0.058, B, { k: 0.025 }), cap([l * 0.17, y, 0.09], [l * 0.17, y, -0.09], 0.058, B, { k: 0.025 }), cap([l * 0.17, y, -0.09], [0, y, -0.155], 0.058, B, { k: 0.025 })])), ...par((l) => cap([l * 0.13, 0.93, 0.1], [l * 0.13, 0.96, -0.08], 0.05, B, { k: 0.04 }))], { passo: 0.038, material: COLETE }),
        ...[0.735, 0.855].flatMap((y) => [pos(caixa(0.17, 0.028, 0.02, '#23262d', 0.006), 0, y, 0.226), pos(caixa(0.05, 0.04, 0.03, '#ffc53a', 0.008), 0, y, 0.232)])],
      quadril('#2b4a3f'), ...bracos({ pele: P }), ...par((l) => ['ante' + LADO(l), pos(aro(0.056, 0.018, l > 0 ? '#ffc53a' : '#e23b2e', 16), l * 0.36, 0.6, 0.01, Math.PI / 2)]), ...pernas({ pele: P, calca: '#2b4a3f', bainha: 0.35, meia: () => [0.24, '#ffc53a'] }), ...pes('#ffc53a', { sola: '#23262d', grande: 1.06 }),
    ]
  },
}
// Flor de cinco pétalas
function elipse5(cor) {
  return esculpir([...roda(5, (a) => elip([Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0], [0.036, 0.036, 0.016], cor, { k: 0.01 })), elip([0, 0, 0.012], [0.026, 0.026, 0.018], '#ffd23a', { k: 0.004 })], { passo: 0.018 })
}
export const pecasDe = (id) => [anel(), ...MOLDES[id]()]
