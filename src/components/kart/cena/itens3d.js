import * as THREE from 'three'
import { aro, bola, caixa, cone, juntar, perfil, pos, tubo } from './geo.js'
import { esculpir } from './escultura.js'

// Itens do Nitro Rumble em 3D: a mesma peça aparece no ícone, flutuando atrás do kart e quando é lançada.
// Centro na origem, cerca de 1,6 de altura, frente pra +z.
const CROMO = '#c9d1db', PRETO = '#17191f', GRAFITE = '#33373f'
const DEITADO = Math.PI / 2
const par = (f) => [f(1), f(-1)]
const LUSTRE = [0.12, 0.1, 0], OURO = [0.18, 0.95, 0], LUZ = [0.05, 0, 0]
const cap = (a, b, r, cor, k = 0.05, extra) => ({ t: 'capsula', a, b, r, cor, k, ...extra })
const elip = (p, r, cor, k = 0.05, extra) => ({ p, r, cor, k, ...extra })
const RAIO = [[-0.1, 0.34], [0.16, 0.34], [0.04, 0.08], [0.2, 0.08], [-0.1, -0.36], [-0.02, -0.04], [-0.18, -0.04]]
const raio = (cor, larg, e = 1) => perfil(RAIO.map(([a, b]) => [a * e, b * e]), larg, cor, 0.015).rotateY(DEITADO)

