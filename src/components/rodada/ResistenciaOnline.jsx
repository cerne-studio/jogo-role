// Resistência online (db/035): o papel vem só na própria carta; voto e missão fecham no servidor.
import { useEffect, useState } from 'react'
import { Check, Eye, X } from 'lucide-react'
import RodadaSala, { Fim, Moldura, Rotulo, useMinhaCarta } from './RodadaSala.jsx'
import { Botao, Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'

const SEGUNDOS = { papel: 30, proposta: 90, votacao: 45, missao: 30, resultado: 12 }

function Trilha({ est }) {
  return (
    <>
      <div className="mt-4 flex justify-between gap-2">
        {est.tamanhos.map((tam, i) => {
          const m = est.missoes[i]
          const cor = m ? (m.sucesso ? 'bg-accent text-black' : 'bg-danger text-white') : i === est.missao - 1 ? 'border-2 border-accent' : 'border border-border-strong text-muted'
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold ${cor}`}>
                {m ? m.sucesso ? <Check size={18} /> : <X size={18} /> : tam}
              </div>
              {est.falhas_por_missao[i] > 1 && <span className="text-[10px] text-muted">2 falhas</span>}
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 text-xs text-muted">
        Rejeições
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < est.rejeicoes ? 'bg-danger' : 'bg-white/15'}`} />
        ))}
      </div>
    </>
  )
}

// Segurar pra ver: quem está do lado não lê de relance.
function MeuPapel({ carta, jogadores }) {
  const [vendo, setVendo] = useState(false)
  if (!carta) return <p className="mt-4 text-center text-sm text-muted">Recebendo seu papel...</p>
  const traidor = carta.papel === 'traidor'
  return (
    <button
      type="button"
      onPointerDown={() => setVendo(true)}
      onPointerUp={() => setVendo(false)}
      onPointerLeave={() => setVendo(false)}
      onPointerCancel={() => setVendo(false)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setVendo((v) => !v)}
      onContextMenu={(e) => e.preventDefault()}
      className="mt-4 min-h-[88px] w-full select-none rounded-xl border border-border-strong bg-surface px-4 py-3 text-center"
    >
      {vendo ? (
        <>
          <span className={`block text-2xl font-bold ${traidor ? 'text-danger' : 'text-accent'}`}>Você é {traidor ? 'TRAIDOR' : 'LEAL'}</span>
          <span className="mt-1 block text-sm text-secondary">
            {traidor ? `Com você: ${carta.comparsas.map((id) => nomeDe(jogadores, id)).join(', ')}` : 'Aprove só equipes em que você confia.'}
          </span>
        </>
      ) : (
        <span className="flex items-center justify-center gap-2 text-sm font-semibold text-secondary">
          <Eye size={16} /> Segure para ver seu papel
        </span>
      )}
    </button>
  )
}

function UltimoVoto({ voto, jogadores }) {
  if (!voto) return null
  const nomes = (sim) => Object.entries(voto.votos).filter(([, v]) => v === sim).map(([id]) => nomeDe(jogadores, id)).join(', ') || 'ninguém'
  return (
    <div className="mt-4 rounded-lg bg-white/5 px-4 py-3 text-sm">
      <p className="font-semibold">Última votação: {voto.aprovada ? 'equipe aprovada' : 'equipe reprovada'}</p>
      <p className="mt-1 break-words text-secondary">A favor: {nomes(true)}</p>
      <p className="break-words text-secondary">Contra: {nomes(false)}</p>
    </div>
  )
}

