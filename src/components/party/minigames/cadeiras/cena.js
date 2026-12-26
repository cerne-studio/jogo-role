import { corDe, juntar } from '../arena.js'
import { anel, bandeirinhas, bando, bola, caixa, casario, chao, criarPalco, macia, moldura, plateia, SEM, torcida, tubo } from '../kit.js'
import { CADEIRAS as K } from './cadeiras.js'

export function montarCadeiras() {
  const p = criarPalco({ clima: 'arraial', olho: [0, 1, .95], pontos: moldura(6.8, 6.4, -5.8) }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, (x, y, z) => ((Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? '#8d5a7a' : '#a0688a'))
  obra.poe(tubo(K.FORA + .5, K.FORA + .6, .16, 44), '#fff1d8', [0, .04, 0]); obra.poe(tubo(K.FORA + .2, K.FORA + .2, .2, 44), '#d9573f', [0, .04, 0]); obra.poe(tubo(K.DENTRO + .1, K.DENTRO + .1, .22, 40), '#ffd98a', [0, .04, 0])
  bandeirinhas(obra, { z: -8 }); bandeirinhas(obra, { z: -10.5, y: 5.2, x: 14 }); casario(obra, { z: -18 })
  // caixa de som: pula enquanto a música toca
  obra.fechar(cena, mat)
  const som = bando(cena, juntar(mat, o => { o.poe(macia(1.5, 2.3, 1.1, .1), '#30343d', [0, 1.15, 0]); for (const [y, r] of [[.75, .52], [1.7, .34]]) { o.poe(tubo(r, r, .1, 18).rotateX(1.5708), '#fff1d8', [0, y, .56]); o.poe(bola(r * .5, 1), '#30343d', [0, y, .56]) } }), mat, 2)
  const cadeiras = bando(cena, juntar(mat, o => { o.poe(macia(.95, .16, .95, .05), '#ffffff', [0, .55, 0]); o.poe(macia(.95, .95, .14, .05), '#ffffff', [0, 1.05, -.42]); for (const x of [-.38, .38]) for (const z of [-.38, .38]) o.poe(caixa(.1, .55, .1), '#8a5a36', [x, .27, z]) }), mat, 8)
  const notas = bando(cena, juntar(mat, o => { o.poe(bola(.16, 1), '#ffffff', [0, 0, 0]); o.poe(caixa(.06, .6, .06), '#ffffff', [.13, .3, 0]); o.poe(caixa(.26, .1, .06), '#ffffff', [.24, .58, 0]) }), mat, 10, SEM)
  const chama = bando(cena, ...anel(.62, .8, '#ffffff'), 8, SEM), povo = torcida(cena, mat, plateia(16, 11, -8.6, 0, 2))
  let foi = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) foi = {}
      p.jogado(jogo, dt)
      const toca = jogo.etapa === 'musica'
      for (let i = 0; i < 2; i++) som.pose(i, i ? 8.4 : -8.4, toca ? Math.abs(Math.sin(tempo * 8)) * .16 : 0, -4.6, 1, toca ? 1 + Math.sin(tempo * 16) * .04 : 1, 1, i ? -.5 : .5); som.usar(2)
      for (let i = 0; i < 10; i++) { const k = (tempo * .5 + i / 10) % 1; notas.pose(i, (i % 2 ? 8.4 : -8.4) + Math.sin(tempo * 2 + i) * .8, 2.4 + k * 3, -4.4, toca ? 1 - k * .6 : .001); notas.cor(i, ['#ffd23f', '#ff7ac0', '#38b6e0'][i % 3]) } notas.usar(10)
      let n = 0
      jogo.cadeiras.forEach((c, i) => {
        // na música elas somem: ninguém escolhe lugar antes da hora
        const k = toca ? .001 : Math.min(1, .2 + (jogo.jogado - jogo.parouEm) / 180)
        cadeiras.pose(i, c.x, .15, c.z, k, k, k, Math.atan2(c.x, c.z)); cadeiras.cor(i, c.dono ? corDe(jogo, c.dono) : '#ffc21f')
        if (!toca && !c.dono) { chama.pose(n, c.x, .2, c.z, 1 + Math.sin(tempo * 10) * .1); chama.cor(n++, '#ffffff') }
      })
      cadeiras.usar(jogo.cadeiras.length); chama.usar(n)
      elenco.atualizar(jogo, dt, (id, b) => {
        if (b.cadeira && foi[id] !== b.cadeira) { foi[id] = b.cadeira; particulas.soltar(b.x, 1.4, b.z, corDe(jogo, id), { quantas: 12, forca: 3, sobe: 4 }) }
        if (b.vidas > 0) return { x: b.x, y: b.cadeira ? .75 : .14, z: b.z, rumo: b.cadeira ? 0 : b.rumo, acao: b.cadeira ? 'parado' : b.acao }
        const i = jogo.participantes.indexOf(id)
        return { x: (i - (jogo.participantes.length - 1) / 2) * 1.5, z: 7.6, rumo: 0, acao: 'triste' }
      })
      povo(tempo, toca ? .6 : .1); particulas.atualizar(dt)
    },
  }
}
