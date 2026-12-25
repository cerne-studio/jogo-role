import * as THREE from 'three'
import { CORES } from '../cena/layout.js'
import { caixa, criarObra, geoPalmeira, macia, matriz, repetir } from '../cena/cenario/pecas.js'
import { criarBoneco } from '../cena/personagens/boneco.js'
import { ELENCO } from '../cena/personagens/elenco.js'
import { criarAgua, criarArena } from '../minigames/arena.js'
import { LARGURA, lugares } from './lugares.js'

const ATRASO = 420, SOBE = 900 // ms entre um degrau e o próximo; ms que cada um leva para subir
const CORPO = 2.5 // folga sobre o degrau: personagem mais o pulo
const CHAO = -1.5 // espaço embaixo dos degraus para a legenda da tela
const molejo = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2)

function placaNumero(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')
  g.font = '900 118px Geist, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff4dc'
  g.fillText(String(n), 64, 70)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

// Pódio na areia: cada um sobe com o seu degrau, do último para o primeiro, e todo mundo comemora.
// Montar custa caro (cada personagem ~0,4 s), então `preparar` anda uma etapa por vez, escondido.
export class CenaPodio {
  constructor(canvas, ranking, { calmo = false, aoVaga } = {}) {
    this.calmo = calmo; this.aoVaga = aoVaga; this.ranking = ranking; this.degraus = []; this.texturas = []; this.t = 0; this.festa = 0; this.morto = false
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true })
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 220)
    this.jogo = { participantes: ranking.map(l => l.jogador) }
  }

  etapas() {
    const vagas = lugares(this.ranking), meio = vagas.length * LARGURA / 2
    return [
      () => {
        this.arena = criarArena({
          ceu: '#2a8fe0', horizonte: '#ffe3b5', luz: ['#fff6e6', '#d9b98a', 1.1],
          sol: { cor: '#ffe9c4', forca: 2.8, de: [-7, 13, 12], alcance: 9 },
          olho: [0, .16, 1], mira: [0, 1.9, 0],
          pontos: () => [[-meio, CHAO, 1.2], [meio, CHAO, 1.2], ...vagas.flatMap(v => [[v.x - 1, v.altura + CORPO, 0], [v.x + 1, v.altura + CORPO, 0]])],
        })
        const { cena, mat } = this.arena
        const ambiente = new THREE.Scene(); ambiente.background = new THREE.Color('#cfe0f2')
        const pmrem = new THREE.PMREMGenerator(this.r); this.ambiente = pmrem.fromScene(ambiente, .04); pmrem.dispose()
        cena.environment = this.ambiente.texture
        const obra = criarObra()
        obra.poe(caixa(90, 1, 22), '#efd49a', [0, -.5, 3], { sombra: false })
        obra.poe(caixa(90, 1, 3), '#d9b77c', [0, -.62, -9], { sombra: false }) // areia molhada
        obra.fechar(cena, mat)
        repetir(cena, geoPalmeira(), mat, [matriz(-meio - 4.2, 0, -4.5, 1.1, 1.1, 1.1, .4), matriz(meio + 4.4, 0, -5, 1.2, 1.2, 1.2, 2.2), matriz(-meio - 8, 0, -6.5, 1, 1, 1, 1.4), matriz(meio + 8.5, 0, -6, .95, .95, .95, 3)])
        this.agua = criarAgua(cena, { cor: '#1fa3c4', y: -.5 })
      },
      ...vagas.map(v => () => this.porDegrau(v)),
    ]
  }

  porDegrau(v) {
    const { cena, mat } = this.arena, cor = CORES[v.jogador], grupo = new THREE.Group(), obra = criarObra()
    obra.poe(macia(LARGURA - .08, v.altura + .6, 2.2, .12), cor, [0, v.altura / 2 - .4, 0])
    obra.poe(macia(LARGURA + .06, .24, 2.36, .1), '#fff4dc', [0, v.altura - .12, 0])
    obra.fechar(grupo, mat)
    const lado = Math.min(1.5, v.altura - .3), textura = placaNumero(v.posicao)
    const numero = new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshBasicMaterial({ map: textura, transparent: true, toneMapped: false }))
    numero.position.set(0, (v.altura - .24) / 2, 1.12); grupo.add(numero)
    this.texturas.push(textura)
    grupo.position.x = v.x
    const boneco = criarBoneco(ELENCO[Object.keys(CORES).indexOf(v.jogador)].id, { cor, escala: 1 })
    cena.add(grupo, boneco.grupo)
    this.degraus.push({ ...v, grupo, boneco })
    // último lugar sobe primeiro; empatados sobem juntos
    const ordem = [...new Set(this.ranking.map(l => l.posicao))].sort((a, b) => b - a)
    this.degraus.at(-1).atraso = 250 + ordem.indexOf(v.posicao) * ATRASO
    this.auge = 250 + (ordem.length - 1) * ATRASO + SOBE
  }

  async preparar() {
    for (const etapa of this.etapas()) {
      await new Promise(ok => setTimeout(ok, 40))
      if (this.morto) return false
      etapa()
    }
    this.posicionar(0)
    await this.r.compileAsync(this.arena.cena, this.cam)
    return !this.morto
  }

  posicionar(dt) {
    for (const d of this.degraus) {
      const k = this.calmo ? 1 : molejo((this.t - d.atraso) / SOBE), some = (1 - k) * (d.altura + CORPO)
      d.grupo.position.y = -some
      d.boneco.atualizar({ x: d.x, y: d.altura - some, z: 0, acao: 'comemorar', k: 0, rumo: 0, altura: 0 }, dt)
    }
  }

  quadro(dt) {
    this.t += dt
    this.posicionar(dt)
    this.agua?.(this.t / 1000)
    const { particulas, cena } = this.arena
    this.festa -= dt
    if (!this.calmo && this.t > this.auge - 300 && this.festa <= 0) {
      this.festa = 420
      const donos = this.degraus.filter(d => d.posicao === 1), d = donos[Math.floor(Math.random() * donos.length)]
      const cor = [CORES[d.jogador], '#ffc928', '#fff4dc'][Math.floor(Math.random() * 3)]
      particulas.soltar(d.x + (Math.random() - .5) * 3, d.altura + 2.2, -.6, cor, { quantas: 14, forca: 3, sobe: 4, vida: 1600 })
    }
    particulas.atualizar(dt)
    this.arena.enquadrar(this.cam, this.jogo)
    if (this.vagaMudou) { // largura de um degrau, em px, na face da frente
      this.vagaMudou = false
      const p = x => new THREE.Vector3(x, 0, 1.2).project(this.cam).x
      this.aoVaga?.((p(LARGURA / 2) - p(-LARGURA / 2)) / 2 * this.largura)
    }
    this.r.render(cena, this.cam)
  }

  ajustar(w, h) {
    if (!w || !h) return
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
    this.largura = w; this.vagaMudou = true
  }

  dispose() {
    this.morto = true
    for (const d of this.degraus) d.boneco.dispose()
    this.texturas.forEach(t => t.dispose())
    this.arena?.dispose(); this.ambiente?.dispose()
    this.r.dispose(); this.r.forceContextLoss()
  }
}
