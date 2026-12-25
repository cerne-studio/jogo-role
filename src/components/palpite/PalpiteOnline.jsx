import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Check, HelpCircle, Trophy } from 'lucide-react'
import ExitButton from '../core/ExitButton.jsx'
import Confete from '../core/Confete.jsx'
import CriarOuEntrarSala from '../sala/CriarOuEntrarSala.jsx'
import SalaLobby from '../sala/SalaLobby.jsx'
import useJogadorAtual from '../sala/useJogadorAtual.js'
import useSala from '../sala/useSala.js'
import { lerSalaAtiva, limparSalaAtiva } from '../sala/salaMemoria.js'
import { sairDaSala } from '../sala/sairDaSala.js'
import { useHostAusenteSala, usePresencaSala, useRelogioSala } from '../sala/salaHooks.js'
import { BannerHost, Botao, Chip, Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'
import { CAPAS } from '../../assets/role/index.js'
import { supabase } from '../../lib/supabase.js'
import { formatNumero } from '../../data/palpiteBank.js'

const JOGO = 'palpite'
const TOTAIS = [5, 10, 15, 20]
const TEMPOS = [30, 45, 60, 90]

function TelaMensagem({ mensagem, onExit }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
      <ExitButton onExit={onExit} />
      <p className="max-w-sm text-sm text-secondary lg:max-w-xl xl:max-w-2xl tela-foco">{mensagem}</p>
    </div>
  )
}

// ------------------------------------------------------------------ lobby: configuração (host)
function Config({ salaId, est, souHost }) {
  const cfg = est?.config ?? { total: 10, tempo: 45 }
  const { ocupado, erro, rodar } = useAcaoSala()
  const mudar = (parcial) => rodar('palpite_config', { p_sala_id: salaId, p_total: parcial.total ?? cfg.total, p_tempo: parcial.tempo ?? cfg.tempo })
  return (
    <div className="mt-6">
      <p className="text-xs font-medium uppercase tracking-widest text-muted">Perguntas</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {TOTAIS.map((t) => (
          <Chip key={t} ativo={cfg.total === t} disabled={!souHost || ocupado} onClick={() => mudar({ total: t })}>
            {t}
          </Chip>
        ))}
      </div>
      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">Tempo pra palpitar</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {TEMPOS.map((t) => (
          <Chip key={t} ativo={cfg.tempo === t} disabled={!souHost || ocupado} onClick={() => mudar({ tempo: t })}>
            {t}s
          </Chip>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        {souHost ? 'Cada um palpita no próprio celular, em segredo. Perto vale 1 ponto, em cheio vale 2.' : 'Só o host muda as opções.'} De 2 a 20 jogadores.
      </p>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </div>
  )
}

