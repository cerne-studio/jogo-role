// Embaralhamento de verdade (Fisher–Yates). `sort(() => Math.random() - 0.5)` enviesa o resultado e
// deixa os primeiros itens saírem mais do que deveriam.
export function embaralhar(lista) {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function sortearUm(lista) {
  return lista[Math.floor(Math.random() * lista.length)]
}

const PREFIXO_SORTEIO_JUSTO = 'role:sorteio-justo:'
const PREFIXO_HISTORICO = 'role:historico:'
const memoriaSemSessionStorage = new Map()

// sessionStorage quando dá; senão (bloqueado, cheio ou vazio) a memória da página.
function lerGuardado(chave) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const salva = sessionStorage.getItem(chave)
      if (salva) return JSON.parse(salva)
    }
  } catch {
    // Privacidade do navegador pode bloquear o sessionStorage; a partida continua em memória.
  }

  return memoriaSemSessionStorage.get(chave)
}

function guardar(chave, valor) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(chave, JSON.stringify(valor))
      memoriaSemSessionStorage.delete(chave)
      return
    }
  } catch {
    // Não deixa um valor antigo no armazenamento passar na frente do que fica em memória.
    try {
      sessionStorage.removeItem(chave)
    } catch {
      // armazenamento totalmente bloqueado
    }
  }

  memoriaSemSessionStorage.set(chave, valor)
}

// Histórico do que já saiu (palavras/cartas): sobrevive a sair e voltar pro jogo.
export function lerHistorico(chave) {
  const lista = lerGuardado(`${PREFIXO_HISTORICO}${chave}`)
  return Array.isArray(lista) ? [...lista] : []
}

export function salvarHistorico(chave, lista) {
  guardar(`${PREFIXO_HISTORICO}${chave}`, lista)
}

const normalizar = (nome) => String(nome).trim().toLocaleLowerCase('pt-BR')

function lerMemoriaSorteio(chave, memoria) {
  const salva = memoria || lerGuardado(`${PREFIXO_SORTEIO_JUSTO}${chave}`) || {}
  const vezes = new Map()
  Object.entries(salva.vezes || {}).forEach(([nome, n]) => {
    const id = normalizar(nome)
    vezes.set(id, Math.max(n, vezes.get(id) ?? n))
  })
  return {
    vezes,
    ultimo: salva.ultimo ? normalizar(salva.ultimo) : null,
    elenco: (salva.elenco || [...vezes.keys()]).map(normalizar),
  }
}

function salvarMemoriaSorteio(chave, estado, memoria) {
  const salva = { ...estado, vezes: Object.fromEntries(estado.vezes) }
  if (memoria) Object.assign(memoria, salva)
  else guardar(`${PREFIXO_SORTEIO_JUSTO}${chave}`, salva)
}

// Sorteia sem deixar a mesa prever o próximo resultado. Quem saiu mais vezes recebe
// peso menor (3^-diferença para o mínimo), mas ainda pode sair de novo.
// A memória fica na sessão, separada por chave e por nome do jogador.
export function sortearJusto(participantes, quantidade = 1, opcoes = {}) {
  const nomes = [...new Set(participantes)].filter(Boolean)
  if (nomes.length === 0 || quantidade <= 0) return []

  const {
    chave = 'padrao',
    semRepetirAnterior = false,
    memoria,
  } = opcoes
  const estado = lerMemoriaSorteio(chave, memoria)
  const { vezes } = estado
  const ids = nomes.map(normalizar)

  // Quem chegou agora (novo ou de volta) entra no mínimo de quem jogou a rodada anterior,
  // pra não ser sorteado em série por causa de uma contagem parada.
  const anteriores = new Set(estado.elenco)
  const presentes = ids.filter((id) => anteriores.has(id))
  const referencia = (presentes.length > 0 ? presentes : estado.elenco)
    .map((id) => vezes.get(id))
    .filter(Number.isFinite)
  const base = referencia.length > 0 ? Math.min(...referencia) : 0
  ids.forEach((id) => {
    if (!anteriores.has(id) || !vezes.has(id)) vezes.set(id, Math.max(vezes.get(id) ?? 0, base))
  })
  estado.elenco = ids

  const candidatos = nomes.filter((nome) =>
    !(semRepetirAnterior && nomes.length > 1 && normalizar(nome) === estado.ultimo),
  )
  const minimo = Math.min(...candidatos.map((nome) => vezes.get(normalizar(nome))))
  const vencedores = candidatos
    .map((nome) => {
      const peso = 3 ** -(vezes.get(normalizar(nome)) - minimo)
      return { nome, chave: -Math.log(Math.random()) / peso }
    })
    .sort((a, b) => a.chave - b.chave)
    .slice(0, Math.min(quantidade, candidatos.length))
    .map(({ nome }) => nome)

  vencedores.forEach((nome) => {
    const id = normalizar(nome)
    vezes.set(id, vezes.get(id) + 1)
  })
  if (vencedores.length === 1) estado.ultimo = normalizar(vencedores[0])
  salvarMemoriaSorteio(chave, estado, memoria)
  return vencedores
}

// Vibra o celular (se o aparelho deixar): fim de tempo, resultado importante.
export function vibrar(padrao = [200, 80, 200]) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(padrao)
  } catch {
    // sem vibração: segue o jogo
  }
}
