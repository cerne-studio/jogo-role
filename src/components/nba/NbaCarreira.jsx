import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Play, Plus, SlidersHorizontal } from 'lucide-react'
import ExitButton from '../core/ExitButton.jsx'
import { criarRng } from '../../nba/engine/rng.js'
import { classificarCarreira } from '../../nba/engine/legado.js'
import { EVENTOS } from '../../nba/data/eventos.js'
import {
  iniciarCarreira, ehBase, podeDeclarar, draftObrigatorio, projetarDraft, realizarDraft, opcoesSemDraft,
  aceitarDuasVias, temContratoVencendo, propostasDeContrato, assinarProposta, simularAno, aposentar, fimForcado, avancarAno,
  ehExterior, irParaExterior, propostasDeVolta, IDADE_APOSENTAR, autoJogar,
} from '../../nba/engine/carreira.js'
import { selecionarEventos, resolverEscolha, aplicarEfeitos, registrarVisto, registrarDecisao } from '../../nba/engine/eventos.js'
import NbaSetup from './NbaSetup.jsx'
import { PainelJogador } from './PainelJogador.jsx'
import { LateralJogador } from './LateralJogador.jsx'
import { TreinoTela } from './NbaTreino.jsx'
import { recomendarTreino, aplicarTreino } from '../../nba/engine/treino.js'
import { BotaoPrimario, CartaoJogador, SeloLiga, TimeEscudo } from './ui.jsx'
import { TIMES } from '../../nba/data/times.js'
import CapaJogo from '../core/CapaJogo.jsx'
import { CAPAS, FOCOS } from '../../assets/role/index.js'
import { EventoTela, TemporadaTela, PlayoffsTela, PremiosTela, ResumoAnoTela } from './NbaTelasTemporada.jsx'
import { DraftDecisaoTela, DraftNoiteTela, SemDraftTela, ContratoTela, FimTela } from './NbaTelasCarreira.jsx'

const CHAVE_SAVE = 'jogo-role:nba:v2'
const EVENTOS_POR_ID = Object.fromEntries(EVENTOS.map((e) => [e.id, e]))

function lerSave() {
  try {
    const bruto = localStorage.getItem(CHAVE_SAVE)
    if (!bruto) return null
    const s = JSON.parse(bruto)
    return s && s.v === 2 && s.estado && s.fase ? s : null
  } catch {
    return null
  }
}
function gravarSave(j) {
  try {
    localStorage.setItem(CHAVE_SAVE, JSON.stringify({ ...j, v: 2 }))
  } catch {
    // sem localStorage: a carreira funciona, só não sobrevive a recarregar
  }
}
function apagarSave() {
  try {
    localStorage.removeItem(CHAVE_SAVE)
  } catch {
    // ignora
  }
}

