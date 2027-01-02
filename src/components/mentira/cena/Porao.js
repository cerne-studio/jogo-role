// A cena da TV: o porão de um navio à noite, os marujos em volta do barril e a encenação de cada lance.
import * as THREE from 'three'
import { criarBicho, fabricaDeMateriais, peca } from './bichos.js'
import { desenharCarta, logoPronto } from './cartas.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const ir = (atual, alvo, dt, vel) => atual + (alvo - atual) * (1 - Math.exp(-dt * vel))
const ALTURA_MESA = 1.22
const RAIO_MESA = 2.35
const RAIO_ASSENTO = 3.35

function tela(l, a, pintar) {
  const el = document.createElement('canvas')
  el.width = l
  el.height = a
  pintar(el.getContext('2d'), l, a)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function madeira(base, tabuas = 8) {
  const t = tela(512, 512, (c) => {
    const passo = 512 / tabuas
    for (let i = 0; i < tabuas; i++) {
      c.fillStyle = base
      c.fillRect(0, i * passo, 512, passo)
      c.fillStyle = `rgba(0,0,0,${0.05 + ((i * 37) % 11) / 60})`
      c.fillRect(0, i * passo, 512, passo)
      c.strokeStyle = 'rgba(20,8,2,.35)'
      for (let k = 0; k < 14; k++) {
        const y = i * passo + ((k * 53 + i * 17) % (passo - 6)) + 3
        c.lineWidth = 1 + ((k + i) % 3) * 0.6
        c.beginPath()
        c.moveTo(0, y)
        c.bezierCurveTo(170, y + ((k % 5) - 2) * 3, 340, y - ((k % 7) - 3) * 2, 512, y)
        c.stroke()
      }
      c.fillStyle = 'rgba(10,4,0,.75)'
      c.fillRect(0, i * passo, 512, 3)
      const corte = (i * 199) % 512
      c.fillRect(corte, i * passo, 3, passo)
      c.fillStyle = '#2a1a10'
      for (const x of [corte - 14, corte + 16]) { c.beginPath(); c.arc(x, i * passo + passo / 2, 4, 0, 7); c.fill() }
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

const bolinha = () => tela(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.55, 'rgba(255,255,255,.65)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})

const estrela = () => tela(96, 96, (c) => {
  c.fillStyle = '#ffd60a'
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 18 : 44
    c.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r)
  }
  c.fill()
})

export class Porao {
  constructor(container, { aoQuadro, som } = {}) {
    this.container = container
    this.aoQuadro = aoQuadro
    this.som = som
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
    container.appendChild(this.renderer.domElement)
    this.cena = new THREE.Scene()
    this.cena.background = new THREE.Color('#120b14')
    this.cena.fog = new THREE.Fog('#120b14', 13, 26)
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60)
    this.camPos = V(0, 7, 11)
    this.camAlvo = V(0, 1.6, -0.6)
    this.camera.position.copy(this.camPos)
    this.assentos = new Map()
    this.efeitos = []
    this.cartasNoMeio = []
    this.t = 0
    this.visao = null
    this.turno = null
    this.desdeFase = 0
    this.tremor = 0
    this.mat = fabricaDeMateriais()
    this.texBolinha = bolinha()
    this.texEstrela = estrela()
    this.texVerso = this.textura(desenharCarta(null))
    this.texCartas = new Map()
    logoPronto.then(() => {
      for (const [valor, t] of [[null, this.texVerso], ...this.texCartas]) { t.image = desenharCarta(valor); t.needsUpdate = true }
    })
    this.geoCarta = new THREE.PlaneGeometry(0.42, 0.588)
    this.montarSala()
    this.montarMesa()
    this.redimensionar = () => {
      const l = container.clientWidth || 1280, a = container.clientHeight || 720
      this.renderer.setSize(l, a, false)
      this.camera.aspect = l / a
      this.camera.fov = l / a < 1.5 ? 52 : 42
      this.camera.updateProjectionMatrix()
    }
    this.observador = new ResizeObserver(this.redimensionar)
    this.observador.observe(container)
    this.redimensionar()
    let antes = performance.now()
    const quadro = (agora) => {
      this.raf = requestAnimationFrame(quadro)
      const dt = Math.min(0.05, (agora - antes) / 1000)
      antes = agora
      this.passo(dt)
    }
    this.raf = requestAnimationFrame(quadro)
  }

  textura(canvas) {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }

  carta(valor, { frente = false } = {}) {
    let tex = this.texVerso
    if (valor && frente) {
      tex = this.texCartas.get(valor)
      if (!tex) this.texCartas.set(valor, (tex = this.textura(desenharCarta(valor))))
    }
    const g = new THREE.Group()
    const face = new THREE.Mesh(this.geoCarta, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8 }))
    face.castShadow = true
    const costas = new THREE.Mesh(this.geoCarta, new THREE.MeshStandardMaterial({ map: this.texVerso, transparent: true, roughness: 0.8 }))
    costas.rotation.y = Math.PI
    g.add(face, costas)
    return g
  }

  montarSala() {
    const c = this.cena
    c.add(new THREE.HemisphereLight('#a996e6', '#4a2614', 1.15))
    const enche = new THREE.DirectionalLight('#ffd9a8', 0.8)
    enche.position.set(2, 6, 9)
    c.add(enche)
    const lua = new THREE.DirectionalLight('#7fb4ff', 0.55)
    lua.position.set(-8, 5, -6)
    c.add(lua)

    // lampião que balança com o navio
    this.lampiao = new THREE.Group()
    this.lampiao.position.set(0, 8.3, 0)
    c.add(this.lampiao)
    const preto = this.mat('#241a14', { metalness: 0.5, roughness: 0.5 })
    peca(this.lampiao, new THREE.CylinderGeometry(0.025, 0.025, 2.2, 8), preto, [0, -1.1, 0]).castShadow = false
    peca(this.lampiao, new THREE.ConeGeometry(0.42, 0.3, 8), preto, [0, -2.3, 0]).castShadow = false
    peca(this.lampiao, new THREE.SphereGeometry(0.2, 16, 12), this.mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 2.4 }), [0, -2.58, 0]).castShadow = false
    for (let i = 0; i < 4; i++) peca(this.lampiao, new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), preto, [Math.cos(i * 1.57) * 0.27, -2.58, Math.sin(i * 1.57) * 0.27]).castShadow = false
    peca(this.lampiao, new THREE.CylinderGeometry(0.3, 0.3, 0.07, 10), preto, [0, -2.86, 0]).castShadow = false
    this.luz = new THREE.PointLight('#ffb766', 62, 20, 1.7)
    this.luz.position.set(0, -2.95, 0)
    this.luz.castShadow = true
    this.luz.shadow.mapSize.set(1024, 1024)
    this.luz.shadow.bias = -0.004
    this.lampiao.add(this.luz)

    const chao = madeira('#6e4126', 9)
    chao.repeat.set(3, 3)
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: chao, roughness: 0.9 }))
    piso.rotation.x = -Math.PI / 2
    piso.receiveShadow = true
    c.add(piso)

    const parede = madeira('#5a331f', 10)
    parede.repeat.set(3, 1)
    const matParede = new THREE.MeshStandardMaterial({ map: parede, roughness: 0.95 })
    for (const [x, z, giro, l] of [[0, -8, 0, 24], [-10, 0, Math.PI / 2, 24], [10, 0, -Math.PI / 2, 24]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(l, 11), matParede)
      p.position.set(x, 5.5, z)
      p.rotation.y = giro
      p.receiveShadow = true
      c.add(p)
    }
    const viga = this.mat('#3b2012', { roughness: 0.9 })
    const caixa = new THREE.BoxGeometry(1, 1, 1)
    for (const x of [-9.6, -5.6, 5.6, 9.6]) {
      peca(c, caixa, viga, [x, 5, -7.8], [0.45, 10, 0.4])
      peca(c, caixa, viga, [x * 0.86, 6.3, -6.9], [2.6, 0.22, 0.3], [0, 0, x > 0 ? -0.75 : 0.75])
    }
    peca(c, caixa, viga, [0, 6.9, -7.75], [20, 0.4, 0.4])
    peca(c, caixa, viga, [0, 1.1, -7.85], [20, 0.25, 0.25])

    // vigias com o mar e a lua lá fora
    this.marTex = []
    for (const [x, comLua] of [[-3.4, true], [3.4, false]]) {
      const el = document.createElement('canvas')
      el.width = el.height = 256
      const t = new THREE.CanvasTexture(el)
      t.colorSpace = THREE.SRGBColorSpace
      this.marTex.push({ el, t, comLua })
      const vidro = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ map: t, fog: false }))
      vidro.position.set(x, 4.1, -7.93)
      c.add(vidro)
      const aro = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.17, 12, 40), this.mat('#b8860b', { metalness: 0.75, roughness: 0.35 }))
      aro.position.copy(vidro.position)
      c.add(aro)
      for (let i = 0; i < 8; i++) peca(c, new THREE.SphereGeometry(0.06, 8, 6), this.mat('#ffd166', { metalness: 0.7, roughness: 0.3 }), [x + Math.cos(i * 0.785) * 1.14, 4.1 + Math.sin(i * 0.785) * 1.14, -7.76])
    }

    // bandeira, barris, caixotes e o ouro
    const bandeira = tela(256, 192, (g) => {
      g.fillStyle = '#17121c'
      g.fillRect(0, 0, 256, 192)
      g.fillStyle = '#f6ecd2'
      g.font = '120px "Segoe UI Symbol", serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('☠', 128, 100)
    })
    const pano = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9, 12, 8), new THREE.MeshStandardMaterial({ map: bandeira, side: THREE.DoubleSide, roughness: 1 }))
    pano.position.set(0, 4.7, -7.7)
    c.add(pano)
    this.pano = pano
    const perfil = [0.62, 0.78, 0.84, 0.78, 0.62].map((r, i) => new THREE.Vector2(r, i * 0.42))
    const geoBarril = new THREE.LatheGeometry(perfil, 20)
    const tabuas = new THREE.MeshStandardMaterial({ map: madeira('#8a5230', 6), roughness: 0.8, side: THREE.DoubleSide })
    const ferro = this.mat('#3a3a42', { metalness: 0.65, roughness: 0.45 })
    const barril = (x, y, z, s = 1) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      g.scale.setScalar(s)
      c.add(g)
      peca(g, geoBarril, tabuas)
      peca(g, new THREE.CircleGeometry(0.62, 20), tabuas, [0, 1.66, 0], 1, [-Math.PI / 2, 0, 0])
      for (const [h, r] of [[0.18, 0.71], [0.84, 0.85], [1.5, 0.71]]) peca(g, new THREE.TorusGeometry(r, 0.035, 8, 28), ferro, [0, h, 0], 1, [Math.PI / 2, 0, 0])
    }
    barril(-8, 0, -6.4, 1.25)
    barril(-6.4, 0, -6.8)
    barril(-7.4, 2.05, -6.6, 0.85)
    barril(8.1, 0, -6.2, 1.2)
    const caixote = new THREE.MeshStandardMaterial({ map: madeira('#9a6a3a', 5), roughness: 0.85 })
    for (const [x, y, z, s, g] of [[6.2, 0.7, -6.8, 1.4, 0.1], [6.4, 1.85, -6.9, 0.9, -0.3], [-8.6, 0.6, -2.5, 1.2, 0.4], [8.8, 0.75, -2.2, 1.5, -0.25]]) peca(c, caixa, caixote, [x, y, z], s, [0, g, 0])
    const ouro = this.mat('#ffc933', { metalness: 0.85, roughness: 0.28 })
    const moeda = new THREE.CylinderGeometry(0.13, 0.13, 0.035, 14)
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4, r = (i % 23) * 0.045
      peca(c, moeda, ouro, [6.5 + Math.cos(a) * r, 0.03 + Math.max(0, 0.35 - r * 0.35) * ((i % 5) / 4), -5.2 + Math.sin(a) * r * 0.7], 1, [(i % 7) * 0.09, 0, (i % 4) * 0.12])
    }
    // poeira no facho de luz
    const pontos = new Float32Array(180 * 3)
    for (let i = 0; i < 180; i++) pontos.set([((i * 73) % 100) / 10 - 5, 1 + ((i * 41) % 50) / 10, ((i * 29) % 100) / 10 - 5], i * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pontos, 3))
    this.poeira = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffd9a0', size: 0.028, transparent: true, opacity: 0.55, depthWrite: false }))
    c.add(this.poeira)
    this.pintarMar()
  }

  pintarMar() {
    for (const { el, t, comLua } of this.marTex) {
      const c = el.getContext('2d')
      const ceu = c.createLinearGradient(0, 0, 0, 256)
      ceu.addColorStop(0, '#0b1445')
      ceu.addColorStop(1, '#2a4a8f')
      c.fillStyle = ceu
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#fff'
      for (let i = 0; i < 28; i++) c.fillRect((i * 97) % 256, (i * 53) % 120, 2, 2)
      if (comLua) { c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(170, 78, 30, 0, 7); c.fill(); c.fillStyle = '#0f1c55'; c.beginPath(); c.arc(184, 70, 26, 0, 7); c.fill() }
      const inclina = Math.sin(this.t * 0.55) * 16
      for (const [i, cor] of ['#123a73', '#0d2c5c', '#081d40'].entries()) {
        c.fillStyle = cor
        c.beginPath()
        c.moveTo(0, 256)
        for (let x = 0; x <= 256; x += 8) c.lineTo(x, 150 + i * 30 + Math.sin(x / 30 + this.t * (1.2 + i * 0.4) + i * 2) * 8 + inclina * ((x - 128) / 128))
        c.lineTo(256, 256)
        c.fill()
      }
      t.needsUpdate = true
    }
  }

  montarMesa() {
    const c = this.cena
    const tampo = new THREE.MeshStandardMaterial({ map: madeira('#a9653a', 9), roughness: 0.55 })
    const borda = this.mat('#4a2a17', { roughness: 0.6 })
    const t = new THREE.Mesh(new THREE.CylinderGeometry(RAIO_MESA, RAIO_MESA, 0.2, 56), [borda, tampo, borda])
    t.position.y = ALTURA_MESA - 0.1
    t.castShadow = t.receiveShadow = true
    c.add(t)
    const ferro = this.mat('#c9962e', { metalness: 0.8, roughness: 0.35 })
    peca(c, new THREE.TorusGeometry(RAIO_MESA, 0.07, 10, 72), ferro, [0, ALTURA_MESA - 0.06, 0], 1, [Math.PI / 2, 0, 0])
    peca(c, new THREE.CylinderGeometry(0.85, 1.05, 1.1, 20), borda, [0, 0.55, 0])
    this.anel = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 40), new THREE.MeshBasicMaterial({ color: '#c9fa30', transparent: true, opacity: 0, depthWrite: false }))
    this.anel.rotation.x = -Math.PI / 2
    this.anel.position.y = ALTURA_MESA + 0.012
    c.add(this.anel)
    this.anuncio = new THREE.Group()
    this.anuncio.visible = false
    c.add(this.anuncio)
    this.clarao = new THREE.PointLight('#fff1b8', 0, 8, 2)
    c.add(this.clarao)
  }

  pistola() {
    const g = new THREE.Group()
    const madeiraCabo = this.mat('#6b3a1e')
    const latao = this.mat('#e0a93b', { metalness: 0.85, roughness: 0.28 })
    const ferro = this.mat('#8d93a1', { metalness: 0.8, roughness: 0.35 })
    peca(g, new THREE.CapsuleGeometry(0.07, 0.24, 4, 10), madeiraCabo, [0, -0.1, -0.14], 1, [0.5, 0, 0])
    const tambor = new THREE.Group()
    tambor.position.set(0, 0.04, 0.04)
    g.add(tambor)
    peca(tambor, new THREE.CylinderGeometry(0.13, 0.13, 0.2, 18), ferro, [0, 0, 0], 1, [Math.PI / 2, 0, 0])
    for (let i = 0; i < 6; i++) peca(tambor, new THREE.SphereGeometry(0.032, 8, 6), this.mat('#1b1b22'), [Math.cos(i * 1.047) * 0.082, Math.sin(i * 1.047) * 0.082, 0.1])
    peca(g, new THREE.CylinderGeometry(0.055, 0.055, 0.42, 12), latao, [0, 0.06, 0.34], 1, [Math.PI / 2, 0, 0])
    peca(g, new THREE.CylinderGeometry(0.12, 0.055, 0.14, 14, 1, true), this.mat('#e0a93b', { metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }), [0, 0.06, 0.6], 1, [Math.PI / 2, 0, 0])
    g.userData.tambor = tambor
    return g
  }

  // ---------------------------------------------------------------- assentos
  angulos(n) {
    // os marujos ocupam o fundo e os lados; a frente fica livre para a câmera
    const abre = n <= 2 ? 1.7 : n <= 4 ? 2.75 : n <= 6 ? 3.4 : 3.95
    return Array.from({ length: n }, (_, i) => (n === 1 ? Math.PI : Math.PI - abre / 2 + (abre * i) / (n - 1)))
  }

  sentar(lista) {
    const chave = lista.map((p) => p.id + p.bicho).join('|')
    if (chave === this.chaveMesa) return
    this.chaveMesa = chave
    for (const a of this.assentos.values()) this.cena.remove(a.grupo, a.pistola, ...(a.estrelas ? [a.estrelas] : []))
    this.assentos.clear()
    const angulos = this.angulos(lista.length)
    const escala = lista.length > 6 ? 0.88 : 1
    lista.forEach((p, i) => {
      const ang = angulos[i]
      const dir = V(Math.sin(ang), 0, Math.cos(ang))
      const grupo = new THREE.Group()
      grupo.position.copy(dir).multiplyScalar(RAIO_ASSENTO)
      grupo.rotation.y = ang + Math.PI
      grupo.scale.setScalar(escala)
      const banco = this.mat('#4a2a17')
      peca(grupo, new THREE.CylinderGeometry(0.5, 0.55, 0.16, 20), banco, [0, 0.66, -0.05])
      peca(grupo, new THREE.CylinderGeometry(0.16, 0.24, 0.6, 12), banco, [0, 0.3, -0.05])
      const bicho = criarBicho(p.bicho)
      bicho.raiz.position.y = 0.06
      grupo.add(bicho.raiz)
      const leque = new THREE.Group()
      leque.position.set(0, -0.02, 0.16)
      bicho.bracoE.mao.add(leque)
      const pistola = this.pistola()
      const lado = V(dir.z, 0, -dir.x)
      const descanso = dir.clone().multiplyScalar(RAIO_MESA - 0.42).addScaledVector(lado, 0.52).setY(ALTURA_MESA + 0.13)
      pistola.position.copy(descanso)
      pistola.rotation.set(0, ang + Math.PI + 0.5, Math.PI / 2)
      this.cena.add(grupo, pistola)
      this.assentos.set(p.id, { ...p, ang, dir, grupo, bicho, leque, pistola, descanso, nCartas: -1, chegada: 0, queda: 0, fuligem: false, fase: i * 1.7, piscar: 1 + (i % 3), estrelas: null })
    })
  }

  lequeDe(a, n) {
    if (a.nCartas === n) return
    a.nCartas = n
    a.leque.clear()
    for (let i = 0; i < n; i++) {
      const c = this.carta(null)
      c.scale.setScalar(0.62)
      const k = i - (n - 1) / 2
      c.position.set(k * 0.085, 0.18 - Math.abs(k) * 0.018, i * 0.006)
      c.rotation.set(-0.25, Math.PI, k * 0.17)
      a.leque.add(c)
    }
  }

  fuligem(a, ligada) {
    if (a.fuligem === ligada) return
    a.fuligem = ligada
    for (const m of a.bicho.materiais) m.color.copy(m.userData.original).multiplyScalar(ligada ? 0.28 : 1)
    if (a.estrelas) this.cena.remove(a.estrelas)
    a.estrelas = null
    if (ligada) {
      a.estrelas = new THREE.Group()
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texEstrela, depthWrite: false }))
        s.scale.setScalar(0.24)
        a.estrelas.add(s)
      }
      this.cena.add(a.estrelas)
    }
  }

  // ---------------------------------------------------------------- lances
  limparMeio() {
    for (const c of this.cartasNoMeio) this.cena.remove(c.obj)
    this.cartasNoMeio = []
    this.anuncio.visible = false
  }

  jogarCartas(de, quantas) {
    const a = this.assentos.get(de)
    if (!a) return
    a.gesto = { tipo: 'joga', t: 0 }
    for (const c of this.cartasNoMeio) c.ultima = false
    for (let i = 0; i < quantas; i++) {
      const obj = this.carta(null)
      const ini = a.dir.clone().multiplyScalar(RAIO_MESA - 0.1).setY(2)
      const n = this.cartasNoMeio.length
      const fim = V((((n * 37) % 11) - 5) * 0.035 + (i - (quantas - 1) / 2) * 0.32, ALTURA_MESA + 0.015 + n * 0.004, (((n * 53) % 9) - 4) * 0.035)
      obj.position.copy(ini)
      this.cena.add(obj)
      this.cartasNoMeio.push({ obj, ini, fim, t: -i * 0.12, giro: a.ang + (((n * 29) % 7) - 3) * 0.1, ultima: true })
    }
    this.som?.carta(quantas)
  }

  revelar(duvida, mesa) {
    const alvos = this.cartasNoMeio.filter((c) => c.ultima)
    alvos.forEach((c) => this.cena.remove(c.obj))
    this.cartasNoMeio = this.cartasNoMeio.filter((c) => !c.ultima)
    duvida.cartas.forEach((valor, i) => {
      const certa = valor === mesa || valor === '*'
      const obj = this.carta(valor, { frente: true })
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.67), new THREE.MeshBasicMaterial({ color: certa ? '#3ddc84' : '#ff3d5a', transparent: true, opacity: 0 }))
      halo.position.z = -0.004
      obj.add(halo)
      const ini = V((i - (duvida.cartas.length - 1) / 2) * 0.32, ALTURA_MESA + 0.03, 0)
      const fim = V((i - (duvida.cartas.length - 1) / 2) * 0.74, 2.55, 1)
      obj.position.copy(ini)
      obj.rotation.set(Math.PI / 2, 0, 0)
      this.cena.add(obj)
      this.cartasNoMeio.push({ obj, ini, fim, t: -0.9 - i * 0.55, revelada: true, halo, soou: false, certa })
    })
  }

  anunciar(mesa) {
    this.anuncio.clear()
    const c = this.carta(mesa, { frente: true })
    c.scale.setScalar(2.1)
    this.anuncio.add(c)
    this.anuncio.visible = true
  }

  soprar(pos, cor, n, tamanho, sobe) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texBolinha, color: cor, transparent: true, depthWrite: false }))
      s.position.copy(pos)
      s.scale.setScalar(tamanho)
      this.cena.add(s)
      const a = i * 2.4
      this.efeitos.push({ obj: s, vel: V(Math.cos(a) * (0.3 + (i % 5) * 0.16), sobe + (i % 4) * 0.22, Math.sin(a) * (0.3 + (i % 3) * 0.2)), vida: 1.4 + (i % 4) * 0.2, t: 0, cresce: 0.9 })
    }
  }

  confete() {
    const geo = new THREE.PlaneGeometry(0.09, 0.14)
    const cores = ['#c9fa30', '#a740f5', '#ffd166', '#3ddc84', '#ff5d8f', '#4cc9f0']
    for (let i = 0; i < 220; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cores[i % cores.length], side: THREE.DoubleSide, transparent: true }))
      m.position.set((((i * 71) % 100) / 100 - 0.5) * 8, 4.5 + ((i * 37) % 100) / 30, (((i * 53) % 100) / 100 - 0.5) * 6)
      this.cena.add(m)
      this.efeitos.push({ obj: m, vel: V(((i % 9) - 4) * 0.05, -0.8 - (i % 5) * 0.14, 0), vida: 7, t: 0, gira: 2 + (i % 4) })
    }
  }

  atualizar(visao) {
    const antes = this.visao?.jogo
    const jogo = visao.jogo
    this.visao = visao
    this.sentar(jogo ? jogo.jogadores : visao.pessoas)
    if (!jogo) {
      this.limparMeio()
      this.turno = null
      return
    }
    const primeira = this.turno === null
    for (const j of jogo.jogadores) {
      const a = this.assentos.get(j.id)
      // o tombo só aparece quando o tiro é encenado; ao reabrir a tela, já começa caído
      if (a && !j.vivo) { if (primeira) a.queda = 1; if (primeira || jogo.tiro?.de !== j.id) this.fuligem(a, true) }
      if (a && j.vivo) { this.fuligem(a, false); a.queda = 0 }
    }
    if (this.turno === jogo.turno) return
    this.turno = jogo.turno
    const mudouFase = antes?.fase !== jogo.fase || antes?.rodada !== jogo.rodada
    if (mudouFase) this.desdeFase = 0
    if (primeira) return
    if (jogo.ultima && jogo.pilha > (antes?.pilha ?? 0) && antes?.rodada === jogo.rodada) this.jogarCartas(jogo.ultima.de, jogo.ultima.quantas)
    if (!mudouFase) { if (jogo.fase === 'jogando') this.som?.vez(); return }
    if (jogo.fase === 'anuncio') {
      this.limparMeio()
      this.anunciar(jogo.mesa)
      this.som?.anuncio()
    } else if (jogo.fase === 'jogando') {
      this.anuncio.visible = false
    } else if (jogo.fase === 'revelando') {
      const q = this.assentos.get(jogo.duvida.quem)
      if (q) q.gesto = { tipo: 'aponta', t: 0 }
      this.revelar(jogo.duvida, jogo.mesa)
      this.som?.duvido()
    } else if (jogo.fase === 'mirando') {
      // as cartas abertas saem da frente antes do close
      this.limparMeio()
      this.som?.tambor()
    } else if (jogo.fase === 'disparo') {
      const a = this.assentos.get(jogo.tiro.de)
      if (!a) return
      const cabeca = this.posicaoCabeca(a)
      if (jogo.tiro.fatal) {
        this.fuligem(a, true)
        this.tremor = 1
        this.clarao.position.copy(cabeca)
        this.clarao.intensity = 90
        this.soprar(cabeca, '#ffd166', 14, 0.35, 0.9)
        this.soprar(cabeca, '#3d3a46', 22, 0.6, 0.5)
        this.som?.estouro()
      } else {
        this.soprar(cabeca.add(V(0, 0.4, 0)), '#aee2ff', 5, 0.14, 0.7)
        this.som?.clique()
      }
    } else if (jogo.fase === 'fim') {
      this.limparMeio()
      this.confete()
      this.som?.vitoria()
    }
  }

  posicaoCabeca(a) {
    return a.bicho.cabeca.getWorldPosition(V())
  }

  foco() {
    const jogo = this.visao?.jogo
    const geral = { pos: V(Math.sin(this.t * 0.17) * 0.5, 6.3, 9.4), alvo: V(0, 1.55, -0.7) }
    // no saguão a mesa fica à direita: o painel do QR ocupa a esquerda
    if (!jogo) return { pos: V(Math.sin(this.t * 0.12) * 1.2 - 1.4, 5.4, 10.2), alvo: V(-1.9, 1.7, -0.9) }
    const noRosto = (id, dist, altura) => {
      const a = this.assentos.get(id)
      if (!a) return geral
      const alvo = a.dir.clone().multiplyScalar(RAIO_ASSENTO).setY(2.45)
      const pos = alvo.clone().addScaledVector(a.dir, -dist).setY(2.45 + altura)
      // quem está de lado é filmado um pouco mais de frente
      pos.z += Math.abs(a.dir.x) * 1.4
      return { pos, alvo }
    }
    if (jogo.fase === 'anuncio') return { pos: V(0, 4.6, 7.2), alvo: V(0, 2.4, 0) }
    if (jogo.fase === 'revelando') return this.desdeFase < 0.9 ? noRosto(jogo.duvida.quem, 3.6, 0.7) : { pos: V(0, 4.1, 5.4), alvo: V(0, 2.25, 0.3) }
    if (jogo.fase === 'mirando') return noRosto(jogo.tiro.de, 3.9 - Math.min(1, this.desdeFase / 4) * 1.2, 0.55)
    if (jogo.fase === 'disparo') return noRosto(jogo.tiro.de, 4.4, 1.1)
    if (jogo.fase === 'fim') {
      const a = this.assentos.get(jogo.vencedor)
      const g = noRosto(jogo.vencedor, 4.6, 1)
      if (a) g.pos.x += Math.sin(this.t * 0.5) * 1.2
      return g
    }
    return geral
  }

  passo(dt) {
    this.t += dt
    this.desdeFase += dt
    const t = this.t
    const jogo = this.visao?.jogo

    this.lampiao.rotation.z = Math.sin(t * 0.9) * 0.055
    this.lampiao.rotation.x = Math.sin(t * 0.63) * 0.035
    this.luz.intensity = 62 + Math.sin(t * 13) * 1.4 + Math.sin(t * 31) * 0.8
    this.poeira.rotation.y = t * 0.02
    this.poeira.position.y = Math.sin(t * 0.3) * 0.15
    const v = this.pano.geometry.attributes.position
    for (let i = 0; i < v.count; i++) v.setZ(i, Math.sin(v.getX(i) * 2.4 + t * 1.6) * 0.07)
    v.needsUpdate = true
    if ((this.contaMar = (this.contaMar ?? 0) + dt) > 0.07) { this.contaMar = 0; this.pintarMar() }

    const focoDeLuz = jogo?.fase === 'mirando' || jogo?.fase === 'disparo'
    for (const [id, a] of this.assentos) this.animar(a, id, dt, jogo)

    const vez = jogo?.fase === 'jogando' ? this.assentos.get(jogo.vez) : null
    if (vez) {
      const alvo = vez.dir.clone().multiplyScalar(RAIO_MESA - 0.55)
      this.anel.position.x = ir(this.anel.position.x, alvo.x, dt, 10)
      this.anel.position.z = ir(this.anel.position.z, alvo.z, dt, 10)
      this.anel.scale.setScalar(1 + Math.sin(t * 5) * 0.07)
    }
    this.anel.material.opacity = ir(this.anel.material.opacity, vez ? 0.9 : 0, dt, 8)
    this.renderer.toneMappingExposure = ir(this.renderer.toneMappingExposure, focoDeLuz ? 0.92 : 1.15, dt, 3)

    for (const c of this.cartasNoMeio) {
      c.t += dt * (c.revelada ? 2.2 : 2.6)
      const k = Math.max(0, Math.min(1, c.t))
      const s = k * k * (3 - 2 * k)
      c.obj.position.lerpVectors(c.ini, c.fim, s)
      if (c.revelada) {
        // sobe deitada de costas e vira de frente para a câmera
        c.obj.rotation.set((1 - s) * (Math.PI / 2) - s * 0.25, (1 - s) * Math.PI, 0)
        c.obj.scale.setScalar(1 + s * 0.65)
        c.halo.material.opacity = k >= 1 ? 0.85 : 0
        if (k > 0.5 && !c.soou) { c.soou = true; this.som?.virar(c.certa) }
      } else {
        c.obj.position.y += Math.sin(s * Math.PI) * 0.8
        c.obj.rotation.set(-Math.PI / 2, 0, c.giro + (1 - s) * 4)
        c.obj.visible = c.t >= 0
      }
    }

    if (this.anuncio.visible) {
      const k = Math.min(1, this.desdeFase / 0.8)
      const some = Math.max(0, (this.desdeFase - 2.9) / 0.6)
      this.anuncio.position.set(0, ALTURA_MESA + k * 1.75 + Math.sin(t * 3) * 0.05 + some * 2, 0.6)
      this.anuncio.rotation.y = (1 - k) * Math.PI * 4
      this.anuncio.scale.setScalar(Math.max(0.01, k * (1 - some)))
    }

    this.clarao.intensity = ir(this.clarao.intensity, 0, dt, 7)
    this.efeitos = this.efeitos.filter((e) => {
      e.t += dt
      e.obj.position.addScaledVector(e.vel, dt)
      if (e.cresce) { e.vel.multiplyScalar(1 - dt * 1.4); e.obj.scale.addScalar(dt * e.cresce * 0.5) }
      if (e.gira) { e.obj.rotation.x += dt * e.gira; e.obj.rotation.y += dt * e.gira * 0.7; if (e.obj.position.y < 0.05) e.vel.set(0, 0, 0) }
      e.obj.material.opacity = Math.max(0, Math.min(1, (e.vida - e.t) * 1.6))
      if (e.t < e.vida) return true
      this.cena.remove(e.obj)
      e.obj.material.dispose()
      return false
    })

    const f = this.foco()
    this.camPos.lerp(f.pos, 1 - Math.exp(-dt * 2.8))
    this.camAlvo.lerp(f.alvo, 1 - Math.exp(-dt * 3.4))
    this.tremor = Math.max(0, this.tremor - dt * 2.2)
    this.camera.position.copy(this.camPos)
    this.camera.position.x += Math.sin(t * 61) * this.tremor * 0.14
    this.camera.position.y += Math.sin(t * 47) * this.tremor * 0.12
    this.camera.lookAt(this.camAlvo)
    this.camera.rotateZ(Math.sin(t * 0.55) * 0.009)
    this.renderer.render(this.cena, this.camera)

    if (this.aoQuadro) {
      const l = this.container.clientWidth, h = this.container.clientHeight
      const pontos = {}
      for (const [id, a] of this.assentos) {
        const p = this.posicaoCabeca(a).add(V(0, 0.92, 0)).project(this.camera)
        pontos[id] = { x: ((p.x + 1) / 2) * l, y: ((1 - p.y) / 2) * h, visivel: p.z < 1 }
      }
      this.aoQuadro(pontos)
    }
  }

  animar(a, id, dt, jogo) {
    const t = this.t + a.fase
    const { tronco, cabeca, olhos, bracoE, bracoD, sobrancelhas, boca } = a.bicho
    const suaVez = jogo?.fase === 'jogando' && jogo.vez === id
    const naMira = jogo?.tiro?.de === id && (jogo.fase === 'mirando' || jogo.fase === 'disparo')
    const caiu = jogo && !jogo.jogadores.find((j) => j.id === id)?.vivo
    const venceu = jogo?.fase === 'fim' && jogo.vencedor === id
    const acusado = jogo?.fase === 'revelando' && jogo.duvida.acusado === id
    const jog = jogo?.jogadores.find((j) => j.id === id)
    this.lequeDe(a, caiu || naMira ? 0 : jog ? jog.cartas : 0)

    a.chegada = Math.min(1, a.chegada + dt * 1.8)
    a.queda = ir(a.queda, caiu ? 1 : 0, dt, 5)

    let bE = { x: -0.75, z: 0.12 }, bD = { x: -0.55, z: -0.08 }
    let incl = Math.sin(t * 1.5) * 0.018, vira = Math.sin(t * 0.47) * 0.22, aceno = Math.sin(t * 0.8) * 0.04, tomba = 0
    let franze = 0, abre = 0

    // todo mundo olha pra quem está agindo
    const olhar = this.assentos.get(jogo?.duvida?.acusado ?? jogo?.vez)
    if (olhar && olhar !== a && jogo && jogo.fase !== 'anuncio') {
      const ang = Math.atan2(olhar.grupo.position.x - a.grupo.position.x, olhar.grupo.position.z - a.grupo.position.z)
      const rel = Math.atan2(Math.sin(ang - a.grupo.rotation.y), Math.cos(ang - a.grupo.rotation.y))
      vira = Math.max(-0.75, Math.min(0.75, rel)) + Math.sin(t * 0.9) * 0.05
    }
    if (suaVez) {
      incl = 0.12 + Math.sin(t * 2.2) * 0.02
      bE = { x: -1.15, z: 0.22 }
      vira = Math.sin(t * 1.1) * 0.5
      franze = 0.22
    }
    if (acusado) { franze = -0.25; vira = Math.sin(t * 9) * 0.07; abre = 0.3; incl = -0.08 }
    if (jogo?.fase === 'anuncio') aceno = -0.22

    if (a.gesto) {
      a.gesto.t += dt
      const g = a.gesto.t
      if (a.gesto.tipo === 'joga') {
        const k = Math.sin(Math.min(1, g / 0.6) * Math.PI)
        bD = { x: -0.55 - k * 1.3, z: -0.08 }
        incl += k * 0.2
        if (g > 0.6) a.gesto = null
      } else {
        bD = { x: -1.55, z: -0.05 }
        incl = 0.24
        vira = 0
        franze = 0.4
        abre = 0.5 + Math.sin(g * 18) * 0.35
        if (g > 2.2) a.gesto = null
      }
    }

    // a pistola: sai da mesa, encosta na cabeça e volta
    let naMao = false
    if (naMira) {
      const fatalJa = jogo.fase === 'disparo' && jogo.tiro.fatal
      const salvo = jogo.fase === 'disparo' && !jogo.tiro.fatal
      naMao = !fatalJa && !(salvo && this.desdeFase > 0.7)
      if (jogo.fase === 'mirando') {
        bD = { x: -0.2, z: 2.35 }
        const medo = Math.min(1, this.desdeFase / 3.5)
        vira = Math.sin(t * 22) * 0.04 * medo
        incl = -0.04 + Math.sin(t * 26) * 0.012 * medo
        aceno = 0.06
        franze = -0.35
        abre = medo * 0.35
      } else if (salvo) {
        const alivio = Math.min(1, this.desdeFase / 0.6)
        bD = { x: -0.5, z: -0.1 }
        incl = 0.22 * alivio
        aceno = 0.25 * alivio
        franze = -0.15
      }
    }
    if (venceu) {
      bE = { x: -0.4, z: -2.5 + Math.sin(t * 8) * 0.25 }
      bD = { x: -0.4, z: 2.5 - Math.sin(t * 8) * 0.25 }
      aceno = -0.15
      abre = 0.7
    }
    if (a.queda > 0.01) {
      tomba = a.queda
      bE = { x: -0.2, z: -1.3 * a.queda }
      bD = { x: -0.2, z: 1.3 * a.queda }
      vira = 0.5 * a.queda
    }

    tronco.rotation.x = ir(tronco.rotation.x, incl - tomba * 0.72, dt, 9)
    tronco.rotation.z = ir(tronco.rotation.z, tomba * 0.32, dt, 6)
    const salto = venceu ? Math.abs(Math.sin(t * 6)) * 0.22 : 0
    tronco.position.y = 0.9 + Math.sin(t * 2) * 0.018 * (1 - tomba) + salto - (1 - a.chegada) * 1.4
    tronco.scale.setScalar(1 + Math.sin(t * 2) * 0.008)
    cabeca.rotation.y = ir(cabeca.rotation.y, vira, dt, 6)
    cabeca.rotation.x = ir(cabeca.rotation.x, aceno - tomba * 0.35, dt, 6)
    cabeca.rotation.z = ir(cabeca.rotation.z, suaVez ? Math.sin(t * 0.9) * 0.13 : tomba * 0.4, dt, 5)
    for (const [braco, alvo] of [[bracoE, bE], [bracoD, bD]]) {
      braco.ombro.rotation.x = ir(braco.ombro.rotation.x, alvo.x, dt, 11)
      braco.ombro.rotation.z = ir(braco.ombro.rotation.z, alvo.z, dt, 11)
    }

    a.piscar -= dt
    if (a.piscar < -0.13) a.piscar = 1.8 + ((t * 7) % 2.6)
    const fechado = a.queda > 0.5 ? 0.12 : a.piscar < 0 ? 0.08 : 1
    for (const o of olhos) {
      o.g.scale.y = ir(o.g.scale.y, fechado, dt, 30)
      o.pupila.rotation.y = naMira ? Math.sin(t * 19) * 0.16 : Math.sin(t * 0.7) * 0.22
      o.pupila.rotation.x = suaVez ? 0.28 : 0
    }
    for (const s of sobrancelhas) {
      s.rotation.z = Math.PI / 2 + s.userData.lado * franze
      s.position.y = ir(s.position.y, s.userData.y + (franze < 0 ? 0.05 : 0), dt, 8)
    }
    if (boca) boca.userData.base ??= boca.scale.y
    if (boca) boca.scale.y = boca.userData.base * (1 + ir(0, abre, 1, 10) * 2.6)

    const p = a.pistola
    if (naMao) {
      const mao = a.bicho.cabeca.getWorldPosition(V())
      const lado = V(-a.dir.z, 0, a.dir.x)
      // o cano aponta para a própria têmpora
      const alvo = mao.clone().addScaledVector(lado, 1.02).add(V(0, 0.02, 0)).addScaledVector(a.dir, -0.08)
      p.position.lerp(alvo, 1 - Math.exp(-dt * 8))
      p.lookAt(mao)
      p.userData.tambor.rotation.z += dt * Math.max(0, 26 - this.desdeFase * 12) * (jogo.fase === 'mirando' ? 1 : 0)
    } else {
      p.position.lerp(a.descanso, 1 - Math.exp(-dt * 7))
      p.rotation.set(0, a.ang + Math.PI + 0.5, Math.PI / 2)
    }

    if (a.estrelas) {
      const c = this.posicaoCabeca(a)
      a.estrelas.children.forEach((s, i) => {
        const g = t * 2.6 + i * 1.57
        s.position.set(c.x + Math.cos(g) * 0.62, c.y + 0.62 + Math.sin(g * 2) * 0.07, c.z + Math.sin(g) * 0.62)
      })
    }
  }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.observador.disconnect()
    this.cena.traverse((o) => {
      o.geometry?.dispose()
      for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose?.() }
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
