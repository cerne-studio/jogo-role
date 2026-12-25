import * as THREE from 'three'
import { CORES } from '../cena/layout.js'
import { criarBoneco } from '../cena/personagens/boneco.js'
import { ELENCO } from '../cena/personagens/elenco.js'

const LADO = 224
const respiro = () => new Promise(ok => setTimeout(ok, 30))
let pedido = null

// Fotografa o busto de cada assento uma vez por página. Depois disso o placar só usa <img>,
// sem manter outro contexto WebGL vivo ao lado do tabuleiro.
export function retratos(aoSair) {
  return pedido ??= fotografar(aoSair).catch(() => ({}))
}

async function fotografar(aoSair) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), fotos = {}
  try {
    r.setSize(LADO, LADO, false); r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping
    const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .1, 20)
    const sol = new THREE.DirectionalLight('#fff1dc', 2.6); sol.position.set(-2, 3, 4)
    cena.add(new THREE.HemisphereLight('#ffffff', '#b9a58c', 2.1), sol)
    const caixa = new THREE.Box3()
    for (const [i, id] of Object.keys(CORES).entries()) {
      await respiro()
      const boneco = criarBoneco(ELENCO[i].id, { cor: CORES[id], escala: 1 })
      cena.add(boneco.grupo)
      boneco.atualizar({ x: 0, y: 0, z: 0, acao: 'parado', k: 0, rumo: .22, altura: 0 }, 16)
      cena.updateMatrixWorld(true)
      const topo = caixa.setFromObject(boneco.grupo, true).max.y
      cam.position.set(0, topo - .42, 4.1); cam.lookAt(0, topo - .5, 0)
      r.render(cena, cam)
      fotos[id] = r.domElement.toDataURL('image/png')
      aoSair?.({ ...fotos })
      boneco.dispose(); boneco.grupo.removeFromParent()
    }
  } finally { r.dispose(); r.forceContextLoss() }
  return fotos
}
