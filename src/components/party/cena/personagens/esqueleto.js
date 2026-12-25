// Esqueleto comum do elenco: só números, sem three, para as poses rodarem em teste.
// Boneco de frente para +z, sola em y = 0. "E" é a esquerda DELE (+x). Pivôs em coordenadas absolutas na pose de descanso.
const lados = (nome, pai, [x, y, z], paiFixo) => [[1, 'E'], [-1, 'D']].map(([l, s]) => [nome + s, paiFixo ? pai : pai + s, [l * x, y, z]])

const LISTA = [
  ['raiz', null, [0, 0, 0]],
  ['anel', 'raiz', [0, 0, 0]], // anel do jogador: não pula nem amassa com o corpo
  ['corpo', 'raiz', [0, 0, 0]], // altura do pulo, giro e esmagar/esticar, com pivô no chão
  ['quadril', 'corpo', [0, 0.56, 0]],
  ['tronco', 'quadril', [0, 0.6, 0]],
  ['cabeca', 'tronco', [0, 1.0, 0]],
  ['olhos', 'cabeca', [0, 1.345, 0.28]],
  ['pupilas', 'olhos', [0, 1.345, 0.28]],
  ['fecha', 'cabeca', [0, 1.37, 0.28]], // olhos fechados de rir ou de paz
  ...lados('sobr', 'cabeca', [0.125, 1.465, 0.285], true),
  ['sorriso', 'cabeca', [0, 1.17, 0.29]],
  ['aberta', 'cabeca', [0, 1.17, 0.29]],
  ['triste', 'cabeca', [0, 1.17, 0.29]],
  ['solto', 'cabeca', [0, 1.3, -0.3]], // rabo de cavalo, trança, rede...: balança com atraso (pivô por personagem)
  ['solto2', 'solto', [0, 1.1, -0.36]], // segunda metade do cabelo comprido: chega ainda mais tarde
  ['pende', 'cabeca', [0, 1.2, 0]], // brinco, bolsa, colar, saia: balança solto do cabelo (pivô e pai por personagem)
  ...lados('braco', 'tronco', [0.215, 0.9, 0], true),
  ...lados('ante', 'braco', [0.328, 0.72, 0]),
  ...lados('coxa', 'quadril', [0.11, 0.56, 0], true),
  ...lados('canela', 'coxa', [0.11, 0.33, 0]),
  ...lados('pe', 'canela', [0.11, 0.1, 0]),
]

export const JUNTAS = LISTA.map(([nome, pai, p]) => ({ nome, pai, p }))
export const J = Object.fromEntries(LISTA.map(([nome], i) => [nome, i]))
export const PERNA = { x: 0.11, quadril: 0.56, tornozelo: 0.1, coxa: 0.23, canela: 0.23 }
// R = Rz·Rx·Ry: a perna inteira inclina para o lado depois de dobrar, o que deixa a cinemática inversa exata.
export const ORDEM = 'ZXY'
