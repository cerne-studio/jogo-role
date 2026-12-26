import assert from 'node:assert/strict'
import test from 'node:test'
import { Anfitriao } from '../sessao/anfitriao.js'
import { SORTEAVEIS } from '../minigames/catalogo.js'
import { DO_TABULEIRO, TEMAS, temaDoJogo } from './temas.js'
import { memoriaNova, novidades } from './novidades.js'

test('temas: todo compasso tem 16 tempos e só símbolos que o tocador entende', () => {
  for (const [nome, t] of Object.entries(TEMAS)) {
    for (const parte of [t.a, t.b]) { assert.equal(parte.length, 4, nome); for (const l of parte) assert.match(l, /^[0-9a-e.-]{16}$/, `${nome}: ${l}`) }
    assert.match(t.base, /^[x.]{16}$/, nome); assert.match(t.baixo, /^[158.]{16}$/, nome); assert.equal(t.acordes.length, 4)
    for (const r of Object.values(t.ritmo)) assert.match(r, /^[xo.]{16}$/, `${nome}: ${r}`)
  }
  assert.ok(DO_TABULEIRO.every(t => TEMAS[t]))
})
test('minigames seguidos nunca repetem a música, e uma partida ouve várias', () => {
  const tocados = []
  for (let i = 0; i < 200; i++) { const t = temaDoJogo(SORTEAVEIS[(i * 7) % SORTEAVEIS.length], tocados); assert.ok(TEMAS[t]); assert.notEqual(t, tocados.at(-1)); tocados.push(t) }
  assert.ok(new Set(tocados.slice(0, 10)).size >= 5)
})
test('partida inteira só de bots: há música o tempo todo e cada momento tem o seu som', () => {
  let agora = 1000
  const h = new Anfitriao({ clock: () => agora, ritmo: true, minigame: true, code: 'ABCD', rodadas: 7, randomness: () => .42 }), m = memoriaNova(), ouvidos = new Set(), temas = []
  assert.equal(novidades(h, m).tema, 'orla')
  h.iniciar(7); h.continuarComBots()
  for (let i = 0; i < 60000 && !(h.estado.fase === 'fim' && !h.ocupadoAte); i++) {
    agora += 50; h.tique(); h.avancarMinigame(50)
    const n = novidades(h, m); assert.ok(TEMAS[n.tema]); if (temas.at(-1) !== n.tema) temas.push(n.tema); n.sons.forEach(([s]) => ouvidos.add(s))
  }
  assert.equal(h.estado.fase, 'fim')
  for (const s of ['dado', 'passo', 'ganhou', 'vez', 'conta', 'ja', 'apito', 'vitoria', 'rufo', 'fim']) assert.ok(ouvidos.has(s), s)
  assert.ok(new Set(temas).size >= 6, temas.join())
})
