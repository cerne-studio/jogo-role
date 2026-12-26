import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { casaDe, tabuleiros } from '../dados/tabuleiros.js'
import { ALTO, CASAS, CORES, ESCALA, RAIO_CASA } from './layout.js'
import { montarBase } from './cenario/base.js'
import { materialContato } from './cenario/chao.js'
import { montarSantos } from './cenario/santos.js'
import { montarBrasil } from './cenario/brasil.js'
import { criarCaminhos } from './caminhos3d.js'
import { criarClima } from './clima3d.js'
import { areaDoEvento, atras, LADO_DADO, ladoDoDado, naVez, olharDaVez, rumoDaCasa } from './camera.js'
import { criarDados } from './dado3d.js'
import { moeda } from './fisica.js'
import { criarBoneco } from './personagens/boneco.js'
import { personagemDe } from './personagens/escolha.js'
import { alturaSalto, avancoSalto, rumoDe } from './personagens/poses.js'

const TIPOS = { largada: '#2b3a5c', moeda: '#ffc21f', item: '#9b4dea', perde: '#ee3a35', evento: '#1f9df0', duelo: '#ff8a1f', loja: '#22b455' }

export function ferramentas() {
  const mats = new Map()
  const mat = cor => mats.get(cor) || mats.set(cor, new THREE.MeshLambertMaterial({ color: cor })).get(cor)
  const malha = (pai, geo, cor, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat(cor)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m }
  return {
    malha,
    caixa: (pai, cor, w, h, d, x, y, z) => malha(pai, new THREE.BoxGeometry(w, h, d), cor, x, y, z),
    cil: (pai, cor, r1, r2, h, x, y, z, lados = 16) => malha(pai, new THREE.CylinderGeometry(r1, r2, h, lados), cor, x, y, z),
    bola: (pai, cor, r, x, y, z) => malha(pai, new THREE.SphereGeometry(r, 14, 10), cor, x, y, z),
  }
}

export function luzes(cena) {
  cena.add(new THREE.HemisphereLight('#ffffff', '#b08850', 1.7))
  const sol = new THREE.DirectionalLight('#fff4d6', 1.6); sol.position.set(8, 20, 12); cena.add(sol)
}

function instancias(cena, geo, material, poses, sombra = true) {
  const m = new THREE.InstancedMesh(geo, material, poses.length)
  poses.forEach((pose, i) => m.setMatrixAt(i, pose))
  m.castShadow = sombra; m.receiveShadow = true; m.computeBoundingSphere(); cena.add(m)
  return m
}

// Casas: disco grande de cor chapada com aro branco grosso, tudo de canto arredondado.
const perfil = pontos => new THREE.LatheGeometry(pontos.map(([x, y]) => new THREE.Vector2(x, y)), 28)
function percurso(cena, lista) {
  const aro = RAIO_CASA + .3, onde = lista.map(casa => new THREE.Matrix4().setPosition(CASAS[casa.id].x, 0, CASAS[casa.id].z))
  const fosco = cor => new THREE.MeshStandardMaterial({ color: cor, roughness: .62 })
  instancias(cena, perfil([[aro, -.05], [aro, .2], [aro - .03, .27], [aro - .1, .31], [RAIO_CASA + .02, .31], [RAIO_CASA - .02, .27]]), fosco('#fffdf6'), onde, false)
  const casas = instancias(cena, perfil([[RAIO_CASA, .24], [RAIO_CASA - .02, .33], [RAIO_CASA - .07, .355], [0, .355]]), fosco('#ffffff'), onde, false)
  const cor = new THREE.Color()
  lista.forEach((casa, i) => casas.setColorAt(i, cor.set(TIPOS[casa.tipo])))
  casas.instanceColor.needsUpdate = true
  const contato = instancias(cena, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), materialContato(.55), onde.map(m => m.clone().multiply(new THREE.Matrix4().makeScale(aro + .55, 1, aro + .55)).setPosition(m.elements[12] + .1, .012, m.elements[14] - .1)), false)
  contato.receiveShadow = false; contato.userData.oclusor = false; contato.renderOrder = 1
}