// ------------------------------------------------------------------ palpitando
function Palpitando({ salaId, est, jogadores, userId, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const [valor, setValor] = useState('')
  const [enviado, setEnviado] = useState(false)
  const jaEnviei = enviado || (est.enviaram ?? []).includes(userId)

  useEffect(() => {
    setValor('')
    setEnviado(false)
  }, [est.n])

  const numero = Number(String(valor).trim().replace(/\./g, '').replace(',', '.'))
  const valido = valor.trim() !== '' && Number.isFinite(numero)

  async function enviar(e) {
    e.preventDefault()
    if (!valido) return
    const r = await rodar('palpite_enviar', { p_sala_id: salaId, p_valor: numero })
    if (r) setEnviado(true)
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pb-10 pt-8 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
      <ExitButton onExit={onExit} />
      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">
        Pergunta {est.n} de {est.total} · {est.categoria}
      </p>
      <div className="mt-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-glow">
        <HelpCircle className="h-7 w-7 text-accent" />
      </div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">{est.pergunta}</h1>
      <p className="mt-2 text-sm text-secondary">Ninguém sabe a resposta exata: é chute educado. Responda em número ({est.unidade}).</p>
      <div className="mt-5">
        <Relogio restante={restante} total={est.tempo} />
      </div>

      {jaEnviei ? (
        <div className="mt-6 rounded-2xl border border-success/40 bg-success/10 px-5 py-6 text-center">
          <Check className="mx-auto h-8 w-8 text-success" />
          <p className="mt-2 text-sm font-semibold text-success">Palpite enviado!</p>
          <p className="mt-1 text-xs text-secondary">Esperando os outros ({(est.enviaram ?? []).length} de {jogadores.length})...</p>
        </div>
      ) : (
        <form onSubmit={enviar} className="mt-6 flex flex-col gap-3">
          <input
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            inputMode="decimal"
            autoFocus
            maxLength={20}
            placeholder={`Seu palpite (${est.unidade})`}
            aria-label="Seu palpite"
            className="w-full rounded-xl border border-border-strong bg-surface px-4 py-4 text-2xl font-bold tabular-nums text-primary outline-none focus:border-accent"
          />
          <Botao tipo="submit" disabled={!valido || ocupado}>
            Enviar palpite
          </Botao>
        </form>
      )}
      {erro && <p className="mt-3 text-sm text-danger">{erro}</p>}

      <ul className="mt-6 flex flex-wrap gap-2">
        {jogadores.map((j) => {
          const ok = (est.enviaram ?? []).includes(j.user_id)
          return (
            <li key={j.user_id} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${ok ? 'border-success/50 text-success' : 'border-border text-muted'}`}>
              {ok && '✓ '}
              {j.nome}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ------------------------------------------------------------------ revelação
function Revelacao({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const r = est.resultado
  const mapa = est.placar ?? {}
  const ranking = [...jogadores].sort((a, b) => (mapa[b.user_id] ?? 0) - (mapa[a.user_id] ?? 0))
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pb-10 pt-8 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
      <ExitButton onExit={onExit} />
      <p className="mt-6 text-center text-xs font-medium uppercase tracking-widest text-secondary">A resposta certa era</p>
      <motion.h1 initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-2 text-center text-5xl font-bold tracking-tight text-accent">
        {formatNumero(r.resposta)}
      </motion.h1>
      <p className="mt-1 text-center text-sm text-secondary">{r.unidade}</p>

      <ul className="mt-6 flex flex-col gap-2">
        {r.palpites.map((p) => {
          const venceu = r.vencedores.includes(p.uid)
          return (
            <li key={p.uid} className={`flex items-center justify-between rounded-xl border px-4 py-3 ${venceu ? 'border-success/40 bg-success/10' : 'border-border bg-surface'}`}>
              <span className="flex items-center gap-2 text-sm font-medium">
                {venceu && <span>{r.tipo === 'exato' ? '🎯' : '⭐'}</span>}
                {p.uid === userId ? 'Você' : nomeDe(jogadores, p.uid)}
              </span>
              <span className="text-right text-sm">
                <span className="font-bold tabular-nums">{p.valor == null ? 'sem palpite' : formatNumero(p.valor)}</span>
                {p.valor != null && <span className="ml-2 text-xs text-muted">dif. {formatNumero(p.diff)}</span>}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-center text-xs text-secondary">
        {r.tipo === 'exato' ? '🎯 Acertou em cheio: 2 pontos.' : r.tipo === 'proximo' ? '⭐ Chegou mais perto: 1 ponto.' : 'Ninguém palpitou. Ninguém pontua.'}
      </p>

      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">Placar</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {ranking.map((j, i) => (
          <li key={j.user_id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-2 text-sm">
            <span>
              <span className="mr-2 text-muted">{i + 1}</span>
              {j.user_id === userId ? 'Você' : j.nome}
            </span>
            <b className="tabular-nums text-accent">{mapa[j.user_id] ?? 0}</b>
          </li>
        ))}
      </ul>

      <div className="mt-5">
        <Relogio restante={restante} total={15} />
        {souHost && (
          <div className="mt-3">
            <Botao pequeno disabled={ocupado} onClick={() => rodar('palpite_proxima', { p_sala_id: salaId })}>
              {est.n >= est.total ? 'Ver o resultado final' : 'Próxima pergunta já'}
            </Botao>
          </div>
        )}
        {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ fim
function Fim({ salaId, est, jogadores, userId, souHost, hostAusente, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const mapa = est.placar ?? {}
  const ranking = [...jogadores].sort((a, b) => (mapa[b.user_id] ?? 0) - (mapa[a.user_id] ?? 0))
  const topo = mapa[ranking[0]?.user_id] ?? 0
  const campeoes = ranking.filter((j) => (mapa[j.user_id] ?? 0) === topo)
  const euGanhei = campeoes.some((j) => j.user_id === userId) && topo > 0
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pb-10 pt-10 lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
      <ExitButton onExit={onExit} />
      {euGanhei && <Confete />}
      <div className="mt-6 flex flex-col items-center text-center">
        <Trophy className="h-14 w-14 text-accent" />
        <p className="mt-4 text-xs font-medium uppercase tracking-widest text-muted">{campeoes.length > 1 ? 'Empate na frente' : 'Campeão'}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{campeoes.map((j) => (j.user_id === userId ? 'Você' : j.nome)).join(' e ')}</h1>
        <p className="mt-1 text-sm text-secondary">{topo} ponto{topo === 1 ? '' : 's'}</p>
      </div>
      <ul className="mt-8 flex flex-col gap-2">
        {ranking.map((j, i) => (
          <li key={j.user_id} className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3">
            <span className="text-sm font-medium">
              <span className="mr-3 text-muted">{i + 1}</span>
              {j.nome}
            </span>
            <b className="tabular-nums text-accent">{mapa[j.user_id] ?? 0}</b>
          </li>
        ))}
      </ul>
      <div className="mt-6">
        {souHost || hostAusente ? (
          <Botao disabled={ocupado} onClick={() => rodar('palpite_nova_partida', { p_sala_id: salaId })}>
            Nova partida (mesmo grupo)
          </Botao>
        ) : (
          <p className="text-center text-sm text-secondary">Aguardando o host começar outra partida...</p>
        )}
        {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ jogo
export default function PalpiteOnline({ onBack }) {
  const { userId, carregando, erro: erroSessao } = useJogadorAtual()
  const [salaInfo, setSalaInfo] = useState(null)
  const [reconectando, setReconectando] = useState(true)
  const [erroIniciar, setErroIniciar] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const { sala, jogadores, removido } = useSala(salaInfo?.salaId)
  const salaId = salaInfo?.salaId
  const souHost = sala?.host_id === userId
  const { restante } = useRelogioSala(salaId, sala?.estado, 'palpite_avancar', sala?.status === 'em_andamento')
  usePresencaSala(salaId)
  const hostAusente = useHostAusenteSala(salaId, souHost)

  function sair() {
    if (salaId) sairDaSala(salaId)
    limparSalaAtiva(JOGO)
    onBack()
  }

  useEffect(() => {
    if (carregando || !userId) return
    const lembrada = lerSalaAtiva(JOGO)
    if (!lembrada) {
      setReconectando(false)
      return
    }
    let cancelado = false
    supabase.rpc('entrar_sala', { p_codigo: lembrada.codigo, p_nome: lembrada.nome }).then(({ data, error }) => {
      if (cancelado) return
      if (error) {
        // sem rede não é motivo pra esquecer a sala; só some se a sala acabou mesmo
        if (!/Failed to fetch|NetworkError|fetch/i.test(error.message)) limparSalaAtiva(JOGO)
      } else if (data.jogo === JOGO) setSalaInfo({ salaId: data.sala_id, codigo: data.codigo })
      setReconectando(false)
    })
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregando, userId])

  if (carregando || reconectando) return <TelaMensagem mensagem="Conectando..." onExit={sair} />
  if (erroSessao) return <TelaMensagem mensagem={erroSessao} onExit={sair} />
  if (!salaInfo) return <CriarOuEntrarSala capa={CAPAS.palpite} jogo={JOGO} onEntrou={setSalaInfo} onExit={sair} />
  if (removido) return <TelaMensagem mensagem="Você não está mais nessa sala (saiu ou foi removido pelo host)." onExit={sair} />
  if (!sala) return <TelaMensagem mensagem="Entrando na sala..." onExit={sair} />

  const est = sala.estado
  const banner = <BannerHost ausente={hostAusente} salaId={salaId} />

  if (sala.status === 'lobby') {
    return (
      <>
        <SalaLobby
          salaId={salaId}
          userId={userId}
          capa={CAPAS.palpite}
          codigo={salaInfo.codigo}
          jogadores={jogadores}
          souHost={souHost}
          minimo={2}
          erro={erroIniciar}
          iniciando={iniciando}
          onIniciar={async () => {
            setIniciando(true)
            setErroIniciar('')
            const { error } = await supabase.rpc('palpite_iniciar', { p_sala_id: salaId })
            setIniciando(false)
            if (error) setErroIniciar(error.message)
          }}
          onExit={sair}
        >
          <Config salaId={salaId} est={est} souHost={souHost} />
        </SalaLobby>
        {banner}
      </>
    )
  }

  if (est?.fase === 'fim' || sala.status === 'finalizado') {
    return (
      <>
        <Fim salaId={salaId} est={est} jogadores={jogadores} userId={userId} souHost={souHost} hostAusente={hostAusente} onExit={sair} />
        {banner}
      </>
    )
  }
  if (!est?.fase) return <TelaMensagem mensagem="Abrindo a partida..." onExit={sair} />

  return (
    <>
      {est.fase === 'palpitando' && <Palpitando salaId={salaId} est={est} jogadores={jogadores} userId={userId} restante={restante} onExit={sair} />}
      {est.fase === 'revelacao' && est.resultado && (
        <Revelacao salaId={salaId} est={est} jogadores={jogadores} userId={userId} souHost={souHost} restante={restante} onExit={sair} />
      )}
      {banner}
    </>
  )
}

