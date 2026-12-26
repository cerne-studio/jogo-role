import { corDe, juntar } from '../arena.js'
import { anel, arbustos, arvores, bando, bola, caixa, chao, criarPalco, grama, moldura, morros, SEM, tubo } from '../kit.js'
import { MANGAS as G } from './mangas.js'

const MAX = 24
export function montarMangas() {
  const p = criarPalco({ clima: 'mata', olho: [0, 1, .95], pontos: moldura(G.X + .8, G.Z + 1, -G.Z - .6, 3.4) }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, grama); morros(obra, '#4f9a5d')
  for (let i = -8; i <= 8; i++) { obra.poe(tubo(.1, .12, .9, 6), '#a5784f', [i * 1.15, .45, -G.Z - 1]); if (i < 8) obra.poe(caixa(1.15, .12, .08), '#c98a4f', [i * 1.15 + .57, .6, -G.Z - 1]) }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { obra.poe(tubo(.1, .12, .9, 6), '#a5784f', [s * (G.X + 1.1), .45, -G.Z - 1 + i * 1.3]); if (i < 8) obra.poe(caixa(.08, .12, 1.3), '#c98a4f', [s * (G.X + 1.1), .6, -G.Z - .35 + i * 1.3]) }
  // mangueira gigante atrás: é dela que tudo cai
  obra.poe(tubo(.9, 1.5, 7, 12), '#7a5433', [0, 3.5, -9]); for (const [x, y, z, r] of [[0, 8, -9, 4.2], [-4, 7, -8.6, 3], [4.2, 7.2, -8.8, 3.1], [-1.6, 6.4, -7.4, 2.2], [2, 6.4, -7.4, 2.2]]) obra.poe(bola(r, 2), r > 3 ? '#3f9d38' : '#4fb53f', [x, y, z, 1.15, .75, 1])
  for (let i = 0; i < 16; i++) obra.poe(bola(.28, 1), '#ffb52e', [Math.sin(i * 2.4) * 5.4, 5.4 + (i % 4) * .7, -6.4 - (i % 3) * .3, .8, 1.1, .8], { sombra: false })
  obra.fechar(cena, mat)
  arvores(cena, mat, [[-13, -8, 2.4], [13, -8, 2.4], [-15, -2, 2], [15, -1, 2], [-9.6, -10.5, 2.2], [9.8, -10.6, 2.2]]); arbustos(cena, mat, [[-10.8, -5], [10.9, -4.4], [-11, 2], [11, 3], [-6, -7.4], [6.4, -7.4]])
  const manga = bando(cena, juntar(mat, o => { o.poe(bola(.36, 2), '#ffffff', [0, 0, 0, .85, 1.15, .85]); o.poe(tubo(.04, .05, .22, 5), '#6d4225', [0, .45, 0]); o.poe(caixa(.3, .04, .16), '#3f9d38', [.16, .5, 0]) }), mat, MAX)
  const jaca = bando(cena, juntar(mat, o => { o.poe(bola(.62, 1), '#8aa63a', [0, 0, 0, .9, 1.2, .9]); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = -.6 + i * .09; o.poe(bola(.1, 0), '#6b8429', [Math.cos(a) * .52, y, Math.sin(a) * .52]) } o.poe(tubo(.06, .08, .3, 5), '#6d4225', [0, .8, 0]) }), mat, MAX)
  const mira = bando(cena, ...anel(.55, .75, '#ffffff', .75), MAX, SEM)
  let pegou = {}, bateu = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) { pegou = {}; bateu = {} }
      const agora = p.jogado(jogo, dt)
      let m = 0, j = 0, a = 0
      for (const f of jogo.frutas.slice(0, MAX)) {
        const k = Math.max(0, (f.cai - agora) / G.QUEDA), y = f.dono ? 1.2 : .42 + k * k * 10
        if (f.tipo === 'jaca') jaca.pose(j++, f.x, y + .2, f.z, 1, 1, 1, f.id); else { manga.pose(m, f.x, y, f.z, f.tipo === 'ouro' ? 1.35 : 1, undefined, undefined, f.id + tempo); manga.cor(m++, f.tipo === 'ouro' ? '#ffd800' : '#ff9a2e') }
        if (k > 0) { mira.pose(a, f.x, .05, f.z, 1.5 - k * .8); mira.cor(a++, f.tipo === 'jaca' ? '#ff3b2f' : f.tipo === 'ouro' ? '#ffd800' : '#ffffff') }
      }
      manga.usar(m); jaca.usar(j); mira.usar(a)
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.pegouEm > (pegou[id] ?? -9999)) { pegou[id] = b.pegouEm; particulas.soltar(b.x, 1.5, b.z, corDe(jogo, id), { quantas: 9, forca: 2.4, sobe: 4 }) }
        if (b.bateuEm > (bateu[id] ?? -9999)) { bateu[id] = b.bateuEm; particulas.soltar(b.x, 1.6, b.z, '#c9d95a', { quantas: 22, forca: 5, sobe: 5 }) }
        return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao }
      })
      particulas.atualizar(dt)
    },
  }
}
