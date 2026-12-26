import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { santos } from '../dados/santos.js'
import { ABERTURA, criarCamera, FOV, plano } from './camera.js'
import { DADO_PARA } from './fisica.js'
import { ALTO, ESCALA, MAPAS } from './layout.js'

const CASAS = MAPAS.santos
import { montarTabuleiro } from './tabuleiro3d.js'

const ASPECTOS = [16 / 9, 4 / 3]
const base = { casas: { j1: '0' }, trofeu: '10', salto: null, ativo: null, evento: null, agora: 0, decisao: null, caminho: null, vencedores: null }
const parado = casa => () => ({ x: CASAS[casa].x - .45, y: .36, z: CASAS[casa].z })

function lente({ olho, mira }, aspecto) {
  const cam = new THREE.PerspectiveCamera(FOV, aspecto, .5, 400)
  cam.position.copy(olho); cam.lookAt(mira.x, mira.y, mira.z); cam.updateMatrixWorld(true)
  return cam
}
const naTela = (cam, x, y, z) => new THREE.Vector3(x, y, z).project(cam)
const assentar = (vista, posicao, aspecto) => criarCamera().atualizar({ vista, posicao, aspecto, dt: 16 })

test('visão geral: circuito inteiro, cabeças e troféu na tela; personagem grande', () => {
  for (const aspecto of ASPECTOS) {
    const cam = lente(assentar(base, () => null, aspecto), aspecto)
    let menor = 1, soma = 0
    for (const { x, z } of Object.values(CASAS)) {
      for (const y of [0, ALTO + .5]) { const p = naTela(cam, x, y, z); assert.ok(Math.abs(p.x) < .96 && p.y < .92 && p.y > -.86, `${x},${z}: ${p.x},${p.y}`) }
      assert.ok(naTela(cam, x, 6, z).y < 1, 'troféu cabe')
      const alto = (naTela(cam, x, .36 + ALTO, z).y - naTela(cam, x, .36, z).y) / 2
      menor = Math.min(menor, alto); soma += alto / 32
    }
    console.log(`aspecto ${aspecto.toFixed(2)}: personagem ${(soma * 100).toFixed(1)}% da altura (menor ${(menor * 100).toFixed(1)}%)`)
    if (aspecto > 1.7) assert.ok(menor > .068 && soma > .082)
  }
})

test('bifurcação mostra os dois ramos', () => {
  for (const aspecto of ASPECTOS) {
    const cam = lente(assentar({ ...base, casas: { j1: '17' }, ativo: 'j1', decisao: 'caminho', caminho: ['18', '21'] }, parado('17'), aspecto), aspecto)
    for (const id of ['17', '18', '19', '20', '21', '22', '23', '24', '25']) for (const y of [0, ALTO + .5]) {
      const p = naTela(cam, CASAS[id].x, y, CASAS[id].z)
      assert.ok(Math.abs(p.x) < .96 && p.y < .85 && p.y > -.65, id)
    }
  }
})

test('planos: vez por trás, geral sem ninguém, cortes curtos para troféu e evento', () => {
  const pede = extra => plano({ vista: { ...base, ...extra }, posicao: parado('0'), aspecto: 16 / 9 })
  assert.equal(pede({}).tipo, 'geral')
  assert.equal(pede({ ativo: 'j1', decisao: 'turno' }).tipo, 'visao', 'escolhendo: mapa aberto')
  assert.equal(pede({ ativo: 'j1', evento: { tipo: 'dado', jogador: 'j1', valor: 3, inicio: 0, fim: 3000 } }).tipo, 'atras', 'jogou: fecha em quem joga')
  assert.equal(pede({ ativo: 'j1', decisao: 'loja' }).tipo, 'frente')
  const troca = { tipo: 'trofeuMudou', jogador: 'j1', casa: '9', inicio: 0, fim: 3000 }
  assert.equal(pede({ ativo: 'j1', evento: troca, agora: 100 }).tipo, 'trofeu')
  assert.equal(pede({ ativo: 'j1', evento: troca, agora: 2500 }).tipo, 'frente')
  for (const evento of ['mare', 'bonde']) assert.equal(pede({ ativo: 'j1', evento: { tipo: 'sorteio', jogador: 'j1', evento, inicio: 0, fim: 3000 }, agora: 100 }).corte, true)
  // atrás mesmo: a câmera fica do lado oposto ao rumo, em toda casa
  for (const { id, saidas } of santos) {
    const p = parado(id)(), c = assentar({ ...base, casas: { j1: id }, ativo: 'j1', evento: { tipo: 'dado', jogador: 'j1', valor: 3, inicio: 0, fim: 3000 } }, parado(id), 16 / 9)
    const rx = saidas.reduce((s, q) => s + CASAS[q].x, 0) / saidas.length - CASAS[id].x, rz = saidas.reduce((s, q) => s + CASAS[q].z, 0) / saidas.length - CASAS[id].z
    assert.ok((c.olho.x - p.x) * rx + (c.olho.z - p.z) * rz < 0, id)
  }
})

