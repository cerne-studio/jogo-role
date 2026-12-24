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
  gigante: { nome: 'Gigante', dica: 'Fica enorme, atropela e ignora a grama' },
  jato: { nome: 'Jato', dica: 'Piloto automático voando pra frente' },
  ima: { nome: 'Ímã', dica: 'Puxa até o da frente e rouba o item dele' },
  tornado: { nome: 'Tornado', dica: 'Joga pro alto quem estiver no caminho' },
  gelo: { nome: 'Gelo x3', dica: 'Três bolas que congelam', usos: 3 },
  chiclete: { nome: 'Chiclete', dica: 'Gruda quem pisar' },
  grave: { nome: 'Grave', dica: 'Empurra quem está perto e destrói ataques' },
}

// Peso por colocação: [em 1º, no meio, em último]. Entre um ponto e outro a chance muda aos poucos:
// quem lidera recebe defesa e armadilha; quem está atrás recebe o que vira a corrida.
export const PESOS = {
  oleo: [28, 10, 0], chiclete: [24, 10, 0], escudo: [24, 9, 2], boliche: [14, 12, 2], grave: [10, 8, 3], nitro: [8, 16, 5],
  gelo: [0, 15, 7], missil: [0, 13, 8], tornado: [0, 9, 9], ima: [0, 9, 9], nitro3: [0, 7, 18],
  pulso: [0, 4, 9], gigante: [0, 4, 15], overdrive: [0, 2, 14], ovni: [0, 2, 6], jato: [0, 0, 14],
}
export function sortearItem(rng, fracao) {
  const f = limitar(fracao, 0, 1) * 2
  const pesos = Object.entries(PESOS).map(([id, p]) => [id, f < 1 ? p[0] + (p[1] - p[0]) * f : p[1] + (p[2] - p[1]) * (f - 1)])
  let r = rng() * pesos.reduce((a, [, w]) => a + w, 0)
  for (const [id, w] of pesos) if ((r -= w) <= 0) return id
  return 'nitro'
}
