// Banco local descartável: sobe um Postgres em pasta temporária, aplica db/*.sql e roda o teste SQL.
// Só fala com o cluster que ele mesmo cria em 127.0.0.1. Não lê .env nem aceita URL de banco.
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const BIN = process.env.PG_BIN || 'C:\\Program Files\\PostgreSQL\\17\\bin'
const PORTA = 55432
const SEM_HTTP = ['009', '013'] // seeds que baixam o baralho pela extensão http
const TESTES = ['partidas-3x.sql', 'leilao-sql.sql']

// nada de PG* ou DATABASE_URL herdado; mensagens em inglês para dar para ler os erros
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^PG|^DATABASE_URL$/i.test(k)))
Object.assign(env, { LC_MESSAGES: 'C', PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c client_min_messages=warning' })

function rodar(prog, args, opts = {}) {
  const r = spawnSync(join(BIN, prog), args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts })
  if (r.error) throw r.error
  return r
}

function exigir(r, oque) {
  if (r.status !== 0) throw new Error(`${oque} falhou:\n${r.stderr || r.stdout || `código ${r.status}`}`)
}

const psql = (args, opts) =>
  rodar('psql', ['-X', '-q', '-h', '127.0.0.1', '-p', String(PORTA), '-U', 'postgres', '-d', 'postgres', ...args], opts)

const aplicar = (arquivo) => exigir(psql(['-v', 'ON_ERROR_STOP=1', '-f', arquivo]), arquivo)

const portaLivre = () =>
  new Promise((ok) => {
    const s = createServer()
    s.once('error', () => ok(false))
    s.listen(PORTA, '127.0.0.1', () => s.close(() => ok(true)))
  })

// Cada bloco do teste termina em "raise exception 'RESULTADO:...'" (desfaz tudo), então o psql
// segue depois do erro e cada bloco tem que devolver exatamente o seu RESULTADO.
function testar(nome) {
  const arquivo = join(raiz, 'db', 'tests', nome)
  const blocos = (readFileSync(arquivo, 'utf8').match(/raise exception 'RESULTADO:/g) || []).length
  const r = psql(['-f', arquivo])
  const saida = r.stderr.replace(/\r/g, '')
  console.log(saida)
  exigir(r, nome)
  const erros = saida.split('\n').filter((l) => /(^|: )(ERROR|FATAL|PANIC):/.test(l))
  const inesperados = erros.filter((l) => !/ERROR: +RESULTADO:/.test(l))
  if (inesperados.length) throw new Error(`${nome}: erro fora do RESULTADO:\n${inesperados.join('\n')}`)
  if (!blocos || erros.length !== blocos) throw new Error(`${nome}: ${erros.length} RESULTADO de ${blocos} esperados`)
  const falhas = saida.split('\n').filter((l) => l.startsWith('FAIL'))
  if (falhas.length) throw new Error(`${nome}: ${falhas.length} linha(s) com erro:\n${falhas.join('\n')}`)
  const passou = saida.match(/(^|RESULTADO:)PASS /gm)?.length || 0
  if (!passou) throw new Error(`${nome}: nenhuma linha PASS`)
  console.log(`${nome}: ${passou} PASS, 0 FAIL`)
}

let pasta = null
let ligado = false

function derrubar() {
  if (!pasta) return
  if (ligado) rodar('pg_ctl', ['stop', '-D', join(pasta, 'dados'), '-m', 'fast', '-w'], { stdio: 'ignore' })
  ligado = false
  rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  pasta = null
}

for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, () => { derrubar(); process.exit(1) })

try {
  if (!(await portaLivre())) throw new Error(`porta ${PORTA} ocupada; não mexo em servidor que não criei`)
  pasta = mkdtempSync(join(tmpdir(), 'jogo-role-sql-'))
  const dados = join(pasta, 'dados')
  exigir(rodar('initdb', ['-D', dados, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8',
    '--locale-provider=builtin', '--builtin-locale=C.UTF-8', '--locale=C']), 'initdb')
  appendFileSync(join(dados, 'postgresql.conf'),
    `\nlisten_addresses = '127.0.0.1'\nport = ${PORTA}\nlc_messages = 'C'\nfsync = off\n`)
  const log = join(pasta, 'postgres.log')
  ligado = true // antes do start: se ele falhar no meio, o stop ainda roda
  // stdio ignorado: com pipe o postgres herda os descritores e o Node não volta
  const inicio = rodar('pg_ctl', ['start', '-D', dados, '-l', log, '-w'], { stdio: 'ignore' })
  if (inicio.status !== 0) throw new Error(`pg_ctl start falhou:\n${readFileSync(log, 'utf8')}`)

  aplicar(join(raiz, 'db', 'tests', 'local', 'stub.sql'))
  const migrations = readdirSync(join(raiz, 'db'))
    .filter((f) => /^\d{3}_.*\.sql$/.test(f) && !SEM_HTTP.includes(f.slice(0, 3)))
    .sort()
  for (const f of migrations) aplicar(join(raiz, 'db', f))
  aplicar(join(raiz, 'db', migrations.find((f) => f.startsWith('050')))) // tem que poder rodar de novo
  console.log(`${migrations.length} migrations aplicadas (até ${migrations.at(-1)})`)

  // no lugar dos seeds 009/013: cartas fictícias, só neste banco
  const cartas = join(pasta, 'cartas.sql')
  writeFileSync(cartas, `
    insert into pdf_cartas (tipo, lacunas, texto) select 'P', 1, 'Preta de teste ' || g || ' ___' from generate_series(1, 60) g;
    insert into pdf_cartas (tipo, texto) select 'B', 'Branca de teste ' || g from generate_series(1, 200) g;
  `)
  aplicar(cartas)

  for (const t of TESTES) testar(t)

  // corridas com 2 sessões: por último, porque gravam de verdade
  const corrida = spawnSync(process.execPath, [join(raiz, 'db', 'tests', 'leilao-concorrencia.mjs')], {
    env: { ...env, LEILAO_PSQL: join(BIN, 'psql'), LEILAO_PORTA: String(PORTA) }, encoding: 'utf8', timeout: 120000,
  })
  console.log(corrida.stdout)
  exigir(corrida, 'leilao-concorrencia.mjs')
  console.log('test:sql OK')
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  derrubar()
}
