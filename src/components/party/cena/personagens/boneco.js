import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { definirEconomia, economia } from '../../../kart/cena/escultura.js'
import { juntar } from '../../../kart/cena/geo.js'
import { materialVivo } from '../../../kart/cena/material.js'
import { ELENCO, personagemPorId } from './elenco.js'
import { J, JUNTAS, ORDEM } from './esqueleto.js'
import { pecasDe } from './moldes.js'
import { CAMPOS, andar, comemorar, misturar, mola, neutra, parado, piscar, rumoDe, saltar, somar, suave, triste, virar } from './poses.js'

// Um personagem = uma SkinnedMesh = uma chamada de desenho (mais uma na sombra).

// Esculpir custa tempo: a geometria de cada personagem é feita uma vez e dividida entre os bonecos.
const guardadas = new Map() // id → { geo, usos }

function pesar(geo, osso) {
  const p = geo.attributes.position, n = p.count, indice = new Uint16Array(n * 4), peso = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const [a, b, k] = typeof osso === 'function' ? osso(p.getX(i), p.getY(i), p.getZ(i)) : [osso, osso, 0]
    indice[i * 4] = J[a]; indice[i * 4 + 1] = J[b]
    peso[i * 4] = 1 - k; peso[i * 4 + 1] = k
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(indice, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4))
  return geo
}

// Rosto e anel não mudam a sombra: vão para o fim do índice e a passada da sombra para antes deles.
const SEM_SOMBRA = new Set(['anel', 'olhos', 'pupilas', 'fecha', 'sobrE', 'sobrD', 'sorriso', 'aberta', 'triste'])
const indices = (g) => (g.index ?? g.attributes.position).count

// Mesa cheia ou mapa grande: malha mais leve. 1 = cheia. Vale para os bonecos criados daí em diante.
let leveza = 1
export const definirLeveza = v => { leveza = v }
export const levezaPara = (jogadores, mapaGrande = false) => Math.max(jogadores > 6 ? 1.75 : jogadores > 4 ? 1.5 : 1, mapaGrande ? 1.4 : 1)

export function geoBoneco(id, leve = 1) {
  const antes = economia // global do kart: usa o detalhe pedido e devolve como estava
  definirEconomia(leve)
  try {
    const pecas = pecasDe(id), leve = ([osso]) => SEM_SOMBRA.has(osso)
    const pesadas = (lista) => lista.flatMap(([osso, ...geos]) => geos.flat(Infinity).filter(Boolean).map((g) => pesar(g, osso)))
    const comSombra = pesadas(pecas.filter((p) => !leve(p))), sombra = comSombra.reduce((n, g) => n + indices(g), 0)
    const solta = juntar([...comSombra, ...pesadas(pecas.filter(leve))])
    const geo = mergeVertices(solta) // vértices divididos: bem menos conta de esqueleto na GPU da TV
    geo.userData.sombra = sombra
    solta.dispose()
    return geo
  } finally { definirEconomia(antes) }
}
function pegarGeo(chave, id, leve) {
  if (!guardadas.has(chave)) guardadas.set(chave, { geo: geoBoneco(id, leve), usos: 0 })
  const g = guardadas.get(chave)
  g.usos++
  return g.geo
}

// materialVivo só tinge com cor por instância; aqui a cor do jogador entra por uniforme, sem mexer no material do kart.
export function materialBoneco(cores) {
  const m = materialVivo('#ffe2c2', 0.55), original = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    original(s, r)
    Object.assign(s.uniforms, cores)
    s.vertexShader = s.vertexShader
      .replace('attribute vec3 mat;', 'attribute vec3 mat; uniform vec3 uCor, uAcento;')
      .replace('vMat = mat; vAlt = position.y;', 'vColor.rgb *= mat.z > 2.5 ? uCor : mat.z > 1. ? mix(uCor, uAcento, mat.z - 1.) : mix(vec3(1.), uCor, mat.z);\nvMat = mat; vAlt = mat.z > 2.5 ? 1. : position.y + .12;')
  }
  m.customProgramCacheKey = () => 'boneco-party'
  return m
}

