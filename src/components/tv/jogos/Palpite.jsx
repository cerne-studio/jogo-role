import { Cartao, Placar, Relogio, Tela, nomeDe, numero } from './comum.jsx'

export default function Palpite({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const res = est.fase === 'revelacao' ? est.resultado : null

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Pergunta {est.n} de {est.total} · {est.categoria}
      </p>
      <Cartao>
        <p className="text-5xl font-bold leading-tight">{est.pergunta}</p>
        {est.fase === 'palpitando' && (
          <p className="text-4xl text-secondary">
            {est.enviaram?.length ?? 0} de {jogs.length} já palpitaram
          </p>
        )}
        {res && (
          <>
            <p className="text-7xl font-bold tabular-nums text-accent">
              {numero(res.resposta)} {res.unidade}
            </p>
            <p className="text-4xl">
              {res.vencedores?.length
                ? `${res.tipo === 'exato' ? 'Na mosca' : 'Mais perto'}: ${res.vencedores.map((id) => nomeDe(jogs, id)).join(', ')}`
                : 'Ninguém pontuou'}
            </p>
            <ul className="flex flex-wrap justify-center gap-3">
              {[...(res.palpites ?? [])]
                .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))
                .slice(0, 8)
                .map((p) => (
                  <li key={p.uid} className="rounded-2xl bg-surface px-5 py-2 text-3xl">
                    {nomeDe(jogs, p.uid)}: <b className="tabular-nums">{numero(p.valor)}</b>
                  </li>
                ))}
            </ul>
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={est.fase === 'palpitando' ? est.tempo : 15} />
      </Cartao>
      <Placar jogadores={jogs} mapa={est.placar} marcados={est.fase === 'palpitando' ? est.enviaram : null} />
    </Tela>
  )
}
