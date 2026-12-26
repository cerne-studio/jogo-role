import { direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Chuva de Mangas: pegue as que caem. A dourada vale 3; a jaca derruba e custa 1 ponto.
export const MANGAS = { DURACAO: 36000, X: 8, Z: 4.8, CORPO: .5, VEL: 5, PEGA: .85, QUEDA: 1500, OURO: 3 }
const C = MANGAS

export class Mangas extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('mangas', decisao, { ...opcoes, duracao: C.DURACAO })
    this.participantes.forEach((id, i) => { const r = this.roda(1, i); this.bonecos[id] = { ...r, x: r.x * 5, z: r.z * 3, livreEm: 0, arrancaAte: 0, tontoAte: 0, vx: 0, vz: 0, pegouEm: -9999, bateuEm: -9999, alvo: null, pensaEm: 0 } })
    this.frutas = []; this.contador = 0; this.proxima = 200
  }
  passo(s) {
    const agora = this.jogado, t = agora / C.DURACAO, sorte = this.sorte
    if (this.valendo && agora >= this.proxima && this.falta > C.QUEDA) {
      const n = ++this.contador, tipo = n % 9 === 0 ? 'ouro' : sorte() < .2 + t * .16 ? 'jaca' : 'manga'
      this.frutas.push({ id: n, tipo, x: entre(sorte, -C.X + .6, C.X - .6), z: entre(sorte, -C.Z + .6, C.Z - .6), cai: agora + C.QUEDA, some: agora + C.QUEDA + (tipo === 'jaca' ? 250 : 900) })
      this.proxima = agora + (1500 - t * 500) / Math.sqrt(this.participantes.length) * entre(sorte, .7, 1.3)
    }
    for (const id of this.participantes) this.andar(id, s, { vel: C.VEL, arranque: { vel: 10, ms: 240, recarga: 1500 } })
    const todos = this.participantes.map(id => this.bonecos[id])
    separar(todos, C.CORPO)
    for (const b of todos) { b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, -C.Z, C.Z) }
    if (this.valendo) for (const f of this.frutas) {
      if (agora < f.cai - 120 || f.dono) continue
      // quem está mais perto leva
      const perto = this.participantes.filter(id => agora >= this.bonecos[id].tontoAte).map(id => ({ id, d: Math.hypot(this.bonecos[id].x - f.x, this.bonecos[id].z - f.z) })).sort((p, q) => p.d - q.d)[0]
      if (!perto || perto.d > C.PEGA) continue
      const b = this.bonecos[perto.id]
      f.dono = perto.id; f.some = agora
      if (f.tipo === 'jaca') { this.scores[perto.id] = Math.max(0, this.scores[perto.id] - 1); this.tontear(b, 900, 0, 0); b.bateuEm = agora } else { this.scores[perto.id] += f.tipo === 'ouro' ? C.OURO : 1; b.pegouEm = agora }
    }
    this.frutas = this.frutas.filter(f => agora < f.some + 60)
  }
  placar(id) { return this.scores[id] }
  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (agora >= b.pensaEm) {
      b.pensaEm = agora + entre(sorte, 220, 520)
      const boas = this.frutas.filter(f => !f.dono && f.tipo !== 'jaca').map(f => ({ f, d: Math.hypot(f.x - b.x, f.z - b.z) - (f.tipo === 'ouro' ? 2.5 : 0) + sorte() * 2 })).sort((p, q) => p.d - q.d)
      b.alvo = boas[0]?.f ?? null
    }
    const jaca = this.frutas.find(f => f.tipo === 'jaca' && !f.dono && f.cai - agora < 700 && Math.hypot(f.x - b.x, f.z - b.z) < 1.2)
    if (jaca && sorte() < .75) return { dir: direcaoDe(b.x - jaca.x || .1, b.z - jaca.z || .1) }
    if (!b.alvo || b.alvo.dono) return null
    const dx = b.alvo.x - b.x, dz = b.alvo.z - b.z, d = Math.hypot(dx, dz)
    return { dir: d < .25 ? 0 : direcaoDe(dx, dz), botao: d > 2.4 && sorte() < .02 }
  }
}
