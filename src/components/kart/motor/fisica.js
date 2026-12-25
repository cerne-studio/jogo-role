import { angDif, limitar, pontoEm, projetar, voltaIdx } from './pista.js'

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
    drift: 0, carga: 0, turbo: 0, forcaTurbo: 1.32, manobra: 0, pedido: 0, truque: false, salto: false, rodando: 0, imune: 0, lento: 0, afogado: 0, giro: 0, corte: null, gigante: 0, jato: 0, ima: 0, congelado: 0, grudado: 0, achatado: 0, invencivel: 0, escudo: 0, vacuo: 0,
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
  const at = k.at, gelado = k.congelado > 0
  for (const c of ['turbo', 'imune', 'lento', 'afogado', 'gigante', 'jato', 'ima', 'congelado', 'grudado', 'achatado', 'invencivel', 'escudo', 'batida']) if (k[c] > 0) k[c] = Math.max(0, k[c] - dt)
  const apertou = inp.pulo && !k.puloAntes
  k.puloAntes = inp.pulo
  // pedido de manobra fica valendo por um instante: dá pra apertar ou sacudir um pouco antes de decolar
  k.pedido = apertou || inp.sacode ? 0.45 : Math.max(0, k.pedido - dt)
  // preso no gelo ou no chiclete: apertar pulo ou sacudir solta mais rápido
  if ((apertou || (inp.sacode && !k.sacodeAntes)) && (k.congelado > 0 || k.grudado > 0)) { k.congelado = Math.max(0, k.congelado - 0.3); k.grudado = Math.max(0, k.grudado - 0.4); avisar?.('solta', k) }
  k.sacodeAntes = inp.sacode
  if (gelado && !k.congelado) k.imune = Math.max(k.imune, 1.5) // descongelou: um respiro antes do próximo golpe
  // um valor inválido aqui contamina posição e câmera pra sempre (quadro preto na tela dividida)
  const alvo = Number.isFinite(inp.volante) ? Math.max(-1, Math.min(1, inp.volante)) : 0
  k.volante += (alvo - k.volante) * Math.min(1, dt * 12)

  if (k.rodando > 0) {
    k.rodando -= dt
    k.v *= Math.exp(-dt * 2.6)
    k.drift = 0
    k.carga = 0
    if (k.rodando <= 0) { k.rodando = 0; k.imune = 2.4 }
  } else {
    // velocidade
    const forte = k.turbo > 0 || k.invencivel > 0 || k.gigante > 0
    k.fora = !k.corte && Math.abs(k.d) > pista.w && !k.noAr
    let teto = vmaxClasse * at.vel * k.fatorBot
    if (k.turbo > 0) teto *= k.forcaTurbo
    else if (k.invencivel > 0) teto *= 1.24
    if (k.fora && !forte) teto *= limitar(0.6 * at.terra, 0.45, 0.85)
    if (k.gigante > 0) teto *= 1.14
    if (k.ima > 0) teto *= 1.3
    if (k.lento > 0 && k.invencivel <= 0) teto *= 0.62
    if (k.achatado > 0) teto *= 0.7
    if (k.grudado > 0) teto *= 0.35
    if (k.afogado > 0 || k.congelado > 0) k.v *= Math.exp(-dt * 6)
    else if (inp.freio) k.v -= (k.v > 0 ? 42 : 14) * dt
    else if (inp.acel || k.turbo > 0) {
      if (k.v < teto) k.v += (forte ? 40 : 15 * at.acel * (1.15 - 0.75 * Math.max(0, k.v / teto))) * dt
      else k.v -= Math.min(k.v - teto, (k.grudado > 0 ? 70 : 26) * dt)
    } else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 9 * dt)
    k.v = Math.max(k.v, -9)
    k.ré = k.v < -0.5

    // direção e drift
    const vol = k.volante
    const giroBase = (2.25 - 0.9 * limitar(k.v / 42, 0, 1)) * at.curva * limitar(Math.abs(k.v) / 7, 0, 1) * (k.v < 0 ? -1 : 1)
    if (apertou && !k.noAr && !k.congelado && !k.grudado) { k.vy = 5; k.noAr = true; k.tAr = 0; k.salto = true; avisar?.('pulo', k) }
    else if (k.pedido > 0 && k.noAr && !k.salto && !k.truque && k.tAr > 0.06) { k.pedido = 0; k.truque = true; k.manobra = 0.7; avisar?.('manobra', k) }
    if (k.manobra > 0) k.manobra -= dt

    if (!k.drift && !k.congelado && !k.grudado && inp.pulo && !k.noAr && Math.abs(vol) > 0.22 && k.v > vmaxClasse * 0.42 && !inp.freio) { k.drift = Math.sign(vol); k.carga = 0 }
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

  const corte = pista.atalho && passarAtalho(k, pista, pista.atalho, avisar)
  const via = corte ? pista.atalho : pista
  // barreira
  const lim = via.limite - 1
  if (Math.abs(proj.d) > lim) {
    const lado = Math.sign(proj.d), sobra = Math.abs(proj.d) - lim
    const nx = -via.tz[proj.idx], nz = via.tx[proj.idx]
    k.x -= nx * lado * sobra
    k.z -= nz * lado * sobra
    proj.d = lado * lim
    const tang = via.ang[proj.idx]
    const dif = angDif(k.dir - tang)
    const alvo = Math.abs(dif) < Math.PI / 2 ? tang : tang + Math.PI
    const batida = Math.abs(Math.sin(dif))
    if (batida > 0.25 && k.batida <= 0) { k.batida = 0.4; avisar?.('batida', k) }
    k.v *= 1 - Math.min(0.5, batida * 0.55)
    k.dir = alvo + lado * 0.06 * (alvo === tang ? 1 : -1)
    k.ang += angDif(alvo + lado * 0.1 * (alvo === tang ? 1 : -1) - k.ang) * Math.min(1, dt * 10)
    if (batida > 0.5) { k.drift = 0; k.carga = 0 }
  }
  if (corte) {
    // dentro do atalho a posição na corrida avança na proporção do trecho que ele corta
    Object.assign(corte, { idx: proj.idx, s: proj.s, d: proj.d })
    const q = pista.atalho
    if (Math.abs(proj.idx - q.turbo) < 4 && !k.noAr) { if (k.turbo < 0.5) avisar?.('turbo', k); darTurbo(k, 0.95, 1.34) }
    const t = limitar((proj.s / q.h - q.i0) / (q.i1 - q.i0), 0, 1)
    proj.s = q.s0 + (q.s1 - q.s0) * t
    proj.idx = voltaIdx(pista, Math.round(proj.s / pista.h))
    proj.d = q.lado * (pista.limite + 6) // fora do alcance do que está na pista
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

// Decide se o kart está na pista ou no atalho e deixa em proj a posição dele no caminho certo.
function passarAtalho(k, pista, q, avisar) {
  if (k.corte) {
    projetar(q, k.x, k.z, k.corte.idx, proj)
    if (proj.idx > q.i0 + 14 && proj.idx < q.i1 - 14) return k.corte
    const o = q.naPista(k.x, k.z)
    if (o.dist > pista.limite - 1 && proj.idx > 1 && proj.idx < q.n - 2) return k.corte
    k.corte = null
    avisar?.('mato', k)
    projetar(pista, k.x, k.z, o.idx, proj)
    return null
  }
  projetar(pista, k.x, k.z, k.idx, proj)
  if (proj.d * q.lado <= pista.limite - 1 || proj.s < q.s0 - 40 || proj.s > q.s1 + 40) return null
  // encostou na borda: só passa se for bem na abertura do muro
  const pd = proj.d, ps = proj.s, pi = proj.idx, py = proj.y
  let i = 0, dist = Infinity
  for (let j = 0; j < q.n; j++) { const e = (k.x - q.x[j]) ** 2 + (k.z - q.z[j]) ** 2; if (e < dist) { dist = e; i = j } }
  if (dist < (q.limite - 0.6) ** 2) {
    projetar(q, k.x, k.z, i, proj)
    k.corte = { idx: proj.idx, s: proj.s, d: proj.d }
    avisar?.('mato', k)
    if (i < q.n / 2) avisar?.('atalho', k)
    return k.corte
  }
  Object.assign(proj, { d: pd, s: ps, idx: pi, y: py })
  return null
}

function soltarDrift(k, avisar, premio = true) {
  const n = nivelDrift(k)
  if (premio && n > 0) { darTurbo(k, TURBO_DRIFT[n], 1.26 + n * 0.03); avisar?.('turbo', k) }
  k.drift = 0
  k.carga = 0
}

// Voando no jato: anda preso ao traçado, por cima de tudo, e devolve o controle com um embalo.
const alvoJato = {}
export function passoJato(k, dt, pista, vmax, avisar) {
  k.jato = Math.max(0, k.jato - dt)
  k.v += (vmax * 1.75 - k.v) * Math.min(1, dt * 4)
  const volta = pista.linha[k.idx]
  k.d += (volta - k.d) * Math.min(1, dt * 3)
  k.prog += k.v * dt
  k.s = (((k.s + k.v * dt) % pista.L) + pista.L) % pista.L
  pontoEm(pista, k.s, k.d, alvoJato)
  const giro = angDif(alvoJato.ang - k.ang)
  k.volante += (limitar(-giro * 6, -1, 1) - k.volante) * Math.min(1, dt * 6)
  Object.assign(k, { x: alvoJato.x, z: alvoJato.z, idx: alvoJato.idx, chao: alvoJato.y, noAr: k.jato > 0, salto: true, fora: false, drift: 0, carga: 0, vy: 0, tAr: 0 })
  k.ang += giro * Math.min(1, dt * 10)
  k.dir = k.ang
  k.y += (alvoJato.y + (k.jato > 0.35 ? 1.5 : 0) - k.y) * Math.min(1, dt * 6)
  if (k.jato <= 0) { k.y = k.chao; k.imune = 1.5; darTurbo(k, 1); avisar?.('turbo', k) }
}

// Joga o kart pro alto (tornado, grave)
export function arremessar(k, vy, avisar) {
  if (!golpear(k, avisar, 1)) return false
  Object.assign(k, { noAr: true, salto: true, truque: false, tAr: 0, vy })
  k.y = Math.max(k.y, k.chao + 0.1)
  return true
}

// Retorna true se o golpe pegou.
export function golpear(k, avisar, forca = 1.15) {
  if (k.invencivel > 0 || k.gigante > 0 || k.jato > 0 || k.imune > 0 || k.rodando > 0 || k.eliminado) return false
  if (k.escudo > 0) { k.escudo = 0; k.imune = 0.8; avisar?.('escudo', k); return false }
  k.rodando = forca
  k.turbo = 0
  avisar?.('golpe', k)
  return true
}
