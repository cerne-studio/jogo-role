import { Cartao, Placar, Relogio, Tela, nomeDe } from './comum.jsx'

export default function Nota({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const res = est.fase === 'resumo' ? est.resultado : null

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        Vez {est.n}
        {est.total ? ` de ${est.total}` : ''} · quem dá a nota: <b className="text-primary">{nomeDe(jogs, est.vez)}</b>
      </p>
      <Cartao>
        {est.aviso && <p className="text-3xl text-accent">{est.aviso}</p>}
        <p className="text-5xl font-bold leading-tight">{est.tema?.tema}</p>
        <p className="text-3xl text-secondary">
          0 = {est.tema?.zero} · 10 = {est.tema?.dez}
        </p>
        {est.fase === 'palpite' && <p className="text-4xl">{est.responderam?.length ?? 0} já palpitaram</p>}
        {res?.anulada && <p className="text-5xl font-bold text-danger">Rodada anulada</p>}
        {res && !res.anulada && res.nota != null && (
          <>
            <p className="text-7xl font-bold text-accent">A nota era {res.nota}</p>
            <ul className="flex flex-wrap justify-center gap-3">
              {Object.entries(res.palpites ?? {}).slice(0, 19).map(([uid, v]) => (
                <li key={uid} className={`rounded-2xl px-5 py-2 text-3xl ${res.acertos?.includes(uid) ? 'bg-success/20 text-success' : 'bg-surface'}`}>
                  {nomeDe(jogs, uid)}: <b>{v}</b>
                </li>
              ))}
            </ul>
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={est.fase === 'palpite' ? Number(est.config?.tempo) || null : 15} />
      </Cartao>
      {!res && <Placar jogadores={jogs} mapa={est.placar} vez={est.vez} marcados={est.responderam} />}
    </Tela>
  )
}
