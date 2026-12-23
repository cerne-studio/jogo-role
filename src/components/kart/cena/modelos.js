import { aro, bola, caixa, cone, juntar, perfil, pos, tubo } from './geo.js'

const BRANCO = '#ffffff', PRETO = '#17191f', GRAFITE = '#33373f', CROMO = '#c9d1db', BANCO = '#23262d', FAROL = '#fff6cf', LANTERNA = '#ff2a3a'
const par = (f) => [f(1), f(-1)]
const escape = (x, y, z, r = 0.09) => [pos(tubo(r, r * 0.85, 0.5, CROMO), x, y, z, Math.PI / 2 - 0.2), pos(tubo(r * 0.7, r * 0.7, 0.02, '#111'), x, y + 0.05, z - 0.25, Math.PI / 2 - 0.2)]
const volante = (z, y) => pos(aro(0.17, 0.035, PRETO), 0, y, z, -0.5)
const banco = (z, y, h = 0.62) => [pos(caixa(0.72, h, 0.16, BANCO, 0.07), 0, y + h / 2, z, -0.16), pos(caixa(0.7, 0.14, 0.62, BANCO, 0.06), 0, y, z + 0.32)]

// Cada kart: pintura (recebe a cor do piloto) + detalhes fixos + rodas [frente, trás]: { x, z, r, l }
const MODELOS_KART = {
  roadster: () => ({
    pintura: [
      perfil([[-1.15, 0.24], [1.2, 0.2], [1.36, 0.34], [1.1, 0.52], [0.45, 0.66], [0.2, 0.5], [-0.75, 0.5], [-0.95, 0.72], [-1.2, 0.66]], 0.92, BRANCO),
      ...par((l) => pos(caixa(0.36, 0.3, 1.0, BRANCO, 0.12), l * 0.62, 0.4, -0.1)),
      ...par((l) => pos(bola(0.3, BRANCO, 0.8, 0.45, 1.25), l * 0.66, 0.56, 0.92)),
      pos(caixa(1.4, 0.07, 0.34, BRANCO, 0.03), 0, 1.0, -1.18, 0.12),
    ],
    fixo: [
      banco(-0.62, 0.42), volante(0.24, 0.86), pos(caixa(1.24, 0.16, 0.16, CROMO, 0.07), 0, 0.27, 1.38), pos(caixa(1.2, 0.16, 0.14, CROMO, 0.07), 0, 0.3, -1.3),
      ...par((l) => pos(bola(0.11, FAROL, 1, 1, 0.5), l * 0.32, 0.45, 1.27)), ...par((l) => pos(caixa(0.2, 0.1, 0.05, LANTERNA, 0.02), l * 0.34, 0.56, -1.24)),
      ...par((l) => escape(l * 0.3, 0.46, -1.35)), ...par((l) => pos(caixa(0.06, 0.34, 0.1, GRAFITE, 0.02), l * 0.5, 0.84, -1.16)), pos(caixa(0.12, 0.02, 1.0, '#fff', 0), 0, 0.665, 0.75, 0.19),
    ],
    rodas: [{ x: 0.78, z: 0.92, r: 0.34, l: 0.3 }, { x: 0.82, z: -0.86, r: 0.42, l: 0.4 }], assento: [0, 0.5, -0.3],
  }),
  apex: () => ({
    pintura: [
      perfil([[-1.2, 0.2], [1.62, 0.16], [1.66, 0.24], [0.5, 0.56], [0.2, 0.42], [-0.6, 0.42], [-0.72, 0.92], [-0.9, 0.9], [-1.28, 0.5]], 0.62, BRANCO, 0.06),
      ...par((l) => pos(perfil([[-0.85, 0.18], [0.45, 0.18], [0.36, 0.42], [-0.3, 0.54], [-0.85, 0.42]], 0.42, BRANCO), l * 0.5, 0, 0)),
      pos(caixa(1.72, 0.05, 0.42, BRANCO, 0.02), 0, 0.2, 1.58), pos(caixa(1.66, 0.06, 0.42, BRANCO, 0.02), 0, 1.12, -1.28, 0.2),
      ...par((l) => pos(caixa(0.05, 0.36, 0.56, BRANCO, 0.02), l * 0.83, 1.0, -1.28)), ...par((l) => pos(caixa(0.05, 0.2, 0.44, BRANCO, 0.02), l * 0.86, 0.28, 1.58)),
    ],
    fixo: [
      banco(-0.5, 0.34, 0.5), volante(0.26, 0.76), ...par((l) => pos(caixa(0.05, 0.62, 0.12, GRAFITE, 0.02), l * 0.3, 0.8, -1.2)), ...par((l) => pos(caixa(0.3, 0.16, 0.04, '#0d0f14', 0.01), l * 0.5, 0.36, 0.42)),
      pos(caixa(0.22, 0.12, 0.05, LANTERNA, 0.02), 0, 0.42, -1.33), ...par((l) => escape(l * 0.16, 0.34, -1.36, 0.08)), pos(caixa(1.1, 0.06, 0.3, GRAFITE, 0.02), 0, 0.17, -1.3), ...par((l) => pos(tubo(0.025, 0.025, 0.55, GRAFITE, 6), l * 0.48, 0.32, 1.0, 0, 0, Math.PI / 2)),
    ],
    rodas: [{ x: 0.82, z: 1.05, r: 0.34, l: 0.36 }, { x: 0.84, z: -0.86, r: 0.42, l: 0.46 }], assento: [0, 0.42, -0.2],
  }),
  hornet: () => ({
    pintura: [
      pos(bola(0.56, BRANCO, 1, 0.62, 1.35), 0, 0.44, 0.62), pos(bola(0.44, BRANCO, 1.1, 0.75, 1.2), 0, 0.52, -0.92), pos(caixa(0.86, 0.22, 1.4, BRANCO, 0.1), 0, 0.34, -0.15),
      ...par((l) => pos(caixa(0.06, 0.5, 0.4, BRANCO, 0.03), l * 0.42, 0.98, -1.12, 0.4, 0, l * -0.35)),
    ],
    fixo: [
      banco(-0.5, 0.42, 0.56), volante(0.3, 0.84), pos(aro(0.44, 0.07, PRETO, 20), 0, 0.52, -0.86), pos(aro(0.35, 0.06, PRETO, 20), 0, 0.5, -1.16), pos(cone(0.13, 0.42, CROMO), 0, 0.52, -1.58, -Math.PI / 2),
      ...par((l) => pos(bola(0.17, FAROL, 1, 1, 0.6), l * 0.27, 0.6, 1.16)), ...par((l) => pos(tubo(0.02, 0.02, 0.5, PRETO, 6), l * 0.16, 0.98, 0.98, 0.5, 0, l * -0.3)), ...par((l) => pos(bola(0.06, PRETO), l * 0.24, 1.2, 1.1)), pos(caixa(0.9, 0.12, 0.12, GRAFITE, 0.05), 0, 0.24, 1.34),
    ],
    rodas: [{ x: 0.64, z: 0.86, r: 0.28, l: 0.24 }, { x: 0.7, z: -0.74, r: 0.36, l: 0.34 }], assento: [0, 0.48, -0.2],
  }),
  dune: () => ({
    pintura: [
      perfil([[-0.95, 0.5], [0.95, 0.46], [1.28, 0.62], [0.95, 0.86], [0.35, 0.9], [0.2, 0.66], [-0.95, 0.66]], 0.84, BRANCO), ...par((l) => pos(caixa(0.4, 0.07, 0.66, BRANCO, 0.03), l * 0.78, 1.0, 0.94, 0.12)), ...par((l) => pos(caixa(0.44, 0.07, 0.72, BRANCO, 0.03), l * 0.82, 1.14, -0.84, -0.1)),
      pos(caixa(0.98, 0.07, 0.72, BRANCO, 0.03), 0, 2.16, -0.42),
    ],
    fixo: [
      banco(-0.55, 0.64), volante(0.28, 1.06), ...par((l) => [pos(tubo(0.045, 0.045, 1.42, GRAFITE, 8), l * 0.46, 1.45, 0.12, -0.42), pos(tubo(0.045, 0.045, 1.5, GRAFITE, 8), l * 0.46, 1.42, -0.86, 0.14)]), pos(tubo(0.045, 0.045, 0.95, GRAFITE, 8), 0, 2.12, -0.1, 0, 0, Math.PI / 2), pos(tubo(0.045, 0.045, 0.95, GRAFITE, 8), 0, 2.12, -0.74, 0, 0, Math.PI / 2),
      ...[-0.33, -0.11, 0.11, 0.33].map((x) => pos(bola(0.1, FAROL, 1, 1, 0.6), x, 2.28, -0.08)), pos(aro(0.4, 0.05, CROMO, 14, Math.PI), 0, 0.42, 1.3, 0.2), pos(caixa(0.6, 0.4, 0.5, CROMO, 0.06), 0, 0.78, -1.1), ...par((l) => escape(l * 0.36, 0.95, -1.35)),
    ],
    rodas: [{ x: 0.8, z: 0.94, r: 0.46, l: 0.36 }, { x: 0.84, z: -0.84, r: 0.56, l: 0.46 }], assento: [0, 0.72, -0.24],
  }),
  titan: () => ({
    pintura: [
      perfil([[-1.3, 0.36], [1.26, 0.36], [1.32, 0.86], [0.42, 0.96], [0.24, 0.7], [-0.72, 0.7], [-0.78, 0.96], [-1.3, 0.96]], 1.18, BRANCO, 0.07), ...par((l) => pos(caixa(0.44, 0.16, 0.82, BRANCO, 0.07), l * 0.74, 0.92, 0.9)), ...par((l) => pos(caixa(0.48, 0.16, 0.92, BRANCO, 0.07), l * 0.76, 1.02, -0.84)), pos(caixa(0.5, 0.16, 0.5, BRANCO, 0.05), 0, 1.0, 0.86),
    ],
    fixo: [
      banco(-0.6, 0.62, 0.7), volante(0.22, 1.02), pos(caixa(0.9, 0.4, 0.06, CROMO, 0.03), 0, 0.62, 1.38), ...[-0.3, -0.15, 0, 0.15, 0.3].map((x) => pos(caixa(0.05, 0.32, 0.04, PRETO, 0), x, 0.62, 1.41)), pos(caixa(1.62, 0.2, 0.2, CROMO, 0.06), 0, 0.36, 1.42), ...par((l) => pos(caixa(0.24, 0.16, 0.06, FAROL, 0.03), l * 0.72, 0.72, 1.34)),
      ...par((l) => [pos(tubo(0.09, 0.09, 1.1, CROMO), l * 0.56, 1.42, -0.98), pos(tubo(0.1, 0.09, 0.14, PRETO), l * 0.56, 2.0, -0.98)]), pos(caixa(1.5, 0.18, 0.16, GRAFITE, 0.05), 0, 0.4, -1.4), ...par((l) => pos(caixa(0.2, 0.14, 0.05, LANTERNA, 0.02), l * 0.44, 0.76, -1.36)),
    ],
    rodas: [{ x: 0.82, z: 0.9, r: 0.45, l: 0.42 }, { x: 0.84, z: -0.86, r: 0.52, l: 0.5 }], assento: [0, 0.68, -0.28],
  }),
  comet: () => ({
    pintura: [
      pos(bola(0.5, BRANCO, 1, 0.52, 2.9, 18), 0, 0.42, 0.12), ...par((l) => pos(perfil([[-1.5, 0.95], [-1.1, 0.98], [-0.35, 0.42], [-1.15, 0.4]], 0.08, BRANCO, 0.02), l * 0.46, 0, 0)), ...par((l) => pos(bola(0.24, BRANCO, 0.9, 0.9, 1.9), l * 0.6, 0.42, -0.62)), ...par((l) => pos(caixa(0.6, 0.05, 0.34, BRANCO, 0.02), l * 0.5, 0.34, 1.1, 0, l * 0.35)),
    ],
    fixo: [
      banco(-0.5, 0.42, 0.52), volante(0.3, 0.82), ...par((l) => pos(tubo(0.2, 0.15, 0.26, CROMO, 14), l * 0.6, 0.42, -1.16, Math.PI / 2)), ...par((l) => pos(tubo(0.15, 0.15, 0.02, '#ff9a3d', 14), l * 0.6, 0.42, -1.29, Math.PI / 2)), pos(bola(0.13, '#7fe9ff', 1, 1, 0.8), 0, 0.46, 1.5), pos(caixa(0.1, 0.03, 1.1, '#fff', 0), 0, 0.665, 0.62, 0.1),
    ],
    rodas: [{ x: 0.76, z: 0.86, r: 0.32, l: 0.26 }, { x: 0.8, z: -0.84, r: 0.38, l: 0.36 }], assento: [0, 0.46, -0.2],
  }),
}

