import assert from 'node:assert/strict'
import test from 'node:test'
import { CASAS } from './layout.js'
import { montarTabuleiro, reacao, vagaNaRoda } from './tabuleiro3d.js'

const JOGADORES = ['j1', 'j2', 'j3', 'j4']
const todosEm = casa => Object.fromEntries(JOGADORES.map(j => [j, casa]))
const boneco = cena => { const v = []; cena.traverseVisible(o => { if (o.isSkinnedMesh) v.push(o) }); return v }

test('personagens no tabuleiro: montagem aos poucos, vagas, pulo, teleporte, chamadas de desenho e descarte', () => {
  const tab = montarTabuleiro(), { cena } = tab
  let vista = { casas: todosEm('0'), trofeu: '5', salto: null, ativo: 'j1', evento: null }, tempo = 0
  const quadro = (dt = 16) => { tempo += dt / 1000; tab.atualizar(vista, tempo, dt) }

  quadro()
  assert.equal(boneco(cena).length, 0, 'o primeiro quadro sai com os peões simples')
  for (let i = 0, antes = 0; i < 90; i++) {
    quadro(antes && i % 2 ? 1000 : 16) // a montagem trava o quadro e o próximo dt vem enorme
    const agora = boneco(cena).length
    assert.ok(agora - antes <= 1, 'no máximo um personagem por quadro')
    if (agora > antes) {
      quadro(1000)
      assert.equal(boneco(cena).length, agora, 'há uma pausa depois de cada montagem')
    }
    antes = agora
  }
  assert.equal(boneco(cena).length, 4)

  for (const a of JOGADORES) for (const b of JOGADORES) if (a < b) {
    const p = tab.posicao(a), q = tab.posicao(b)
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= .95, `${a} e ${b} não se encostam`)
  }

  let chamadas = 0
  cena.traverseVisible(o => { if (o.isMesh) chamadas += o.castShadow ? 2 : 1 })
  assert.ok(chamadas <= 150, `${chamadas} chamadas de desenho com sombras`)
  for (const evento of [{ tipo: 'dado', jogador: 'j1', valor: 9, duplo: true, inicio: 0, fim: 3000 }, { tipo: 'moedas', jogador: 'j1', delta: 10, motivo: 'minigame', inicio: 0, fim: 3000 }]) {
    vista = { ...vista, evento, agora: 900 }; quadro()
    let n = 0, triangulos = 0
    cena.traverseVisible(o => { if (o.isMesh) { const x = o.castShadow ? 2 : 1; n += x; triangulos += x * (o.geometry.index ?? o.geometry.attributes.position).count / 3 * (o.isInstancedMesh ? o.count : 1) } })
    assert.ok(n <= 150, `${n} chamadas em ${evento.tipo}`)
    assert.ok(triangulos <= 300000, `${triangulos} triângulos em ${evento.tipo}`)
    console.log(`# ${evento.tipo}: ${n} chamadas, ${Math.round(triangulos)} triângulos, com sombras`)
  }
  vista = { ...vista, evento: null }; quadro()
  assert.equal(cena.getObjectByName('dados').visible || cena.getObjectByName('moedas').visible, false)
  console.log(`# ${chamadas} chamadas de desenho com sombras e quatro personagens`)

  const grupo = boneco(cena).find(m => m.name === 'neymar').parent
  const partida = tab.posicao('j1').clone()
  let anterior = partida.clone()
  for (let k = 0; k <= 1; k += .04) {
    vista = { ...vista, salto: { jogador: 'j1', de: '0', para: '1', k, teleporte: false } }
    quadro()
    assert.equal(grupo.position.y, .36, 'a altura do pulo é da pose')
    assert.ok(grupo.position.distanceTo(anterior) < .5, 'sem tranco no pulo')
    anterior = grupo.position.clone()
  }
  assert.ok(Math.hypot(anterior.x - CASAS[1].x, anterior.z - CASAS[1].z) < .5)

  for (let k = 0; k <= 1; k += .1) {
    vista = { ...vista, casas: { ...vista.casas, j1: '1' }, salto: { jogador: 'j1', de: '1', para: '20', k, teleporte: true } }
    quadro()
  }
  vista = { ...vista, casas: { ...vista.casas, j1: '20' }, salto: null }
  const chegada = tab.posicao('j1').clone(), rumo = grupo.rotation.y
  let antes = rumo
  for (let i = 0; i < 90; i++) {
    quadro()
    assert.ok(Math.abs(grupo.rotation.y - antes) < .8, 'vira para a TV sem tranco')
    antes = grupo.rotation.y
  }
  assert.ok(tab.posicao('j1').distanceTo(chegada) < 1e-6, 'não anda depois do teleporte')
  quadro()
  assert.ok(Math.abs(grupo.rotation.y - antes) < .01, 'e para de girar')
  assert.equal(grupo.scale.x, 1)

  tab.dispose()
  assert.equal(boneco(cena).length, 0)
})

test('reações: comemora conquista, fica triste ao perder moedas e ignora gastos', () => {
  const com = (id, evento, vencedores = null) => reacao(id, { evento, vencedores })
  const moedas = (delta, motivo) => com('j1', { tipo: 'moedas', jogador: 'j1', delta, motivo })
  assert.equal(com('j1', { tipo: 'trofeuComprado', jogador: 'j1' }), 'comemorar')
  assert.equal(com('j2', { tipo: 'trofeuComprado', jogador: 'j1' }), null)
  assert.equal(com('j2', null, ['j2']), 'comemorar')
  assert.equal(com('j1', { tipo: 'semMoedas', jogador: 'j1' }), 'triste')
  assert.equal(moedas(-3, 'casa'), 'triste')
  assert.equal(moedas(3, 'casa'), null)
  assert.equal(moedas(5, 'minigame'), 'comemorar')
  for (const gasto of ['loja', 'trofeu', 'duelo']) assert.equal(moedas(-5, gasto), null)
  const duelo = vencedor => ({ tipo: 'duelo', jogador: 'j1', rival: 'j2', aposta: 5, vencedor })
  assert.deepEqual(['j1', 'j2', 'j3'].map(id => com(id, duelo('j2'))), ['triste', 'comemorar', null])
  assert.deepEqual(['j1', 'j2'].map(id => com(id, duelo(null))), [null, null], 'empate não entristece')
})

test('casa cheia: quem joga fica na frente e ninguém divide a vaga', () => {
  for (const casa of Object.keys(CASAS)) for (const n of [5, 8]) {
    const lugares = Array.from({ length: n }, (_, i) => vagaNaRoda(casa, i, n))
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(lugares[i].x - lugares[j].x, lugares[i].z - lugares[j].z) > .9, `${casa}: ${i} e ${j}`)
  }
})
