import { angDif, limitar, pontoEm, voltaIdx } from './pista.js'

const alvo = {}
// Dirige pelo traçado ideal com um desvio pessoal, foge de óleo e de kart lento na frente.
export function pilotarBot(k, corrida, dt) {
  const { pista: p, rng } = corrida
  const b = k.bot
  b.relogio -= dt
  if (b.relogio <= 0) {
    b.relogio = 1.2 + rng() * 2.5
    b.desvio = (rng() - 0.5) * 6
  }
  const olhar = 6 + Math.max(0, k.v) * 0.3
  const i = voltaIdx(p, Math.round((k.s + olhar) / p.h))
  let d = p.linha[i] * b.capricho + b.desvio * (1 - Math.min(0.8, Math.abs(p.curva[i]) * 25))
  for (const o of corrida.karts) {
    if (o === k || o.eliminado) continue
    const gap = o.prog - k.prog
    if (gap > 0.5 && gap < 10 && Math.abs(o.d - k.d) < 2.4 && o.v < k.v + 1) d += (k.d >= o.d ? 1 : -1) * 3.4
  }
  for (const o of corrida.oleos) {
    let gap = o.s - k.s
    if (gap < 0) gap += p.L
    if (gap < 26 && Math.abs(o.d - d) < 2.4 && b.esperto) d = o.d + (d >= o.d ? 3.4 : -3.4)
  }
  for (const r of p.rampas) {
    let gap = r.s - k.s
    if (gap < 0) gap += p.L
    if (gap < 55 && b.truque) d = r.d + limitar(d - r.d, -3, 3)
  }
  // alguns conhecem o atalho: decidem uma vez por volta, colam na borda e entram
  const q = p.atalho
  let noCorte = !!k.corte
  if (q && !noCorte) {
    const falta = q.entrada - k.s
    if (falta > 45 && falta < 50 && b.decidiu !== Math.floor(k.prog / p.L)) { b.decidiu = Math.floor(k.prog / p.L); b.corta = b.esperto && rng() < corrida.dif.drift * 0.3 }
    if (b.corta && falta < 45 && k.s < q.s0 + 6) { if (falta > olhar) d = q.lado * (p.w - 2.5); else noCorte = true }
    else if (falta < -40) b.corta = false
  }
  if (noCorte) pontoEm(q, limitar(k.corte ? k.corte.s + olhar : k.s + olhar - q.entrada, 0, (q.n - 2) * q.h), 0, alvo)
  else pontoEm(p, k.s + olhar, limitar(d, -p.w + 1.8, p.w - 1.8), alvo)
  const dif = angDif(Math.atan2(alvo.x - k.x, alvo.z - k.z) - (k.drift ? k.ang * 0.35 + (k.ang - angDif(k.ang - k.dir)) * 0.65 : k.ang))
  const vol = limitar(-dif * (k.drift ? 3.4 : 2.6), -1, 1)

  // drift só em curva longa o bastante pra valer
  let media = 0
  for (let j = 1; j <= 8; j++) media += p.curva[voltaIdx(p, k.idx + j * 2)] / 8
  const vale = Math.abs(media) > 0.013 && Math.abs(k.d) < p.w - 3
  let pulo = false
  const vaiCortar = noCorte || (b.corta && q.entrada - k.s < 50)
  if (vaiCortar) pulo = false
  else if (k.drift) pulo = Math.abs(media) > 0.007 && Math.abs(angDif(k.ang - p.ang[k.idx])) < 0.6 && Math.abs(k.d) < p.w - 1.5 && Math.sign(-media) === k.drift
  else if (b.drift && vale && Math.abs(vol) > 0.24 && Math.sign(vol) === Math.sign(-media) && !k.fora) pulo = true
  if (k.noAr && !k.salto && !k.truque && b.truque) pulo = !k.puloAntes

  // usa o item depois de um tempo de reação, quando faz sentido
  let usar = false
  if (k.item) {
    b.espera -= dt
    if (b.espera <= 0) {
      const reta = Math.abs(p.curva[voltaIdx(p, k.idx + 8)]) < 0.012
      const ok = { nitro: reta, nitro3: reta, overdrive: reta, boliche: reta && k.pos > 1, missil: k.pos > 1, gelo: k.pos > 1 && reta, ima: k.pos > 1, tornado: k.pos > 1, grave: corrida.karts.some((o) => o !== k && Math.abs(o.prog - k.prog) < 9 && !o.eliminado) }[k.item] ?? true
      if (ok) { usar = !k.itemAntes; if (usar) b.espera = k.usos > 1 ? 1.2 : b.reacao * (0.5 + rng()) }
    }
  }
  // olha até ~30 m à frente: se vem curva que não dá pra fazer nessa velocidade, alivia ou freia antes
  let excesso = 0
  for (let j = 2; j < 16 && !vaiCortar; j++) {
    const lim = p.limiteCurva[voltaIdx(p, k.idx + j)] * (b.drift ? 1.06 : 0.97) * p.aderencia ** 0.4
    excesso = Math.max(excesso, k.v - Math.sqrt(lim * lim + 2 * 26 * j * p.h))
  }
  if (vaiCortar && !k.corte && k.v > 29) excesso = k.v > 33 ? 3 : 1 // mira na abertura sem embalo demais
  const lentoDemais = (Math.abs(dif) > 1.1 && k.v > 16) || excesso > 2.5
  if ((k.congelado > 0 || k.grudado > 0) && rng() < 0.06) pulo = !k.puloAntes // bot também se debate
  return { volante: vol, acel: excesso <= 0.3, freio: lentoDemais, pulo, item: usar }
}
