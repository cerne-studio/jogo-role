import { corDe, criarAgua, juntar } from '../arena.js'
import { anel, areia, bando, bola, caixa, chao, criarPalco, macia, moldura, palmeiras, pintar, plateia, SEM, THREE, torcida, tubo } from '../kit.js'
import { FUTEBOL as F } from './futebol.js'

export function montarFutebol() {
  const p = criarPalco({ clima: 'praia', alcance: 15, olho: [0, 1, .85], pontos: moldura(F.X + 1.9, F.Z + 1, -F.Z - .8) }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#1fa6c9', z: -42, y: -.25, largura: 130, fundo: 56, altura: .1 })
  chao(obra, areia, { fundo: 34, z: 3 })
  const linha = (w, d, x, z) => obra.poe(caixa(w, .03, d), '#ffffff', [x, .03, z], { sombra: false })
  linha(F.X * 2, .12, 0, F.Z); linha(F.X * 2, .12, 0, -F.Z); linha(.12, F.Z * 2, F.X, 0); linha(.12, F.Z * 2, -F.X, 0); linha(.12, F.Z * 2, 0, 0)
  obra.poe(new THREE.RingGeometry(1.5, 1.62, 40).rotateX(-Math.PI / 2), '#ffffff', [0, .04, 0], { sombra: false })
  for (const s of [-1, 1]) {
    for (const z of [-F.GOL, F.GOL]) obra.poe(tubo(.1, .1, 1.9, 9), '#ffffff', [s * F.X, .95, z]); obra.poe(tubo(.1, .1, F.GOL * 2, 9).rotateX(Math.PI / 2), '#ffffff', [s * F.X, 1.9, 0])
    for (let i = 0; i <= 8; i++) obra.poe(caixa(.03, 1.9, .03), '#ffffff', [s * (F.X + 1.1), .95, (i / 4 - 1) * F.GOL], { sombra: false }); for (let i = 0; i <= 4; i++) obra.poe(caixa(.03, .03, F.GOL * 2), '#ffffff', [s * (F.X + 1.1), i * .47, 0], { sombra: false })
  }
  for (let i = 0; i < 2; i++) obra.poe(macia(20, .7 + i * .7, 1.1, .06), i ? '#c98a4f' : '#d69a5e', [0, .35 + i * .35, -F.Z - 2 - i * 1.1])
  obra.fechar(cena, mat); palmeiras(cena, mat, [[-14, -8], [14, -8.4], [-12, -10], [12.4, -10.4], [-14.6, 2], [14.8, 3]])
  const povo = torcida(cena, mat, plateia(18, 9.6, -F.Z - 2, .7, 2)), pelota = bando(cena, pintar(bola(F.BOLA, 2), (x, y, z) => (Math.sin(x * 21) * Math.sin(y * 21) * Math.sin(z * 21) > .12 ? '#26323d' : '#ffffff')), mat, 1)
  const pe = bando(cena, juntar(mat, o => o.poe(tubo(.62, .62, .05, 22), '#ffffff', [0, 0, 0])), mat, 8, SEM), dono = bando(cena, ...anel(.44, .56, '#ffffff', 1), 8, SEM)
  let gol = null
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) gol = null
      p.jogado(jogo, dt); agua(tempo)
      const q = jogo.bola, corre = Math.hypot(q.vx, q.vz)
      pelota.pose(0, q.x, F.BOLA + Math.min(.5, corre * .03) * Math.abs(Math.sin(tempo * 14)), q.z, 1.15, 1.15, 1.15, Math.atan2(q.vx, q.vz), q.giro * 2); pelota.usar(1)
      if (jogo.golEm !== null && gol !== jogo.golEm) { gol = jogo.golEm; for (let i = 0; i < 4; i++) particulas.soltar(q.x - Math.sign(q.x), 1 + i * .5, q.z, ['#ffd23f', '#ff5a3c', '#2bb673', '#38b6e0'][i], { quantas: 14, forca: 5, sobe: 7, vida: 900 }) }
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        // disco cheio na cor do time; no duelo, na de cada um
        pe.pose(n, b.x, .05, b.z, 1); pe.cor(n, corDe(jogo, id)); dono.pose(n, b.x, .1, b.z, 1.1); dono.cor(n++, '#ffffff')
        if (jogo.jogado - b.chutouEm < 60) particulas.soltar(b.x, .2, b.z, '#f6e0b3', { quantas: 3, forca: 2, sobe: 2, vida: 380 })
        return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao }
      })
      pe.usar(n); dono.usar(n); povo(tempo, jogo.golEm !== null ? 1 : .15); particulas.atualizar(dt)
    },
  }
}
