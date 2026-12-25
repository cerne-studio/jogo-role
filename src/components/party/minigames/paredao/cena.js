import * as THREE from 'three'
import { bola, caixa, criarObra, geoPalmeira, geoTuristaCabeca, geoTuristaCorpo, macia, matriz, pintar, repetir, tubo } from '../../cena/cenario/pecas.js'
import { CORES } from '../../cena/layout.js'
import { bando, criarArena, juntar } from '../arena.js'
import { PAREDAO as P } from './paredao.js'

const LARGO = P.ALCANCE + .55, ALTO = 2.75, FUNDO = 1.5, BOLAS = 12, CANHAO = 6.2 // na cena os canhões ficam mais perto que na conta: gol e goleiros aparecem maiores
const TORCIDA = 44, CAMISAS = ['#ffffff', '#ffd23f', '#3fa35c', '#2f7fd6', '#ff7a45', '#22303f']

export function montarParedao() {
  const arena = criarArena({
    ceu: '#3f86cf', horizonte: '#ffd9a8', luz: ['#fff1dc', '#d8a878', 1.1],
    sol: { cor: '#ffdcae', forca: 2.8, de: [-18, 20, 16], alcance: 17 },
    olho: [0, .62, 1], mira: [0, .9, 1.6],
    pontos: jogo => { const l = Math.max(2, jogo.participantes.length) * P.FAIXA / 2; return [[-l, 0, CANHAO + .6], [l, 0, CANHAO + .6], [-l, ALTO + .4, -FUNDO], [l, ALTO + .4, -FUNDO]] },
  })
  const { cena, mat, elenco, particulas } = arena

  const obra = criarObra()
  obra.poe(pintar(new THREE.PlaneGeometry(140, 60, 70, 30).rotateX(-Math.PI / 2), (x, y, z) => (Math.sin(x * 1.7) + Math.sin(z * 2.1 + x * .6) > .9 ? '#e8bf7e' : '#f0cc8f')), null, [0, 0, 8])
  // jardim da orla, avenida e os prédios tortos de Santos
  obra.poe(macia(80, .5, 3.4, .2), '#5da24b', [0, .1, -10], { sombra: false })
  obra.poe(caixa(140, .1, 9), '#5b6068', [0, .02, -17], { sombra: false })
  const paredes = ['#f3ead8', '#e8b48a', '#cfe0e6', '#f0d28a', '#e9cfc4', '#bcd3c2']
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 6.4, h = 10 + ((i * 7) % 5) * 2.2, torto = [0, .05, -.035, 0, .07, -.05][i % 6]
    const em = (...p) => matriz(x, 0, -26 - (i % 3), 1, 1, 1, 0, torto).multiply(matriz(...p))
    obra.poe(caixa(5.2, h, 5), paredes[i % 6], em(0, h / 2 - .3, 0), { sombra: false })
    for (let a = 1.8; a < h - 1; a += 1.7) obra.poe(caixa(4.4, .75, .12), '#4d7f9c', em(0, a, 2.52), { sombra: false })
    obra.poe(caixa(5.5, .3, 5.3), '#fffaf0', em(0, h - .2, 0), { sombra: false })
  }
  // arquibancada atrás dos gols
  for (let i = 0; i < 2; i++) obra.poe(caixa(25, .7 + i * .7, 1.1), i ? '#c98a4f' : '#d69a5e', [0, .35 + i * .35, -4.6 - i * 1.1])
  obra.poe(caixa(25.6, .75, .12), '#1c7f74', [0, .55, -3.9])
  for (let i = -8; i <= 8; i++) obra.poe(caixa(.75, .32, .06), i % 2 ? '#ffd23f' : '#ffffff', [i * 1.45, .56, -3.82], { sombra: false })
  // mastros com bandeirinhas
  for (const x of [-13.2, 13.2]) obra.poe(tubo(.1, .14, 5.6, 8), '#fff6e4', [x, 2.8, -4])
  for (let i = 0; i <= 32; i++) { const u = i / 32 * 2 - 1; obra.poe(caixa(.42, .46, .04), ['#ff5a3c', '#ffd23f', '#2fa36b', '#ffffff'][i % 4], [u * 13.2, 4.3 + u * u * 1.2, -4, 1, 1, 1, 0, .12], { sombra: false }) }
  obra.fechar(cena, mat)
  repetir(cena, geoPalmeira(), mat, [-19, -15.5, 15.8, 19.4, -9, 9].map((x, i) => matriz(x, 0, i < 4 ? -5 + i : -10, 2, 2, 2, x)))

  const lugares = Array.from({ length: TORCIDA }, (_, i) => ({ x: ((i % 22) - 10.5) * 1.12 + Math.sin(i * 5) * .15, y: i < 22 ? .7 : 1.4, z: i < 22 ? -4.6 : -5.7, fase: i * 1.7 }))
  const corpos = bando(cena, geoTuristaCorpo(), mat, TORCIDA, { sombra: false }), cabecas = bando(cena, geoTuristaCabeca(), mat, TORCIDA, { sombra: false })
  lugares.forEach((_, i) => corpos.cor(i, CAMISAS[(i * 5) % 6]))

  const traves = bando(cena, juntar(mat, o => {
    for (const s of [-1, 1]) { o.poe(tubo(.1, .1, ALTO, 10), '#ffffff', [s * LARGO, ALTO / 2, -.35]); o.poe(tubo(.05, .05, 2.9, 6).rotateX(-.42), '#ffffff', [s * LARGO, ALTO / 2 - .05, -.35 - FUNDO / 2 + .1]) }
    o.poe(tubo(.1, .1, LARGO * 2 + .2, 10).rotateZ(Math.PI / 2), '#ffffff', [0, ALTO, -.35])
  }), mat, 4)
  const redes = bando(cena, juntar(mat, o => {
    for (let i = 0; i <= 12; i++) o.poe(caixa(.025, ALTO, .025), '#ffffff', [(i / 6 - 1) * LARGO, ALTO / 2, 0])
    for (let i = 0; i <= 8; i++) o.poe(caixa(LARGO * 2, .025, .025), '#ffffff', [0, i / 8 * ALTO, 0])
  }), mat, 4, { sombra: false })
  const tapetes = bando(cena, pintar(caixa(LARGO * 2 + .3, .04, 1.5), '#ffffff'), mat, 4, { sombra: false })
  // canhão de praia que chuta a bola
  const canhoes = bando(cena, juntar(mat, o => {
    o.poe(tubo(.42, .5, 1.3, 14).rotateX(-Math.PI / 2), '#ffffff', [0, .62, 0]); o.poe(tubo(.5, .5, .18, 14).rotateX(Math.PI / 2), '#2b3640', [0, .62, -.62])
    for (const s of [-1, 1]) o.poe(tubo(.4, .4, .16, 14).rotateZ(Math.PI / 2), '#8a5a34', [s * .55, .4, .15])
  }), mat, 4)
  const bolas = bando(cena, pintar(bola(.3, 2), (x, y, z) => (Math.sin(x * 21) * Math.sin(y * 21) * Math.sin(z * 21) > .12 ? '#26323d' : '#ffffff')), mat, BOLAS)
  const alvos = bando(cena, new THREE.RingGeometry(.34, .46, 28), new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthTest: false }), BOLAS, { sombra: false, recebe: false })
  let vistos = 0, golEm = {}, festa = 0

  return {
    ...arena,
    atualizar(jogo, tempo, dt) {
      if (arena.comecar(jogo)) { vistos = jogo.vistos; golEm = {}; festa = 0 }
      const agora = arena.jogado(jogo, dt), ids = jogo.participantes
      for (; vistos < jogo.vistos; vistos++) {
        const c = jogo.chutes[vistos]
        for (const id of ids) {
          const x = jogo.bonecos[id].faixa + c.x
          if (c.destino[id] === 'defesa') { festa = 1; particulas.soltar(x, c.alta ? 1.8 : .5, .3, c.ouro ? '#ffc21f' : CORES[id], { quantas: 14, forca: 3.4, sobe: 4 }) } else golEm[id] = tempo
        }
      }
      festa = Math.max(0, festa - dt / 900)

      const naTela = jogo.chutes.filter(c => agora > c.sai - P.PREPARO && agora < c.chega + 620)
      let b = 0, a = 0
      ids.forEach((id, i) => {
        const { faixa } = jogo.bonecos[id], prepara = naTela.find(c => agora < c.sai), saiu = [...naTela].reverse().find(c => agora >= c.sai)
        const encolhe = prepara ? 1 - .22 * (1 - (prepara.sai - agora) / P.PREPARO) : 1 + .25 * Math.max(0, 1 - (agora - (saiu?.sai ?? -999)) / 180)
        const balanca = golEm[id] === undefined ? 0 : Math.max(0, 1 - (tempo - golEm[id]) * 2.4)
        traves.pose(i, faixa, 0, 0, 1); traves.cor(i, '#ffffff')
        redes.pose(i, faixa, 0, -.35 - FUNDO * .55 - balanca * .3 * Math.abs(Math.sin(tempo * 24)), 1, 1, 1, 0, -.12)
        tapetes.pose(i, faixa, .02, 0, 1); tapetes.cor(i, CORES[id])
        canhoes.pose(i, faixa, 0, CANHAO, 1, 1, encolhe, prepara ? -Math.sign(prepara.curva) * .28 : 0); canhoes.cor(i, prepara?.ouro ? '#ffc21f' : CORES[id])
        for (const c of naTela) {
          if (agora < c.sai || b >= BOLAS) continue
          const { k, x, y, z } = jogo.bola(c, agora), cor = c.ouro ? '#ffc21f' : '#ffffff', passou = (agora - c.chega) / 620
          if (passou <= 0) {
            bolas.pose(b, faixa + x, y, z * (CANHAO - .6) / P.LINHA, 1, 1, 1, 0, -agora / 70, c.curva * agora / 200)
            // alvo no gol: laranja pede pulo, branco pede só chegar no lado
            alvos.pose(a, faixa + c.x, c.alta ? 1.9 : .5, .1, 2.1 - 1.1 * Math.max(0, k)); alvos.cor(a++, c.alta ? '#ff5a1f' : '#ffffff')
          } else if (c.destino[id] === 'defesa') bolas.pose(b, faixa + x + Math.sign(x || 1) * passou * 1.6, Math.max(.3, y + 3.4 * passou - 5.5 * passou * passou), passou * 4.2, 1, 1, 1, 0, agora / 90)
          else bolas.pose(b, faixa + x, Math.max(.3, y - 3 * passou * passou), -Math.min(.95, passou * 6), 1, 1, 1, 0, -agora / 160)
          bolas.cor(b++, cor)
        }
      })
      for (const o of [traves, redes, tapetes, canhoes]) o.usar(ids.length)
      bolas.usar(b); alvos.usar(a)
      lugares.forEach((l, i) => {
        const pulo = Math.abs(Math.sin(tempo * (3 + festa * 5) + l.fase)) * (.06 + festa * .4)
        corpos.pose(i, l.x, l.y + pulo, l.z, 1); cabecas.pose(i, l.x, l.y + pulo, l.z, 1)
      })
      corpos.usar(TORCIDA); cabecas.usar(TORCIDA)
      elenco.atualizar(jogo, dt, (id, o) => ({ x: o.faixa + o.x, z: o.z, k: o.k, altura: P.PULO_ALTURA, rumo: o.rumo, acao: o.acao }))
      particulas.atualizar(dt)
    },
  }
}
