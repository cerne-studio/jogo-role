// Corridas do leilão com 2 sessões psql de verdade. Chamado pelo scripts/sql-local.mjs (usa o cluster dele).
// A sessão A segura a trava da sala (begin … pg_sleep … commit); a B tem que esperar e decidir com o estado novo.
import { spawn } from 'node:child_process'

const { LEILAO_PSQL: PSQL, LEILAO_PORTA: PORTA } = process.env
if (!PSQL || !PORTA) throw new Error('rode por npm run test:sql')

function sql(comandos) {
  return new Promise((ok, falha) => {
    const p = spawn(PSQL, ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1', '-p', PORTA, '-U', 'postgres', '-d', 'postgres'])
    let out = ''
    let err = ''
    p.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    p.stderr.setEncoding('utf8').on('data', (d) => (err += d))
    p.on('error', falha)
    p.on('close', (c) => (c === 0 ? ok(out.trim().split(/\r?\n/).filter(Boolean)) : falha(new Error(err))))
    p.stdin.end(comandos)
  })
}
const um = async (comandos) => (await sql(comandos)).at(-1)
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms))
const como = (u) => `select set_config('request.jwt.claim.sub', '${u}', false);\n`

let falhas = 0
const conferir = (cond, nome) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} concorrência: ${nome}`)
  if (!cond) falhas++
}

await sql(`
  insert into fd_jogadores(pool, id_fonte, nome, nome_completo, letras, posicoes, overall)
  select 'hist', 700000 + g, 'Corrida ' || g, 'Corrida ' || g, 'C',
    case when g % 8 = 0 then array['GK'] else
      (array['{CB}','{LB,LWB}','{RB,RWB}','{CDM,CM}','{CM,CAM}','{LM,LW}','{RM,RW}','{ST}'])[1 + g % 7 + (g % 3 = 0)::int]::text[] end,
    60 + (g * 7) % 33
  from generate_series(1, 240) g;`)

async function sala() {
  const u = ['11111111', '22222222'].map((p) => `${p}-0000-4000-8000-${String(Math.floor(Math.random() * 1e12)).padStart(12, '0')}`)
  await sql(`insert into auth.users(id) values ('${u[0]}'), ('${u[1]}');`)
  const r = JSON.parse(await um(como(u[0]) + `select criar_sala('draft', 'Ana');`))
  await sql(como(u[1]) + `select entrar_sala('${r.codigo}', 'Bia');`)
  await sql(como(u[0]) + `select iniciar_partida('${r.sala_id}'); select fd_definir_formacao('${r.sala_id}', '4-3-3');`
    + como(u[1]) + `select fd_definir_formacao('${r.sala_id}', '4-3-3');`)
  return { id: r.sala_id, u }
}
const leilao = async (id) => JSON.parse(await um(`select estado->'leilao' from salas where id = '${id}';`))
// prazo relativo a agora (segundos); o lote já aberto
const acertar = (id, seg) => `update salas set estado = jsonb_set(jsonb_set(estado,
  '{leilao,abre_em}', to_jsonb(clock_timestamp() - interval '20 seconds')),
  '{leilao,prazo}', to_jsonb(clock_timestamp() + make_interval(secs => ${seg}))) where id = '${id}';`
const relogio = (id, seg) => sql(acertar(id, seg))

// preparoA roda na transação de A, logo antes da chamada (o prazo não depende do tempo de abrir o psql)
async function corrida(uA, chamadaA, uB, chamadaB, preparoA = '') {
  const a = sql(como(uA) + `set application_name = 'sessao_a';\nbegin;\n${preparoA}\nselect ${chamadaA};\nselect pg_sleep(1.5);\ncommit;\n`)
  let segurando = false
  for (let i = 0; i < 100 && !segurando; i++) {
    await dormir(30)
    segurando = (await um(`select count(*) from pg_stat_activity where application_name = 'sessao_a' and query like '%pg_sleep%';`)) === '1'
  }
  const b = sql(como(uB) + `set application_name = 'sessao_b';\nselect ${chamadaB};\n`)
  let esperou = false
  for (let i = 0; i < 100 && !esperou; i++) {
    await dormir(20)
    esperou = (await um(`select count(*) from pg_stat_activity where application_name = 'sessao_b' and wait_event_type = 'Lock';`)) === '1'
  }
  const [ra, rb] = await Promise.all([a, b])
  return { a: ra.filter((l) => l.startsWith('{'))[0], b: rb.at(-1), esperou }
}
const lance = (id, l) => `fd_leilao_lance('${id}', ${l.lote}, ${l.jogada}, ${l.abertura})`
const avancar = (id) => `fd_avancar('${id}')`

{
  const s = await sala()
  await relogio(s.id, 30)
  const l = await leilao(s.id)
  const r = await corrida(l.vez, lance(s.id, l), l.vez, lance(s.id, l))
  const respostas = [JSON.parse(r.a), JSON.parse(r.b)]
  const depois = await leilao(s.id)
  conferir(r.esperou && respostas.filter((x) => x.ok).length === 1 && depois.lances.length === 1 && depois.jogada === l.jogada + 1,
    `dois lances na mesma jogada: exatamente um aceito (${respostas.map((x) => x.motivo ?? 'ok')})`)
}
{
  const s = await sala()
  await relogio(s.id, 30)
  const l = await leilao(s.id)
  // -0,3 s: dentro da graça do lance (0,8 s); quando B pega a trava (1,5 s depois), o prazo antigo venceu há mais de 1 s
  const r = await corrida(l.vez, lance(s.id, l), s.u[0], avancar(s.id), acertar(s.id, -0.3))
  const depois = await leilao(s.id)
  conferir(r.esperou && JSON.parse(r.a).ok && depois.lider === l.vez && depois.jogada === l.jogada + 1 && depois.passaram.length === 0,
    'lance antes, fd_avancar depois: o lance vale e a vez não é passada de novo')
}
{
  const s = await sala()
  await relogio(s.id, -2)
  const l = await leilao(s.id)
  const r = await corrida(s.u[0], avancar(s.id), l.vez, lance(s.id, l))
  const depois = await leilao(s.id)
  const b = JSON.parse(r.b)
  conferir(r.esperou && !b.ok && b.motivo === 'jogada' && depois.lider === null && depois.jogada === l.jogada + 1,
    `fd_avancar antes, lance depois: lance velho não altera nada (${b.motivo})`)
}
{
  const s = await sala()
  await relogio(s.id, -2)
  const l = await leilao(s.id)
  const r = await corrida(s.u[0], avancar(s.id), s.u[1], avancar(s.id))
  const depois = await leilao(s.id)
  conferir(r.esperou && depois.jogada === l.jogada + 1 && depois.passaram.length === 1 && depois.lote === l.lote,
    'dois fd_avancar juntos: avança uma vez')
}

if (falhas) process.exit(1)