function Partida({ salaId, est, jogadores, userId, souHost, hostAusente, restante, onExit }) {
  const jogando = est.participantes.includes(userId)
  const { carta } = useMinhaCarta(salaId, est.papel_n, est.papel_n, jogando)
  const { ocupado, erro, rodar, setErro } = useAcaoSala()
  // escolhas locais valem só pra fase em que foram feitas
  const [marca, setMarca] = useState({ n: 0, equipe: [], voto: null })
  const local = marca.n === est.n ? marca : { n: est.n, equipe: [], voto: null }
  // voto e missão caem no mesmo lugar da tela: arma 1 s depois de trocar de fase (toque atrasado não sabota)
  const fase = `${est.n}:${est.fase}`
  const [armada, setArmada] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setArmada(fase), 1000)
    return () => clearTimeout(id)
  }, [fase])
  const travado = ocupado || armada !== fase
  const agir = (acao, dados = {}) => rodar('resist_acao', { p_sala_id: salaId, p_n: est.n, p_acao: acao, p_dados: dados })
  const nome = (id) => (id === userId ? 'Você' : nomeDe(jogadores, id))
  const equipe = est.equipe.map(nome).join(', ')
  const souLider = est.lider === userId
  const nTeam = est.tamanho

  const alternar = (id) => {
    setErro('')
    const tem = local.equipe.includes(id)
    if (!tem && local.equipe.length >= nTeam) return
    setMarca({ ...local, equipe: tem ? local.equipe.filter((x) => x !== id) : [...local.equipe, id] })
  }

  return (
    <Moldura onExit={onExit} topo={est.fase === 'papel' ? 'Resistência' : `Missão ${est.missao} de 5`} colunas>
      <div className="contents lg:block lg:col-start-1 lg:row-start-1">
      <Trilha est={est} />
      <div className="mt-4">
        <Relogio restante={restante} total={SEGUNDOS[est.fase]} />
      </div>
      {est.aviso && <p className="mt-3 text-center text-sm text-secondary">{est.aviso}</p>}
      {!jogando && <p className="mt-4 text-center text-sm text-secondary">Você está assistindo e entra na próxima partida.</p>}

      {est.fase === 'papel' && jogando && (
        <>
          <p className="mt-4 text-center text-sm text-secondary">São {est.total_espioes} traidores entre {est.participantes.length}.</p>
          <div className="mt-4">
            {est.prontos.includes(userId) ? (
              <p className="text-center text-sm text-secondary">Aguardando os outros ({est.prontos.length}/{est.participantes.length})</p>
            ) : (
              <Botao disabled={ocupado || !carta} onClick={() => agir('pronto')}>Pronto</Botao>
            )}
          </div>
        </>
      )}

      {est.fase === 'proposta' && (
        <>
          <Rotulo className="mt-5">{souLider ? `Escolha ${nTeam} para a missão` : `Líder: ${nome(est.lider)}`}</Rotulo>
          {souLider ? (
            <>
              <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-3">
                {est.participantes.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={local.equipe.includes(id)}
                    onClick={() => alternar(id)}
                    className={`min-h-[44px] truncate rounded-lg px-3 py-2 text-sm font-semibold ${local.equipe.includes(id) ? 'bg-accent text-black' : 'border border-border-strong bg-surface text-secondary'}`}
                  >
                    {nome(id)}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <Botao disabled={ocupado || local.equipe.length !== nTeam} onClick={() => agir('equipe', { ids: local.equipe })}>
                  Propor equipe ({local.equipe.length}/{nTeam})
                </Botao>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-secondary">{nome(est.lider)} está escolhendo {nTeam} pessoas. Conversem!</p>
          )}
          <UltimoVoto voto={est.ultimo_voto} jogadores={jogadores} />
        </>
      )}

      {est.fase === 'votacao' && (
        <>
          <Rotulo className="mt-5">Equipe de {nome(est.lider)}</Rotulo>
          <p className="mt-1 break-words text-lg font-semibold">{equipe}</p>
          {jogando && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Botao cor={local.voto === false ? 'ghost' : 'accent'} disabled={travado} onClick={async () => { if ((await agir('voto', { sim: true })) !== null) setMarca({ ...local, voto: true }) }}>
                Aprovar
              </Botao>
              <Botao cor={local.voto === true ? 'ghost' : 'danger'} disabled={travado} onClick={async () => { if ((await agir('voto', { sim: false })) !== null) setMarca({ ...local, voto: false }) }}>
                Reprovar
              </Botao>
            </div>
          )}
          <p className="mt-3 text-center text-sm text-secondary">
            {est.votaram.includes(userId) ? 'Voto enviado. ' : ''}{est.votaram.length}/{est.participantes.length} votaram. Empate reprova.
          </p>
        </>
      )}

      {est.fase === 'missao' && (
        <>
          <Rotulo className="mt-5">Missão em andamento</Rotulo>
          <p className="mt-1 break-words text-lg font-semibold">{equipe}</p>
          {est.equipe.includes(userId) && !est.cumpriram.includes(userId) ? (
            <>
              <p className="mt-3 text-sm text-secondary">Escolha em segredo. Só traidor consegue sabotar.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Botao disabled={travado} onClick={() => agir('missao', { sabotar: false })}>Sucesso</Botao>
                <Botao cor="danger" disabled={travado} onClick={() => agir('missao', { sabotar: true })}>Sabotar</Botao>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-secondary">Aguardando a equipe ({est.cumpriram.length}/{est.equipe.length})</p>
          )}
          <UltimoVoto voto={est.ultimo_voto} jogadores={jogadores} />
        </>
      )}

      {est.fase === 'resultado' && (
        <div className="mt-6 text-center">
          <h2 className={`text-2xl font-bold ${est.missoes.at(-1).sucesso ? 'text-accent' : 'text-danger'}`}>
            {est.missoes.at(-1).sucesso ? 'Missão bem-sucedida' : 'Missão sabotada'}
          </h2>
          <p className="mt-1 text-sm text-secondary">
            {est.missoes.at(-1).falhas} sabotage{est.missoes.at(-1).falhas === 1 ? 'm' : 'ns'}
          </p>
          {(souHost || hostAusente) && (
            <div className="mt-4">
              <Botao pequeno disabled={ocupado} onClick={() => agir('seguir')}>Continuar</Botao>
            </div>
          )}
        </div>
      )}

      {erro && <p className="mt-3 text-center text-sm text-danger">{erro}</p>}
      </div>
      {jogando && <div className="contents lg:block lg:col-start-2 lg:row-start-1"><MeuPapel carta={carta} jogadores={jogadores} /></div>}
    </Moldura>
  )
}

