import { angDif, limitar, projetar } from './pista.js'

const GRAVIDADE = 34
const NIVEIS_DRIFT = [0.85, 1.8, 3] // segundos de carga pra cada nível de turbo
const TURBO_DRIFT = [0, 0.75, 1.35, 2.2]

const m = (nota, amp) => 1 + (nota - 3) * amp
export function atributos(kart) {
  return { vel: m(kart.vel, 0.0075), acel: m(kart.acel, 0.17), curva: m(kart.curva, 0.05), peso: m(kart.peso, 0.15), terra: m(kart.terra, 0.09), drift: m(kart.curva, 0.06) }
}

export function novoKart(id, extra) {
  return {
    id, x: 0, y: 0, z: 0, ang: 0, dir: 0, v: 0, vy: 0, noAr: false, tAr: 0, idx: 0, s: 0, d: 0, prog: 0, chao: 0,
    drift: 0, carga: 0, turbo: 0, forcaTurbo: 1.32, manobra: 0, pedido: 0, truque: false, salto: false, rodando: 0, imune: 0, lento: 0, invencivel: 0, escudo: 0, vacuo: 0,
    item: null, usos: 0, roleta: 0, volante: 0, fora: false, ré: false, fatorBot: 1, puloAntes: false, itemAntes: false, pos: 0,
    chegou: 0, eliminado: 0, batida: 0, ...extra,
  }
}

export function darTurbo(k, t, forca = 1.32) {
  if (t > k.turbo) k.turbo = t
  k.forcaTurbo = forca
}

export function nivelDrift(k) {
  return NIVEIS_DRIFT.filter((c) => k.carga >= c).length
}

