import * as THREE from 'three'
import { brasil } from '../../dados/brasil.js'
import { CONTORNO, RIO } from './brasil-pecas.js'

// O chão do mapa grande: uma textura desenhada na montagem (terra, areia, trilha) e uma máscara de água que o shader anima.
export const AREA = { x0: -45, z0: -48, lado: 96 } // quadrado coberto pela textura
const COR = { santos: ['#6cb84a', '#7cc658'], sp: ['#8b91a0', '#9ba1ad'], rio: ['#52a03c', '#62b044'], nordeste: ['#f0d08e', '#fbe4b2'], sertao: ['#d98a4e', '#e59c60'], amazonia: ['#2f8a3a', '#3f9d42'], brasilia: ['#cf7446', '#dc8656'], sul: ['#6aa84e', '#7cb85c'], mar: ['#f6d696', '#fce2ac'] }
const LAGOS = [[13, 2.6, 1, 2], [28.4, -5, .9, .6], [27.6, -10.4, .8, .7], [-5, 2.4, 2, 1.1], [-5.6, 8.3, 2, .7]]
export const ILHOTAS = [[31.2, 1.9, 2.2], [34.8, -.6, 2.1], [37, -4.2, 2.5], [37.4, -8.3, 2.2], [36.2, -12.3, 2.3], [32.6, -15.6, 2.4]] // chão da Rota do Mar
const SERTAO = ['120', '121', '122', '123'], TABUAS = ['130', '131', '132', '133', '134']

// Curva fechada suave pelos pontos do contorno (também serve para saber o que é terra).
export const costa = (() => { const c = new THREE.CatmullRomCurve3(CONTORNO.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); return c.getPoints(260).map(p => [p.x, p.z]) })()
export function emTerra(x, z) {
  let dentro = false
  for (let i = 0, j = costa.length - 1; i < costa.length; j = i++) { const [xi, zi] = costa[i], [xj, zj] = costa[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) dentro = !dentro }
  return dentro
}
const LIGACOES = brasil.flatMap(c => c.saidas.map(s => [c, brasil.find(o => o.id === s)]))
const doMar = c => c.regiao === 'mar'

function tela(px) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), k = px / AREA.lado; g.setTransform(k, 0, 0, k, -AREA.x0 * k, -AREA.z0 * k); g.lineCap = g.lineJoin = 'round'; return [c, g] }
const tracar = (g, pontos, fecha) => { g.beginPath(); pontos.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); if (fecha) g.closePath() }
const oval = (g, x, z, rx, rz) => { g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2) }
// sorteio fixo: o mapa sai igual em toda TV
const sorte = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })()

