import { useEffect, useState } from 'react'
import { carregarEstatisticas, carregarRanking, mensagemErroConta, migracaoHistoricoAusente } from '../../lib/conta.js'

const DESTAQUES = [
  ['fregues', 'Seu freguês', 'quem você mais vence', ['vitória', 'vitórias']],
  ['carrasco', 'Seu carrasco', 'quem mais te vence', ['derrota', 'derrotas']],
  ['dupla_favorita', 'Dupla favorita', 'com quem você mais joga no mesmo time', ['partida', 'partidas']],
  ['dupla_vencedora', 'Dupla que mais ganha', 'com quem você mais vence', ['vitória', 'vitórias']],
]

function useCarregado(carregar) {
  const [estado, setEstado] = useState({ dados: null, erro: '' })
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    let cancelado = false
    setEstado({ dados: null, erro: '' })
    carregar()
      .then((dados) => { if (!cancelado) setEstado({ dados, erro: '' }) })
      .catch((e) => { if (!cancelado) setEstado({ dados: null, erro: migracaoHistoricoAusente(e) ? 'Ainda não disponível' : mensagemErroConta(e) }) })
    return () => { cancelado = true }
  }, [carregar, tentativa])
  return { ...estado, repetir: () => setTentativa((n) => n + 1) }
}

function Aviso({ erro, repetir }) {
  if (!erro) return <p className="mt-6 text-sm text-secondary">Carregando...</p>
  return (
    <div className="mt-6 rounded-xl border border-border bg-surface p-4 text-sm text-secondary" role="alert">
      <p>{erro}</p>
      <button onClick={repetir} className="mt-3 rounded-lg border border-border px-4 py-2 font-medium">Tentar de novo</button>
    </div>
  )
}

export function Estatisticas() {
  const { dados, erro, repetir } = useCarregado(carregarEstatisticas)
  if (!dados) return <Aviso erro={erro} repetir={repetir} />
  return (
    <>
      <p className="mt-6 text-xs leading-relaxed text-muted">Conta só partidas online, a partir de agora. Duplas valem em HINT, Papelitos e Resistência.</p>
      <ul className="mt-3 space-y-3">
        {DESTAQUES.map(([chave, titulo, legenda, [um, varios]]) => (
          <li key={chave} className="rounded-xl border border-border bg-surface p-4">
            <div className="text-xs text-muted">{titulo} · {legenda}</div>
            {dados[chave]
              ? <div className="mt-2 flex items-baseline justify-between gap-3"><strong className="min-w-0 truncate text-lg">{dados[chave].nome}</strong><span className="shrink-0 text-sm text-secondary">{dados[chave].vezes} {dados[chave].vezes === 1 ? um : varios}</span></div>
              : <div className="mt-2 text-sm text-secondary">Ainda ninguém</div>}
          </li>
        ))}
      </ul>
    </>
  )
}

export function Ranking() {
  const { dados, erro, repetir } = useCarregado(carregarRanking)
  if (!dados) return <Aviso erro={erro} repetir={repetir} />
  return (
    <>
      <p className="mt-6 text-xs leading-relaxed text-muted">1 ponto por partida online, mais 3 por vitória. Só aparece quem tem conta.</p>
      {dados.length === 0 && <p className="mt-6 text-sm text-secondary">Ninguém pontuou ainda.</p>}
      <ol className="mt-3 space-y-2">
        {dados.map((j) => (
          <li key={j.posicao} className={`flex items-center gap-3 rounded-xl border bg-surface px-4 py-3 ${j.eu ? 'border-accent' : 'border-border'}`}>
            <span className="w-7 shrink-0 text-sm tabular-nums text-muted">{j.posicao}º</span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm">{j.nome}{j.eu && ' (você)'}</strong>
              <span className="text-xs text-secondary">{j.vitorias} {j.vitorias === 1 ? 'vitória' : 'vitórias'} em {j.partidas} {j.partidas === 1 ? 'partida' : 'partidas'}</span>
            </span>
            <span className="shrink-0 text-sm font-medium tabular-nums">{j.pontos} pts</span>
          </li>
        ))}
      </ol>
    </>
  )
}
