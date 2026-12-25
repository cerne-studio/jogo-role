import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function QuemSouEu({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  // o personagem só aparece no resumo da vez
  const res = est.fase === 'resumo' ? est.resultado : null

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Volta {est.n}
        {est.config?.voltas ? ` de ${est.config.voltas}` : ''}
      </p>
      <Cartao>
        {est.aviso && <p className="text-3xl text-accent">{est.aviso}</p>}
        <p className="text-6xl font-bold">{nomeDe(jogs, res?.uid ?? est.vez)}</p>
        {est.fase === 'jogando' && <p className="text-5xl text-accent">Perguntas de sim ou não!</p>}
        {res && (
          <>
            {res.personagem && <p className="text-7xl font-bold text-accent">Era {res.personagem}</p>}
            <p className="text-4xl">{res.acertou ? 'Acertou!' : 'Não descobriu'}</p>
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={est.fase === 'jogando' ? Number(est.config?.tempo) || null : 12} />
      </Cartao>
      <Placar jogadores={jogs} mapa={est.placar} vez={est.vez} />
    </Tela>
  )
}
