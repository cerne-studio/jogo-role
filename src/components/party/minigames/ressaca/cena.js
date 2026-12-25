import * as THREE from 'three'
import { bola, caixa, criarObra, geoBarco, geoGaivota, macia, matriz, pintar, repetir, tubo } from '../../cena/cenario/pecas.js'
import { bando, criarAgua, criarArena, juntar } from '../arena.js'
import { prender } from '../base.js'
import { RESSACA as R } from './ressaca.js'

const LADO = 7.8, MAX_ONDAS = 8 // meia largura da onda; ondas ao mesmo tempo na tela
const GIRO = { 'x1': 0, 'x-1': Math.PI, 'z1': -Math.PI / 2, 'z-1': Math.PI / 2 }

// Perfil da onda andando para +x, com 1 de comprimento (esticado por instância).
function geoOnda(alta) {
  const p = new THREE.Shape()
  if (alta) {
    p.moveTo(-1.3, -.5); p.bezierCurveTo(-.9, .6, -.7, 2.3, .1, 2.35); p.bezierCurveTo(.6, 2.35, .8, 1.95, .7, 1.6)
    p.bezierCurveTo(.45, 1.9, .1, 1.7, .1, 1.1); p.bezierCurveTo(.1, .6, .25, .2, .5, -.5)
  } else {
    p.moveTo(-.95, -.5); p.bezierCurveTo(-.7, .1, -.45, .62, .02, .62); p.bezierCurveTo(.4, .62, .5, .4, .42, .24); p.bezierCurveTo(.25, .3, .2, 0, .4, -.5)
  }
  const topo = alta ? 2.35 : .62, cores = alta ? ['#0f6fae', '#1f94cb', '#59c3e4'] : ['#17a7a5', '#35c6bb', '#8ce6d6']
  const g = new THREE.ExtrudeGeometry(p, { depth: 1, steps: 18, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -.5), v = g.attributes.position
  // crista irregular: sem isto a onda parece um muro
  const f = alta ? 9 : 19, solto = z => Math.sin(z * f) * .6 + Math.sin(z * f * 2.1 + 1) * .4
  for (let i = 0; i < v.count; i++) {
    const z = v.getZ(i), alto = prender(v.getY(i) / topo, 0, 1)
    v.setXYZ(i, v.getX(i) + solto(z + .3) * .2 * alto, v.getY(i) * (1 + solto(z) * .1 * alto), z)
  }
  g.computeVertexNormals()
  return pintar(g, (x, y, z) => { const a = y / topo / (1 + solto(z) * .1); return a > .84 ? '#ffffff' : a > .58 ? cores[2] : a > .26 ? cores[1] : cores[0] })
}

// Cargueiro do porto de Santos, ao fundo.
function porCargueiro(obra, x, z, ry) {
  const em = (...p) => matriz(x, -.4, z, 1, 1, 1, ry).multiply(matriz(...p))
  obra.poe(macia(17, 2.4, 3.6, .4), '#a63a35', em(0, .9, 0), { sombra: false })
  obra.poe(caixa(16.6, .3, 3.4), '#e9e2d3', em(0, 2.2, 0), { sombra: false })
  obra.poe(caixa(2.2, 3.4, 3), '#f7f3ea', em(-6.6, 4, 0), { sombra: false })
  obra.poe(caixa(2.3, .5, 3.1), '#2b4258', em(-6.6, 4.9, 0), { sombra: false })
  const cores = ['#e2703a', '#2f7fd6', '#f2c14e', '#3d9a5f', '#d9d4c7']
  for (let c = 0; c < 5; c++) for (let a = 0; a < 2 + (c % 2); a++) obra.poe(caixa(2, .95, 2.8), cores[(c * 2 + a) % 5], em(-3.6 + c * 2.15, 2.85 + a, 0), { sombra: false })
}

export function montarRessaca() {
  const arena = criarArena({
    ceu: '#2388dc', horizonte: '#bfe6f5', luz: ['#eef9ff', '#7fc6cf', 1.1],
    sol: { cor: '#fff0d6', forca: 2.7, de: [-14, 26, 12], alcance: 13 },
    olho: [0, 1, .92], mira: [0, 0, -.3],
    pontos: () => [[-7.6, 0, 6.4], [7.6, 0, 6.4], [-7.6, 0, -6.4], [7.6, 0, -6.4], [0, 2.2, -6.4]],
  })
  const { cena, mat, elenco, particulas } = arena
  const agua = criarAgua(cena, { cor: '#1b9fc2' })

  // paradas: boias de sinalização, pedras e o navio
  const obra = criarObra()
  porCargueiro(obra, -9, -31, .12)
  for (const [x, z, s] of [[-12.5, -7.5, 1.5], [-13.8, -6.2, 1], [13.6, 5.4, 1.3], [12.8, 7, .9], [15, -12, 2]]) obra.poe(bola(s, 1), '#7d7468', [x, -.7, z, 1, .7, 1, x], { sombra: false })
  for (const [x, z] of [[-9.6, 8.2], [9.6, 8.2], [-9.6, -8.6], [9.6, -8.6]]) {
    obra.poe(tubo(.34, .5, .8, 10), '#e23b3b', [x, -.2, z]); obra.poe(tubo(.2, .34, .7, 10), '#fff6e4', [x, .5, z]); obra.poe(bola(.17, 1), '#ffd23f', [x, 1, z])
  }
  for (const x of [-3, 0, 3]) for (const z of [-3, 0, 3]) obra.poe(tubo(.22, .26, 2, 7), '#6d4a2f', [x, -1.4, z], { sombra: false })
  obra.fechar(cena, mat)
  const barcos = repetir(cena, geoBarco(), mat, [matriz(15, -.5, -17, 1.3, 1.3, 1.3, .7), matriz(-19, -.5, -14, 1.1, 1.1, 1.1, -.5), matriz(22, -.5, -4, 1, 1, 1, 2.2)], { sombra: false })
  const gaivotas = bando(cena, geoGaivota(), mat, 4, { sombra: false })

  // deque: ladrilhos de três tábuas, em sentidos alternados; os de fora afundam
  const ladrilho = juntar(mat, o => ['#c98a4f', '#bb7a42', '#d69a5e'].forEach((c, i) => o.poe(caixa(.31, .24, .98), c, [(i - 1) * .325, -.12, 0])))
  const lado = R.MEIO * 2, deque = bando(cena, ladrilho, mat, lado * lado)
  const corda = bando(cena, pintar(caixa(1, .16, .16), '#fff1c9'), mat, 4)

  const matOnda = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, flatShading: true, transparent: true, opacity: .92 })
  const baixas = bando(cena, geoOnda(false), matOnda, MAX_ONDAS, { recebe: false }), altas = bando(cena, geoOnda(true), matOnda, MAX_ONDAS * 2, { recebe: false })
  const espuma = bando(cena, pintar(bola(.42, 1), '#ffffff'), mat, MAX_ONDAS * 4, { sombra: false })
  const trilhas = bando(cena, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: .42, depthWrite: false }), MAX_ONDAS, { sombra: false, recebe: false })
  const boias = bando(cena, pintar(new THREE.TorusGeometry(.72, .24, 8, 16).rotateX(Math.PI / 2), (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 4)) % 2 ? '#ff5a3c' : '#ffffff')), mat, 4)
  let vidas = {}, noAr = {}

  function desenharOndas(jogo, agora) {
    let b = 0, a = 0, e = 0, t = 0
    for (const o of jogo.ondas.slice(0, MAX_ONDAS)) {
      const frente = jogo.frente(o, agora), aviso = prender((agora - o.nasce) / R.AVISO, 0, 1)
      const sumindo = prender((R.MEIO + R.FORA - o.sentido * frente) / 1.6, 0, 1), sobe = Math.min(aviso, sumindo)
      const y = -2.6 * (1 - sobe) * (o.alta ? 1 : .4), ry = GIRO[o.eixo + o.sentido]
      const em = lateral => (o.eixo === 'x' ? [frente, y, lateral] : [lateral, y, frente])
      if (!o.alta) { baixas.pose(b++, ...em(0), 1, 1, LADO * 2, ry); continue }
      for (const s of [-1, 1]) {
        const borda = o.vao + s * o.largura / 2, comprimento = Math.max(.01, LADO - s * borda)
        altas.pose(a++, ...em(borda + s * comprimento / 2), 1, 1, comprimento, ry)
        const [x, , z] = em(borda + s * .2)
        espuma.pose(e++, x, y + .35, z, 1); espuma.pose(e++, x, y + 1.5, z, .8)
      }
      // caminho livre aceso desde o aviso até a onda passar
      const de = Math.max(-jogo.meio, o.sentido * frente), tam = jogo.meio - de
      if (tam > .05) {
        const meio = o.sentido * (de + tam / 2), pisca = o.largura * (aviso < 1 ? .86 + .14 * Math.sin(agora / 70) : 1)
        if (o.eixo === 'x') trilhas.pose(t++, meio, .03, o.vao, tam, 1, pisca); else trilhas.pose(t++, o.vao, .03, meio, pisca, 1, tam)
      }
    }
    baixas.usar(b); altas.usar(a); espuma.usar(e); trilhas.usar(t)
  }

  function desenharDeque(jogo, tempo) {
    for (let i = 0; i < lado; i++) for (let j = 0; j < lado; j++) {
      const x = i + .5 - R.MEIO, z = j + .5 - R.MEIO, sobra = Math.max(Math.abs(x), Math.abs(z)) + .5 - jogo.meio
      const cai = prender((sobra - .45) / .55, 0, 1), treme = sobra > .05 && cai < 1 ? Math.sin(tempo * 38 + i * 3 + j) * .025 : 0
      deque.pose(i * lado + j, x, treme - cai * cai * 3, z, 1, 1, 1, (i + j) % 2 ? Math.PI / 2 : 0, cai * .5 * Math.sign(z), -cai * .5 * Math.sign(x))
    }
    deque.usar(lado * lado)
    const m = jogo.meio
    corda.pose(0, 0, .1, -m, m * 2 + .16, 1, 1); corda.pose(1, 0, .1, m, m * 2 + .16, 1, 1)
    corda.pose(2, -m, .1, 0, m * 2, 1, 1, Math.PI / 2); corda.pose(3, m, .1, 0, m * 2, 1, 1, Math.PI / 2)
    corda.usar(4)
  }

  return {
    ...arena,
    atualizar(jogo, tempo, dt) {
      if (arena.comecar(jogo)) { vidas = {}; noAr = {} }
      const agora = arena.jogado(jogo, dt)
      agua(tempo); desenharOndas(jogo, agora); desenharDeque(jogo, tempo)
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.vidas < (vidas[id] ?? R.VIDAS)) particulas.soltar(b.x, .8, b.z, '#e9fbff', { quantas: 18, forca: 4, sobe: 6 })
        if (noAr[id] && b.puloEm === null) particulas.soltar(b.x, .1, b.z, '#f1d3a4', { quantas: 5, forca: 2, sobe: 1.5, vida: 380 })
        vidas[id] = b.vidas; noAr[id] = b.puloEm !== null
        if (b.vidas > 0) return { x: b.x, z: b.z, k: b.k, altura: R.PULO_ALTURA, rumo: b.rumo, acao: b.acao, visivel: jogo.fimEm !== null || agora >= b.tontoAte + 900 || agora < b.tontoAte || Math.floor(agora / 90) % 2 === 0 }
        // fora do jogo: boiando ao lado do deque
        const x = prender(b.x, -8.3, 8.3), z = prender(b.z, -7.4, 6.9), y = -1.15 + Math.sin(tempo * 2 + n) * .12
        const a = elenco.em(id)
        boias.pose(n++, a?.posto ? a.x : x, y + .75, a?.posto ? a.z : z, 1, 1, 1, tempo * .4, Math.sin(tempo * 1.7) * .1)
        return { x, y, z, rumo: Math.atan2(-x, -z), acao: 'triste' }
      })
      boias.usar(n)
      for (let i = 0; i < gaivotas.n; i++) {
        const v = tempo * (.16 + i * .03) + i * 1.7, raio = 11 + i * 2
        gaivotas.pose(i, Math.cos(v) * raio, 4.5 + i * .6, Math.sin(v) * raio - 5, .8, .8 + Math.sin(tempo * 7 + i) * .5, .8, -v)
      }
      gaivotas.usar(gaivotas.n)
      barcos.position.y = Math.sin(tempo * .9) * .12
      particulas.atualizar(dt)
    },
  }
}
