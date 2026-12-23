import { useEffect } from 'react'
import { Crown, Trophy } from 'lucide-react'
import { LOGO } from '../../assets/role/index.js'
import { URL_PUBLICA } from '../../lib/urlPublica.js'
import HintRoda from '../hint/HintRoda.jsx'
import HintQuadro from '../hint/HintQuadro.jsx'
import { EQUIPES, MODS, outraEquipe } from '../hint/hintUtils.js'
import QrCode from './QrCode.jsx'
import useTvSala, { useSegundos } from './useTvSala.js'

const NOMES_JOGO = {
  hint: 'HINT',
  pdf: 'P.D.F',
  manada: 'Efeito Manada',
  themind: 'The Mind',
  respostas: 'Respostas sem Perguntas',
  draft: 'Draft FC',
  palpite: 'Palpite',
  impostor: 'Impostor',
  mimica: 'Mímica',
  tabu: 'Tabu',
  papelitos: 'Papelitos',
  quemsoueu: 'Quem Sou Eu',
  resistencia: 'Resistência',
  nota: 'Jogo da Nota',
}

const nomeDe = (jogs, id) => jogs.find((j) => j.user_id === id)?.nome ?? '...'

function Relogio({ segundos, total }) {
  if (segundos === null || segundos === undefined) return null
  const urgente = segundos <= 10
  const pct = total ? Math.max(0, Math.min(1, segundos / total)) * 100 : 100
  return (
    <div className="flex items-center gap-6">
      <span className={`w-40 text-right text-8xl font-bold tabular-nums ${urgente ? 'text-danger' : 'text-primary'}`}>{segundos}</span>
      <div className="h-5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, background: urgente ? '#ff5a5f' : '#ffba38' }} />
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ lobby (qualquer jogo)
function TvLobby({ dados }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 px-16 text-center">
      <p className="text-3xl uppercase tracking-[0.4em] text-muted">Entre pelo celular com o código</p>
      <p className="text-[12rem] font-bold leading-none tracking-tight tabular-nums text-accent">{dados.codigo}</p>
      <p className="text-3xl text-secondary">
        Abra {URL_PUBLICA.replace(/^https?:\/\//, '').replace(/\/$/, '')} e escolha {NOMES_JOGO[dados.jogo] ?? 'o jogo'}
      </p>
      <ul className="mt-4 flex max-w-6xl flex-wrap justify-center gap-4">
        {dados.jogadores.map((j) => (
          <li key={j.user_id} className="rounded-2xl border border-border-strong bg-surface px-8 py-4 text-4xl font-semibold">
            {j.nome}
          </li>
        ))}
      </ul>
      <p className="text-3xl text-muted">{dados.jogadores.length} na sala · aguardando o host iniciar</p>
    </div>
  )
}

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
                Equipe {EQUIPES[eq].nome} {emVez && <span className="ml-3 rounded-full bg-white/10 px-4 py-1 text-xl font-medium text-secondary">vez</span>}
              </span>
              <span className="text-7xl font-bold tabular-nums">
                {pts}
                <span className="text-3xl text-muted"> / {est.meta}</span>
              </span>
            </div>
            <div className="relative mt-4 h-6 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: EQUIPES[eq].cor }} />
            </div>
            <p className="mt-3 truncate text-2xl text-muted">{est.equipes[eq].map((id) => nomeDe(jogadores, id)).join(' · ')}</p>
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
  const seg = useSegundos(est.fim, offset)
  const total = { selecao: 60, revelacao: 45, jogando: est.tempo, palpite: 15, resultado: 10, rotacao: 2 }[est.fase]
  const resp = nomeDe(jogs, est.responsavel)
  const mod = est.carta ? MODS[est.carta.modalidade] : null
  const desenhar = est.carta?.modalidade === 'desenhar' && ['jogando', 'palpite', 'resultado'].includes(est.fase)

  if (est.fase === 'fim') {
    const v = est.vencedor
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8">
        <Trophy className="h-40 w-40" style={{ color: EQUIPES[v].cor }} />
        <p className="text-4xl uppercase tracking-[0.4em] text-muted">Vencedora</p>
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
    <div className="grid flex-1 grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 px-12 pb-10">
      <div className="flex flex-col gap-6">
        <PlacarGrande est={est} jogadores={jogs} />
        <div className="flex items-center gap-4 text-3xl text-secondary">
          <Crown className="h-8 w-8 text-accent" /> {resp} <span className="text-muted">· turno {est.turno}</span>
        </div>
        {!desenhar && <HintRoda roda={est.roda} zonas={est.zonas} regras={est.regras} obrigatoriaId={est.obrigatoria_id} larguraMax={430} />}
      </div>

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
              <Relogio segundos={seg} total={total} />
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
            <Relogio segundos={seg} total={total} />
          </div>
        )}

        {desenhar && (
          <div className="mx-auto w-full" style={{ maxWidth: 'min(100%, 60vh)' }}>
            <HintQuadro salaId={dados.sala_id} turno={est.turno} userId="tv" podeDesenhar={false} ativo={false} tvCodigo={dados.codigo} />
          </div>
        )}

        {est.fase === 'resultado' && est.resultado && <TvResultadoHint est={est} />}
        {est.fase === 'rotacao' && <p className="text-center text-5xl text-secondary">A roda gira...</p>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ demais jogos (placar e resumo)
function TvGenerico({ dados }) {
  const est = dados.estado ?? {}
  const jogs = dados.jogadores
  const mapa = est.placar ?? est.pontuacoes ?? null
  const ranking = mapa ? jogs.map((j) => ({ nome: j.nome, pts: Number(mapa[j.user_id] ?? 0) })).sort((a, b) => b.pts - a.pts) : null

  let destaque = null
  if (dados.jogo === 'pdf' && est.preta?.texto) destaque = est.preta.texto
  if (dados.jogo === 'manada' && est.pergunta) destaque = typeof est.pergunta === 'string' ? est.pergunta : est.pergunta.texto
  if (dados.jogo === 'respostas' && est.reveladas) {
    destaque = Object.keys(est.reveladas)
      .sort((a, b) => a - b)
      .map((k) => est.reveladas[k])
      .join(' · ')
  }
  if (dados.jogo === 'palpite' && est.pergunta) {
    destaque = est.fase === 'revelacao' && est.resultado ? `${est.pergunta}
= ${new Intl.NumberFormat('pt-BR').format(est.resultado.resposta)} ${est.resultado.unidade}` : est.pergunta
  }
  if (dados.jogo === 'impostor' && est.fase) {
    const t = { papel: 'Cada um olhando o seu papel...', discussao: 'Conversem! Quem é o impostor?', votacao: 'Hora de votar!', chute: 'O impostor foi pego e tem uma última chance...', resultado: est.resultado?.vencedor === 'grupo' ? 'O grupo venceu!' : 'Os impostores venceram!' }
    destaque = t[est.fase] ?? null
  }
  if ((dados.jogo === 'mimica' || dados.jogo === 'tabu') && est.fase) {
    const t = { preparo: 'Preparando a próxima vez...', jogando: dados.jogo === 'mimica' ? 'Adivinhem a mímica!' : 'Valendo! Sem palavra proibida.', resumo: 'Fim da vez' }
    destaque = t[est.fase] ?? null
  }
  if (dados.jogo === 'nota' && est.tema) {
    const r = est.resultado
    destaque = `${est.tema.tema}\n0 = ${est.tema.zero} · 10 = ${est.tema.dez}${est.fase === 'resumo' && r && !r.anulada ? `\nA nota era ${r.nota}` : ''}`
  }
  if (dados.jogo === 'quemsoueu' && est.fase) {
    const r = est.resultado
    destaque = est.fase === 'resumo' && r?.personagem ? `Era ${r.personagem}` : est.fase === 'jogando' ? 'Perguntas de sim ou não!' : null
  }
  if (dados.jogo === 'papelitos' && est.fase) {
    const t = { escrita: 'Escrevam os papelitos no celular...', preparo: 'Preparando a próxima vez...', jogando: ['', 'Descrevam!', 'Uma palavra só!', 'Mímica!'][est.rodada], resumo: 'Fim da vez' }
    destaque = [t[est.fase], est.pontos && `Azul ${est.pontos.azul} × ${est.pontos.vermelha} Vermelha`].filter(Boolean).join('\n') || null
  }
  if (dados.jogo === 'resistencia' && est.fase) {
    const t = {
      papel: 'Cada um olhando o seu papel...',
      proposta: 'O líder está montando a equipe...',
      votacao: 'Votação da equipe!',
      missao: 'Missão em andamento...',
      resultado: est.missoes?.at(-1)?.sucesso ? 'Missão bem-sucedida' : 'Missão sabotada',
      fim: est.vencedor === 'leais' ? 'Os leais venceram!' : 'Os traidores venceram!',
    }
    destaque = [t[est.fase], est.missoes?.length && est.missoes.map((m) => (m.sucesso ? '✅' : '❌')).join(' ')].filter(Boolean).join('\n') || null
  }
  if (dados.jogo === 'themind') destaque = `Rodada ${est.rodada ?? 1} · vidas ${est.vidas ?? '-'} · shurikens ${est.shurikens ?? '-'}`

  return (
    <div className="flex flex-1 flex-col gap-10 px-16 pb-12">
      {destaque && <p className="whitespace-pre-line rounded-3xl border border-border-strong bg-elevated p-10 text-center text-6xl font-bold leading-tight">{destaque}</p>}
      {est.vez && typeof est.vez === 'string' && est.vez.length > 20 && <p className="text-center text-4xl text-secondary">Vez de {nomeDe(jogs, est.vez)}</p>}
      {ranking ? (
        <ul className="mx-auto grid w-full max-w-5xl gap-4">
          {ranking.map((r, i) => (
            <li key={r.nome} className="flex items-center justify-between rounded-2xl border border-border bg-surface px-10 py-5 text-5xl font-semibold">
              <span>
                <span className="mr-6 text-muted">{i + 1}</span>
                {r.nome}
              </span>
              <span className="tabular-nums text-accent">{r.pts}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-wrap justify-center gap-4">
          {jogs.map((j) => (
            <li key={j.user_id} className="rounded-2xl border border-border bg-surface px-8 py-4 text-4xl font-semibold">
              {j.nome}
            </li>
          ))}
        </ul>
      )}
      {dados.status === 'finalizado' && <p className="text-center text-5xl font-bold text-accent">Fim de jogo!</p>}
    </div>
  )
}

export default function TvView({ codigo }) {
  const { dados, erro, offset } = useTvSala(codigo)

  // Tudo na TV é dimensionado pra 1920 px de largura: 1rem = largura/120, então cabe em qualquer TV ou janela.
  useEffect(() => {
    const ajustar = () => {
      document.documentElement.style.fontSize = `${Math.max(6, window.innerWidth / 120)}px`
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => {
      window.removeEventListener('resize', ajustar)
      document.documentElement.style.fontSize = ''
    }
  }, [])

  let corpo
  if (!dados) corpo = <div className="flex flex-1 items-center justify-center text-4xl text-secondary">{erro || 'Conectando na sala...'}</div>
  else if (dados.status === 'lobby') corpo = <TvLobby dados={dados} />
  else if (dados.jogo === 'hint' && dados.estado?.roda) corpo = <TvHint dados={dados} offset={offset} />
  else corpo = <TvGenerico dados={dados} />

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas text-primary" style={{ cursor: 'none' }}>
      <header className="flex items-center justify-between px-12 py-8">
        <img src={LOGO} alt="rolê" className="h-14" />
        <div className="flex items-center gap-6 text-3xl text-secondary">
          {dados && <span className="font-semibold">{NOMES_JOGO[dados.jogo] ?? dados.jogo}</span>}
          <span className="rounded-2xl border border-border-strong px-5 py-2 tabular-nums text-accent">sala {codigo}</span>
        </div>
      </header>
      {dados && dados.status !== 'lobby' && erro && <p className="px-12 text-2xl text-danger">{erro}</p>}
      <div className="flex flex-1 flex-col">{corpo}</div>
      <div className="flex justify-end px-12 pb-6">
        <QrCode texto={URL_PUBLICA} tamanho={96} className="rounded-lg opacity-80" />
      </div>
    </div>
  )
}
