import { corDe } from '../arena.js'
import { anel, bando, caixa, casario, chao, criarPalco, macia, moldura, pintar, SEM, THREE, bandeirinhas, plateia, torcida } from '../kit.js'
import { TINTA as T } from './tinta.js'

const X = T.COLS * T.LADO / 2, Z = T.LINHAS * T.LADO / 2
export function montarTinta() {
  const p = criarPalco({ clima: 'tarde', alcance: 14, olho: [0, 1, .72], pontos: moldura(X + .5, Z + 1, -Z - .3) }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, (x, y, z) => ((Math.floor(x / 1.6) + Math.floor(z / 1.6)) % 2 ? '#cdbfa6' : '#d8cbb3'))
  obra.poe(macia(X * 2 + .8, .3, Z * 2 + .8, .12), '#ffffff', [0, .0, 0])
  casario(obra, { z: -15 }); bandeirinhas(obra, { z: -9, x: 13 })
  for (const [x, z, c] of [[-X - 1.4, -4, '#ff5a3c'], [X + 1.4, -4, '#38b6e0'], [-X - 1.4, 3, '#ffd23f'], [X + 1.4, 3, '#2bb673']]) { obra.poe(new THREE.CylinderGeometry(.6, .5, .9, 14), '#e9e4da', [x, .45, z]); obra.poe(new THREE.CylinderGeometry(.54, .54, .1, 14), c, [x, .9, z]) }
  obra.fechar(cena, mat)
  const povo = torcida(cena, mat, plateia(18, 11, -9.6))
  const pisos = bando(cena, pintar(caixa(T.LADO - .05, .1, T.LADO - .05), '#ffffff'), mat, T.COLS * T.LINHAS, { sombra: false }), jatos = bando(cena, ...anel(.86, 1, '#ffffff', .8), 8, SEM)
  let visto = [], jato = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) { visto = []; jato = {} }
      const agora = p.jogado(jogo, dt)
      jogo.chao.forEach((dono, i) => {
        const v = visto[i] ??= { dono, em: -9999 }
        if (v.dono !== dono) { v.dono = dono; v.em = agora }
        const c = jogo.centro(i), k = Math.max(0, 1 - (agora - v.em) / 260)
        pisos.pose(i, c.x, .14 + k * .22, c.z, 1 + k * .12, 1, 1 + k * .12); pisos.cor(i, dono ? corDe(jogo, dono) : '#f6f0e2')
      })
      pisos.usar(jogo.chao.length)
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.jatoEm > (jato[id] ?? -9999)) { jato[id] = b.jatoEm; particulas.soltar(b.x, .5, b.z, corDe(jogo, id), { quantas: 26, forca: 6, sobe: 6 }) }
        const k = (agora - b.jatoEm) / 380
        if (k >= 0 && k < 1) { jatos.pose(n, b.x, .3, b.z, T.JATO * k + .1); jatos.cor(n++, corDe(jogo, id)) }
        return { x: b.x, y: .18, z: b.z, rumo: b.rumo, acao: b.acao }
      })
      jatos.usar(n); povo(tempo, .2); particulas.atualizar(dt)
    },
  }
}
