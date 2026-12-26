import { SORTEAVEIS } from './catalogo.js'
import { provarCenas } from './testes/cenas.js'

provarCenas(SORTEAVEIS.filter((_, i) => i % 4 === 1))
