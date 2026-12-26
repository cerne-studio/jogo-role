import * as THREE from 'three'
import { alturaEm, angDif, pontoEm } from '../motor/pista.js'
import { PASSO } from '../motor/corrida.js'
import { ceu, montarMundo } from './mundo.js'
import { Frota } from './frota.js'
import { Efeitos } from './efeitos.js'
import { liderComHisterese } from '../motor/lider.js'

// Retângulos da tela dividida: 1 cheia, 2 lado a lado, 3 e 4 em quadrantes (com 3, o último vira o painel da corrida)
export const QUADROS = { 1: [[0, 0, 1, 1]], 2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]], 3: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5]], 4: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] }
const V = new THREE.Vector3(), W = new THREE.Vector3()

export class Palco {
  constructor(canvas, { leve = false } = {}) {
    this.leve = leve
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 0.95
    this.r.shadowMap.type = THREE.PCFSoftShadowMap
    this.r.shadowMap.enabled = !leve
    this.r.autoClear = false
    this.escala = Math.min(window.devicePixelRatio || 1, 1.5)
    this.soma = 0
    this.quadrosMedidos = 0
    this.tempo = 0
    this.ajustar()
  }
  ajustar() {
    const { clientWidth: w, clientHeight: h } = this.r.domElement
    this.larg = w || window.innerWidth
    this.alt = h || window.innerHeight
    this.r.setPixelRatio(this.escala)
    this.r.setSize(this.larg, this.alt, false)
  }

