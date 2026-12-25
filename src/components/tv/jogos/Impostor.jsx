import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Impostor({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  // palavras e impostores só depois do resultado
  const res = est.fase === 'resultado' ? est.resultado : null
  // banco sem a 043 manda só `chute`, do único pego
  const chutes = res?.chutes ?? (res?.chute ? [{ jogador: res.pego, ...res.chute }] : [])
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
        {est.fase === 'papel' && <p className="text-6xl font-bold">{est.modo === 'secreto' ? 'Cada um olhando sua palavra no celular' : 'Cada um olhando o seu papel no celular'}</p>}
        {est.fase === 'discussao' && (
          <>
            <p className="text-6xl font-bold">{est.modo === 'secreto' ? 'Conversem! Talvez o impostor seja você.' : 'Conversem! Quem é o impostor?'}</p>
            <p className="text-4xl text-secondary">{nomeDe(jogs, est.quem_comeca)} começa</p>
          </>
        )}
        {est.fase === 'votacao' && <p className="text-6xl font-bold">{Number(est.max_votos) > 1 ? `Hora de votar em até ${est.max_votos} pessoas!` : 'Hora de votar!'}</p>}
        {est.fase === 'chute' && (
          <p className="text-5xl font-bold">
            {/* est.pego só existe sozinho em banco sem a 043 */}
            {(est.pegos ?? [est.pego]).map((id) => nomeDe(jogs, id)).join(', ')} {est.pegos?.length > 1 ? 'foram pegos!' : 'foi pego!'} Última chance de adivinhar a palavra
          </p>
        )}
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
            {chutes.map((c) => (
              <p key={c.jogador} className="text-3xl text-secondary">
                Chute de {nomeDe(jogs, c.jogador)}: {c.texto ? `${c.texto} (${c.certo ? 'certo' : 'errado'})` : 'não respondeu'}
              </p>
            ))}
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={total} />
      </Cartao>
      <Placar jogadores={jogs} mapa={est.placar} marcados={marcados} />
    </Tela>
  )
}
