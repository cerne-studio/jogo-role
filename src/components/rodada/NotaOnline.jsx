// Jogo da Nota online: só quem é a vez vê a nota no próprio celular; os outros votam no deles.
// Regras em db/040_papelitos_quemsoueu_nota.sql.
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import RodadaSala, { BotaoProxima, Moldura, Opcoes, Placar, Rotulo, SeguirSemFalta, useConfigSala, useMinhaCarta } from './RodadaSala.jsx'
import { Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'

function Config({ salaId, est, souHost }) {
  const { cfg, mudar, travado, erro } = useConfigSala(salaId, est, { tempo: 90, rodadas: 2 }, souHost)
  return (
    <div>
      <Opcoes rotulo="Tempo por vez" valores={[30, 60, 90, 120, 150, 180]} atual={cfg.tempo} sufixo="s" travado={travado} onEscolher={(tempo) => mudar({ tempo })} />
      <Opcoes rotulo="Vezes de cada um" valores={[1, 2, 3]} atual={cfg.rodadas} travado={travado} onEscolher={(rodadas) => mudar({ rodadas })} />
      <p className="mt-3 text-xs text-muted">
        Quem é a vez recebe uma nota de 0 a 10 e dá um exemplo do tema que valha essa nota. Os outros chutam o número no celular. 3 a 20 jogadores.
      </p>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </div>
  )
}

function Tema({ tema }) {
  if (!tema) return null
  return (
    <div className="mt-4 rounded-2xl border border-border-strong bg-elevated p-4 text-center">
      <h2 className="break-words text-xl font-bold tracking-tight">{tema.tema}</h2>
      <p className="mt-2 text-xs text-secondary">
        0 = {tema.zero}
        <br />
        10 = {tema.dez}
      </p>
    </div>
  )
}

function Palpite({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const [meu, setMeu] = useState(null)
  const souVez = est.vez === userId
  const { carta } = useMinhaCarta(salaId, est.n, est.carta_n, souVez)
  const enviados = est.responderam ?? []
  // recarregou a página: o palpite continua guardado no servidor
  useEffect(() => {
    supabase.rpc('nota_meu_palpite', { p_sala_id: salaId, p_n: est.n }).then(({ data }) => {
      if (typeof data === 'number') setMeu((atual) => atual ?? data)
    })
  }, [salaId, est.n])
  async function votar(nota) {
    const ok = await rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n, p_carta_n: est.carta_n, p_acao: 'palpite', p_dados: { nota } })
    if (ok !== null) setMeu(nota)
  }
  return (
    <Moldura onExit={onExit} est={est}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{souVez ? 'Sua vez de dar a dica' : `Qual é a nota de ${nomeDe(jogadores, est.vez)}?`}</h1>
      <p className="mt-2 text-sm text-secondary">
        {souVez ? 'Não diga o número. Fale um exemplo que valha exatamente essa nota.' : 'Ouça o exemplo e chute a nota. Dá pra trocar até todo mundo chutar ou o tempo acabar.'}
      </p>
      <div className="mt-4">
        <Relogio restante={restante} total={est.config?.tempo} />
      </div>
      <Tema tema={est.tema} />
      {souVez ? (
        <div className="mt-4 text-center">
          <Rotulo>Sua nota (só você vê)</Rotulo>
          <p className="mt-2 text-7xl font-bold tabular-nums text-accent">{carta ? carta.nota : '...'}</p>
        </div>
      ) : (
        <>
          <Rotulo className="mt-5">Seu palpite</Rotulo>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
              <button
                key={v}
                disabled={ocupado}
                aria-pressed={meu === v}
                onClick={() => votar(v)}
                className={`min-h-[52px] rounded-xl border text-lg font-bold tabular-nums disabled:opacity-40 ${meu === v ? 'border-accent bg-accent text-black' : 'border-border-strong bg-surface'}`}
              >
                {v}
              </button>
            ))}
          </div>
          {enviados.includes(userId) && <p className="mt-2 text-sm text-success">Palpite enviado.</p>}
        </>
      )}
      <p className="mt-4 text-sm text-muted">
        {enviados.length} palpite{enviados.length === 1 ? '' : 's'} enviado{enviados.length === 1 ? '' : 's'}
      </p>
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      {souHost && <SeguirSemFalta salaId={salaId} est={est} />}
    </Moldura>
  )
}

function Resumo({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const r = est.resultado ?? {}
  const quem = (id) => (id === userId ? 'Você' : nomeDe(jogadores, id))
  return (
    <Moldura onExit={onExit} est={est} colunas>
      <div className="contents lg:block lg:col-start-1 lg:row-start-2">
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{r.anulada ? 'Vez anulada' : `A nota era ${r.nota}`}</h1>
      <div className="mt-4">
        <Relogio restante={restante} total={15} />
      </div>
      <Tema tema={est.tema} />
      {!r.anulada && (
        <ul className="mt-4 flex flex-col gap-1.5">
          {Object.entries(r.palpites ?? {}).map(([id, nota]) => (
            <li key={id} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-4 py-2 text-sm">
              <span className="min-w-0 truncate">{quem(id)}</span>
              <span className={`shrink-0 tabular-nums ${r.acertos?.includes(id) ? 'font-bold text-success' : 'text-muted'}`}>
                {nota}
                {r.acertos?.includes(id) ? ' · acertou' : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
      </div>
      <Placar est={est} jogadores={jogadores} userId={userId} />
      {souHost && <div className="contents lg:block lg:col-start-1 lg:row-start-3"><BotaoProxima salaId={salaId} rotulo={est.n >= est.total ? 'Ver o resultado final' : 'Próxima vez já'} /></div>}
    </Moldura>
  )
}

function Partida(props) {
  const { est } = props
  if (est.fase === 'resumo') return <Resumo {...props} />
  if (est.fase === 'palpite') return <Palpite key={est.n} {...props} />
  return null
}

export default function NotaOnline({ onBack }) {
  return <RodadaSala jogo="nota" onBack={onBack} config={(p) => <Config {...p} />} partida={(p) => <Partida {...p} />} />
}
