import { Cartao, Placar, Tela, nomeDe } from './comum.jsx'

export default function Pdf({ dados }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const res = est.fase === 'resultado' ? est.resultado : null

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Rodada {est.rodada} · Juiz: <b className="text-primary">{nomeDe(jogs, est.juiz_id)}</b> · vence quem fizer {est.meta}
      </p>
      <Cartao>
        {est.preta?.texto && <p className="text-5xl font-bold leading-tight">{est.preta.texto}</p>}
        {est.fase === 'jogando' && (
          <p className="text-4xl text-secondary">
            {est.jogadas_feitas ?? 0} de {est.total_a_jogar} já jogaram
          </p>
        )}
        {est.fase === 'julgando' && (
          <>
            <ul className={`grid w-full gap-3 ${(est.respostas?.length ?? 0) > 6 ? 'grid-cols-4' : 'grid-cols-2'}`}>
              {(est.respostas ?? []).map((r) => (
                <li key={r.idx} className="line-clamp-3 rounded-2xl border border-border bg-surface px-5 py-3 text-3xl font-semibold">
                  {r.textos.join(' · ')}
                </li>
              ))}
            </ul>
            <p className="text-3xl text-accent">O juiz está escolhendo...</p>
          </>
        )}
        {res && (
          <>
            <p className="text-6xl font-bold text-accent">{res.vencedor_nome} levou a rodada!</p>
            <p className="text-4xl">{res.todas?.find((r) => r.idx === res.idx)?.textos?.join(' · ')}</p>
          </>
        )}
      </Cartao>
      {est.fase !== 'julgando' && <Placar jogadores={jogs} mapa={est.pontuacoes} vez={est.juiz_id} marcados={est.fase === 'jogando' ? est.ja_jogaram : null} />}
    </Tela>
  )
}
