// Casca comum dos jogos online de rodada (db/034): entrar/criar sala, lobby, reconexão, relógio,
// placar e fim. Cada jogo passa a configuração do lobby e as telas da partida.
import { useEffect, useRef, useState } from 'react'
import { Trophy } from 'lucide-react'
import ExitButton from '../core/ExitButton.jsx'
import Confete from '../core/Confete.jsx'
import { LARGURA } from '../core/Tela.jsx'
import CriarOuEntrarSala from '../sala/CriarOuEntrarSala.jsx'
import SalaLobby from '../sala/SalaLobby.jsx'
import useJogadorAtual from '../sala/useJogadorAtual.js'
import useSala from '../sala/useSala.js'
import { lerSalaAtiva, limparSalaAtiva } from '../sala/salaMemoria.js'
import { sairDaSala } from '../sala/sairDaSala.js'
import { useHostAusenteSala, usePresencaSala, useRelogioSala } from '../sala/salaHooks.js'
import { BannerHost, Botao, Chip, useAcaoSala } from '../sala/SalaUi.jsx'
import { CAPAS } from '../../assets/role/index.js'
import { supabase } from '../../lib/supabase.js'

export function TelaMensagem({ mensagem, onExit }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
      <ExitButton onExit={onExit} />
      <p className="max-w-sm text-sm text-secondary lg:max-w-xl xl:max-w-2xl tela-foco">{mensagem}</p>
    </div>
  )
}

