import test from 'node:test'
import assert from 'node:assert/strict'
import { PISTAS } from '../dados/pistas.js'
import { KARTS, PILOTOS } from '../dados/garagem.js'
import { montarPista } from './pista.js'
import { Corrida } from './corrida.js'
import { ITENS, PESOS, sortearItem } from './itens.js'
import { classificar, pontosDaPosicao, somarCorrida } from './campeonato.js'

const grid = (n, humanos = 0) => Array.from({ length: n }, (_, i) => ({ id: `k${i}`, nome: `K${i}`, piloto: PILOTOS[i % PILOTOS.length].id, kart: KARTS[i % 6].id, humano: i < humanos }))
test('pontos: 24 karts dão 30, 26, 23, 21 ... 1, sempre decrescente', () => {
  for (const n of [8, 12, 16, 20, 24]) {
    const p = Array.from({ length: n }, (_, i) => pontosDaPosicao(i + 1, n))
    assert.equal(p.at(-1), 1)
    assert.ok(p.every((v, i) => !i || v < p[i - 1]))
  }
  assert.deepEqual([1, 2, 3, 4, 24].map((x) => pontosDaPosicao(x, 24)), [30, 26, 23, 21, 1])
})

test('campeonato soma as corridas e desempata por vitórias', () => {
  let t = somarCorrida({}, ['a', 'b', 'c', 'd'])
  t = somarCorrida(t, ['b', 'a', 'c', 'd'])
  assert.equal(t.a.pontos, t.b.pontos)
  assert.equal(classificar(t)[0].id, 'b') // mesmas posições: vale a última corrida
  const x = { a: { pontos: 20, posicoes: [2, 2] }, b: { pontos: 20, posicoes: [1, 4] } }
  assert.equal(classificar(x)[0].id, 'b')
})

test('drift segurado dá turbo e manobra na rampa também', () => {
  const pista = montarPista(PISTAS[4])
  const c = new Corrida({ pista, participantes: grid(1, 1), semente: 1, comItens: false })
  const k = c.karts[0]
  while (c.fase === 'largada') c.passo({})
  k.v = 26
  for (let i = 0; i < 90; i++) c.passo({ k0: { acel: true, volante: k.drift ? -0.9 : 1, pulo: true } })
  assert.equal(k.drift, 1)
  c.passo({ k0: { acel: true, volante: 1, pulo: false } })
  assert.ok(k.turbo > 0, 'drift não deu turbo')
  k.turbo = 0; k.noAr = true; k.salto = false; k.y = k.chao + 3; k.vy = 5; k.tAr = 0
  for (let i = 0; i < 10; i++) c.passo({ k0: { acel: true, volante: 0 } })
  c.passo({ k0: { acel: true, pulo: true, volante: 0 } })
  assert.ok(k.truque)
  for (let i = 0; i < 90 && k.noAr; i++) c.passo({ k0: { acel: true, volante: 0 } })
  assert.ok(k.turbo > 0, 'manobra não deu turbo')
})

test('freio segurado vira ré', () => {
  const c = new Corrida({ pista: montarPista(PISTAS[0]), participantes: grid(1, 1), comItens: false })
  while (c.fase === 'largada') c.passo({})
  for (let i = 0; i < 180; i++) c.passo({ k0: { freio: true, volante: 0 } })
  assert.ok(c.karts[0].v < -5 && c.karts[0].ré)
})

// Leva um kart reto até a primeira rampa e devolve se ele decolou e fez a manobra.
function passarNaRampa(entradaExtra) {
  const pista = montarPista(PISTAS[1])
  const c = new Corrida({ pista, participantes: grid(1, 1), comItens: false })
  const k = c.karts[0], r = pista.rampas[0]
  while (c.fase === 'largada') c.passo({})
  const i = Math.round((r.s - 30) / pista.h)
  Object.assign(k, { x: pista.x[i], y: pista.y[i], z: pista.z[i], ang: pista.ang[i], dir: pista.ang[i], idx: i, s: i * pista.h, d: 0, chao: pista.y[i], v: 30 })
  let rampa = false, manobra = false
  for (let n = 0; n < 150; n++) {
    const falta = r.s + r.comp / 2 - k.s
    c.passo({ k0: { acel: true, volante: 0, ...entradaExtra(falta, k) } })
    for (const e of c.lerEventos()) { rampa ||= e.tipo === 'rampa'; manobra ||= e.tipo === 'manobra' }
  }
  return { rampa, manobra }
}
test('manobra vale sacudindo antes, durante ou depois da rampa, e pulando em cima dela', () => {
  const ok = { rampa: true, manobra: true }
  assert.deepEqual(passarNaRampa((falta) => ({ sacode: falta > 2 && falta < 8 })), ok, 'sacudiu antes')
  assert.deepEqual(passarNaRampa((_, k) => ({ sacode: k.noAr && k.tAr > 0.3 })), ok, 'sacudiu no ar')
  assert.deepEqual(passarNaRampa((falta) => ({ pulo: falta > -2 && falta < 4 })), ok, 'apertou pulo em cima')
  assert.deepEqual(passarNaRampa(() => ({})), { rampa: true, manobra: false }, 'sem pedir não faz')
})