// Juntas que cada personagem coloca onde precisa: cabelo, ponta do cabelo e acessório
const PROPRIAS = ['solto', 'solto2', 'pende']
function montarOssos(quem) {
  const propria = (j) => (PROPRIAS.includes(j.nome) ? quem[j.nome] : null), pivo = (j) => propria(j)?.p ?? j.p, ossos = JUNTAS.map(() => new THREE.Bone())
  const descanso = JUNTAS.map((j, i) => {
    const pai = propria(j)?.pai ?? j.pai, a = pivo(j), b = pai ? pivo(JUNTAS[J[pai]]) : [0, 0, 0], osso = ossos[i]
    osso.name = j.nome
    osso.rotation.order = ORDEM
    osso.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    if (pai) ossos[J[pai]].add(osso)
    return osso.position.clone()
  })
  return { ossos, descanso }
}

const TROCA = { parado: 0.22, andar: 0.12, saltar: 0.06, comemorar: 0.16, triste: 0.35 } // segundos de transição para cada ação
const BRANCO = new THREE.Color('#ffffff')

/**
 * criarBoneco('canela', { cor: '#ef4444' }) → { grupo, malha, atualizar, colocar, definirCor, dispose }
 * O chamador é dono de grupo.scale e de grupo.visible.
 */
