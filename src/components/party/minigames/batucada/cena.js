import { corDe, juntar } from '../arena.js'
import { bandeirinhas, bando, caixa, casario, chao, criarPalco, macia, plateia, SEM, THREE, torcida, tubo } from '../kit.js'
import { BATUCADA as B } from './batucada.js'

export function montarBatucada() {
  const p = criarPalco({ clima: 'arraial', alcance: 14, olho: [0, .5, 1], mira: [0, 1.9, 0], pontos: jogo => { const l = Math.max(5.4, ...jogo.participantes.map(id => jogo.bonecos[id].x + 1.8)); return [[-l, 0, 3.4], [l, 0, 3.4], [-l, 6.4, -1], [l, 6.4, -1]] } }), { cena, mat, obra, elenco, particulas } = p
  chao(obra, (x, y, z) => (Math.floor((x + Math.sin(z * .8) * .8) / 1.4) % 2 ? '#4a3d63' : '#5a4a76'))
  obra.poe(macia(22, .7, 6, .15), '#d8433f', [0, -.36, 0]); for (let i = 0; i < 22; i++) obra.poe(caixa(.9, .5, .1), i % 2 ? '#ffd23f' : '#fff1d8', [(i - 10.5), -.3, 3.02], { sombra: false })
  bandeirinhas(obra, { z: -4, x: 12, y: 5.2 }); casario(obra, { z: -15 }); obra.fechar(cena, mat)
  const povo = torcida(cena, mat, plateia(18, 11, -5, 0, 2))
  const tambor = bando(cena, juntar(mat, o => { o.poe(tubo(.62, .5, .9, 18), '#ffffff', [0, .5, 0]); o.poe(tubo(.66, .66, .1, 18), '#fff4dc', [0, .96, 0]); for (let i = 0; i < 8; i++) o.poe(caixa(.05, .8, .05), '#ffd23f', [Math.cos(i * .785) * .6, .5, Math.sin(i * .785) * .6]) }), mat, 8)
  const claro = cor => new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false, depthTest: false })
  // cada um tem a sua fita: a nota desce até o alvo
  const fita = bando(cena, new THREE.PlaneGeometry(.95, 4.4), new THREE.MeshBasicMaterial({ color: '#120d24', transparent: true, opacity: .72, depthWrite: false, depthTest: false }), 8, SEM), alvo = bando(cena, new THREE.RingGeometry(.4, .54, 28), claro('#ffffff'), 8, SEM), notas = bando(cena, new THREE.CircleGeometry(.36, 24), claro('#ffffff'), 64, SEM)
  fita.im.renderOrder = 5; notas.im.renderOrder = 6; alvo.im.renderOrder = 7
  const ALVO = 2.75, ALTO = 3.6
  let nota = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) nota = {}
      const agora = p.jogado(jogo, dt) - B.ATRASO * .5
      let n = 0, m = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        const bate = Math.max(0, 1 - (jogo.jogado - b.bateuEm) / 160)
        tambor.pose(n, b.x, 0, 1.25, 1 + bate * .16, 1 - bate * .22); tambor.cor(n, corDe(jogo, id))
        fita.pose(n, b.x, ALVO + 1.75, -.9, 1); alvo.pose(n, b.x, ALVO, -.8, 1 + bate * .3); alvo.cor(n, b.nota && jogo.jogado - b.nota.em < 280 ? { certo: '#2bff88', bom: '#ffd23f', perdeu: '#ff5a4d', fora: '#ff5a4d' }[b.nota.tipo] : '#ffffff')
        if (b.nota && nota[id] !== b.nota.em) { nota[id] = b.nota.em; if (b.nota.tipo === 'certo') particulas.soltar(b.x, ALVO, -.6, '#ffd23f', { quantas: 10, forca: 3, sobe: 3 }) }
        for (let i = b.proxima; i < jogo.notas.length && m < 64; i++) { const k = (jogo.notas[i].em - agora) / B.VIAGEM; if (k > 1) break; if (jogo.notas[i].julgada[id]) continue; notas.pose(m, b.x, ALVO + Math.max(-.2, k) * ALTO, -.7, jogo.notas[i].dobro ? 1.25 : 1); notas.cor(m++, jogo.notas[i].dobro ? '#ffd23f' : corDe(jogo, id)) }
        n++
        return { x: b.x, z: 0, rumo: 0, acao: b.acao }
      })
      for (const o of [tambor, fita, alvo]) o.usar(n); notas.usar(m); povo(tempo, .5); particulas.atualizar(dt)
    },
  }
}
