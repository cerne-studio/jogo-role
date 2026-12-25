import * as THREE from 'three'
import { CARANGUEJO } from '../minigames/caranguejo.js'
import { ferramentas, luzes } from './tabuleiro3d.js'
import { CORES } from './layout.js'

const X0 = -9, X1 = 9

export function montarCorrida() {
  const cena = new THREE.Scene(), f = ferramentas()
  cena.background = new THREE.Color('#7dd3fc')
  luzes(cena)
  f.caixa(cena, '#e8cf94', 28, 1, 16, 0, -.5, 0)
  f.caixa(cena, '#0e7490', 200, 1, 80, 0, -1, -46)
  f.caixa(cena, '#ffffff', .25, .05, 12, X0 - 1.2, .02, 0)
  for (let i = 0; i < 24; i++) for (let c = 0; c < 2; c++) f.caixa(cena, (i + c) % 2 ? '#111827' : '#ffffff', .5, .05, .5, X1 + 1.2 + c * .5, .02, -5.75 + i * .5)
  const luzesLargada = [-1.6, 0, 1.6].map(x => f.bola(cena, '#334155', .55, x, 4, -6))

  const caranguejos = Object.fromEntries(Object.entries(CORES).map(([id, cor]) => {
    const g = new THREE.Group(), corpo = new THREE.Group()
    g.add(corpo)
    f.bola(corpo, cor, .9, 0, .75, 0).scale.set(1.25, .6, .9)
    for (const x of [-.3, .3]) { f.cil(corpo, cor, .07, .07, .5, x, 1.35, .35); f.bola(corpo, '#ffffff', .2, x, 1.65, .35); f.bola(corpo, '#111827', .1, x, 1.65, .53) }
    for (const lado of [-1, 1]) {
      f.bola(corpo, cor, .38, lado * 1.25, 1.1, .7).scale.set(1, .8, .8)
      for (const z of [-.4, 0, .4]) f.cil(corpo, cor, .08, .05, .9, lado * 1.25, .4, z).rotation.z = lado * .8
    }
    const time = f.malha(g, new THREE.TorusGeometry(1.55, .12, 8, 32), '#ffffff', 0, .08, 0)
    time.rotation.x = Math.PI / 2
    const escuro = new THREE.Mesh(time.geometry, new THREE.MeshLambertMaterial({ color: '#111827' }))
    escuro.rotation.x = Math.PI / 2; escuro.position.y = .08; g.add(escuro)
    cena.add(g)
    return [id, { g, corpo, times: [time, escuro], x: X0 }]
  }))
  let atual = null

  return {
    cena,
    atualizar(corrida, tempo, dt) {
      const nova = atual !== corrida
      atual = corrida
      const ids = corrida.participantes, vao = ids.length > 2 ? 2.8 : 4
      for (const [id, c] of Object.entries(caranguejos)) {
        const i = ids.indexOf(id)
        c.g.visible = i >= 0
        if (i < 0) continue
        const alvo = X0 + (X1 - X0) * Math.min(1, corrida.scores[id] / corrida.distancia)
        const antes = c.x
        c.x = nova ? alvo : c.x + (alvo - c.x) * Math.min(1, dt / 150)
        const andando = Math.abs(c.x - antes) > .005
        c.g.position.set(c.x, 0, (i - (ids.length - 1) / 2) * vao)
        c.corpo.position.y = andando ? Math.abs(Math.sin(tempo * 18)) * .25 : 0
        c.corpo.rotation.z = andando ? Math.sin(tempo * 18) * .1 : 0
        const time = corrida.timeDo(id)
        c.times.forEach((m, n) => { m.visible = time === n })
      }
      const acesas = corrida.fase === 'contagem' ? Math.min(3, 1 + Math.floor(corrida.tempo / (CARANGUEJO.CONTAGEM_MS / 3))) : 0
      luzesLargada.forEach((l, i) => {
        l.visible = corrida.fase === 'contagem' || corrida.tempo < CARANGUEJO.CONTAGEM_MS + 800
        l.material = i < acesas ? vermelho : corrida.fase === 'contagem' ? apagado : verde
      })
    },
    materiaisSoltos: () => [vermelho, verde, apagado],
  }
}

const vermelho = new THREE.MeshBasicMaterial({ color: '#ef4444' })
const verde = new THREE.MeshBasicMaterial({ color: '#22c55e' })
const apagado = new THREE.MeshBasicMaterial({ color: '#334155' })
