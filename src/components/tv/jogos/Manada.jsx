import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Manada({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const res = est.fase === 'revelado' ? est.resultado_rodada : null
  const grupos = res?.grupos ?? []
  const vaca = est.vaca_rosa ? nomeDe(jogs, est.vaca_rosa) : null

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Rodada {est.rodada ?? est.n}
        {vaca && <span> · Vaca rosa: <b className="text-danger">{vaca}</b></span>}
      </p>
      <Cartao>
        <p className="text-5xl font-bold leading-tight">{typeof est.pergunta === 'string' ? est.pergunta : est.pergunta?.texto}</p>
        {est.fase === 'respondendo' && (
          <p className="text-4xl text-secondary">
            {Number(est.jogadores_confirmados) || 0} de {est.total_jogadores ?? jogs.length} responderam
          </p>
        )}
        {est.fase === 'revisao' && <p className="text-4xl text-accent">Conferindo as respostas...</p>}
        {res && (
          <ul className={`grid w-full gap-3 ${grupos.length > 4 ? 'grid-cols-4' : 'grid-cols-2'}`}>
            {grupos.slice(0, 12).map((g) => (
              <li key={g.id} className={`rounded-2xl border bg-surface px-5 py-3 ${g.normalizada === res.manada_normalizada ? 'border-accent' : 'border-border'}`}>
                <p className="truncate text-4xl font-bold">{g.membros?.[0]?.resposta_texto ?? g.normalizada}</p>
                <p className={`text-3xl text-secondary ${grupos.length > 8 ? 'line-clamp-1' : 'line-clamp-2'}`}>{g.membros?.map((m) => m.nome).join(', ')}</p>
              </li>
            ))}
          </ul>
        )}
        {!res && <Relogio fim={est.fim} offset={offset} total={est.fase === 'respondendo' ? 60 : 30} />}
      </Cartao>
      <Placar jogadores={jogs} mapa={est.pontuacoes} vez={est.vaca_rosa} />
    </Tela>
  )
}
