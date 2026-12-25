import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Respostas({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const res = est.fase === 'resultado' ? est.resultado : null
  const palavras = Array.from({ length: Number(est.palavras) || 0 }, (_, i) => est.reveladas?.[i])
  const total = { escolha: 15, resposta: est.tempo, resultado: 9 }[est.fase]

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Pergunta {est.n} de {est.total} · {est.categoria} · vale {est.pontos}
      </p>
      <Cartao>
        {!res && (
          <ul className="flex flex-wrap justify-center gap-3">
            {palavras.map((p, i) => (
              <li key={i} className={`min-w-24 rounded-2xl px-5 py-3 text-4xl font-bold ${p ? 'bg-surface' : 'bg-white/10 text-muted'}`}>
                {p ?? '?'}
              </li>
            ))}
          </ul>
        )}
        {(est.fase === 'escolha' || est.fase === 'resposta') && (
          <p className="text-4xl text-accent">
            {nomeDe(jogs, est.vez)} {est.fase === 'escolha' ? 'escolhe uma palavra' : 'está respondendo'}
          </p>
        )}
        {est.ultimo && !res && (
          <p className="text-3xl text-danger">
            {nomeDe(jogs, est.ultimo.uid)} {est.ultimo.tipo === 'tempo' ? 'estourou o tempo' : 'errou'}
          </p>
        )}
        {res && (
          <>
            <p className="text-4xl font-bold leading-tight">{res.pergunta}</p>
            <p className="text-6xl font-bold text-accent">{res.resposta}</p>
            <p className="text-4xl">{res.tipo === 'acertou' ? `${nomeDe(jogs, res.uid)} acertou (+${res.pontos})` : 'Ninguém acertou'}</p>
            {res.tentativas?.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-3">
                {res.tentativas.slice(-6).map((t, i) => (
                  <li key={i} className="rounded-2xl bg-surface px-5 py-2 text-3xl text-secondary">
                    {nomeDe(jogs, t.uid)}: {t.texto}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={total} />
      </Cartao>
      <Placar jogadores={jogs} mapa={est.placar} vez={est.vez} />
    </Tela>
  )
}
