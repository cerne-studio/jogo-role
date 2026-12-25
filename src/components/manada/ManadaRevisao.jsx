import { useState } from 'react'
import ExitButton from '../core/ExitButton.jsx'
import { Botao, Relogio, useAcaoSala } from '../sala/SalaUi.jsx'

// Antes de pontuar: o host junta/separa respostas parecidas e confirma com um toque.
export default function ManadaRevisao({ sala, manda, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const [marcado, setMarcado] = useState(null)
  const { revisao, pergunta, rodada, n } = sala.estado
  const grupos = revisao?.grupos ?? []
  const titulo = (id) => grupos.find((g) => g.id === id)?.membros[0].resposta_texto ?? ''
  const agir = (acao, dados = {}) => {
    setMarcado(null)
    return rodar('manada_revisar', { p_sala_id: sala.id, p_n: n, p_acao: acao, p_dados: dados })
  }
  const podeConfirmar = manda || restante === 0

  return (
    <div className="flex min-h-[100dvh] flex-col px-6 py-8">
      <ExitButton onExit={onExit} />
      <div className="mx-auto w-full max-w-sm flex-1 lg:max-w-xl xl:max-w-2xl tela-foco">
        <p className="text-xs font-medium uppercase tracking-widest text-muted">Rodada {rodada} · conferindo respostas</p>
        <h2 className="mt-1 text-xl font-bold tracking-tight">{pergunta}</h2>
        <div className="mt-4">
          <Relogio restante={restante} total={30} />
        </div>
        {manda && (
          <p className="mt-3 text-xs text-secondary">
            {marcado ? 'Agora toque em outra resposta para juntar.' : 'Para juntar respostas iguais, toque em uma e depois na outra.'}
          </p>
        )}

        {manda &&
          (revisao?.sugestoes ?? []).map(([a, b]) => (
            <button
              key={`${a}|${b}`}
              disabled={ocupado}
              onClick={() => agir('juntar', { de: b, para: a })}
              className="mt-3 min-h-[44px] w-full rounded-xl border border-accent/40 bg-accent-glow px-4 py-2 text-sm font-semibold"
            >
              Juntar “{titulo(a)}” e “{titulo(b)}”?
            </button>
          ))}

        <ul className="mt-4 flex flex-col gap-2">
          {grupos.map((g) => (
            <li key={g.id} className={`rounded-xl border bg-surface ${marcado === g.id ? 'border-accent' : 'border-border'}`}>
              <button
                disabled={!manda || ocupado}
                onClick={() => {
                  if (!marcado) setMarcado(g.id)
                  else if (marcado === g.id) setMarcado(null)
                  else agir('juntar', { de: marcado, para: g.id })
                }}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2 text-left"
              >
                <span className="min-w-0 break-words text-sm font-semibold">{g.membros[0].resposta_texto}</span>
                <span className="text-xs font-medium tabular-nums text-secondary">{g.tamanho}</span>
              </button>
              <ul className="px-4 pb-2">
                {g.membros.map((m) => (
                  <li key={m.user_id} className="flex items-center justify-between gap-2 text-xs text-secondary">
                    <span className="min-w-0 break-words py-1">
                      {m.nome}: {m.resposta_texto}
                    </span>
                    {manda && g.tamanho > 1 && (
                      <button disabled={ocupado} onClick={() => agir('separar', { user: m.user_id })} className="min-h-[44px] shrink-0 px-2 underline">
                        Separar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto w-full max-w-sm pt-6 lg:max-w-xl xl:max-w-2xl tela-foco">
        {erro && <p className="mb-3 text-sm text-danger">{erro}</p>}
        {podeConfirmar ? (
          <Botao disabled={ocupado} onClick={() => agir('confirmar')}>
            Confirmar
          </Botao>
        ) : (
          <p className="text-center text-sm text-secondary">O host está conferindo. Em {restante ?? 30}s qualquer um pode confirmar.</p>
        )}
      </div>
    </div>
  )
}