test('abertura: sobrevoa sem salto na sala e no começo; partida retomada e jogada não têm', () => {
  const geral = assentar(base, () => null, 16 / 9), anda = (cam, noLobby, n, vista = base) => { const l = []; for (let i = 0; i < n; i++) l.push(cam.atualizar({ vista, noLobby, posicao: parado('0'), aspecto: 16 / 9, dt: 16 })); return l }
  const longe = (a, b) => Math.hypot(a.olho.x - b.olho.x, a.olho.y - b.olho.y, a.olho.z - b.olho.z)
  const cam = criarCamera(), sala = anda(cam, true, Math.ceil(ABERTURA / 16) + 200)
  assert.ok(longe(sala[0], geral) > 15)
  for (let i = 1; i < sala.length; i++) assert.ok(longe(sala[i], sala[i - 1]) < 1, `salto no quadro ${i}`)
  assert.ok(sala.every(q => q.olho.y > 8))
  const vez = { ...base, ativo: 'j1', decisao: 'turno' }
  const inicio = anda(cam, false, 400, vez)
  assert.equal(inicio[0].tipo, 'abertura'); assert.equal(inicio.at(-1).tipo, 'visao')
  const outra = criarCamera(); anda(outra, true, 5)
  assert.equal(anda(outra, false, 1, { ...vez, evento: { tipo: 'dado', jogador: 'j1', valor: 2, inicio: 0, fim: 3000 } })[0].tipo, 'atras')
  assert.equal(anda(criarCamera(), false, 1)[0].tipo, 'geral')
})

test('dado parado: na tela, sem cobrir o jogador nem ficar sob o número e a legenda', () => {
  const t = montarTabuleiro(), v = new THREE.Vector3()
  for (const aspecto of ASPECTOS) for (const { id } of santos) for (const duplo of [false, true]) {
    const vista = { ...base, casas: { j1: id }, ativo: 'j1', evento: { tipo: 'dado', jogador: 'j1', valor: duplo ? 9 : 5, duplo, inicio: 0, fim: 3000 }, agora: DADO_PARA }
    for (let i = 0; i < 2; i++) t.atualizar(vista, 0, 1000)
    t.cena.updateMatrixWorld(true)
    const cam = lente(assentar(vista, t.posicao, aspecto), aspecto), p = t.posicao('j1')
    let esq = 1, dir = -1, cima = -1, baixo = 1
    for (const m of t.cena.getObjectByName('dados').children.slice(1)) if (m.visible) {
      const pontos = m.geometry.attributes.position
      for (let i = 0; i < pontos.count; i += 3) {
        const q = v.fromBufferAttribute(pontos, i).applyMatrix4(m.matrixWorld).project(cam); esq = Math.min(esq, q.x); dir = Math.max(dir, q.x); cima = Math.max(cima, q.y); baixo = Math.min(baixo, q.y)
      }
    }
    const corpo = naTela(cam, p.x, 1.4, p.z)
    // o número do HUD (144 px + 32 de margem) começa em .725 numa TV de 1280 x 720
    assert.ok(dir < (aspecto > 1.7 ? .725 : .9) && esq > -.9 && cima < .8 && baixo > -.72, `casa ${id} ${aspecto.toFixed(2)} ${duplo}: ${[esq, dir, baixo, cima].map(n => n.toFixed(2))}`)
    assert.ok(esq > corpo.x + .1, `casa ${id}: dado sobre o jogador (${esq.toFixed(2)} / ${corpo.x.toFixed(2)})`)
  }
  t.dispose()
})

