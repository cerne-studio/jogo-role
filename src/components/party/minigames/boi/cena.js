import { corDe, juntar } from '../arena.js'
import { anel, bandeirinhas, bando, bola, caixa, casario, chao, criarPalco, macia, moldura, plateia, SEM, terra, torcida, tubo } from '../kit.js'
import { BOI as B } from './boi.js'

export function montarBoi() {
  const p = criarPalco({ clima: 'tarde', alcance: 14, olho: [0, 1, .95], pontos: moldura(B.X + 1.4, B.Z + 1.6, -B.Z - 1.2) }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, terra); obra.poe(caixa(B.X * 2 + 1.8, .06, B.Z * 2 + 1.8), '#e0b070', [0, .01, 0], { sombra: false })
  const cerca = (x, z, w, d) => { for (const y of [.5, 1]) obra.poe(macia(w, .2, d, .05), '#ffffff', [x, y, z]) }
  cerca(0, -B.Z - .9, B.X * 2 + 2, .14); for (const s of [-1, 1]) cerca(s * (B.X + .9), 0, .14, B.Z * 2 + 2)
  for (let i = 0; i <= 10; i++) obra.poe(tubo(.13, .15, 1.3, 7), '#d8433f', [(i / 5 - 1) * (B.X + .9), .65, -B.Z - .9]); for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) obra.poe(tubo(.13, .15, 1.3, 7), '#d8433f', [s * (B.X + .9), .65, (i / 3 - 1) * (B.Z + .9)])
  bandeirinhas(obra, { z: -8.4 }); casario(obra, { z: -17 }); obra.fechar(cena, mat)
  const povo = torcida(cena, mat, plateia(20, 11, -7.4, 0, 2))
  // boi-bumbá: preto, com estrela na testa e saia de fitas
  const boi = bando(cena, juntar(mat, o => {
    o.poe(macia(1.3, 1.1, 2.1, .3), '#22262f', [0, 1.25, 0]); o.poe(macia(.9, .85, .8, .22), '#22262f', [0, 1.65, 1.25]); o.poe(macia(.6, .4, .3, .1), '#e9b8a0', [0, 1.42, 1.68]); for (const s of [-1, 1]) { o.poe(tubo(.03, .13, .7, 8).rotateZ(-s * .9), '#fff4dc', [s * .62, 2.12, 1.2]); o.poe(bola(.1, 1), '#ffffff', [s * .26, 1.8, 1.62]); o.poe(bola(.06, 0), '#22262f', [s * .26, 1.8, 1.71]) }
    o.poe(bola(.16, 0), '#ffd23f', [0, 2.02, 1.6]); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; o.poe(caixa(.24, .8, .06), ['#ff3b2f', '#ffd23f', '#2bb673', '#38b6e0'][i % 4], [Math.sin(a) * .72, .45, Math.cos(a) * 1.12, 1, 1, 1, a]) } for (let i = 0; i < 6; i++) o.poe(bola(.14, 0), i % 2 ? '#ff7ac0' : '#ffd23f', [Math.sin(i * 1.05) * .4, 1.84, -.6 + i * .2])
  }), mat, 1), pe = bando(cena, ...anel(.48, .64, '#ffffff', .85), 8, SEM), alvo = bando(cena, ...anel(1, 1.18, '#ff3b2f', .9), 1, SEM)
  let vidas = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) vidas = {}
      p.jogado(jogo, dt)
      const c = jogo.bonecos[jogo.solo], corre = jogo.arrancando(c)
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        if (id === jogo.solo) return { x: b.x, y: 2, z: b.z, rumo: b.rumo, acao: jogo.fimEm === null ? 'parado' : b.acao } // montado no boi
        if (b.vidas < (vidas[id] ?? 1)) particulas.soltar(b.x, 1, b.z, '#ffd98a', { quantas: 22, forca: 5, sobe: 6 })
        vidas[id] = b.vidas
        if (b.vidas > 0) { pe.pose(n, b.x, .06, b.z, 1); pe.cor(n++, corDe(jogo, id)); return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao } }
        const i = jogo.grupo.indexOf(id)
        return { x: (i - (jogo.grupo.length - 1) / 2) * 1.6, z: B.Z + 2, rumo: 0, acao: 'triste' }
      })
      const a = elenco.em(jogo.solo), x = a?.posto ? a.x : c.x, z = a?.posto ? a.z : c.z, passo = c.acao === 'andar' ? Math.abs(Math.sin(tempo * (corre ? 22 : 12))) * .16 : 0
      boi.pose(0, x, passo, z, 1, 1, 1, c.rumo, corre ? .14 : 0, jogo.jogado < c.tontoAte ? Math.sin(tempo * 14) * .12 : 0); boi.usar(1); alvo.pose(0, x, .07, z, corre ? 1.25 : 1); alvo.usar(1)
      if (corre) particulas.soltar(x, .2, z, '#e6c08a', { quantas: 2, forca: 2, sobe: 2, vida: 420 })
      pe.usar(n); povo(tempo, corre ? .7 : .2); particulas.atualizar(dt)
    },
  }
}
