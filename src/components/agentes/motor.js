// Regras do Agentes Secretos. Funções puras: cada jogada devolve um estado novo, ou o mesmo se não vale.
import { PALAVRAS } from './palavras.js'

export const MIN_JOGADORES = 4
export const MAX_JOGADORES = 12
export const TIMES = ['vermelho', 'azul']
export const outro = (t) => (t === 'vermelho' ? 'azul' : 'vermelho')
const NORM = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function embaralhar(lista, sorte) {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// quem começa tem 9 palavras, o outro 8; 7 são neutras e 1 é o sabotador
export function novaPartida(sorte = Math.random) {
  const vez = sorte() < 0.5 ? 'vermelho' : 'azul'
  const chave = embaralhar([...Array(9).fill(vez), ...Array(8).fill(outro(vez)), ...Array(7).fill('neutro'), 'sabotador'], sorte)
  return {
    palavras: embaralhar(PALAVRAS, sorte).slice(0, 25),
    chave, abertas: Array(25).fill(false),
    vez, fase: 'dica', dica: null, palpites: 0, historico: [], vencedor: null, motivo: null, turno: 1,
  }
}

export const faltam = (j, time) => j.chave.filter((c, i) => c === time && !j.abertas[i]).length

/** A dica é uma palavra só, que não seja (nem contenha) uma palavra ainda fechada na mesa. */
export function problemaDaDica(j, palavra) {
  const p = NORM(String(palavra).trim())
  if (!p) return 'Escreva a dica.'
  if (/\s/.test(p)) return 'A dica é uma palavra só.'
  const colide = j.palavras.some((w, i) => !j.abertas[i] && (NORM(w).includes(p) || p.includes(NORM(w))))
  return colide ? 'A dica não pode ser uma palavra da mesa (nem parte dela).' : ''
}

export function darDica(j, palavra, numero) {
  const n = Math.floor(Number(numero))
  if (j.fase !== 'dica' || problemaDaDica(j, palavra) || !(n >= 1 && n <= 9)) return j
  const dica = { palavra: String(palavra).trim().slice(0, 20), numero: n, time: j.vez }
  return { ...j, fase: 'palpite', dica, palpites: 0, historico: [...j.historico, dica] }
}

const passarVez = (j) => ({ ...j, vez: outro(j.vez), fase: 'dica', dica: null, palpites: 0, turno: j.turno + 1 })
const vencer = (j, vencedor, motivo) => ({ ...j, fase: 'fim', vencedor, motivo })

export function abrir(j, i) {
  if (j.fase !== 'palpite' || j.abertas[i] !== false) return j
  const abertas = j.abertas.map((a, k) => a || k === i)
  const novo = { ...j, abertas, palpites: j.palpites + 1, ultima: i }
  const cor = j.chave[i]
  if (cor === 'sabotador') return vencer(novo, outro(j.vez), 'sabotador')
  for (const t of TIMES) if (faltam(novo, t) === 0) return vencer(novo, t, 'agentes')
  // acertou: segue até o número da dica + 1
  if (cor === j.vez && novo.palpites <= j.dica.numero) return novo
  return passarVez(novo)
}

// só dá pra parar depois de pelo menos um palpite
export const parar = (j) => (j.fase === 'palpite' && j.palpites > 0 ? passarVez(j) : j)
