import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { JOGOS } from '../textos.js'
import { SORTEAVEIS, criarMinigame } from './catalogo.js'
import { CENAS } from './PalcoMinigames.js'

const IDS = ['j1', 'j2', 'j3', 'j4'], bots = Object.fromEntries(IDS.map(id => [id, { controle: 'bot' }]))
const nova = (jogo, participantes = IDS, n = 1) => criarMinigame(jogo, { id: `prova-${n}`, tipo: 'minigame', dados: { participantes } }, { agora: 0, chave: `mesa-${n}`, nonce: `n${n}` })

// Conta como o renderer: cada malha uma chamada, mais uma no mapa de sombra.
function custo(cena) {
  let chamadas = 0, triangulos = 0, luzes = 0
  cena.traverseVisible(o => {
    if (o.isLight && o.castShadow) luzes++
    if (!o.isMesh || (o.isInstancedMesh && !o.count)) return
    const vezes = o.castShadow ? 2 : 1, t = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
    chamadas += vezes; triangulos += t * vezes * (o.isInstancedMesh ? o.count : 1)
  })
  return { chamadas, triangulos, luzes }
}

test('todo jogo do sorteio tem cena e textos', () => {
  for (const jogo of SORTEAVEIS) { assert.ok(CENAS[jogo], jogo); assert.ok(JOGOS[jogo], jogo) }
})

for (const jogo of SORTEAVEIS) test(`${jogo}: a cena acompanha partidas inteiras dentro do orçamento`, () => {
  const arena = CENAS[jogo](), cam = new THREE.PerspectiveCamera(40, 16 / 9, .5, 400)
  let pior = { chamadas: 0, triangulos: 0 }
  try {
    for (const [n, ids] of [IDS, ['j2', 'j4']].entries()) {
      const partida = nova(jogo, ids, n + 1)
      for (let q = 0; q < 6000 && !partida.terminou; q++) {
        partida.avancar(33, bots)
        arena.atualizar(partida, q * .033, 33); arena.enquadrar(cam, partida)
        if (q % 15) continue
        const c = custo(arena.cena)
        assert.equal(c.luzes, 1)
        pior = { chamadas: Math.max(pior.chamadas, c.chamadas), triangulos: Math.max(pior.triangulos, c.triangulos) }
        for (const id of ids) {
          const { boneco } = arena.elenco.em(id) ?? {}
          if (!boneco) continue
          const p = boneco.grupo.position.clone()
          assert.ok([p.x, p.y, p.z].every(Number.isFinite))
          p.y += 1; p.project(cam)
          assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, `${id} saiu da tela em ${partida.jogado}`)
        }
      }
      assert.ok(partida.terminou)
      for (const id of ids) assert.ok(arena.elenco.em(id), `${id} sem personagem`)
      for (const id of IDS) if (arena.elenco.em(id)) assert.equal(arena.elenco.em(id).boneco.grupo.visible, ids.includes(id))
    }
    assert.ok(pior.chamadas <= 150 && pior.triangulos <= 300_000, JSON.stringify(pior))
  } finally { arena.dispose() }
})
