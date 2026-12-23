// Pilotos e karts (todos originais). Atributos de 1 a 5; o motor converte em multiplicadores perto de 1,
// então nenhuma escolha decide a corrida sozinha.
export const PILOTOS = [
  { id: 'blaze', nome: 'Blaze', bicho: 'raposa', cor: '#ff7a1a', cor2: '#fff3e0' },
  { id: 'mochi', nome: 'Mochi', bicho: 'gata', cor: '#f7f1ea', cor2: '#ff9fc4' },
  { id: 'boulder', nome: 'Boulder', bicho: 'urso', cor: '#8a5a3c', cor2: '#e8c9a0' },
  { id: 'pico', nome: 'Pico', bicho: 'pinguim', cor: '#26344f', cor2: '#ffffff' },
  { id: 'nova', nome: 'Nova', bicho: 'astronauta', cor: '#f3f6fb', cor2: '#3fc6ff' },
  { id: 'volt', nome: 'Volt', bicho: 'robo', cor: '#9fb2c8', cor2: '#39f2b0' },
  { id: 'clover', nome: 'Clover', bicho: 'coelho', cor: '#c9b6ff', cor2: '#ffd9ec' },
  { id: 'rex', nome: 'Fang', bicho: 'lobo', cor: '#5d6b82', cor2: '#e5ebf5' },
]
export const KARTS = [
  { id: 'roadster', nome: 'Roadster', desc: 'Equilibrado em tudo', vel: 3, acel: 3, curva: 3, peso: 3, terra: 3 },
  { id: 'apex', nome: 'Apex GT', desc: 'O mais rápido, demora a embalar', vel: 5, acel: 1, curva: 2, peso: 4, terra: 2 },
  { id: 'hornet', nome: 'Hornet', desc: 'Leve, arranca forte e gruda na curva', vel: 1, acel: 5, curva: 5, peso: 1, terra: 3 },
  { id: 'dune', nome: 'Dune Buggy', desc: 'Não liga pra grama nem areia', vel: 2, acel: 4, curva: 3, peso: 2, terra: 5 },
  { id: 'titan', nome: 'Titan', desc: 'Pesado: empurra todo mundo', vel: 4, acel: 2, curva: 1, peso: 5, terra: 4 },
  { id: 'comet', nome: 'Comet', desc: 'Rei do drift', vel: 3, acel: 3, curva: 4, peso: 2, terra: 1 },
]
export const CORES = ['#ff3b4e', '#2f8bff', '#ffc21a', '#27c96b', '#a855f7', '#ff7ab8', '#17c3c9', '#ff8a1f', '#e8edf5', '#2b2f3a']
export const CORES_JOGADOR = ['#ff3b4e', '#2f8bff', '#ffc21a', '#27c96b']
export const NOMES_BOT = ['Ace', 'Bolt', 'Cruz', 'Daisy', 'Echo', 'Flint', 'Gigi', 'Hawk', 'Iris', 'Jett', 'Kit', 'Lola', 'Maverick', 'Nash', 'Olive', 'Pepper', 'Quinn', 'Rusty', 'Skye', 'Tank', 'Uma', 'Vince', 'Willow', 'Zane']
export const CILINDRADAS = { 50: { v: 25, desc: 'Tranquilo' }, 100: { v: 29.5, desc: 'Clássico' }, 150: { v: 34, desc: 'Rápido' }, 200: { v: 40, desc: 'Insano' } }
export const DIFICULDADES = {
  facil: { nome: 'Fácil', base: 0.85, spread: 0.07, elastico: 0.05, drift: 0, reacao: 6 },
  medio: { nome: 'Médio', base: 0.925, spread: 0.055, elastico: 0.05, drift: 0.5, reacao: 4 },
  dificil: { nome: 'Difícil', base: 0.985, spread: 0.035, elastico: 0.045, drift: 1, reacao: 2 },
}
export const pilotoPorId = (id) => PILOTOS.find((p) => p.id === id) ?? PILOTOS[0]
export const kartPorId = (id) => KARTS.find((k) => k.id === id) ?? KARTS[0]
