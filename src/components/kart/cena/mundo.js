import * as THREE from 'three'
import { criarRng } from '../motor/corrida.js'
import { alturaEm, limitar, pontoEm, voltaIdx } from '../motor/pista.js'
import { aro, bola, caixa, cone, juntar, pedra, pintar, pos, semAcabamento, tela, tubo } from './geo.js'
import { definirEconomia } from './escultura.js'
import { TEMAS } from './temas.js'

const suave = (a, b, x) => { const t = limitar((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
function ruido(x, z) {
  const h = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n) }
  const xi = Math.floor(x), zi = Math.floor(z), fx = suave(0, 1, x - xi), fz = suave(0, 1, z - zi)
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}

// Faixa contínua que acompanha a pista entre dois deslocamentos laterais (d, altura).
function fita(p, d0, y0, d1, y1, vPorMetro, { de = 0, ate = p.L, material, passo = 1 } = {}) {
  const n = Math.max(1, Math.round((ate - de) / p.h / passo))
  const v = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = []
  const a = {}
  for (let i = 0; i <= n; i++) {
    const s = de + ((ate - de) * i) / n
    pontoEm(p, s, d0, a)
    v.set([a.x, a.y + y0, a.z], i * 6)
    pontoEm(p, s, d1, a)
    v.set([a.x, a.y + y1, a.z], i * 6 + 3)
    uv.set([0, s * vPorMetro, 1, s * vPorMetro], i * 4)
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(v, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, material)
  m.receiveShadow = true
  m.renderOrder = 2
  return m
}

// Asfalto: brita, remendos, marcas de pneu e trincas; o relevo sai do mesmo desenho em tons de cinza.
const LADO = 1024
function brita(c, claro, rng) {
  const im = c.getImageData(0, 0, LADO, LADO), d = im.data
  for (let i = 0; i < d.length; i += 4) { const g = (rng() - 0.5) * claro; d[i] += g; d[i + 1] += g; d[i + 2] += g }
  c.putImageData(im, 0, 0)
}
function texEstrada(t, tema) {
  const liso = tema === 'espaco' || tema === 'neon', rng = criarRng(77)
  const riscos = Array.from({ length: 7 }, () => { const x = (rng() < 0.5 ? 0.3 : 0.7) * LADO + (rng() - 0.5) * 190; return [x, rng() * LADO, 200 + rng() * 500, (rng() - 0.5) * 70] })
  const trincas = Array.from({ length: 4 }, () => { let x = rng() * LADO, y = rng() * LADO; return Array.from({ length: 9 }, () => { x += (rng() - 0.5) * 34; y += 12 + rng() * 26; return [x, y] }) })
  const linha = (c, pts) => { for (const dy of [0, -LADO]) { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y + dy)); c.stroke() } }
  const cor = tela(LADO, LADO, (c, w, h) => {
    c.fillStyle = t.estrada
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 70; i++) { const x = rng() * w, y = rng() * h, r = 60 + rng() * 150, a = rng() < 0.5 ? '0,0,0' : '255,255,255'; for (const dy of [-h, 0, h]) { const g = c.createRadialGradient(x, y + dy, 0, x, y + dy, r); g.addColorStop(0, `rgba(${a},.05)`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(0, 0, w, h) } }
    for (const x of [0.3, 0.7]) { const g = c.createLinearGradient((x - 0.14) * w, 0, (x + 0.14) * w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h) }
    if (!liso) {
      brita(c, 62, rng)
      c.lineCap = 'round'
      c.strokeStyle = 'rgba(18,18,20,.26)'
      c.lineWidth = 15
      for (const [x, y, l, dx] of riscos) for (const lado of [-26, 26]) linha(c, [[x + lado, y], [x + lado + dx * 0.4, y + l / 2], [x + lado + dx, y + l]])
      c.strokeStyle = 'rgba(15,15,17,.38)'
      c.lineWidth = 2.4
      for (const q of trincas) linha(c, q)
    }
    if (tema === 'espaco') { c.strokeStyle = 'rgba(125,243,255,.16)'; c.lineWidth = 5; for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) c.strokeRect(x + 6, y + 6, 116, 116) }
    if (tema === 'neon') { c.shadowColor = t.faixa; c.shadowBlur = 26 }
    c.fillStyle = t.faixa
    c.globalAlpha = 0.9
    c.fillRect(w * 0.035, 0, w * 0.014, h)
    c.fillRect(w * 0.951, 0, w * 0.014, h)
    for (const x of [1 / 3, 2 / 3]) c.fillRect(w * x - 6, h * 0.12, 12, h * 0.36)
    c.globalAlpha = 1
    c.shadowBlur = 0
    if (!liso) { // tinta gasta
      c.fillStyle = t.estrada
      for (let i = 0; i < 1500; i++) { const x = [0.042, 0.958, 1 / 3, 2 / 3][i % 4] * w + (rng() - 0.5) * 18; c.fillRect(x, rng() * h, 1 + rng() * 2.4, 1 + rng() * 2.4) }
    }
  })
  if (liso) return { cor }
  // relevo: altura -> normal
  const relevo = tela(LADO, LADO, (c, w, h) => {
    c.fillStyle = '#808080'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 15000; i++) { const v = 90 + rng() * 90; c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.arc(rng() * w, rng() * h, 1.2 + rng() * 2.6, 0, 7); c.fill() }
    c.strokeStyle = '#101010'
    c.lineWidth = 3.5
    for (const q of trincas) linha(c, q)
    const e = c.getImageData(0, 0, w, h).data, s = c.createImageData(w, h), alt = (x, y) => e[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (alt(x - 1, y) - alt(x + 1, y)) * 1.3, dy = (alt(x, y - 1) - alt(x, y + 1)) * 1.3, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4
      s.data[i] = (dx / l * 0.5 + 0.5) * 255; s.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; s.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; s.data[i + 3] = 255
    }
    c.putImageData(s, 0, 0)
  })
  relevo.colorSpace = THREE.NoColorSpace
  return { cor, relevo }
}
// Granulado em cinza que multiplica a cor do chão: areia, grama, neve
const texChao = (tufos) => tela(512, 512, (c) => {
  const rng = criarRng(31)
  c.fillStyle = '#e6e6e6'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 9000; i++) { const v = 190 + rng() * 65; c.strokeStyle = c.fillStyle = `rgba(${v},${v},${v},.7)`; const x = rng() * 512, y = rng() * 512; if (tufos) { c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rng() - 0.5) * 7, y - 5 - rng() * 9); c.stroke() } else c.fillRect(x, y, 1 + rng() * 3, 1 + rng() * 2) }
})
const listras = (a, b, vertical) => tela(64, 64, (c) => { c.fillStyle = a; c.fillRect(0, 0, 64, 64); c.fillStyle = b; vertical ? c.fillRect(32, 0, 32, 64) : c.fillRect(0, 32, 64, 32) })
const setas = (fundo, seta) => tela(256, 256, (c) => {
  c.fillStyle = fundo
  c.fillRect(0, 0, 256, 256)
  c.strokeStyle = seta
  c.lineWidth = 30
  c.lineJoin = 'miter'
  for (const y of [40, 125, 210]) { c.beginPath(); c.moveTo(60, y + 40); c.lineTo(128, y - 20); c.lineTo(196, y + 40); c.stroke() }
})

