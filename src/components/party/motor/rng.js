export function avancarRng(rng) { return (rng + 0x6d2b79f5) | 0 }
export function sortear(rng, minimo = 0, maximo = 1) {
  const proximo = avancarRng(rng)
  let t = Math.imul(proximo ^ (proximo >>> 15), 1 | proximo)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  const unidade = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return { valor: minimo + Math.floor(unidade * (maximo - minimo + 1)), rng: proximo }
}
export function hashSalgado(semente, sal) {
  let h = (Number(semente) >>> 0) ^ 0x9e3779b9
  for (const c of String(sal)) h = Math.imul(h ^ c.charCodeAt(0), 0x45d9f3b)
  h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0
}
