import { aro, bola, caixa, comTinta, cone, juntar, paralama, perfil, pos, tubo } from './geo.js'
import { esculpir } from './escultura.js'

const BRANCO = '#ffffff', PRETO = '#17191f', GRAFITE = '#33373f', CROMO = '#c9d1db', BANCO = '#23262d', FAROL = '#fff6cf', LANTERNA = '#ff2a3a'
const LATARIA = [0.18, 0.06, 1], LISO = [0.2, 0, 0], FOSCO = [0.6, 0, 0]
const DEITADO = Math.PI / 2
const par = (f) => [f(1), f(-1)]
const elip = (p, r, k = 0.15, extra) => ({ p, r, k, ...extra })
const bloco = (p, r, canto = 0.1, k = 0.15, extra) => ({ t: 'bloco', p, r, canto, k, ...extra })
const cap = (a, b, r, k = 0.12, extra) => ({ t: 'capsula', a, b, r, k, ...extra })
const corte = { corta: true }
const volante = (z, y) => [pos(aro(0.17, 0.035, PRETO), 0, y, z, -0.5), pos(tubo(0.03, 0.03, 0.3, GRAFITE, 8), 0, y - 0.11, z + 0.11, -0.9)]
const banco = (z, y, h = 0.62) => [pos(caixa(0.72, h, 0.16, BANCO, 0.07), 0, y + h / 2, z, -0.16), pos(caixa(0.7, 0.14, 0.62, BANCO, 0.06), 0, y, z + 0.32)]
// escape apontando pra trás e um pouco pra cima
const escape = (x, y, z, r = 0.085) => { const i = DEITADO + 0.28; return [pos(tubo(r, r * 0.88, 0.56, CROMO, 14), x, y, z, i), pos(tubo(r * 1.3, r * 1.2, 0.15, CROMO, 14), x, y + 0.078, z - 0.27, i), pos(tubo(r * 0.92, r * 0.92, 0.02, '#111', 12), x, y + 0.1, z - 0.348, i)] }
const mola = (x, y, z, l, n = 4) => Array.from({ length: n }, (_, i) => pos(aro(0.06, 0.018, '#ffd23a', 10), x + l * i * 0.035, y + i * 0.045, z, DEITADO, 0, l * -0.7))
const eixo = (y, z, larg, r = 0.04) => pos(tubo(r, r, larg, GRAFITE, 8), 0, y, z, 0, 0, DEITADO)
const farol = (x, y, z, r = 0.1) => [pos(bola(r * 1.18, CROMO, 1, 1, 0.8, 14), x, y, z), pos(bola(r, FAROL, 1, 1, 0.5, 14), x, y + 0.01, z + r * 0.78)]
const cano = (a, b, r = 0.045, c = GRAFITE) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return pos(tubo(r, r, l, c, 8), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.acos(d[1] / l), Math.atan2(d[0], d[2])) }
// arco da roda escavado na carenagem
const nicho = (x, y, z, r) => par((l) => cap([l * x, y, z], [l * (x + 0.5), y, z], r, 0.04, corte))

