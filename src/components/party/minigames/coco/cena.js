import * as THREE from 'three'
import { bola, caixa, criarObra, geoBarco, geoCadeira, geoGuardaSol, geoPalmeira, macia, matriz, pintar, repetir, tubo } from '../../cena/cenario/pecas.js'
import { CORES } from '../../cena/layout.js'
import { bando, criarAgua, criarArena, juntar } from '../arena.js'
import { COCO as K, QUIOSQUES } from './coco.js'

// O balcão fica fora do campo, atrás da zona de entrega.
const balcaoDe = ([x, z]) => [Math.sign(x) * 9.4, z < 0 ? -6.2 : 7.1]
const VERDE = '#4fa83d', OURO = '#ffc21f', MAX = K.MAX_COCOS + 12

export function montarCoco() {
  const arena = criarArena({
    ceu: '#1f8fe0', horizonte: '#cfeefa',
    sol: { cor: '#fff0d6', forca: 2.75, de: [-16, 26, 14], alcance: 16 },
    olho: [0, 1, 1], mira: [0, 0, 0],
    pontos: () => [[-10.6, 0, 7.8], [10.6, 0, 7.8], [-10.6, 3, -6.2], [10.6, 3, -6.2]],
  })
  const { cena, mat, elenco, particulas } = arena
  const agua = criarAgua(cena, { cor: '#1fa6c9', z: -42, y: -.25, largura: 130, fundo: 62, altura: .1 })

  const obra = criarObra()
  obra.poe(pintar(new THREE.PlaneGeometry(130, 26, 52, 12).rotateX(-Math.PI / 2), (x, y, z) => (z < -10.5 ? '#c9a266' : (Math.sin(x * 1.9) + Math.sin(z * 2.3 + x) > 1 ? '#eccb8d' : '#f2d59c'))), null, [0, 0, 1])
  obra.poe(caixa(130, .5, 1.2), '#ffffff', [0, -.17, -12.3], { sombra: false }) // espuma na beira
  // calçadão da orla em curvas pretas e brancas, na frente
  obra.poe(caixa(130, .3, 16), '#f4efe4', [0, .02, 18], { sombra: false })
  for (let i = -26; i <= 26; i++) obra.poe(tubo(.62, .62, .05, 14), '#3a3f46', [i * 1.25, .18, 11.4 + (i % 2 ? .45 : -.25), 1, 1, 1.5], { sombra: false })
  // corda do campo
  for (const [x, z] of [[-7.4, -6.2], [0, -6.2], [7.4, -6.2], [-9.6, -4], [9.6, -4], [-9.6, 4], [9.6, 4]]) { obra.poe(tubo(.09, .11, .8, 7), '#fff6e4', [x, .4, z]); obra.poe(bola(.15, 1), '#ff5a3c', [x, .85, z]) }
  obra.poe(caixa(14.8, .05, .05), '#fff6e4', [0, .6, -6.2]); for (const x of [-9.6, 9.6]) obra.poe(caixa(.05, .05, 8), '#fff6e4', [x, .6, 0])
  // ilha no horizonte
  for (const [x, z, s] of [[-30, -62, 9], [-20, -66, 12], [34, -64, 10], [44, -60, 7]]) obra.poe(bola(s, 1), '#5f9a6d', [x, -2, z, 1.5, .7, 1], { sombra: false })
  obra.fechar(cena, mat)

  repetir(cena, geoPalmeira(), mat, [[-13, -8, 1.9], [-11.6, -9.3, 1.5], [12.6, -8.6, 1.8], [14.5, -6, 1.5], [-15, 1, 1.7], [15.2, 2.5, 1.9]].map(([x, z, s]) => matriz(x, 0, z, s, s, s, x * 3)))
  const lazer = [[-5.6, -8.4], [-2, -9], [2.2, -8.3], [6, -9.1], [-12.2, -3], [12.3, -2.6], [-12.6, 5], [12.4, 6]]
  repetir(cena, geoGuardaSol(), mat, lazer.map(([x, z]) => matriz(x, 0, z, 1, 1, 1, x)), { cores: lazer.map((_, i) => ['#ffffff', '#ffd9a0', '#bfe9ff', '#ffc4b8'][i % 4]) })
  repetir(cena, geoCadeira(), mat, lazer.map(([x, z]) => matriz(x + .9, 0, z + .3, 1, 1, 1, x)))
  const barcos = repetir(cena, geoBarco(), mat, [matriz(-13, -.2, -24, 1.4, 1.4, 1.4, .6), matriz(9, -.2, -30, 1.4, 1.4, 1.4, -.7)], { sombra: false })

  // quiosques: balcão neutro e toldo na cor do dono
  const balcao = bando(cena, juntar(mat, o => {
    o.poe(macia(2, .9, 1.1, .1), '#a86a3a', [0, .45, 0]); o.poe(caixa(2.2, .12, 1.3), '#f3dcb0', [0, .95, 0])
    for (const x of [-.95, .95]) for (const z of [-.5, .5]) o.poe(tubo(.06, .06, 2.3, 6), '#fff6e4', [x, 1.15, z])
  }), mat, 4)
  const toldo = bando(cena, juntar(mat, o => { for (let i = 0; i < 6; i++) o.poe(caixa(.42, .12, 1.8), i % 2 ? '#ffffff' : '#fff1d8', [(i - 2.5) * .42, 2.35, 0, 1, 1, 1, 0, 0]); o.poe(tubo(.05, 1.35, .7, 4), '#ffffff', [0, 2.75, 0, 1.1, 1, .8, Math.PI / 4]) }), mat, 4)
  const zona = bando(cena, new THREE.RingGeometry(K.QUIOSQUE - .16, K.QUIOSQUE, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9 }), 4, { sombra: false, recebe: false })
  const pilha = bando(cena, pintar(bola(.26, 1), '#ffffff'), mat, 40)
  const cocos = bando(cena, juntar(mat, o => { o.poe(bola(.36, 2), '#ffffff', [0, 0, 0, 1, .92, 1]); o.poe(tubo(.13, .15, .08, 8), '#fff3d2', [0, .33, 0]) }), mat, MAX + 4 * K.CARGA)
  const mira = bando(cena, new THREE.RingGeometry(.3, .42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7a4b22', transparent: true, opacity: .55, depthWrite: false }), MAX, { sombra: false, recebe: false })
  const entrega = b => { const [x, z] = balcaoDe(b.quiosque); return [x, 1.4, z] }
  let entregas = {}, tontos = {}

  function arrumarQuiosques(jogo) {
    QUIOSQUES.forEach(([x, z], i) => {
      const [bx, bz] = balcaoDe([x, z])
      const dono = jogo.participantes.find(id => jogo.bonecos[id].quiosque[0] === x && jogo.bonecos[id].quiosque[1] === z)
      const cor = dono ? CORES[dono] : '#b9b2a4', ry = Math.atan2(-bx, -bz)
      balcao.pose(i, bx, 0, bz, 1, 1, 1, ry); toldo.pose(i, bx, 0, bz, 1, 1, 1, ry); toldo.cor(i, cor)
      zona.pose(i, x, .03, z, dono ? 1 : .001); zona.cor(i, cor)
    })
    balcao.usar(4); toldo.usar(4); zona.usar(4)
  }

  return {
    ...arena,
    atualizar(jogo, tempo, dt) {
      if (arena.comecar(jogo)) { entregas = {}; tontos = {}; arrumarQuiosques(jogo) }
      const agora = arena.jogado(jogo, dt)
      agua(tempo); barcos.position.y = Math.sin(tempo) * .1
      let n = 0, m = 0
      for (const c of jogo.cocos.slice(0, MAX)) {
        const queda = Math.max(0, (c.valeEm - agora) / 450), solto = c.dx || c.dz
        const y = .34 + (solto ? Math.max(0, Math.sin(Math.min(1, queda) * Math.PI)) * .9 : queda * queda * 7)
        cocos.pose(n, c.x, y, c.z, c.ouro ? 1.15 + Math.sin(tempo * 6) * .08 : 1, undefined, undefined, c.id + (c.ouro ? tempo * 2 : 0), .15); cocos.cor(n++, c.ouro ? OURO : VERDE)
        if (queda > 0 && !solto) mira.pose(m++, c.x, .04, c.z, 1.6 - queda * .6)
      }
      elenco.atualizar(jogo, dt, (id, b) => {
        const a = elenco.em(id), ax = a.posto ? a.x : b.x, az = a.posto ? a.z : b.z
        b.carga.forEach((ouro, i) => { cocos.pose(n, ax + Math.sin(tempo * 9 + i) * .03 * i, 2.2 + i * .55, az, .85); cocos.cor(n++, ouro ? OURO : VERDE) })
        if (b.entregouEm > (entregas[id] ?? -1)) { entregas[id] = b.entregouEm; particulas.soltar(...entrega(b),  CORES[id], { quantas: 16, forca: 3, sobe: 5 }) }
        if (b.tontoAte > (tontos[id] ?? 0)) { tontos[id] = b.tontoAte; particulas.soltar(b.x, 1.2, b.z, '#fff27a', { quantas: 12, forca: 4, sobe: 4 }) }
        if (agora < b.arrancaAte) particulas.soltar(ax, .15, az, '#f6e0b3', { quantas: 1, forca: 1.4, sobe: 1.6, vida: 380 })
        return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao }
      })
      cocos.usar(n); mira.usar(m)
      // o que já foi entregue vai enchendo o balcão
      let p = 0
      for (const id of jogo.participantes) {
        const [x, z] = balcaoDe(jogo.bonecos[id].quiosque), ry = Math.atan2(-x, -z)
        for (let i = 0; i < Math.min(10, jogo.scores[id]); i++) {
          const l = (i % 5 - 2) * .4, f = Math.floor(i / 5) * .42 - .2
          pilha.pose(p, x + Math.cos(ry) * l + Math.sin(ry) * f, 1.24, z - Math.sin(ry) * l + Math.cos(ry) * f, 1); pilha.cor(p++, VERDE)
        }
      }
      pilha.usar(p)
      particulas.atualizar(dt)
    },
  }
}
