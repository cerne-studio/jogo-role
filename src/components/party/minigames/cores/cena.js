import { corDe, criarAgua, juntar } from '../arena.js'
import { bandeirinhas, bando, caixa, criarPalco, macia, moldura, morros, pintar, plateia, torcida, tubo } from '../kit.js'
import { CORES_CERTAS as K, TONS } from './cores.js'

const X = K.COLS * K.LADO / 2, Z = K.LINHAS * K.LADO / 2
export function montarCores() {
  const p = criarPalco({ clima: 'praia', alcance: 14, olho: [0, 1, .95], pontos: [...moldura(X + .4, Z + 1.4, -Z), [0, 5, -Z - 2.4]] }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#17a3b0', y: -4.6, altura: .15 })
  morros(obra); for (const x of [-X - 2.6, X + 2.6]) { obra.poe(macia(3.4, .6, 10, .2), '#fff1d8', [x, -.4, -1]); obra.poe(tubo(.5, .8, 5, 10), '#d9c9a4', [x, -3, -1]) }
  // telão com a cor pedida
  for (const x of [-2.6, 2.6]) obra.poe(tubo(.16, .2, 9, 8), '#fff6e4', [x, 0, -Z - 2.4]); obra.poe(macia(6.2, 3, .4, .2), '#22303f', [0, 3.5, -Z - 2.5])
  bandeirinhas(obra, { z: -Z - 3, x: 13, y: 3 })
  obra.fechar(cena, mat)
  const pisos = bando(cena, juntar(mat, o => { o.poe(macia(K.LADO - .1, .5, K.LADO - .1, .12), '#ffffff', [0, -.25, 0]) }), mat, K.COLS * K.LINHAS), tela = bando(cena, pintar(macia(5.6, 2.4, .1, .2), '#ffffff'), mat, 1, { sombra: false })
  const povo = torcida(cena, mat, [...plateia(5, 1.5, 2, -.1, 1).map(([x, y, z]) => [-X - 2.6 + x, y, z]), ...plateia(5, 1.5, 2, -.1, 1).map(([x, y, z]) => [X + 2.6 + x, y, z])])
  const relogio = bando(cena, pintar(caixa(1, .22, .12), '#ffffff'), mat, 1, { sombra: false })
  let caiu = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) caiu = {}
      const agora = p.jogado(jogo, dt); agua(tempo)
      const mostra = jogo.etapa !== 'olha', falta = jogo.etapa === 'corre' ? Math.max(0, (jogo.trocaEm - agora) / jogo.tempoCorre) : 0
      jogo.tons.forEach((t, i) => {
        const c = jogo.centro(i), some = jogo.etapa === 'caiu' && !jogo.fica(i), k = some ? (agora - jogo.caiuTudoEm) / 1000 : 0
        const treme = jogo.etapa === 'corre' && !jogo.fica(i) && falta < .45 ? Math.sin(tempo * 40 + i) * .05 : 0
        pisos.pose(i, c.x + treme, -k * k * 14, c.z, 1, 1, 1, 0, k * (i % 2 ? .5 : -.5), k * .4); pisos.cor(i, mostra && !jogo.salvos?.includes(i) && t === jogo.pedida ? '#8d8d95' : TONS[t])
      })
      pisos.usar(jogo.tons.length)
      tela.pose(0, 0, 3.5, -Z - 2.24, 1, mostra ? 1 : 1 + Math.sin(tempo * 9) * .03); tela.cor(0, mostra ? TONS[jogo.pedida] : ['#ffffff', '#cfd6dd'][Math.floor(tempo * 6) % 2]); tela.usar(1)
      relogio.pose(0, 0, 1.75, -Z - 2.2, Math.max(.01, falta * 5.6)); relogio.cor(0, falta < .4 ? '#ff5a3c' : '#ffd23f'); relogio.usar(1)
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.caiuEm !== null && caiu[id] !== b.caiuEm) { caiu[id] = b.caiuEm; particulas.soltar(b.x, .3, b.z, corDe(jogo, id), { quantas: 14, forca: 3, sobe: 4 }) }
        if (b.vidas > 0) return { x: b.x, y: b.y, z: b.z, rumo: b.rumo, acao: b.acao }
        const i = jogo.participantes.indexOf(id), lado = i % 2 ? 1 : -1
        return { x: lado * (X + 2 + Math.floor(i / 2) % 2 * 1.2), y: -.1, z: 3.2 - Math.floor(i / 4) * 1.4, rumo: 0, acao: 'triste' }
      })
      povo(tempo, jogo.etapa === 'caiu' ? .8 : .15); particulas.atualizar(dt)
    },
  }
}
