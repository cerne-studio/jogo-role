import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { acaso, amassado, arremessar, DADO_PARA } from './fisica.js'

// O dado do motor, em 3D: sai da mão de quem joga, quica num pandeiro e para mostrando ev.valor para a câmera. O motor já decidiu.
const TAMANHO = 1.25
const RAIO_PANDEIRO = 1.45
const TOPO = .72 // pele do pandeiro
const VOLTAS = 26 // rad de giro no arremesso (mais de 4 voltas)
const DURACAO_EVENTO = 3000, SOME = 180

// Face de cada valor: normal e "para cima" no próprio dado. Lados opostos somam 7.
export const FACES = {
  1: { n: [0, 1, 0], c: [0, 0, -1] }, 6: { n: [0, -1, 0], c: [0, 0, 1] },
  2: { n: [0, 0, 1], c: [0, 1, 0] }, 5: { n: [0, 0, -1], c: [0, 1, 0] },
  3: { n: [1, 0, 0], c: [0, 1, 0] }, 4: { n: [-1, 0, 0], c: [0, 1, 0] },
}
const q = .26
const PINTAS = {
  1: [[0, 0]], 2: [[-q, q], [q, -q]], 3: [[-q, q], [0, 0], [q, -q]], 4: [[-q, q], [q, q], [-q, -q], [q, -q]],
  5: [[-q, q], [q, q], [0, 0], [-q, -q], [q, -q]], 6: [[-q, q], [q, q], [-q, 0], [q, 0], [-q, -q], [q, -q]],
}

const v = a => new THREE.Vector3(...a)
function pintar(geo, cor) {
  const c = new THREE.Color(cor), n = geo.attributes.position.count, cores = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(cores, i * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  geo.deleteAttribute('uv')
  return geo.index ? geo.toNonIndexed() : geo
}

// Cada pinta é um disco de verdade, colado na face (sem textura).
export function pintasDo(valor) {
  const { n, c } = FACES[valor], normal = v(n), cima = v(c), lado = cima.clone().cross(normal)
  return PINTAS[valor].map(([x, y]) => normal.clone().multiplyScalar(.5).addScaledVector(lado, x).addScaledVector(cima, y))
}

function geometriaDado() {
  const partes = [pintar(new RoundedBoxGeometry(1, 1, 1, 3, .13), '#fffaf0')]
  for (let valor = 1; valor <= 6; valor++) {
    const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(FACES[valor].n))
    for (const p of pintasDo(valor)) partes.push(pintar(new THREE.CylinderGeometry(valor === 1 ? .17 : .105, valor === 1 ? .17 : .105, .03, 18).applyQuaternion(giro).translate(p.x, p.y, p.z), valor === 1 ? '#e11d48' : '#1e293b'))
  }
  return mergeGeometries(partes)
}

function geometriaPandeiro() {
  const partes = [
    pintar(new THREE.CylinderGeometry(RAIO_PANDEIRO, RAIO_PANDEIRO, TOPO - .06, 36).translate(0, (TOPO - .06) / 2, 0), '#c2410c'),
    pintar(new THREE.CylinderGeometry(RAIO_PANDEIRO - .1, RAIO_PANDEIRO, .06, 36).translate(0, TOPO - .03, 0), '#fef3c7'),
  ]
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * Math.PI * 2
    for (const y of [.26, .42]) partes.push(pintar(new THREE.CylinderGeometry(.2, .2, .05, 12).translate(Math.cos(a) * RAIO_PANDEIRO, y, Math.sin(a) * RAIO_PANDEIRO), '#fcd34d'))
  }
  return mergeGeometries(partes)
}

// O motor manda só a soma no dado duplo; a divisão é fixa por evento e sempre fecha em ev.valor.
export function valoresDo(ev) {
  if (!ev.duplo) return [ev.valor]
  const min = Math.max(1, ev.valor - 6), max = Math.min(6, ev.valor - 1)
  const a = min + Math.floor(acaso(ev.valor * 7 + ev.inicio * .013) * (max - min + 1))
  return [a, ev.valor - a]
}

