import { corDe, juntar } from '../arena.js'
import { bando, caixa, criarPalco, macia, moldura, morros, pintar, tubo } from '../kit.js'
import { LADEIRA as L } from './ladeira.js'

const LONGE = 34
export function montarLadeira() {
  const p = criarPalco({ clima: 'tarde', alcance: 16, olho: [0, .8, 1], mira: [0, 0, -1], pontos: moldura(L.X + 1.4, 7.4, -9, 1) }), { cena, mat, obra, elenco, particulas } = p
  obra.poe(caixa(130, .4, 90), '#c9a06a', [0, -.35, -10], { sombra: false }); obra.poe(caixa(L.X * 2 + 2.2, .3, 90), '#8d8f99', [0, -.16, -10], { sombra: false }); morros(obra, '#7a9a5d', -70)
  for (const s of [-1, 1]) obra.poe(macia(.5, .5, 90, .1), '#fff1d8', [s * (L.X + 1.2), .05, -10], { sombra: false })
  obra.fechar(cena, mat)
  // tudo que passa: pedras do calçamento, casas e obstáculos seguem quem está na frente
  const paralelos = bando(cena, pintar(caixa(1.5, .05, .5), '#ffffff'), mat, 120, { sombra: false })
  const casas = bando(cena, juntar(mat, o => { o.poe(caixa(3.4, 4.4, 4.6), '#ffffff', [0, 2.2, 0]); o.poe(caixa(3.8, .3, 5), '#c9582f', [0, 4.5, 0]); for (const z of [-1.3, 1.3]) for (const s of [-1, 1]) { o.poe(caixa(.1, 1.2, .9), '#fffdf4', [s * 1.72, 2.9, z]); o.poe(caixa(.12, 1, .7), '#2f5d7c', [s * 1.74, 2.9, z]) } for (const s of [-1, 1]) o.poe(caixa(.1, 1.8, 1), '#7a4a2b', [s * 1.72, .9, 0]) }), mat, 24)
  const barris = bando(cena, juntar(mat, o => { o.poe(tubo(.5, .5, 1.15, 14), '#a8693c', [0, .57, 0]); o.poe(tubo(.56, .56, .3, 14), '#b87844', [0, .57, 0]); for (const y of [.2, .95]) o.poe(tubo(.54, .54, .1, 14), '#40475a', [0, y, 0]) }), mat, 90)
  const cavaletes = bando(cena, juntar(mat, o => { for (let i = 0; i < 14; i++) o.poe(caixa(1.04, .3, .16), i % 2 ? '#ffffff' : '#ff5a3c', [(i - 6.5) * 1.04, .55, 0]); for (let i = 0; i < 6; i++) o.poe(caixa(.14, .8, .5), '#40475a', [(i - 2.5) * 2.7, .3, 0]) }), mat, 8)
  const carrinho = bando(cena, juntar(mat, o => { o.poe(macia(1, .16, 1.6, .06), '#ffffff', [0, .3, 0]); for (const s of [-1, 1]) for (const z of [-.6, .6]) o.poe(tubo(.17, .17, .14, 10).rotateZ(1.5708), '#30343d', [s * .52, .17, z]) }), mat, 8)
  let bateu = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) bateu = {}
      p.jogado(jogo, dt)
      const f = jogo.frente, zDe = d => (f - d) * .55
      for (let i = 0; i < 120; i++) { const lin = Math.floor(i / 6), d = lin * 3 - (f % 3); paralelos.pose(i, ((i % 6) - 2.5) * 2.2 + (Math.floor(f / 3) + lin) % 2 * 1.1, .02, 8 - d * .55 * 1.4, 1); paralelos.cor(i, (i + lin) % 2 ? '#a3a5ae' : '#7d8089') } paralelos.usar(120)
      const tons = ['#ff7fb0', '#ffd23f', '#38b6e0', '#ff8a3d', '#2bb673', '#fff3dc', '#b9a3e0'], bloco = Math.floor(f / 9)
      for (let i = 0; i < 24; i++) { const s = i % 2 ? 1 : -1, k = bloco - 2 + Math.floor(i / 2); casas.pose(i, s * (L.X + 4.2), -.1, zDe(k * 9), 1, 1 + ((k * 7) % 4 + 4) % 4 * .12); casas.cor(i, tons[(((k * 3 + (i % 2) * 2) % 7) + 7) % 7]) } casas.usar(24)
      let b = 0, c = 0
      for (const o of jogo.obstaculos) {
        if (o.d < f - 14 || o.d > f + LONGE) continue
        const z = zDe(o.d)
        if (o.tipo === 'cavalete') { if (c < 8) cavaletes.pose(c++, 0, 0, z, 1) } else for (let x = o.x - o.meia + .55; x <= o.x + o.meia - .4 && b < 90; x += 1.15) barris.pose(b++, x, 0, z, 1, 1, 1, x)
      }
      barris.usar(b); cavaletes.usar(c)
      let n = 0
      elenco.atualizar(jogo, dt, (id, o) => {
        if (o.bateu !== (bateu[id] ?? -1)) { bateu[id] = o.bateu; particulas.soltar(o.x, .8, o.z, '#d9a35c', { quantas: 18, forca: 4, sobe: 5 }) }
        const a = elenco.em(id), x = a.posto ? a.x : o.x, z = a.posto ? a.z : o.z
        carrinho.pose(n, x, o.y, z, 1, 1, 1, o.rumo); carrinho.cor(n++, corDe(jogo, id))
        // de pé no carrinho: pulo vem da altura da simulação, não da pose
        return { x: o.x, y: .38 + o.y, z: o.z, rumo: o.rumo, acao: o.acao === 'triste' ? 'triste' : 'parado' }
      })
      carrinho.usar(n); particulas.atualizar(dt)
    },
  }
}
