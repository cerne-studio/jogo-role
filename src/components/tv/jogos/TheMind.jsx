import { Cartao, Placar, Tela } from './comum.jsx'

export default function TheMind({ dados }) {
  const est = dados.estado
  return (
    <Tela>
      <Cartao>
        <div className="flex gap-24">
          {[
            ['Nível', est.rodada ?? 1],
            ['Vidas', est.vidas ?? '-'],
            ['Shurikens', est.shurikens ?? '-'],
          ].map(([rotulo, valor]) => (
            <div key={rotulo}>
              <p className="text-9xl font-bold tabular-nums text-accent">{valor}</p>
              <p className="text-4xl text-secondary">{rotulo}</p>
            </div>
          ))}
        </div>
      </Cartao>
      <Placar jogadores={dados.jogadores} />
    </Tela>
  )
}
