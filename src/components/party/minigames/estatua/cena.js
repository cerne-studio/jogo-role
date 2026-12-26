import { corDe, juntar } from '../arena.js'
import { anel, arbustos, arvores, bando, bola, caixa, chao, criarPalco, grama, macia, moldura, morros, SEM, tubo } from '../kit.js'
import { ESTATUA as E } from './estatua.js'

export function montarEstatua() {
  const p = criarPalco({ clima: 'tarde', olho: [0, 1, .95], pontos: [...moldura(E.X + .8, E.LARGADA + 1, E.CHEGADA - 2), [0, 4.6, E.CHEGADA - 2]] }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, grama); morros(obra, '#6d9a55')
  for (let i = 0; i < 9; i++) obra.poe(caixa(E.X * 2 + 1.4, .04, .62), i % 2 ? '#8a5f38' : '#9a6b40', [0, .03, E.LARGADA - 1 - i * 1.25], { sombra: false }) // canteiros de terra
  obra.poe(caixa(E.X * 2 + 1.4, .06, .3), '#ffffff', [0, .05, E.LARGADA - .5], { sombra: false }); for (let i = 0; i < 28; i++) obra.poe(caixa(.62, .06, .5), i % 2 ? '#ffffff' : '#22303f', [(i - 13.5) * .62, .05, E.CHEGADA], { sombra: false })
  // milharal dos lados e atrás
  for (let i = 0; i < 46; i++) { const lado = i % 2 ? 1 : -1, x = lado * (E.X + 1.6 + (i % 3) * .8), z = E.LARGADA - Math.floor(i / 2) * .62; obra.poe(tubo(.05, .08, 1.9, 5), '#6f9a35', [x, .95, z]); obra.poe(bola(.14, 0), '#ffc21f', [x + .1, 1.3, z, 1, 1.8, 1]); obra.poe(caixa(.7, .05, .16), '#83b548', [x, 1, z, 1, 1, 1, i, .5]) }
  obra.fechar(cena, mat)
  arvores(cena, mat, [[-12, -9, 2.4], [12, -9, 2.4], [-7, -11, 2], [7.4, -11, 2]]); arbustos(cena, mat, [[-4, -9], [4, -9]])
  const boneco = bando(cena, juntar(mat, o => { // espantalho: a cara fica em +z
    o.poe(tubo(.12, .14, 2.6, 7), '#8a5a36', [0, 1.3, 0]); o.poe(caixa(2.8, .16, .16), '#8a5a36', [0, 2.2, 0]); o.poe(macia(1.3, 1.5, .7, .2), '#d8433f', [0, 1.9, 0]); for (const s of [-1, 1]) { o.poe(macia(.9, .5, .5, .15), '#d8433f', [s * .95, 2.2, 0]); o.poe(bola(.24, 0), '#ffd98a', [s * 1.5, 2.2, 0]) }
    o.poe(bola(.62, 2), '#ffd98a', [0, 3.2, 0]); o.poe(tubo(1, 1, .1, 18), '#d9ad48', [0, 3.6, 0]); o.poe(tubo(.4, .58, .55, 14), '#e8bf5a', [0, 3.9, 0]); o.poe(caixa(.9, .12, .06), '#ff5a3c', [0, 3.72, .54])
    for (const s of [-1, 1]) o.poe(bola(.12, 1), '#22262f', [s * .22, 3.28, .54]); o.poe(caixa(.4, .07, .06), '#22262f', [0, 2.98, .58])
  }), mat, 1)
  const olho = bando(cena, ...anel(0, 1, '#ff3b2f', .28), 1, SEM), pe = bando(cena, ...anel(.48, .64, '#ffffff', .85), 8, SEM), sinal = bando(cena, juntar(mat, o => o.poe(bola(.34, 2), '#ffffff', [0, 0, 0])), mat, 1, SEM)
  let giro = Math.PI, pego = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) { giro = Math.PI; pego = {} }
      p.jogado(jogo, dt)
      const aviso = jogo.avisoEm !== null && !jogo.olhando
      giro += ((jogo.olhando ? 0 : Math.PI) - giro) * Math.min(1, dt / 70)
      boneco.pose(0, 0, aviso ? Math.abs(Math.sin(tempo * 26)) * .1 : 0, E.CHEGADA - 1.6, 1.15, 1.15, 1.15, giro); boneco.usar(1)
      sinal.pose(0, 0, 5.6, E.CHEGADA - 1.6, 1 + (aviso ? Math.sin(tempo * 20) * .2 : 0)); sinal.cor(0, jogo.olhando ? '#ff3b2f' : aviso ? '#ffc21f' : '#2bd673'); sinal.usar(1)
      olho.pose(0, 0, .07, 0, jogo.olhando ? 13 : .001); olho.usar(1)
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (id === jogo.solo) return { x: 3.2, z: E.CHEGADA - 1.6, rumo: b.rumo, acao: jogo.olhando ? 'comemorar' : 'parado' }
        if (b.pegoEm > (pego[id] ?? -9999)) { pego[id] = b.pegoEm; particulas.soltar(b.x, 1.4, b.z, '#ff5a3c', { quantas: 14, forca: 3.4, sobe: 4 }) }
        pe.pose(n, b.x, .08, b.z, 1); pe.cor(n++, corDe(jogo, id))
        return { x: b.x, z: b.z, rumo: b.rumo, acao: jogo.olhando && b.acao === 'andar' && !b.pego ? 'parado' : b.acao }
      })
      pe.usar(n); particulas.atualizar(dt)
    },
  }
}