export default function NbaCarreira({ onBack }) {
  const rng = useMemo(() => criarRng(null), [])
  const [save] = useState(() => lerSave())
  const [j, setJ] = useState({ fase: 'inicio' })
  const [painel, setPainel] = useState(null) // null | 'status' | 'dinheiro'
  const MENSAGEM_SAIR = 'Sua carreira fica salva neste aparelho. Dá pra continuar depois.'

  // grava depois de cada passo (menos nas telas de início/montagem)
  useEffect(() => {
    if (j.estado && j.fase !== 'inicio' && j.fase !== 'setup') gravarSave(j)
  }, [j])

  // ── fluxo ────────────────────────────────────────────────
  function rodarTemporada(e, pend) {
    const { estado, relatorio } = simularAno(e, rng, pend)
    setJ({ fase: 'temporada', estado, relatorio })
  }

  // começa a temporada: primeiro o treino (o técnico recomenda), depois os eventos
  function abrirTemporada(e) {
    const rec = recomendarTreino(e, rng)
    // modo rápido: segue o técnico sozinho e vai direto pra temporada (sem treino nem eventos)
    if (e.modo === 'rapido') return rodarTemporada(aplicarTreino(e, rec.recomendado, rec), {})
    setJ({ fase: 'treino', estado: e, extra: { rec } })
  }

  function confirmarTreino(escolha) {
    const e = aplicarTreino(j.estado, escolha, j.extra.rec)
    const eventos = selecionarEventos(e, rng, ehBase(e) ? 1 : 2, 'pre')
    if (!eventos.length) return rodarTemporada(e, {})
    setJ({ fase: 'evento', estado: e, fila: eventos.map((x) => x.id), idx: 0, resposta: null, pend: {} })
  }

  function finalizar(e) {
    const { estado, legado } = aposentar(e)
    setJ({ fase: 'fim', estado, extra: { legado } })
  }

  const melhorProposta = (ps) => [...ps].sort((a, b) => b.salario - a.salario)[0]

  function iniciarAno(e) {
    const rapido = e.modo === 'rapido'
    if (rapido) {
      if (ehBase(e)) {
        if (draftObrigatorio(e) || (podeDeclarar(e) && projetarDraft(e, rng).central <= 45)) return declararDraftCom(e)
        return abrirTemporada(e)
      }
      if (temContratoVencendo(e)) {
        const ps = propostasDeContrato(e, rng)
        return abrirTemporada(ps.length ? assinarProposta(e, melhorProposta(ps)) : irParaExterior(e, rng))
      }
      if (ehExterior(e)) {
        const ps = propostasDeVolta(e, rng)
        if (ps.length) return abrirTemporada(assinarProposta(e, melhorProposta(ps)))
      }
      return abrirTemporada(e)
    }
    if (ehBase(e)) {
      if (draftObrigatorio(e) || podeDeclarar(e)) {
        setJ({ fase: 'draft_decisao', estado: e, extra: { projecao: projetarDraft(e, rng), obrigatorio: draftObrigatorio(e) } })
        return
      }
      return abrirTemporada(e)
    }
    if (temContratoVencendo(e)) {
      setJ({ fase: 'contrato', estado: e, extra: { propostas: propostasDeContrato(e, rng), modo: 'vencendo' } })
      return
    }
    if (ehExterior(e)) {
      const propostas = propostasDeVolta(e, rng)
      if (propostas.length) {
        setJ({ fase: 'contrato', estado: e, extra: { propostas, modo: 'volta' } })
        return
      }
    }
    abrirTemporada(e)
  }

  function iniciar(config) {
    abrirTemporada(iniciarCarreira(config, rng))
  }

  function escolherEvento(i) {
    const ev = EVENTOS_POR_ID[j.fila[j.idx]]
    const r = resolverEscolha(ev.escolhas[i], rng)
    const ap = aplicarEfeitos(registrarVisto(j.estado, ev), r.efeitos, j.pend)
    setJ({ ...j, estado: registrarDecisao(ap.estado, ev, ev.escolhas[i], r), pend: ap.pend, resposta: r })
  }

  function proximoEvento() {
    if (j.idx + 1 < j.fila.length) setJ({ ...j, idx: j.idx + 1, resposta: null })
    else rodarTemporada(j.estado, j.pend)
  }

  function depoisDaTemporada() {
    const rel = j.relatorio
    if (j.estado.modo !== 'rapido' && rel.kind === 'nba' && rel.playoffs.classificado && rel.playoffs.series.length) {
      setJ({ ...j, fase: 'playoffs' })
    } else {
      depoisDosPlayoffs()
    }
  }

  function depoisDosPlayoffs() {
    const rel = j.relatorio
    const temTroféus = (rel.premios?.length ?? 0) > 0 || (rel.marcos?.length ?? 0) > 0 || rel.campeao
    setJ({ ...j, fase: temTroféus ? 'premios' : 'resumo' })
  }

  function fecharAno() {
    const rel = j.relatorio
    const campeaoId = rel.kind === 'nba' ? rel.playoffs?.campeao : null
    const ne = avancarAno(j.estado, rng, { campeaoId })
    if (fimForcado(ne)) return finalizar(ne)
    iniciarAno(ne)
  }

  function declararDraftCom(e) {
    const r = realizarDraft(e, rng)
    setJ({ fase: 'draft_noite', estado: r.estado, extra: { draft: r.draft } })
  }

  function declararDraft() {
    declararDraftCom(j.estado)
  }

  // modo rápido: do ponto atual até a aposentadoria, sem parar em tela nenhuma
  function simularTudo() {
    const rel = j.relatorio
    const campeaoId = rel?.kind === 'nba' ? rel.playoffs?.campeao : null
    const ne = avancarAno(j.estado, rng, { campeaoId })
    if (fimForcado(ne)) return finalizar(ne)
    const { estado } = autoJogar(ne, rng, { semEventos: true })
    setJ({ fase: 'fim', estado, extra: { legado: classificarCarreira(estado) } })
  }

  function depoisDoDraft() {
    const d = j.extra.draft
    if (d.fora && j.estado.modo === 'rapido') {
      const ofertas = opcoesSemDraft(j.estado, rng)
      abrirTemporada(ofertas.length ? aceitarDuasVias(j.estado, ofertas[0]) : irParaExterior(j.estado, rng))
    } else if (d.fora) {
      setJ({ fase: 'sem_draft', estado: j.estado, extra: { ofertas: opcoesSemDraft(j.estado, rng) } })
    } else {
      abrirTemporada(j.estado)
    }
  }

  function recomecar() {
    apagarSave()
    setJ({ fase: 'setup' })
  }

  function sairParaHome() {
    if (j.fase === 'fim') apagarSave()
    onBack()
  }

  // ── telas ────────────────────────────────────────────────
  const sair = <ExitButton onExit={sairParaHome} mensagem={j.fase === 'fim' ? 'Voltar pro início?' : MENSAGEM_SAIR} />

  if (j.fase === 'inicio') {
    const RECURSOS = [
      ['Draft', 'da faculdade ou da G League, com a sua nota na mão'],
      ['Contratos', 'propostas reais, salário, renovação e intercâmbio'],
      ['Temporadas', 'treino, eventos, jogos, playoffs e finais'],
      ['Prêmios e recordes', 'MVP, All-Star, títulos e Hall da Fama'],
    ]
    return (
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pb-8 pt-8 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,rgba(251,146,60,0.18),transparent_70%)]" />
        <ExitButton onExit={onBack} mensagem="Voltar pro início?" />
        <CapaJogo src={CAPAS.carreira} foco={FOCOS.carreira} className="relative mt-10" />
        <div className="relative mt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-accent">Jogo do Rolê</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight">Carreira NBA</h1>
          <p className="mt-2 text-sm text-secondary">Do primeiro treino ao Hall da Fama. Cada decisão muda o rumo da sua história.</p>
          <div className="mt-4 flex items-center gap-2 text-xs text-secondary"><SeloLiga tipo="nba" /><SeloLiga tipo="gleague" /><span>30 times da liga</span></div>
        </div>

        {save && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative mt-6">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-widest text-muted">Carreira salva</p>
            <CartaoJogador estado={save.estado} compacto />
          </motion.div>
        )}

        <ul className="relative mt-6 grid grid-cols-2 gap-2">
          {RECURSOS.map(([titulo, desc]) => (
            <li key={titulo} className="rounded-2xl border border-border bg-surface p-3">
              <p className="text-[13px] font-bold">{titulo}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-secondary">{desc}</p>
            </li>
          ))}
        </ul>

        <div className="relative mt-6 flex flex-wrap justify-center gap-1.5 opacity-90">
          {TIMES.map((t) => <TimeEscudo key={t.id} id={t.id} tamanho={30} />)}
        </div>

        <div className="flex-1" />
        <div className="relative flex flex-col gap-2 pt-8">
          {save && (
            <BotaoPrimario onClick={() => setJ(save)}>
              <span className="inline-flex items-center justify-center gap-2"><Play className="h-4 w-4" /> Continuar carreira</span>
            </BotaoPrimario>
          )}
          <BotaoPrimario secundario={!!save} onClick={() => { if (save) apagarSave(); setJ({ fase: 'setup' }) }}>
            <span className="inline-flex items-center justify-center gap-2"><Plus className="h-4 w-4" /> {save ? 'Nova carreira (apaga a salva)' : 'Começar carreira'}</span>
          </BotaoPrimario>
          <button onClick={onBack} className="py-3 text-sm text-secondary">Voltar</button>
        </div>
      </div>
    )
  }

  if (j.fase === 'setup') return <NbaSetup onStart={iniciar} onBack={onBack} />

  const e = j.estado
  let tela = null

  if (j.fase === 'treino') {
    tela = <TreinoTela estado={e} rec={j.extra.rec} onConfirmar={confirmarTreino} />
  } else if (j.fase === 'evento') {
    const ev = EVENTOS_POR_ID[j.fila[j.idx]]
    tela = <EventoTela estado={e} evento={ev} indice={j.idx} total={j.fila.length} resposta={j.resposta} onEscolher={escolherEvento} onContinuar={proximoEvento} />
  } else if (j.fase === 'temporada') {
    tela = <TemporadaTela estado={e} relatorio={j.relatorio} temPlayoffs={j.relatorio.kind === 'nba' && j.relatorio.playoffs.classificado && j.relatorio.playoffs.series.length > 0} onContinuar={depoisDaTemporada} />
  } else if (j.fase === 'playoffs') {
    tela = <PlayoffsTela estado={e} relatorio={j.relatorio} onContinuar={depoisDosPlayoffs} />
  } else if (j.fase === 'premios') {
    tela = <PremiosTela estado={e} relatorio={j.relatorio} onContinuar={() => setJ({ ...j, fase: 'resumo' })} />
  } else if (j.fase === 'resumo') {
    tela = <ResumoAnoTela estado={e} relatorio={j.relatorio} onProximo={fecharAno} onAposentar={() => finalizar(e)} podeAposentar={!ehBase(e) && e.idade >= IDADE_APOSENTAR} onSimularTudo={e.modo === 'rapido' ? simularTudo : undefined} />
  } else if (j.fase === 'draft_decisao') {
    tela = <DraftDecisaoTela estado={e} projecao={j.extra.projecao} obrigatorio={j.extra.obrigatorio} onDeclarar={declararDraft} onFicar={() => abrirTemporada(e)} />
  } else if (j.fase === 'draft_noite') {
    tela = <DraftNoiteTela estado={e} draft={j.extra.draft} onContinuar={depoisDoDraft} />
  } else if (j.fase === 'sem_draft') {
    tela = (
      <SemDraftTela
        estado={e}
        ofertas={j.extra.ofertas}
        podeVoltar={e.idade < 21}
        onEscolher={(o) => abrirTemporada(aceitarDuasVias({ ...e }, o))}
        onVoltar={() => abrirTemporada({ ...e, draft: null })}
        onExterior={() => abrirTemporada(irParaExterior(e, rng))}
      />
    )
  } else if (j.fase === 'contrato') {
    tela = (
      <ContratoTela
        estado={e}
        propostas={j.extra.propostas}
        modo={j.extra.modo}
        onEscolher={(p) => abrirTemporada(assinarProposta(e, p))}
        onAposentar={() => finalizar(e)}
        onExterior={() => abrirTemporada(j.extra.modo === 'volta' ? e : irParaExterior(e, rng))}
      />
    )
  } else if (j.fase === 'fim') {
    tela = <FimTela estado={e} legado={j.extra.legado} onNova={recomecar} onSair={sairParaHome} />
  }

  const comPainel = j.fase !== 'fim' && e?.modo !== 'rapido'
  return (
    <>
      {sair}
      {comPainel && (
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => setPainel('status')}
          aria-label="Status e dinheiro"
          className="fixed left-4 top-4 z-40 flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface/90 px-3 text-xs font-semibold text-secondary backdrop-blur lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" /> Status
        </motion.button>
      )}
      {comPainel ? (
        <div className="lg:mx-auto lg:flex lg:max-w-6xl lg:justify-center lg:gap-10 lg:px-8">
          <LateralJogador estado={e} onDinheiro={() => setPainel('dinheiro')} />
          <main className="min-w-0 flex-1 lg:max-w-2xl">{tela}</main>
        </div>
      ) : tela}
      <AnimatePresence>
        {painel && comPainel && (
          <PainelJogador estado={e} rng={rng} abaInicial={painel} onMudar={(ne) => setJ((p) => ({ ...p, estado: ne }))} onFechar={() => setPainel(null)} />
        )}
      </AnimatePresence>
    </>
  )
}