  // focos: ids dos karts acompanhados, um por quadro
  carregar(corrida, focos) {
    this.limpar()
    this.corrida = corrida
    this.cena = new THREE.Scene()
    this.mundo = montarMundo(corrida.pista)
    const { tema } = this.mundo
    this.cena.add(this.mundo.grupo)
    this.cena.fog = new THREE.Fog(tema.nevoa[0], tema.nevoa[1], tema.nevoa[2])
    // reflexo da pintura: um mini-céu com as cores do tema
    const pm = new THREE.PMREMGenerator(this.r), amb = new THREE.Scene()
    const abobada = ceu(tema)
    abobada.scale.setScalar(0.03)
    amb.add(abobada)
    const chao = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: tema.estrada }))
    chao.position.y = -3
    amb.add(chao)
    // painéis claros: dão aquele risco de luz na lataria e no cromado
    const pl = (c, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); amb.add(m) }
    const s = this.mundo.dirSol
    pl(new THREE.Color('#ffffff').multiplyScalar(tema.noite ? 3 : 7), s.x * 14, s.y * 14, s.z * 14, 8, 5)
    pl(new THREE.Color(tema.zebra[0]).multiplyScalar(tema.noite ? 5 : 1.2), -s.x * 14, 5, -s.z * 14, 12, 2)
    this.ambiente = pm.fromScene(amb, 0.02)
    this.cena.environment = this.ambiente.texture
    pm.dispose()
    this.frota = new Frota(this.cena, corrida.karts, tema.ceu[1])
    this.efeitos = new Efeitos(this.cena, corrida, this.frota.material)
    for (const k of corrida.karts) this.guardar(k)
    this.definirFocos(focos)
    this.intro = 0
    this.r.compile(this.cena, this.cams[0].cam)
    if (!this.leve) this.calibrar()
  }
  // Mede o custo real de um quadro nesta máquina. Sobrando muito, liga o que o padrão deixa de fora:
  // sombras com 3 e 4 jogadores e resolução cheia em tela de alta densidade.
  calibrar() {
    const gl = this.r.getContext(), px = new Uint8Array(4)
    const espera = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const medir = () => { this.desenhar(0, 1); espera(); const t = performance.now(); for (let i = 0; i < 2; i++) this.desenhar(0, 1); espera(); return (performance.now() - t) / 2 }
    this.teto = Math.max(this.escala, Math.min(window.devicePixelRatio || 1, 1.5))
    if (medir() > 7) return
    if (this.cams.length > 2) { this.sombrear(true); if (medir() > 11) this.sombrear(false) }
    const antes = this.escala, cheia = Math.min(window.devicePixelRatio || 1, 2)
    if (cheia <= antes) return
    this.escala = cheia
    this.ajustar()
    if (medir() > 11) { this.escala = antes; this.ajustar() } else this.teto = cheia
  }
  definirFocos(focos) {
    this.travado = false // outra divisão de tela, outro custo: mede de novo
    this.prova = null
    this.lider = { id: null, candidato: null, desde: 0 }
    this.cams = focos.map((id) => ({ id, cam: new THREE.PerspectiveCamera(64, 1, 0.3, 1700), ang: null, turbo: 0, treme: 0, y: null }))
    this.sombrear(!this.leve && focos.length <= 2)
  }
  sombrear(sombra) {
    this.mundo.simples(!sombra)
    this.r.shadowMap.enabled = sombra
    const s = this.mundo.sol
    s.castShadow = sombra
    s.shadow.mapSize.setScalar(this.cams.length === 1 ? 2048 : 1024)
    Object.assign(s.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 260 })
    s.shadow.camera.updateProjectionMatrix()
    s.shadow.bias = -0.0006
    s.shadow.normalBias = 0.06
  }
  guardar(k) { k.antes = { x: k.x, y: k.y, z: k.z, ang: k.ang, chao: k.chao } }

  evento(e) {
    this.efeitos.evento(e)
    const c = this.cams.find((q) => q.id === e.id || (q.id === '@lider' && q.filmado === e.id))
    if (c && (e.tipo === 'golpe' || e.tipo === 'batida' || e.tipo === 'choque' || e.tipo === 'congelou')) c.treme = e.tipo === 'golpe' ? 0.6 : 0.25
  }
  cameraId(id) { return this.cams.find((c) => c.id === id)?.filmado ?? this.cams.find((c) => c.id === id)?.id }

  pose = (k) => {
    const a = k.antes, f = this.fracao, p = k.pose ?? (k.pose = {})
    p.x = a.x + (k.x - a.x) * f
    p.y = a.y + (k.y - a.y) * f
    p.z = a.z + (k.z - a.z) * f
    p.chao = a.chao + (k.chao - a.chao) * f
    p.ang = a.ang + angDif(k.ang - a.ang) * f
    const via = k.corte ? this.corrida.pista.atalho : this.corrida.pista, { s, idx } = k.corte ?? k
    const sobe = (alturaEm(via, s + 1.4) - alturaEm(via, s - 1.4)) / 2.8
    const alvo = k.noAr ? -Math.max(-0.5, Math.min(0.4, k.vy * 0.03)) : -Math.atan(sobe * Math.cos(k.ang - via.ang[idx]))
    p.rampa = (p.rampa ?? alvo) + (alvo - (p.rampa ?? alvo)) * 0.2
    return p
  }

  // fracao: quanto do próximo passo da simulação já se passou (0 a 1)
  desenhar(dt, fracao) {
    this.fracao = fracao
    this.tempo += dt
    this.intro += dt
    this.mundo.animar(this.tempo)
    this.frota.atualizar(this.pose, dt, this.tempo)
    this.efeitos.atualizar(this.pose, dt, this.tempo, this.mundo.tema.acost)
    const quadros = this.quadros ?? QUADROS[this.cams.length]
    this.cams.forEach((c, i) => this.moverCamera(c, dt, (quadros[i][2] * this.larg) / (quadros[i][3] * this.alt)))
    this.frota.paraCameras(this.cams.map((c) => c.cam), this.r.shadowMap.enabled ? 15 : 8)
    this.r.setScissorTest(true)
    this.cams.forEach((c, i) => {
      const [x, y, w, h] = quadros[i]
      const px = Math.round(x * this.larg), pw = Math.round(w * this.larg), ph = Math.round(h * this.alt), py = this.alt - Math.round(y * this.alt) - ph
      this.r.setViewport(px, py, pw, ph)
      this.r.setScissor(px, py, pw, ph)
      this.r.clear()
      this.efeitos.pontos.material.uniforms.alt.value = (ph * this.escala) / Math.tan((c.cam.fov * Math.PI) / 360) / 2
      if (this.r.shadowMap.enabled) {
        // encaixa a sombra numa grade pra borda não ficar tremendo enquanto anda
        const g = 2
        V.set(Math.round(c.foco.x / g) * g, c.foco.y, Math.round(c.foco.z / g) * g)
        this.mundo.sol.target.position.copy(V)
        this.mundo.sol.position.copy(V).addScaledVector(this.mundo.dirSol, 120)
      }
      this.r.render(this.cena, c.cam)
    })
    this.r.setScissorTest(false)
    this.regular(dt)
  }

  moverCamera(c, dt, aspecto) {
    let k = this.corrida.porId[c.id]
    if (c.id === '@lider') {
      this.lider = liderComHisterese(this.lider, this.corrida.ordem, performance.now())
      k = this.corrida.porId[this.lider.id] ?? this.corrida.ordem[0]
      if (c.filmado !== k.id) { c.filmado = k.id; c.ang = null; c.volta = 0 }
    }
    if (k.eliminado && !this.podio) {
      // eliminado vira espectador: depois da explosão, a câmera passa a seguir quem está liderando
      c.fora = (c.fora ?? 0) + dt
      if (c.fora > 2.4) {
        k = this.corrida.ordem.find((o) => !o.eliminado && !o.chegou) ?? this.corrida.ordem[0]
        if (c.vendo !== k.id) { c.vendo = k.id; c.ang = null }
      }
    }
    const p = k.pose ?? this.pose(k)
    const pista = this.corrida.pista
    const largada = this.corrida.fase === 'largada' && this.corrida.tempo < -3
    c.foco = p
    // NaN no estado suavizado não sai sozinho e deixa o quadro do jogador preto: recomeça a câmera
    if (![c.ang ?? 0, c.y ?? 0, c.turbo, c.treme, c.tam ?? 0, c.volta ?? 0].every(Number.isFinite)) {
      console.warn('kart: câmera inválida, reiniciando', { id: c.id, ang: c.ang, y: c.y, turbo: c.turbo, treme: c.treme, tam: c.tam, volta: c.volta })
      c.ang = null; c.turbo = 0; c.treme = 0; c.tam = 0; c.volta = 0
    }
    const dir = p.ang + angDif(k.dir - p.ang) * 0.35
    if (c.ang === null) { c.ang = dir; c.y = p.chao }
    c.ang += angDif(dir - c.ang) * Math.min(1, dt * (k.rodando > 0 ? 1.2 : 6))
    c.y += (Math.max(p.chao, p.chao + (p.y - p.chao) * 0.75) - c.y) * Math.min(1, dt * 9)
    c.turbo += ((k.turbo > 0 || k.invencivel > 0 || k.jato > 0 ? 1 : 0) - c.turbo) * Math.min(1, dt * 5)
    c.treme = Math.max(0, c.treme - dt)
    const estreito = aspecto < 1.1 ? 1 : 0
    c.tam = (c.tam ?? 0) + ((k.gigante > 0 ? 1 : 0) - (c.tam ?? 0)) * Math.min(1, dt * 5)
    const longe = 6.3 + c.turbo * 0.9 + estreito * 0.6 + c.tam * 3.6
    c.cam.colado = 17 * (longe / 6.3) ** 2
    if (this.podio) {
      const o = this.podio, a = o.ang + Math.PI + Math.sin(this.tempo * 0.35) * 0.5
      c.cam.position.set(o.x + Math.sin(a) * 11, o.y + 4.2, o.z + Math.cos(a) * 11)
      W.set(o.x, o.y + 2.2, o.z)
    } else if (this.vitrine) {
      const a = this.tempo * 0.25 + Math.PI
      c.cam.position.set(p.x + Math.sin(a) * 7.5, p.y + 2.6, p.z + Math.cos(a) * 7.5)
      W.set(p.x, p.y + 0.9, p.z)
    } else if (k.chegou || largada) {
      // depois de chegar (e no comecinho) a câmera passeia em volta
      c.volta = (c.volta ?? 0) + dt * 0.5
      const a = largada ? p.ang + 2.5 - (this.corrida.tempo + 4.2) * 1.1 : p.ang + c.volta
      const r = largada ? 9 : 7
      c.cam.position.set(p.x + Math.sin(a) * r, p.y + 3, p.z + Math.cos(a) * r)
      const q = pontoEm(pista, k.s, 0)
      c.cam.position.y = Math.max(c.cam.position.y, q.y + 1.5)
      W.set(p.x, p.y + 0.9, p.z)
      c.ang = dir
    } else {
      c.cam.position.set(p.x - Math.sin(c.ang) * longe, c.y + 2.95 + c.tam * 1.7, p.z - Math.cos(c.ang) * longe)
      W.set(p.x + Math.sin(c.ang) * 5.5, c.y + 1.15, p.z + Math.cos(c.ang) * 5.5)
    }
    if (c.treme > 0) { c.cam.position.x += (Math.random() - 0.5) * c.treme * 0.6; c.cam.position.y += (Math.random() - 0.5) * c.treme * 0.6 }
    c.cam.fov = (estreito ? 72 : 62) + c.turbo * 11
    c.cam.aspect = aspecto
    c.cam.lookAt(W)
    if (k.drift) c.cam.rotateZ(k.drift * 0.018)
    c.cam.updateProjectionMatrix()
  }

  // Pódio depois da largada: 1º no meio, 2º e 3º dos lados, o resto some da pista.
  montarPodio(ids) {
    const o = pontoEm(this.corrida.pista, 24, 0)
    const lados = [[0, 2.1, '#ffc93a'], [-3.6, 1.35, '#cfd8e6'], [3.6, 0.85, '#d98d4f']]
    this.podio = { x: o.x, y: o.y, z: o.z, ang: o.ang }
    const frente = o.ang + Math.PI
    this.corrida.projeteis = []
    this.corrida.oleos = []
    for (const k of this.corrida.karts) {
      const i = ids.indexOf(k.id)
      Object.assign(k, { eliminado: i < 0 ? 1 : 0, v: 0, volante: 0, drift: 0, turbo: 0, invencivel: 0, gigante: 0, jato: 0, ima: 0, congelado: 0, grudado: 0, achatado: 0, corte: null, escudo: 0, rodando: 0, lento: 0, manobra: 0, noAr: false, fora: false, vacuo: 0 })
      if (i < 0) { k.vis.some = 0; continue }
      const [dx, h] = lados[i]
      k.comemora = true
      k.x = o.x + Math.cos(frente) * dx
      k.z = o.z - Math.sin(frente) * dx
      k.y = k.chao = o.y + h
      k.ang = k.dir = frente
      this.guardar(k)
      const bloco = new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 4.2), new THREE.MeshStandardMaterial({ color: lados[i][2], roughness: 0.35, metalness: 0.3 }))
      bloco.position.set(k.x, o.y + h / 2, k.z)
      bloco.rotation.y = frente
      bloco.castShadow = bloco.receiveShadow = true
      this.cena.add(bloco)
    }
    this.definirFocos([ids[0]])
  }

  // Baixa a resolução pra manter a corrida lisa em notebook fraco. Só mantém a queda se ela melhorar mesmo:
  // tela travada em 30 Hz ou processador ocupado não melhora com menos pixels, então aí volta ao que era.
  regular(dt) {
    if (this.podio && Math.random() < 0.05) { const o = this.podio; this.efeitos.explode(o.x + (Math.random() - 0.5) * 12, o.y + 5 + Math.random() * 3, o.z + (Math.random() - 0.5) * 6, ['#ffd23a', '#ff4fd8', '#39f2ff', '#7dff9a'], 30, 7) }
    if (dt > 0.2 || this.intro < 3 || this.travado) return
    this.soma += dt
    if (++this.quadrosMedidos < 60) return
    const media = this.soma / this.quadrosMedidos
    this.soma = this.quadrosMedidos = 0
    if (this.prova) {
      const { escala, media: antes, sobe } = this.prova
      this.prova = null
      if (sobe) { if (media > 1 / 55) { this.escala = this.teto = escala; this.ajustar() } return }
      if (media > antes * 0.93) { this.escala = escala; this.travado = true; this.ajustar(); return }
    }
    if (media > 1 / 48 && this.escala > 0.55) {
      this.prova = { escala: this.escala, media }
      this.escala = Math.max(0.55, this.escala * 0.82)
      this.ajustar()
    }
    // caiu por um soluço e já faz 8 s que está liso: tenta subir de volta; se pesar, fica onde estava
    this.folga = media < 1 / 57 ? (this.folga ?? 0) + 1 : 0
    if (this.folga >= 8 && this.escala < this.teto - 0.01) {
      this.folga = 0
      this.prova = { escala: this.escala, sobe: true }
      this.escala = Math.min(this.teto, this.escala / 0.82)
      this.ajustar()
    }
  }

  limpar() {
    this.podio = null
    this.vitrine = false
    this.cena?.traverse((q) => {
      q.geometry?.dispose()
      for (const m of [q.material].flat()) if (m) { m.map?.dispose(); m.dispose() }
      if (q.isInstancedMesh) q.dispose()
      q.shadow?.map?.dispose?.()
    })
    this.ambiente?.dispose()
    this.cena = null
  }
  destruir() { this.limpar(); this.r.dispose() }
}

// Roda a simulação em passo fixo e desenha entre um passo e outro.
export class Relogio {
  constructor() { this.sobra = 0 }
  avancar(corrida, palco, dt, entradas, aoEvento, velocidade = 1) {
    this.sobra = Math.min(this.sobra + dt * velocidade, 0.12 * velocidade)
    while (this.sobra >= PASSO) {
      for (const k of corrida.karts) palco.guardar(k)
      corrida.passo(entradas)
      for (const e of corrida.lerEventos()) { palco.evento(e); aoEvento?.(e) }
      this.sobra -= PASSO
    }
    return this.sobra / PASSO
  }
}
