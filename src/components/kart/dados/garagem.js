// Pilotos e karts (todos originais). Atributos de 1 a 5; o motor converte em multiplicadores perto de 1,
// então nenhuma escolha decide a corrida sozinha.
// traje e acento são as cores do macacão e do acessório; bot usa uma combinação de ROUPAS_BOT
export const PILOTOS = [
  { id: 'blaze', nome: 'Blaze', traje: '#27324d', acento: '#17b3a6' },
  { id: 'mochi', nome: 'Mochi', traje: '#e8557f', acento: '#ffd23a' },
  { id: 'boulder', nome: 'Boulder', traje: '#2f6b45', acento: '#e0a92b' },
  { id: 'pico', nome: 'Pico', traje: '#3a4f7d', acento: '#ff4d5e' },
  { id: 'nova', nome: 'Nova', traje: '#e6ebf3', acento: '#ff7a2e' },
  { id: 'volt', nome: 'Volt', traje: '#46566e', acento: '#39f2b0' },
  { id: 'clover', nome: 'Clover', traje: '#6a4fd0', acento: '#8be04e' },
  { id: 'rex', nome: 'Fang', traje: '#262c38', acento: '#e2364a' },
  { id: 'coral', nome: 'Coral', traje: '#2a8fb8', acento: '#ffe27a' },
  { id: 'duke', nome: 'Duke', traje: '#8f2f33', acento: '#2b2f3a' },
  { id: 'bandit', nome: 'Bandit', traje: '#e07b26', acento: '#2f5fd0' },
  { id: 'hoot', nome: 'Hoot', traje: '#7a4526', acento: '#e2364a' },
]
export const ROUPAS_BOT = [['#b3303c', '#f2f2f0'], ['#2459c4', '#ffb52e'], ['#1f8f5f', '#f2e6c4'], ['#e3a51f', '#27324d'], ['#6b3fb5', '#46e0c8'], ['#30343f', '#ff7a2e'], ['#dfe4ec', '#e2364a'], ['#16808f', '#ffd9e6'], ['#c9558f', '#3b2f6b'], ['#5b7a2e', '#ff9d2e'], ['#8a5a3c', '#8fd3ff'], ['#3d4f73', '#b8f04a']].map(([traje, acento]) => ({ traje, acento }))
export const KARTS = [
  { id: 'roadster', nome: 'Roadster', desc: 'Equilibrado em tudo', vel: 3, acel: 3, curva: 3, peso: 3, terra: 3 },
  { id: 'apex', nome: 'Apex GT', desc: 'O mais rápido, demora a embalar', vel: 5, acel: 1, curva: 2, peso: 4, terra: 2 },
  { id: 'hornet', nome: 'Hornet', desc: 'Leve, arranca forte e gruda na curva', vel: 1, acel: 5, curva: 5, peso: 1, terra: 3 },
  { id: 'dune', nome: 'Dune Buggy', desc: 'Não liga pra grama nem areia', vel: 2, acel: 4, curva: 3, peso: 2, terra: 5 },
  { id: 'titan', nome: 'Titan', desc: 'Pesado: empurra todo mundo', vel: 4, acel: 2, curva: 1, peso: 5, terra: 4 },
  { id: 'comet', nome: 'Comet', desc: 'Rei do drift', vel: 3, acel: 3, curva: 4, peso: 2, terra: 1 },
]
export const CORES = ['#ff3b4e', '#2f8bff', '#ffc21a', '#27c96b', '#a855f7', '#ff7ab8', '#17c3c9', '#ff8a1f', '#e8edf5', '#2b2f3a']
export const CORES_JOGADOR = ['#ff3b4e', '#2f8bff', '#ffc21a', '#27c96b', '#a855f7', '#ff7ab8', '#17c3c9', '#ff8a1f']
// Amarelo e verde claros pedem texto escuro; o resto continua legível em branco.
export const corTexto = (cor) => ['#ffc21a', '#27c96b', '#17c3c9', '#ff8a1f'].includes(cor) ? '#000' : '#fff'
export const NOMES_BOT = ['Ace', 'Bolt', 'Cruz', 'Daisy', 'Echo', 'Flint', 'Gigi', 'Hawk', 'Iris', 'Jett', 'Kit', 'Lola', 'Maverick', 'Nash', 'Olive', 'Pepper', 'Quinn', 'Rusty', 'Skye', 'Tank', 'Uma', 'Vince', 'Willow', 'Zane']
export const CILINDRADAS = { 50: { v: 26, desc: 'Tranquilo' }, 100: { v: 31, desc: 'Clássico' }, 150: { v: 36, desc: 'Rápido' }, 200: { v: 42, desc: 'Insano' } }
// base/spread: ritmo do bot do meio e distância até o melhor e o pior. garra: força que devolve cada um ao seu lugar na hierarquia.
export const DIFICULDADES = {
  facil: { nome: 'Fácil', base: 0.85, spread: 0.06, elastico: 0.05, garra: 0.06, drift: 0, reacao: 6 },
  medio: { nome: 'Médio', base: 0.93, spread: 0.06, elastico: 0.05, garra: 0.075, drift: 0.5, reacao: 4 },
  dificil: { nome: 'Difícil', base: 0.995, spread: 0.06, elastico: 0.05, garra: 0.085, drift: 1, reacao: 2 },
}
export const pilotoPorId = (id) => PILOTOS.find((p) => p.id === id) ?? PILOTOS[0]
export const kartPorId = (id) => KARTS.find((k) => k.id === id) ?? KARTS[0]