export function criarBoneco(id, { cor = '#ef4444', escala = 1, semente, leve = leveza } = {}) {
  const quem = personagemPorId(id), tamanho = quem.escala * escala, seed = semente ?? ELENCO.indexOf(quem) + 1
  const cores = { uCor: { value: new THREE.Color() }, uAcento: { value: new THREE.Color() } }
  const definirCor = (c) => { cores.uCor.value.set(c); cores.uAcento.value.set(c).lerp(BRANCO, 0.62) }
  definirCor(cor)

  const chave = `${quem.id}|${leve}`
  const { ossos, descanso } = montarOssos(quem)
  const malha = new THREE.SkinnedMesh(pegarGeo(chave, quem.id, leve), materialBoneco(cores)), grupo = new THREE.Group()
  malha.add(ossos[J.raiz])
  malha.updateMatrixWorld(true)
  malha.bind(new THREE.Skeleton(ossos))
  malha.castShadow = malha.receiveShadow = true
  malha.onBeforeShadow = () => malha.geometry.setDrawRange(0, malha.geometry.userData.sombra)
  malha.onAfterShadow = () => malha.geometry.setDrawRange(0, Infinity)
  malha.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 2.6) // cobre pulo e braços abertos
  malha.scale.setScalar(tamanho)
  malha.name = quem.id
  grupo.add(malha)

  const pose = neutra(), alvo = neutra(), de = neutra(), balanco = Array.from({ length: 6 }, () => ({ v: 0, d: 0 }))
  let acao = null, desde = 0, mescla = 1, tempo = seed * 3.7, distancia = 0, rumo = 0, posto = false, alturaAntes = 0, velocidade = 0, solto = false

  function aplicar() {
    for (let i = 0; i < ossos.length; i++) {
      const b = i * CAMPOS, o = ossos[i], d = descanso[i]
      o.rotation.set(pose[b], pose[b + 1], pose[b + 2])
      o.position.set(d.x + pose[b + 3], d.y + pose[b + 4], d.z + pose[b + 5])
      o.scale.set(pose[b + 6], pose[b + 7], pose[b + 8])
    }
  }
  function calcular(nome, k, altura) {
    const t = tempo - desde
    if (nome === 'saltar') return saltar(alvo, k, altura / tamanho)
    if (nome === 'comemorar') return comemorar(alvo, t, quem.comemora)
    if (nome === 'triste') return triste(alvo, t)
    if (nome === 'andar') piscar(andar(alvo, distancia), tempo, seed)
    else parado(alvo, tempo, seed, quem.parado)
    return quem.jeito && !(quem.parado && nome === 'parado') ? somar(alvo, quem.jeito) : alvo
  }

  const boneco = {
    id: quem.id, grupo, malha, definirCor,
    get rumo() { return rumo },
    // Põe no lugar sem andar até lá (início, teleporte, partida retomada).
    colocar(x, y, z, r = rumo) {
      grupo.position.set(x, y, z)
      grupo.rotation.y = rumo = r
      posto = true
    },
    /**
     * dt em ms, como no resto da cena. Mover por x, y, z (chão); a altura do pulo é da pose.
     * acao: 'parado' | 'andar' | 'saltar' | 'comemorar' | 'triste'; sem ela, anda se estiver se movendo.
     * k: progresso do pulo, 0 a 1 (x e z devem usar avancoSalto(k)). rumo: para onde olhar; sem ele, segue o movimento.
     */
    atualizar({ x = grupo.position.x, y = grupo.position.y, z = grupo.position.z, acao: pedida, k = 0, rumo: olhar, altura = 1.1 } = {}, dt = 16) {
      const s = Math.min(0.1, Math.max(0, dt / 1000))
      if (!posto) boneco.colocar(x, y, z, olhar ?? 0)
      const dx = x - grupo.position.x, dz = z - grupo.position.z, passo = Math.hypot(dx, dz)
      grupo.position.set(x, y, z)
      tempo += s
      distancia += passo / tamanho
      if (s > 0) velocidade += (passo / s - velocidade) * (1 - Math.exp(-s * 18))
      const nova = pedida ?? (velocidade > (acao === 'andar' ? 0.12 : 0.3) ? 'andar' : 'parado')
      if (nova !== acao) { de.set(pose); mescla = acao ? 0 : 1; desde = tempo; acao = nova }
      const direcao = olhar ?? (passo > 1e-4 ? rumoDe(dx, dz) : null), rumoAntes = rumo
      if (direcao !== null) grupo.rotation.y = rumo = virar(rumo, direcao, s, acao === 'saltar' ? 20 : 13)

      calcular(acao, k, altura)
      mescla = Math.min(1, mescla + s / TROCA[acao])
      misturar(pose, de, alvo, suave(mescla))

      // continuação do movimento: cabelo, rede, tambor e chapéu chegam depois do corpo
      const alto = pose[J.corpo * CAMPOS + 4], sobe = s > 0 && solto ? (alto - alturaAntes) / s : 0, i = J.solto * CAMPOS
      const gira = s > 0 ? Math.atan2(Math.sin(rumo - rumoAntes), Math.cos(rumo - rumoAntes)) / s : 0
      alturaAntes = alto; solto = true
      const inclina = pose[J.tronco * CAMPOS] * 0.5, preso = (v, a, b) => Math.max(a, Math.min(b, v))
      const frente = velocidade * 0.05 - sobe * 0.11 - inclina, lado = gira * 0.05 - pose[J.tronco * CAMPOS + 2] * 1.6, j = J.solto2 * CAMPOS, p = J.pende * CAMPOS
      const solta = quem.solto.leve ?? 1 // topete e turbante balançam menos que trança
      pose[i] = mola(balanco[0], preso(frente, -0.5, 0.7) * solta, s)
      pose[i + 2] = mola(balanco[1], preso(lado, -0.5, 0.5) * solta, s)
      if (quem.solto2) {
        pose[j] = mola(balanco[2], pose[i] * 1.15, s, 70, 7)
        pose[j + 2] = mola(balanco[3], pose[i + 2] * 1.15, s, 70, 7)
      }
      if (quem.pende) {
        const leve = quem.pende.leve ?? 1
        pose[p] += mola(balanco[4], preso(frente, -0.45, 0.45) * leve, s, 95, 6)
        pose[p + 2] += mola(balanco[5], preso(lado - pose[J.quadril * CAMPOS + 3] * 3, -0.45, 0.45) * leve, s, 95, 6)
      }
      aplicar()
      // o anel encolhe um pouco enquanto o boneco está no alto
      ossos[J.anel].scale.setScalar(1 - Math.min(0.3, alto * 0.22))
    },
    dispose() {
      if (!malha.parent) return
      grupo.removeFromParent()
      grupo.remove(malha)
      malha.skeleton.dispose()
      malha.material.dispose()
      const g = guardadas.get(chave)
      if (--g.usos === 0) { g.geo.dispose(); guardadas.delete(chave) }
    },
  }
  boneco.atualizar({}, 0)
  posto = false
  return boneco
}
