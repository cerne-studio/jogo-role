import { corDe, juntar } from '../arena.js'
import { anel, bandeirinhas, bando, bola, casario, chao, criarPalco, moldura, plateia, SEM, terra, torcida, tubo } from '../kit.js'
import { FOGUEIRA as F } from './fogueira.js'

export function montarFogueira() {
  const p = criarPalco({ clima: 'arraial', olho: [0, 1, .9], pontos: moldura(6.4, 6.2, -5.8) }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, terra)
  obra.poe(tubo(F.RAIO + .5, F.RAIO + .7, .3, 40), '#8a5a36', [0, .02, 0]); obra.poe(tubo(F.RAIO + .2, F.RAIO + .2, .36, 40), '#d9a35c', [0, .02, 0])
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; obra.poe(tubo(.12, .14, .55, 6), i % 2 ? '#fff6e4' : '#ff5a3c', [Math.cos(a) * (F.RAIO + .55), .3, Math.sin(a) * (F.RAIO + .55)]) }
  bandeirinhas(obra, { z: -8 }); bandeirinhas(obra, { z: -11, y: 5.4, x: 15 }); casario(obra, { z: -18 })
  for (let i = 0; i < 5; i++) obra.poe(tubo(.2, .2, 2.2, 7).rotateZ(1.25), '#6d4225', [0, .55, 0, 1, 1, 1, i * 1.257])
  obra.fechar(cena, mat)
  const povo = torcida(cena, mat, plateia(16, 11, -8.6, 0, 2))
  const tora = bando(cena, juntar(mat, o => { o.poe(tubo(.3, .34, F.RAIO, 9).rotateZ(Math.PI / 2), '#5a3420', [F.RAIO / 2, 0, 0]); for (let i = 0; i < 6; i++) o.poe(bola(.24, 0), i % 2 ? '#ff7a1f' : '#ffc21f', [1.2 + i * .85, .2, (i % 2 ? .12 : -.12)]); o.poe(bola(.42, 1), '#ff5a1f', [F.RAIO - .1, 0, 0]) }), mat, 2)
  const chama = bando(cena, juntar(mat, o => { o.poe(bola(.5, 1), '#ff7a1f', [0, .4, 0, 1, 1.6, 1]); o.poe(bola(.3, 1), '#ffd23f', [0, .35, .2, 1, 1.7, 1]) }), mat, 5, SEM)
  const seta = bando(cena, ...anel(.5, .72, '#ffffff'), 8, SEM)
  let vidas = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) vidas = {}
      p.jogado(jogo, dt)
      for (let i = 0; i < jogo.pontas; i++) tora.pose(i, 0, .42, 0, 1, 1, 1, -(jogo.angulo + i * Math.PI)); tora.usar(jogo.pontas)
      for (let i = 0; i < 5; i++) chama.pose(i, Math.sin(i * 2.4) * .45, .5, Math.cos(i * 2.4) * .45, 1 + Math.sin(tempo * 11 + i * 2) * .22, 1.2 + Math.sin(tempo * 9 + i) * .35); chama.usar(5)
      if (Math.random() < .35) for (let i = 0; i < jogo.pontas; i++) { const a = jogo.angulo + i * Math.PI, r = 1.5 + Math.random() * 4; particulas.soltar(Math.cos(a) * r, .6, Math.sin(a) * r, Math.random() < .5 ? '#ff8a1f' : '#ffd23f', { quantas: 1, forca: .7, sobe: 3, vida: 500 }) }
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.vidas < (vidas[id] ?? F.VIDAS)) particulas.soltar(b.x, .8, b.z, '#ffb03a', { quantas: 16, forca: 4, sobe: 5 })
        vidas[id] = b.vidas
        if (b.vidas > 0) { seta.pose(n, b.x, .24, b.z, 1); seta.cor(n++, corDe(jogo, id)) }
        const pisca = jogo.jogado < b.tontoAte + 900 && jogo.jogado > b.tontoAte && Math.floor(jogo.jogado / 90) % 2
        if (b.vidas > 0) return { x: b.x, y: .2, z: b.z, k: b.k, altura: F.PULO, rumo: b.rumo, acao: b.acao, visivel: !pisca || jogo.fimEm !== null }
        const i = jogo.participantes.indexOf(id), a = Math.PI * .5 + (i - (jogo.participantes.length - 1) / 2) * .28 // fora: na beira, de frente para a tela
        return { x: Math.cos(a) * 7.1, z: Math.sin(a) * 6.4, rumo: 0, acao: 'triste' }
      })
      seta.usar(n); povo(tempo, .3); particulas.atualizar(dt)
    },
  }
}
