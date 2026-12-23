import { limitar } from './pista.js'

// Itens originais. "defesa" = segurar atrás do kart bloqueia um golpe.
export const ITENS = {
  nitro: { nome: 'Nitro', dica: 'Turbo na hora' },
  nitro3: { nome: 'Nitro x3', dica: 'Três turbos', usos: 3 },
  oleo: { nome: 'Óleo', dica: 'Poça que faz rodar quem vem atrás' },
  boliche: { nome: 'Boliche', dica: 'Bola que sai reto derrubando' },
  missil: { nome: 'Míssil', dica: 'Persegue quem está na frente' },
  escudo: { nome: 'Escudo', dica: 'Segura um golpe' },
  pulso: { nome: 'Pulso', dica: 'Onda que freia quem está na frente' },
  ovni: { nome: 'OVNI', dica: 'Vai atrás do líder' },
  overdrive: { nome: 'Overdrive', dica: 'Rápido e invencível' },
}

// Peso por colocação: [primeiros, meio, últimos]; interpolado pela posição no grid.
const PESOS = {
  oleo: [36, 14, 2], escudo: [34, 12, 3], boliche: [22, 20, 6], nitro: [12, 24, 14], missil: [0, 20, 14],
  nitro3: [0, 9, 26], pulso: [0, 6, 12], ovni: [0, 2, 8], overdrive: [0, 1, 18],
}
export function sortearItem(rng, fracao) {
  const f = limitar(fracao, 0, 1) * 2
  const pesos = Object.entries(PESOS).map(([id, p]) => [id, f < 1 ? p[0] + (p[1] - p[0]) * f : p[1] + (p[2] - p[1]) * (f - 1)])
  let r = rng() * pesos.reduce((a, [, w]) => a + w, 0)
  for (const [id, w] of pesos) if ((r -= w) <= 0) return id
  return 'nitro'
}
