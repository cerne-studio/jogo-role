import { Crown, Trophy } from 'lucide-react'
import { LOGO } from '../../assets/role/index.js'
import HintRoda from '../hint/HintRoda.jsx'
import HintQuadro from '../hint/HintQuadro.jsx'
import { EQUIPES, MODS, outraEquipe } from '../hint/hintUtils.js'
import { JOGOS_TV_LISTA } from '../../lib/jogosTv.js'
import useTvSala from './useTvSala.js'
import TvPalco from './TvPalco.jsx'
import TvLobbyNovo from './TvLobby.jsx'
import TvResultado from './TvResultado.jsx'
import TvJogo from './jogos/index.js'
import { Relogio, nomeDe } from './jogos/comum.jsx'

const NOMES_JOGO = Object.fromEntries(JOGOS_TV_LISTA.map((j) => [j.id, j.nome]))

// ------------------------------------------------------------------ HINT
function PlacarGrande({ est, jogadores }) {
  return (
    <div className="flex flex-col gap-5">
      {['azul', 'vermelha'].map((eq) => {
        const pts = est.placar?.[eq] ?? 0
        const pct = Math.max(0, Math.min(1, pts / est.meta)) * 100
        const emVez = est.vez === eq && est.fase !== 'fim'
        return (
          <div key={eq} className="rounded-3xl border border-border bg-surface px-8 py-6" style={emVez ? { borderColor: EQUIPES[eq].cor } : undefined}>
            <div className="flex items-end justify-between">
              <span className="text-4xl font-bold" style={{ color: EQUIPES[eq].cor }}>
                Equipe {EQUIPES[eq].nome} {emVez && <span className="ml-3 rounded-full bg-white/10 px-4 py-1 text-3xl font-medium text-secondary">vez</span>}
              </span>
              <span className="shrink-0 whitespace-nowrap text-7xl font-bold tabular-nums">
                {pts}
                <span className="text-3xl text-muted"> / {est.meta}</span>
              </span>
            </div>
            <div className="relative mt-4 h-6 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: EQUIPES[eq].cor }} />
            </div>
            <p className="mt-3 truncate text-3xl text-muted">{est.equipes[eq].map((id) => nomeDe(jogadores, id)).join(' · ')}</p>
          </div>
        )
      })}
    </div>
  )
}

