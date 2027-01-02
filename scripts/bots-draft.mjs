// Entra numa sala de Draft FC já criada e joga como N "amigos" automáticos (pra testar sozinho, sem outros celulares).
// Eles escolhem a formação, disputam o leilão (cada um tem um limite de quanto paga por jogador, pela nota) e
// escolhem a tática. Ctrl+C encerra.
//
//   node --env-file=.env scripts/bots-draft.mjs <codigo-da-sala> [quantidade=2]
import { createClient } from '@supabase/supabase-js'
import { calcularTeto, lanceMinimo } from '../src/components/futebol/draft/leilaoUtils.js'
import { passoNoLeilao, relogio } from './lib-leilao.mjs'

const [codigo, qtd = '2'] = process.argv.slice(2)
const URL = process.env.VITE_SUPABASE_URL
const KEY = process.env.VITE_SUPABASE_ANON_KEY
if (!codigo || !URL || !KEY) {
  console.error('uso: node --env-file=.env scripts/bots-draft.mjs <codigo> [quantidade]')
  process.exit(2)
}

const NOMES = ['Ana', 'Beto', 'Lucas', 'Duda', 'Caio', 'Bia', 'Teo']
const FORMACOES = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '4-5-1', '5-3-2', '3-4-3']
const dorme = (ms) => new Promise((r) => setTimeout(r, ms))

async function bot(nome, i) {
  const c = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: sessao, error } = await c.auth.signInAnonymously()
  if (error) throw error
  const { data: sala, error: e2 } = await c.rpc('entrar_sala', { p_codigo: codigo, p_nome: nome })
  if (e2) throw new Error(`${nome}: ${e2.message}`)
  console.log(`${nome} entrou na sala ${codigo}`)
  const uid = sessao.user.id
  const agora = await relogio(c)

  async function estado() {
    const { data } = await c.from('salas').select('estado,status').eq('id', sala.sala_id).single()
    return data
  }

  for (;;) {
    const s = await estado()
    const est = s?.estado ?? {}
    try {
      if (est.fase === 'formacao' && !est.formacoes?.[uid]) {
        await dorme(1500 + Math.random() * 2000)
        await c.rpc('fd_definir_formacao', { p_sala_id: sala.sala_id, p_formacao: FORMACOES[(i + 2) % FORMACOES.length] })
      } else if (est.fase === 'draft' && est.leilao) {
        const l = est.leilao
        const eu = l.part[uid]
        if (eu && !eu.ausente && l.vez === uid && agora() >= Date.parse(l.abre_em)) {
          await dorme(800 + Math.random() * 2000)
          // limite do bot neste jogador: quanto mais nota, mais ele sobe
          const limite = Math.min(calcularTeto(eu.saldo, eu.comprados, l.compras), l.abertura + Math.max(0, l.jogador.overall - 78) + ((i + l.lote) % 4))
          const valor = lanceMinimo(l)
          if (l.lider !== uid && valor <= limite) {
            const { data: r } = await c.rpc('fd_leilao_lance', { p_sala_id: sala.sala_id, p_lote: l.lote, p_jogada: l.jogada, p_valor: valor })
            if (r?.ok) console.log(`${nome} lote ${l.lote}: ${valor} em ${l.jogador.nome}`)
          } else {
            await c.rpc('fd_leilao_passar', { p_sala_id: sala.sala_id, p_lote: l.lote })
          }
        } else if (l.vez !== uid || eu?.ausente) {
          // volta da ausência e resolve prazo vencido
          await passoNoLeilao({ c, id: uid }, sala.sala_id, l, agora)
        }
      } else if (est.fase === 'tatica' && !est.taticas?.[uid]) {
        await dorme(1500 + Math.random() * 3000)
        await c.rpc('fd_definir_tatica', { p_sala_id: sala.sala_id, p_tatica: ['ofensiva', 'equilibrada', 'defensiva'][i % 3] })
      } else if (est.fase === 'prontos') {
        console.log(`${nome}: draft concluído`)
        return
      } else {
        // qualquer um da sala resolve prazos estourados (e cria o leilão em sala antiga); os bots ajudam
        await c.rpc('fd_avancar', { p_sala_id: sala.sala_id })
      }
    } catch (e) {
      console.warn(`${nome}:`, e.message)
    }
    await dorme(400)
  }
}

const n = Math.min(7, Math.max(1, Number(qtd)))
await Promise.all(Array.from({ length: n }, (_, i) => bot(NOMES[i], i)))
process.exit(0)