export function ceu(t) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(t.ceu[0]) }, b: { value: new THREE.Color(t.ceu[1]) }, c: { value: new THREE.Color(t.ceu[2]) }, sol: { value: new THREE.Vector3(...t.sol).normalize() }, cs: { value: new THREE.Color(t.corSol) }, noite: { value: t.noite ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 a, b, c, sol, cs; uniform float noite;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); }
      void main(){ vec3 n = normalize(d); float y = max(n.y, 0.);
        vec3 k = mix(c, b, smoothstep(0., .16, y)); k = mix(k, a, smoothstep(.12, .75, y));
        float s = max(dot(n, sol), 0.);
        k += cs * (pow(s, 900.) * 3. + pow(s, 24.) * .22) * (1. - noite * .55);
        if (noite > .5) { vec3 g = floor(n * 150.); float e = h(g); vec3 f = fract(n * 150.) - .5; k += step(.992, e) * smoothstep(.45, .0, length(f)) * vec3(.9, .95, 1.) * smoothstep(.02, .25, n.y + .02 * noite) * 1.6; }
        gl_FragColor = vec4(k, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), mat)
  m.renderOrder = 5 // por último: só pinta onde não tem nada na frente
  m.frustumCulled = false
  return m
}

// Peças de cenário por tema: [geometria, quantidade, distância mínima da barreira, distância máxima, escala min, max, afundar]
function pecas(tema) {
  const nuvem = juntar([bola(3, '#fff', 1.6, 0.8, 1), pos(bola(2.4, '#fff', 1.3, 0.8, 1), 3.6, -0.2, 0.4), pos(bola(2.2, '#fff', 1.3, 0.75, 1), -3.6, -0.3, -0.3), pos(bola(1.8, '#fff'), 1.2, 1.6, 0)])
  const arv = (copa, tronco = '#8a5b3a') => juntar([pos(tubo(0.28, 0.42, 2.6, tronco, 7), 0, 1.3, 0), pos(pedra(1.9, copa[0], 1), 0, 3.9, 0), pos(pedra(1.35, copa[1], 1), 1.1, 3.3, 0.6), pos(pedra(1.3, copa[1], 1), -1.0, 3.5, -0.5), pos(pedra(1.1, copa[2], 1), 0.2, 5.3, 0.1)])
  if (tema === 'praia') {
    const folha = (i) => { const g = caixa(0.62, 0.06, 2.9, i % 2 ? '#3fae4e' : '#59c45a', 0); g.translate(0, 0, 1.4); const a = g.attributes.position; for (let k = 0; k < a.count; k++) { const z = a.getZ(k); a.setY(k, a.getY(k) - z * z * 0.2); a.setX(k, a.getX(k) * (1.25 - z * 0.36)) } return pos(pos(g, 0, 0, 0, -0.35), 0.55, 6.5, 0, 0, (i * Math.PI) / 4) }
    const palma = juntar([...[0, 1, 2, 3, 4, 5].map((i) => pos(tubo(0.2, 0.27, 1.2, i % 2 ? '#a9794c' : '#96683f', 8), 0.02 * i * i, 0.55 + i * 1.08, 0, 0, 0, -0.03 * i)), ...Array.from({ length: 8 }, (_, i) => folha(i)), ...[0, 1, 2].map((i) => pos(bola(0.2, '#7a4b27'), 0.55 + Math.cos(i * 2) * 0.25, 6.25, Math.sin(i * 2) * 0.25))])
    const sombrinha = juntar([pos(tubo(0.05, 0.05, 2.4, '#fff', 6), 0, 1.2, 0), ...Array.from({ length: 8 }, (_, i) => pos(pintar(new THREE.ConeGeometry(1.6, 0.7, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? '#ffffff' : '#ff5a6a'), 0, 2.5, 0)), pos(caixa(0.7, 0.14, 1.9, '#ffd45a'), 1.4, 0.3, 0.3)])
    const hotel = (c1, c2) => juntar([pos(caixa(9, 15, 8, c1, 0.4), 0, 7.5, 0), ...[0, 1, 2, 3, 4].map((a) => [pos(caixa(9.5, 0.3, 8.5, c2, 0.05), 0, 2.6 + a * 2.7, 0), pos(caixa(7.8, 1.3, 8.15, '#6fc7ea', 0.05), 0, 4 + a * 2.7 - 2.6 + 0.3, 0)]), pos(caixa(5, 1.6, 4, c2, 0.2), 0, 15.6, 0)])
    const veleiro = juntar([pos(caixa(1.6, 0.8, 4.6, '#fff', 0.3), 0, 0.3, 0), pos(tubo(0.07, 0.07, 6, '#8a5b3a', 6), 0, 3.4, 0), pos(cone(1.7, 5, '#ff6b5a', 3), 0, 3.6, -0.7), pos(cone(1.2, 3.8, '#ffffff', 3), 0, 3, 1)])
    return { chao: [[palma, 150, 2, 60, 0.85, 1.35, 0.1], [sombrinha, 46, 4, 22, 0.9, 1.1, 0], [hotel('#fff4e4', '#ff9d76'), 10, 28, 90, 0.9, 1.5, 1], [hotel('#e9fbff', '#45c2d8'), 9, 28, 90, 0.8, 1.7, 1], [juntar([pedra(1.4, '#b7ab98'), pos(pedra(0.9, '#cbbfa9'), 1.3, -0.2, 0.5)]), 40, 3, 70, 0.6, 1.8, 0.4]], agua: [[veleiro, 26]], ceu: [[nuvem, 24]] }
  }
  if (tema === 'canyon') {
    const mesa = juntar([0, 1, 2, 3, 4].map((i) => pos(tubo(11 - i * 0.7, 12.4 - i * 0.7, 4.6, ['#a9482a', '#c8633a', '#d9814d', '#b9532f', '#dd8d57'][i], 9), i * 0.3, 2 + i * 4.5, 0, 0, i * 0.23)))
    const cacto = juntar([pos(tubo(0.32, 0.36, 3.4, '#4f9a4a', 9), 0, 1.7, 0), pos(bola(0.32, '#4f9a4a'), 0, 3.4, 0), pos(tubo(0.2, 0.2, 0.9, '#4f9a4a', 8), 0.55, 1.8, 0, 0, 0, Math.PI / 2), pos(tubo(0.2, 0.2, 1.1, '#4f9a4a', 8), 0.98, 2.3, 0), pos(bola(0.2, '#ff7fae'), 0.98, 2.9, 0), pos(tubo(0.18, 0.18, 0.8, '#4f9a4a', 8), -0.5, 1.3, 0, 0, 0, Math.PI / 2), pos(tubo(0.18, 0.18, 0.8, '#4f9a4a', 8), -0.86, 1.64, 0)])
    const arco = juntar([pos(pintar(new THREE.TorusGeometry(9, 2.6, 6, 12, Math.PI), '#c8633a'), 0, 0, 0), pos(pedra(4, '#a9482a'), 9, 0, 0), pos(pedra(4, '#b9532f'), -9, 0, 0)])
    const caixaAgua = juntar([...[-1, 1].flatMap((a) => [-1, 1].map((b) => pos(tubo(0.14, 0.16, 5, '#7a4b2c', 6), a * 1.2, 2.5, b * 1.2))), pos(tubo(2, 2, 2.6, '#9a6038', 14), 0, 6.2, 0), pos(cone(2.3, 1.3, '#6d3f24', 14), 0, 8.1, 0)])
    const balao = juntar([pos(bola(4, '#ff5a4d', 1, 1.12, 1, 16), 0, 7, 0), pos(aro(3.95, 0.35, '#ffe08a', 24), 0, 7, 0, Math.PI / 2), pos(caixa(1.4, 1.1, 1.4, '#8a5a36'), 0, 0.4, 0), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => pos(tubo(0.03, 0.03, 3, '#444', 4), a * 0.9, 2.2, b * 0.9)))])
    return { chao: [[mesa, 34, 24, 170, 0.7, 2, 2], [cacto, 120, 2, 60, 0.7, 1.4, 0.1], [arco, 7, 26, 80, 0.8, 1.3, 1], [caixaAgua, 9, 7, 35, 0.9, 1.2, 0], [juntar([pedra(1.5, '#b5552f'), pos(pedra(1, '#cf7440'), 1.4, -0.3, 0.6)]), 110, 2, 90, 0.6, 2.4, 0.5]], ceu: [[nuvem, 12], [balao, 12]] }
  }
  if (tema === 'neon') {
    const predio = (w, h, c, luz, luz2) => { const l = [pos(caixa(w, h, w, c, 0), 0, h / 2, 0)]; for (let y = 2.5; y < h - 1.5; y += 2.6) for (let k = 0; k < 4; k++) for (let x = -w / 2 + 1.1; x < w / 2 - 0.6; x += 1.7) { const r = Math.sin(y * 13.1 + x * 7.7 + k * 31) ; if (r > -0.1) { const j = caixa(0.95, 1.25, 0.08, r > 0.75 ? luz2 : luz, 0); l.push(pos(pos(j, x, y, w / 2 + 0.03), 0, 0, 0, 0, (k * Math.PI) / 2)) } } for (const a of [-1, 1]) for (const b of [-1, 1]) l.push(pos(caixa(0.22, h, 0.22, luz2, 0), (a * w) / 2, h / 2, (b * w) / 2)); return juntar(l) }
    const poste = juntar([pos(tubo(0.09, 0.13, 7, '#4a4a78', 6), 0, 3.5, 0), pos(caixa(0.12, 0.12, 2.2, '#4a4a78', 0), 0, 7, 0.9), pos(caixa(0.3, 0.12, 1.1, '#7df3ff', 0.03), 0, 6.9, 1.7)])
    const holo = juntar([pos(aro(3, 0.18, '#ff3fb4', 28), 0, 4.5, 0), pos(aro(2.3, 0.12, '#29e6ff', 28), 0, 4.5, 0), pos(cone(1.1, 2.1, '#ffe14a', 3), 0, 4.7, 0), pos(tubo(0.7, 1, 1, '#2c2a5a', 8), 0, 0.5, 0)])
    return { brilho: true, chao: [[predio(11, 34, '#1b1940', '#5fd4ff', '#ff3fb4'), 34, 9, 110, 0.7, 1.4, 0], [predio(14, 22, '#241d4d', '#ffcf6a', '#29e6ff'), 32, 11, 110, 0.7, 1.4, 0], [predio(9, 52, '#151635', '#b18bff', '#ff8a3d'), 26, 18, 150, 0.8, 1.5, 0], [poste, 90, 1.2, 4, 0.9, 1.1, 0, true], [holo, 22, 4, 16, 0.8, 1.6, 0]], ceu: [] }
  }
  if (tema === 'neve') {
    const pinho = juntar([pos(tubo(0.25, 0.35, 1.6, '#6e4a33', 7), 0, 0.8, 0), ...[0, 1, 2, 3].flatMap((i) => [pos(cone(2.1 - i * 0.42, 1.9, '#2f7a5b', 9), 0, 2.1 + i * 1.25, 0), pos(cone(1.72 - i * 0.36, 1.1, '#f4faff', 9), 0, 2.62 + i * 1.25, 0)])])
    const chale = juntar([pos(caixa(6, 3.6, 5, '#9a5f38', 0.1), 0, 1.8, 0), pos(cone(5.4, 3.4, '#f4faff', 4), 0, 5.2, 0, 0, Math.PI / 4), pos(caixa(1.1, 2, 0.1, '#5a321c', 0.03), 0, 1, 2.52), ...[-1.9, 1.9].map((x) => pos(caixa(1.1, 1.1, 0.1, '#ffd96a', 0.03), x, 2, 2.52)), pos(caixa(0.8, 2.2, 0.8, '#7f8794', 0.05), 1.7, 6, 0)])
    const boneco = juntar([pos(bola(0.95, '#fff'), 0, 0.85, 0), pos(bola(0.68, '#fff'), 0, 2.1, 0), pos(bola(0.48, '#fff'), 0, 3.05, 0), pos(cone(0.09, 0.5, '#ff8a2e', 6), 0, 3.05, 0.6, Math.PI / 2), pos(tubo(0.4, 0.4, 0.5, '#23262d', 12), 0, 3.65, 0), pos(tubo(0.62, 0.62, 0.07, '#23262d', 12), 0, 3.42, 0), pos(aro(0.5, 0.11, '#ff3b4e', 14), 0, 2.65, 0, Math.PI / 2), ...[-0.17, 0.17].map((x) => pos(bola(0.06, '#111'), x, 3.2, 0.43))])
    const gelo = juntar([0, 1, 2, 3].map((i) => pos(pintar(new THREE.OctahedronGeometry(0.9 + i * 0.22).scale(0.6, 1.9, 0.6), ['#8fe3ff', '#c5f3ff', '#6fd0f7', '#a9ebff'][i]), Math.cos(i * 1.9) * 0.9, 1.2, Math.sin(i * 1.9) * 0.9, 0, 0, Math.cos(i * 1.9) * -0.35)))
    return { chao: [[pinho, 260, 2, 100, 0.8, 1.9, 0.2], [chale, 16, 8, 50, 0.9, 1.3, 0.4], [boneco, 26, 1.5, 9, 0.7, 1.2, 0.1], [gelo, 60, 2, 50, 0.8, 2.4, 0.5]], ceu: [[nuvem, 26]] }
  }
  if (tema === 'outono') {
    const celeiro = juntar([pos(caixa(8, 5, 10, '#c23b2e', 0.1), 0, 2.5, 0), pos(pintar(new THREE.CylinderGeometry(4.4, 4.4, 10.4, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.75, 1), '#5c636e'), 0, 5, 0), pos(caixa(3, 3.4, 0.1, '#ffffff', 0.02), 0, 1.7, 5.03), pos(caixa(2.6, 3, 0.12, '#8f2820', 0.02), 0, 1.6, 5.05)])
    const feno = juntar([pos(pintar(new THREE.CylinderGeometry(1, 1, 1.5, 16).rotateZ(Math.PI / 2), '#e2b84e'), 0, 1, 0), ...[-1, 1].map((l) => pos(pintar(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 16).rotateZ(Math.PI / 2), '#c99a35'), l * 0.76, 1, 0))])
    const abobora = juntar([...Array.from({ length: 6 }, (_, i) => pos(bola(0.42, i % 2 ? '#ff8a1f' : '#f5761a', 0.7, 1, 1), Math.cos(i * 1.047) * 0.26, 0.4, Math.sin(i * 1.047) * 0.26)), pos(tubo(0.06, 0.09, 0.25, '#5b7a2e', 6), 0, 0.9, 0)])
    return { chao: [[arv(['#e8622c', '#f28a32', '#ffb13d']), 130, 3, 100, 0.9, 1.9, 0.1], [arv(['#c93b2b', '#e0552e', '#f07c3a']), 90, 3, 100, 0.9, 1.7, 0.1], [arv(['#e0a52b', '#f2c043', '#ffd968']), 90, 3, 100, 0.8, 1.6, 0.1], [celeiro, 9, 16, 70, 0.9, 1.4, 0.3], [feno, 60, 2, 40, 0.8, 1.2, 0], [abobora, 90, 1.2, 22, 0.8, 1.8, 0]], ceu: [[nuvem, 20]] }
  }
  const planeta = (c, c2, anel) => juntar([bola(9, c, 1, 1, 1, 24), ...[[-0.35, 0.3], [0.25, 0.35], [0.6, 0.2]].map(([a, t]) => pos(aro(9.05 * Math.cos(a), t * 2, c2, 32), 0, 9 * Math.sin(a), 0, Math.PI / 2)), anel && pos(pintar(new THREE.RingGeometry(12, 17, 48), anel), 0, 0, 0, Math.PI / 2 - 0.35), anel && pos(pintar(new THREE.RingGeometry(12, 17, 48), anel), 0, 0, 0, -Math.PI / 2 - 0.35)])
  const satelite = juntar([caixa(1.6, 1.6, 2.4, '#d5dde8'), ...[-1, 1].map((l) => pos(caixa(4.2, 0.08, 1.7, '#3667d8', 0), l * 3.1, 0, 0)), pos(cone(0.9, 0.7, '#ffb52e', 14), 0, 1.3, 0, Math.PI)])
  const pilar = juntar([pos(pintar(new THREE.OctahedronGeometry(1.3).scale(0.7, 2.2, 0.7), '#7df3ff'), 0, 0, 0), pos(aro(1.6, 0.12, '#ffb52e', 22), 0, 0, 0, Math.PI / 2)])
  return { brilho: true, chao: [], voando: [[juntar([pedra(1.8, '#6b628f', 1), pos(pedra(0.9, '#8a80b3'), 1.3, 0.5, 0.4)]), 150, 6, 130, 0.5, 3.4], [satelite, 12, 14, 80, 0.9, 1.8], [pilar, 60, 3, 9, 0.8, 1.6]], planetas: [planeta('#ff8f5a', '#ffb884', '#ffd9a0'), planeta('#4fa8ff', '#9ad4ff'), planeta('#b071ff', '#d6b0ff', '#8fe9ff')] }
}

