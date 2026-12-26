import { corDe, criarAgua, juntar } from '../arena.js'
import { arvores, bando, bola, caixa, criarPalco, macia, moldura, morros, tubo } from '../kit.js'
import { VITORIA as V } from './vitoria.js'

export function montarVitoria() {
  const p = criarPalco({ clima: 'mata', olho: [0, 1, .85], pontos: moldura(7.6, 6, -5.4) }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#8a6a3c', y: -.55, altura: .07 })
  morros(obra, '#3f8a4a', -46)
  obra.poe(caixa(90, 1.2, 10), '#5da24b', [0, -.3, -17], { sombra: false })
  // palafitas coloridas na margem
  ;['#38b6e0', '#ffd23f', '#ff7fb0', '#2bb673'].forEach((c, i) => { const x = -10.5 + i * 7; obra.poe(caixa(3, 1.8, 2.4), c, [x, 2, -13]); obra.poe(macia(3.6, .3, 3, .1), '#a5543a', [x, 3.1, -13]); obra.poe(caixa(3.6, .16, 3), '#a8713f', [x, 1, -12.8]); for (const dx of [-1.4, 1.4]) obra.poe(tubo(.1, .1, 2, 6), '#8a5a36', [x + dx, 0, -11.6]) })
  obra.fechar(cena, mat)
  arvores(cena, mat, [[-17, -13, 3], [17.5, -13, 3], [-14, -16, 3.4], [13.6, -16.4, 3.2], [-6.9, -16.5, 3], [0, -17, 3.4], [7, -16.6, 3]])
  const folha = bando(cena, juntar(mat, o => { o.poe(tubo(V.FOLHA, V.FOLHA * .9, .16, 20), '#ffffff', [0, 0, 0]); o.poe(tubo(V.FOLHA * .86, V.FOLHA * .86, .05, 20), '#e6ffd8', [0, .08, 0]); for (let i = 0; i < 6; i++) o.poe(caixa(V.FOLHA * 1.6, .03, .05), '#ffffff', [0, .11, 0, 1, 1, 1, i * .5236]) }), mat, 35)
  const flor = bando(cena, juntar(mat, o => { for (let i = 0; i < 6; i++) o.poe(bola(.16, 0), '#ff9ccb', [Math.cos(i * 1.047) * .18, .1, Math.sin(i * 1.047) * .18]); o.poe(bola(.14, 0), '#fff1c9', [0, .2, 0]) }), mat, 12), boias = bando(cena, juntar(mat, o => o.poe(macia(1.2, .3, .7, .14), '#ffffff', [0, 0, 0])), mat, 8)
  let caiu = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) caiu = {}
      const agora = p.jogado(jogo, dt); agua(tempo)
      let fl = 0
      jogo.folhas.forEach((f, i) => {
        const a = jogo.altura(f, agora), volta = f.pisada !== null ? Math.max(0, 1 - (f.voltaEm - agora) / 500) : 1, h = f.pisada === null ? 1 : Math.max(a, volta > 0 && a === 0 ? volta : 0)
        const treme = f.pisada !== null && a > 0 ? Math.sin(tempo * 34 + i) * .04 : 0
        folha.pose(i, f.x + treme, h > 0 ? -.08 - (1 - h) * .5 : -2.4, f.z, 1, 1, 1, i * 1.3); folha.cor(i, f.pisada === null ? (i % 2 ? '#4fae45' : '#5cbf50') : a > .5 ? '#e0c23a' : '#e2572f')
        if (i % 6 === 1 && fl < 12) flor.pose(fl++, f.x + 1, h > 0 ? -.2 : -2, f.z + 1, 1)
      })
      folha.usar(jogo.folhas.length); flor.usar(fl)
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.caiuEm !== null && caiu[id] !== b.caiuEm) { caiu[id] = b.caiuEm; particulas.soltar(b.x, -.2, b.z, '#d9c08a', { quantas: 20, forca: 3.6, sobe: 6 }) }
        if (b.vidas > 0) return { x: b.x, y: b.caiuEm === null ? 0 : b.y, z: b.z, k: b.k, altura: V.PULO, rumo: b.rumo, acao: b.acao }
        const i = jogo.participantes.indexOf(id), x = (i - (jogo.participantes.length - 1) / 2) * 1.8, y = -.9 + Math.sin(tempo * 2 + i) * .08
        boias.pose(n, x, y + .55, 6.6, 1); boias.cor(n++, corDe(jogo, id))
        return { x, y, z: 6.6, rumo: Math.PI, acao: 'triste' }
      })
      boias.usar(n); particulas.atualizar(dt)
    },
  }
}
