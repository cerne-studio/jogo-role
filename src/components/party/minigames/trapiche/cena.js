import { corDe, criarAgua, juntar } from '../arena.js'
import { anel, bando, bola, caixa, criarPalco, macia, moldura, SEM, tubo } from '../kit.js'
import { geoBarco, matriz, repetir } from '../../cena/cenario/pecas.js'
import { TRAPICHE as T } from './trapiche.js'

export function montarTrapiche() {
  const p = criarPalco({ clima: 'praia', olho: [0, 1, .95], pontos: moldura(7, 6.6, -6.2) }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#1b9fc2', y: -1.2 })
  for (const [x, z, s] of [[-12, -7, 1.6], [12.5, -5, 1.2], [13, 6, 1.4]]) obra.poe(bola(s, 1), '#7d7468', [x, -1.1, z, 1.2, .8, 1])
  // cais ao fundo, com contêineres e guindaste
  obra.poe(caixa(60, 2.2, 6), '#a9a59c', [0, -.4, -17], { sombra: false })
  const c = ['#ffb52e', '#2fb4d8', '#2bb673', '#ff8a3d', '#5c78d6', '#d8433f']
  for (let i = 0; i < 18; i++) obra.poe(caixa(3, 1.5, 1.8), c[(i * 5) % 6], [-26 + (i % 9) * 6.4, 1.45 + Math.floor(i / 9) * 1.52, -16.4 - (i % 2)], { sombra: false })
  for (const x of [-9, 14]) { for (const dx of [-1.6, 1.6]) obra.poe(caixa(.4, 9, .4), '#d8433f', [x + dx, 4.5, -18], { sombra: false }); obra.poe(caixa(.5, .5, 11), '#d8433f', [x, 9, -15], { sombra: false }) }
  obra.fechar(cena, mat)
  const barcos = repetir(cena, geoBarco(), mat, [matriz(-16, -1, -10, 1.3, 1.3, 1.3, .7), matriz(18, -1, -9, 1.2, 1.2, 1.2, -.6)], { sombra: false })
  const plataforma = bando(cena, juntar(mat, o => { for (let i = 0; i < 12; i++) { const z = (i + .5) / 6 - 1, l = Math.sqrt(1 - z * z) * 2; o.poe(caixa(l, .5, .16), i % 2 ? '#c98a4f' : '#d69a5e', [0, -.25, z]) } }), mat, 1), borda = bando(cena, ...anel(.965, 1, '#ff5a3c', 1), 1, SEM)
  const pilar = bando(cena, juntar(mat, o => o.poe(tubo(1.6, 2, 3, 14), '#6d4a2f', [0, -2, 0])), mat, 1)
  const boias = bando(cena, juntar(mat, o => o.poe(macia(1, .3, 1, .14), '#ff5a3c', [0, 0, 0])), mat, 8)
  let caiu = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) caiu = {}
      p.jogado(jogo, dt); agua(tempo); barcos.position.y = Math.sin(tempo) * .1
      const treme = jogo.raio > T.RAIO_FINAL && jogo.raio < T.RAIO ? Math.sin(tempo * 30) * .015 : 0
      plataforma.pose(0, treme, 0, 0, jogo.raio, 1, jogo.raio); plataforma.usar(1); borda.pose(0, 0, .03, 0, jogo.raio); borda.usar(1); pilar.pose(0, 0, 0, 0, 1); pilar.usar(1)
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.caiuEm !== null && caiu[id] !== b.caiuEm) { caiu[id] = b.caiuEm; particulas.soltar(b.x, -.6, b.z, '#e9fbff', { quantas: 22, forca: 4, sobe: 7 }) }
        if (jogo.arrancando(b)) particulas.soltar(b.x, .2, b.z, '#fff1c9', { quantas: 1, forca: 1.4, sobe: 1.5, vida: 350 })
        const pisca = jogo.jogado < b.salvoAte && Math.floor(jogo.jogado / 90) % 2
        if (b.vidas > 0) return { x: b.x, y: b.y, z: b.z, rumo: b.rumo, acao: b.acao, visivel: !pisca }
        const i = jogo.participantes.indexOf(id), x = (i - (jogo.participantes.length - 1) / 2) * 1.8, y = -1.5 + Math.sin(tempo * 2 + i) * .1
        boias.pose(n, x, y + .75, 7.4, 1); boias.cor(n++, corDe(jogo, id))
        return { x, y, z: 7.4, rumo: Math.PI, acao: 'triste' }
      })
      boias.usar(n); particulas.atualizar(dt)
    },
  }
}
