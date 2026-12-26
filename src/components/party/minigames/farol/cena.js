import { corDe, criarAgua, juntar } from '../arena.js'
import { anel, bando, bola, caixa, chao, criarPalco, macia, moldura, palmeiras, SEM, THREE, tubo } from '../kit.js'
import { geoBarco } from '../../cena/cenario/pecas.js'
import { BARCO, FAROL as F } from './farol.js'

export function montarFarol() {
  const p = criarPalco({ clima: 'noite', alcance: 14, olho: [0, 1, .95], pontos: [...moldura(F.X + .9, F.Z + 1, -F.Z - 1), [7.6, 5.4, -6.4]] }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#1c4a7a', z: 0, y: -.35, altura: .1 })
  chao(obra, (x, y, z) => (Math.sin(x * 1.9) + Math.sin(z * 2.3 + x) > 1 ? '#a39a86' : '#b1a892'), { largura: F.X * 2 + 3, fundo: F.Z * 2 + 3, malha: 12 })
  // farol listrado no canto
  for (let i = 0; i < 4; i++) obra.poe(tubo(.72 - i * .08, .8 - i * .08, 1.1, 16), i % 2 ? '#ffffff' : '#d8433f', [7.6, .55 + i * 1.1, -6.6]); obra.poe(tubo(.8, .8, .14, 16), '#40475a', [7.6, 4.45, -6.6]); obra.poe(tubo(0, .7, .6, 14), '#d8433f', [7.6, 5.7, -6.6])
  for (const [x, z, s] of [[-3, -3.4, .8], [1.4, 2.6, .6], [4.6, -2.2, .7], [-.6, -.4, .5]]) obra.poe(bola(s, 1), '#7d7a80', [x, .1, z, 1.2, .7, 1])
  obra.fechar(cena, mat); palmeiras(cena, mat, [[-9.4, -5, 1.4], [9.6, 2, 1.4], [-9.8, 0, 1.3]])
  const lampada = bando(cena, juntar(mat, o => o.poe(bola(.42, 2), '#fff6c9', [0, 0, 0])), mat, 1, SEM), barco = bando(cena, geoBarco(), mat, 1), baus = bando(cena, juntar(mat, o => { o.poe(macia(.8, .5, .55, .06), '#a8693c', [0, .25, 0]); o.poe(macia(.84, .22, .58, .08), '#c98a4f', [0, .55, 0]); o.poe(caixa(.16, .24, .06), '#ffd23f', [0, .42, .3]) }), mat, 10), brilho = bando(cena, ...anel(.6, .74, '#ffd23f', .8), 10, SEM), chegada = bando(cena, ...anel(1.5, 1.7, '#2bd673', .85), 1, SEM), pe = bando(cena, ...anel(.44, .6, '#ffffff', .85), 8, SEM)
  // a luz: disco no chão, feixe e uma luz de verdade em cima de quem está nela
  const disco = new THREE.Mesh(new THREE.CircleGeometry(F.LUZ, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: .55, depthWrite: false })), feixe = new THREE.Mesh(new THREE.CylinderGeometry(1, .16, 1, 24, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }))
  const luz = new THREE.PointLight('#fff0c0', 26, 7, 1.6); disco.position.y = .06; cena.add(disco, feixe, luz)
  const de = new THREE.Vector3(7.6, 4.95, -6.6), ate = new THREE.Vector3(), cima = new THREE.Vector3(0, 1, 0)
  let flagra = {}, entregou = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) { flagra = {}; entregou = {} }
      p.jogado(jogo, dt); agua(tempo)
      const f = jogo.bonecos[jogo.solo]
      ate.set(f.lx, 0, f.lz); disco.position.set(f.lx, .06, f.lz); disco.material.opacity = f.foco ? .75 : .5; luz.position.set(f.lx, 2.6, f.lz)
      const v = ate.clone().sub(de), d = v.length(); feixe.position.copy(de); feixe.quaternion.setFromUnitVectors(cima, v.normalize()); feixe.scale.set(F.LUZ, d, F.LUZ)
      lampada.pose(0, 7.6, 4.95, -6.6, 1); lampada.usar(1); barco.pose(0, BARCO.x - .9, -.25 + Math.sin(tempo * 1.4) * .08, BARCO.z + 1, 1, 1, 1, .9); barco.usar(1); chegada.pose(0, BARCO.x, .05, BARCO.z, 1 + Math.sin(tempo * 4) * .04); chegada.usar(1)
      jogo.baus.slice(0, 10).forEach((q, i) => { baus.pose(i, q.x, q.dono ? 2.5 : .05, q.z, 1, 1, 1, q.id); brilho.pose(i, q.x, .07, q.z, q.dono ? .001 : 1 + Math.sin(tempo * 5 + i) * .12) }); baus.usar(Math.min(10, jogo.baus.length)); brilho.usar(Math.min(10, jogo.baus.length))
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (id === jogo.solo) return { x: 6.2, y: 0, z: -5.6, rumo: b.rumo, acao: jogo.fimEm === null ? 'parado' : b.acao }
        if (b.voltaEm && flagra[id] !== b.voltaEm) { flagra[id] = b.voltaEm; particulas.soltar(f.lx, 1.2, f.lz, '#ff5a3c', { quantas: 20, forca: 4, sobe: 5 }) }
        if (b.entregouEm && entregou[id] !== b.entregouEm) { entregou[id] = b.entregouEm; particulas.soltar(BARCO.x, 1.2, BARCO.z, '#ffd23f', { quantas: 18, forca: 3, sobe: 6 }) }
        pe.pose(n, b.x, .06, b.z, 1); pe.cor(n++, b.naLuz > 60 ? '#ff3b2f' : corDe(jogo, id))
        return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao }
      })
      pe.usar(n); particulas.atualizar(dt)
    },
  }
}
