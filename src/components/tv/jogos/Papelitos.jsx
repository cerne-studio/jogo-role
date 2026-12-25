import { Cartao, Registro, Relogio, Tela, nomeDe } from './comum.jsx'

const RODADAS = ['', 'Descrevam!', 'Uma palavra só!', 'Mímica!']
const TIMES = [
  { id: 'azul', nome: 'Azul', cor: 'text-[#5aa9ff]' },
  { id: 'vermelha', nome: 'Vermelha', cor: 'text-danger' },
]

export default function Papelitos({ dados, offset }) {
  const est = dados.estado
  const jogs = dados.jogadores
  const total = { escrita: 180, preparo: 45, jogando: Number(est.config?.tempo) || null, resumo: 12 }[est.fase]

  return (
    <Tela>
      <p className="shrink-0 text-center text-3xl text-secondary">
        {est.fase === 'escrita' ? 'Papelitos' : `Rodada ${est.rodada} de 3 · ${est.restam ?? 0} no pote`}
      </p>
      <Cartao>
        {est.aviso && <p className="text-3xl text-accent">{est.aviso}</p>}
        {est.fase === 'escrita' ? (
          <>
            <p className="text-6xl font-bold">Escrevam os papelitos no celular</p>
            <p className="text-4xl text-secondary">
              {est.enviaram?.length ?? 0} de {jogs.length} enviaram
            </p>
          </>
        ) : (
          <>
            <p className="text-6xl font-bold">{nomeDe(jogs, est.vez)}</p>
            <p className="text-5xl text-accent">{est.fase === 'preparo' ? 'Preparando a vez...' : est.fase === 'jogando' ? RODADAS[est.rodada] : 'Fim da vez'}</p>
            {est.fase === 'resumo' ? <Registro log={est.log} /> : est.fase === 'jogando' && <p className="text-4xl">Acertos nesta vez: {est.log?.length ?? 0}</p>}
          </>
        )}
        <Relogio fim={est.fim} offset={offset} total={total} />
      </Cartao>
      {est.equipes && (
        <div className="grid shrink-0 grid-cols-2 gap-6">
          {TIMES.map((t) => (
            <div key={t.id} className={`rounded-3xl border bg-surface px-8 py-4 ${est.equipe === t.id ? 'border-accent' : 'border-border'}`}>
              <p className={`flex justify-between text-5xl font-bold ${t.cor}`}>
                <span>Equipe {t.nome}</span>
                <span className="tabular-nums">{est.pontos?.[t.id] ?? 0}</span>
              </p>
              <p className="mt-2 line-clamp-3 text-3xl text-secondary">{(est.equipes[t.id] ?? []).map((id) => nomeDe(jogs, id)).join(' · ')}</p>
            </div>
          ))}
        </div>
      )}
    </Tela>
  )
}
