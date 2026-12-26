import * as THREE from 'three'
import { criarBoneco } from '../cena/personagens/boneco.js'
import { CORES } from '../cena/layout.js'
import { personagemDe } from '../cena/personagens/escolha.js'

const LADO = 224
const respiro = () => new Promise(ok => setTimeout(ok, 30))
const fotos = {}
let fila = Promise.resolve()

// Fotografa o busto de cada assento e guarda para a página toda. Depois disso o placar só usa <img>,
// sem manter outro contexto WebGL vivo ao lado do tabuleiro. Chamar de novo só fotografa quem mudou.
export function retratos(aoSair) {
  fila = fila.then(() => fotografar(aoSair)).catch(() => {})
  return fila
}

async function fotografar(aoSair) {
  const faltam = Object.keys(CORES).map(id => [id, personagemDe(id)]).filter(([id, quem]) => !fotos[`${id}:${quem}`])
  if (!faltam.length) return
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  try {
    r.setSize(LADO, LADO, false); r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping
    const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 20)
    const sol = new THREE.DirectionalLight('#fff1dc', 2.6); sol.position.set(-2, 3, 4)
    cena.add(new THREE.HemisphereLight('#ffffff', '#b9a58c', 2.1), sol)
    const caixa = new THREE.Box3()
    for (const [id, quem] of faltam) {
      await respiro()
      const boneco = criarBoneco(quem, { cor: CORES[id], escala: 1 })
      cena.add(boneco.grupo)
      boneco.atualizar({ x: 0, y: 0, z: 0, acao: 'parado', k: 0, rumo: .22, altura: 0 }, 16)
      cena.updateMatrixWorld(true)
      const topo = caixa.setFromObject(boneco.grupo, true).max.y
      cam.position.set(0, topo - .42, 4.1); cam.lookAt(0, topo - .5, 0)
      r.render(cena, cam)
      fotos[`${id}:${quem}`] = r.domElement.toDataURL('image/png')
      aoSair?.({ ...fotos })
      boneco.dispose(); boneco.grupo.removeFromParent()
    }
  } finally { r.dispose(); r.forceContextLoss() }
}
