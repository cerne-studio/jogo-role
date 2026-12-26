import * as THREE from 'three'
import { montarTabuleiro } from './tabuleiro3d.js'
import { montarCorrida } from './corrida3d.js'
import { criarCamera, FOV } from './camera.js'
import { ALTO } from './layout.js'
import { definirLeveza, levezaPara } from './personagens/boneco.js'
import { personagemDe } from './personagens/escolha.js'

const DECISAO_PERTO = ['turno', 'caminho', 'loja', 'trofeu', 'duelo']
const FIM_DE_CORRIDA = ['minigame', 'duelo', 'dueloEmpate'] // as moedas do prêmio já aparecem no tabuleiro, sobre o personagem
const CABECA = ALTO + 1.15 // acima da casa: onde nascem os números sobre o personagem

// Um renderer, duas cenas. Só LÊ o anfitrião, a cada quadro.
export class PalcoParty {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true })
    try {
      this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      this.corrida = montarCorrida()
      // Reflexo azulado do céu, separado da luz do sol da maquete (a intensidade fica em cenario/base.js).
      const pmrem = new THREE.PMREMGenerator(this.r)
      const ambiente = new THREE.Scene()
      ambiente.background = new THREE.Color('#cfe0f2')
      this.ambiente = pmrem.fromScene(ambiente, .04)
      pmrem.dispose()
      this.corrida.cena.environment = null
    } catch (erro) {
      this.ambiente?.dispose()
      this.r.dispose(); this.r.forceContextLoss(); throw erro
    }
    this.cam = new THREE.PerspectiveCamera(FOV, 1, .5, 400)
    this.camera = criarCamera()
    this.tempo = 0
    this.ponto = new THREE.Vector3(); this.emProva = null
    this.pres = null; this.t = 0
    this.prova = null; this.segurar = 0
  }

  // O mapa e o tamanho da mesa vêm da sala; trocar qualquer um refaz o tabuleiro.
  prepararMapa(estado) {
    const mapa = estado?.tabuleiroId ?? 'santos', leve = levezaPara(estado?.ordem?.length ?? 4, mapa === 'brasil'), elenco = (estado?.ordem ?? []).map(id => id + personagemDe(id)).sort().join()
    if (this.tabuleiro && this.mapa === mapa && this.leve === leve && this.elenco === elenco) return
    if (this.tabuleiro) { this.tabuleiro.dispose(); this.limpar([this.tabuleiro.cena]) }
    this.mapa = mapa; this.leve = leve; this.elenco = elenco; definirLeveza(leve)
    this.tabuleiro = montarTabuleiro(mapa); this.tabuleiro.cena.environment = this.ambiente.texture
    this.camera = criarCamera(); this.pres = null
  }

  ajustar(w, h) {
    if (!w || !h) return
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
  }

  configurarTabuleiro() {
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 1
    this.r.shadowMap.enabled = true
    this.r.shadowMap.type = THREE.PCFShadowMap
  }

  configurarCorrida() {
    this.r.toneMapping = THREE.NoToneMapping
    this.r.toneMappingExposure = 1
    this.r.shadowMap.enabled = false
    this.corrida.cena.environment = null
  }

  // Relógio da apresentação: o mesmo do anfitrião; congela na pausa e nunca volta.
  momento(h) {
    const pres = h.fase !== 'lobby' && h.apresentacao.length ? h.apresentacao : null
    if (!pres) { this.pres = null; return null }
    const total = pres.at(-1).fim
    const bruto = Math.max(0, Math.min(total, h.clock() - (h.ocupadoAte - total)))
    if (pres !== this.pres) { this.pres = pres; this.t = bruto } else if (!h.pausada) this.t = Math.max(this.t, bruto)
    return pres
  }

  vista(h, pres) {
    const estado = h.estadoExibido()
    const casas = Object.fromEntries(Object.entries(estado.jogadores).map(([id, j]) => [id, j.casa]))
    let trofeu = estado.trofeuCasa, salto = null, ativo = null, evento = null
    if (pres) {
      for (const ev of pres) {
        if (ev.inicio > this.t) break
        const acabou = ev.fim <= this.t
        if (!acabou) evento = ev
        if (ev.tipo === 'trofeuMudou') trofeu = ev.casa
        if (ev.tipo === 'passo') {
          if (acabou) casas[ev.jogador] = ev.para
          else salto = { jogador: ev.jogador, de: ev.de, para: ev.para, k: (this.t - ev.inicio) / (ev.fim - ev.inicio), teleporte: ev.origem === 'passe' }
        }
      }
      ativo = evento?.jogador || null
    } else if (h.fase !== 'lobby' && estado.fase !== 'fim' && DECISAO_PERTO.includes(estado.decisao?.tipo)) ativo = estado.decisao.jogador
    const caminho = !pres && ativo && estado.decisao.tipo === 'caminho' ? estado.decisao.opcoes.map(o => o.casa) : null
    const vencedores = !pres && estado.fase === 'fim' ? estado.resultadoFinal?.vencedores : null
    return { mapa: estado.tabuleiroId ?? 'santos', casas, trofeu, salto, ativo, evento, agora: this.t, decisao: pres ? null : estado.decisao?.tipo, caminho, vencedores, encenar: h.encenar }
  }

  // A corrida some do anfitrião assim que acaba; guardamos o último quadro durante o anúncio.
  provaVisivel(h, pres, evento, dt) {
    if (h.fase === 'lobby') return (this.prova = null)
    if (!pres && h.corrida && h.corrida.id === h.estado.decisao?.id) {
      this.prova = h.corrida; this.segurar = 1500
    } else if (this.prova) {
      if (pres) {
        if (!(evento && FIM_DE_CORRIDA.includes(evento.tipo))) this.prova = null
      } else if ((this.segurar -= dt) <= 0) this.prova = null
    }
    return this.prova
  }

  quadro(h, dt) {
    this.tempo += dt / 1000
    if (h) this.prepararMapa(h.estadoExibido())
    const pres = h && this.momento(h)
    const vista = h && this.vista(h, pres)
    const prova = this.emProva = h && this.provaVisivel(h, pres, vista.evento, dt)
    if (prova) {
      const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
      this.configurarCorrida()
      this.corrida.atualizar(prova, this.tempo, dt)
      // cabe a pista inteira (largada e chegada, ±12) em qualquer proporção
      const d = Math.max(6.8 / tan, 12.3 / (tan * this.cam.aspect) + 3.2)
      this.cam.position.set(0, d * .65, d * .76)
      this.cam.lookAt(0, 0, -.5)
      this.r.render(this.corrida.cena, this.cam)
      this.camera.cortar()
      return
    }
    this.configurarTabuleiro()
    if (vista) this.tabuleiro.atualizar(vista, this.tempo, dt)
    const { tipo, olho, mira } = this.camera.atualizar({ vista, noLobby: h?.fase === 'lobby', posicao: this.tabuleiro.posicao, aspecto: this.cam.aspect, dt })
    this.tabuleiro.seguir(mira, ['geral', 'visao', 'bifurcacao', 'abertura'].includes(tipo))
    this.tabuleiro.revelar(olho, ['trofeu', 'evento', 'abertura', 'visao'].includes(tipo) ? null : vista?.ativo)
    // a demonstração pode fixar a câmera (h.olhar)
    this.cam.position.copy(h?.olhar?.olho ?? olho)
    const alvo = h?.olhar?.mira ?? mira
    this.cam.lookAt(alvo.x, alvo.y, alvo.z)
    this.r.render(this.tabuleiro.cena, this.cam)
  }

  // Ponto acima da cabeça do jogador, em fração da tela (0 a 1). Nulo sem personagem à vista.
  naTela(id) {
    const p = !this.emProva && this.tabuleiro?.posicao(id)
    return p ? this.projetar(p.x, p.y + CABECA, p.z) : null
  }
  // Qualquer ponto do mapa, em fração da tela.
  projetar(x, y, z) {
    if (this.emProva) return null
    this.ponto.set(x, y, z).project(this.cam)
    return this.ponto.z < 1 ? { x: (this.ponto.x + 1) / 2, y: (1 - this.ponto.y) / 2 } : null
  }

  limpar(cenas, extras = []) {
    const coisas = new Set(extras)
    const texturas = new Set()
    for (const cena of cenas) cena.traverse(o => {
      if (o.geometry) coisas.add(o.geometry)
      for (const mat of [o.material].flat()) {
        if (!mat) continue
        coisas.add(mat)
        for (const valor of Object.values(mat)) if (valor?.isTexture) texturas.add(valor)
      }
      o.shadow?.map?.dispose?.()
    })
    for (const textura of texturas) textura.dispose()
    for (const c of coisas) c.dispose()
  }

  dispose() {
    this.tabuleiro?.dispose() // antes da varredura: a geometria dos personagens é dividida e tem contagem própria
    this.limpar([this.tabuleiro?.cena, this.corrida.cena].filter(Boolean), this.corrida.materiaisSoltos())
    this.ambiente?.dispose()
    this.r.shadowMap.dispose?.()
    this.r.dispose()
    this.r.forceContextLoss()
  }
}
