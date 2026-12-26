// Trilha original do Brasil Party, em números: nada de arquivo nem de música pronta. JS puro (roda no node --test).
// 16 tempos por compasso; `a` e `b` são duas partes de 4 compassos. Na melodia cada letra é um grau da escala
// (0-9, a-e), '-' segura a nota anterior e '.' é silêncio. Baixo: 1 fundamental, 5 quinta, 8 oitava. Ritmo: x toca, o toca fraco.
const MAIOR = [0, 2, 4, 5, 7, 9, 11], MIXO = [0, 2, 4, 5, 7, 9, 10], DORICO = [0, 2, 3, 5, 7, 9, 10], MENOR = [0, 2, 3, 5, 7, 8, 10]

export const TEMAS = {
  // sala e tabuleiro: calmas, para conversar por cima
  orla: { bpm: 104, raiz: 60, escala: MAIOR, onda: 'triangle', acordes: [0, 5, 1, 4], base: 'x..x..x...x..x..', baixo: '1.....5.1.....5.',
    ritmo: { bumbo: 'x.....o.x.....o.', aro: 'x..x..x...x..x..', ganza: 'o.o.o.o.o.o.o.o.' },
    a: ['4---..6-5-..4-..', '2---....0-2-4-..', '3---..5-4-..3-..', '1---........4-..'], b: ['7-..6-..4-----..', '5-..4-..2-----..', '3-..4-..5-..7-..', '6-------4---....'] },
  estrada: { bpm: 108, raiz: 57, escala: MIXO, onda: 'square', acordes: [0, 0, 3, 4], base: '..x...x...x...x.', baixo: '1..1....5..5....',
    ritmo: { bumbo: 'x..x....x..x....', triangulo: 'o.xoo.xoo.xoo.xo', aro: '....x.......x...' },
    a: ['4.4.5.4.2-..0-..', '4.4.5.6.7-..6-..', '5.5.6.5.3-..2-..', '4.2.1.2.0-......'], b: ['7-..7.6.5-..4-..', '6-..6.5.4-..2-..', '3.4.5.4.3.2.1.2.', '4---....4.5.6...'] },
  serra: { bpm: 112, raiz: 62, escala: MAIOR, onda: 'triangle', acordes: [0, 3, 0, 4], base: 'x...x.x...x.x...', baixo: '1...5...1...5.5.',
    ritmo: { bumbo: 'x.......x..x....', caixa: '....x.......x...', ganza: 'o.xoo.xoo.xoo.xo' },
    a: ['0.2.4-..4.5.4-..', '3.5.7-..5-..3-..', '4.2.0-..2.4.2-..', '1.2.3.2.1-......'], b: ['7-..9-..7-..4-..', '8-..7-..5-..3-..', '7-..4-..5.4.2-..', '3.2.1.3.4-......'] },
  // minigames animados
  frevo: { bpm: 150, raiz: 58, escala: MAIOR, onda: 'square', acordes: [0, 4, 4, 0], base: '..x...x...x...x.', baixo: '1...5...1...5...',
    ritmo: { bumbo: 'x.......x.......', caixa: 'x.oxx.oxx.oxxoox', prato: '..x...x...x...x.' },
    a: ['0124..42..0124..', '1346..64..1346..', '86.65.53.34.21.4', '4.2.0.2.0---....'], b: ['7.76.67.4.45.54.', '8.87.78.6.65.54.', '6456.5345.4234..', '3124..6.7---....'] },
  samba: { bpm: 132, raiz: 55, escala: MAIOR, onda: 'square', acordes: [0, 5, 1, 4], base: 'x.x..x.x.x.x..x.', baixo: '1...5..51...5..5',
    ritmo: { bumbo: 'o.......x.......', tamborim: 'x.x.xx.x.x.xx.x.', ganza: 'xoooxoooxoooxooo', caixa: '....o..o....o..o' },
    a: ['4..4.5.4..2..0..', '5..5.4.5..4..2..', '3..3.4.5..7..5..', '4..3.2.1..4.....'], b: ['7..6.7.9..7..6..', '7..5.4.5..2.....', '3..5.7.8..7..5..', '6..5.4.3..2..1..'] },
  baiao: { bpm: 126, raiz: 57, escala: MIXO, onda: 'sawtooth', acordes: [0, 6, 3, 0], base: '..x...x...x...x.', baixo: '1..1..5.1..1..5.',
    ritmo: { bumbo: 'x..x....x..x..o.', triangulo: 'oxoooxoooxoooxoo', aro: '....x..x....x..x' },
    a: ['0.24.4.54.24....', '6.86.5.65.46....', '3.57.7.57.53....', '4.42.1.21.0.....'], b: ['7.7.9.7.6.4.6...', '6.6.8.6.5.3.5...', '5.5.7.5.3.5.7...', '7.6.4.2.0---....'] },
  axe: { bpm: 138, raiz: 60, escala: MAIOR, onda: 'square', acordes: [0, 4, 5, 3], base: 'x..x..x.x..x..x.', baixo: '1..1..1.5..5..5.',
    ritmo: { bumbo: 'x...x...x...x...', caixa: '...x..x....x..x.', tamborim: 'x..x..x...x.x...', ganza: 'o.o.o.o.o.o.o.o.' },
    a: ['4.4.4.5.4-..2-..', '4.4.4.5.6-..4-..', '7.7.7.6.5-..4-..', '5.4.3.2.3-......'], b: ['7-..4.7-..4.7.8.', '8-..6.8-..6.8.9.', '9-..7.9-..7.9.8.', '7.5.3.5.7---....'] },
  carimbo: { bpm: 134, raiz: 62, escala: DORICO, onda: 'triangle', acordes: [0, 3, 0, 6], base: '..xx..xx..xx..xx', baixo: '1.....5.1..1..5.',
    ritmo: { bumbo: 'x..x..x.x..x..x.', ganza: 'xoxoxoxoxoxoxoxo', aro: '..x..x....x..x..' },
    a: ['4..4..2.4..5..4.', '5..5..3.5..7..5.', '4..4..2.0..2..4.', '3.2.1.1...6.....'], b: ['7.4.7.9.7.4.2...', '7.5.7.a.7.5.3...', '4.7.4.2.4.2.0...', '6.6.8.6.4.3.1...'] },
  forro: { bpm: 142, raiz: 59, escala: MIXO, onda: 'sawtooth', acordes: [0, 0, 4, 0], base: '..x...x...x...x.', baixo: '1..15...1..15...',
    ritmo: { bumbo: 'x..x....x..x....', triangulo: 'xoxxxoxxxoxxxoxx', caixa: '......x.......x.' },
    a: ['7.76.4.6.7......', '7.76.4.2.4......', '8.86.5.4.6......', '5.42.1.2.0......'], b: ['0.2.4.2.0.2.4...', '0.2.4.5.6.5.4...', '4.6.8.6.4.6.8...', '7.6.5.4.2.1.0...'] },
  // minigames de tensão: esperar, lembrar, não se mexer
  mangue: { bpm: 116, raiz: 52, escala: MENOR, onda: 'square', acordes: [0, 0, 5, 4], base: '......x.......x.', baixo: '1..1..1...1.1...',
    ritmo: { bumbo: 'x..x..x...x.x...', caixa: '....x..o....x.oo', agogo: 'x...o.x...x.o...' },
    a: ['7---..6-7-......', '9---..8-7-......', '5---..7-5-......', '4-..6-..4-......'], b: ['0.2.3.2.4-......', '0.2.3.4.7-......', '5.4.5.7.9-......', '8.6.4.3.1-......'] },
  espreita: { bpm: 96, raiz: 57, escala: MENOR, onda: 'triangle', acordes: [0, 5, 3, 4], base: '....x.......x...', baixo: '1.......1.5.....',
    ritmo: { bumbo: 'x.......x.o.....', aro: '...x..x....x..x.', ganza: '..o...o...o...o.' },
    a: ['0.2.0...3.2.....', '5.4.5...7.5.....', '3.4.3...5.4.....', '4.3.1...4.......'], b: ['7.......6.4.....', '9.......7.5.....', '5.......7.a.....', '8.6.....4.......'] },
}
export const DO_TABULEIRO = ['estrada', 'serra', 'orla']
const TENSOS = ['mangue', 'espreita'], SOLTOS = ['frevo', 'samba', 'baiao', 'axe', 'carimbo', 'forro']
const COM_TENSAO = ['cores', 'estatua', 'farol', 'batata', 'trapiche', 'pilha']

// Tema do próximo minigame: combina com o jogo e nunca é um dos últimos que tocaram.
export function temaDoJogo(jogo, tocados = [], sorte = Math.random) {
  const lista = jogo === 'batucada' ? ['samba', 'axe', 'frevo'] : COM_TENSAO.includes(jogo) ? TENSOS : SOLTOS
  const livres = lista.filter(t => !tocados.slice(-(lista.length - 1)).includes(t))
  return livres[Math.floor(sorte() * livres.length)] ?? lista[0]
}