function FimResistencia(props) {
  const { est, jogadores, userId } = props
  const leais = est.vencedor === 'leais'
  return (
    <Fim
      {...props}
      festa={est.placar?.[userId] === 1}
      rotulo="Fim de jogo"
      titulo={leais ? 'Os leais venceram' : 'Os traidores venceram'}
      detalhe={est.motivo === 'rejeicoes' ? 'Cinco equipes reprovadas seguidas' : leais ? 'Três missões bem-sucedidas' : 'Três missões sabotadas'}
    >
      <div className="contents lg:block lg:col-start-1 lg:row-start-2">
      <Rotulo className="mt-5">Quem era quem</Rotulo>
      <ul className="mt-2 flex flex-col gap-1.5 lg:grid lg:grid-cols-2">
        {Object.entries(est.papeis ?? {}).map(([id, papel]) => (
          <li key={id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-2 text-sm">
            <span className="min-w-0 truncate">{id === userId ? 'Você' : nomeDe(jogadores, id)}</span>
            <b className={papel === 'traidor' ? 'text-danger' : 'text-accent'}>{papel === 'traidor' ? 'Traidor' : 'Leal'}</b>
          </li>
        ))}
      </ul>
      </div>
    </Fim>
  )
}

export default function ResistenciaOnline({ onBack }) {
  return (
    <RodadaSala
      jogo="resistencia"
      minimo={5}
      iniciarFn="resist_iniciar"
      avancarFn="resist_avancar"
      onBack={onBack}
      config={() => (
        <p className="text-center text-sm text-secondary">De 5 a 10 pessoas. Cada uma vê o próprio papel no celular.</p>
      )}
      partida={(props) => <Partida {...props} />}
      fim={FimResistencia}
    />
  )
}
