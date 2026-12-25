// Quem Sou Eu online: cada um vê no próprio celular o personagem dos outros, nunca o seu.
// Regras em db/040_papelitos_quemsoueu_nota.sql.
import RodadaSala, { BotaoProxima, Moldura, Opcoes, Placar, Rotulo, useConfigSala, useMinhaCarta } from './RodadaSala.jsx'
import { Botao, Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'

function Config({ salaId, est, souHost }) {
  const { cfg, mudar, travado, erro } = useConfigSala(salaId, est, { tempo: 90, voltas: 3 }, souHost)
  return (
    <div>
      <Opcoes rotulo="Tempo por vez" valores={[30, 60, 90, 120, 150, 180]} atual={cfg.tempo} sufixo="s" travado={travado} onEscolher={(tempo) => mudar({ tempo })} />
      <Opcoes rotulo="Voltas" valores={[1, 2, 3, 4, 5]} atual={cfg.voltas} travado={travado} onEscolher={(voltas) => mudar({ voltas })} />
      <p className="mt-3 text-xs text-muted">
        Cada um tem um personagem secreto que só os outros veem. Na sua vez, pergunte sim ou não até descobrir. 3 a 20 jogadores.
      </p>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </div>
  )
}

const volta = (est) => `Volta ${est.n} de ${est.config?.voltas}`

function Turno({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const souVez = est.vez === userId
  const { carta, armada } = useMinhaCarta(salaId, est.n, est.carta_n, true)
  const personagens = carta?.personagens ?? {}
  const agir = (p_acao) => rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n, p_carta_n: est.carta_n, p_acao, p_dados: {} })
  const outros = jogadores.filter((j) => j.user_id !== userId && personagens[j.user_id])
  return (
    <Moldura onExit={onExit} topo={volta(est)}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{souVez ? 'Sua vez: quem é você?' : `Vez de ${nomeDe(jogadores, est.vez)}`}</h1>
      <p className="mt-2 text-sm text-secondary">
        {souVez ? 'Faça perguntas de sim ou não em voz alta.' : `Responda sim ou não. Quando ${nomeDe(jogadores, est.vez)} disser o nome, confirme aqui.`}
      </p>
      <div className="mt-4">
        <Relogio restante={restante} total={est.config?.tempo} />
      </div>
      {!souVez && personagens[est.vez] && (
        <div className="mt-4 rounded-2xl border border-border-strong bg-elevated p-5 text-center">
          <Rotulo>{nomeDe(jogadores, est.vez)} é</Rotulo>
          <h2 className="mt-1 break-words text-3xl font-bold tracking-tight">{personagens[est.vez]}</h2>
        </div>
      )}
      {!souVez && personagens[est.vez] && (
        <div className="mt-3">
          <Botao disabled={ocupado || !armada} onClick={() => agir('acertou')}>Acertou!</Botao>
        </div>
      )}
      {(souVez || souHost) && (
        <div className="mt-3">
          <Botao cor="ghost" disabled={ocupado} onClick={() => agir('passar')}>Passar a vez</Botao>
        </div>
      )}
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      <Rotulo className="mt-5">Personagens dos outros</Rotulo>
      {!carta && <p className="mt-2 text-sm text-muted">Carregando... Quem entrou no meio recebe na próxima volta.</p>}
      <ul className="mt-2 flex flex-col gap-1.5">
        {outros.map((j) => (
          <li key={j.user_id} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-4 py-2 text-sm">
            <span className="min-w-0 truncate text-muted">{j.nome}</span>
            <b className="min-w-0 break-words text-right">{personagens[j.user_id]}</b>
          </li>
        ))}
      </ul>
    </Moldura>
  )
}

function Resumo({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const r = est.resultado ?? {}
  const eu = r.uid === userId
  const dono = eu ? 'Você' : nomeDe(jogadores, r.uid)
  return (
    <Moldura onExit={onExit} topo={volta(est)} colunas>
      <div className="contents lg:block lg:col-start-1 lg:row-start-2">
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{r.acertou ? `${dono} descobriu!` : `${dono} não descobriu`}</h1>
      <div className="mt-4">
        <Relogio restante={restante} total={12} />
      </div>
      {r.personagem && (
        <div className="mt-4 rounded-2xl border border-border-strong bg-elevated p-5 text-center">
          <Rotulo>{eu ? 'Você era' : `${dono} era`}</Rotulo>
          <h2 className="mt-1 break-words text-3xl font-bold tracking-tight">{r.personagem}</h2>
        </div>
      )}
      </div>
      <Placar est={est} jogadores={jogadores} userId={userId} />
      {souHost && <div className="contents lg:block lg:col-start-1 lg:row-start-3"><BotaoProxima salaId={salaId} rotulo="Continuar" /></div>}
    </Moldura>
  )
}

function Partida(props) {
  const { est } = props
  if (est.fase === 'resumo') return <Resumo {...props} />
  if (est.fase === 'jogando') return <Turno {...props} />
  return null
}

export default function QuemSouEuOnline({ onBack }) {
  return <RodadaSala jogo="quemsoueu" onBack={onBack} config={(p) => <Config {...p} />} partida={(p) => <Partida {...p} />} />
}
