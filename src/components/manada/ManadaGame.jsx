import { sairDaSala } from '../sala/sairDaSala.js'
import { useEffect, useState } from 'react'
import ExitButton from '../core/ExitButton.jsx'
import CriarOuEntrarSala from '../sala/CriarOuEntrarSala.jsx'
import SalaLobby from '../sala/SalaLobby.jsx'
import { CAPAS } from '../../assets/role/index.js'
import useJogadorAtual from '../sala/useJogadorAtual.js'
import useSala from '../sala/useSala.js'
import { lerSalaAtiva, limparSalaAtiva } from '../sala/salaMemoria.js'
import { supabase } from '../../lib/supabase.js'
import ManadaPergunta from './ManadaPergunta.jsx'
import ManadaRevelacao from './ManadaRevelacao.jsx'
import ManadaRevisao from './ManadaRevisao.jsx'
import { useHostAusenteSala, usePresencaSala, useRelogioSala } from '../sala/salaHooks.js'
import { BannerHost } from '../sala/SalaUi.jsx'

const JOGO = 'manada'

function TelaMensagem({ mensagem, onExit }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
      <ExitButton onExit={onExit} />
      <p className="max-w-sm text-sm text-secondary lg:max-w-xl xl:max-w-2xl tela-foco">{mensagem}</p>
    </div>
  )
}

export default function ManadaGame({ onBack }) {
  const { userId, carregando, erro: erroSessao } = useJogadorAtual()
  const [salaInfo, setSalaInfo] = useState(null)
  const [reconectando, setReconectando] = useState(true)
  const [erroIniciar, setErroIniciar] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const { sala, jogadores, removido } = useSala(salaInfo?.salaId)

  const emJogo = sala?.status === 'em_andamento'
  usePresencaSala(salaInfo?.salaId)
  const hostAusente = useHostAusenteSala(salaInfo?.salaId, sala?.host_id === userId)
  const { restante } = useRelogioSala(salaInfo?.salaId, sala?.estado, 'manada_avancar', emJogo)

  function sair() {
    if (salaInfo?.salaId) sairDaSala(salaInfo.salaId)
    limparSalaAtiva(JOGO)
    onBack()
  }

  // Reconexão automática: se o celular travou/recarregou no meio de uma
  // partida real, volta pra sala sem pedir o código de novo.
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
        limparSalaAtiva(JOGO)
      } else {
        setSalaInfo({ salaId: data.sala_id, codigo: data.codigo })
      }
      setReconectando(false)
    })
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregando, userId])

  if (carregando || reconectando) return <TelaMensagem mensagem="Conectando..." onExit={sair} />
  if (erroSessao) return <TelaMensagem mensagem={erroSessao} onExit={sair} />

  if (!salaInfo) {
    return <CriarOuEntrarSala capa={CAPAS.manada} jogo={JOGO} onEntrou={setSalaInfo} onExit={sair} />
  }

  if (removido) return <TelaMensagem mensagem="Você não está mais nessa sala (saiu ou foi removido pelo host)." onExit={sair} />
  if (!sala) return <TelaMensagem mensagem="Entrando na sala..." onExit={sair} />

  const souHost = sala.host_id === userId

  if (sala.status === 'lobby') {
    return (
      <SalaLobby
          salaId={salaInfo.salaId}
          userId={userId}
      capa={CAPAS.manada}
        codigo={salaInfo.codigo}
        jogadores={jogadores}
        souHost={souHost}
        erro={erroIniciar}
        iniciando={iniciando}
        onIniciar={async () => {
          setIniciando(true)
          setErroIniciar('')
          const { error } = await supabase.rpc('iniciar_partida', { p_sala_id: salaInfo.salaId })
          setIniciando(false)
          if (error) setErroIniciar(error.message)
        }}
        onExit={sair}
      />
    )
  }

  const manda = souHost || hostAusente
  let tela
  if (sala.estado.fase === 'revisao') {
    tela = <ManadaRevisao key={sala.estado.rodada} sala={sala} manda={manda} restante={restante} onExit={sair} />
  } else if (!sala.estado.revelado) {
    tela = (
      <ManadaPergunta
        n={sala.estado.n}
        key={sala.estado.n}
        salaId={salaInfo.salaId}
        rodada={sala.estado.rodada}
        pergunta={sala.estado.pergunta}
        jogadoresConfirmados={sala.estado.jogadores_confirmados}
        totalJogadores={sala.estado.total_jogadores}
        restante={restante}
        onExit={sair}
      />
    )
  } else {
    tela = <ManadaRevelacao sala={sala} jogadores={jogadores} souHost={manda} onExit={sair} />
  }

  return (
    <>
      {tela}
      <BannerHost ausente={hostAusente} salaId={salaInfo.salaId} />
    </>
  )
}
