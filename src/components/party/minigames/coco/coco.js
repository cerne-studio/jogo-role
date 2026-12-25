import { DIRECOES, direcaoDe, entre, Minigame, prender, separar } from '../base.js'

// Corre pro Quiosque: pegue cocos na areia e leve ao seu quiosque.
// Carregado anda mais devagar; a arrancada derruba a carga dos rivais.
export const COCO = {
  DURACAO: 40000, X: 8.6, Z: 5.4, RAIO: .5, VEL: 4.8, PESO: .16, CARGA: 3, MAX_COCOS: 9,
  ARRANCADA_MS: 280, ARRANCADA_VEL: 11.5, RECARGA: 1500, TONTO: 750, QUIOSQUE: 1.7, OURO: 3,
}
const C = COCO
export const QUIOSQUES = [[-7.6, -4.4], [7.6, -4.4], [-7.6, 4.4], [7.6, 4.4]]

export class CorreProQuiosque extends Minigame {
  constructor(decisao, opcoes = {}) {
    super('coco', decisao, { ...opcoes, duracao: C.DURACAO })
    // Em dupla ou duelo, os quiosques ficam em lados opostos e à mesma distância do centro.
    const n = this.participantes.length
    this.participantes.forEach((id, i) => {
      const q = QUIOSQUES[n === 2 && i === 1 ? 3 : i]
      this.bonecos[id] = { x: q[0] * .72, z: q[1] * .72, y: 0, k: 0, rumo: Math.atan2(-q[0], -q[1]), acao: 'parado', quiosque: q, carga: [], arrancaAte: 0, livreEm: 0, tontoAte: 0, vx: 0, vz: 0, alvo: null, pensaEm: 0, entregouEm: -9999 }
    })
    this.cocos = []
    this.contador = 0
    this.proximo = 0
    for (let i = 0; i < 6; i++) this.nascerCoco(false)
  }

  nascerCoco(ouro) {
    const s = this.sorte
    this.cocos.push({ id: ++this.contador, x: entre(s, -5.6, 5.6), z: entre(s, -3.6, 3.6), ouro, valeEm: this.jogado + 450, nasce: this.jogado, dx: 0, dz: 0 })
  }

  passo(s) {
    const agora = this.jogado
    if (this.valendo && agora >= this.proximo) {
      // um coco dourado a cada 7, no meio da disputa
      if (this.cocos.length < C.MAX_COCOS) this.nascerCoco((this.contador + 1) % 7 === 0)
      this.proximo = agora + (this.participantes.length > 2 ? 900 : 1300)
    }
    for (const c of this.cocos) {
      const freio = Math.exp(-s * 5)
      c.x = prender(c.x + c.dx * s, -C.X + .4, C.X - .4); c.z = prender(c.z + c.dz * s, -C.Z + .4, C.Z - .4)
      c.dx *= freio; c.dz *= freio
    }
    for (const id of this.participantes) this.mover(id, s)
    const todos = this.participantes.map(id => this.bonecos[id])
    if (this.valendo) this.trombar()
    separar(todos, C.RAIO)
    for (const b of todos) { b.x = prender(b.x, -C.X, C.X); b.z = prender(b.z, -C.Z, C.Z) }
    if (this.valendo) for (const id of this.participantes) this.pegarEEntregar(id)
  }

  mover(id, s) {
    const b = this.bonecos[id], agora = this.jogado
    if (agora < b.tontoAte) {
      const freio = Math.exp(-s * 5)
      b.x += b.vx * s; b.z += b.vz * s; b.vx *= freio; b.vz *= freio; b.acao = 'triste'
      return
    }
    const [dx, dz] = DIRECOES[this.entradas[id].dir]
    if (dx || dz) b.rumo = Math.atan2(dx, dz)
    if (this.valendo && agora >= b.livreEm && this.apertou(id)) {
      this.gastarAperto(id)
      b.arrancaAte = agora + C.ARRANCADA_MS; b.livreEm = agora + C.RECARGA
      b.vx = Math.sin(b.rumo) * C.ARRANCADA_VEL; b.vz = Math.cos(b.rumo) * C.ARRANCADA_VEL
    }
    if (agora < b.arrancaAte) { b.x += b.vx * s; b.z += b.vz * s; b.acao = 'andar'; return }
    const vel = C.VEL * (1 - C.PESO * b.carga.length)
    b.x += dx * vel * s; b.z += dz * vel * s
    b.acao = dx || dz ? 'andar' : 'parado'
  }

