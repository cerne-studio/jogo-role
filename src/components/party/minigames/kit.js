import * as THREE from 'three'
import { bola, caixa, criarObra, geoArbusto, geoArvore, geoPalmeira, geoTuristaCabeca, geoTuristaCorpo, macia, matriz, pintar, repetir, tubo } from '../cena/cenario/pecas.js'
import { bando, criarArena } from './arena.js'

// Peças que as arenas dividem: clima, chão, bandeirinhas, plantas e torcida. Cada jogo monta o seu com elas.
const CLIMAS = {
  praia: { ceu: '#1f8fe0', horizonte: '#cfeefa', sol: ['#fff0d6', 2.75, [-16, 26, 14]] },
  tarde: { ceu: '#3f86cf', horizonte: '#ffd9a8', luz: ['#fff1dc', '#d8a878', 1.1], sol: ['#ffdcae', 2.8, [-18, 20, 16]] },
  mata: { ceu: '#2f97c4', horizonte: '#c4e6d8', luz: ['#e2f7e4', '#5f8a4c', 1.25], sol: ['#fff2c8', 2.5, [-14, 26, 12]] },
  arraial: { ceu: '#16204a', horizonte: '#5b4a86', luz: ['#ffd7a0', '#5a3f63', 1.5], sol: ['#ffc98a', 2.1, [-10, 22, 14]] },
  noite: { ceu: '#0a1230', horizonte: '#26345f', luz: ['#8ea6e0', '#26304f', 1.15], sol: ['#a9bcff', .9, [-12, 24, 10]] },
}
export const CORES_FESTA = ['#ff5a3c', '#ffd23f', '#2fa36b', '#38b6e0', '#ffffff', '#ff7ac0']

export function criarPalco({ clima = 'praia', alcance = 13, olho = [0, 1, .95], mira = [0, 0, 0], escala = 1.1, pontos }) {
  const c = CLIMAS[clima], [cor, forca, de] = c.sol
  const arena = criarArena({ ceu: c.ceu, horizonte: c.horizonte, luz: c.luz, sol: { cor, forca, de, alcance }, olho, mira, escala, pontos: typeof pontos === 'function' ? pontos : () => pontos })
  return { ...arena, obra: criarObra() }
}
export const moldura = (x, zPerto, zLonge, alto = 2.4) => [[-x, 0, zPerto], [x, 0, zPerto], [-x, 0, zLonge], [x, 0, zLonge], [0, alto, zLonge]]

export function chao(obra, cor, { largura = 130, fundo = 70, z = 0, y = 0, malha = 30 } = {}) {
  obra.poe(pintar(new THREE.PlaneGeometry(largura, fundo, malha * 2, malha).rotateX(-Math.PI / 2), cor), null, [0, y, z], { sombra: true })
}
export const areia = (x, y, z) => (Math.sin(x * 1.9) + Math.sin(z * 2.3 + x) > 1 ? '#eed093' : '#f2d59c')
export const grama = (x, y, z) => (Math.sin(x * 1.3 + Math.sin(z)) + Math.sin(z * 1.7) > .5 ? '#66ab50' : '#6cb254')
export const terra = (x, y, z) => (Math.sin(x * 1.6) + Math.sin(z * 2.1 + x * .7) > .7 ? '#b17240' : '#b87844')

export function bandeirinhas(obra, { x = 12, y = 4.4, z = -6, n = 30, barriga = 1.2 } = {}) {
  for (const s of [-1, 1]) obra.poe(tubo(.1, .14, y + barriga + .2, 8), '#fff6e4', [s * x, (y + barriga) / 2, z])
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; obra.poe(caixa(.42, .46, .04), CORES_FESTA[i % 5], [u * x, y + u * u * barriga, z, 1, 1, 1, 0, .1], { sombra: false }) }
}
export function palmeiras(cena, mat, lista) { return repetir(cena, geoPalmeira(), mat, lista.map(([x, z, s = 1.7]) => matriz(x, 0, z, s, s, s, x * 3))) }
export function arvores(cena, mat, lista) { return repetir(cena, geoArvore(), mat, lista.map(([x, z, s = 1.8]) => matriz(x, 0, z, s, s, s, x))) }
export function arbustos(cena, mat, lista) { return repetir(cena, geoArbusto(), mat, lista.map(([x, z, s = 1.3]) => matriz(x, 0, z, s, s, s, z)), { sombra: false }) }
export function morros(obra, cor = '#5f9a6d', z = -60) { for (const [x, s] of [[-34, 12], [-18, 15], [4, 11], [22, 16], [42, 12]]) obra.poe(bola(s, 1), cor, [x, -3, z - Math.abs(x) * .1, 1.5, .75, 1], { sombra: false }) }
export function casario(obra, { z = -16, n = 9, passo = 5.4, alto = 4.6 } = {}) {
  const paredes = ['#ff7fb0', '#ffd23f', '#38b6e0', '#ff8a3d', '#2bb673', '#fff3dc', '#b9a3e0']
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * passo, h = alto + ((i * 5) % 3) * .8, f = { sombra: false }
    obra.poe(caixa(passo - .3, h, 4), paredes[i % 7], [x, h / 2, z], f)
    obra.poe(caixa(passo, .3, 4.4), '#fffaf0', [x, h, z], f); obra.poe(caixa(passo - .1, .7, 4.2), '#c9582f', [x, h + .45, z], f)
    for (const dx of [-1.3, 1.3]) { obra.poe(caixa(1, 1.3, .1), '#ffffff', [x + dx, h * .68, z + 2.03], f); obra.poe(caixa(.76, 1.06, .1), '#2f5d7c', [x + dx, h * .68, z + 2.07], f) }
    obra.poe(caixa(1.1, 2, .1), '#7a4a2b', [x, 1, z + 2.04], f)
  }
}

// Torcida que pula mais quando `festa` sobe. lugares: [x, y, z]
export function torcida(cena, mat, lugares) {
  const n = lugares.length, corpos = bando(cena, geoTuristaCorpo(), mat, n, { sombra: false }), cabecas = bando(cena, geoTuristaCabeca(), mat, n, { sombra: false })
  lugares.forEach((_, i) => corpos.cor(i, ['#ffffff', '#ffd23f', '#3fa35c', '#2f7fd6', '#ff7a45', '#b06ce0'][(i * 5) % 6]))
  return (tempo, festa = 0) => {
    lugares.forEach(([x, y, z], i) => { const pulo = Math.abs(Math.sin(tempo * (3 + festa * 5) + i * 1.7)) * (.05 + festa * .4); corpos.pose(i, x, y + pulo, z, 1); cabecas.pose(i, x, y + pulo, z, 1) })
    corpos.usar(n); cabecas.usar(n)
  }
}
export const plateia = (n, x, z, y = 0, filas = 1) => Array.from({ length: n * filas }, (_, i) => [((i % n) - (n - 1) / 2) * (x * 2 / n) + Math.sin(i * 5) * .15, y + Math.floor(i / n) * .7, z - Math.floor(i / n) * 1.1])
export const anel = (r0, r1, cor, opacidade = .9) => [new THREE.RingGeometry(r0, r1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opacidade, depthWrite: false })]
export const SEM = { sombra: false, recebe: false }
export { bando, bola, caixa, macia, matriz, pintar, repetir, tubo, THREE }