function pintarTerra() {
  const [c, g] = tela(2048)
  g.fillStyle = '#f6d696'; g.fillRect(AREA.x0, AREA.z0, AREA.lado, AREA.lado)
  g.save(); tracar(g, costa, true); g.clip()
  // cada casa espalha a cor da região dela; as divisas se misturam sozinhas
  const base = [...brasil.filter(c => !doMar(c)).map(c => ({ x: c.x, z: c.z, cor: COR[SERTAO.includes(c.id) ? 'sertao' : c.regiao] })), ...[[-20, -14], [-26, -20], [-18, -24], [-14, -29], [2, -27], [12, -23], [-28, -11]].map(([x, z]) => ({ x, z, cor: COR.amazonia })), ...[[2, 31], [-5, 25], [-6, 14]].map(([x, z]) => ({ x, z, cor: COR.sul })), ...[[-8, 0], [-7, 5]].map(([x, z]) => ({ x, z, cor: COR.brasilia })), { x: 18, z: -10, cor: COR.sertao }, { x: 14, z: -10, cor: COR.sertao }]
  g.fillStyle = COR.brasilia[0]; g.fillRect(AREA.x0, AREA.z0, AREA.lado, AREA.lado)
  for (const raio of [11, 7, 5]) for (const b of base) { const r = g.createRadialGradient(b.x, b.z, 0, b.x, b.z, raio); r.addColorStop(0, b.cor[0]); r.addColorStop(.55, b.cor[0]); r.addColorStop(1, `${b.cor[0]}00`); g.fillStyle = r; g.fillRect(b.x - raio, b.z - raio, raio * 2, raio * 2) }
  // manchas mais claras: tiram a cara de cor chapada
  for (let i = 0; i < 520; i++) { const b = base[Math.floor(sorte() * base.length)], x = b.x + (sorte() - .5) * 11, z = b.z + (sorte() - .5) * 11; g.globalAlpha = .28; g.fillStyle = b.cor[1]; oval(g, x, z, .5 + sorte() * 1.3, .3 + sorte() * .8); g.fill() } g.globalAlpha = 1
  // sertão rachado, geada do Sul, gramado das cúpulas, roça do Sul
  g.strokeStyle = '#c0713a'; g.lineWidth = .09; for (let i = 0; i < 60; i++) { let x = 17 + sorte() * 8, z = -15 + sorte() * 14; g.beginPath(); g.moveTo(x, z); for (let k = 0; k < 3; k++) { x += (sorte() - .5) * 1.8; z += (sorte() - .5) * 1.8; g.lineTo(x, z) } g.stroke() }
  g.fillStyle = '#eaf4fb'; g.globalAlpha = .8; for (let i = 0; i < 26; i++) { oval(g, -1.6 + (sorte() - .5) * 7, 13.4 + (sorte() - .5) * 4.4, .3 + sorte() * .7, .2 + sorte() * .5); g.fill() } g.globalAlpha = 1
  g.fillStyle = '#7fb552'; oval(g, 8.9, -4.4, 3.6, 1.9); g.fill(); oval(g, 12.6, -9.2, 2.5, 2.4); g.fill(); oval(g, -5, .6, 3.4, 3.4); g.fill()
  // asfalto de São Paulo e da Esplanada, trilho do Sul
  for (const [a, b] of [[[6, 9.9], [11, 9.9]], [[15.6, 1.2], [10.6, 1.2]], [[6.4, -2.6], [11.6, -2.6]]]) { g.strokeStyle = '#fffaee'; g.lineWidth = 1.05; tracar(g, [a, b]); g.stroke(); g.strokeStyle = '#4a505e'; g.lineWidth = .85; g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = .07; g.setLineDash([.5, .4]); g.stroke(); g.setLineDash([]) }
  g.strokeStyle = '#6b5a4e'; g.lineWidth = .9; tracar(g, [[2, 11.4], [8, 11.4]]); g.stroke(); g.strokeStyle = '#c9ced6'; g.lineWidth = .09; for (const d of [-.25, .25]) { tracar(g, [[2, 11.4 + d], [8, 11.4 + d]]); g.stroke() }
  g.strokeStyle = '#c98f55'; g.lineWidth = 2.8; tracar(g, RIO); g.stroke()
  g.restore()
  // faixa de areia na beira
  g.strokeStyle = '#f6d696'; g.lineWidth = 1.8; tracar(g, costa, true); g.stroke(); g.strokeStyle = '#fbe9c0'; g.lineWidth = .9; g.stroke()
  for (const [x, z, r] of ILHOTAS) { g.fillStyle = '#f6d696'; oval(g, x, z, r, r * .9); g.fill(); g.fillStyle = '#fbe9c0'; oval(g, x, z, r * .8, r * .7); g.fill() }
  // trilha: borda, miolo e pedrinhas; tábuas no rio, na copa e no mar
  const trilha = (largura, cor, filtro) => { g.strokeStyle = cor; g.lineWidth = largura; for (const [a, b] of LIGACOES) if (filtro(a, b)) { tracar(g, [[a.x, a.z], [b.x, b.z]]); g.stroke() } }
  const madeira = (a, b) => (TABUAS.includes(a.id) || TABUAS.includes(b.id) || doMar(a) || doMar(b))
  trilha(2, 'rgba(70,50,30,.28)', () => true); trilha(1.75, '#e6d6b4', (a, b) => !madeira(a, b)); trilha(1.45, '#fffaee', (a, b) => !madeira(a, b))
  trilha(1.75, '#8a5f38', madeira); trilha(1.45, '#c08a58', madeira)
  g.strokeStyle = '#a5754a'; g.lineWidth = .09
  for (const [a, b] of LIGACOES) {
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz), ux = dx / n, uz = dz / n
    if (madeira(a, b)) { for (let t = 0; t < n; t += .42) { const x = a.x + ux * t, z = a.z + uz * t; tracar(g, [[x - uz * .72, z + ux * .72], [x + uz * .72, z - ux * .72]]); g.stroke() } } else { g.fillStyle = '#eadfc4'; for (let t = .3; t < n; t += .55) for (const l of [-.4, 0, .4]) { oval(g, a.x + ux * t - uz * l, a.z + uz * t + ux * l, .17, .13); g.fill() } }
  }
  return c
}

