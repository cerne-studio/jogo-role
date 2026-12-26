import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { brasil } from '../../dados/brasil.js'
import { LADO_DADO, ladoDoDado } from '../camera.js'
import { criarBalanco } from '../fisica.js'
import { material } from './base.js'
import { MARCOS, MOLDES, MOVEIS, REPETIDOS } from './brasil-pecas.js'
import { emTerra } from './chaoBrasil.js'
import { materialMolde, montarPecas } from './montador.js'
import { caixa, criarObra, geoBarco, geoBonde, geoGuardaSol, macia, matriz, pintar, repetir, tubo } from './pecas.js'

// O mapa inteiro. Marcos, bichos e plantas vêm de docs/REGIOES.md; aqui ficam Santos, os encaixes e o movimento.
const LIGACOES = brasil.flatMap(c => c.saidas.map(s => [c, brasil.find(o => o.id === s)]))
const MESAS = brasil.map(c => { const l = ladoDoDado(c.id); return { x: c.x + l.x * LADO_DADO, z: c.z + l.z * LADO_DADO } })
function daTrilha(x, z) {
  let d = Infinity
  for (const [a, b] of LIGACOES) { const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)) }
  return d
}
const livre = (x, z, folga) => daTrilha(x, z) > 1.05 + folga && brasil.every(c => Math.hypot(c.x - x, c.z - z) > 1.5 + folga) && MESAS.every(m => Math.hypot(m.x - x, m.z - z) > 1.3 + folga * .6)
const FOLGA = { jangada: 1.1, arbusto: .25, vitoria: -1, ave: -9, capivara: .3 }

