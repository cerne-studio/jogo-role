import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import ExitButton from '../../core/ExitButton.jsx'
import { supabase } from '../../../lib/supabase.js'
import { ACEITA, FORMACOES } from '../formacoes.js'
import Banco from './Banco.jsx'
import MiniCampo from './MiniCampo.jsx'
import { Bolinha, Cronometro, Nota, posPrincipal } from './draftUtils.jsx'
import {
  COMPRAS, ROTULO_BANCO, calcularTeto, erroDoLance, lanceMinimo, lanceRapido, lancesDoMaior, lotesRestantes, resultadoAnterior, situacao, slotsCheios, textoDoMotivo, vagasCompativeis,
} from './leilaoUtils.js'
import { useTick } from './useServidor.js'

const ATRIBUTOS = [
  ['ritmo', 'Ritmo'], ['chute', 'Chute'], ['passe', 'Passe'], ['drible', 'Drible'], ['defesa', 'Defesa'], ['fisico', 'Físico'],
]
const LARGURA = 'mx-auto w-full max-w-sm lg:max-w-4xl xl:max-w-6xl'
const BOTAO = 'min-h-[48px] rounded-2xl px-3 text-[15px] font-extrabold tabular-nums transition active:scale-[0.98] disabled:opacity-30 motion-reduce:transition-none'
const SECUNDARIO = `${BOTAO} border border-border-strong bg-elevated`
const PRINCIPAL = `${BOTAO} bg-accent uppercase tracking-wide text-black`