// Pilotos: corpo pequeno e cabeça grande. Origem no assento, olhando pra +z.
const olhos = (y, z, x = 0.15, r = 0.085, iris = '#1b1d26') => par((l) => [pos(bola(r, '#ffffff', 0.85, 1.15, 0.5), l * x, y, z), pos(bola(r * 0.62, iris, 0.85, 1.15, 0.5), l * x * 0.94, y, z + r * 0.3), pos(bola(r * 0.2, '#fff'), l * x * 0.8, y + r * 0.4, z + r * 0.62)])
function corpo(traje, luva = '#ffffff', detalhe = '#ffffff') {
  return [
    pos(bola(0.3, traje, 1, 1.15, 0.85), 0, 0.3, 0), pos(caixa(0.1, 0.42, 0.04, detalhe, 0.01), 0, 0.32, 0.25), ...par((l) => pos(bola(0.12, traje, 1, 1, 2.2), l * 0.3, 0.4, 0.2, 0.15, l * -0.3)), ...par((l) => pos(bola(0.095, luva), l * 0.17, 0.38, 0.46)), ...par((l) => pos(bola(0.13, traje, 1, 0.9, 2), l * 0.16, 0.08, 0.26)),
  ]
}
const CAB = 0.86
const orelhaPonta = (c, dentro, h = 0.36, x = 0.24, r = 0.15) => par((l) => [pos(cone(r, h, c, 8), l * x, CAB + 0.42, -0.02, 0, 0, l * -0.28), pos(cone(r * 0.6, h * 0.7, dentro, 8), l * x, CAB + 0.41, 0.05, 0, 0, l * -0.28)])
const MODELOS_PILOTO = {
  blaze: () => [corpo('#2b3346', '#ffffff', '#ff7a1a'), pos(bola(0.4, '#ff7a1a', 1.05, 0.95, 1), 0, CAB, 0), pos(bola(0.24, '#fff3e0', 1.25, 0.75, 1), 0, CAB - 0.14, 0.22), pos(cone(0.14, 0.34, '#fff3e0', 8), 0, CAB - 0.1, 0.5, Math.PI / 2), pos(bola(0.06, PRETO), 0, CAB - 0.08, 0.66), orelhaPonta('#ff7a1a', '#3a2420', 0.42, 0.25), olhos(CAB + 0.08, 0.35), pos(bola(0.17, '#ff7a1a', 0.8, 0.8, 2), 0, 0.3, -0.5, -0.6), pos(bola(0.12, '#fff3e0'), 0, 0.52, -0.78)],
  mochi: () => [corpo('#ff6fae', '#ffffff', '#ffe08a'), pos(bola(0.42, '#fbf5ee', 1.12, 0.95, 1), 0, CAB, 0), orelhaPonta('#fbf5ee', '#ff9fc4', 0.3, 0.27, 0.16), pos(bola(0.2, '#f0a35e', 1.1, 0.6, 1), 0.2, CAB + 0.24, 0.08), olhos(CAB + 0.02, 0.36, 0.18, 0.1, '#2c9c8f'), pos(bola(0.04, '#ff7a9c'), 0, CAB - 0.09, 0.42), ...par((l) => pos(bola(0.06, '#ffc2d6', 1.2, 0.7, 0.4), l * 0.3, CAB - 0.12, 0.32)), pos(aro(0.27, 0.04, '#e33b5c'), 0, CAB - 0.36, 0, Math.PI / 2)],
  boulder: () => [corpo('#2f6b45', '#f2c14e', '#f2c14e'), pos(bola(0.45, '#8a5a3c', 1.08, 0.98, 0.98), 0, CAB + 0.02, 0), ...par((l) => [pos(bola(0.14, '#8a5a3c'), l * 0.33, CAB + 0.38, -0.02), pos(bola(0.08, '#e8c9a0'), l * 0.33, CAB + 0.38, 0.09)]), pos(bola(0.2, '#e8c9a0', 1.2, 0.85, 1), 0, CAB - 0.11, 0.34), pos(bola(0.075, PRETO, 1.3, 0.9, 1), 0, CAB - 0.03, 0.54), olhos(CAB + 0.12, 0.38, 0.17, 0.07), pos(caixa(0.94, 0.12, 0.92, '#e23b3b', 0.05), 0, CAB + 0.27, -0.02)],
  pico: () => [corpo('#26344f', '#26344f', '#ffffff'), pos(bola(0.42, '#26344f', 1.02, 1, 1), 0, CAB, 0), pos(bola(0.35, '#ffffff', 1, 0.86, 0.8), 0, CAB - 0.06, 0.15), pos(cone(0.12, 0.26, '#ffab2e', 8), 0, CAB - 0.08, 0.5, Math.PI / 2), olhos(CAB + 0.07, 0.38, 0.14, 0.08), pos(aro(0.42, 0.05, '#ff4d5e', 20, Math.PI), 0, CAB + 0.02, 0), ...par((l) => pos(tubo(0.15, 0.15, 0.12, '#ff4d5e'), l * 0.43, CAB, 0, 0, 0, Math.PI / 2))],
  nova: () => [corpo('#f3f6fb', '#3fc6ff', '#ff7a3d'), pos(bola(0.46, '#f3f6fb', 1, 1, 1, 18), 0, CAB + 0.02, 0), pos(bola(0.38, '#1c3f78', 1, 0.8, 0.6, 18), 0, CAB + 0.03, 0.25), pos(bola(0.1, '#bfeaff', 1.6, 0.6, 0.3), -0.14, CAB + 0.16, 0.44, 0, -0.2), ...par((l) => pos(tubo(0.13, 0.13, 0.1, '#3fc6ff'), l * 0.46, CAB, 0, 0, 0, Math.PI / 2)), pos(caixa(0.46, 0.5, 0.22, '#d5dde8'), 0, 0.42, -0.28), pos(tubo(0.015, 0.015, 0.26, CROMO, 6), 0.3, CAB + 0.52, 0), pos(bola(0.05, '#ff3b4e'), 0.3, CAB + 0.66, 0)],
  volt: () => [corpo('#6d7f97', '#39f2b0', '#39f2b0'), pos(caixa(0.84, 0.66, 0.7, '#9fb2c8', 0.16), 0, CAB, 0), pos(caixa(0.68, 0.4, 0.1, '#10141c', 0.05), 0, CAB + 0.02, 0.33), ...par((l) => pos(caixa(0.13, 0.17, 0.04, '#39f2b0', 0.02), l * 0.16, CAB + 0.04, 0.39)), ...par((l) => pos(tubo(0.12, 0.12, 0.12, '#55657a'), l * 0.46, CAB, 0, 0, 0, Math.PI / 2)), pos(tubo(0.02, 0.02, 0.24, CROMO, 6), 0, CAB + 0.44, 0), pos(bola(0.075, '#39f2b0'), 0, CAB + 0.6, 0)],
  clover: () => [corpo('#7a5cff', '#ffffff', '#ffd9ec'), pos(bola(0.41, '#d9caff', 1.05, 0.95, 1), 0, CAB, 0), ...par((l) => [pos(bola(0.12, '#d9caff', 0.95, 3, 0.6), l * 0.17, CAB + 0.62, -0.06, -0.15, 0, l * -0.16), pos(bola(0.07, '#ffb3d2', 0.95, 3.6, 0.5), l * 0.17, CAB + 0.62, 0.02, -0.15, 0, l * -0.16)]), pos(bola(0.15, '#ffffff', 1.3, 0.8, 0.8), 0, CAB - 0.13, 0.32), pos(bola(0.045, '#ff7a9c'), 0, CAB - 0.06, 0.45), olhos(CAB + 0.07, 0.35, 0.17, 0.095, '#5a2b8f'), pos(caixa(0.12, 0.1, 0.03, '#ffffff', 0.01), 0, CAB - 0.25, 0.4)],
  rex: () => [corpo('#1f2530', '#e5ebf5', '#ff3b4e'), pos(bola(0.42, '#5d6b82', 1.05, 0.95, 1), 0, CAB, 0), pos(bola(0.26, '#e5ebf5', 1.3, 0.7, 1), 0, CAB - 0.16, 0.18), pos(caixa(0.26, 0.2, 0.36, '#e5ebf5', 0.08), 0, CAB - 0.12, 0.46), pos(bola(0.065, PRETO), 0, CAB - 0.04, 0.66), orelhaPonta('#5d6b82', '#c4cedd', 0.4, 0.26), olhos(CAB + 0.09, 0.37, 0.16, 0.075, '#d59a1e'), pos(caixa(0.98, 0.09, 0.1, '#ff3b4e', 0.03), 0, CAB + 0.24, 0.02), ...par((l) => pos(cone(0.03, 0.09, '#fff', 6), l * 0.08, CAB - 0.25, 0.6, Math.PI))],
}

export const geoRoda = () => juntar([pos(tubo(1, 1, 1, '#1b1d22', 18), 0, 0, 0, 0, 0, Math.PI / 2), ...par((l) => [pos(tubo(0.6, 0.6, 0.04, '#e3e8ef', 14), l * 0.5, 0, 0, 0, 0, Math.PI / 2), pos(tubo(0.2, 0.2, 0.06, '#7b8593', 8), l * 0.52, 0, 0, 0, 0, Math.PI / 2), ...[0, 1, 2, 3, 4].map((i) => pos(pos(caixa(0.05, 0.4, 0.14, '#59616d', 0), l * 0.515, 0.36, 0), 0, 0, 0, (i * Math.PI * 2) / 5))])])
export function geoKart(id) {
  const m = MODELOS_KART[id]()
  return { pintura: juntar(m.pintura), fixo: juntar(m.fixo), rodas: m.rodas, assento: m.assento }
}
export const geoPiloto = (id) => juntar(MODELOS_PILOTO[id]())