const proj = {}
// inp: { volante -1..1 (direita positivo), acel, freio, pulo, sacode }
export function passoKart(k, inp, dt, pista, vmaxClasse, avisar) {
  const at = k.at
  for (const c of ['turbo', 'imune', 'lento', 'invencivel', 'escudo', 'batida']) if (k[c] > 0) k[c] = Math.max(0, k[c] - dt)
  const apertou = inp.pulo && !k.puloAntes
  k.puloAntes = inp.pulo
  // pedido de manobra fica valendo por um instante: dá pra apertar ou sacudir um pouco antes de decolar
  k.pedido = apertou || inp.sacode ? 0.45 : Math.max(0, k.pedido - dt)
  k.volante += (inp.volante - k.volante) * Math.min(1, dt * 12)

  if (k.rodando > 0) {
    k.rodando -= dt
    k.v *= Math.exp(-dt * 2.6)
    k.drift = 0
    k.carga = 0
    if (k.rodando <= 0) { k.rodando = 0; k.imune = 1.8 }
  } else {
    // velocidade
    const forte = k.turbo > 0 || k.invencivel > 0
    k.fora = Math.abs(k.d) > pista.w && !k.noAr
    let teto = vmaxClasse * at.vel * k.fatorBot
    if (k.turbo > 0) teto *= k.forcaTurbo
    else if (k.invencivel > 0) teto *= 1.24
    if (k.fora && !forte) teto *= limitar(0.6 * at.terra, 0.45, 0.85)
    if (k.lento > 0 && k.invencivel <= 0) teto *= 0.62
    if (inp.freio) k.v -= (k.v > 0 ? 42 : 14) * dt
    else if (inp.acel || k.turbo > 0) {
      if (k.v < teto) k.v += (forte ? 40 : 15 * at.acel * (1.15 - 0.75 * Math.max(0, k.v / teto))) * dt
      else k.v -= Math.min(k.v - teto, 26 * dt)
    } else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 9 * dt)
    k.v = Math.max(k.v, -9)
    k.ré = k.v < -0.5

    // direção e drift
    const vol = k.volante
    const giroBase = (2.15 - 0.95 * limitar(k.v / 40, 0, 1)) * at.curva * limitar(Math.abs(k.v) / 7, 0, 1) * (k.v < 0 ? -1 : 1)
    if (apertou && !k.noAr) { k.vy = 5; k.noAr = true; k.tAr = 0; k.salto = true; avisar?.('pulo', k) }
    else if (k.pedido > 0 && k.noAr && !k.salto && !k.truque && k.tAr > 0.06) { k.pedido = 0; k.truque = true; k.manobra = 0.7; avisar?.('manobra', k) }
    if (k.manobra > 0) k.manobra -= dt

    if (!k.drift && inp.pulo && !k.noAr && Math.abs(vol) > 0.22 && k.v > vmaxClasse * 0.42 && !inp.freio) { k.drift = Math.sign(vol); k.carga = 0 }
    if (k.drift && (!inp.pulo || k.v < vmaxClasse * 0.3 || inp.freio)) soltarDrift(k, avisar, !inp.freio)
    let giro
    if (k.drift) {
      const dentro = vol * k.drift
      giro = k.drift * (1.0 + 0.72 * dentro) * at.curva
      const antes = nivelDrift(k)
      if (!k.fora) k.carga += dt * (0.72 + 0.45 * Math.max(0, dentro)) * at.drift
      if (nivelDrift(k) > antes) avisar?.('faisca', k)
    } else giro = vol * giroBase
    if (k.noAr) giro *= 0.45
    k.ang -= giro * dt
  }

  // a direção do movimento persegue a frente do kart: é o que dá a escorregada
  const aderencia = (k.drift ? 4.2 : 9.5) * pista.aderencia * (k.noAr ? 0.3 : 1)
  k.dir += angDif(k.ang - k.dir) * Math.min(1, aderencia * dt)
  k.x += Math.sin(k.dir) * k.v * dt
  k.z += Math.cos(k.dir) * k.v * dt

  projetar(pista, k.x, k.z, k.idx, proj)
  // barreira
  const lim = pista.limite - 1
  if (Math.abs(proj.d) > lim) {
    const lado = Math.sign(proj.d), sobra = Math.abs(proj.d) - lim
    const nx = -pista.tz[proj.idx], nz = pista.tx[proj.idx]
    k.x -= nx * lado * sobra
    k.z -= nz * lado * sobra
    proj.d = lado * lim
    const tang = pista.ang[proj.idx]
    const dif = angDif(k.dir - tang)
    const alvo = Math.abs(dif) < Math.PI / 2 ? tang : tang + Math.PI
    const batida = Math.abs(Math.sin(dif))
    if (batida > 0.25 && k.batida <= 0) { k.batida = 0.4; avisar?.('batida', k) }
    k.v *= 1 - Math.min(0.5, batida * 0.55)
    k.dir = alvo + lado * 0.06 * (alvo === tang ? 1 : -1)
    k.ang += angDif(alvo + lado * 0.1 * (alvo === tang ? 1 : -1) - k.ang) * Math.min(1, dt * 10)
    if (batida > 0.5) { k.drift = 0; k.carga = 0 }
  }
  let ds = proj.s - k.s
  if (ds > pista.L / 2) ds -= pista.L
  else if (ds < -pista.L / 2) ds += pista.L
  k.prog += ds
  k.s = proj.s
  k.d = proj.d
  k.idx = proj.idx

  // altura
  const antes = k.chao
  k.chao = proj.y
  if (k.noAr) {
    k.vy -= GRAVIDADE * dt
    k.y += k.vy * dt
    k.tAr += dt
    if (k.y <= k.chao) {
      k.y = k.chao
      k.noAr = false
      if (!k.salto) avisar?.('pouso', k)
      if (k.truque) { darTurbo(k, 1.1, 1.36); avisar?.('turbo', k) }
      k.vy = 0
      k.salto = false
      k.truque = false
    }
  } else {
    k.y = k.chao
    k.vy = limitar((k.chao - antes) / dt, -12, 12)
  }
}

function soltarDrift(k, avisar, premio = true) {
  const n = nivelDrift(k)
  if (premio && n > 0) { darTurbo(k, TURBO_DRIFT[n], 1.26 + n * 0.03); avisar?.('turbo', k) }
  k.drift = 0
  k.carga = 0
}

// Retorna true se o golpe pegou.
export function golpear(k, avisar, forca = 1.15) {
  if (k.invencivel > 0 || k.imune > 0 || k.rodando > 0 || k.eliminado) return false
  if (k.escudo > 0) { k.escudo = 0; k.imune = 0.8; avisar?.('escudo', k); return false }
  k.rodando = forca
  k.turbo = 0
  avisar?.('golpe', k)
  return true
}
