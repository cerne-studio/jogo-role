import { SORTEAVEIS } from './catalogo.js'
import { provarRegras } from './testes/regras.js'

// Dividido em partes só para o node rodar em paralelo.
provarRegras(SORTEAVEIS.filter((_, i) => i % 4 === 0))