// Vermelho: água. Verde: fundura (0 na beira, 1 em mar aberto).
function pintarMascara() {
  const [c, g] = tela(1024)
  g.fillStyle = '#ffff00'; g.fillRect(AREA.x0, AREA.z0, AREA.lado, AREA.lado)
  const passos = 14
  for (let i = 0; i <= passos; i++) { const k = 1 - i / passos, v = Math.round(k * 255); g.strokeStyle = g.fillStyle = `rgb(255,${v},0)`; g.lineWidth = 1 + k * 15; tracar(g, costa, true); g.stroke(); for (const [x, z, r] of ILHOTAS) { oval(g, x, z, r + k * 6, r * .9 + k * 6); g.fill() } }
  g.fillStyle = '#000'; tracar(g, costa, true); g.fill(); for (const [x, z, r] of ILHOTAS) { oval(g, x, z, r, r * .9); g.fill() }
  g.fillStyle = 'rgb(255,20,0)'; for (const l of LAGOS) { oval(g, ...l); g.fill() }
  g.strokeStyle = 'rgb(255,0,255)'; g.lineWidth = 2.2; tracar(g, RIO); g.stroke() // azul: água barrenta
  return c
}

export function criarChaoBrasil() {
  const uTempo = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9 })
  const temTela = typeof document !== 'undefined'
  if (temTela) {
    const textura = (c, cor) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; if (cor) t.colorSpace = THREE.SRGBColorSpace; return t }
    const uTerra = { value: textura(pintarTerra(), true) }, uMascara = { value: textura(pintarMascara()) }
    mat.userData.texturas = [uTerra.value, uMascara.value]
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTempo, uTerra, uMascara })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vChao;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = (modelMatrix * vec4(position, 1.)).xz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vChao; uniform float uTempo; uniform sampler2D uTerra, uMascara; float gMar = 0.;
        vec3 tinta(float r, float g, float b) { return pow(vec3(r, g, b) / 255., vec3(2.2)); }`)
        .replace('#include <color_fragment>', `
        vec2 p = vChao, uv = (p - vec2(${AREA.x0.toFixed(1)}, ${AREA.z0.toFixed(1)})) / ${AREA.lado.toFixed(1)};
        bool fora = uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.;
        vec2 onda = vec2(sin(p.y * 1.7 + uTempo * .9), sin(p.x * 1.5 - uTempo * .8)) * .0011;
        vec3 mascara = fora ? vec3(1., 1., 0.) : texture2D(uMascara, uv + onda).rgb;
        vec3 terra = fora ? vec3(0.) : texture2D(uTerra, uv).rgb;
        float fundo = mascara.g;
        vec3 agua = mix(tinta(126., 232., 222.), tinta(38., 190., 214.), smoothstep(.04, .4, fundo));
        agua = mix(agua, tinta(20., 140., 204.), smoothstep(.4, 1., fundo));
        agua = mix(agua, tinta(169., 116., 63.), smoothstep(.3, .7, mascara.b)); // rio barrento
        float crista = sin(p.x * .55 + sin(p.y * .4 + uTempo * .4) * 2. + uTempo * .5) * sin(p.y * .8 - uTempo * .35);
        agua = mix(agua, agua * 1.16 + .03, smoothstep(.72, .86, crista) * .7);
        float vai = .5 + .5 * sin(uTempo * .8 + p.x * .3 + p.y * .2);
        gMar = smoothstep(.42, .58, mascara.r);
        float espuma = smoothstep(.2, .45, mascara.r) * (1. - smoothstep(.5, .72 + .2 * vai, mascara.r));
        espuma = max(espuma, (1. - smoothstep(.0, .018, abs(fundo - .07 - .05 * vai))) * gMar * (1. - step(.3, mascara.b)) * .8);
        diffuseColor.rgb = mix(terra, agua, gMar); diffuseColor.rgb = mix(diffuseColor.rgb, tinta(255., 255., 252.), espuma * .85);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .34, gMar);')
    }
  }
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), mat)
  malha.position.y = -.01; malha.receiveShadow = true; malha.userData.oclusor = false; malha.name = 'chao'
  return { malha, atualizar(tempo) { uTempo.value = tempo }, dispose() { mat.userData.texturas?.forEach(t => t.dispose()) } }
}
