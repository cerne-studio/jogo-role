import { Medal, Trophy } from 'lucide-react'
import { nomeDe } from './jogos/comum.jsx'

const ORDEM = ['order-2', 'order-1', 'order-3']

function Moldura({ titulo, subtitulo, children }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-5 px-12 pb-8 text-center">
      <div className="flex items-center gap-5">
        <Trophy className="h-16 w-16 text-accent" />
        <h1 className="text-7xl font-bold">{titulo}</h1>
      </div>
      {subtitulo && <p className="text-4xl text-secondary">{subtitulo}</p>}
      {children}
    </div>
  )
}

function Nomes({ lista }) {
  return (
    <ul className="grid w-full grid-cols-4 gap-3">
      {lista.map((j) => (
        <li key={j.user_id} className="truncate rounded-xl bg-surface px-5 py-3 text-3xl">{j.nome}</li>
      ))}
    </ul>
  )
}

export default function TvResultado({ dados }) {
  const est = dados.estado ?? {}
  const jogs = dados.jogadores

  if (dados.jogo === 'resistencia' && est.vencedor) {
    const traidores = Object.entries(est.papeis ?? {}).filter(([, p]) => p === 'traidor').map(([id]) => nomeDe(jogs, id))
    return (
      <Moldura titulo={est.vencedor === 'leais' ? 'Os leais venceram!' : 'Os traidores venceram!'} subtitulo={est.motivo === 'rejeicoes' ? 'Equipes recusadas demais' : 'Decidido nas missões'}>
        {traidores.length > 0 && <p className="text-5xl">Traidores: <b className="text-danger">{traidores.join(', ')}</b></p>}
        <Nomes lista={jogs} />
      </Moldura>
    )
  }

  if (dados.jogo === 'papelitos' && est.pontos) {
    const { azul = 0, vermelha = 0 } = est.pontos
    return (
      <Moldura titulo={azul === vermelha ? 'Empate!' : `Equipe ${azul > vermelha ? 'Azul' : 'Vermelha'} venceu!`}>
        <div className="grid w-full grid-cols-2 gap-6">
          {[['azul', 'Azul', azul], ['vermelha', 'Vermelha', vermelha]].map(([id, nome, pts]) => (
            <div key={id} className="rounded-3xl border border-border-strong bg-elevated p-8">
              <p className="text-5xl font-bold">{nome}</p>
              <p className="text-9xl font-bold tabular-nums text-accent">{pts}</p>
              <p className="text-3xl text-secondary">{(est.equipes?.[id] ?? []).map((u) => nomeDe(jogs, u)).join(' · ')}</p>
            </div>
          ))}
        </div>
      </Moldura>
    )
  }

  if (dados.jogo === 'themind') {
    return (
      <Moldura titulo={est.vencedor ? 'Vocês venceram!' : 'Fim de jogo'} subtitulo={`Chegaram ao nível ${est.rodada ?? 1}`}>
        <Nomes lista={jogs} />
      </Moldura>
    )
  }

  const mapa = est.placar ?? est.pontuacoes
  if (!mapa) {
    return (
      <Moldura titulo="Fim de jogo!" subtitulo="Vejam o resultado no celular">
        <Nomes lista={jogs} />
      </Moldura>
    )
  }

  const lista = jogs.map((j) => ({ ...j, pontos: Number(mapa[j.user_id] ?? 0) })).sort((a, b) => (b.user_id === est.vencedor) - (a.user_id === est.vencedor) || b.pontos - a.pontos)
  const resto = lista.slice(3)
  const colunas = resto.length <= 5 ? 'grid-cols-1 max-w-4xl' : resto.length <= 12 ? 'grid-cols-2' : 'grid-cols-3'
  // o P.D.F termina na própria fase de resultado: mostra a última rodada
  const ultima = dados.jogo === 'pdf' ? est.resultado : null
  const frase = ultima?.todas?.find((r) => r.idx === ultima.idx)?.textos?.join(' · ')

  return (
    <Moldura titulo="Resultado final" subtitulo={ultima && `Última rodada: ${ultima.vencedor_nome}${frase ? `, com “${frase}”` : ''}`}>
      <div className="flex items-end justify-center gap-8">
        {lista.slice(0, 3).map((j, i) => (
          <div key={j.user_id} className={`w-[28rem] rounded-2xl border border-border-strong bg-elevated text-center ${ORDEM[i]} ${i === 0 ? 'p-8' : 'p-5'}`}>
            <Medal className="mx-auto h-10 w-10 text-accent" />
            <p className="mt-2 truncate text-4xl font-bold">{i + 1}º {j.nome}</p>
            <p className="text-4xl text-accent">{j.pontos}</p>
          </div>
        ))}
      </div>
      <ol start={4} className={`grid w-full gap-3 ${colunas}`}>
        {resto.map((j, i) => (
          <li key={j.user_id} className="flex min-w-0 justify-between rounded-xl bg-surface px-5 py-3 text-3xl">
            <span className="truncate"><b className="mr-3 text-muted">{i + 4}</b>{j.nome}</span>
            <b className="ml-4 text-accent">{j.pontos}</b>
          </li>
        ))}
      </ol>
      <p className="text-3xl text-secondary">Joguem de novo pelo celular</p>
    </Moldura>
  )
}
