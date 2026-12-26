import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Pelada na Praia: dois times, uma bola. Encostar conduz; o botão chuta forte.
export const FUTEBOL = { DURACAO: 45000, X: 9.2, Z: 5.4, GOL: 2.1, CORPO: .5, BOLA: .36, VEL: 4.8, CHUTE: 13.5, TOQUE: 5.6, RECARGA: 520, PAUSA: 1500 }
const C = FUTEBOL

export class Futebol extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('futebol', decisao, { ...opcoes, duracao: C.DURACAO })
    this.gols = [0, 0]; this.golEm = null
    this.participantes.forEach(id => { this.bonecos[id] = { y: 0, k: 0, acao: 'parado', livreEm: 0, chutouEm: -9999, ruido: 0, pensaEm: 0 } })
    this.formar()
  }
  lado(id) { const t = this.timeDo(id); return t === null || t < 0 ? this.participantes.indexOf(id) % 2 : t } // 0 ataca para +x
  formar() {
    this.bola = { x: 0, z: 0, vx: 0, vz: 0, giro: 0 }
    for (const l of [0, 1]) { const time = this.participantes.filter(id => this.lado(id) === l); time.forEach((id, i) => Object.assign(this.bonecos[id], { x: (l ? 1 : -1) * (3 + (i % 2) * 3), z: time.length === 1 ? 0 : (i - (time.length - 1) / 2) * 2.4, rumo: l ? -Math.PI / 2 : Math.PI / 2 })) }
  }
  passo(s) {
    const agora = this.jogado, q = this.bola
    if (this.golEm !== null) {
      for (const id of this.participantes) this.bonecos[id].acao = this.lado(id) === this.golDe ? 'comemorar' : 'triste'
      if (agora >= this.golEm + C.PAUSA) { this.golEm = null; this.formar() }
      return
    }
    for (const id of this.participantes) this.andar(id, s, { vel: C.VEL })
    const todos = this.participantes.map(id => this.bonecos[id])
    separar(todos, C.CORPO)
    for (const b of todos) { b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, -C.Z, C.Z) }
    for (const id of this.participantes) {
      const b = this.bonecos[id], dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz) || .01
      const quer = this.valendo && this.apertou(id)
      if (quer && d < 1.55 && agora >= b.livreEm) { // chute: para onde a pessoa está virada, puxado um pouco pela bola
        this.gastarAperto(id); b.livreEm = agora + C.RECARGA; b.chutouEm = agora
        const fx = Math.sin(b.rumo) * .75 + dx / d * .25, fz = Math.cos(b.rumo) * .75 + dz / d * .25, n = Math.hypot(fx, fz) || 1
        q.vx = fx / n * C.CHUTE; q.vz = fz / n * C.CHUTE
      } else if (d < C.CORPO + C.BOLA) {
        const f = C.CORPO + C.BOLA - d; q.x += dx / d * f; q.z += dz / d * f
        const anda = this.entradas[id].dir ? C.TOQUE : 1.5
        if (agora - b.chutouEm > 160) { q.vx = dx / d * anda; q.vz = dz / d * anda }
      }
    }
    const freio = Math.exp(-s * 1.15)
    q.x += q.vx * s; q.z += q.vz * s; q.vx *= freio; q.vz *= freio; q.giro += Math.hypot(q.vx, q.vz) * s
    if (Math.abs(q.z) > C.Z - C.BOLA) { q.z = Math.sign(q.z) * (C.Z - C.BOLA); q.vz *= -.75 }
    if (Math.abs(q.x) > C.X - C.BOLA) {
      if (Math.abs(q.z) < C.GOL) {
        if (Math.abs(q.x) > C.X + .5 && this.valendo) {
          const quem = q.x > 0 ? 0 : 1
          this.gols[quem]++; this.golEm = agora; this.golDe = quem; q.vx = q.vz = 0
          for (const id of this.participantes) this.scores[id] = this.gols[this.lado(id)]
        }
      } else { q.x = Math.sign(q.x) * (C.X - C.BOLA); q.vx *= -.75 }
    }
  }
  recado() { return `${this.gols[0]} x ${this.gols[1]}` }
  placar(id) { return this.gols[this.lado(id)] }
  pensar(id, sorte) {
    const b = this.bonecos[id], q = this.bola, l = this.lado(id), alvoX = l ? -C.X : C.X, agora = this.jogado
    if (agora >= b.pensaEm) { b.pensaEm = agora + entre(sorte, 300, 700); b.ruido = entre(sorte, -1, 1); b.lerdo = sorte() < .16 }
    if (b.lerdo) return null
    const time = this.participantes.filter(o => this.lado(o) === l), perto = [...time].sort((p, r) => Math.hypot(this.bonecos[p].x - q.x, this.bonecos[p].z - q.z) - Math.hypot(this.bonecos[r].x - q.x, this.bonecos[r].z - q.z)), vez = perto.indexOf(id)
    let x, z
    if (vez === 0) { // vai por trás da bola e empurra para o gol
      const gx = alvoX - q.x, gz = b.ruido * 1.6 - q.z, n = Math.hypot(gx, gz) || 1
      x = q.x - gx / n * .75; z = q.z - gz / n * .75
      const passou = (b.x - q.x) * Math.sign(gx) > .1
      if (passou) z += (b.z >= q.z ? 1 : -1) * 1.1
      const d = Math.hypot(q.x - b.x, q.z - b.z), mira = (Math.sin(b.rumo) * Math.sign(gx)) > .55
      if (d < 1.35 && mira) return { dir: direcaoDe(gx, gz), botao: agora >= b.livreEm && sorte() < .07 }
    } else if (vez === time.length - 1 && time.length > 1) { x = -alvoX * .82; z = prender(q.z * .55, -1.6, 1.6) } // último fica no gol
    else { x = q.x * .55 - alvoX * .1; z = (vez % 2 ? 1 : -1) * 2.6 + b.ruido }
    const dx = x - b.x, dz = z - b.z
    return { dir: Math.hypot(dx, dz) < .3 ? 0 : direcaoDe(dx, dz) }
  }
}