// cilindro de nitro: garrafa azul com válvula cromada, cinta e raio em relevo
const garrafa = (cor = '#1f6bff') => [
  esculpir([cap([0, -0.42, 0], [0, 0.26, 0], 0.3, cor, 0.02), cap([0, 0.4, 0], [0, 0.6, 0], [0.16, 0.12], cor, 0.12)], { passo: 0.055, material: LUSTRE }),
  pos(tubo(0.13, 0.13, 0.12, CROMO, 14), 0, 0.7, 0), pos(tubo(0.05, 0.05, 0.3, CROMO, 10), 0, 0.72, 0.1, DEITADO), pos(aro(0.12, 0.035, '#ff3b4e', 16), 0, 0.84, 0, DEITADO), pos(tubo(0.025, 0.025, 0.14, CROMO, 8), 0, 0.8, 0),
  ...[-0.42, 0.18].map((y) => pos(tubo(0.312, 0.312, 0.07, '#ffd23a', 22), 0, y, 0)), pos(raio('#ffd23a', 0.06, 0.62), 0, -0.12, 0.31),
]
const MODELOS = {
  nitro: () => garrafa(),
  nitro3: () => [[-0.36, 0, 0.1], [0.36, 0, 0.1], [0, 0.06, -0.26]].flatMap(([x, y, z], i) => garrafa(['#1f6bff', '#ff4b3a', '#8a3dff'][i]).map((g) => g.scale(0.82, 0.82, 0.82).translate(x, y, z))).concat(pos(aro(0.52, 0.045, PRETO, 26), 0, -0.05, -0.02, DEITADO)),
  // tambor amassado pingando
  oleo: () => [
    pintarCom(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 28), '#3a3f4e', [0.35, 0.5, 0]),
    esculpir([elip([0.18, 0.56, 0.2], [0.26, 0.09, 0.24], '#5b2a9d', 0.04, { material: LUZ }), cap([0.3, 0.5, 0.34], [0.32, -0.05, 0.44], [0.1, 0.075], '#5b2a9d', 0.05, { material: LUZ }), cap([0.08, 0.52, 0.38], [0.08, 0.26, 0.43], [0.09, 0.06], '#5b2a9d', 0.05, { material: LUZ })], { passo: 0.055, material: [0.35, 0.5, 0] }),
    ...[-0.36, 0.02, 0.38].map((y) => pos(aro(0.43, 0.035, '#ffb21f', 26), 0, y, 0, DEITADO)), pos(caixa(0.4, 0.4, 0.03, '#ffb21f', 0.02), -0.12, -0.16, 0.42, 0, 0, Math.PI / 4), pos(raio(PRETO, 0.03, 0.42), -0.12, -0.16, 0.45),
  ],
  // bola de boliche com faixa giratória e furos
  boliche: () => [
    esculpir([elip([0, 0, 0], [0.8, 0.8, 0.8], '#6b22e0', 0.01), ...[[-0.12, 0.72], [0.14, 0.72], [0.01, 0.54]].map(([x, y]) => cap([x, y, 0.32], [x * 1.4, y * 1.4, 0.62], 0.075, null, 0.02, { corta: true }))], { passo: 0.075, material: LUSTRE, tintas: [{ t: 'bloco', p: [0, -0.08, 0], r: [0.9, 0.11, 0.9], canto: 0.02, cor: '#ffe14a', material: LUSTRE }] }),
  ],
  // foguete teleguiado
  missil: () => [
    esculpir([cap([0, 0, -0.5], [0, 0, 0.3], [0.3, 0.36], '#ff3b4e', 0.05), cap([0, 0, 0.3], [0, 0, 0.86], [0.34, 0.05], '#fff4e2', 0.12), cap([0, 0, -0.55], [0, 0, -0.78], [0.2, 0.25], GRAFITE, 0.03), cap([0, 0, -0.75], [0, 0, -1], 0.18, null, 0.02, { corta: true })], { passo: 0.06, material: LUSTRE, tintas: [{ t: 'bloco', p: [0, 0, -0.32], r: [0.6, 0.6, 0.06], canto: 0.01, cor: '#fff4e2', material: LUSTRE }] }),
    ...[0, 1, 2, 3].map((i) => pos(pos(perfil([[-0.72, 0.26], [-0.86, 0.72], [-0.6, 0.72], [-0.12, 0.26]], 0.07, '#ffd23a', 0.02), 0, 0, 0), 0, 0, 0, 0, 0, Math.PI / 4 + i * DEITADO)),
    // escotilhas e bico de sinal
    ...par((l) => [pos(aro(0.13, 0.035, CROMO, 18), l * 0.32, 0.08, 0.22, 0, DEITADO), pos(bola(0.115, '#38c8ff', 0.45, 1, 1, 14), l * 0.31, 0.08, 0.22)]), pos(bola(0.075, '#ffe14a'), 0, 0, 0.92),
  ],
  // escudo hexagonal com miolo de energia
  escudo: () => [
    pos(new THREE.CylinderGeometry(0.82, 0.82, 0.2, 6).rotateX(DEITADO).rotateZ(Math.PI / 6), 0, 0, 0), pos(new THREE.CylinderGeometry(0.62, 0.68, 0.3, 6).rotateX(DEITADO).rotateZ(Math.PI / 6), 0, 0, 0),
  ].map((g, i) => pintarCom(g, ['#e9eef6', '#18b8ff'][i], [[0.2, 0.9, 0], LUZ][i])).concat([pos(raio('#ffffff', 0.1, 1.25), 0, 0, 0.18), ...[0, 1, 2, 3, 4, 5].map((i) => pos(bola(0.065, '#ffd23a'), Math.cos(i * 1.047 + 0.523) * 0.72, Math.sin(i * 1.047 + 0.523) * 0.72, 0.1))]),
  // emissor de pulso: núcleo com anéis
  pulso: () => [
    pos(tubo(0.34, 0.5, 0.26, GRAFITE, 18), 0, -0.68, 0), pos(aro(0.44, 0.05, '#ffd23a', 24), 0, -0.56, 0, DEITADO), pos(tubo(0.1, 0.16, 0.5, CROMO, 12), 0, -0.36, 0), pintarCom(new THREE.SphereGeometry(0.33, 20, 14).translate(0, 0.18, 0), '#38c8ff', LUZ),
    ...[[0.52, 0.5], [0.66, -0.5], [0.8, 0.12]].map(([r, i]) => pintarCom(new THREE.TorusGeometry(r, 0.045, 8, 32).rotateX(DEITADO + i).translate(0, 0.18, 0), '#c9f3ff', [0.1, 0.6, 0])), ...[0, 1, 2].map((i) => pos(caixa(0.09, 0.09, 0.12, '#ff4fd8', 0.03), Math.cos(i * 2.09) * 0.8, 0.18 + Math.sin(i * 2.09) * 0.1, Math.sin(i * 2.09) * 0.78)),
  ],
  // nave com piloto curioso dentro da cúpula
  ovni: () => [
    esculpir([elip([0, -0.1, 0], [0.95, 0.24, 0.95], '#aab6ca', 0.03), elip([0, -0.26, 0], [0.5, 0.18, 0.5], '#5d687c', 0.06), elip([0, 0.04, 0], [0.56, 0.14, 0.56], '#e2e9f3', 0.05)], { passo: 0.075, material: [0.22, 0.85, 0] }),
    pintarCom(new THREE.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.12, 0), '#57f0b0', LUZ), ...par((l) => pos(bola(0.075, PRETO, 1, 1.4, 0.5, 10), l * 0.13, 0.32, 0.37)), ...Array.from({ length: 9 }, (_, i) => pos(bola(0.085, ['#ffe14a', '#ff4fd8', '#39f2ff'][i % 3], 1, 1, 1, 10), Math.cos(i * 0.698) * 0.86, -0.12, Math.sin(i * 0.698) * 0.86)), pos(tubo(0.018, 0.018, 0.24, CROMO, 6), 0, 0.62, 0), pos(bola(0.06, '#ff3b4e'), 0, 0.76, 0),
  ],
  // turbina dourada com coroa de engrenagem
  overdrive: () => [
    ...Array.from({ length: 12 }, (_, i) => pintarCom(new THREE.BoxGeometry(0.2, 0.2, 0.34).translate(0, 0.78, 0).rotateZ((i * Math.PI) / 6), '#ffc21a', OURO)), pintarCom(new THREE.TorusGeometry(0.62, 0.13, 10, 36), '#ffc21a', OURO), ...Array.from({ length: 9 }, (_, i) => pintarCom(new THREE.BoxGeometry(0.13, 0.42, 0.05).rotateY(0.7).translate(0, 0.34, 0).rotateZ((i * Math.PI * 2) / 9), '#ff7a1f', [0.25, 0.7, 0])),
    pintarCom(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 20).rotateX(DEITADO), '#ff2f6d', LUSTRE), pos(raio('#ffffff', 0.08, 0.52), 0, 0, 0.18),
  ],
  // halter: deixa o kart enorme
  gigante: () => [
    pos(tubo(0.11, 0.11, 1.5, CROMO, 14), 0, 0, 0, 0, 0, DEITADO), ...par((l) => [[0.42, 0.68, '#ff2f6d'], [0.6, 0.54, '#ffd23a'], [0.75, 0.38, '#ff2f6d']].map(([x, r, c]) => pintarCom(new THREE.CylinderGeometry(r, r, 0.15, 26).rotateZ(DEITADO).translate(l * x, 0, 0), c, LUSTRE))), ...par((l) => pos(aro(0.5, 0.045, '#ffffff', 26), l * 0.505, 0, 0, 0, DEITADO)),
    pos(perfil([[-0.2, -0.1], [0, 0.22], [0.2, -0.1], [0.08, -0.1], [0.08, -0.3], [-0.08, -0.3], [-0.08, -0.1]], 0.09, '#ffe14a', 0.02).rotateY(DEITADO), 0, 0.02, 0.17),
  ],
  // jatinho com cabine, asas e duas turbinas
  jato: () => [
    esculpir([cap([0, 0, -0.62], [0, 0, 0.42], [0.24, 0.27], '#ffffff', 0.05), cap([0, -0.02, 0.4], [0, -0.05, 0.95], [0.24, 0.05], '#ff3b4e', 0.1), elip([0, 0.2, 0.2], [0.17, 0.18, 0.34], '#1c3f78', 0.03, { material: LUZ })], { passo: 0.06, material: LUSTRE }),
    pos(perfil([[-0.5, 0], [0.32, 0], [-0.16, 0.86], [-0.46, 0.86]], 0.07, '#2f8bff', 0.02).rotateZ(-DEITADO), 0.1, -0.05, 0), pos(perfil([[-0.5, 0], [0.32, 0], [-0.16, 0.86], [-0.46, 0.86]], 0.07, '#2f8bff', 0.02).rotateZ(DEITADO), -0.1, -0.05, 0), pos(perfil([[-0.8, 0.12], [-0.3, 0.12], [-0.66, 0.68], [-0.86, 0.68]], 0.07, '#ff3b4e', 0.02), 0, 0, 0),
    ...par((l) => [pos(tubo(0.13, 0.15, 0.5, GRAFITE, 16), l * 0.42, -0.14, -0.2, DEITADO), pos(aro(0.135, 0.03, '#ffd23a', 18), l * 0.42, -0.14, 0.06), pos(bola(0.1, '#ff8a1f'), l * 0.42, -0.14, -0.44)]),
  ],
  // ímã em ferradura com faíscas nos polos
  ima: () => [
    pintarCom(new THREE.TorusGeometry(0.46, 0.19, 14, 26, Math.PI).rotateZ(Math.PI).translate(0, -0.12, 0), '#ff2438', LUSTRE), ...par((l) => [pintarCom(new THREE.CylinderGeometry(0.19, 0.19, 0.4, 16).translate(l * 0.46, 0.08, 0), '#ff2438', LUSTRE), pintarCom(new THREE.CylinderGeometry(0.195, 0.195, 0.28, 16).translate(l * 0.46, 0.4, 0), '#e9eef6', [0.15, 0.95, 0]), pos(raio('#ffe14a', 0.06, 0.4), l * 0.46, 0.74, 0)]),
  ],
  // redemoinho: anéis empilhados que abrem pra cima
  tornado: () => [
    ...Array.from({ length: 8 }, (_, i) => pintarCom(new THREE.TorusGeometry(0.1 + i * 0.095, 0.075 + i * 0.008, 8, 24, 5.3).rotateX(DEITADO).rotateY(i * 1.3).translate(Math.sin(i * 1.1) * 0.07, -0.74 + i * 0.2, Math.cos(i * 1.4) * 0.06), ['#e8f6ff', '#9fdcff', '#5cb8f2'][i % 3], [0.3, 0, 0])), ...[0, 1, 2].map((i) => pos(caixa(0.13, 0.13, 0.13, '#b07a45', 0.02), Math.cos(i * 2.1) * (0.5 + i * 0.12), -0.2 + i * 0.34, Math.sin(i * 2.1) * (0.5 + i * 0.12), i, i)),
  ],
  // bola de gelo com cristais
  gelo: () => [
    pintarCom(new THREE.IcosahedronGeometry(0.52, 1), '#bdeeff', [0.05, 0.15, 0]), ...[[0, 1, 0], [0, -1, 0], [1, 0.2, 0], [-1, 0.2, 0], [0, 0.2, 1], [0, 0.2, -1], [0.7, 0.75, 0.5], [-0.7, 0.75, -0.5], [0.6, -0.7, -0.6], [-0.6, -0.7, 0.6]].map(([x, y, z], i) => { const v = new THREE.Vector3(x, y, z).normalize(); return pintarCom(new THREE.OctahedronGeometry(0.17).scale(1, 2.3, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)).translate(v.x * 0.56, v.y * 0.56, v.z * 0.56), i % 2 ? '#5fd0ff' : '#ffffff', LUZ) }),
  ],
  // chiclete mascado com bola estourando
  chiclete: () => [
    esculpir([elip([0, -0.48, 0], [0.74, 0.24, 0.64], '#ff5fb0', 0.08), elip([0.42, -0.4, 0.28], [0.3, 0.24, 0.28], '#ff5fb0', 0.12), elip([-0.42, -0.42, -0.1], [0.34, 0.26, 0.3], '#ff3f9c', 0.12), cap([0, -0.4, 0], [0, 0, 0], [0.24, 0.15], '#ff5fb0', 0.14), elip([0, 0.32, 0], [0.5, 0.5, 0.5], '#ff8ccb', 0.08)], { passo: 0.065, material: [0.08, 0, 0] }), pos(bola(0.11, '#ffffff', 1.3, 0.8, 0.5), -0.18, 0.55, 0.38),
  ],
  // caixa de som com dois alto-falantes
  grave: () => [
    pos(caixa(1.05, 1.5, 0.74, '#3a2470', 0.08), 0, 0, 0), ...[[-0.3, 0.38], [0.42, 0.24]].map(([y, r]) => [pos(aro(r, 0.06, '#ff4fd8', 28), 0, y, 0.38), pintarCom(new THREE.CylinderGeometry(r * 0.95, r * 0.45, 0.12, 26).rotateX(DEITADO).translate(0, y, 0.36), GRAFITE, [0.4, 0.4, 0]), pos(bola(r * 0.36, '#39f2ff', 1, 1, 0.6, 16), 0, y, 0.42)]),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => pos(bola(0.08, CROMO), x * 0.46, y * 0.68, 0.34)), pos(aro(0.24, 0.05, CROMO, 16, Math.PI), 0, 0.74, 0),
  ],
}
function pintarCom(g, hex, acabamento) {
  const q = pos(g), c = new THREE.Color(hex), r = q.index ? q.toNonIndexed() : q, n = r.attributes.position.count
  r.deleteAttribute('uv')
  r.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3))
  r.setAttribute('mat', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => acabamento[i % 3]), 3))
  return r
}
const guardados = {}
export const geoItem = (id) => (guardados[id] ??= juntar(MODELOS[id]()))
export const IDS_ITEM = Object.keys(MODELOS)

