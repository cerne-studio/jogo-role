import * as THREE from 'three'
import { bola, criarObra, pintar } from '../cena/cenario/pecas.js'
import { criarBoneco } from '../cena/personagens/boneco.js'
import { personagemDe } from '../cena/personagens/escolha.js'
import { CORES, CORES_TIME } from '../cena/layout.js'
import { CONTAGEM_MS } from './base.js'

// O que toda arena divide: luz, céu, elenco, partículas, câmera e relógio.
// A cena só LÊ a simulação; nada aqui decide jogo.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color()

// Instâncias que mudam a cada quadro.
export function bando(pai, geo, mat, n, { sombra = true, recebe = true } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, n)
  im.castShadow = sombra; im.receiveShadow = recebe; im.frustumCulled = false
  for (let i = 0; i < n; i++) im.setColorAt(i, C.set('#ffffff'))
  im.count = 0
  pai.add(im)
  return {
    im, n,
    pose(i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
      im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)))
    },
    cor(i, cor) { im.setColorAt(i, C.set(cor)); im.instanceColor.needsUpdate = true },
    usar(quantos) { im.count = Math.min(n, quantos); im.instanceMatrix.needsUpdate = true },
  }
}

// Várias peças pintadas viram uma geometria só, para repetir em bando.
export function juntar(mat, montar) {
  const obra = criarObra(), grupo = new THREE.Group()
  montar(obra); obra.fechar(grupo, mat)
  return grupo.children[0].geometry
}

function criarParticulas(cena, mat, n = 120) {
  const b = bando(cena, pintar(bola(.13, 0), '#ffffff'), mat, n, { sombra: false, recebe: false })
  let vivas = []
  return {
    soltar(x, y, z, cor, { quantas = 10, forca = 3, sobe = 4, vida = 650 } = {}) {
      for (let i = 0; i < quantas && vivas.length < n; i++) {
        const a = Math.random() * Math.PI * 2, f = forca * (.4 + Math.random() * .6)
        vivas.push({ x, y, z, vx: Math.sin(a) * f, vy: sobe * (.5 + Math.random() * .6), vz: Math.cos(a) * f, idade: 0, vida: vida * (.7 + Math.random() * .5), cor, t: .7 + Math.random() * .8 })
      }
    },
    atualizar(dt) {
      const s = dt / 1000
      vivas = vivas.filter(p => (p.idade += dt) < p.vida)
      vivas.forEach((p, i) => {
        p.vy -= 11 * s; p.x += p.vx * s; p.y = Math.max(.05, p.y + p.vy * s); p.z += p.vz * s
        b.pose(i, p.x, p.y, p.z, p.t * (1 - p.idade / p.vida)); b.cor(i, p.cor)
      })
      b.usar(vivas.length)
    },
    limpar() { vivas = [] },
  }
}

// Em equipe, todo mundo veste a cor do time; no 1 contra todos cada um mantém a sua.
export const corDe = (jogo, id) => { const t = jogo.timeDo?.(id); return t == null || t < 0 || jogo.solo ? CORES[id] : CORES_TIME[t] }

// Um personagem por assento, criado em quadros separados para não travar a entrada.
function criarElenco(cena, escala) {
  const atores = {}
  return {
    trocar(jogo) { for (const [id, a] of Object.entries(atores)) {
      if (a.quem !== personagemDe(id)) { a.boneco.dispose(); a.boneco.grupo.removeFromParent(); delete atores[id]; continue }
      a.posto = false; a.boneco.grupo.visible = jogo.participantes.includes(id); a.boneco.definirCor(corDe(jogo, id))
    } },
    atualizar(jogo, dt, onde) {
      const falta = jogo.participantes.find(id => !atores[id])
      if (falta) atores[falta] = { quem: personagemDe(falta), boneco: criarBoneco(personagemDe(falta), { cor: corDe(jogo, falta), escala }), x: 0, y: 0, z: 0, posto: false }
      const f = 1 - Math.exp(-dt / 40), festa = jogo.fimEm !== null ? naFrente(jogo) : null
      for (const id of jogo.participantes) {
        const a = atores[id]
        if (!a) continue
        const p = onde(id, jogo.bonecos[id])
        if (!a.boneco.grupo.parent) cena.add(a.boneco.grupo)
        if (!a.posto) { a.x = p.x; a.y = p.y ?? 0; a.z = p.z; a.boneco.colocar(a.x, a.y, a.z, p.rumo); a.posto = true }
        a.x += (p.x - a.x) * f; a.y += ((p.y ?? 0) - a.y) * f; a.z += (p.z - a.z) * f
        const vence = festa?.includes(id)
        a.boneco.atualizar({ x: a.x, y: a.y, z: a.z, k: p.k, altura: p.altura, rumo: festa ? 0 : p.rumo, acao: vence ? 'comemorar' : festa && p.acao !== 'triste' ? 'parado' : p.acao }, dt)
        a.boneco.grupo.visible = p.visivel !== false
      }
    },
    em: id => atores[id],
    dispose() { for (const a of Object.values(atores)) a.boneco.dispose() },
  }
}

