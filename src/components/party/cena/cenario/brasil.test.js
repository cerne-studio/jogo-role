import assert from 'node:assert/strict'
import test from 'node:test'
import { brasil } from '../../dados/brasil.js'
import { trilhas } from '../caminhos3d.js'
import { MAPAS } from '../layout.js'
import { definirLeveza, levezaPara } from '../personagens/boneco.js'
import { montarTabuleiro } from '../tabuleiro3d.js'
import { emTerra, ILHOTAS } from './chaoBrasil.js'

const mesa = n => Array.from({ length: n }, (_, i) => `j${i + 1}`)

test('toda casa fica em terra firme ou numa ilhota, e nenhuma encosta na outra', () => {
  for (const c of brasil) assert.ok(emTerra(c.x, c.z) || ILHOTAS.some(([x, z, r]) => Math.hypot(c.x - x, c.z - z) < r), c.id)
  for (const a of brasil) for (const b of brasil) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.9, `${a.id} e ${b.id}`)
  assert.equal(Object.keys(MAPAS.brasil).length, brasil.length)
})
test('caminhos: cada trilha para onde as outras se juntam', () => {
  const [litoral, sertao, mar] = trilhas(['114', '120', '150'])
  assert.deepEqual(litoral, ['114', '115', '116', '117', '118']); assert.deepEqual(sertao, ['120', '121', '122', '123']); assert.deepEqual(mar, ['150', '151', '152', '153', '154', '155'])
})
for (const n of [4, 8]) test(`orçamento do mapa com ${n} pessoas, no pior momento`, () => {
  definirLeveza(levezaPara(n, true))
  const t = montarTabuleiro('brasil'), casas = Object.fromEntries(mesa(n).map((id, i) => [id, brasil[i * 3].id]))
  let vista = { mapa: 'brasil', casas, trofeu: '120', salto: null, ativo: 'j1', evento: null, agora: 0 }, tempo = 0
  for (let i = 0; i < 80 * n; i++) { tempo += .016; t.atualizar(vista, tempo, 16) }
  let pior = [0, 0]
  for (const extra of [{ evento: { tipo: 'dado', jogador: 'j1', valor: 9, duplo: true, inicio: 0, fim: 3000 }, agora: 900 }, { evento: { tipo: 'sorteio', evento: 'mare', casa: '103', jogador: 'j1', inicio: 0, fim: 3000 }, agora: 500 }, { decisao: 'caminho', caminho: ['114', '120', '150'], casas: { ...casas, j1: '113' } }]) {
    t.atualizar({ ...vista, ...extra }, tempo, 16)
    let c = 0, tri = 0
    t.cena.traverseVisible(o => { if (o.isMesh && (!o.isInstancedMesh || o.count)) { const x = o.castShadow ? 2 : 1; c += x; tri += x * (o.geometry.index ?? o.geometry.attributes.position).count / 3 * (o.isInstancedMesh ? o.count : 1) } })
    pior = [Math.max(pior[0], c), Math.max(pior[1], Math.round(tri))]
  }
  console.log(`# Brasil, ${n} pessoas: ${pior[0]} chamadas, ${pior[1]} triângulos com sombra`)
  t.dispose(); definirLeveza(1)
  assert.ok(pior[0] <= 150 && pior[1] <= (n > 4 ? 420_000 : 330_000), String(pior))
})
