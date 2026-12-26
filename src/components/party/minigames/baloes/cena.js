import { corDe, juntar } from '../arena.js'
import { bandeirinhas, bando, bola, caixa, casario, chao, criarPalco, macia, plateia, SEM, THREE, torcida, tubo } from '../kit.js'
import { BALOES as B } from './baloes.js'

const TONS = ['#ff5a5a', '#38b6e0', '#2bb673', '#ff7ac0', '#b06ce0'], MAX = 40
export function montarBaloes() {
  const p = criarPalco({ clima: 'tarde', alcance: 15, olho: [0, .18, 1], mira: [0, 3.6, 0], pontos: [[-B.X - .8, 0, 4.6], [B.X + .8, 0, 4.6], [-B.X - .8, B.TOPO + .4, 0], [B.X + .8, B.TOPO + .4, 0]] }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, (x, y, z) => ((Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? '#dfc092' : '#e6c99c'))
  casario(obra, { z: -14, alto: 5.4 }); bandeirinhas(obra, { z: -3, x: 12, y: 8, barriga: 1 })
  obra.poe(macia(B.X * 2 + 3, 1.2, .5, .1), '#d8433f', [0, .55, -.9]); for (let i = 0; i < 20; i++) obra.poe(caixa(.94, 1.1, .1), i % 2 ? '#ffffff' : '#d8433f', [(i - 9.5) * .97, .55, -.6], { sombra: false })
  obra.fechar(cena, mat)
  const povo = torcida(cena, mat, plateia(16, 10, -5.4, 0, 2))
  const balao = bando(cena, juntar(mat, o => { o.poe(bola(.62, 2), '#ffffff', [0, 0, 0, 1, 1.2, 1]); o.poe(bola(.13, 1), '#fff4dc', [-.24, .3, .48, 1, 1.6, .4]); o.poe(tubo(.02, .12, .14, 8), '#ffffff', [0, -.78, 0]); o.poe(caixa(.025, 1.1, .025), '#fff4dc', [0, -1.35, 0]) }), mat, MAX, { sombra: false })
  const alvo = new THREE.RingGeometry(.52, .7, 30), miras = bando(cena, alvo, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }), 8, SEM), pontos = bando(cena, new THREE.CircleGeometry(.12, 12), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }), 8, SEM)
  let vistos = new Set()
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) vistos = new Set()
      const agora = p.jogado(jogo, dt)
      jogo.baloes.slice(0, MAX).forEach((b, i) => { const q = jogo.onde(b, agora), s = b.tipo === 'ouro' ? 1.1 + Math.sin(tempo * 8) * .08 : 1; balao.pose(i, q.x, q.y, 0, s, s, s, tempo * .4 + b.id, 0, Math.sin(tempo * 2 + b.id) * .1); balao.cor(i, b.tipo === 'ouro' ? '#ffd23f' : b.tipo === 'preto' ? '#2b2f3a' : TONS[b.cor]) }); balao.usar(Math.min(MAX, jogo.baloes.length))
      for (const e of jogo.estouros) if (!vistos.has(e.id)) { vistos.add(e.id); particulas.soltar(e.x, e.y, .2, e.vale === 3 ? '#ffd23f' : e.vale < 0 ? '#2b2f3a' : corDe(jogo, e.quem), { quantas: 16, forca: 4, sobe: 3 }) }
      let n = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        const recuo = Math.max(0, 1 - (agora - b.tiroEm) / 200)
        miras.pose(n, b.mx, b.my, .9, 1 + recuo * .5); miras.cor(n, corDe(jogo, id)); pontos.pose(n, b.mx, b.my, .9, 1 + recuo); pontos.cor(n++, '#ffffff')
        return { x: b.x, z: b.z, rumo: b.rumo, acao: b.acao }
      })
      miras.usar(n); pontos.usar(n); povo(tempo, .25); particulas.atualizar(dt)
    },
  }
}