// Corredor do atalho: chão de terra (ou placa), muretas e a entrada disfarçada.
// De dia é uma moita que parece cenário; de noite, um pedaço de muro que é só holograma.
function montarAtalhoVisual(g, p, bocas, { t, mAcost, mMuro, texMuro, animar, rng }) {
  const q = p.atalho, chao = new THREE[t.noite ? 'MeshBasicMaterial' : 'MeshLambertMaterial']({ color: t.noite ? '#34307a' : new THREE.Color(t.acost).multiplyScalar(0.86), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })
  const m = (i) => i * q.h
  g.add(fita(q, -q.limite, 0.02, q.limite, 0.02, 1 / 8, { de: m(q.i0), ate: m(q.i1), material: chao }))
  // marcas de pneu: a pista pra quem repara
  const marca = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
  for (const d of [-1, 0.6]) g.add(fita(q, d, 0.05, d + 0.4, 0.05, 1, { de: m(1), ate: m(q.i1 + 3), material: marca }))
  for (const l of [-1, 1]) {
    // cada mureta só existe onde a borda já saiu da pista
    const fora = Array.from({ length: q.n }, (_, i) => i).filter((i) => q.naPista(q.x[i] - q.tz[i] * l * q.limite, q.z[i] + q.tx[i] * l * q.limite).dist > p.limite)
    const [de, ate] = [m(fora[0]), m(fora[fora.length - 1])]
    g.add(fita(q, l * q.limite, -0.1, l * q.limite, 0.85, 1 / 5, { de, ate, material: mMuro }))
    g.add(fita(q, ...(l > 0 ? [q.limite, 0.85, q.limite + 1, -2.2] : [-q.limite - 1, -2.2, -q.limite, 0.85]), 1 / 8, { de, ate, material: mAcost }))
  }
  if (!t.chao) g.add(fita(q, q.limite + 1, -1.2, -q.limite - 1, -1.2, 1 / 8, { de: m(q.i0), ate: m(q.i1), material: new THREE.MeshLambertMaterial({ color: t.muro[0], side: THREE.DoubleSide }) }))
  if (t.noite) for (const l of [-1, 1]) g.add(fita(q, l * 3 - 0.09, 0.06, l * 3 + 0.09, 0.06, 1, { de: m(q.i0 + 5), ate: m(q.i1 - 5), material: new THREE.MeshBasicMaterial({ color: t.faixa, polygonOffset: true, polygonOffsetFactor: -3 }) }))
  // placa de turbo lá dentro
  const placa = new THREE.MeshBasicMaterial({ map: setas('#ff7a1f', '#fff3c9'), polygonOffset: true, polygonOffsetFactor: -4 })
  g.add(fita(q, -2, 0.07, 2, 0.07, 1 / 4, { de: m(q.turbo - 3), ate: m(q.turbo + 3), material: placa }))

  if (t.noite) {
    const holo = new THREE.MeshBasicMaterial({ map: texMuro, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    for (const [de, ate] of bocas) g.add(fita(p, q.lado * p.limite, -0.1, q.lado * p.limite, 1.05, 1 / 5, { de, ate, material: holo }))
    animar.push((tempo) => { holo.opacity = Math.sin(tempo * 2.1) > 0.93 ? 0.25 + Math.random() * 0.4 : 0.86 }) // falha de vez em quando
    return
  }
  const [a, b, c] = { praia: ['#3fae4e', '#59c45a', '#2f9447'], canyon: ['#8f9a45', '#a9ad55', '#74803a'], neve: ['#2f7a5b', '#f4faff', '#dcebf7'], outono: ['#e8622c', '#f2a03a', '#c93b2b'] }[p.def.tema]
  const moita = semAcabamento(juntar([pos(pedra(1.25, a, 1), 0, 0.75, 0), pos(pedra(0.95, b, 1), 0.95, 0.6, 0.35), pos(pedra(0.9, c, 1), -0.9, 0.65, -0.3), pos(pedra(0.7, b, 1), 0.2, 1.55, 0.1)]))
  const lugares = []
  bocas.forEach(([de, ate], k) => {
    // na saída a moita fica rala: quem vem de dentro precisa enxergar a pista
    for (let s = de - 5; s <= ate + 5; s += k ? 3.4 : 1.7) for (const f of k ? [1] : [0.7, 2.4]) { const o = pontoEm(p, s + rng(), q.lado * (p.limite + f)); lugares.push([o.x, o.y - 0.25, o.z, rng() * 6.28, k ? 0.55 : 0.72 + rng() * 0.38]) }
    // a mesma moita aparece em outros pontos do muro, senão ela entrega o segredo
  })
  for (let n = 0; n < 14; n++) { const s0 = rng() * p.L; if (s0 < 90 || s0 > p.L - 90) continue; const l = rng() < 0.5 ? 1 : -1; if (l === q.lado && s0 > q.entrada - 45 && s0 < q.s1 + 45) continue; for (let i = 0; i < 9; i++) { const o = pontoEm(p, s0 + i * 1.7, l * (p.limite + 1.9 + rng())); lugares.push([o.x, o.y - 0.4, o.z, rng() * 6.28, 0.72 + rng() * 0.38]) } }
  const im = new THREE.InstancedMesh(moita, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), lugares.length), M = new THREE.Matrix4()
  lugares.forEach(([x, y, z, ry, e], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(e, e, e))))
  im.castShadow = im.receiveShadow = true
  im.computeBoundingSphere()
  g.add(im)
}

