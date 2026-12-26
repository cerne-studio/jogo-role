import { corDe, criarAgua } from '../arena.js'
import { bandeirinhas, bando, caixa, chao, criarPalco, grama, macia, morros, pintar, plateia, SEM, THREE, torcida, tubo } from '../kit.js'
import { CABO as K } from './cabo.js'

export function montarCabo() {
  const p = criarPalco({ clima: 'tarde', alcance: 15, olho: [0, .5, 1], mira: [0, 1.4, 0], pontos: jogo => { const l = Math.max(7, 2.6 + 1.5 * Math.ceil(jogo.participantes.length / 2) + 2.4); return [[-l, 0, 2.4], [l, 0, 2.4], [-l, 4.6, -1], [l, 4.6, -1]] } }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, grama); morros(obra, '#6d9a55'); bandeirinhas(obra, { z: -5, x: 13, y: 4.6 })
  obra.poe(macia(3.4, .3, 4.4, .12), '#6b4a2c', [0, -.06, 0]); obra.fechar(cena, mat) // poça no meio
  const lama = criarAgua(cena, { cor: '#8a5f38', y: .1, largura: 3, fundo: 4, passos: 8, altura: .03 })
  const povo = torcida(cena, mat, plateia(20, 11, -4.2, 0, 2)), corda = bando(cena, pintar(tubo(.09, .09, 1, 8).rotateZ(Math.PI / 2), (x) => (Math.floor(x * 24) % 2 ? '#e8cf9c' : '#c9a86a')), mat, 1), laco = bando(cena, pintar(caixa(.16, .9, .5), '#ff3b2f'), mat, 1)
  const chapa = (w, h, cor, op = 1) => bando(cena, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthTest: false, depthWrite: false }), 1, SEM)
  const barra = chapa(7, .6, '#120d24', .8), verde = chapa(7 * K.VERDE, .6, '#2bd673'), marca = chapa(.16, .92, '#ffffff')
  barra.im.renderOrder = 5; verde.im.renderOrder = 6; marca.im.renderOrder = 7
  let puxou = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) puxou = {}
      p.jogado(jogo, dt); lama(tempo)
      const x = jogo.corda * .42, largo = 2.6 + 1.5 * Math.ceil(jogo.participantes.length / 2) + 1
      corda.pose(0, x, 1.35, 0, largo * 2, 1, 1); corda.usar(1); laco.pose(0, x, 1.1, 0, 1, 1, 1, 0, 0, Math.sin(tempo * 5) * .1); laco.usar(1)
      const y = 4.2, k = jogo.marca; barra.pose(0, 0, y, 0, 1); verde.pose(0, 0, y, .01, 1, 1 + (Math.abs(k - .5) < .1 ? .25 : 0)); marca.pose(0, (k - .5) * 7, y, .02, 1); for (const o of [barra, verde, marca]) o.usar(1)
      elenco.atualizar(jogo, dt, (id, b) => {
        const l = jogo.lado(id) ? 1 : -1, forca = Math.max(0, 1 - (jogo.jogado - b.puxouEm) / 240)
        if (puxou[id] !== b.puxouEm && b.puxouEm > 0) { puxou[id] = b.puxouEm; particulas.soltar(b.x + x, .2, b.z, b.bom ? '#ffd23f' : '#9a7650', { quantas: b.bom ? 10 : 3, forca: 2, sobe: 3, vida: 420 }); if (b.bom) particulas.soltar(b.x + x, 2.9, b.z, corDe(jogo, id), { quantas: 4, forca: 1.4, sobe: 3 }) }
        return { x: b.x + x + l * forca * .3, z: b.z, rumo: -l * Math.PI / 2, acao: b.acao === 'parado' && forca > .1 ? 'andar' : b.acao }
      })
      povo(tempo, .5); particulas.atualizar(dt)
    },
  }
}
