import { brasil } from '../dados/brasil.js'

// Posições das casas e cores dos jogadores. Puro (sem three) para o placar da TV reaproveitar.
// Circuito fechado em elipse: 25..31 e 0..17 no anel; o vão da frente leva os dois ramos.
export const CORES = { j1: '#ef4444', j2: '#3b82f6', j3: '#facc15', j4: '#22c55e', j5: '#a855f7', j6: '#ff7ac0', j7: '#22d3ee', j8: '#ff8a1f' }
// Cor de cada equipe nos minigames: laranja e azul-violeta se separam bem, inclusive para quem não distingue verde de vermelho.
export const CORES_TIME = ['#ff9f1c', '#5b6cff']
export const RAIO_CASA = 1.15
export const ESCALA = 1.8 // personagens grandes para o sofá
export const ALTO = 1.52 * ESCALA // do chão ao topo da cabeça; câmera, seta e números saem daqui
export const ELIPSE = { a: 19, b: 12 }

const ANEL = [...Array.from({ length: 7 }, (_, i) => 25 + i), ...Array.from({ length: 18 }, (_, i) => i)].map(String)
const VAO = 5 // intervalos entre a casa 17 e a 25
const TOTAL = ANEL.length - 1 + VAO

function montar() {
  const { a, b } = ELIPSE, N = 720, pontos = [], comprimento = [0]
  for (let i = 0; i <= N; i++) {
    const g = Math.PI / 2 + i / N * Math.PI * 2 // começa na frente (z+) e gira
    pontos.push({ x: a * Math.cos(g), z: b * Math.sin(g) })
    if (i) comprimento.push(comprimento[i - 1] + Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].z - pontos[i - 1].z))
  }
  const volta = comprimento[N], passo = volta / TOTAL
  const no = s => {
    s = ((s % volta) + volta) % volta
    let i = 1
    while (comprimento[i] < s) i++
    const k = (s - comprimento[i - 1]) / (comprimento[i] - comprimento[i - 1])
    return { x: pontos[i - 1].x + (pontos[i].x - pontos[i - 1].x) * k, z: pontos[i - 1].z + (pontos[i].z - pontos[i - 1].z) * k }
  }
  const casas = {}
  // o meio do vão fica em s=0: 25 está meio vão depois, 17 meio vão antes
  const s25 = VAO * passo / 2, s17 = volta - VAO * passo / 2
  ANEL.forEach((id, i) => { casas[id] = no(s25 + i * passo) })
  const ramo = (ids, desvio) => ids.forEach((id, i) => {
    const p = no(s17 + VAO * passo * (i + 1) / (ids.length + 1))
    const n = Math.hypot(p.x / (a * a), p.z / (b * b))
    casas[id] = { x: p.x + desvio * p.x / (a * a) / n, z: p.z + desvio * p.z / (b * b) / n }
  })
  ramo(['18', '19', '20'], -3.3) // por dentro
  ramo(['21', '22', '23', '24'], 3.3) // por fora
  return casas
}

// Posição de cada casa por mapa. Os ids não se repetem entre mapas, então CASAS serve para qualquer um.
export const MAPAS = { santos: montar(), brasil: Object.fromEntries(brasil.map(({ id, x, z }) => [id, { x, z }])) }
export const CASAS = { ...MAPAS.santos, ...MAPAS.brasil }
// Bifurcação: a mesma cor e a mesma letra na seta do mapa, na TV e no celular.
export const CORES_ROTA = ['#ff3f9e', '#00b8a0', '#6a3df0', '#ff8a1f']