// Rodas [frente, trás], onde o piloto senta e a boca de cada escape
const MEDIDAS = {
  roadster: { rodas: [{ x: 0.82, z: 0.92, r: 0.35, l: 0.32 }, { x: 0.86, z: -0.86, r: 0.44, l: 0.42 }], assento: [0, 0.48, -0.3], escapes: [[0.36, 0.62, -1.9], [-0.36, 0.62, -1.9]] },
  apex: { rodas: [{ x: 0.84, z: 1.05, r: 0.34, l: 0.36 }, { x: 0.88, z: -0.9, r: 0.43, l: 0.5 }], assento: [0, 0.44, -0.2], escapes: [[0, 0.52, -1.74]] },
  hornet: { rodas: [{ x: 0.68, z: 0.86, r: 0.29, l: 0.25 }, { x: 0.74, z: -0.76, r: 0.37, l: 0.35 }], assento: [0, 0.5, -0.2], escapes: [[0.3, 0.46, -1.62], [-0.3, 0.46, -1.62]] },
  dune: { rodas: [{ x: 0.84, z: 0.94, r: 0.46, l: 0.36 }, { x: 0.88, z: -0.84, r: 0.56, l: 0.46 }], assento: [0, 0.74, -0.24], escapes: [[0.38, 1.02, -1.66], [-0.38, 1.02, -1.66]] },
  titan: { rodas: [{ x: 0.86, z: 0.92, r: 0.45, l: 0.42 }, { x: 0.9, z: -0.86, r: 0.53, l: 0.5 }], assento: [0, 0.7, -0.26], escapes: [[0.34, 0.42, -1.6], [-0.34, 0.42, -1.6]] },
  comet: { rodas: [{ x: 0.8, z: 0.86, r: 0.33, l: 0.27 }, { x: 0.86, z: -0.82, r: 0.39, l: 0.36 }], assento: [0, 0.48, -0.2], escapes: [[0.58, 0.42, -1.42], [-0.58, 0.42, -1.42]] },
}
// Cada kart é uma lista de peças já com acabamento; a lataria recebe a cor de quem dirige.
const MODELOS_KART = {
  roadster: () => [
      // carenagem numa peça só: bico, laterais e para-lamas fundidos, com cockpit escavado
      esculpir([
        { p: [0, 0.4, 0.75], r: [0.42, 0.22, 0.78], k: 0.2 }, { t: 'bloco', p: [0, 0.36, -0.3], r: [0.44, 0.16, 0.82], canto: 0.12, k: 0.2 },
        ...par((l) => ({ p: [l * 0.6, 0.38, -0.02], r: [0.24, 0.18, 0.66], k: 0.16 })), { p: [0, 0.62, -1.02], r: [0.4, 0.24, 0.34], k: 0.2 }, { p: [0, 0.62, 0.42], r: [0.34, 0.16, 0.3], k: 0.18 },
        { t: 'bloco', p: [0, 0.86, -0.22], r: [0.34, 0.34, 0.44], canto: 0.16, k: 0.1, corta: true },
        ...par((l) => ({ t: 'capsula', a: [l * 0.78, 0.33, 0.92], b: [l * 1.1, 0.33, 0.92], r: 0.4, k: 0.04, corta: true })), ...par((l) => ({ t: 'capsula', a: [l * 0.8, 0.41, -0.86], b: [l * 1.2, 0.41, -0.86], r: 0.49, k: 0.04, corta: true })),
        ...par((l) => ({ p: [l * 0.88, 0.42, 0.36], r: [0.1, 0.08, 0.16], k: 0.05, corta: true })), { p: [0, 0.48, 1.56], r: [0.15, 0.13, 0.1], k: 0.04, corta: true },
      ], { passo: 0.06, material: [0.18, 0.06, 1], tintas: [{ t: 'bloco', p: [0, 0.8, 0.9], r: [0.13, 0.5, 0.9], canto: 0.02, cor: '#ffffff', material: [0.2, 0, 0] }, ...par((l) => ({ p: [l * 0.86, 0.42, 0.34], r: [0.12, 0.1, 0.2], cor: '#17191f', material: [0.5, 0, 0] })), { p: [0, 0.48, 1.5], r: [0.17, 0.15, 0.12], cor: '#17191f', material: [0.4, 0.4, 0] }, { t: 'bloco', p: [0, 0.3, -0.22], r: [0.36, 0.42, 0.47], canto: 0.1, cor: '#23262d', material: [0.75, 0, 0] }] }),
      // para-lamas: arcos que acompanham a roda, presos por uma haste
      ...par((l) => [comTinta(paralama(0.42, 0.36, l * 0.82, 0.35, 0.92)), comTinta(paralama(0.52, 0.46, l * 0.86, 0.44, -0.86))]),
      ...par((l) => [pos(tubo(0.025, 0.025, 0.42, GRAFITE, 6), l * 0.58, 0.66, 0.9, 0, 0, l * 0.9), pos(tubo(0.025, 0.025, 0.42, GRAFITE, 6), l * 0.56, 0.84, -0.86, 0, 0, l * 0.9)]),
      banco(-0.6, 0.4), volante(0.2, 0.86), pos(tubo(0.03, 0.03, 0.34, GRAFITE, 8), 0, 0.74, 0.32, -0.9),
      pos(aro(0.17, 0.028, CROMO, 20), 0, 0.48, 1.5, -0.15), ...[-0.08, 0, 0.08].map((x) => pos(caixa(0.018, 0.28, 0.03, CROMO, 0), x, 0.48, 1.485, -0.15)),
      pos(tubo(0.075, 0.075, 1.15, CROMO, 10), 0, 0.27, 1.5, 0, 0, Math.PI / 2), ...par((l) => pos(bola(0.1, PRETO), l * 0.58, 0.27, 1.5)), ...par((l) => pos(tubo(0.035, 0.035, 0.5, GRAFITE, 8), l * 0.24, 0.27, 1.28, Math.PI / 2)),
      ...par((l) => [pos(bola(0.12, CROMO, 1, 1, 0.8, 14), l * 0.35, 0.52, 1.27), pos(bola(0.1, FAROL, 1, 1, 0.5, 14), l * 0.35, 0.53, 1.35)]), ...par((l) => pos(bola(0.085, LANTERNA, 1.5, 0.8, 0.5), l * 0.34, 0.68, -1.32)),
      // motor à mostra, escapes e suspensão com mola
      pos(caixa(0.52, 0.3, 0.32, GRAFITE, 0.05), 0, 0.55, -1.4), ...[0, 1, 2].map((i) => pos(caixa(0.56, 0.025, 0.36, CROMO, 0.01), 0, 0.48 + i * 0.08, -1.4)),
      ...par((l) => [pos(tubo(0.085, 0.075, 0.62, CROMO, 14), l * 0.36, 0.5, -1.52, Math.PI / 2 + 0.28), pos(tubo(0.11, 0.1, 0.16, CROMO, 14), l * 0.36, 0.585, -1.8, Math.PI / 2 + 0.28), pos(tubo(0.075, 0.075, 0.02, '#111', 12), l * 0.36, 0.61, -1.885, Math.PI / 2 + 0.28)]),
      ...par((l) => [0, 1, 2, 3].map((i) => pos(aro(0.06, 0.018, '#ffd23a', 10), l * (0.5 + i * 0.035), 0.42 + i * 0.045, 0.98, Math.PI / 2, 0, l * -0.7))), ...par((l) => pos(tubo(0.03, 0.03, 0.5, GRAFITE, 8), l * 0.55, 0.36, 0.92, 0, 0, Math.PI / 2)), pos(tubo(0.045, 0.045, 1.5, GRAFITE, 8), 0, 0.42, -0.86, 0, 0, Math.PI / 2),
  ],
  apex: () => [
      esculpir([
        cap([0, 0.36, 0.5], [0, 0.26, 1.62], [0.27, 0.12]), bloco([0, 0.34, -0.35], [0.32, 0.17, 0.85], 0.12), ...par((l) => bloco([l * 0.52, 0.34, -0.3], [0.2, 0.17, 0.62], 0.1, 0.12)), ...par((l) => cap([l * 0.4, 0.42, 0.1], [l * 0.3, 0.3, 0.7], [0.12, 0.05])),
        cap([0, 0.66, -0.72], [0, 0.52, -1.35], [0.27, 0.1]), bloco([0, 0.86, -0.86], [0.02, 0.24, 0.4], 0.02, 0.06), elip([0, 0.98, -0.62], [0.15, 0.13, 0.16], 0.1), elip([0, 0.99, -0.5], [0.095, 0.08, 0.12], 0.02, corte),
        bloco([0, 0.78, -0.08], [0.27, 0.33, 0.42], 0.14, 0.08, corte), ...par((l) => elip([l * 0.54, 0.38, 0.33], [0.13, 0.1, 0.1], 0.03, corte)), ...nicho(0.62, 0.42, -0.9, 0.48),
      ], { passo: 0.055, material: LATARIA, tintas: [bloco([0, 0.6, 1.1], [0.07, 0.6, 0.75], 0.01, 0, { cor: BRANCO, material: LISO }), ...par((l) => elip([l * 0.54, 0.38, 0.28], [0.15, 0.12, 0.13], 0, { cor: PRETO, material: FOSCO })), elip([0, 0.99, -0.55], [0.11, 0.095, 0.15], 0, { cor: PRETO, material: FOSCO })] }),
      // asas em lâmina com aletas
      ...[[0.17, 1.72, 0.3], [0.25, 1.56, 0.2]].map(([y, z, c], i) => comTinta(pos(caixa(1.72 - i * 0.16, 0.035, c, BRANCO, 0.015), 0, y, z, 0.12 + i * 0.16))), ...par((l) => comTinta(pos(perfil([[-0.24, 0], [0.24, 0], [0.18, 0.16], [-0.24, 0.24]], 0.04, BRANCO, 0.012), l * 0.86, 0.12, 1.66))),
      ...[[1.12, -1.36, 0.42], [1.27, -1.5, 0.24]].map(([y, z, c]) => comTinta(pos(caixa(1.6, 0.045, c, BRANCO, 0.02), 0, y, z, 0.24))), ...par((l) => comTinta(pos(perfil([[-0.34, 0], [0.3, 0.08], [0.3, 0.38], [-0.34, 0.46]], 0.045, BRANCO, 0.015), l * 0.82, 0.9, -1.38))), ...par((l) => cano([l * 0.28, 0.45, -1.2], [l * 0.3, 1.12, -1.4], 0.032)),
      banco(-0.5, 0.36, 0.44), volante(0.24, 0.8), ...par((l) => [cano([l * 0.2, 0.36, 0.95], [l * 0.72, 0.37, 1.05], 0.022), cano([l * 0.2, 0.28, 1.15], [l * 0.72, 0.31, 1.05], 0.022)]), eixo(0.42, -0.9, 1.4), escape(0, 0.42, -1.38, 0.1), pos(caixa(0.2, 0.09, 0.04, LANTERNA, 0.02), 0, 0.66, -1.46), ...par((l) => [pos(tubo(0.012, 0.012, 0.2, GRAFITE, 5), l * 0.36, 0.62, 0.36, 0, 0, l * -0.8), comTinta(pos(bola(0.07, BRANCO, 1.3, 0.8, 0.5), l * 0.46, 0.7, 0.36))]),
  ],
  hornet: () => [
      esculpir([
        elip([0, 0.5, 0.78], [0.46, 0.34, 0.62]), bloco([0, 0.38, -0.15], [0.4, 0.15, 0.7], 0.12), cap([0, 0.56, -0.75], [0, 0.52, -1.35], [0.43, 0.14]), ...par((l) => elip([l * 0.44, 0.4, 0.05], [0.2, 0.17, 0.5])),
        elip([0, 0.66, 0.36], [0.34, 0.16, 0.24]), bloco([0, 0.84, -0.18], [0.32, 0.34, 0.4], 0.16, 0.08, corte), ...nicho(0.52, 0.29, 0.86, 0.36), ...nicho(0.58, 0.37, -0.76, 0.43),
      ], { passo: 0.055, material: LATARIA, tintas: [...[-0.92, -1.2].map((z) => bloco([0, 0.6, z], [0.8, 0.8, 0.07], 0.01, 0, { cor: PRETO, material: LISO })), bloco([0, 0.7, 0.62], [0.8, 0.8, 0.045], 0.01, 0, { cor: PRETO, material: LISO })] }),
      // asinhas translúcidas de enfeite, ferrão e antenas
      ...par((l) => [comTinta(pos(perfil([[-0.72, 0.5], [-0.62, 0.62], [0.1, 0.12], [-0.08, 0]], 0.035, BRANCO, 0.012), l * 0.42, 0.72, -0.82, 0, 0, 0)), pos(cano([0, 0, 0], [l * 0.1, 0.42, 0.2], 0.018), l * 0.16, 0.78, 0.86), pos(bola(0.055, LANTERNA), l * 0.26, 1.2, 1.06)]),
      pos(cone(0.13, 0.5, CROMO, 14), 0, 0.51, -1.68, -DEITADO), ...par((l) => farol(l * 0.24, 0.6, 1.27, 0.14)), pos(tubo(0.055, 0.055, 0.8, CROMO, 10), 0, 0.24, 1.42, 0, 0, DEITADO), ...par((l) => pos(bola(0.075, PRETO), l * 0.4, 0.24, 1.42)),
      ...par((l) => comTinta(paralama(0.34, 0.28, l * 0.68, 0.29, 0.86))), ...par((l) => comTinta(paralama(0.42, 0.38, l * 0.74, 0.37, -0.76))), banco(-0.5, 0.42, 0.54), volante(0.26, 0.86), eixo(0.29, 0.86, 1.1), eixo(0.37, -0.76, 1.2), ...par((l) => mola(l * 0.42, 0.34, 0.9, l, 3)), ...par((l) => escape(l * 0.3, 0.36, -1.28, 0.065)), ...par((l) => pos(bola(0.07, LANTERNA, 1.2, 1, 0.5), l * 0.3, 0.72, -1.2)),
  ],
  dune: () => [
      esculpir([
        bloco([0, 0.62, 0.1], [0.4, 0.12, 0.95], 0.1), elip([0, 0.78, 0.82], [0.4, 0.17, 0.5]), cap([0, 0.72, 1.0], [0, 0.66, 1.3], [0.24, 0.17]), ...par((l) => bloco([l * 0.42, 0.72, -0.25], [0.08, 0.15, 0.55], 0.06, 0.1)), elip([0, 0.86, 1.06], [0.16, 0.05, 0.16], 0.04), bloco([0, 1.02, -0.25], [0.32, 0.3, 0.44], 0.1, 0.06, corte),
      ], { passo: 0.055, material: LATARIA, tintas: [...par((l) => bloco([l * 0.2, 0.9, 0.95], [0.035, 0.3, 0.6], 0.01, 0, { cor: BRANCO, material: LISO }))] }),
      // gaiola de proteção
      ...par((l) => [cano([l * 0.46, 0.78, 0.42], [l * 0.42, 2.06, -0.1]), cano([l * 0.42, 2.06, -0.1], [l * 0.42, 2.06, -0.72]), cano([l * 0.42, 2.06, -0.72], [l * 0.5, 0.66, -1.12]), cano([l * 0.44, 1.35, -0.92], [l * 0.45, 1.3, 0.2], 0.032), cano([l * 0.42, 2.06, -0.72], [l * -0.46, 1.0, -1.02], 0.032)]), ...[-0.1, -0.72].map((z) => cano([-0.42, 2.06, z], [0.42, 2.06, z])), comTinta(pos(caixa(0.86, 0.05, 0.62, BRANCO, 0.02), 0, 2.11, -0.41)),
      ...[-0.33, -0.11, 0.11, 0.33].map((x) => farol(x, 2.22, -0.08, 0.085)), cano([-0.4, 2.15, -0.12], [0.4, 2.15, -0.12], 0.025), ...par((l) => farol(l * 0.2, 0.74, 1.4, 0.09)),
      cano([-0.36, 0.42, 1.52], [0.36, 0.42, 1.52], 0.045, CROMO), cano([-0.3, 0.86, 1.46], [0.3, 0.86, 1.46], 0.035, CROMO), ...par((l) => [cano([l * 0.36, 0.42, 1.52], [l * 0.3, 0.86, 1.46], 0.04, CROMO), cano([l * 0.26, 0.5, 1.2], [l * 0.32, 0.6, 1.5], 0.035)]),
      ...par((l) => [comTinta(paralama(0.52, 0.42, l * 0.84, 0.46, 0.94)), comTinta(paralama(0.62, 0.5, l * 0.88, 0.56, -0.84)), mola(l * 0.46, 0.56, 0.94, l, 5), mola(l * 0.48, 0.66, -0.84, l, 5), cano([l * 0.3, 0.56, 0.94], [l * 0.74, 0.46, 0.94], 0.035), cano([l * 0.3, 0.6, -0.84], [l * 0.76, 0.56, -0.84], 0.04)]),
      banco(-0.55, 0.64), volante(0.26, 1.1), pos(caixa(0.56, 0.34, 0.4, GRAFITE, 0.06), 0, 0.82, -1.12), ...[0, 1, 2].map((i) => pos(caixa(0.6, 0.025, 0.44, CROMO, 0.01), 0, 0.74 + i * 0.08, -1.12)), ...par((l) => escape(l * 0.38, 0.92, -1.3, 0.075)), pos(aro(0.36, 0.13, '#1b1d22', 18), 0, 1.42, -1.12, 0.12), pos(tubo(0.2, 0.2, 0.1, '#e3e8ef', 14), 0, 1.42, -1.14, DEITADO + 0.12),
  ],
  titan: () => [
      esculpir([
        bloco([0, 0.66, 0.78], [0.5, 0.26, 0.62], 0.12, 0.08), bloco([0, 0.56, -0.5], [0.58, 0.2, 0.85], 0.1, 0.1), ...par((l) => bloco([l * 0.52, 0.8, -0.95], [0.1, 0.18, 0.42], 0.07, 0.08)), bloco([0, 0.8, -1.3], [0.56, 0.18, 0.08], 0.06, 0.08), elip([0, 0.95, 0.82], [0.22, 0.09, 0.36], 0.08),
        bloco([0, 1.06, -0.24], [0.36, 0.34, 0.44], 0.1, 0.06, corte), bloco([0, 0.62, 1.44], [0.36, 0.17, 0.12], 0.04, 0.03, corte), ...nicho(0.62, 0.45, 0.92, 0.52), ...nicho(0.66, 0.53, -0.86, 0.6),
      ], { passo: 0.06, material: LATARIA, tintas: [bloco([0, 0.62, 1.36], [0.38, 0.19, 0.08], 0.03, 0, { cor: PRETO, material: FOSCO }), bloco([0, 1.05, 0.8], [0.09, 0.2, 0.7], 0.01, 0, { cor: BRANCO, material: LISO })] }),
      ...[-0.27, -0.16, -0.05, 0.06, 0.17, 0.28].map((x) => pos(caixa(0.05, 0.32, 0.05, CROMO, 0.02), x - 0.005, 0.62, 1.4)), pos(caixa(0.86, 0.06, 0.06, CROMO, 0.02), 0, 0.81, 1.39), pos(caixa(1.66, 0.2, 0.16, CROMO, 0.07), 0, 0.34, 1.54), ...par((l) => [pos(caixa(0.12, 0.34, 0.2, GRAFITE, 0.04), l * 0.44, 0.4, 1.56), farol(l * 0.62, 0.72, 1.3, 0.12)]), ...par((l) => pos(caixa(0.12, 0.06, 0.05, '#ff9d2e', 0.02), l * 0.62, 0.9, 1.3)),
      ...par((l) => [comTinta(paralama(0.52, 0.48, l * 0.86, 0.45, 0.92)), comTinta(paralama(0.6, 0.56, l * 0.9, 0.53, -0.86)), pos(caixa(0.26, 0.05, 0.9, GRAFITE, 0.02), l * 0.76, 0.36, 0.02)]),
      // chaminés cromadas com proteção perfurada
      ...par((l) => [pos(tubo(0.085, 0.085, 1.2, CROMO, 14), l * 0.6, 1.42, -0.62), pos(tubo(0.1, 0.085, 0.2, CROMO, 14), l * 0.6, 2.06, -0.66, -0.25), pos(tubo(0.115, 0.115, 0.5, GRAFITE, 12), l * 0.6, 1.3, -0.62), ...[1.14, 1.3, 1.46].map((y) => pos(aro(0.118, 0.016, CROMO, 14), l * 0.6, y, -0.62, DEITADO))]),
      banco(-0.56, 0.64, 0.66), volante(0.22, 1.06), eixo(0.45, 0.92, 1.5, 0.06), eixo(0.53, -0.86, 1.5, 0.07), pos(caixa(1.5, 0.16, 0.12, CROMO, 0.05), 0, 0.58, -1.5), ...par((l) => pos(tubo(0.1, 0.09, 0.4, CROMO, 14), l * 0.34, 0.4, -1.42, DEITADO)), ...par((l) => pos(caixa(0.2, 0.12, 0.05, LANTERNA, 0.02), l * 0.42, 0.82, -1.39)), pos(caixa(0.42, 0.14, 0.03, BRANCO, 0.02), 0, 0.68, -1.39), ...par((l) => pos(aro(0.07, 0.025, '#ff3b4e', 12), l * 0.3, 0.3, 1.66)),
  ],
  comet: () => [
      esculpir([
        cap([0, 0.44, -0.75], [0, 0.4, 1.2], [0.4, 0.2], 0.1), cap([0, 0.4, 1.2], [0, 0.4, 1.66], [0.2, 0.05], 0.1), ...par((l) => cap([l * 0.58, 0.42, -1.15], [l * 0.54, 0.4, -0.1], [0.23, 0.1], 0.14)), ...par((l) => cap([l * 0.2, 0.36, 1.1], [l * 0.58, 0.32, 0.72], [0.07, 0.05], 0.12)),
        bloco([0, 0.84, -0.12], [0.3, 0.34, 0.42], 0.16, 0.08, corte), elip([0, 0.66, 0.42], [0.28, 0.13, 0.3], 0.14), ...par((l) => cap([l * 0.58, 0.42, -1.34], [l * 0.58, 0.42, -1.6], 0.16, 0.02, corte)), ...nicho(0.6, 0.33, 0.86, 0.38),
      ], { passo: 0.055, material: LATARIA, tintas: [...[[0, 0.9], [0.16, 0.55], [-0.16, 0.55]].map(([x, c]) => bloco([x, 0.8, 0.75], [0.035, 0.6, c], 0.01, 0, { cor: BRANCO, material: LISO })), ...par((l) => elip([l * 0.58, 0.42, -1.42], [0.17, 0.17, 0.22], 0, { cor: PRETO, material: FOSCO }))] }),
      // três aletas, turbinas e nariz de luz
      ...par((l) => comTinta(pos(perfil([[-0.62, 0.62], [-0.3, 0.6], [0.34, 0], [-0.4, 0]], 0.06, BRANCO, 0.025), l * 0.6, 0.56, -1.0, 0, 0, l * -0.3))), comTinta(pos(perfil([[-0.6, 0.56], [-0.3, 0.52], [0.24, 0], [-0.42, 0]], 0.06, BRANCO, 0.025), 0, 0.74, -1.02)),
      ...par((l) => [pos(aro(0.185, 0.035, CROMO, 20), l * 0.58, 0.42, -1.36), pos(tubo(0.13, 0.06, 0.16, CROMO, 14), l * 0.58, 0.42, -1.3, DEITADO), pos(bola(0.07, '#ffb347', 1, 1, 0.6), l * 0.58, 0.42, -1.4)]), pos(bola(0.095, '#8fecff', 1, 1, 0.9, 14), 0, 0.4, 1.66), pos(aro(0.1, 0.022, CROMO, 16), 0, 0.4, 1.6), ...par((l) => pos(bola(0.075, FAROL, 0.7, 0.6, 1.4), l * 0.2, 0.47, 1.18)),
      ...par((l) => [comTinta(paralama(0.38, 0.3, l * 0.8, 0.33, 0.86)), comTinta(paralama(0.45, 0.38, l * 0.86, 0.39, -0.82))]), eixo(0.33, 0.86, 1.3), eixo(0.39, -0.82, 1.4), banco(-0.5, 0.42, 0.5), volante(0.28, 0.84), ...par((l) => pos(bola(0.06, LANTERNA, 0.6, 1.4, 0.5), l * 0.78, 1.1, -1.55)),
  ],
}