test('outro jogador, em qualquer casa, não cobre o rosto de quem está na vez', () => {
  const t = montarTabuleiro(), raio = new THREE.Line3(), perto = new THREE.Vector3(), corpo = new THREE.Vector3(), problemas = []
  // corpo do outro em três bolas: cabeça (com cabelo ou turbante), tronco e pernas
  const BOLAS = [[.8, .4], [.5, .2], [.25, .18]]
  for (const aspecto of ASPECTOS) for (const j1 of Object.keys(CASAS)) for (const j2 of Object.keys(CASAS)) {
    const vista = { ...base, casas: { j1, j2 }, ativo: 'j1', evento: { tipo: 'dado', jogador: 'j1', valor: 3, inicio: 0, fim: 3000 } }
    t.atualizar(vista, 0, 1000)
    const a = t.posicao('j1'), b = t.posicao('j2')
    raio.start.copy(assentar(vista, t.posicao, aspecto).olho); raio.end.set(a.x, .36 + ALTO * .8, a.z)
    for (const [h, r] of BOLAS) if (raio.closestPointToPoint(corpo.set(b.x, .36 + ALTO * h, b.z), true, perto).distanceTo(corpo) < r * ESCALA) problemas.push(`${j2} cobre ${j1} em ${aspecto.toFixed(2)}`)
  }
  assert.deepEqual(problemas, [])
  t.dispose()
})