export function montarMundo(p) {
  definirEconomia(1)
  const t = TEMAS[p.def.tema]
  const g = new THREE.Group()
  const rng = criarRng(p.id.length * 977 + 5)
  const animar = []
  g.add(ceu(t))
  g.add(new THREE.HemisphereLight(t.ambiente[0], t.ambiente[1], t.ambiente[2]))
  const mb = (o) => new THREE.MeshLambertMaterial(o)
  const vert = mb({ vertexColors: true, flatShading: true })
  const luzProp = new THREE.MeshBasicMaterial({ vertexColors: true })

  // índice espacial das amostras: acha a pista mais próxima rápido
  const CEL = 24, mapa = new Map()
  for (let i = 0; i < p.n; i += 2) { const k = `${Math.floor(p.x[i] / CEL)},${Math.floor(p.z[i] / CEL)}`; (mapa.get(k) ?? mapa.set(k, []).get(k)).push(i) }
  // o atalho entra como pista estreita: o terreno acompanha e nada nasce em cima dele
  const at = p.atalho, folga = p.limite - at.limite
  for (let i = 0; i < at.n; i++) { const k = `${Math.floor(at.x[i] / CEL)},${Math.floor(at.z[i] / CEL)}`; (mapa.get(k) ?? mapa.set(k, []).get(k)).push(-1 - i) }
  const perto = (x, z, alcance = 72) => {
    let dist = Infinity, baixo = Infinity, idx = -1, alt = 0
    const r = Math.ceil(alcance / CEL), cx = Math.floor(x / CEL), cz = Math.floor(z / CEL)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const i of mapa.get(`${cx + a},${cz + b}`) ?? []) {
      const via = i < 0 ? at : p, j = i < 0 ? -1 - i : i, q = Math.hypot(x - via.x[j], z - via.z[j]) + (i < 0 ? folga : 0)
      if (q < p.limite + 10) baixo = Math.min(baixo, via.y[j])
      if (q < dist) { dist = q; idx = j; alt = via.y[j] }
    }
    return { dist, idx, y: baixo < Infinity ? baixo : alt }
  }
  const caixaMundo = new THREE.Box2()
  for (let i = 0; i < p.n; i++) caixaMundo.expandByPoint(new THREE.Vector2(p.x[i], p.z[i]))
  const centro = caixaMundo.getCenter(new THREE.Vector2()), raio = caixaMundo.getSize(new THREE.Vector2()).length() / 2

  const altura = (x, z) => {
    const n = perto(x, z)
    let base = (ruido(x / 46 + 7, z / 46) * 0.7 + ruido(x / 17, z / 17 + 3) * 0.3) * t.relevo
    if (p.def.tema === 'praia') base = 1 + base - suave(-188, -222, z) * 12 - suave(raio * 0.95, raio * 1.35, Math.hypot(x - centro.x, z - centro.y)) * 14
    if (p.def.tema === 'neve') base += suave(raio * 0.9, raio * 1.7, Math.hypot(x - centro.x, z - centro.y)) * 90 * ruido(x / 70, z / 70 + 9)
    const k = suave(p.limite + 7, p.limite + 48, n.dist)
    return (n.y - 0.9) * (1 - k) + base * k
  }

  // terreno
  if (t.chao) {
    const lado = raio * 2 + 420, div = 118
    const geo = new THREE.PlaneGeometry(lado, lado, div, div).rotateX(-Math.PI / 2).translate(centro.x, 0, centro.y)
    const a = geo.attributes.position, c = new Float32Array(a.count * 3)
    const cores = t.chao.map((h) => new THREE.Color(h)), k = new THREE.Color()
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i), y = altura(x, z)
      a.setY(i, y)
      const f = limitar((y + 1) / (t.relevo + 3) + (ruido(x / 9, z / 9) - 0.5) * 0.5, 0, 1)
      if (f < 0.5) k.lerpColors(cores[0], cores[1], f * 2)
      else k.lerpColors(cores[1], cores[2], f * 2 - 1)
      if (p.def.tema === 'praia' && y < 1.1) k.set(t.chao[0])
      k.toArray(c, i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
    geo.computeVertexNormals()
    const grao = texChao(p.def.tema === 'praia' || p.def.tema === 'outono')
    grao.wrapS = grao.wrapT = THREE.RepeatWrapping
    grao.repeat.setScalar(lado / 9)
    const m = new THREE.Mesh(geo, mb({ vertexColors: true, map: grao }))
    m.receiveShadow = true
    m.renderOrder = 3
    g.add(m)
    if (p.def.tema === 'neon') { const grade = new THREE.GridHelper(lado, 60, '#3a2f8f', '#2a2463'); grade.position.set(centro.x, -0.75, centro.y); g.add(grade) }
  }
  if (t.agua) {
    const tex = tela(256, 256, (c) => { c.fillStyle = t.agua; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = (i * 97) % 256, y = (i * 53) % 256; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 18, y - 9, x + 36, y); c.stroke() } })
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(70, 70)
    const agua = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800).rotateX(-Math.PI / 2), mb({ map: tex }))
    agua.position.y = -1.4
    agua.renderOrder = 4
    g.add(agua)
    animar.push((tempo) => { tex.offset.set(tempo * 0.012, tempo * 0.02); agua.position.y = -1.4 + Math.sin(tempo * 0.8) * 0.12 })
  }

  // pista
  const { cor: tex, relevo } = texEstrada(t, p.def.tema)
  for (const x of [tex, relevo]) if (x) x.wrapT = THREE.RepeatWrapping
  const mEstrada = p.def.tema === 'neon' ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.35, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.28 })
    : relevo ? new THREE.MeshStandardMaterial({ map: tex, normalMap: relevo, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.74, metalness: 0, envMapIntensity: 0.75 }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.4, envMapIntensity: 0.9 })
  g.add(fita(p, -p.w, 0, p.w, 0, 1 / 14, { material: mEstrada }))
  const zebra = listras(...t.zebra)
  zebra.wrapT = THREE.RepeatWrapping
  const mZebra = t.noite ? new THREE.MeshBasicMaterial({ map: zebra }) : mb({ map: zebra })
  const mAcost = mb({ color: t.acost, side: THREE.DoubleSide })
  const texMuro = setas(t.muro[0], t.muro[1])
  texMuro.wrapS = texMuro.wrapT = THREE.RepeatWrapping
  const mMuro = t.noite ? new THREE.MeshBasicMaterial({ map: texMuro, side: THREE.DoubleSide }) : mb({ map: texMuro, side: THREE.DoubleSide })
  // bocas do atalho: onde o corredor atravessa a linha do muro
  const bocas = [[Infinity, 0], [Infinity, 0]]
  for (let i = Math.floor(at.entrada / p.h) - 5; i * p.h < at.s1 + 40; i++) {
    const o = pontoEm(p, i * p.h, at.lado * p.limite)
    for (let j = 0; j < at.n; j++) if (Math.hypot(o.x - at.x[j], o.z - at.z[j]) < at.limite) { const b = bocas[j < at.n / 2 ? 0 : 1]; b[0] = Math.min(b[0], i * p.h); b[1] = Math.max(b[1], i * p.h); break }
  }
  montarAtalhoVisual(g, p, bocas, { t, mAcost, mMuro, texMuro, animar, rng })
  for (const l of [-1, 1]) {
    const par = (a, ya, b, yb) => (l < 0 ? [b, yb, a, ya] : [a, ya, b, yb])
    const lados = (a, ya, b, yb) => { const [q, r, s, u] = par(l * a, ya, l * b, yb); return [q, r, s, u] }
    g.add(fita(p, ...lados(p.w - 0.05, 0.03, p.w + 0.95, 0.12), 1 / 4, { material: mZebra }))
    g.add(fita(p, ...lados(p.w + 0.95, 0.0, p.limite, -0.05), 1 / 8, { material: mAcost }))
    for (const [de, ate] of l === at.lado ? [[0, bocas[0][0]], [bocas[0][1], bocas[1][0]], [bocas[1][1], p.L]] : [[0, p.L]]) {
      g.add(fita(p, l * p.limite, -0.1, l * p.limite, 1.05, 1 / 5, { de, ate, material: mMuro }))
      g.add(fita(p, ...lados(p.limite, 1.05, p.limite + 0.35, 1.05), 1 / 5, { de, ate, material: mZebra }))
      g.add(fita(p, l * (p.limite + 0.35), 1.05, l * (p.limite + 1.2), -2.2, 1 / 8, { de, ate, material: mAcost }))
    }
  }
  // por baixo (aparece em ponte e no espaço) e pilares
  const baixo = mb({ color: t.muro[0], side: THREE.DoubleSide })
  g.add(fita(p, p.limite + 1.2, -1.2, -p.limite - 1.2, -1.2, 1 / 8, { material: baixo, passo: 3 }))
  if (t.chao) {
    const pil = []
    for (let i = 0; i < p.n; i += 16) {
      const y = altura(p.x[i], p.z[i])
      const livre = !Array.from({ length: p.n }, (_, k) => k).some((k) => Math.abs(p.y[k] - p.y[i]) > 5 && Math.hypot(p.x[k] - p.x[i], p.z[k] - p.z[i]) < p.limite + 3)
      if (p.y[i] - y > 4 && livre) pil.push([p.x[i], y, p.z[i], p.y[i] - y - 1])
    }
    if (pil.length) { const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.6, 2, 1, 10).translate(0, 0.5, 0), baixo, pil.length); pil.forEach(([x, y, z, h], i) => im.setMatrixAt(i, new THREE.Matrix4().makeScale(1, h, 1).setPosition(x, y, z))); g.add(im) }
  }

  // turbos, rampas e linha de chegada
  // placa de turbo: base escura, trilhos laterais e setas em relevo que acendem em sequência
  const baseTurbo = new THREE.MeshStandardMaterial({ color: '#151826', roughness: 0.35, metalness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 })
  const seta = new THREE.ExtrudeGeometry(new THREE.Shape([[-2.5, -0.75], [0, 0.55], [2.5, -0.75], [2.5, 0.05], [0, 1.35], [-2.5, 0.05]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.13, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }).rotateX(-Math.PI / 2).rotateY(Math.PI)
  const setas3d = new THREE.InstancedMesh(seta, new THREE.MeshBasicMaterial(), p.turbos.length * 4), trilho = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.26, 8.4), new THREE.MeshStandardMaterial({ color: '#ffb31f', roughness: 0.25, metalness: 0.7 }), p.turbos.length * 2)
  const mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), et = new THREE.Euler(0, 0, 0, 'YXZ'), um = new THREE.Vector3(1, 1, 1), ct = new THREE.Color()
  p.turbos.forEach((b, i) => {
    g.add(fita(p, b.d - 3, 0.05, b.d + 3, 0.05, 1 / 4, { de: b.s - 4.2, ate: b.s + 4.2, material: baseTurbo }))
    const colocar = (malha, k, s, d, y) => { const o = pontoEm(p, s, d), sobe = (alturaEm(p, s + 1) - alturaEm(p, s - 1)) / 2; malha.setMatrixAt(k, mt.compose(new THREE.Vector3(o.x, o.y + y, o.z), qt.setFromEuler(et.set(-Math.atan(sobe), o.ang, 0)), um)) }
    for (let k = 0; k < 4; k++) { colocar(setas3d, i * 4 + k, b.s - 3.2 + k * 2, b.d, 0.07); setas3d.setColorAt(i * 4 + k, ct.set('#ff8a1f')) }
    ;[-1, 1].forEach((l, k) => colocar(trilho, i * 2 + k, b.s, b.d + l * 3.1, 0.12))
  })
  g.add(setas3d, trilho)
  animar.push((tempo) => { for (let i = 0; i < p.turbos.length * 4; i++) { const f = Math.max(0, Math.sin(tempo * 9 - (i % 4) * 1.1)); setas3d.setColorAt(i, ct.setRGB(1, 0.32 + f * 0.6, 0.03 + f * 0.45)) } setas3d.instanceColor.needsUpdate = true })
  const mRampa = mb({ map: setas('#ff8a1f', '#fff3c9'), side: THREE.DoubleSide })
  for (const r of p.rampas) {
    const A = r.s - r.comp / 2, B = r.s + r.comp / 2, v = [], uv = []
    const q = (s, d, y) => { const o = pontoEm(p, s, d); return [o.x, o.y + y, o.z] }
    const face = (a, b, c, d) => { v.push(...a, ...b, ...c, ...b, ...d, ...c); uv.push(0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1) }
    const e = r.d - r.meia, f = r.d + r.meia, H = 2
    face(q(A, e, 0.05), q(A, f, 0.05), q(B, e, H), q(B, f, H))
    face(q(B, e, H), q(B, f, H), q(B, e, 0), q(B, f, 0))
    face(q(A, e, 0.05), q(B, e, H), q(A, e, 0), q(B, e, 0))
    face(q(A, f, 0.05), q(B, f, H), q(A, f, 0), q(B, f, 0))
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, mRampa)
    m.castShadow = true
    g.add(m)
  }
  const texXadrez = tela(256, 64, (c) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#15171d'; c.fillRect(i * 16, j * 16, 16, 16) } })
  g.add(fita(p, -p.w, 0.04, p.w, 0.04, 1 / 4, { de: -2, ate: 2, material: new THREE.MeshBasicMaterial({ map: texXadrez, polygonOffset: true, polygonOffsetFactor: -2 }) }))
  const largo = p.limite * 2 + 3
  const portal = new THREE.Group()
  const faixa = tela(1024, 128, (c) => { const k = c.createLinearGradient(0, 0, 1024, 0); k.addColorStop(0, '#ff2f6d'); k.addColorStop(0.5, '#ff8a1f'); k.addColorStop(1, '#ffd23a'); c.fillStyle = k; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#fff'; c.font = 'italic 900 80px Geist, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 10; c.fillText('NITRO RUMBLE', 512, 68); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.shadowBlur = 0; c.fillStyle = (i + j) % 2 ? '#fff' : '#15171d'; c.fillRect(i * 16, j * 16, 16, 16); c.fillRect(1024 - 128 + i * 16, j * 16, 16, 16) } })
  const placa = new THREE.Mesh(new THREE.BoxGeometry(largo, 3, 0.8), new THREE.MeshBasicMaterial({ map: faixa }))
  placa.position.y = 8.6
  const pes = new THREE.Mesh(juntar([-1, 1].flatMap((l) => [pos(caixa(1.4, 10.4, 1.4, '#f4f6fa'), (l * largo) / 2, 5, 0), pos(caixa(1.6, 1.2, 1.6, '#ff2f6d'), (l * largo) / 2, 1.2, 0)])), vert)
  portal.add(placa, pes)
  const o = pontoEm(p, 0, 0)
  portal.position.set(o.x, o.y, o.z)
  portal.rotation.y = o.ang + Math.PI // frente da placa virada pra quem chega
  g.add(portal)

  // espalhar cenário
  const conj = pecas(p.def.tema), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3()
  const matProp = conj.brilho ? luzProp : vert
  const instanciar = (geo, lista, mat, sombra = true) => {
    if (!lista.length) return null
    semAcabamento(geo)
    const im = new THREE.InstancedMesh(geo, mat, lista.length)
    lista.forEach(([x, y, z, ry, e, rx = 0], i) => im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0)), S.setScalar(e))))
    im.castShadow = sombra && lista.length * geo.attributes.position.count < 240000
    im.receiveShadow = sombra
    im.renderOrder = 1
    im.computeBoundingSphere()
    g.add(im)
    return im
  }
  const sortear = (qtd, min, max) => {
    const l = []
    for (let tent = 0; l.length < qtd && tent < qtd * 14; tent++) {
      const i = Math.floor(rng() * p.n), d = (rng() < 0.5 ? -1 : 1) * (p.limite + min + rng() * rng() * (max - min))
      const x = p.x[i] - p.tz[i] * d, z = p.z[i] + p.tx[i] * d
      const q = perto(x, z, p.limite + min + 24)
      const daLargada = Math.min(i, p.n - i) * p.h // ali fica a arquibancada
      if (q.dist > p.limite + min - 0.5 && (daLargada > 64 || Math.abs(d) > p.limite + 22)) l.push([x, z, i, d])
    }
    return l
  }
  for (const [geo, qtd, min, max, e0, e1, afunda, alinhado] of conj.chao) {
    const l = []
    for (const [x, z, i, d] of sortear(qtd, min, max)) {
      const y = altura(x, z)
      if (t.agua && y < -0.6) continue
      l.push([x, y - afunda, z, alinhado ? p.ang[i] + (d > 0 ? Math.PI / 2 : -Math.PI / 2) : rng() * 6.28, e0 + rng() * (e1 - e0)])
    }
    instanciar(geo, l, matProp)
  }
  for (const [geo, qtd] of conj.agua ?? []) {
    const l = []
    for (let k = 0; k < qtd * 8 && l.length < qtd; k++) { const a = rng() * 6.28, r = raio * (0.9 + rng() * 1.3), x = centro.x + Math.cos(a) * r, z = centro.y + Math.sin(a) * r; if (altura(x, z) < -4) l.push([x, -1.4, z, rng() * 6.28, 1.2 + rng() * 1.4]) }
    instanciar(geo, l, vert, false)
  }
  for (const [geo, qtd] of conj.ceu ?? []) instanciar(geo, Array.from({ length: qtd }, () => { const a = rng() * 6.28, r = raio * (0.5 + rng() * 1.6); return [centro.x + Math.cos(a) * r, 60 + rng() * 70, centro.y + Math.sin(a) * r, rng() * 6.28, 1.4 + rng() * 3] }), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.12 }), false)
  for (const [geo, qtd, min, max, e0, e1] of conj.voando ?? []) instanciar(geo, sortear(qtd, min, max).map(([x, z, i]) => [x, p.y[i] + (rng() - 0.55) * 22, z, rng() * 6.28, e0 + rng() * (e1 - e0), max > 100 ? rng() * 3 : 0]), max > 100 ? vert : luzProp, false)
  ;(conj.planetas ?? []).forEach((geo, i) => { const m = new THREE.Mesh(geo, mb({ vertexColors: true, side: THREE.DoubleSide, fog: false })); const a = 0.6 + i * 2.2; m.position.set(centro.x + Math.cos(a) * 620, 120 + i * 60, centro.y + Math.sin(a) * 620); m.scale.setScalar(7 + i * 3); g.add(m); animar.push((tempo) => { m.rotation.y = tempo * 0.02 }) })

  // arquibancada com torcida nas retas perto da largada
  const cores = ['#ff3b4e', '#ffc21a', '#2f8bff', '#27c96b', '#ffffff', '#a855f7', '#ff8a1f'], arq = [], gente = []
  for (let f = 0; f < 5; f++) { arq.push(pos(caixa(22, 1, 1.7, f % 2 ? '#dfe5ee' : '#c4ccd8', 0), 0, 0.5 + f, f * 1.7)); for (let k = 0; k < 13; k++) if (rng() < 0.86) gente.push(pos(caixa(0.62, 0.9, 0.5, cores[Math.floor(rng() * 7)], 0), -10 + k * 1.66, 1.45 + f, f * 1.7), pos(bola(0.3, ['#f2c9a0', '#8d5a3a', '#e0ac7e', '#5c3a26'][Math.floor(rng() * 4)], 1, 1, 1, 5), -10 + k * 1.66, 2.15 + f, f * 1.7)) }
  arq.push(pos(caixa(23, 0.3, 9.4, '#ff3b4e', 0.05), 0, 10.4, 3.8, -0.1), ...[-11, 11].map((x) => pos(caixa(0.4, 10, 0.4, '#8b95a5', 0), x, 5, 8)))
  const gArq = juntar([...arq, ...gente]), lArq = []
  for (const s of [-46, -20, 20, 46]) for (const l of [-1, 1]) {
    const q = pontoEm(p, s, l * (p.limite + 4.5))
    if (Math.abs(p.curva[voltaIdx(p, Math.round(s / p.h))]) < 0.01 && perto(q.x, q.z).dist > p.limite + 3) lArq.push([q.x, alturaEm(p, s) - 0.4, q.z, p.ang[q.idx] + (l > 0 ? -Math.PI / 2 : Math.PI / 2), 1])
  }
  instanciar(gArq, lArq, vert)

  const sol = new THREE.DirectionalLight(t.corSol, t.forcaSol)
  sol.position.set(...t.sol).normalize().multiplyScalar(120)
  g.add(sol, sol.target)
  // com 3 ou 4 telas o asfalto perde o relevo: é o que mais custa por pixel
  const simples = (s) => { if (relevo) { mEstrada.normalMap = s ? null : relevo; mEstrada.needsUpdate = true } }
  return { grupo: g, tema: t, simples, sol, dirSol: new THREE.Vector3(...t.sol).normalize(), animar: (tempo) => animar.forEach((f) => f(tempo)) }
}