export function montarBrasil(cena) {
  const g = new THREE.Group(); g.name = 'cenario-brasil'; cena.add(g)
  const mat = materialMolde(), fosco = material(g, '#ffffff', { vertexColors: true, roughness: .8 })
  // marcos: uma malha por região, para o que está fora da tela ser descartado
  const porRegiao = {}, quedas = []
  for (const m of MARCOS) {
    const { geo, quedas: q } = montarPecas(m.pecas), [x, y, z] = m.onde
    ;(porRegiao[m.regiao] ||= []).push(geo.translate(x, y, z)); for (const c of q) quedas.push(c.translate(x, y, z))
  }
  for (const [regiao, partes] of Object.entries(porRegiao)) { const malha = new THREE.Mesh(mergeGeometries(partes), mat); malha.name = `marcos-${regiao}`; malha.castShadow = malha.receiveShadow = true; g.add(malha) }
  const agua = new THREE.MeshBasicMaterial({ color: '#ffffff' }), uQueda = { value: 0 }
  agua.onBeforeCompile = s => { s.uniforms.uQueda = uQueda; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; uniform float uQueda;').replace('#include <color_fragment>', 'float f = sin(vQ.x * 9.) * .5 + sin(vQ.x * 23.) * .3; diffuseColor.rgb = mix(vec3(.45, .78, .92), vec3(1.), smoothstep(-.1, .5, sin(vQ.y * 5. + uQueda * 7. + f * 3.)));') }
  const cachoeira = new THREE.Mesh(mergeGeometries(quedas), agua); cachoeira.userData.oclusor = false; g.add(cachoeira)

  // espécies: uma InstancedMesh cada, no mapa todo
  const lugares = {}
  const plantar = (especie, x, z, escala, cor = '#ffffff', y = 0) => (lugares[especie] ||= []).push({ x, z, y, escala, cor })
  for (const r of REPETIDOS) for (const p of r.em) {
    const [x, y, z] = p.length === 3 ? p : [p[0], 0, p[1]]
    if (y || r.especie === 'vitoria' || livre(x, z, FOLGA[r.especie] ?? .45)) plantar(r.especie, x, z, r.escala, r.cor, y)
  }
  for (const [x, z, s] of [[2.6, 30.1, .7], [4.8, 30.6, .7], [3.4, 32.5, .7], [2.5, 31.8, .7], [21.8, 17.9, .85], [22.4, 15.6, .8], [11.4, 25.6, .75], [16.4, 23.6, .75], [31.8, 3.4, .6], [36.2, .4, .6], [38.9, -5, .7], [39, -9.6, .65], [38, -13.4, .65], [34.4, -17, .65]]) if (livre(x, z, 0)) plantar('coqueiro', x, z, s)
  const coqueiros = lugares.coqueiro, balanco = criarBalanco(coqueiros), especies = {}, eixo = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3(), m = new THREE.Matrix4()
  const COM_SOMBRA = ['coqueiro', 'copa', 'redonda', 'araucaria', 'jangada']
  const por = (im, i, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => im.setMatrixAt(i, m.compose(v.set(x, y, z), q.setFromEuler(eixo.set(rx, ry, rz)), e.setScalar(s)))
  for (const [especie, lista] of Object.entries(lugares)) {
    const im = new THREE.InstancedMesh(montarPecas(MOLDES[especie]).geo, mat, lista.length)
    im.name = especie; im.castShadow = COM_SOMBRA.includes(especie); im.receiveShadow = true; im.userData.oclusor = !['ave', 'vitoria'].includes(especie)
    lista.forEach((p, i) => { p.s = p.escala * (.93 + .14 * Math.abs(Math.sin(i * 7.3))); por(im, i, p.x, p.y, p.z, especie === 'jangada' ? .5 : i * 2.1, 0, 0, p.s); im.setColorAt(i, new THREE.Color(p.cor)) })
    im.computeBoundingSphere(); im.frustumCulled = !['ave', 'jangada'].includes(especie); g.add(im); especies[especie] = im
  }

  // Santos condensado: estádio de bairro, prédios da orla, trilho do bonde, navio e guarda-sóis
  const obra = criarObra(), sol = { sombra: false }
  obra.poe(tubo(2.9, 2.7, 1.3, 24), (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) * 5) % 2 ? '#fffdf6' : '#ffd23f'), [7.6, .65, 15.6]); obra.poe(tubo(2.35, 2.35, .1, 24), '#54c545', [7.6, 1.32, 15.6], sol)
  obra.poe(caixa(3.4, .02, .07), '#ffffff', [7.6, 1.39, 15.6], sol); obra.poe(caixa(.07, .02, 2.6), '#ffffff', [7.6, 1.39, 15.6], sol); for (const [dx, dz] of [[-2.3, -1.6], [2.3, -1.6]]) { obra.poe(tubo(.07, .1, 2.6, 6), '#ffffff', [7.6 + dx, 1.9, 15.6 + dz]); obra.poe(macia(.8, .5, .14, .05), '#3a4150', [7.6 + dx, 3.2, 15.6 + dz]) }
  ;[['#e98a62', 2.6, 0], ['#8fd0ea', 3.2, .05], ['#ffd98a', 2.4, -.04]].forEach(([cor, h, torto], i) => { const x = 12.4 + i * 1.65, em = (...p) => matriz(x, 0, 15.6, 1, 1, 1, 0, torto).multiply(matriz(...p)); obra.poe(macia(1.4, h, 1.4, .08), cor, em(0, h / 2, 0)); obra.poe(caixa(1.55, .14, 1.55), '#ffffff', em(0, h, 0), sol); for (let a = .7; a < h - .3; a += .62) obra.poe(caixa(1.15, .3, .06), '#2f5d7c', em(0, a, .71), sol) })
  obra.poe(caixa(6.2, .05, 1.05), '#d9cfba', [13.4, .02, 18.1], sol); for (const d of [-.32, .32]) obra.poe(caixa(6.2, .06, .08), '#6b7280', [13.4, .06, 18.1 + d], sol)
  const navio = (geo, cor, x, y, z) => obra.poe(geo, cor, matriz(28, -.1, 20.5, 1, 1, 1, .7).multiply(matriz(x, y, z)), sol)
  navio(macia(2.4, 1.3, 8, .25), '#d8433f', 0, .4, 0); navio(caixa(2.5, .16, 8.1), '#ffffff', 0, 1.05, 0); navio(macia(2, 1.8, 1.4, .1), '#ffffff', 0, 1.9, -3); for (let i = 0; i < 10; i++) navio(caixa(1, .62, 1.5), ['#ffb52e', '#2fb4d8', '#2bb673', '#ff8a3d'][(i * 3) % 4], -.52 + (i % 2) * 1.04, 1.45 + Math.floor(i / 6) * .64, -1.2 + Math.floor((i % 6) / 2) * 1.6)
  // píer do tesouro na Rota do Mar
  obra.poe(macia(.9, .55, .6, .08), '#a8693c', [38.7, .3, -3.4]); obra.poe(macia(.95, .2, .65, .08), '#ffc21f', [38.7, .62, -3.4]); obra.poe(tubo(.05, .06, 2.2, 6), '#8a5a36', [33.2, 1.1, 3.1]); obra.poe(caixa(.9, .5, .04), '#ff5a3c', [33.65, 1.95, 3.1])
  obra.fechar(g, fosco)
  repetir(g, geoGuardaSol(), fosco, [[9.2, 25.4], [13.4, 24.2], [17.6, 21.8], [19.9, 19.9], [30, 3.6], [36.6, -13.9], [34.4, -14]].filter(([x, z]) => livre(x, z, -.1)).map(([x, z]) => matriz(x, 0, z, .8, .8, .8, x)), sol)
  const barcos = repetir(g, geoBarco(), fosco, [[24.5, 25, .8], [35.5, 12, .9], [44, -14, .9], [-14, 20, .9], [-17, 6, 1], [10, -36, .9]].map(([x, z, s]) => matriz(x, -.1, z, s, s, s, x)), { sombra: false }); barcos.userData.oclusor = false

  // móveis
  const moveis = Object.fromEntries(MOVEIS.map(o => { const malha = new THREE.Mesh(montarPecas(o.pecas).geo, mat); malha.position.set(...o.onde); malha.castShadow = o.nome !== 'Luz do farol'; malha.name = o.nome; malha.userData.oclusor = false; g.add(malha); return [o.nome, malha] }))
  const farol = moveis['Luz do farol']; farol.material = new THREE.MeshBasicMaterial({ color: '#fff6c9', transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending })
  const bonde = new THREE.Mesh(geoBonde().scale(.72, .72, .72), fosco); bonde.name = 'bonde'; bonde.position.set(13.4, .05, 18.1); bonde.castShadow = true; bonde.userData.oclusor = false; g.add(bonde)
  const aves = lugares.ave ?? [], jangadas = lugares.jangada ?? [], MORRO = [new THREE.Vector3(30, 2.2, 7.6), new THREE.Vector3(37, 4.5, 5.4)]

  function atualizar(tempo, dt = 0, veiculo = null) {
    balanco.atualizar(tempo, dt).forEach(({ lado, frente }, i) => { const p = coqueiros[i]; por(especies.coqueiro, i, p.x, 0, p.z, i * 2.1, frente, -lado, p.s) }); especies.coqueiro.instanceMatrix.needsUpdate = true
    aves.forEach((p, i) => { const a = tempo * (.5 + (i % 3) * .08) + i * 1.9; por(especies.ave, i, p.x + Math.cos(a) * 1.8, p.y + Math.sin(tempo * 2 + i) * .15, p.z + Math.sin(a) * 1.8, -a, 0, Math.sin(tempo * 8 + i) * .2, p.s * 1.1) }); if (especies.ave) especies.ave.instanceMatrix.needsUpdate = true
    jangadas.forEach((p, i) => por(especies.jangada, i, p.x, Math.sin(tempo + i) * .06, p.z, .5, 0, Math.sin(tempo * 1.2 + i) * .05, p.s)); if (especies.jangada) especies.jangada.instanceMatrix.needsUpdate = true
    uQueda.value = tempo; barcos.position.y = Math.sin(tempo) * .06
    const u = .5 - .4 * Math.cos(tempo * Math.PI / 14); moveis['Cabine do bondinho'].position.lerpVectors(MORRO[0], MORRO[1], u).y -= .25; moveis['Cabine do bondinho'].rotation.z = Math.sin(tempo * 1.6) * .04
    moveis['Bondinho amarelo dos Arcos'].position.x = 22.9 + Math.sin(tempo * .7) * 1.1
    farol.rotation.y = tempo * 1.05
    const b = Math.sin(tempo * .39) * 1.2; moveis['Barco de redes'].position.set(-9.9 + b * .43, .05 + Math.sin(tempo * 1.3) * .04, -18.6 - b); moveis['Barco de redes'].rotation.y = -.45
    moveis['Trem da serra'].position.x = 5.1 + Math.sin(tempo * .6) * .9; bonde.position.x = 13.4 + Math.sin(tempo * .45) * 1.2
    // metrô e ônibus só aparecem no evento da região deles; k vai de 0 a 1 na passagem
    const k = veiculo?.k ?? 0, metro = moveis['Metrô'], onibus = moveis['Ônibus de excursão']
    metro.visible = veiculo?.regiao === 'sp'; if (metro.visible) metro.position.x = 11 + 4 * k
    onibus.visible = veiculo?.regiao === 'brasilia'; if (onibus.visible) onibus.position.x = 7.2 + 3.6 * k
  }
  atualizar(0)
  return { grupo: g, empurrar: balanco.empurrar, atualizar, emTerra }
}