test('nada do cenário encobre o personagem ativo: parado, andando, no ar e na volta inteira', () => {
  const t = montarTabuleiro(), ray = new THREE.Raycaster(), alvo = new THREE.Vector3(), dir = new THREE.Vector3(), problemas = new Set()
  const peoes = new Set()
  const fixos = []
  t.cena.traverse(o => { if (o.isMesh && o.userData.oclusor !== false) fixos.push(o) })
  // tira os próprios peões, discos, seta e moedas: só cenário, ícones, troféu e dado encobrem
  t.atualizar({ ...base, casas: {} }, 0, 0)
  for (const o of fixos) { let v = true; for (let q = o; q; q = q.parent) v &&= q.visible; if (!v) peoes.add(o) }
  const dados = new Set(t.cena.getObjectByName('dados').children)
  const objetos = fixos.filter(o => !peoes.has(o) || dados.has(o))
  const ver = (c, p, y, nome, ativo = 'j1') => {
    t.revelar(c.olho, ativo); t.cena.updateMatrixWorld(true)
    const visiveis = objetos.filter(o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true })
    for (const h of [ALTO * .5, ALTO * .86]) {
      alvo.set(p.x, .36 + y + h, p.z); const olho = new THREE.Vector3().copy(c.olho), d = olho.distanceTo(alvo)
      ray.set(olho, dir.copy(alvo).sub(olho).normalize())
      const hit = ray.intersectObjects(visiveis, false).find(x => x.distance < d - .5)
      if (hit) problemas.add(`${nome} h${h} ${hit.object.name || hit.object.geometry.type}`)
    }
  }
  const BONDE = [Math.PI / 2 / .32, -Math.PI / 2 / .32]
  for (const aspecto of ASPECTOS) for (const tempo of BONDE) for (const { id, saidas } of santos) {
    const casas = { j1: id }
    for (const extra of [{ decisao: 'loja' }, { evento: { tipo: 'dado', jogador: 'j1', valor: 3, inicio: 0, fim: 3000 }, agora: DADO_PARA }, { evento: { tipo: 'moedas', jogador: 'j1', delta: 3, inicio: 0, fim: 3000 }, agora: 500 }, ...(id === '17' ? [{ decisao: 'caminho', caminho: ['18', '21'] }] : [])]) {
      const vista = { ...base, trofeu: id, casas, ativo: 'j1', ...extra }
      t.atualizar(vista, tempo, 1000); t.cena.updateMatrixWorld(true)
      ver(assentar(vista, t.posicao, aspecto), t.posicao('j1'), 0, `casa ${id} ${extra.decisao || extra.evento.tipo}`)
    }
    for (const para of saidas) {
      const vista = { ...base, trofeu: para, casas, ativo: 'j1', evento: { tipo: 'passo', jogador: 'j1', de: id, para, inicio: 0, fim: 600 }, agora: 300, salto: { jogador: 'j1', de: id, para, k: .5 } }
      t.atualizar(vista, tempo, 1000); t.cena.updateMatrixWorld(true)
      ver(assentar(vista, t.posicao, aspecto), t.posicao('j1'), 1.1, `pulo ${id}>${para}`)
    }
  }
  // Visão geral e bifurcação: quem estiver em qualquer casa aparece. Corte do troféu: a taça aparece.
  for (const aspecto of ASPECTOS) for (const { id, podeTrofeu } of santos) {
    const casas = { j1: id }
    for (const extra of [{}, { ativo: 'j1', vencedores: ['j1'] }, ...(id >= '17' && id <= '25' && id.length === 2 ? [{ ativo: 'j1', decisao: 'caminho', caminho: ['18', '21'] }] : [])]) {
      const vista = { ...base, trofeu: id, casas, ...extra }
      t.atualizar(vista, 0, 1000)
      ver(assentar(vista, t.posicao, aspecto), t.posicao('j1'), 0, `${extra.decisao || 'geral'} ${id}`, extra.ativo ?? null)
    }
    if (!podeTrofeu) continue
    const vista = { ...base, trofeu: id, casas, ativo: 'j1', evento: { tipo: 'trofeuMudou', jogador: 'j1', casa: id, inicio: 0, fim: 3000 }, agora: 100 }
    t.atualizar(vista, 0, 1000)
    const cam = assentar(vista, t.posicao, aspecto), q = naTela(lente(cam, aspecto), CASAS[id].x, 6, CASAS[id].z)
    assert.ok(q.y < .9)
    t.revelar(cam.olho, null); t.cena.updateMatrixWorld(true)
    alvo.set(CASAS[id].x, 5.6, CASAS[id].z); const olho = new THREE.Vector3().copy(cam.olho)
    ray.set(olho, dir.copy(alvo).sub(olho).normalize())
    const hit = ray.intersectObjects(objetos.filter(o => !dados.has(o)), false).find(x => x.distance < olho.distanceTo(alvo) - 1.6)
    if (hit) problemas.add(`corte do troféu ${id}`)
  }
  // Volta com a câmera amortecida, pelos dois ramos, a 8 fps (pior caso), descendo da visão geral
  for (const ramo of [0, 1]) for (const trofeu of santos.filter(c => c.podeTrofeu).map(c => c.id)) {
    const cam = criarCamera(); let casa = '0', relogio = 0
    cam.atualizar({ vista: base, posicao: t.posicao, aspecto: 16 / 9, dt: 66 })
    // antes de andar sempre há os 3 s do dado
    const vez = { ...base, casas: { j1: '0' }, ativo: 'j1', evento: { tipo: 'dado', jogador: 'j1', valor: 3, inicio: 0, fim: 3000 } }
    t.atualizar(vez, 0, 0)
    for (let i = 0; i < 45; i++) cam.atualizar({ vista: vez, posicao: t.posicao, aspecto: 16 / 9, dt: 66 })
    for (let n = 0; n < 34; n++) {
      const saidas = santos.find(c => c.id === casa).saidas, para = saidas[ramo] ?? saidas[0]
      for (let k = 0; k < 1; k += .22) {
        relogio += .132
        const vista = { ...base, trofeu, casas: { j1: casa }, ativo: 'j1', evento: { tipo: 'passo', jogador: 'j1', de: casa, para, inicio: 0, fim: 600 }, agora: k * 600, salto: { jogador: 'j1', de: casa, para, k } }
        t.atualizar(vista, relogio, 132); t.cena.updateMatrixWorld(true)
        const c = cam.atualizar({ vista, posicao: t.posicao, aspecto: 16 / 9, dt: 132 }), p = t.posicao('j1')
        ver(c, p, 0, `taça ${trofeu}, volta ${casa}>${para}`)
        const q = naTela(lente(c, 16 / 9), p.x, 1.6, p.z)
        assert.ok(Math.abs(q.x) < .7 && q.y < .75 && q.y > -.6, `fora do quadro em ${casa}>${para}: ${q.x},${q.y}`)
      }
      casa = para
    }
  }
  t.dispose()
  assert.deepEqual([...problemas], [])
})
