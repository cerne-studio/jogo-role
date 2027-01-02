// Papelitos online: cada um escreve os papelitos no próprio celular; só quem é a vez vê a palavra.
// Regras em db/040_papelitos_quemsoueu_nota.sql.
import { useEffect, useRef, useState } from 'react'
import RodadaSala, { BotaoProxima, Fim, Moldura, Opcoes, Rotulo, SeguirSemFalta, useConfigSala, useMinhaCarta } from './RodadaSala.jsx'
import { Botao, Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'

const RODADAS = {
  1: ['Rodada 1: descrição livre', 'Descreva como quiser, sem falar a palavra.'],
  2: ['Rodada 2: uma palavra', 'Só pode dizer UMA palavra por papelito.'],
  3: ['Rodada 3: mímica', 'Sem falar nada: só gestos.'],
}
const EQUIPES = { azul: 'Equipe azul', vermelha: 'Equipe vermelha' }
const CORES = { azul: 'text-sky-400', vermelha: 'text-rose-400' }

const topo = (est) => (est.rodada ? `Rodada ${est.rodada} de 3` : '')
const minhaEquipe = (est, userId) => Object.keys(EQUIPES).find((e) => est.equipes?.[e]?.includes(userId))

function Config({ salaId, est, souHost }) {
  const { cfg, mudar, travado, erro } = useConfigSala(salaId, est, { tempo: 60, quantidade: 4 }, souHost)
  return (
    <div>
      <Opcoes rotulo="Tempo por vez" valores={[30, 45, 60, 75, 90]} atual={cfg.tempo} sufixo="s" travado={travado} onEscolher={(tempo) => mudar({ tempo })} />
      <Opcoes rotulo="Papelitos por pessoa" valores={[3, 4, 5, 6, 8, 10]} atual={cfg.quantidade} travado={travado} onEscolher={(quantidade) => mudar({ quantidade })} />
      <p className="mt-3 text-xs text-muted">
        Duas equipes, três rodadas com os mesmos papelitos: descrever, uma palavra só e mímica. 4 a 20 jogadores.
      </p>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </div>
  )
}

function Pontos({ est, userId }) {
  if (!est.pontos) return null
  const minha = minhaEquipe(est, userId)
  return (
    <div className="mt-5 grid grid-cols-2 gap-2 text-center">
      {Object.keys(EQUIPES).map((e) => (
        <div key={e} className={`rounded-xl bg-white/5 px-3 py-3 ${minha === e ? 'ring-1 ring-accent' : ''}`}>
          <p className={`text-xs font-medium uppercase tracking-widest ${CORES[e]}`}>{EQUIPES[e]}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{est.pontos[e] ?? 0}</p>
        </div>
      ))}
    </div>
  )
}

function Times({ est, jogadores, userId }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-2">
      {Object.keys(EQUIPES).map((e) => (
        <div key={e} className="min-w-0 rounded-xl bg-white/5 px-3 py-3">
          <p className={`text-xs font-medium uppercase tracking-widest ${CORES[e]}`}>{EQUIPES[e]}</p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {(est.equipes?.[e] ?? []).map((id) => (
              <li key={id} className="truncate">{id === userId ? 'Você' : nomeDe(jogadores, id)}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function Escrita({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const [papeis, setPapeis] = useState([])
  const quantidade = est.config?.quantidade ?? 4
  const campos = Array.from({ length: quantidade }, (_, i) => papeis[i] ?? '')
  const enviaram = est.enviaram ?? []
  const enviei = enviaram.includes(userId)
  // prazo no fim: manda sozinho o que já estava escrito; se falhar (rede, relógio adiantado), tenta de novo
  const mandou = useRef(0)
  useEffect(() => {
    if (Date.now() - mandou.current < 2000 || enviei || restante === null || restante > 9) return
    const prontos = [...new Map(campos.map((p) => p.trim()).filter(Boolean).map((p) => [p.toLowerCase(), p])).values()]
    if (!prontos.length) return
    mandou.current = Date.now()
    rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n, p_carta_n: est.carta_n, p_acao: 'enviar', p_dados: { papeis: prontos } })
  })
  function enviar(e) {
    e.preventDefault()
    rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n, p_carta_n: est.carta_n, p_acao: 'enviar', p_dados: { papeis: campos.map((p) => p.trim()) } })
  }
  return (
    <Moldura onExit={onExit}>
      <h1 className="mt-6 text-2xl font-bold tracking-tight">{enviei ? 'Papelitos enviados!' : 'Escreva seus papelitos'}</h1>
      <p className="mt-2 text-sm text-secondary">
        {enviei ? 'Esperando o resto do grupo escrever.' : `${quantidade} nomes, pessoas ou coisas que a turma conheça. Ninguém vê os seus.`}
      </p>
      <div className="mt-4">
        <Relogio restante={restante} total={180} />
      </div>
      {!enviei && (
        <form onSubmit={enviar} className="mt-4 flex flex-col gap-2">
          {campos.map((v, i) => (
            <input
              key={i}
              value={v}
              maxLength={40}
              autoComplete="off"
              aria-label={`Papelito ${i + 1}`}
              placeholder={`Papelito ${i + 1}`}
              onChange={(e) => setPapeis(campos.map((p, j) => (j === i ? e.target.value : p)))}
              className="min-h-[48px] w-full rounded-xl border border-border-strong bg-surface px-4 text-base"
            />
          ))}
          <Botao tipo="submit" disabled={ocupado || campos.some((p) => !p.trim())}>Enviar papelitos</Botao>
        </form>
      )}
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      <p className="mt-4 text-sm text-muted">
        {enviaram.length} de {jogadores.length} já enviaram
      </p>
      {souHost && <SeguirSemFalta salaId={salaId} est={est} />}
    </Moldura>
  )
}

function Turno({ salaId, est, jogadores, userId, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const jogando = est.fase === 'jogando'
  const souVez = est.vez === userId
  const minha = minhaEquipe(est, userId)
  const { carta, armada } = useMinhaCarta(salaId, est.n, est.carta_n, jogando && souVez)
  const [titulo, regra] = RODADAS[est.rodada] ?? ['', '']
  const agir = (p_acao) => rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n, p_carta_n: est.carta_n, p_acao, p_dados: {} })
  const quem = souVez ? 'Sua vez' : `Vez de ${nomeDe(jogadores, est.vez)}`
  return (
    <Moldura onExit={onExit} topo={topo(est)}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{quem}</h1>
      <p className={`mt-1 text-sm font-semibold ${CORES[est.equipe]}`}>{EQUIPES[est.equipe]}</p>
      <p className="mt-2 text-sm text-secondary">
        <b>{titulo}.</b> {regra}
      </p>
      {!souVez && minha && (
        <p className="mt-2 text-sm text-secondary">{minha === est.equipe ? 'É a sua equipe: adivinhe em voz alta!' : 'Vez do outro time. Fique de olho.'}</p>
      )}
      <div className="mt-4">
        <Relogio restante={restante} total={jogando ? est.config?.tempo : 45} />
      </div>
      {!jogando && souVez && (
        <div className="mt-4">
          <Botao disabled={ocupado} onClick={() => agir('comecar')}>Começar</Botao>
        </div>
      )}
      {!jogando && !souVez && <p className="mt-4 text-sm text-muted">Esperando tocar em Começar...</p>}
      {jogando && souVez && (
        <>
          <div className="mt-4 rounded-2xl border border-border-strong bg-elevated p-5 text-center">
            <h2 className="break-words text-3xl font-bold tracking-tight">{carta ? carta.palavra : '...'}</h2>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            <Botao disabled={ocupado || !armada || carta?.carta_n !== est.carta_n} onClick={() => agir('acertou')}>Acertaram!</Botao>
            <Botao cor="ghost" disabled={ocupado || !armada || carta?.carta_n !== est.carta_n} onClick={() => agir('pular')}>Pular papelito</Botao>
          </div>
        </>
      )}
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      <p className="mt-4 text-sm text-muted">
        {est.restam} papelito{est.restam === 1 ? '' : 's'} no pote
        {jogando ? ` · ${(est.log ?? []).length} nesta vez` : ''}
      </p>
      {!jogando && <Times est={est} jogadores={jogadores} userId={userId} />}
      <Pontos est={est} userId={userId} />
    </Moldura>
  )
}

function Resumo({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const log = est.log ?? []
  return (
    <Moldura onExit={onExit} topo={topo(est)}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        {est.vez === userId ? 'Você' : nomeDe(jogadores, est.vez)}: {log.length} acerto{log.length === 1 ? '' : 's'}
      </h1>
      <div className="mt-4">
        <Relogio restante={restante} total={12} />
      </div>
      <ul className="mt-4 flex flex-col gap-1.5">
        {log.map((p, i) => (
          <li key={`${p}-${i}`} className="break-words rounded-lg bg-white/5 px-4 py-2 text-sm font-medium">{p}</li>
        ))}
      </ul>
      <Pontos est={est} userId={userId} />
      {souHost && <BotaoProxima salaId={salaId} rotulo="Continuar" />}
    </Moldura>
  )
}

function FimEquipes(props) {
  const { est, jogadores, userId } = props
  const azul = est.pontos?.azul ?? 0
  const vermelha = est.pontos?.vermelha ?? 0
  const vencedora = azul === vermelha ? null : azul > vermelha ? 'azul' : 'vermelha'
  return (
    <Fim
      {...props}
      festa={!!vencedora && minhaEquipe(est, userId) === vencedora}
      rotulo="Fim de jogo"
      titulo={!est.pontos ? 'Partida encerrada' : vencedora ? `${EQUIPES[vencedora]} venceu!` : 'Empate!'}
      detalhe={est.pontos ? `${Math.max(azul, vermelha)} a ${Math.min(azul, vermelha)}` : ''}
    >
      <Pontos est={est} userId={userId} />
      {est.equipes && <Times est={est} jogadores={jogadores} userId={userId} />}
    </Fim>
  )
}

function Partida(props) {
  const { est } = props
  if (est.fase === 'escrita') return <Escrita {...props} />
  if (est.fase === 'resumo') return <Resumo {...props} />
  if (est.fase === 'preparo' || est.fase === 'jogando') return <Turno key={est.n} {...props} />
  return <Rotulo className="mt-10 text-center">Carregando...</Rotulo>
}

export default function PapelitosOnline({ onBack }) {
  return (
    <RodadaSala jogo="papelitos" minimo={4} onBack={onBack} fim={FimEquipes} config={(p) => <Config {...p} />} partida={(p) => <Partida {...p} />} />
  )
}
