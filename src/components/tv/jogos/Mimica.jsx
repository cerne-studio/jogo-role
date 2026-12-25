import { Cartao, Placar, Registro, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Mimica({ dados, offset, valendo = 'Adivinhem a mímica!' }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const total = { preparo: 45, jogando: Number(est.config?.tempo) || null, resumo: 12 }[est.fase]

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Vez {est.n}
        {est.total ? ` de ${est.total}` : ''}
      </p>
      <Cartao>
        {est.aviso && <p className="text-3xl text-accent">{est.aviso}</p>}
        <p className="text-6xl font-bold">{nomeDe(jogs, est.vez)}</p>
        {est.adivinha && (
          <p className="text-4xl text-secondary">
            Adivinha: {nomeDe(jogs, est.adivinha)}
            {est.fiscal ? ` · Fiscal: ${nomeDe(jogs, est.fiscal)}` : ''}
          </p>
        )}
        <p className="text-5xl text-accent">{est.fase === 'preparo' ? 'Preparando a vez...' : est.fase === 'jogando' ? valendo : 'Fim da vez'}</p>
        <Registro log={est.log} />
        <Relogio fim={est.fim} offset={offset} total={total} />
      </Cartao>
      <Placar jogadores={jogs} mapa={est.placar} vez={est.vez} />
    </Tela>
  )
}
