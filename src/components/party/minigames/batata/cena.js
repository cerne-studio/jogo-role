import { corDe, juntar } from '../arena.js'
import { anel, bandeirinhas, bando, bola, caixa, casario, chao, criarPalco, moldura, plateia, SEM, terra, torcida, tubo } from '../kit.js'
import { BATATA as B } from './batata.js'

export function montarBatata() {
  const p = criarPalco({ clima: 'arraial', olho: [0, 1, .95], pontos: moldura(B.X + .8, B.Z + 1.6, -B.Z - .6) }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, terra)
  for (const [w, d, c, y] of [[B.X * 2 + 1.6, B.Z * 2 + 1.6, '#fff1d8', .02], [B.X * 2 + 1.2, B.Z * 2 + 1.2, '#c98a4f', .05]]) obra.poe(caixa(w, .1, d), c, [0, y - .04, 0])
  // fardos de feno em volta do terreiro
  for (let i = 0; i < 9; i++) obra.poe(caixa(1.7, .9, .9), i % 2 ? '#e8bf5a' : '#d9ad48', [(i - 4) * 2, .45, -B.Z - 1.2]); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) obra.poe(caixa(.9, .9, 1.7), i % 2 ? '#e8bf5a' : '#d9ad48', [s * (B.X + 1.3), .45, -B.Z + .3 + i * 2.1])
  bandeirinhas(obra, { z: -8 }); casario(obra, { z: -18 }); obra.fechar(cena, mat)
  const povo = torcida(cena, mat, plateia(18, 11, -8, 0, 2))
  const batata = bando(cena, juntar(mat, o => { o.poe(bola(.46, 2), '#ffffff', [0, 0, 0, 1.2, .9, .9]); o.poe(tubo(.05, .05, .4, 5), '#30343d', [.1, .5, 0]); for (const [x, y, z] of [[.3, .2, .3], [-.3, .1, .35], [0, -.1, .42]]) o.poe(bola(.06, 0), '#6d4225', [x, y, z]) }), mat, 3), marca = bando(cena, ...anel(.7, .95, '#ff3b2f'), 3, SEM), pe = bando(cena, ...anel(.5, .66, '#ffffff', .8), 8, SEM)
  let boom = null
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) boom = null
      const agora = p.jogado(jogo, dt)
      if (jogo.explodiu && boom !== jogo.explodiu.em) { boom = jogo.explodiu.em; for (const o of jogo.explodiu.onde) { particulas.soltar(o.x, 1.4, o.z, '#ff7a1f', { quantas: 30, forca: 7, sobe: 7, vida: 800 }); particulas.soltar(o.x, 1.4, o.z, '#ffd23f', { quantas: 18, forca: 5, sobe: 9 }) } }
      const falta = Math.max(0, jogo.explodeEm - agora), pressa = falta < 2500 ? 26 : 10
      let n = 0, m = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        const a = elenco.em(id)
        if (jogo.com(id) && agora >= jogo.acesaEm && n < 3) {
          const x = a.posto ? a.x : b.x, z = a.posto ? a.z : b.z, k = 1 + Math.abs(Math.sin(agora / 1000 * pressa)) * (falta < 2500 ? .4 : .14)
          batata.pose(n, x, 3.1, z, k, k, k, tempo * 3); batata.cor(n, Math.sin(agora / 1000 * pressa) > 0 ? '#ff5a2e' : '#e0a860'); marca.pose(n, x, .1, z, k); marca.cor(n++, '#ff3b2f')
          if (Math.random() < .5) particulas.soltar(x + .1, 3.6, z, '#ffd23f', { quantas: 1, forca: 1, sobe: 2, vida: 300 })
        }
        if (b.vidas > 0) { pe.pose(m, b.x, .09, b.z, 1); pe.cor(m++, corDe(jogo, id)); return { x: b.x, y: .06, z: b.z, rumo: b.rumo, acao: b.acao } }
        const i = jogo.participantes.indexOf(id)
        return { x: (i - (jogo.participantes.length - 1) / 2) * 1.6, z: B.Z + 2, rumo: 0, acao: 'triste' }
      })
      batata.usar(n); marca.usar(n); pe.usar(m); povo(tempo, falta < 1500 ? .8 : .2); particulas.atualizar(dt)
    },
  }
}