  trombar() {
    const agora = this.jogado
    for (const id of this.participantes) {
      const b = this.bonecos[id]
      if (agora >= b.arrancaAte) continue
      for (const outro of this.participantes) {
        const r = this.bonecos[outro]
        if (outro === id || this.parceiros(id, outro) || agora < r.tontoAte + 700 || Math.hypot(r.x - b.x, r.z - b.z) > C.RAIO * 2 + .25) continue
        const a = Math.atan2(r.x - b.x, r.z - b.z)
        r.tontoAte = agora + C.TONTO; r.arrancaAte = 0; r.vx = Math.sin(a) * 6; r.vz = Math.cos(a) * 6
        r.carga.forEach((ouro, i) => {
          const g = a + (i - (r.carga.length - 1) / 2) * .9 + entre(this.sorte, -.2, .2)
          this.cocos.push({ id: ++this.contador, x: r.x, z: r.z, ouro, valeEm: agora + 500, nasce: agora, dx: Math.sin(g) * 9, dz: Math.cos(g) * 9 })
        })
        r.carga = []
        b.arrancaAte = agora
      }
    }
  }

  pegarEEntregar(id) {
    const b = this.bonecos[id], agora = this.jogado
    if (agora < b.tontoAte) return
    if (b.carga.length < C.CARGA) {
      const i = this.cocos.findIndex(c => agora >= c.valeEm && Math.hypot(c.x - b.x, c.z - b.z) < .85)
      if (i >= 0) b.carga.push(this.cocos.splice(i, 1)[0].ouro)
    }
    if (b.carga.length && Math.hypot(b.quiosque[0] - b.x, b.quiosque[1] - b.z) < C.QUIOSQUE) {
      this.scores[id] += b.carga.reduce((n, ouro) => n + (ouro ? C.OURO : 1), 0)
      b.carga = []; b.entregouEm = agora
    }
  }

  placar(id) { return this.scores[id] }

  pensar(id, sorte) {
    const b = this.bonecos[id], agora = this.jogado
    if (agora >= b.pensaEm) {
      b.pensaEm = agora + entre(sorte, 220, 480)
      const casa = Math.hypot(b.quiosque[0] - b.x, b.quiosque[1] - b.z)
      const cocos = this.cocos.map(c => ({ c, d: Math.hypot(c.x - b.x, c.z - b.z) - (c.ouro ? 3 : 0) })).sort((p, q) => p.d - q.d)
      const cheio = b.carga.length >= C.CARGA || (b.carga.length === 2 && sorte() < .5) || (b.carga.length && (casa < 3 || this.falta < 4500))
      const presa = this.participantes.map(o => this.bonecos[o]).find((r, i) => !this.parceiros(id, this.participantes[i]) && r !== b && r.carga.length > 1 && Math.hypot(r.x - b.x, r.z - b.z) < 3.2)
      if (cheio || !cocos.length) b.alvo = { x: b.quiosque[0], z: b.quiosque[1] }
      else if (presa && sorte() < .45) b.alvo = { x: presa.x, z: presa.z, bate: true }
      else { const { c } = cocos[sorte() < .2 && cocos[1] ? 1 : 0]; b.alvo = { x: c.x, z: c.z } }
    }
    if (!b.alvo) return null
    const dx = b.alvo.x - b.x, dz = b.alvo.z - b.z, d = Math.hypot(dx, dz)
    return { dir: d < .2 ? 0 : direcaoDe(dx, dz), botao: agora >= b.livreEm && !!b.alvo.bate && d < 2.4 }
  }
}