// cápsula de item: cristal facetado dentro de dois anéis que giram
export const geoCapsula = () => juntar([
  pintarCom(new THREE.OctahedronGeometry(0.62).scale(1, 1.25, 1), '#ffb31f', [0.06, 0.25, 0]), pintarCom(new THREE.OctahedronGeometry(0.3).scale(1, 1.25, 1), '#fff6cf', LUZ),
  pintarCom(new THREE.TorusGeometry(1, 0.085, 10, 36), '#f4f8ff', [0.15, 0.9, 0]), pintarCom(new THREE.TorusGeometry(0.84, 0.05, 8, 32).rotateX(DEITADO), '#21d4ff', [0.1, 0.4, 0]), ...[0, 1, 2, 3].map((i) => pos(bola(0.12, '#ff2f6d'), Math.cos(i * DEITADO + 0.785), Math.sin(i * DEITADO + 0.785), 0)),
])
// cubo de gelo em volta de quem foi congelado
export const geoCubo = () => new THREE.IcosahedronGeometry(1.75, 1).scale(0.95, 0.85, 1.25)
// poça com volume: gotas fundidas e brilho
export const geoPoca = (cor = '#2a1450', brilho = '#6d3bd1') => esculpir([elip([0, 0, 0], [1.25, 0.11, 1.05], cor, 0.1), elip([0.85, 0, 0.55], [0.6, 0.1, 0.5], cor, 0.2), elip([-0.8, 0, -0.5], [0.65, 0.1, 0.55], cor, 0.2), elip([-0.7, 0, 0.75], [0.38, 0.09, 0.36], cor, 0.15), elip([0.35, 0.05, -0.2], [0.28, 0.12, 0.25], brilho, 0.12), elip([1.5, 0, -0.35], [0.18, 0.08, 0.18], cor, 0.05)], { passo: 0.09, material: [0.04, 0.35, 0] })