// Ícones brancos em relevo, deitados na casa: legíveis de cima e nunca tampam quem está parado nela.
const ICONES = {
  moeda: [[[-.12, .4], [.12, .4], [.12, .1], [.4, .1], [.4, -.12], [.12, -.12], [.12, -.4], [-.12, -.4], [-.12, -.12], [-.4, -.12], [-.4, .1], [-.12, .1]]],
  item: [[[-.56, .16], [.56, .16], [.56, .38], [-.56, .38]], [[-.48, -.56], [-.07, -.56], [-.07, .08], [-.48, .08]], [[.07, -.56], [.48, -.56], [.48, .08], [.07, .08]], [[0, .42], [-.36, .72], [-.42, .46]], [[0, .42], [.42, .46], [.36, .72]]],
  perde: [[[-.2, .66], [.2, .66], [.2, .02], [.56, .02], [0, -.66], [-.56, .02], [-.2, .02]]],
  evento: [[[.12, .72], [-.5, -.1], [-.08, -.1], [-.16, -.72], [.5, .16], [.08, .16]]],
  duelo: [-1, 1].flatMap(s => [[[-.09, -.3], [.09, -.3], [.09, .62], [0, .78], [-.09, .62]], [[-.26, -.42], [.26, -.42], [.26, -.3], [-.26, -.3]], [[-.07, -.66], [.07, -.66], [.07, -.42], [-.07, -.42]]]
    .map(forma => forma.map(([x, y]) => [(x * Math.cos(s * .72) - y * Math.sin(s * .72)), x * Math.sin(s * .72) + y * Math.cos(s * .72)]))),
  loja: [[[-.5, -.62], [.5, -.62], [.42, .24], [-.42, .24]], [[-.28, .3], [-.18, .3], [-.18, .5], [.18, .5], [.18, .3], [.28, .3], [.28, .62], [-.28, .62]]],
  largada: [[[-.5, -.66], [-.36, -.66], [-.36, .7], [-.5, .7]], [[-.3, .66], [0, .66], [0, .36], [-.3, .36]], [[0, .36], [.3, .36], [.3, .06], [0, .06]], [[.3, .66], [.6, .66], [.6, .36], [.3, .36]], [[-.3, .06], [0, .06], [0, -.2], [-.3, -.2]], [[.3, .06], [.6, .06], [.6, -.2], [.3, -.2]]],
}
function marcadores(cena, lista) {
  const relevo = { depth: .05, bevelEnabled: false }
  const geos = Object.fromEntries(Object.entries(ICONES).map(([tipo, formas]) => {
    const partes = formas.map(pontos => new THREE.ExtrudeGeometry(new THREE.Shape(pontos.map(p => new THREE.Vector2(...p))), relevo))
    if (tipo === 'moeda') partes.push(new THREE.ExtrudeGeometry(aneis(.74, .56), { ...relevo, curveSegments: 14 }))
    return [tipo, mergeGeometries(partes).rotateX(-Math.PI / 2)]
  }))
  const icones = new THREE.Mesh(mergeGeometries(lista.map(({ id, tipo }) => geos[tipo].clone().translate(CASAS[id].x, .35, CASAS[id].z))),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6 }))
  icones.name = 'icones'; icones.receiveShadow = true; icones.userData.oclusor = false; cena.add(icones)

  // Moedinhas girando na beira das casas de moeda.
  const onde = lista.filter(casa => casa.tipo === 'moeda').map(casa => CASAS[casa.id]), m = new THREE.Matrix4()
  const giram = instancias(cena, new THREE.CylinderGeometry(.26, .26, .08, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffc928', roughness: .32, metalness: .35 }), onde.map(() => m), false)
  giram.userData.oclusor = false; giram.frustumCulled = false
  return tempo => {
    onde.forEach(({ x, z }, i) => giram.setMatrixAt(i, m.makeRotationY(tempo * 2.4 + i).setPosition(x + 1.02, .82 + .08 * Math.sin(tempo * 2 + i), z - .8)))
    giram.instanceMatrix.needsUpdate = true
  }
}
function aneis(fora, dentro) {
  const forma = new THREE.Shape().absarc(0, 0, fora, 0, Math.PI * 2)
  forma.holes.push(new THREE.Path().absarc(0, 0, dentro, 0, Math.PI * 2, true))
  return forma
}

function criarTaca() {
  const corpo = [[0, -.14], [.62, -.14], [.62, .06], [.5, .12], [.44, .3], [.2, .4], [.13, .6], [.13, .78], [.24, .92], [.56, 1.1], [.78, 1.45], [.84, 1.86], [.9, 1.9], [.84, 1.94], [.74, 1.86], [.6, 1.4], [0, 1.12]]
  const geo = mergeGeometries([
    new THREE.LatheGeometry(corpo.map(p => new THREE.Vector2(...p)), 28),
    ...[-1, 1].map(s => new THREE.TorusGeometry(.34, .085, 8, 18, Math.PI * 1.3).rotateZ(-Math.PI * .65).scale(s, 1, s).translate(s * .82, 1.46, 0)),
  ])
  const taca = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffc21a', emissive: '#6b4300', emissiveIntensity: .5, roughness: .26, metalness: .45 }))
  taca.castShadow = taca.receiveShadow = true
  return taca
}

const CHAO = .36 // topo das casas
const MOEDAS = 10 // no máximo, por evento
const COM_NUMERO = ['passo', 'moedas', 'trofeuComprado'] // o número grande (tela/Ganhos) ocupa o lugar da seta
const PERTO = 3 // acima disso ninguém anda: aparece direto no lugar (partida nova ou retomada)
const PAUSA_MONTAGEM = 250 // ms entre um personagem e outro: esculpir trava o quadro

// Vaga de quem divide a casa: lado a lado na câmera da TV. Sozinho, fica à esquerda do ícone.
export function vaga(casa, i, n) {
  const p = CASAS[casa]
  if (n < 2) return { x: p.x - .45, z: p.z }
  const r = [.9, 1.04, 1.14, 1.3, 1.45, 1.6, 1.75][n - 2], g = i / n * Math.PI * 2 + ([0, Math.PI / 2, Math.atan(.5)][n - 2] ?? .3)
  return { x: p.x + Math.cos(g) * r, z: p.z + Math.sin(g) * r }
}

// Casa cheia (5 a 8): quem está na vez fica na frente, do lado da câmera, e os outros num arco atrás.
export function vagaNaRoda(casa, i, n) {
  const p = CASAS[casa], r = rumoDaCasa(casa), frente = Math.atan2(-Math.cos(r), -Math.sin(r))
  const a = i ? frente + Math.PI + ((i - 1) / (n - 2) - .5) * 3.9 : frente, d = i ? 1.75 : 1.5
  return { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }
}

const DESCANSO = { j1: .3, j2: -.25, j3: .2, j4: -.35, j5: .15, j6: -.2, j7: .28, j8: -.15 } // rumo de quem espera, um pouco diferente em cada um
const PERDAS = ['casa', 'mare', 'maoLeve'] // gastar em loja, troféu ou aposta não entristece
export function reacao(id, { evento: ev, vencedores }) {
  if (vencedores?.includes(id)) return 'comemorar'
  if (!ev) return null
  if (ev.tipo === 'fim') return ev.vencedores?.includes(id) ? 'comemorar' : null
  if (ev.tipo === 'duelo') return !ev.vencedor ? null : ev.vencedor === id ? 'comemorar' : ev.jogador === id || ev.rival === id ? 'triste' : null
  if (ev.jogador !== id) return null
  if (ev.tipo === 'trofeuComprado' || ev.tipo === 'bonus') return 'comemorar'
  if (ev.tipo === 'semMoedas') return 'triste'
  if (ev.tipo !== 'moedas') return null
  if (ev.delta > 0) return ['minigame', 'duelo'].includes(ev.motivo) ? 'comemorar' : null
  return ev.delta < 0 && PERDAS.includes(ev.motivo) ? 'triste' : null
}

// Moedas que chovem (ganho) ou espirram (perda). Uma malha só; some fora do evento.
function criarMoedas() {
  const malha = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .3, .1, 16).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#fbbf24', emissive: '#4a3000' }), MOEDAS)
  malha.name = 'moedas'; malha.castShadow = true; malha.frustumCulled = false; malha.visible = false
  const peca = new THREE.Object3D()
  return {
    malha,
    atualizar(ev, agora, pos) {
      malha.visible = ev?.tipo === 'moedas' && !!ev.delta && !!pos
      if (!malha.visible) return
      const n = malha.count = Math.min(MOEDAS, Math.abs(ev.delta))
      for (let i = 0; i < n; i++) {
        const m = moeda(i, n, agora - ev.inicio, ev.delta > 0)
        peca.position.set(pos.x + m.x, CHAO + .3 + m.y, pos.z + m.z); peca.rotation.y = m.giro; peca.scale.setScalar(m.escala)
        peca.updateMatrix(); malha.setMatrixAt(i, peca.matrix)
      }
      malha.instanceMatrix.needsUpdate = true
    },
  }
}