// Leilão do draft: um jogador por vez, lances em turnos. No solo vira mercado (compra ou passa).
export default function DraftLeilao({ salaId, userId, est, jogadores, agora, times, onExit }) {
  const leilao = est.leilao
  const { jogador, solo, lote } = leilao
  const [campo, setCampo] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const semAnimacao = useReducedMotion()
  useTick(200)

  useEffect(() => {
    setCampo('')
  }, [lote])
  useEffect(() => {
    setAviso('')
  }, [lote, leilao.jogada])

  const nomeDe = (uid) => (uid === userId ? 'Você' : jogadores.find((j) => j.user_id === uid)?.nome ?? 'Alguém')
  const meuTime = times.find((t) => t.user_id === userId)
  const eu = leilao.part[userId] ?? { saldo: 0, comprados: 0 }
  const compras = leilao.compras ?? COMPRAS
  const formacao = est.formacoes?.[userId] ?? '4-3-3'
  const cheios = slotsCheios(meuTime)
  const compativeis = vagasCompativeis(jogador.posicoes, cheios, (s) => ACEITA[(FORMACOES[formacao] ?? FORMACOES['4-3-3'])[s - 1]?.rotulo])
  // só afirma "sem vaga" (ou onde cabe) quando o time carregado bate com o que o leilão diz
  const emDia = !!meuTime && cheios.size === eu.comprados
  const semVaga = emDia && compativeis.length === 0
  const cabeEm = emDia ? [...new Set(compativeis.map((s) => ROTULO_BANCO[s] ?? (FORMACOES[formacao] ?? FORMACOES['4-3-3'])[s - 1]?.rotulo))].join(', ') : ''

  const agoraMs = agora()
  const abrindo = !leilao.pausado && agoraMs < Date.parse(leilao.abre_em)
  const restante = Math.min(leilao.pausado ? 45 : 10, (Date.parse(leilao.prazo) - agoraMs) / 1000)
  const teto = calcularTeto(eu.saldo, eu.comprados, compras)
  const minimo = lanceMinimo(leilao)
  const sit = situacao(leilao, userId, semVaga)
  const minhaVez = leilao.vez === userId && sit === 'minhavez'
  const travado = enviando || abrindo
  const semPassar = travado || (leilao.passaram ?? []).includes(userId) || (sit === 'completo' && leilao.pausado)
  const anterior = abrindo ? resultadoAnterior(leilao) : null
  const digitado = campo === '' ? NaN : Number(campo)

  const vendido = anterior && (anterior.u ? `Vendido: ${anterior.j} para ${nomeDe(anterior.u)} por ${anterior.v}` : `Sem lance: ${anterior.j}`)
  const abreAgora = abrindo && (sit === 'minhavez' || sit === 'espera')
  const frase = abreAgora ? 'Abrindo o lote…' : {
    fora: 'Você está só assistindo.',
    ausente: 'Você foi marcado como ausente.',
    pausa: 'Leilão pausado: ninguém respondeu.',
    completo: leilao.pausado ? 'Seu elenco está completo. Esperando quem falta voltar.' : 'Seu elenco está completo.',
    lider: 'O maior lance é seu.',
    passou: 'Você passou neste lote.',
    semvaga: 'Sem vaga no seu time para este jogador.',
    semmoeda: `Sem moedas: seu teto é ${teto}.`,
    minhavez: solo ? 'Comprar ou passar?' : 'Sua vez de dar o lance.',
    espera: leilao.vez ? `Vez de ${nomeDe(leilao.vez)}.` : 'Aguardando o próximo lote.',
  }[sit]

  async function chamar(fn, args) {
    if (enviando) return
    setEnviando(true)
    setAviso('')
    const { data, error } = await supabase.rpc(fn, { p_sala_id: salaId, ...args })
    setEnviando(false)
    if (error) setAviso(error.message)
    else if (data?.ok === false) setAviso(textoDoMotivo(data.motivo, data.teto ?? teto))
    else setCampo('')
  }

  function lance(valor) {
    const erro = erroDoLance(valor, minimo, teto)
    if (erro) {
      setAviso(textoDoMotivo(erro, teto))
      return
    }
    chamar('fd_leilao_lance', { p_lote: lote, p_jogada: leilao.jogada, p_valor: valor })
  }
  const passar = () => chamar('fd_leilao_passar', { p_lote: lote })

  const lances = lancesDoMaior(leilao)
  const vendas = [...(leilao.hist ?? [])].sort((a, b) => b.lote - a.lote).slice(0, 4)

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <ExitButton onExit={onExit} />
      <div className={`${LARGURA} flex-1 px-5 pb-64 pt-5`}>
        <div className="pr-12">
          <p className="text-lg font-extrabold leading-tight">
            Lote <span className="text-accent">{lote}</span>
            <span className="ml-2 text-xs font-semibold text-secondary">{solo ? `restam ${lotesRestantes(leilao)} jogadores` : `faltam ${lotesRestantes(leilao)} lotes`}</span>
          </p>
          <div className="mt-2 flex gap-0.5" aria-hidden>
            {Array.from({ length: compras }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < eu.comprados ? 'bg-accent' : 'bg-white/10'}`} />
            ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-secondary">
            <span><b className="text-primary tabular-nums">{eu.comprados}</b> de {compras}</span>
            <span>Saldo <b className="text-primary tabular-nums">{eu.saldo}</b></span>
            <span>Teto <b className="text-primary tabular-nums">{teto}</b></span>
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-8">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="rounded-3xl border border-border-strong bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">{solo ? 'Preço' : leilao.valor == null ? 'Lance mínimo' : 'Lance atual'}</p>
                  <motion.p
                    key={`${lote}-${leilao.valor}`}
                    initial={semAnimacao ? false : { scale: 1.18, opacity: 0.5 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="origin-left text-7xl font-black leading-none tabular-nums text-accent"
                  >
                    {leilao.valor ?? leilao.abertura}
                  </motion.p>
                  {!solo && (
                    <p className="mt-1 flex gap-1 text-sm font-semibold">
                      {leilao.lider ? <><span className="min-w-0 truncate">{nomeDe(leilao.lider)}</span><span className="shrink-0">na frente</span></> : 'Sem lance'}
                    </p>
                  )}
                </div>
                <Cronometro restante={abrindo ? 10 : restante} total={leilao.pausado ? 45 : 10} />
              </div>
              <div aria-live="polite" className="mt-3">
                {vendido && (
                  <motion.p
                    initial={semAnimacao ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-2 rounded-xl border border-accent bg-accent-glow px-3 py-2 text-sm font-bold"
                  >
                    {vendido}
                  </motion.p>
                )}
                <p className={`break-words text-sm font-semibold ${minhaVez && !abrindo ? 'text-accent' : 'text-secondary'}`}>{frase}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-elevated p-4">
              <div className="flex items-center gap-3">
                <Bolinha nome={jogador.nome} cor="#C9FA30" tam={48} />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 break-words text-lg font-bold leading-tight">{jogador.nome}</h2>
                  <p className="truncate text-xs text-secondary">{posPrincipal(jogador.posicoes)} · {jogador.pais}</p>
                  <p className="truncate text-xs text-muted">{jogador.clube} · {jogador.liga}</p>
                </div>
                <Nota valor={jogador.overall} tam="lg" />
              </div>
              {cabeEm && <p className="mt-2 text-xs font-bold text-accent">Cabe em: {cabeEm}</p>}
              {jogador.posicoes?.[0] !== 'GK' && (
                <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1.5">
                  {ATRIBUTOS.map(([k, nome]) => (
                    <div key={k} className="flex items-center gap-2 text-xs">
                      <dt className="w-11 text-secondary">{nome}</dt>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${jogador[k] ?? 0}%` }} />
                      </span>
                      <dd className="w-6 text-right font-bold tabular-nums">{jogador[k] ?? '-'}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            {!solo && (
              <div className="rounded-2xl border border-border bg-surface px-3 py-3">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">Rivais</p>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {leilao.ordem.filter((u) => u !== userId).map((u) => {
                    const p = leilao.part[u] ?? {}
                    const marca = p.ausente ? 'ausente' : leilao.lider === u ? 'na frente' : leilao.vez === u ? 'na vez' : (leilao.passaram ?? []).includes(u) ? 'passou' : ''
                    return (
                      <li key={u} className="flex items-center justify-between gap-3 text-xs">
                        <span className="flex min-w-0 gap-1 font-semibold">
                          <span className="min-w-0 truncate">{nomeDe(u)}</span>
                          {marca && <span className={`shrink-0 font-medium ${marca === 'na vez' || marca === 'na frente' ? 'text-accent' : 'text-muted'}`}>{marca}</span>}
                        </span>
                        <span className="shrink-0 tabular-nums text-secondary">{p.saldo} moedas · {Math.max(0, compras - (p.comprados ?? 0))} vagas</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {(lances.length > 0 || vendas.length > 0) && (
              <div className="rounded-2xl border border-border bg-surface px-3 py-3 text-xs">
                {lances.length > 0 && (
                  <>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">Lances deste lote</p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {lances.map((x) => <span key={x.v} className="text-secondary">{nomeDe(x.u)} <b className="text-primary tabular-nums">{x.v}</b></span>)}
                    </p>
                  </>
                )}
                {vendas.length > 0 && (
                  <>
                    <p className={`text-[10px] font-semibold uppercase tracking-widest text-muted ${lances.length ? 'mt-3' : ''}`}>Últimos lotes</p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {vendas.map((h) => (
                        <li key={h.lote} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate">{h.j}</span>
                          <span className="shrink-0 text-secondary">{h.u ? `${nomeDe(h.u)} · ${h.v}` : 'sem lance'}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex w-full min-w-0 flex-col gap-3 lg:mx-auto lg:max-w-md">
            <MiniCampo formacao={formacao} picks={meuTime?.picks ?? []} compativeis={compativeis.filter((s) => s <= 11)} />
            <Banco banco={meuTime?.banco ?? []} travado={(meuTime?.picks?.length ?? 0) < 11} compativeis={compativeis} />
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-canvas px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className={`${LARGURA} flex flex-col gap-2 lg:max-w-xl xl:max-w-xl`}>
          <p role="status" className="min-h-[1rem] text-center text-xs font-semibold text-accent">{aviso}</p>
          {(sit === 'ausente' || sit === 'pausa') && (
            <button className={PRINCIPAL} disabled={enviando} onClick={() => chamar('fd_leilao_voltar', {})}>Voltar</button>
          )}
          {sit !== 'ausente' && sit !== 'pausa' && (solo ? (
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <button className={SECUNDARIO} disabled={semPassar} onClick={passar}>Passar</button>
              <button className={PRINCIPAL} disabled={travado || !minhaVez} onClick={() => lance(leilao.abertura)}>Comprar por {leilao.abertura}</button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {[1, 5, 10].map((soma) => {
                  const valor = lanceRapido(leilao, soma)
                  return (
                    <button key={soma} className={SECUNDARIO} disabled={travado || !minhaVez || valor > teto} onClick={() => lance(valor)}>
                      +{soma} <span className="text-xs font-semibold text-secondary">({valor})</span>
                    </button>
                  )
                })}
              </div>
              <form
                className="grid grid-cols-[1fr_1.3fr_1fr] gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (minhaVez && !travado) lance(digitado)
                }}
              >
                <input
                  value={campo}
                  onChange={(e) => setCampo(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  inputMode="numeric"
                  aria-label="Valor do lance"
                  placeholder={String(minimo)}
                  className="min-h-[48px] w-full min-w-0 rounded-2xl border border-border-strong bg-white/5 px-3 text-center text-lg font-bold tabular-nums outline-none focus:border-accent"
                />
                <button type="submit" className={PRINCIPAL} disabled={travado || !minhaVez || campo === ''}>Dar lance</button>
                <button type="button" className={SECUNDARIO} disabled={semPassar || leilao.lider === userId} onClick={passar}>Passar</button>
              </form>
              {minhaVez && lanceRapido(leilao, 10) > teto && (
                <p className="text-center text-[11px] text-muted">Teto {teto}: sobra 1 moeda para cada vaga que falta.</p>
              )}
            </>
          ))}
        </div>
      </div>
    </div>
  )
}