// Chama do turbo: labareda em 3D com miolo claro, que tremula no próprio desenho.
export function materialChama() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: `attribute vec3 tom; varying vec3 vTom; varying float vL; varying float vF; uniform float t;
      void main(){ vTom = tom; vec3 p = position; vL = uv.y; float s = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.7;
        float onda = sin(vL * 13. - t * 46. + s) * .16 + sin(vL * 23. - t * 71. + s * 2.) * .08;
        p.xy *= 1. + onda * (1. + vL); p.x += sin(t * 37. + vL * 8. + s) * .1 * vL * vL;
        vec4 m = modelViewMatrix * instanceMatrix * vec4(p, 1.); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(normal.xy, .15)); vF = abs(dot(n, normalize(-m.xyz)));
        gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vTom; varying float vL; varying float vF; void main(){ float k = 1. - vL; vec3 c = mix(vTom, vec3(1., .86, .5), smoothstep(.62, 1., k) * vF * .8);
      gl_FragColor = vec4(c * pow(k, .7) * (.12 + .75 * vF * vF), 1.);
      #include <colorspace_fragment>
    }`,
  })
}
// perfil de labareda apontando pra -z, da boca do escape (uv.y = 0) até a ponta (1)
export function geoChama() {
  const perfilChama = new THREE.CatmullRomCurve3([[0.09, 0], [0.17, 0.1], [0.2, 0.28], [0.165, 0.5], [0.1, 0.74], [0.04, 0.96], [0.001, 1.1]].map(([r, y]) => new THREE.Vector3(r, y, 0))).getPoints(22)
  const g = new THREE.LatheGeometry(perfilChama.map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y)), 20)
  return g.rotateX(-DEITADO)
}
