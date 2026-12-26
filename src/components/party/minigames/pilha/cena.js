import { corDe, criarAgua, juntar } from '../arena.js'
import { bando, caixa, criarPalco, macia, SEM, THREE } from '../kit.js'
import { geoBarco, matriz, repetir } from '../../cena/cenario/pecas.js'
import { PILHA as P } from './pilha.js'

const ALTA = .62, VISTAS = 7 // altura da caixa; quantas do topo aparecem
export function montarPilha() {
  const p = criarPalco({ clima: 'praia', alcance: 15, olho: [0, .3, 1], mira: [0, 2.8, 0], pontos: jogo => { const l = Math.max(6, ...jogo.participantes.map(id => jogo.bonecos[id].x + 2)); return [[-l, -.3, 2.6], [l, -.3, 2.6], [-l, 7, 0], [l, 7, 0]] } }), { cena, mat, obra, elenco, particulas } = p
  const agua = criarAgua(cena, { cor: '#1b9fc2', z: -34, y: -.9 })
  obra.poe(caixa(60, 1, 8), '#b7b2a6', [0, -.52, 1.4]); for (let i = 0; i < 30; i++) obra.poe(caixa(1, .06, .5), i % 2 ? '#30343d' : '#ffc21f', [(i - 14.5) * 2, .0, 5.1], { sombra: false })
  const c = ['#ffb52e', '#2fb4d8', '#2bb673', '#ff8a3d', '#5c78d6', '#d8433f']
  obra.poe(macia(26, 3, 6, .5), '#a63a35', [6, 0, -18], { sombra: false }); for (let i = 0; i < 21; i++) obra.poe(caixa(2.8, 1.5, 4), c[(i * 5) % 6], [-3 + (i % 7) * 3, 2.2 + Math.floor(i / 7) * 1.55, -18], { sombra: false })
  obra.fechar(cena, mat)
  const barcos = repetir(cena, geoBarco(), mat, [matriz(-16, -.8, -16, 1.5, 1.5, 1.5, .6)], { sombra: false })
  const caixas = bando(cena, juntar(mat, o => { o.poe(macia(1, ALTA, 1.3, .04), '#ffffff', [0, ALTA / 2, 0]); for (const x of [-.36, -.12, .12, .36]) o.poe(caixa(.05, ALTA * .8, 1.34), '#e9e4da', [x, ALTA / 2, 0]) }), mat, 8 * (VISTAS + 3)), cabo = bando(cena, juntar(mat, o => o.poe(caixa(.06, 6, .06), '#40475a', [0, 3, 0])), mat, 8, { sombra: false }), gancho = bando(cena, juntar(mat, o => { o.poe(macia(.7, .3, .5, .08), '#ffc21f', [0, .15, 0]) }), mat, 8), base = bando(cena, juntar(mat, o => o.poe(macia(P.LARGURA + .5, .2, 1.7, .06), '#ffffff', [0, 0, 0])), mat, 8)
  const alvo = bando(cena, new THREE.PlaneGeometry(1, .08), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, depthTest: false }), 8, SEM)
  let soltou = {}
  return {
    ...p,
    atualizar(jogo, tempo, dt) {
      if (p.comecar(jogo)) soltou = {}
      const agora = p.jogado(jogo, dt); agua(tempo); barcos.position.y = Math.sin(tempo) * .1
      let n = 0, k = 0
      elenco.atualizar(jogo, dt, (id, b) => {
        const total = b.caixas.length, de = Math.max(0, total - VISTAS), z = -.2
        base.pose(n, b.x, .06, z, 1); base.cor(n, corDe(jogo, id))
        // pilha alta: some por baixo e o topo fica sempre à vista
        b.caixas.slice(de).forEach((q, i) => { const cai = de + i === total - 1 && b.soltouEm ? Math.max(0, 1 - (agora - b.soltouEm) / P.QUEDA) : 0; caixas.pose(k, b.x + q.x, .14 + i * ALTA + cai * cai * 1.2, z, q.l, 1, 1); caixas.cor(k++, c[(de + i) % 6]) })
        const topo = .14 + Math.min(total, VISTAS) * ALTA, x = jogo.balanco(b, Math.max(b.desde, agora)), y = topo + 1.2, pronto = agora >= b.livreEm - 140
        if (pronto) { caixas.pose(k, b.x + x, y, z, b.largura, 1, 1); caixas.cor(k++, c[total % 6]) }
        gancho.pose(n, b.x + x, y + ALTA, z, 1); cabo.pose(n, b.x + x, y + ALTA + .2, z, 1); alvo.pose(n, b.x + b.caixas.at(-1).x, topo, z + .8, b.caixas.at(-1).l, 1, 1)
        if (b.caiu && agora - b.caiu.em < 900) { const t = (agora - b.caiu.em) / 1000, i = Math.min(total, VISTAS); caixas.pose(k, b.x + b.caiu.x + Math.sign(b.caiu.x) * t * 1.6, .14 + i * ALTA - t * t * 9, z + t, b.caiu.l, 1, 1, 0, t * 2, t * 3); caixas.cor(k++, '#d9d2c4') }
        if (b.soltouEm && soltou[id] !== b.soltouEm) { soltou[id] = b.soltouEm; if (b.perfeitas) particulas.soltar(b.x, topo, .6, '#ffd23f', { quantas: 14, forca: 3, sobe: 4 }) }
        n++
        return { x: b.x + 1.25, z: b.z, rumo: -.35, acao: b.acao }
      })
      for (const o of [cabo, gancho, base, alvo]) o.usar(n); caixas.usar(k); particulas.atualizar(dt)
    },
  }
}