test('largada: segurar no 2 dá turbo cheio, tarde dá pouco, cedo demais afoga', () => {
  const largar = (segundos, auto = false) => {
    const c = new Corrida({ pista: montarPista(PISTAS[0]), participantes: grid(1, 1), comItens: false }), k = c.karts[0]
    while (c.fase === 'largada') c.passo({ k0: { volante: 0, acel: c.tempo > -segundos, auto } })
    return k
  }
  assert.equal(largar(1.95).largada, 'perfeita')
  assert.equal(largar(0.7).largada, 'boa')
  assert.ok(largar(1.95).turbo > largar(1.3).turbo && largar(1.3).turbo > largar(0.7).turbo)
  assert.equal(largar(3).largada, 'afogou')
  assert.equal(largar(0).largada, undefined)
  assert.equal(largar(3, true).largada, undefined, 'aceleração automática não conta na contagem')
})

test('sorteio de item: líder só leva defesa, último leva o que vira a corrida', () => {
  assert.deepEqual(Object.keys(PESOS).sort(), Object.keys(ITENS).sort())
  let n = 0
  const rng = () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647)
  const tirar = (f) => { const c = {}; for (let i = 0; i < 6000; i++) { const x = sortearItem(rng, f); c[x] = (c[x] ?? 0) + 1 } return c }
  n = 5
  const primeiro = tirar(0), ultimo = tirar(1)
  for (const forte of ['missil', 'nitro3', 'overdrive', 'gigante', 'jato', 'ovni', 'ima']) assert.equal(primeiro[forte], undefined, forte)
  const bons = ['nitro3', 'overdrive', 'gigante', 'jato', 'pulso', 'ovni', 'tornado', 'ima', 'missil', 'gelo'].reduce((t, i) => t + (ultimo[i] ?? 0), 0)
  assert.ok(bons / 6000 > 0.85, `só ${bons / 60}% de item forte em último`)
})

