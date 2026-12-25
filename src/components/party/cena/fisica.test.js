import assert from 'node:assert/strict'
import test from 'node:test'
import { NUMEROS } from '../dados/numeros.js'
import { amassado, arremessar, criarBalanco, DADO_PARA, dadoParou, moeda, quicar } from './fisica.js'

test('o dado para dentro do tempo que o ritmo já dá a ele', () => {
  assert.ok(DADO_PARA + 800 <= NUMEROS.segundos.dado * 1000, 'sobra tempo para ler; o número continua sobre o personagem')
  const ev = { inicio: 500 }
  assert.equal(dadoParou(ev, 500 + DADO_PARA - 1), false)
  assert.equal(dadoParou(ev, 500 + DADO_PARA), true)
})

test('quique: começa no alto, nunca entra no chão, perde altura e para', () => {
  const op = { altura: 3, duracao: 1200, quiques: 3 }
  assert.equal(quicar(0, op).y, 3)
  let antes = 3, forca = 0, batidas = 0, topo = 0, topos = []
  for (let t = 0; t <= 1200; t += 2) {
    const q = quicar(t, op)
    assert.ok(q.y >= 0)
    assert.ok(Math.abs(q.y - antes) < .06, 'contínuo')
    if (q.forca !== forca) { batidas++; forca = q.forca; topos.push(topo); topo = 0 }
    topo = Math.max(topo, q.y); antes = q.y
  }
  assert.ok(batidas >= 3)
  topos.reduce((a, b) => { assert.ok(b < a); return b })
  assert.equal(quicar(1200, op).y, 0)
  assert.equal(quicar(9999, op).y, 0)
})

test('arremesso: contínuo, quatro quiques no chão, desacelera e para em zero', () => {
  let antes = arremessar(0), batidas = 0, passo = Infinity
  assert.equal(antes.lado, 1); assert.equal(antes.giro, 1)
  for (let t = 2; t <= DADO_PARA; t += 2) {
    const a = arremessar(t)
    assert.ok(a.y >= 0 && Math.abs(a.y - antes.y) < .06 && Math.abs(a.lado - antes.lado) < .01, `contínuo em ${t}`)
    assert.ok(antes.giro - a.giro >= 0 && antes.giro - a.giro <= passo + 1e-9, 'o giro só perde velocidade')
    if (a.forca !== antes.forca) batidas++
    passo = antes.giro - a.giro; antes = a
  }
  assert.ok(batidas >= 4)
  const fim = arremessar(DADO_PARA)
  assert.ok(fim.y === 0 && fim.lado === 0 && fim.giro === 0)
})

test('amassar: achata na batida, estica na volta e termina inteiro', () => {
  const na = amassado({ forca: 1, desde: 0 })
  assert.ok(na.y < .8 && na.lado > 1.1)
  assert.ok(amassado({ forca: 1, desde: 140 }).y > 1, 'estica')
  assert.ok(Math.abs(amassado({ forca: 1, desde: 900 }).y - 1) < 1e-3)
  assert.equal(amassado({ forca: 0, desde: 0 }).y, 1)
})

test('moedas: acima do chão, somem antes do fim do efeito, ganho e perda diferentes', () => {
  const fim = NUMEROS.segundos.efeito * 1000
  for (const ganho of [true, false]) for (let i = 0; i < 10; i++) {
    for (let t = 0; t <= fim; t += 20) {
      const m = moeda(i, 10, t, ganho)
      assert.ok(m.y >= 0 && m.escala >= 0 && m.escala <= 1)
      assert.deepEqual(m, moeda(i, 10, t, ganho), 'sempre igual no mesmo instante')
    }
    assert.equal(moeda(i, 10, fim, ganho).escala, 0)
  }
  const raio = (t, ganho) => { const m = moeda(0, 1, t, ganho); return Math.hypot(m.x, m.z) }
  assert.ok(raio(1200, false) > raio(100, false) + .5, 'na perda elas se afastam')
  assert.ok(Math.abs(raio(1200, true) - raio(100, true)) < 1e-9)
})

test('palmeiras: tranco balança só as de perto, assenta e aguenta quadro travado', () => {
  const b = criarBalanco([{ x: 0, z: 0 }, { x: 30, z: 0 }]), c = criarBalanco([{ x: 0, z: 0 }, { x: 30, z: 0 }])
  b.empurrar(-1, 0)
  let maior = 0, tempo = 0
  for (let i = 0; i < 600; i++) {
    const dt = i % 50 ? 16 : 1000; tempo += dt / 1000
    const [p, q] = b.atualizar(tempo, dt), [r, s] = c.atualizar(tempo, dt)
    maior = Math.max(maior, p.lado - r.lado)
    assert.equal(q.lado, s.lado)
    assert.ok(Math.abs(p.lado) < .5 && Math.abs(p.frente) < .5)
    if (i === 599) assert.ok(Math.abs(p.lado - r.lado) < 1e-3)
  }
  assert.ok(maior > .05, `tranco visível (${maior})`)
})
