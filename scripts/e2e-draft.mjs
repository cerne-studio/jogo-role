// Teste ponta a ponta do draft contra o Supabase real: 3 sessões anônimas, formações, o leilão inteiro (lances
// recusados, tempo esgotado, 11 titulares + 4 reservas), tática, RLS e uma sala solo (mercado).
//
//   node --env-file=.env scripts/e2e-draft.mjs
//
// Cria salas de teste e usuários anônimos; não apaga nada que não seja seu.
import { createClient } from '@supabase/supabase-js'
import { ACEITA_BANCO, calcularTeto } from '../src/components/futebol/draft/leilaoUtils.js'
import { jogarLeilao, relogio } from './lib-leilao.mjs'

const URL = process.env.VITE_SUPABASE_URL
const KEY = process.env.VITE_SUPABASE_ANON_KEY
if (!URL || !KEY) {
  console.error('Faltam VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY')
  process.exit(2)
}

let falhas = 0
function ok(nome, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${nome}${!cond && extra ? `  -> ${extra}` : ''}`)
  if (!cond) falhas++
}
const dorme = (ms) => new Promise((r) => setTimeout(r, ms))

async function jogador(nome) {
  const c = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  let ultimo = ''
  for (let t = 1; t <= 4; t++) {
    try {
      const { data, error } = await c.auth.signInAnonymously()
      if (!error) return { c, id: data.user.id, nome }
      ultimo = error.message
    } catch (e) {
      ultimo = e.message
    }
    await dorme(800 * t)
  }
  throw new Error(`login anonimo falhou: ${ultimo}`)
}

async function rpc(j, fn, args) {
  const { data, error } = await j.c.rpc(fn, args)
  return { data, error: error?.message ?? null }
}
async function esperaErro(nome, promessa, trecho) {
  const { error } = await promessa
  ok(nome, !!error && error.toLowerCase().includes(trecho.toLowerCase()), `erro recebido: ${error}`)
}
async function estadoDe(j, salaId) {
  const { data } = await j.c.from('salas').select('estado,status').eq('id', salaId).single()
  return data
}
async function esperaAte(iso) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms > 0) await dorme(ms + 900)
}

// Saldo nunca negativo, teto sempre cobre as compras que faltam, nada secreto no estado.
let violacoes = []
function invariantes(est) {
  const l = est.leilao
  for (const [u, p] of Object.entries(l.part)) {
    if (p.saldo < 0 || p.comprados > 15 || p.saldo < 15 - p.comprados) violacoes.push(`lote ${l.lote} ${u}: saldo ${p.saldo}, ${p.comprados} compras`)
  }
  if ('vistos' in l || 'cortes' in l || 'letra' in est || 'ja_escolheu' in est) violacoes.push(`lote ${l.lote}: campo que nao devia estar no estado`)
}

async function main() {
  const A = await jogador('Ana')
  const B = await jogador('Beto')
  const C = await jogador('Caio')

  // ---------- sala + lobby ----------
  const criada = await rpc(A, 'criar_sala', { p_jogo: 'draft', p_nome: A.nome })
  ok('host cria sala draft', !criada.error && criada.data?.codigo?.length === 6, criada.error)
  const salaId = criada.data.sala_id
  for (const j of [B, C]) {
    const r = await rpc(j, 'entrar_sala', { p_codigo: criada.data.codigo, p_nome: j.nome })
    ok(`${j.nome} entra na sala`, !r.error, r.error)
  }
  await esperaErro('nao-host nao configura', rpc(B, 'fd_configurar', { p_sala_id: salaId, p_modo: 'historico', p_liga: null, p_torneio: 8 }), 'so o host')
  await esperaErro('torneio invalido e recusado', rpc(A, 'fd_configurar', { p_sala_id: salaId, p_modo: 'historico', p_liga: null, p_torneio: 12 }), '8, 16 ou 20')
  const ligas = await rpc(A, 'fd_ligas', {})
  ok('lista ligas com 100+ jogadores', Array.isArray(ligas.data) && ligas.data.length >= 4, JSON.stringify(ligas.data)?.slice(0, 120))
  const cfg = await rpc(A, 'fd_configurar', { p_sala_id: salaId, p_modo: 'historico', p_liga: null, p_torneio: 8 })
  ok('host configura historico / 8 times', !cfg.error && cfg.data?.modo === 'historico', cfg.error)
  await esperaErro('nao-host nao inicia', rpc(B, 'iniciar_partida', { p_sala_id: salaId }), 'so o host')
  const ini = await rpc(A, 'iniciar_partida', { p_sala_id: salaId })
  ok('host inicia o draft', !ini.error && ini.data?.fase === 'formacao', ini.error)
  const D = await jogador('Duda')
  await esperaErro('ninguem novo entra depois de comecar', rpc(D, 'entrar_sala', { p_codigo: criada.data.codigo, p_nome: 'Duda' }), 'ja comecou')

  // ---------- RLS ----------
  const { data: pool } = await B.c.from('fd_jogadores').select('*').limit(3)
  ok('cliente nao le o pool (fd_jogadores)', (pool ?? []).length === 0)
  // assinaturas reais: o erro tem que ser de permissão, não de "função não existe"
  const semPermissao = async (fn, args) => {
    const r = await rpc(B, fn, args)
    ok(`RPC interna bloqueada (${fn})`, !!r.error && r.error.includes('permission denied'), r.error)
  }
  await semPermissao('fd_leilao_registrar', { p_sala_id: salaId, p_user: B.id, p_slot: 1, p_pid: 1, p_preco: 0, p_auto: false })
  await semPermissao('fd_leilao_abrir_lote', { p_sala_id: salaId })
  await semPermissao('fd_leilao_completar', { p_sala_id: salaId })
  const { data: segredo } = await B.c.from('fd_leilao_segredo').select('*').limit(1)
  ok('cliente nao le fd_leilao_segredo', (segredo ?? []).length === 0)
  const anon = createClient(URL, KEY, { auth: { persistSession: false } })
  const semLogin = await anon.rpc('fd_leilao_passar', { p_sala_id: salaId, p_lote: 1 })
  ok('chamada sem login e bloqueada', !!semLogin.error)
  await esperaErro('quem nao e da sala nao joga', rpc(D, 'fd_leilao_passar', { p_sala_id: salaId, p_lote: 1 }), 'nao esta')
  await esperaErro('quem nao e da sala nao ve os times', rpc(D, 'fd_times', { p_sala_id: salaId }), 'nao esta')

  // ---------- formação ----------
  await esperaErro('formacao invalida e recusada', rpc(A, 'fd_definir_formacao', { p_sala_id: salaId, p_formacao: '9-9-9' }), 'invalida')
  await rpc(A, 'fd_definir_formacao', { p_sala_id: salaId, p_formacao: '4-3-3' })
  await rpc(B, 'fd_definir_formacao', { p_sala_id: salaId, p_formacao: '4-4-2' })
  let est = (await estadoDe(A, salaId)).estado
  ok('draft ainda nao abriu com 2 de 3 formacoes', est.fase === 'formacao')
  await rpc(C, 'fd_definir_formacao', { p_sala_id: salaId, p_formacao: '3-5-2' })
  est = (await estadoDe(A, salaId)).estado
  let l = est.leilao
  ok('leilao abre quando todos escolhem a formacao', est.fase === 'draft' && l?.lote === 1 && l.compras === 15 && !l.solo && l.ordem.length === 3, JSON.stringify(est.leilao))
  await esperaErro('escolha antiga manda atualizar a pagina', rpc(A, 'fd_escolher', { p_sala_id: salaId, p_slot: 1, p_pid: 1 }), 'atualize')
  await esperaErro('lista antiga de elegiveis removida', rpc(A, 'fd_elegiveis', { p_sala_id: salaId }), 'could not find the function')

  // ---------- lote 1: lances recusados ----------
  const agora = await relogio(A.c)
  if (agora() < Date.parse(l.abre_em)) await dorme(Date.parse(l.abre_em) - agora() + 200)
  l = (await estadoDe(A, salaId)).estado.leilao
  const daVez = [A, B, C].find((j) => j.id === l.vez)
  const fora = [A, B, C].find((j) => j.id !== l.vez)
  const lance = (j, valor, jogada = l.jogada) => rpc(j, 'fd_leilao_lance', { p_sala_id: salaId, p_lote: l.lote, p_jogada: jogada, p_valor: valor })
  const teto = calcularTeto(100, 0)
  let r = await lance(fora, l.abertura)
  ok('lance fora da vez recusado', r.data?.ok === false && r.data.motivo === 'vez', r.error ?? JSON.stringify(r.data))
  r = await lance(daVez, teto + 1)
  ok('lance acima do teto recusado', r.data?.ok === false && r.data.motivo === 'teto', r.error ?? JSON.stringify(r.data))
  for (const v of [0, -1, l.abertura - 1]) {
    r = await lance(daVez, v)
    ok(`lance ${v} recusado`, r.data?.ok === false && r.data.motivo === 'valor', r.error ?? JSON.stringify(r.data))
  }
  r = await lance(daVez, l.abertura, l.jogada - 1)
  ok('jogada velha recusada', r.data?.ok === false && r.data.motivo === 'jogada', r.error ?? JSON.stringify(r.data))
  r = await lance(daVez, l.abertura)
  ok('lance na abertura aceito', r.data?.ok === true, r.error ?? JSON.stringify(r.data))
  l = (await estadoDe(A, salaId)).estado.leilao
  ok('lance publicado pra todos', l.lider === daVez.id && l.valor === l.abertura, JSON.stringify(l))
  r = await rpc(daVez, 'fd_leilao_passar', { p_sala_id: salaId, p_lote: l.lote })
  ok('lider nao passa', r.data?.ok === false && r.data.motivo === 'lider', r.error ?? JSON.stringify(r.data))
  const jogadaAntes = l.jogada
  const terceiro = [A, B, C].find((j) => j.id !== daVez.id && j.id !== l.vez)
  await rpc(terceiro, 'fd_leilao_passar', { p_sala_id: salaId, p_lote: l.lote })
  l = (await estadoDe(A, salaId)).estado.leilao
  ok('passe fora da vez nao muda a jogada', l.jogada === jogadaAntes, `${jogadaAntes} -> ${l.jogada}`)

  // ---------- tempo esgotado ----------
  await dorme(Math.max(0, Date.parse(l.prazo) - agora()) + 1300)
  const av = await rpc(A, 'fd_avancar', { p_sala_id: salaId })
  const depois = (await estadoDe(A, salaId)).estado.leilao
  ok('tempo esgotado conta como passe', !av.error && depois.jogada > jogadaAntes, av.error ?? `jogada=${depois.jogada}`)

  // ---------- resto do leilão ----------
  est = await jogarLeilao([A, B, C], salaId, { aCadaEstado: invariantes })
  ok('leilao termina na fase tatica', est.fase === 'tatica', `fase=${est.fase} lote=${est.rodada}`)
  ok('saldo e teto respeitados o tempo todo', violacoes.length === 0, violacoes.slice(0, 3).join(' | '))

  const times = (await rpc(A, 'fd_times', { p_sala_id: salaId })).data
  ok('3 times com 11 titulares e 4 reservas', times.length === 3 && times.every((t) => t.picks.length === 11 && t.banco.length === 4), times.map((t) => `${t.picks.length}+${t.banco?.length}`).join(','))
  const pids = times.flatMap((t) => [...t.picks, ...t.banco].map((p) => p.pid))
  ok('nenhum jogador repetido entre os humanos', new Set(pids).size === pids.length)
  const { ACEITA, FORMACOES } = await import('../src/components/futebol/formacoes.js')
  const encaixa = times.every((t) => t.picks.every((p) => {
    const rot = FORMACOES[t.formacao][p.slot - 1].rotulo
    return p.posicoes.some((pos) => ACEITA[rot].includes(pos))
  }))
  ok('todo titular joga na posicao onde foi colocado', encaixa)
  ok('todo reserva joga na posicao da vaga', times.every((t) => t.banco.every((p) => p.posicoes.some((pos) => ACEITA_BANCO[p.slot]?.includes(pos)))))
  ok('cada formacao tem 1 goleiro (GOL)', times.every((t) => t.picks[0].posicoes.includes('GK')))
  console.log(`      lotes: ${est.rodada}`)
  console.log(`      times: ${times.map((t) => `${t.nome} ${t.formacao} (nota media ${(t.picks.reduce((s, p) => s + p.overall, 0) / 11).toFixed(1)})`).join(' | ')}`)

  // ---------- tática ----------
  await esperaErro('tatica invalida e recusada', rpc(A, 'fd_definir_tatica', { p_sala_id: salaId, p_tatica: 'kamikaze' }), 'invalida')
  await rpc(A, 'fd_definir_tatica', { p_sala_id: salaId, p_tatica: 'ofensiva' })
  await rpc(B, 'fd_definir_tatica', { p_sala_id: salaId, p_tatica: 'defensiva' })
  est = (await estadoDe(A, salaId)).estado
  ok('espera todos escolherem a tatica', est.fase === 'tatica')
  await esperaAte(est.tatica_ate)
  const fim = await rpc(C, 'fd_avancar', { p_sala_id: salaId })
  ok('tatica sem escolha vira equilibrada', fim.data?.fase === 'prontos' && fim.data?.taticas?.[C.id] === 'equilibrada' && fim.data?.taticas?.[A.id] === 'ofensiva', fim.error ?? JSON.stringify(fim.data?.taticas))

  // ---------- solo ----------
  const solo = await rpc(A, 'criar_sala', { p_jogo: 'draft', p_nome: 'Ana' })
  const sId = solo.data.sala_id
  const si = await rpc(A, 'iniciar_partida', { p_sala_id: sId })
  ok('modo solo inicia com 1 jogador', !si.error, si.error)
  await rpc(A, 'fd_definir_formacao', { p_sala_id: sId, p_formacao: '4-2-3-1' })
  let s = (await estadoDe(A, sId)).estado
  l = s.leilao
  ok('solo: mercado abre direto', s.fase === 'draft' && l?.solo === true && l.lotes_max === 45, JSON.stringify(l))
  if (agora() < Date.parse(l.abre_em)) await dorme(Date.parse(l.abre_em) - agora() + 200)
  const caro = await rpc(A, 'fd_leilao_lance', { p_sala_id: sId, p_lote: l.lote, p_jogada: l.jogada, p_valor: l.abertura + 1 })
  ok('solo: valor acima da abertura recusado', caro.data?.ok === false && caro.data.motivo === 'valor', caro.error ?? JSON.stringify(caro.data))
  violacoes = []
  s = await jogarLeilao([A], sId, { aCadaEstado: invariantes })
  ok('solo: mercado termina na tatica', s.fase === 'tatica')
  ok('solo: saldo e teto respeitados', violacoes.length === 0, violacoes.slice(0, 3).join(' | '))
  const meu = (await rpc(A, 'fd_times', { p_sala_id: sId })).data[0]
  ok('solo: 11 titulares e 4 reservas', meu.picks.length === 11 && meu.banco.length === 4)

  console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
  process.exit(falhas ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