// Dois karts numa reta: k0 atrás, k1 na frente
function duelo(item, distancia, entrada = () => ({})) {
  const pista = montarPista(PISTAS[1]), c = new Corrida({ pista, participantes: grid(2, 2), comItens: false }), [a, b] = c.karts
  while (c.fase === 'largada') c.passo({})
  const i0 = Math.round((pista.L * 0.48) / pista.h)
  for (const [k, m] of [[a, 0], [b, distancia]]) { const i = i0 + Math.round(m / pista.h); Object.assign(k, { x: pista.x[i], y: pista.y[i], z: pista.z[i], ang: pista.ang[i], dir: pista.ang[i], idx: i, s: i * pista.h, prog: i * pista.h, d: 0, chao: pista.y[i], v: 20 }) }
  c.classificar()
  a.item = item
  a.usos = ITENS[item].usos ?? 1
  const visto = new Set()
  return { c, a, b, visto, andar: (passos) => { for (let i = 0; i < passos; i++) { c.passo({ k0: { acel: true, volante: 0, item: i === 0, ...entrada(i, a, b) }, k1: { acel: true, volante: 0, ...entrada(i, a, b).alvo } }); for (const e of c.lerEventos()) visto.add(`${e.tipo}:${e.id}`) } } }
}
test('gelo congela, e sacudir solta mais rápido', () => {
  const tempo = (sacode) => { const d = duelo('gelo', 14); let n = 0; d.andar(1); while (!d.b.congelado && n++ < 120) d.andar(1); assert.ok(d.b.congelado > 0); n = 0; while (d.b.congelado > 0 && n < 400) { d.c.passo({ k1: { sacode: sacode && n % 12 < 6 } }); n++ } return n }
  assert.ok(tempo(true) < tempo(false) * 0.7)
})
test('ímã encosta e rouba o item', () => {
  const d = duelo('ima', 16)
  d.b.item = 'nitro'; d.b.usos = 1; d.b.v = 12
  d.andar(150)
  assert.ok(d.visto.has('roubou:k0') && !d.b.item)
})
test('gigante atropela e achata; grave derruba e apaga ataque; tornado arremessa; chiclete gruda', () => {
  let d = duelo('gigante', 5); d.b.v = 0; d.b.afogado = 2; d.andar(60)
  assert.ok(d.visto.has('golpe:k1') && !d.visto.has('golpe:k0'))
  d = duelo('grave', 8); d.c.projeteis.push({ id: 9, tipo: 'boliche', dono: 'k1', prog: d.a.prog + 12, d: 6, v: 0, vida: 9 }); d.andar(1)
  assert.ok(d.visto.has('golpe:k1') && !d.c.projeteis.length)
  d = duelo('tornado', 9); d.andar(1); d.c.projeteis[0].fase = -d.c.projeteis[0].vida * 1.9; d.b.v = 6
  for (let i = 0; i < 90 && !d.visto.has('golpe:k1'); i++) { d.c.projeteis[0] && (d.c.projeteis[0].fase = -d.c.projeteis[0].vida * 1.9); d.andar(1) }
  assert.ok(d.visto.has('golpe:k1') && d.b.vy > 5)
  d = duelo('chiclete', -10); d.b.v = 30; d.andar(80)
  assert.ok(d.visto.has('grudou:k1'))
})
test('jato ultrapassa longe, sem sair da pista, e devolve o controle no chão', () => {
  const d = duelo('jato', 40), antes = d.a.prog
  d.andar(300)
  assert.equal(d.a.jato, 0)
  assert.ok(d.a.prog - antes > 200 && d.a.prog > d.b.prog && Math.abs(d.a.d) < d.c.pista.limite)
})

test('atalho: toda pista tem um, a entrada só abre no lugar certo e ele ganha tempo sem pular volta', () => {
  for (const def of PISTAS) {
    const pista = montarPista(def), q = pista.atalho
    assert.ok(q.i0 > 0 && q.s1 - q.s0 - (q.i1 - q.i0) * q.h > 25, def.id)
    const tempo = (corta) => {
      const c = new Corrida({ pista, participantes: grid(1), comItens: false }), [k] = c.karts, i = Math.floor((q.entrada - 60) / pista.h), vistos = new Set()
      while (c.fase === 'largada') c.passo({})
      Object.assign(k, { x: pista.x[i], y: pista.y[i], z: pista.z[i], ang: pista.ang[i], dir: pista.ang[i], idx: i, s: i * pista.h, prog: i * pista.h, d: 0, v: 28 })
      let t = 0, salto = 0
      while (k.prog < q.s1 + 40 && t++ < 3000) {
        k.bot.esperto = corta; k.bot.corta = corta && k.prog < q.s1; k.bot.decidiu = 0
        const antes = k.prog, y = k.y
        c.passo(); salto = Math.max(salto, Math.abs(k.prog - antes), k.noAr ? 0 : Math.abs(k.y - y) * 2)
        for (const e of c.lerEventos()) vistos.add(e.tipo)
      }
      assert.ok(t < 3000 && salto < 14, `${def.id} travou ou pulou (${salto.toFixed(1)} m)`)
      assert.equal(vistos.has('atalho'), corta, def.id)
      return t / 60
    }
    const normal = tempo(false), cortando = tempo(true)
    assert.ok(normal - cortando > 0.2 && normal - cortando < 4, `${def.id}: ganho ${(normal - cortando).toFixed(2)} s`)
  }
})

test('volante inválido vindo do controle não contamina o kart', () => {
  const c = new Corrida({ pista: montarPista(PISTAS[0]), participantes: grid(3, 3), semente: 1, comItens: false })
  while (c.fase === 'largada') c.passo({})
  for (const volante of [NaN, undefined, Infinity, 0]) for (let i = 0; i < 30; i++) c.passo({ k2: { acel: true, volante } })
  const k = c.porId.k2
  for (const v of [k.volante, k.x, k.y, k.z, k.v, k.dir]) assert.ok(Number.isFinite(v))
})
