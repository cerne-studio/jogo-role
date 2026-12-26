import { corDe, criarAgua, juntar } from '../arena.js'
import { anel, areia, bando, bola, caixa, chao, criarPalco, macia, moldura, palmeiras, SEM, tubo } from '../kit.js'
import { CANHAO as K } from './canhao.js'

const MURO = 2.2
export function montarCanhao() {
  const p = criarPalco({ clima: 'tarde', alcance: 15, olho: [0, 1, .95], mira: [0, 0, -.6], pontos: [...moldura(K.X + .9, K.FUNDO + 1.4, K.MURO - 1), [0, 5, K.MURO]] }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#1fa6c9', z: -48, y: -.25, largura: 130, fundo: 56 })
  chao(obra, areia, { fundo: 44, z: 2 })
  // forte de pedra
  obra.poe(macia(K.X * 2 + 6, MURO, 3, .1), '#cdbb98', [0, MURO / 2, K.MURO - .6]); for (let i = 0; i < 16; i++) obra.poe(caixa(.8, .55, .5), '#bca980', [(i - 7.5) * 1.42, MURO + .2, K.MURO - 1.95])
  for (const s of [-1, 1]) { obra.poe(tubo(1.7, 1.9, 4.4, 14), '#d9c8a4', [s * (K.X + 2.6), 2.2, K.MURO - .6]); obra.poe(tubo(0, 2, 1.5, 14), '#c9582f', [s * (K.X + 2.6), 5.1, K.MURO - .6]) }
  for (let i = 0; i < 30; i++) obra.poe(caixa(1.2, .05, .05), '#a8946c', [Math.sin(i * 7) * 10, .3 + (i % 6) * .32, K.MURO + .92], { sombra: false })
  obra.fechar(cena, mat); palmeiras(cena, mat, [[-13, 1], [13.2, .4], [-14, -4], [14, -5]])
  const canhao = bando(cena, juntar(mat, o => { o.poe(tubo(.42, .56, 1.7, 16).rotateX(Math.PI / 2), '#30343d', [0, .75, .5]); o.poe(tubo(.5, .5, .2, 16).rotateX(Math.PI / 2), '#ffc21f', [0, .75, 1.3]); for (const s of [-1, 1]) o.poe(tubo(.5, .5, .18, 14).rotateZ(Math.PI / 2), '#8a5a36', [s * .6, .5, 0]) }), mat, 1), balas = bando(cena, juntar(mat, o => { o.poe(bola(K.RAIO_BALA, 2), '#3a3f4a', [0, 0, 0]); o.poe(bola(.16, 0), '#8d94a3', [-.25, .4, .3]) }), mat, 24), sombra = bando(cena, ...anel(0, .7, '#3a2a18', .35), 24, SEM), pe = bando(cena, ...anel(.48, .64, '#ffffff', .85), 8, SEM)
  let vidas = {}, tiro = 0
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) { vidas = {}; tiro = 0 }
      p.jogado(jogo, dt); agua(tempo)
      const c = jogo.bonecos[jogo.solo], recuo = Math.max(0, 1 - (jogo.jogado - c.tiroEm) / 220)
      canhao.pose(0, c.x, MURO, K.MURO + .2 - recuo * .45, 1); canhao.usar(1)
      if (jogo.contador !== tiro) { tiro = jogo.contador; particulas.soltar(c.x, MURO + .8, K.MURO + 1.6, '#ffffff', { quantas: 12, forca: 3, sobe: 2 }) }
      jogo.balas.slice(0, 24).forEach((q, i) => { const k = Math.min(1, Math.max(0, (q.z - K.MURO - 1) / 3.4)), y = (1 - k) * (MURO + .4) + .55 + Math.abs(Math.sin(q.z * 1.1)) * .5 * k; balas.pose(i, q.x, y, q.z, 1, 1, 1, 0, q.z * 1.6); sombra.pose(i, q.x, .04, q.z, 1) }); balas.usar(Math.min(24, jogo.balas.length)); sombra.usar(Math.min(24, jogo.balas.length))
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (id === jogo.solo) return { x: c.x, y: MURO, z: K.MURO - 1.1, rumo: 0, acao: recuo > .3 ? 'comemorar' : b.acao }
        if (b.vidas < (vidas[id] ?? K.VIDAS)) particulas.soltar(b.x, 1, b.z, '#ffb03a', { quantas: 24, forca: 5, sobe: 6 })
        vidas[id] = b.vidas
        if (b.vidas > 0) { pe.pose(n, b.x, .05, b.z, 1); pe.cor(n++, corDe(jogo, id)); return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao } }
        const i = jogo.grupo.indexOf(id)
        return { x: (i - (jogo.grupo.length - 1) / 2) * 1.6, z: K.FUNDO + 1.4, rumo: 0, acao: 'triste' }
      })
      pe.usar(n); particulas.atualizar(dt)
    },
  }
}
