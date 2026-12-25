import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Impostor({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  // palavras e impostores só depois do resultado
  const res = est.fase === 'resultado' ? est.resultado : null
  const total = { papel: 45, discussao: Number(est.discussao) || null, votacao: 60, chute: 30, resultado: 25 }[est.fase]
  const marcados = est.fase === 'papel' ? est.prontos : est.fase === 'discussao' ? est.quer_votar : est.fase === 'votacao' ? est.votaram : null

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Rodada {est.rodada}
        {est.total ? ` de ${est.total}` : ''} · {est.categoria}
      </p>
      <Cartao>
        {est.aviso && <p className="text-3xl text-accent">{est.aviso}</p>}
        {est.fase === 'papel' && <p className="text-6xl font-bold">Cada um olhando o seu papel no celular</p>}
        {est.fase === 'discussao' && (
          <>
            <p className="text-6xl font-bold">Conversem! Quem é o impostor?</p>
            <p className="text-4xl text-secondary">{nomeDe(jogs, est.quem_comeca)} começa</p>
          </>
        )}
        {est.fase === 'votacao' && <p className="text-6xl font-bold">Hora de votar!</p>}
        {est.fase === 'chute' && <p className="text-5xl font-bold">{nomeDe(jogs, est.pego)} foi pego e tem uma última chance de adivinhar a palavra</p>}
        {res && (
          <>
            <p className="text-6xl font-bold text-accent">{res.vencedor === 'grupo' ? 'O grupo venceu!' : 'Os impostores venceram!'}</p>
            <p className="text-4xl">
              Impostor: <b>{res.impostores?.map((id) => nomeDe(jogs, id)).join(', ')}</b>
            </p>
            <p className="text-4xl text-secondary">
              Palavra do grupo: {res.palavra_base}
              {res.palavra_impostor ? ` · do impostor: ${res.palavra_impostor}` : ''}
            </p>
            {res.chute?.texto && (
              <p className="text-3xl text-secondary">
                Chute: {res.chute.texto} ({res.chute.certo ? 'certo' : 'errado'})
              </p>
            )}
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={total} />
      </Cartao>
      <Placar jogadores={jogs} mapa={est.placar} marcados={marcados} />
    </Tela>
  )
}