export function montarTabuleiro(mapa = 'santos') {
  const cena = new THREE.Scene(), f = ferramentas()
  const lista = tabuleiros[mapa].casas, brasil = mapa === 'brasil'
  const baseCenario = montarBase(cena, mapa)
  const cenario = brasil ? montarBrasil(cena) : montarSantos(cena)
  percurso(cena, lista)
  const girarMoedas = marcadores(cena, lista), caminhos = criarCaminhos(), clima = criarClima()
  cena.add(caminhos.grupo, clima.malha)

  const taca = criarTaca(); cena.add(taca)
  const feixe = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.05, 3.4, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide }))
  feixe.position.y = 2.6; feixe.userData.oclusor = false; cena.add(feixe)
  const contatoGeo = new THREE.PlaneGeometry(2.2, 2).rotateX(-Math.PI / 2), contatoMat = materialContato(.75)
  const peoes = Object.fromEntries(Object.entries(CORES).map(([id, cor], i) => {
    // Peão simples até o personagem ficar pronto; a mancha escura é a sombra de contato.
    const provisorio = new THREE.Group()
    f.cil(provisorio, cor, .22, .6, 1.3, 0, .65, 0); f.bola(provisorio, cor, .46, 0, 1.6, 0)
    const disco = new THREE.Mesh(contatoGeo, contatoMat); disco.renderOrder = 2; disco.userData.oclusor = false; cena.add(disco)
    cena.add(provisorio)
    return [id, { cor, quem: personagemDe(id), provisorio, disco, boneco: null, falhou: false, pos: new THREE.Vector3(), posto: false, salto: null, humor: null, resta: 0 }]
  }))
  // gota apontando para quem joga
  const seta = new THREE.Mesh(new THREE.LatheGeometry([[0, -.5], [.1, -.4], [.36, .06], [.4, .22], [.34, .4], [.18, .5], [0, .53]].map(p => new THREE.Vector2(...p)), 20),
    new THREE.MeshStandardMaterial({ color: '#ffd23c', emissive: '#a35a00', emissiveIntensity: .45, roughness: .4 }))
  seta.userData.oclusor = false; cena.add(seta)
  const dados = criarDados(), moedas = criarMoedas(), centro = new THREE.Vector3(), olhar = new THREE.Vector3(), mao = new THREE.Vector3()
  cena.add(dados.grupo, moedas.malha)
  let espera = PAUSA_MONTAGEM, recemMontado = false

  // Um personagem por vez e nunca no meio de um pulo: o tabuleiro aparece antes e não fica segundos parado.
  function montarProximo(vista, dt) {
    if (recemMontado) { recemMontado = false; return } // este dt é o tempo da montagem, não pausa
    espera -= dt
    if (espera > 0 || vista.salto) return
    const peao = Object.values(peoes).find(p => p.posto && !p.boneco && !p.falhou)
    if (!peao) return
    espera = PAUSA_MONTAGEM; recemMontado = true
    try {
      peao.boneco = criarBoneco(peao.quem, { cor: peao.cor, escala: ESCALA })
      peao.boneco.colocar(peao.pos.x, CHAO, peao.pos.z, 0)
      cena.add(peao.boneco.grupo)
      peao.provisorio.visible = false
    } catch (erro) {
      peao.falhou = true // segue com o peão simples
      console.error('personagem não montou', peao.quem, erro)
    }
  }

  // Trocou de personagem no lobby: sai o boneco antigo e o novo entra pela mesma fila.
  function conferirElenco() {
    for (const [id, peao] of Object.entries(peoes)) if (peao.quem !== personagemDe(id)) {
      peao.quem = personagemDe(id); peao.falhou = false
      if (peao.boneco) { peao.boneco.dispose(); peao.boneco.grupo.removeFromParent(); peao.boneco = null }
    }
  }

  // direto: sem caminhar até lá. y é sempre o chão; a altura do pulo é da pose (ou do peão provisório).
  function mover(peao, x, z, dt, { direto = false, escala = 1, k = 0, ...pose } = {}) {
    const { boneco, provisorio, disco, pos } = peao
    pos.set(x, CHAO, z)
    disco.visible = true; disco.position.set(x, CHAO + .004, z); disco.scale.setScalar(escala)
    if (boneco) {
      if (direto) boneco.colocar(x, CHAO, z)
      boneco.grupo.visible = true; boneco.grupo.scale.setScalar(escala)
      boneco.atualizar({ x, y: CHAO, z, k, ...pose }, dt)
    } else {
      provisorio.visible = true; provisorio.scale.setScalar(escala)
      provisorio.position.set(x, CHAO + (pose.acao === 'saltar' ? alturaSalto(k) : 0), z)
    }
    peao.posto = true
  }

  return {
    cena,
    // vista: { casas: {j: casaId}, salto: {jogador, de, para, k, teleporte}, trofeu, ativo, evento, agora, vencedores }
    atualizar(vista, tempo, dt) {
      conferirElenco(); montarProximo(vista, dt)
      const s = vista.salto, grupos = {}
      // Quem pula já conta na casa de chegada: os outros abrem espaço e ele cai na própria vaga.
      for (const id of Object.keys(peoes)) {
        const casa = s?.jogador === id ? s.para : vista.casas[id]
        if (CASAS[casa]) (grupos[casa] ||= []).push(id)
      }
      for (const [id, peao] of Object.entries(peoes)) {
        const pula = s?.jogador === id, casa = pula ? s.para : vista.casas[id]
        if (!CASAS[casa]) {
          peao.provisorio.visible = peao.disco.visible = peao.posto = false
          if (peao.boneco) peao.boneco.grupo.visible = false
          continue
        }
        if (vista.encenar) { // demonstração: em fila, de frente para a lente
          const { fila: [fx, fz], acao } = vista.encenar
          mover(peao, fx + (Object.keys(peoes).indexOf(id) - 1.5) * 2.75, fz, dt, { direto: true, rumo: 0, acao: acao === 'festa' ? 'comemorar' : 'parado' })
          peao.humor = null; continue
        }
        const grupo = grupos[casa], naFrente = grupo.length > 4 && !s && grupo.includes(vista.ativo)
        const p = naFrente ? vagaNaRoda(casa, id === vista.ativo ? 0 : 1 + grupo.filter(o => o !== vista.ativo).indexOf(id), grupo.length) : vaga(casa, grupo.indexOf(id), grupo.length)
        if (pula) {
          peao.humor = null
          const chave = `${s.de}>${s.para}`
          if (peao.salto?.chave !== chave) {
            const de = vaga(s.de, 0, 1), aqui = peao.posto && Math.hypot(peao.pos.x - de.x, peao.pos.z - de.z) < PERTO
            peao.salto = { chave, x: aqui ? peao.pos.x : de.x, z: aqui ? peao.pos.z : de.z, direto: !aqui }
          }
          const de = peao.salto
          if (s.teleporte) {
            const q = s.k < .5 ? de : p
            mover(peao, q.x, q.z, dt, { direto: true, escala: Math.max(.05, Math.abs(s.k * 2 - 1)), acao: 'parado' })
          } else {
            const u = avancoSalto(s.k)
            mover(peao, de.x + (p.x - de.x) * u, de.z + (p.z - de.z) * u, dt, { direto: de.direto, acao: 'saltar', k: s.k, rumo: rumoDe(p.x - de.x, p.z - de.z) })
            de.direto = false
            if (s.k >= .8 && !de.caiu) { de.caiu = true; cenario.empurrar(p.x, p.z) }
          }
          continue
        }
        peao.salto = null
        const nova = reacao(id, vista)
        if (nova) { peao.humor = nova; peao.resta = 1200 } else if ((peao.resta -= dt) <= 0) peao.humor = null
        const pose = peao.humor ? { acao: peao.humor, rumo: 0 } : vista.evento?.tipo === 'passo' ? {} : { rumo: vista.ativo === id && naVez(vista) ? olharDaVez(casa) : DESCANSO[id] } // parado mostra o rosto para a TV
        if (!peao.posto || Math.hypot(p.x - peao.pos.x, p.z - peao.pos.z) > PERTO) { mover(peao, p.x, p.z, dt, { direto: true, ...pose }); continue }
        const k = Math.min(1, dt / 120)
        mover(peao, peao.pos.x + (p.x - peao.pos.x) * k, peao.pos.z + (p.z - peao.pos.z) * k, dt, pose)
      }
      const alvo = peoes[vista.ativo]
      seta.visible = !!alvo?.posto && !vista.encenar && !COM_NUMERO.includes(vista.evento?.tipo) && vista.decisao !== 'caminho'
      if (seta.visible) seta.position.set(alvo.pos.x, CHAO + ALTO + 1.2 + (s?.jogador === vista.ativo && !s.teleporte ? alturaSalto(s.k) : 0) + Math.sin(tempo * 5) * .2, alvo.pos.z)
      const t = CASAS[vista.trofeu]
      taca.visible = feixe.visible = !!t
      if (t) { taca.position.set(t.x, 4.6 + Math.sin(tempo * 2) * .2, t.z); taca.rotation.y = tempo * 1.8; feixe.position.set(t.x, 2.6, t.z) }
      baseCenario.atualizar(tempo)
      const sorteio = vista.evento?.tipo === 'sorteio' ? vista.evento : null, regiao = casaDe(sorteio?.casa)?.regiao, passou = sorteio ? vista.agora - sorteio.inicio : 0
      cenario.atualizar(tempo, dt, brasil && sorteio?.evento === 'bonde' ? { regiao, k: Math.min(1, passou / 1400) } : null)
      const area = brasil && sorteio?.evento === 'mare' ? areaDoEvento(regiao) : null, sortudo = brasil && sorteio?.evento === 'turistas' && peoes[sorteio.jogador]?.posto ? peoes[sorteio.jogador].pos : null
      clima.atualizar(area ? (regiao === 'sul' ? 'neve' : 'chuva') : sortudo ? 'confete' : null, area ? { x: area[0], z: area[2], raio: 9 } : sortudo ? { x: sortudo.x, z: sortudo.z, raio: 3.2 } : null, passou)
      caminhos.atualizar(vista.casas[vista.ativo], vista.caminho, tempo)
      girarMoedas(tempo)
      const ev = vista.evento, dono = CASAS[vista.casas[ev?.jogador]]
      if (ev?.tipo === 'dado' && dono) {
        const lado = ladoDoDado(vista.casas[ev.jogador]), { az, el } = atras(dono, rumoDaCasa(vista.casas[ev.jogador]), 1)
        centro.set(dono.x + lado.x * LADO_DADO, 0, dono.z + lado.z * LADO_DADO)
        mao.set(-lado.x, 0, -lado.z).multiplyScalar(LADO_DADO - .9)
        olhar.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      }
      dados.atualizar(dono ? ev : null, vista.agora, centro, olhar, mao)
      moedas.atualizar(ev, vista.agora, peoes[ev?.jogador]?.posto ? peoes[ev.jogador].pos : null)
    },
    // Chamar depois da câmera: a taça encolhe quando fica entre a lente e quem joga.
    revelar(olho, id) {
      const p = peoes[id]?.posto && peoes[id].pos
      let k = 1, fio = 1
      if (p) {
        const dx = olho.x - p.x, dz = olho.z - p.z, n = Math.hypot(dx, dz) || 1, tx = taca.position.x - p.x, tz = taca.position.z - p.z
        const longe = Math.min(n, Math.max(0, (tx * dx + tz * dz) / n)), lado = Math.hypot(tx - dx / n * longe, tz - dz / n * longe)
        k = Math.min(1, Math.max(.001, lado - 1.3, 2.6 - longe)) // na própria casa e nas vizinhas da frente ela fica inteira
        fio = Math.min(k, Math.max(.001, (lado - .15) / .3, 1 - longe * 5))
      }
      taca.scale.setScalar(k); feixe.scale.set(fio, 1, fio)
    },
    seguir: baseCenario.seguir,
    posicao: id => (peoes[id]?.posto ? peoes[id].pos : undefined),
    dispose() { baseCenario.dispose?.(); for (const peao of Object.values(peoes)) { peao.boneco?.dispose(); peao.boneco = null } },
  }
}
