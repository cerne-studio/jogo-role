import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Resistencia({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const nomes = (ids) => (ids ?? []).map((id) => nomeDe(jogs, id)).join(', ')
  const total = { papel: 30, proposta: 90, votacao: 45, missao: 30, resultado: 12 }[est.fase]
  const marcados = est.fase === 'papel' ? est.prontos : est.fase === 'votacao' ? est.votaram : est.fase === 'missao' ? est.cumpriram : null
  const ultima = est.missoes?.at(-1)

  return (
    <Tela>
      <ul className="flex shrink-0 justify-center gap-4">
        {(est.tamanhos ?? []).map((tam, i) => {
          const m = est.missoes?.[i]
          return (
            <li key={i} className={`rounded-2xl border px-6 py-3 text-3xl font-semibold ${m ? (m.sucesso ? 'border-success bg-success/20 text-success' : 'border-danger bg-danger/20 text-danger') : i + 1 === est.missao ? 'border-accent' : 'border-border text-muted'}`}>
              Missão {i + 1}: {m ? (m.sucesso ? 'sucesso' : 'falhou') : `${tam} pessoas`}
            </li>
          )
        })}
      </ul>
      <Cartao>
        {est.aviso && <p className="text-3xl text-accent">{est.aviso}</p>}
        {est.fase === 'papel' && <p className="text-6xl font-bold">Cada um olhando o seu papel no celular</p>}
        {est.fase === 'proposta' && <p className="text-5xl font-bold">{nomeDe(jogs, est.lider)} está montando a equipe de {est.tamanho}</p>}
        {(est.fase === 'votacao' || est.fase === 'missao') && (
          <>
            <p className="text-6xl font-bold">{est.fase === 'votacao' ? 'Votação da equipe!' : 'Missão em andamento...'}</p>
            <p className="text-4xl text-secondary">Equipe: {nomes(est.equipe)}</p>
          </>
        )}
        {est.fase === 'resultado' && ultima && (
          <p className={`text-6xl font-bold ${ultima.sucesso ? 'text-success' : 'text-danger'}`}>
            {ultima.sucesso ? 'Missão bem-sucedida' : `Missão sabotada (${ultima.falhas} ${ultima.falhas === 1 ? 'falha' : 'falhas'})`}
          </p>
        )}
        {est.fase === 'proposta' && est.ultimo_voto && !est.ultimo_voto.aprovada && (
          <p className="text-3xl text-danger">Equipe anterior recusada · recusas seguidas: {est.rejeicoes}</p>
        )}
        <Relogio fim={est.fim} offset={offset} total={total} />
      </Cartao>
      <Placar jogadores={jogs} vez={est.lider} marcados={marcados} />
    </Tela>
  )
}
