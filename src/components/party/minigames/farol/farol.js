import { direcaoDe, DIRECOES, entre, Minigame, prender, separar } from '../base.js'

// Farol do Contrabando, 1 contra todos: quem está sozinho mexe a luz; os outros levam os baús até o barco no escuro.
export const FAROL = { DURACAO: 42000, X: 8.4, Z: 5, CORPO: .45, VEL: 4.6, PESO: .8, LUZ: 1.75, VEL_LUZ: 5.4, FLAGRA: 420, PRESO: 1900 }
const C = FAROL
export const BARCO = { x: -7.6, z: 4 }

export class Farol extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('farol', decisao, { ...opcoes, duracao: C.DURACAO })
    this.grupo = this.participantes.filter(id => id !== this.solo)
    this.grupo.forEach((id, i) => { this.bonecos[id] = { x: BARCO.x + 1 + (i % 4) * 1.05, z: BARCO.z - .4 - Math.floor(i / 4) * 1.1, y: 0, k: 0, rumo: Math.PI / 2, acao: 'parado', livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, bau: null, naLuz: 0, presoAte: 0, desvio: 0, pensaEm: 0 } })
    this.bonecos[this.solo] = { x: 7.6, z: -6.2, y: 0, k: 0, rumo: -.6, acao: 'parado', lx: 2, lz: 0, alvo: null, pensaEm: 0, ruido: 0 }
    this.meta = Math.round(this.grupo.length * 3.4 - 6); this.levados = 0; this.flagras = 0; this.contador = 0; this.baus = []
    for (let i = 0; i < Math.min(5, this.grupo.length + 1); i++) this.porBau()
  }
  porBau() { this.baus.push({ id: ++this.contador, x: entre(this.sorte, 1.5, C.X - .6), z: entre(this.sorte, -C.Z + .7, C.Z - .7), dono: null }) }
  passo(s) {
    const agora = this.jogado, f = this.bonecos[this.solo], [dx, dz] = DIRECOES[this.entradas[this.solo].dir]
    f.foco = agora < (f.focoAte ?? 0) // o botão estreita e acelera a luz por um instante
    if (this.valendo && agora >= (f.livreEm ?? 0) && this.apertou(this.solo)) { this.gastarAperto(this.solo); f.focoAte = agora + 900; f.livreEm = agora + 3200 }
    const v = C.VEL_LUZ * (f.foco ? 1.8 : 1)
    f.lx = prender(f.lx + dx * v * s, -C.X + 2.4, C.X); f.lz = prender(f.lz + dz * v * s, -C.Z, C.Z); f.rumo = Math.atan2(f.lx - f.x, f.lz - f.z)
    for (const id of this.grupo) {
      const b = this.bonecos[id]
      if (agora < b.presoAte) { b.acao = 'triste'; continue }
      this.andar(id, s, { vel: C.VEL * (b.bau ? C.PESO : 1), arranque: { vel: 9, ms: 230, recarga: 1700 } })
    }
    separar(this.grupo.map(id => this.bonecos[id]), C.CORPO)
    for (const id of this.grupo) {
      const b = this.bonecos[id]
      b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, -C.Z, C.Z)
      if (!this.valendo || agora < b.presoAte) continue
      const luz = Math.hypot(b.x - f.lx, b.z - f.lz) < C.LUZ
      b.naLuz = luz ? b.naLuz + s * 1000 : Math.max(0, b.naLuz - s * 1500)
      if (b.naLuz >= C.FLAGRA) {
        if (b.bau) { b.bau.dono = null; b.bau.x = b.x; b.bau.z = b.z; b.bau = null }
        this.flagras++; b.naLuz = 0; b.presoAte = agora + C.PRESO; b.voltaEm = agora
        Object.assign(b, { x: BARCO.x + .8, z: BARCO.z - .6 - (this.grupo.indexOf(id) % 4) * .9, arrancaAte: 0 })
        continue
      }
      if (!b.bau) { const q = this.baus.find(q => !q.dono && Math.hypot(q.x - b.x, q.z - b.z) < .85); if (q) { q.dono = id; b.bau = q } }
      if (b.bau) { b.bau.x = b.x; b.bau.z = b.z }
      if (b.bau && Math.hypot(b.x - BARCO.x, b.z - BARCO.z) < 1.7) { this.baus = this.baus.filter(q => q !== b.bau); b.bau = null; this.levados++; this.scores[id]++; b.entregouEm = agora; this.porBau() }
    }
  }
  acabou() { return this.levados >= this.meta }
  timeVencedor() { return this.levados >= this.meta ? 1 : 0 }
  recado() { return `${this.levados} de ${this.meta} baús no barco` }
  placar(id) { return id === this.solo ? this.flagras : this.scores[id] }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado, f = this.bonecos[this.solo]
    if (id === this.solo) {
      if (agora >= b.pensaEm) {
        b.pensaEm = agora + entre(sorte, 600, 1300); b.ruido = entre(sorte, -1.2, 1.2)
        b.alvo = this.grupo.filter(o => agora >= this.bonecos[o].presoAte && this.bonecos[o].x > -C.X + 3).map(o => { const v = this.bonecos[o]; return { o, d: Math.hypot(v.x - b.lx, v.z - b.lz) - (v.bau ? 3 : 0) + sorte() * 2 } }).sort((p, q) => p.d - q.d)[0]?.o ?? null
      }
      const v = this.bonecos[b.alvo]
      const tx = v ? v.x + b.ruido * .5 : 1, tz = v ? v.z + b.ruido * .5 : 0, d = Math.hypot(tx - b.lx, tz - b.lz)
      return { dir: d < .3 ? 0 : direcaoDe(tx - b.lx, tz - b.lz), botao: !!v && d < 4 && sorte() < .01 }
    }
    if (agora < b.presoAte) return null
    if (agora >= b.pensaEm) { b.pensaEm = agora + entre(sorte, 400, 900); b.desvio = entre(sorte, -1, 1) }
    const dl = Math.hypot(b.x - f.lx, b.z - f.lz)
    const alvo = b.bau ? BARCO : this.baus.filter(q => !q.dono).map(q => ({ q, d: Math.hypot(q.x - b.x, q.z - b.z) - Math.min(4, Math.hypot(q.x - f.lx, q.z - f.lz)) })).sort((p, q) => p.d - q.d)[0]?.q
    if (!alvo) return null
    let dx = alvo.x - b.x, dz = alvo.z - b.z
    const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n
    if (dl < C.LUZ + 1.1) { const k = (C.LUZ + 1.6 - dl) * 1.1; dx += (b.x - f.lx) / (dl || 1) * k + b.desvio * .3; dz += (b.z - f.lz) / (dl || 1) * k }
    return { dir: direcaoDe(dx, dz), botao: dl < C.LUZ + .2 && sorte() < .08 }
  }
}