// Orientação final: a face do valor olha para a câmera, em pé, um pouco de lado para o cubo ter volume.
export function pose(valor, olhar, torto = .2) {
  const frente = olhar.clone().normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), torto)
  const lado = new THREE.Vector3(0, 1, 0).cross(frente).normalize(), cima = frente.clone().cross(lado)
  const { n, c } = FACES[valor], normal = v(n), alto = v(c)
  const mundo = new THREE.Matrix4().makeBasis(lado, cima, frente)
  const local = new THREE.Matrix4().makeBasis(alto.clone().cross(normal), alto, normal)
  return new THREE.Quaternion().setFromRotationMatrix(mundo.multiply(local.transpose()))
}

export function criarDados() {
  const grupo = new THREE.Group(); grupo.name = 'dados'; grupo.visible = false
  const material = new THREE.MeshLambertMaterial({ vertexColors: true }), geo = geometriaDado()
  const pandeiro = new THREE.Mesh(geometriaPandeiro(), material)
  const dados = [0, 1].map(() => new THREE.Mesh(geo, material))
  for (const m of [pandeiro, ...dados]) { m.castShadow = m.receiveShadow = true; grupo.add(m) }
  const eixo = new THREE.Vector3(), giro = new THREE.Quaternion(), lateral = new THREE.Vector3(), vinda = new THREE.Vector3()

  return {
    grupo, dados,
    // centro: chão do pandeiro; olhar: do dado para a câmera; mao: de onde o dado sai, em relação ao centro
    atualizar(ev, agora, centro, olhar, mao) {
      grupo.visible = ev?.tipo === 'dado'
      if (!grupo.visible) return
      const t = agora - ev.inicio, valores = valoresDo(ev)
      const some = Math.min(1, Math.max(.001, ((ev.fim ?? ev.inicio + DURACAO_EVENTO) - agora) / SOME))
      grupo.position.set(centro.x, 0, centro.z)
      const pele = { y: 1, lado: 1 }
      lateral.set(olhar.z, 0, -olhar.x).normalize()
      if (mao) vinda.set(mao.x, 0, mao.z); else vinda.copy(lateral).multiplyScalar(-2.2)
      dados.forEach((dado, i) => {
        dado.visible = i < valores.length
        if (!dado.visible) return
        const dois = valores.length > 1, tamanho = TAMANHO * (dois ? .85 : 1)
        const queda = arremessar(t - i * 90, DADO_PARA - 90 * (valores.length - 1))
        // rola na direção do arremesso, com um pouco de torto para não parecer uma roda
        eixo.set(-vinda.z, 0, vinda.x).normalize()
        eixo.x += (acaso(ev.inicio + i) - .5) * .7; eixo.y = .35; eixo.z += (acaso(ev.inicio + i + 5) - .5) * .7; eixo.normalize()
        dado.quaternion.copy(giro.setFromAxisAngle(eixo, -queda.giro * (VOLTAS + i * 4))).multiply(pose(valores[i], olhar, dois ? (i ? -.15 : .15) : .2))
        const a = amassado(queda, .22)
        const cresce = Math.min(1, .35 + Math.max(0, t - i * 90) / 200), pulsa = 1 + .08 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - DADO_PARA) / 260)))
        dado.scale.set(tamanho * a.lado, tamanho * a.y, tamanho * a.lado).multiplyScalar(some * cresce * pulsa)
        // o centro fica alto o bastante para nenhum canto furar a pele, em qualquer giro
        dado.position.copy(lateral).multiplyScalar(dois ? (i ? .78 : -.78) : 0).addScaledVector(vinda, queda.lado).setY(TOPO + tamanho * .84 + queda.y)
        const b = amassado(queda, .16)
        pele.y = Math.min(pele.y, b.y)
      })
      pandeiro.scale.set(some, some * pele.y, some)
    },
  }
}