export function Moldura({ children, onExit, est, topo, colunas = false }) {
  const rotulo = topo ?? (est?.n > 0 ? `Vez ${est.n} de ${est.total}` : '')
  return (
    <div className={`mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pb-20 pt-8 ${colunas ? `${LARGURA.coluna} lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:content-start lg:gap-x-8` : 'lg:max-w-3xl'}`}>
      <ExitButton onExit={onExit} />
      {rotulo && <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted lg:col-span-2 lg:row-start-1">{rotulo}</p>}
      {children}
    </div>
  )
}

export const Rotulo = ({ children, className = '' }) => (
  <p className={`text-xs font-medium uppercase tracking-widest text-muted ${className}`}>{children}</p>
)

// Configuração do lobby: só o host muda.
export function useConfigSala(salaId, est, padroes, souHost) {
  const cfg = { ...padroes, ...(est?.config ?? {}) }
  const { ocupado, erro, rodar } = useAcaoSala()
  // Dois toques antes do estado voltar do servidor não podem apagar um ao outro.
  const ultimo = useRef(cfg)
  useEffect(() => {
    ultimo.current = cfg
  }, [JSON.stringify(est?.config)]) // eslint-disable-line react-hooks/exhaustive-deps
  const mudar = async (p) => {
    const novo = { ...ultimo.current, ...p }
    // toque ignorado (ocupado) ou com erro não entra na base do próximo
    if ((await rodar('rodada_config', { p_sala_id: salaId, p_config: novo })) !== null) ultimo.current = novo
  }
  return { cfg, mudar, travado: !souHost || ocupado, erro }
}

export function Opcoes({ rotulo, valores, atual, sufixo = '', travado, onEscolher }) {
  return (
    <div className="mt-6">
      <Rotulo>{rotulo}</Rotulo>
      <div className="mt-3 grid grid-cols-3 gap-2 min-[360px]:grid-cols-4 lg:grid-cols-6">
        {valores.map((v) => (
          <Chip key={v} ativo={atual === v} disabled={travado} onClick={() => onEscolher(v)}>
            {v}
            {sufixo}
          </Chip>
        ))}
      </div>
    </div>
  )
}

// Carta secreta do próprio jogador. Se o conteúdo traz carta_n, só vale o da carta atual; `armada`
// segura os botões um instante depois da troca, pra um toque duplo não valer na carta seguinte.
export function useMinhaCarta(salaId, n, cartaN, posso) {
  const [carta, setCarta] = useState(null)
  const [armada, setArmada] = useState(null)
  const chave = `${n}:${cartaN}`
  useEffect(() => {
    if (!posso || !cartaN) return undefined
    let cancelado = false
    let id
    const buscar = () => {
      supabase
        .from('rodada_carta')
        .select('n,conteudo')
        .eq('sala_id', salaId)
        .eq('n', n)
        .maybeSingle()
        .then(({ data }) => {
          const c = data?.conteudo
          if (cancelado || !c || (c.carta_n !== undefined && c.carta_n !== cartaN)) return
          setCarta({ ...c, chave })
          clearInterval(id) // chegou a carta certa: para de perguntar
        })
    }
    id = setInterval(buscar, 900)
    buscar()
    // celular que dormiu pode ter perdido a troca de partida: confere de novo ao voltar
    document.addEventListener('visibilitychange', buscar)
    return () => {
      cancelado = true
      clearInterval(id)
      document.removeEventListener('visibilitychange', buscar)
    }
  }, [salaId, n, cartaN, posso, chave])
  const atual = posso && carta?.chave === chave ? carta : null
  const temCarta = !!atual
  useEffect(() => {
    if (!temCarta) return undefined
    const id = setTimeout(() => setArmada(chave), 1000)
    return () => clearTimeout(id)
  }, [temCarta, chave])
  return { carta: atual, armada: temCarta && armada === chave }
}

export function Placar({ est, jogadores, userId }) {
  const mapa = est.placar ?? {}
  const ranking = [...jogadores].sort((a, b) => (mapa[b.user_id] ?? 0) - (mapa[a.user_id] ?? 0))
  return (
    <div className="contents lg:block lg:col-start-2 lg:row-start-2 lg:row-span-3">
      <Rotulo className="mt-5">Placar</Rotulo>
      <ul className="mt-2 flex flex-col gap-1.5">
        {ranking.map((j, i) => (
          <li key={j.user_id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-2 text-sm">
            <span className="min-w-0 truncate">
              <span className="mr-2 text-muted">{i + 1}</span>
              {j.user_id === userId ? 'Você' : j.nome}
            </span>
            <b className="tabular-nums text-accent">{mapa[j.user_id] ?? 0}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Botão do host pra não esperar o relógio do resumo.
export function BotaoProxima({ salaId, rotulo }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  return (
    <div className="mt-4">
      <Botao pequeno disabled={ocupado} onClick={() => rodar('rodada_proxima', { p_sala_id: salaId })}>
        {rotulo}
      </Botao>
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
    </div>
  )
}

// Alguém saiu no meio e a fase ficou esperando: o host segue sem quem falta.
export function SeguirSemFalta({ salaId, est }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  return (
    <div className="mt-4">
      <Botao pequeno cor="ghost" disabled={ocupado} onClick={() => rodar('rodada_seguir', { p_sala_id: salaId, p_n: est.n ?? est.rodada, p_carta_n: est.carta_n ?? est.rodada })}>
        Seguir sem quem falta
      </Botao>
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
    </div>
  )
}

export function Fim({ salaId, est, souHost, hostAusente, onExit, festa, rotulo, titulo, detalhe, children }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  return (
    <Moldura onExit={onExit} topo="" colunas>
      {festa && <Confete />}
      <div className="mt-8 flex flex-col items-center text-center">
        <Trophy className="h-14 w-14 text-accent" />
        <Rotulo className="mt-4">{rotulo}</Rotulo>
        <h1 className="mt-1 break-words text-3xl font-bold tracking-tight">{titulo}</h1>
        <p className="mt-1 text-sm text-secondary">{detalhe}</p>
        {est.aviso && <p className="mt-2 text-sm text-secondary">{est.aviso}</p>}
      </div>
      {children}
      <div className="mt-6">
        {souHost || hostAusente ? (
          <Botao disabled={ocupado} onClick={() => rodar('rodada_nova_partida', { p_sala_id: salaId })}>
            Nova partida (mesmo grupo)
          </Botao>
        ) : (
          <p className="text-center text-sm text-secondary">Aguardando o host começar outra partida...</p>
        )}
        {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      </div>
    </Moldura>
  )
}

// Fim de jogo individual: campeões pelo placar público.
export function FimIndividual(props) {
  const { est, jogadores, userId } = props
  const mapa = est.placar ?? {}
  const topo = Math.max(0, ...jogadores.map((j) => mapa[j.user_id] ?? 0))
  const campeoes = jogadores.filter((j) => (mapa[j.user_id] ?? 0) === topo)
  return (
    <Fim
      {...props}
      festa={topo > 0 && campeoes.some((j) => j.user_id === userId)}
      rotulo={campeoes.length > 1 ? 'Empate na frente' : 'Melhor do jogo'}
      titulo={campeoes.map((j) => (j.user_id === userId ? 'Você' : j.nome)).join(' e ')}
      detalhe={`${topo} ponto${topo === 1 ? '' : 's'}`}
    >
      <Placar est={est} jogadores={jogadores} userId={userId} />
    </Fim>
  )
}

// `config(props)` desenha o lobby; `partida(props)` as telas do jogo.
// `iniciarFn`/`avancarFn`: jogos com RPCs próprias (Resistência, 035).
export default function RodadaSala({ jogo, minimo = 3, config, partida, fim: TelaFim = FimIndividual, onBack, iniciarFn = 'rodada_iniciar', avancarFn = 'rodada_avancar' }) {
  const { userId, carregando, erro: erroSessao } = useJogadorAtual()
  const [salaInfo, setSalaInfo] = useState(null)
  const [reconectando, setReconectando] = useState(true)
  const [erroIniciar, setErroIniciar] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const { sala, jogadores, removido } = useSala(salaInfo?.salaId)
  const salaId = salaInfo?.salaId
  const souHost = sala?.host_id === userId
  const { restante } = useRelogioSala(salaId, sala?.estado, avancarFn, sala?.status === 'em_andamento')
  usePresencaSala(salaId)
  const hostAusente = useHostAusenteSala(salaId, souHost)

  function sair() {
    if (salaId) sairDaSala(salaId)
    limparSalaAtiva(jogo)
    onBack()
  }

  useEffect(() => {
    if (carregando || !userId) return undefined
    const lembrada = lerSalaAtiva(jogo)
    if (!lembrada) {
      setReconectando(false)
      return undefined
    }
    let cancelado = false
    supabase.rpc('entrar_sala', { p_codigo: lembrada.codigo, p_nome: lembrada.nome }).then(({ data, error }) => {
      if (cancelado) return
      if (error) {
        if (!/Failed to fetch|NetworkError|fetch/i.test(error.message)) limparSalaAtiva(jogo)
      } else if (data.jogo === jogo) setSalaInfo({ salaId: data.sala_id, codigo: data.codigo })
      setReconectando(false)
    })
    return () => {
      cancelado = true
    }
  }, [carregando, userId, jogo])

  if (carregando || reconectando) return <TelaMensagem mensagem="Conectando..." onExit={sair} />
  if (erroSessao) return <TelaMensagem mensagem={erroSessao} onExit={sair} />
  if (!salaInfo) return <CriarOuEntrarSala capa={CAPAS[jogo]} jogo={jogo} onEntrou={setSalaInfo} onExit={sair} />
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
          capa={CAPAS[jogo]}
          codigo={salaInfo.codigo}
          jogadores={jogadores}
          souHost={souHost}
          minimo={minimo}
          erro={erroIniciar}
          iniciando={iniciando}
          onIniciar={async () => {
            setIniciando(true)
            setErroIniciar('')
            const { error } = await supabase.rpc(iniciarFn, { p_sala_id: salaId })
            setIniciando(false)
            if (error) setErroIniciar(error.message)
          }}
          onExit={sair}
        >
          {config({ salaId, est, souHost })}
        </SalaLobby>
        {banner}
      </>
    )
  }

  const props = { salaId, est, jogadores, userId, souHost, hostAusente, restante, onExit: sair }
  if (est?.fase === 'fim' || sala.status === 'finalizado') {
    return (
      <>
        <TelaFim {...props} est={est ?? {}} />
        {banner}
      </>
    )
  }
  if (!est?.fase) return <TelaMensagem mensagem="Abrindo a partida..." onExit={sair} />

  return (
    <>
      {partida(props)}
      {banner}
    </>
  )
}
