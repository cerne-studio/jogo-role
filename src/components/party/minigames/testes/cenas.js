import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { definirLeveza, levezaPara } from '../../cena/personagens/boneco.js'
import { criarMinigame, JOGOS } from '../catalogo.js'
import { CENAS } from '../PalcoMinigames.js'
import { pedir } from './mesa.js'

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

export const provarCenas = jogos => {
  for (const jogo of jogos) test(`${jogo}: a cena acompanha partidas inteiras dentro do orçamento, com 2 a 8 pessoas`, () => {
    const { tipos, ate = 8 } = JOGOS[jogo]
    for (const [tipo, n] of [[tipos[0], 4], [tipos.at(-1), 4], ...(ate > 4 ? [[tipos.find(t => t !== 'duelo'), 8]] : [])]) {
      definirLeveza(levezaPara(n))
      const arena = CENAS[jogo](), cam = new THREE.PerspectiveCamera(40, 16 / 9, .5, 400), d = pedir(tipo, n), ids = d.dados.participantes
      const bots = Object.fromEntries(ids.map(id => [id, { controle: 'bot' }]))
      let pior = { chamadas: 0, triangulos: 0 }
      try {
        const partida = criarMinigame(jogo, d, { chave: `mesa-${n}` })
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
            assert.ok([p.x, p.y, p.z].every(Number.isFinite), id)
            if (p.y < -1.6) continue // caindo na água ou no buraco
            p.y += 1; p.project(cam)
            assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1.02, `${tipo} ${n}: ${id} saiu da tela em ${partida.jogado}: ${p.x.toFixed(2)},${p.y.toFixed(2)}`)
          }
        }
        assert.ok(partida.terminou)
        for (const id of ids) assert.ok(arena.elenco.em(id), `${id} sem personagem`)
        assert.ok(pior.chamadas <= 150 && pior.triangulos <= 330_000, `${tipo} ${n}: ${JSON.stringify(pior)}`)
      } finally { arena.dispose(); definirLeveza(1) }
    }
  })
}