function TvResultadoHint({ est }) {
  const r = est.resultado
  const p = r.palpite
  return (
    <div className="rounded-3xl border border-border-strong bg-elevated p-8">
      <p className="text-4xl font-bold">{r.carta.tema}</p>
      <ul className="mt-5 grid grid-cols-2 gap-3 text-3xl font-semibold">
        {r.carta.respostas.map((t, i) => (
          <li key={i} className={`rounded-2xl px-6 py-3 ${r.carta.acertadas.includes(i) ? 'bg-success/20 text-success' : 'bg-surface text-secondary'}`}>
            {r.carta.acertadas.includes(i) ? '✓ ' : ''}
            {t}
          </li>
        ))}
        <li className={`rounded-2xl px-6 py-3 ${r.proibida_dita ? 'bg-danger/25 text-danger' : 'bg-surface text-muted'}`}>Proibida: {r.carta.proibida}</li>
      </ul>
      {p?.feito && (
        <p className={`mt-5 rounded-2xl px-6 py-4 text-3xl font-semibold ${p.tipo === 'errou' ? 'bg-danger/15 text-danger' : 'bg-success/15 text-success'}`}>
          Palpite “{p.texto}” — {p.tipo === 'certo' ? 'acertou (+1)' : p.tipo === 'proibida' ? 'era a proibida (+2)' : 'errou (-1)'}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-4 text-center text-5xl font-bold tabular-nums">
        {['azul', 'vermelha'].map((e) => (
          <span key={e} style={{ color: EQUIPES[e].cor }}>
            {r.delta[e] > 0 ? `+${r.delta[e]}` : r.delta[e]}
          </span>
        ))}
      </div>
    </div>
  )
}

function TvHint({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const total = { selecao: 60, revelacao: 45, jogando: est.tempo, palpite: 15, resultado: 10, rotacao: 2 }[est.fase]
  const resp = nomeDe(jogs, est.responsavel)
  const mod = est.carta ? MODS[est.carta.modalidade] : null
  const desenhar = est.carta?.modalidade === 'desenhar' && ['jogando', 'palpite', 'resultado'].includes(est.fase)

  if (est.fase === 'fim') {
    const v = est.vencedor
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8">
        <Trophy className="h-40 w-40" style={{ color: EQUIPES[v].cor }} />
        <p className="text-4xl text-muted">Vencedora</p>
        <p className="text-9xl font-bold" style={{ color: EQUIPES[v].cor }}>
          Equipe {EQUIPES[v].nome}
        </p>
        <p className="text-6xl tabular-nums text-secondary">
          {est.placar.azul} × {est.placar.vermelha}
        </p>
      </div>
    )
  }

  return (
    <div className={`grid min-h-0 flex-1 gap-10 px-12 pb-10 ${desenhar ? 'grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : 'grid-cols-[minmax(0,5fr)_minmax(0,5fr)_minmax(0,6fr)]'}`}>
      <div className="flex flex-col gap-6">
        <PlacarGrande est={est} jogadores={jogs} />
        <div className="flex items-center gap-4 text-3xl text-secondary">
          <Crown className="h-8 w-8 text-accent" /> {resp} <span className="text-muted">· turno {est.turno}</span>
        </div>
      </div>

      {!desenhar && (
        <div className="flex min-h-0 items-center justify-center">
          <HintRoda roda={est.roda} zonas={est.zonas} regras={est.regras} obrigatoriaId={est.obrigatoria_id} larguraMax="min(100%, 70vh)" />
        </div>
      )}

      <div className="flex flex-col gap-6">
        {est.fase === 'selecao' && (
          <div className="rounded-3xl border border-border-strong bg-elevated p-8">
            <p className="text-5xl font-bold">
              Equipe <span style={{ color: EQUIPES[est.escolhe].cor }}>{EQUIPES[est.escolhe].nome}</span> escolhe a carta
            </p>
            {est.obrigatoria_id && <p className="mt-4 text-3xl text-danger">Tem carta obrigatória na roda!</p>}
            {est.reta_ativa && !est.obrigatoria_id && <p className="mt-4 text-3xl text-accent">Reta final: o adversário escolhe.</p>}
            <ul className="mt-6 grid grid-cols-1 gap-3">
              {[...est.roda]
                .sort((a, b) => a.pos - b.pos)
                .map((c) => {
                  const Icone = MODS[c.modalidade].icon
                  return (
                    <li key={c.id} className="flex items-center gap-5 rounded-2xl bg-surface px-6 py-4 text-3xl font-semibold">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: MODS[c.modalidade].cor }}>
                        <Icone className="h-8 w-8" color="#0b0b10" />
                      </span>
                      {c.tema}
                    </li>
                  )
                })}
            </ul>
            <div className="mt-6">
              <Relogio fim={est.fim} offset={offset} total={total} />
            </div>
          </div>
        )}

        {['revelacao', 'jogando', 'palpite'].includes(est.fase) && mod && (
          <div className="flex flex-col gap-6 rounded-3xl border border-border-strong bg-elevated p-8">
            <div className="flex items-center justify-between gap-6">
              <span className="inline-flex items-center gap-3 rounded-full px-6 py-3 text-3xl font-bold text-black" style={{ background: mod.cor }}>
                <mod.icon className="h-8 w-8" /> {mod.nome}
              </span>
              <span className="text-5xl font-bold">{est.carta.tema}</span>
            </div>
            {est.fase === 'revelacao' && <p className="text-4xl text-secondary">{resp} está lendo a carta...</p>}
            {est.fase === 'jogando' && (
              <p className="text-3xl text-secondary">
                {mod.regra} <b className="text-primary">{est.acertos}</b> de 5 acertadas
                {est.proibida_dita && <span className="ml-4 rounded-xl bg-danger/20 px-4 py-1 text-danger">Falaram a proibida! -2</span>}
              </p>
            )}
            {est.fase === 'palpite' && <p className="text-4xl text-accent">Equipe {EQUIPES[outraEquipe(est.vez)].nome}: uma tentativa de palpite!</p>}
            <Relogio fim={est.fim} offset={offset} total={total} />
          </div>
        )}

        {desenhar && est.fase !== 'resultado' && (
          <div className="mx-auto w-full" style={{ maxWidth: 'min(100%, 55vh)' }}>
            <HintQuadro salaId={dados.sala_id} turno={est.turno} userId="tv" podeDesenhar={false} ativo={false} tvCodigo={dados.codigo} />
          </div>
        )}

        {est.fase === 'resultado' && est.resultado && <TvResultadoHint est={est} />}
        {est.fase === 'rotacao' && <p className="text-center text-5xl text-secondary">A roda gira...</p>}
      </div>
    </div>
  )
}

export default function TvView({ codigo }) {
  const { dados, erro, offset } = useTvSala(codigo)

  let corpo
  if (!dados) corpo = <div className="flex flex-1 items-center justify-center text-4xl text-secondary">{erro || 'Conectando na sala...'}</div>
  else if (dados.status === 'lobby') corpo = <TvLobbyNovo dados={dados} />
  // o HINT tem tela final própria: precisa vir antes do resultado genérico
  else if (dados.jogo === 'hint' && dados.estado?.fase === 'fim' && dados.estado.vencedor) corpo = <TvHint dados={dados} offset={offset} />
  else if (dados.status === 'finalizado' || dados.estado?.fase === 'fim' || dados.estado?.fase === 'final') corpo = <TvResultado dados={dados} />
  else if (dados.jogo === 'hint' && dados.estado?.roda) corpo = <TvHint dados={dados} offset={offset} />
  else corpo = <TvJogo dados={dados} offset={offset} />

  return (
    <TvPalco emJogo={dados?.status === 'em_andamento'} onSair={() => window.location.assign(import.meta.env.BASE_URL)}>
    <div className="flex h-full min-h-0 w-full flex-col">
      <header className="flex items-center justify-between px-12 py-5">
        <img src={LOGO} alt="rolê" className="h-14" />
        <div className="flex items-center gap-6 text-3xl text-secondary">
          {dados && <span className="font-semibold">{NOMES_JOGO[dados.jogo] ?? dados.jogo}</span>}
          <span className="rounded-2xl border border-border-strong px-5 py-2 tabular-nums text-accent">sala {codigo}</span>
        </div>
      </header>
      {dados && dados.status !== 'lobby' && erro && <p className="px-12 text-3xl text-danger">{erro}</p>}
      <div className="flex min-h-0 flex-1 flex-col">{corpo}</div>
    </div>
    </TvPalco>
  )
}
