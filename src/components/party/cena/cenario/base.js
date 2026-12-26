import * as THREE from 'three'
import { criarChao } from './chao.js'
import { criarChaoBrasil } from './chaoBrasil.js'

const CHAVE_MATS = Symbol('materiais-cenario')
const HORIZONTE = '#bfe6f7' // céu, fundo e neblina usam a mesma cor, senão aparece emenda

function raiz(o) {
  while (o.parent) o = o.parent
  return o
}

// Cache por cena: reduz materiais sem reaproveitar objetos já descartados num remonte.
export function material(pai, cor, extra = {}) {
  const r = raiz(pai), cache = (r.userData[CHAVE_MATS] ||= new Map())
  const chave = `${cor}|${Object.entries(extra).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${v}`).join(',')}`
  if (!cache.has(chave)) cache.set(chave, new THREE.MeshStandardMaterial({ color: cor, roughness: .68, metalness: 0, ...extra }))
  return cache.get(chave)
}

function abobada() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    uniforms: {
      topo: { value: new THREE.Color('#2388dc') },
      meio: { value: new THREE.Color('#6cc3f2') },
      horizonte: { value: new THREE.Color(HORIZONTE) },
    },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 topo, meio, horizonte;
      void main(){ float y=max(0.,normalize(d).y); vec3 c=mix(horizonte,meio,smoothstep(.015,.18,y)); c=mix(c,topo,smoothstep(.14,.78,y)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment> }`,
  })
  const céu = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 18), m)
  céu.frustumCulled = false
  céu.renderOrder = -10
  céu.userData.oclusor = false
  return céu
}

// Meio da manhã na orla: sol alto pela frente e à esquerda, sombra curta para trás, cor limpa.
export function montarBase(cena, mapa = 'santos') {
  cena.background = new THREE.Color(HORIZONTE)
  cena.fog = new THREE.Fog(HORIZONTE, 75, 170)
  cena.environmentIntensity = .55
  cena.add(abobada())

  const hemi = new THREE.HemisphereLight('#e6f1ff', '#e0b083', .95)
  const sol = new THREE.DirectionalLight('#ffe7c2', 3)
  sol.position.set(-24, 36, 24)
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  Object.assign(sol.shadow.camera, { left: -28, right: 28, top: 24, bottom: -26, near: 8, far: 92 })
  sol.shadow.bias = -.0006
  sol.shadow.normalBias = .04
  sol.shadow.radius = 3
  // contraluz frio, sem sombra: descola a silhueta do fundo
  const contra = new THREE.DirectionalLight('#cfe6ff', .7)
  contra.position.set(18, 16, -26)
  cena.add(hemi, sol, sol.target, contra)

  const grande = mapa === 'brasil', chao = grande ? criarChaoBrasil() : criarChao()
  cena.add(chao.malha)
  if (grande) { cena.fog.near = 95; cena.fog.far = 230 }
  let quadroAtual = 28
  return {
    sol, atualizar: chao.atualizar, dispose: () => chao.dispose?.(),
    // Mapa grande: a sombra acompanha o que a câmera mostra (perto, nítida; de longe, o mapa todo).
    seguir(foco, longe) {
      if (!grande) return
      const alcance = longe ? 46 : 26, k = longe ? 1.7 : 1
      sol.target.position.set(longe ? 11 : foco.x, 0, longe ? 0 : foco.z); sol.position.set(sol.target.position.x - 24 * k, 36 * k, sol.target.position.z + 24 * k); sol.target.updateMatrixWorld()
      if (alcance === quadroAtual) return
      quadroAtual = alcance; Object.assign(sol.shadow.camera, { left: -alcance, right: alcance, top: alcance, bottom: -alcance, far: longe ? 160 : 92 }); sol.shadow.camera.updateProjectionMatrix()
    },
  }
}