// Roda: pneu arredondado com sulcos, aro cromado de cinco raios e calota
export const geoRoda = () => juntar([
  pos(aro(0.74, 0.27, '#1b1d22', 18), 0, 0, 0, 0, Math.PI / 2).scale(1.75, 1, 1), ...Array.from({ length: 18 }, (_, i) => pos(pos(caixa(0.46, 0.05, 0.15, '#1b1d22', 0), 0, 0.99, 0), 0, 0, 0, (i * Math.PI * 2) / 18)),
  ...par((l) => [pos(aro(0.6, 0.045, '#e3e8ef', 22), l * 0.43, 0, 0, 0, Math.PI / 2), pos(tubo(0.58, 0.58, 0.04, '#33373f', 18), l * 0.3, 0, 0, 0, 0, Math.PI / 2), pos(tubo(0.15, 0.2, 0.14, '#ffd23a', 12), l * 0.45, 0, 0, 0, 0, l * -Math.PI / 2), ...[0, 1, 2, 3, 4].map((i) => pos(pos(caixa(0.07, 0.46, 0.13, '#e3e8ef', 0), l * 0.41, 0.36, 0), 0, 0, 0, (i * Math.PI * 2) / 5))]),
])
export const geoKart = (id) => juntar(MODELOS_KART[id]())
export const medidasKart = (id) => MEDIDAS[id]