// Quem lidera agora; em times, a dupla toda.
function naFrente(jogo) {
  const ids = jogo.participantes
  const soma = id => ids.reduce((n, o) => n + (o === id || jogo.parceiros(id, o) ? jogo.scores[o] : 0), 0)
  const melhor = Math.max(...ids.map(soma))
  return ids.filter(id => soma(id) === melhor)
}

function cupula(topo, base) {
  const a = new THREE.Color(topo), b = new THREE.Color(base), c = new THREE.Color()
  const g = new THREE.SphereGeometry(180, 20, 12), p = g.attributes.position, cores = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) c.copy(b).lerp(a, Math.min(1, Math.max(0, p.getY(i) / 90))).toArray(cores, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))
}

/**
 * ceu, horizonte: cores do fundo. sol: { cor, forca, de: [x,y,z], alcance: meia largura da sombra }.
 * olho: direção da câmera a partir da mira. pontos(jogo): o que precisa caber na tela.
 */
export function criarArena({ ceu, horizonte, sol, luz = ['#eef6ff', '#d8b48c', 1.15], escala = 1.1, olho, mira, pontos }) {
  const cena = new THREE.Scene()
  cena.background = new THREE.Color(horizonte)
  cena.fog = new THREE.Fog(horizonte, 60, 170)
  cena.environmentIntensity = .55
  cena.add(cupula(ceu, horizonte), new THREE.HemisphereLight(...luz))
  const s = new THREE.DirectionalLight(sol.cor, sol.forca)
  s.position.set(...sol.de)
  s.castShadow = true
  s.shadow.mapSize.set(2048, 2048)
  s.shadow.bias = -.0006; s.shadow.normalBias = .04; s.shadow.radius = 3
  Object.assign(s.shadow.camera, { left: -sol.alcance, right: sol.alcance, top: sol.alcance, bottom: -sol.alcance, near: 1, far: 90 })
  cena.add(s, s.target)

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })
  const elenco = criarElenco(cena, escala), particulas = criarParticulas(cena, mat)
  const direcao = new THREE.Vector3(...olho).normalize(), alvo = new THREE.Vector3(...mira)
  let chave = '', distancia = 20, atual = null, relogio = 0, visto = -1, parado = 0

  return {
    cena, mat, elenco, particulas,
    // Devolve true quando começa outra partida nesta arena.
    comecar(jogo) {
      if (jogo === atual) return false
      atual = jogo; relogio = visto = jogo.tempo; parado = 0; chave = ''
      elenco.trocar(jogo); particulas.limpar()
      return true
    },
    // Relógio contínuo: a simulação anda a ~30 Hz e a tela a 60. Pausou, congela.
    jogado(jogo, dt) {
      if (jogo.tempo !== visto) { visto = jogo.tempo; parado = 0 } else parado += dt
      if (parado < 90) relogio += dt
      relogio += (jogo.tempo - relogio) * (Math.abs(jogo.tempo - relogio) > 160 ? 1 : .12)
      return Math.max(0, relogio - CONTAGEM_MS)
    },
    enquadrar(cam, jogo) {
      const nova = `${cam.aspect.toFixed(3)}|${jogo.participantes.length}`
      if (nova !== chave) {
        chave = nova
        const lista = pontos(jogo).map(p => new THREE.Vector3(...p))
        const por = d => { cam.position.copy(alvo).addScaledVector(direcao, d); cam.lookAt(alvo); cam.updateMatrixWorld() }
        const cabe = d => { por(d); return lista.every(p => { V.copy(p).project(cam); return V.z < 1 && Math.abs(V.x) < .95 && V.y < .84 && V.y > -.8 }) }
        let a = 6, b = 90
        for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (cabe(m)) b = m; else a = m }
        distancia = b
      }
      cam.position.copy(alvo).addScaledVector(direcao, distancia); cam.lookAt(alvo)
    },
    dispose() {
      elenco.dispose() // antes da varredura: a geometria dos personagens é dividida
      const coisas = new Set([mat])
      cena.traverse(o => {
        if (o.isInstancedMesh) o.dispose()
        if (o.geometry) coisas.add(o.geometry)
        if (o.material) coisas.add(o.material)
      })
      for (const c of coisas) c.dispose()
      s.shadow.map?.dispose()
    },
  }
}

// Água facetada: só as alturas mudam, o sombreamento chapado sai do shader.
export function criarAgua(cena, { cor, x = 0, z = 0, y = -.6, largura = 90, fundo = 90, passos = 30, altura = .13 }) {
  const g = new THREE.PlaneGeometry(largura, fundo, passos, passos).rotateX(-Math.PI / 2).translate(x, y, z), p = g.attributes.position
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: cor, roughness: .35, flatShading: true }))
  m.receiveShadow = true; m.frustumCulled = false; cena.add(m)
  return tempo => {
    for (let i = 0; i < p.count; i++) p.setY(i, y + altura * (Math.sin(p.getX(i) * .8 + tempo * 1.3) + Math.sin(p.getZ(i) * .9 - tempo + p.getX(i) * .35)))
    p.needsUpdate = true
  }
}
