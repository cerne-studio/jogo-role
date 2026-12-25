import { CORES } from '../tela/Placar.jsx'
import Rosto from '../tela/Rosto.jsx'
import { JOGOS, nomeDe, nomeMinigame, unidade } from '../textos.js'
import { CONTAGEM_MS } from './base.js'

// Placar da TV durante o minigame: fica no topo e na base, com a arena livre no meio.
export default function PlacarMinigame({ corrida, assentos }) {
  const { jogo, decisao } = corrida, contando = corrida.fase === 'contagem', segundos = Math.ceil(corrida.falta / 1000)
  const acabou = corrida.fimEm !== null
  return <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between p-3 text-center text-[#fff4dc]">
    <div className="flex items-center gap-4 rounded-full bg-[#0d2a3a] py-1 pl-6 pr-1.5 shadow-[0_4px_0_#071b27]">
      <h2 className="text-[clamp(1.1rem,2.6vh,1.7rem)] font-bold">{nomeMinigame(decisao.dados, jogo)}</h2>
      <p role="timer" className="min-w-[2.2em] rounded-full px-3 text-[clamp(1.8rem,4.6vh,3rem)] font-black leading-tight tabular-nums text-[#0d2a3a]" style={{ background: segundos <= 5 && !contando ? '#ff8a7a' : '#ffc928' }}>{segundos}</p>
    </div>
    {contando && <div className="mb-3 mt-auto flex max-w-4xl items-center gap-6 rounded-[1.6rem] bg-[#0d2a3a] px-6 py-3 text-left shadow-[0_6px_0_#071b27]">
      <p className="text-7xl font-black tabular-nums text-[#ffc928]">{Math.max(1, Math.ceil((CONTAGEM_MS - corrida.tempo) / 1000))}</p>
      <p className="text-2xl font-bold leading-snug">{JOGOS[jogo].regra}</p>
    </div>}
    {acabou && <p className="rounded-[1.6rem] bg-[#ffc928] px-8 py-3 text-6xl font-black text-[#0d2a3a] shadow-[0_6px_0_#b98500]">Acabou!</p>}
    <ul className="flex flex-wrap justify-center gap-3">
      {corrida.participantes.map(id => <li key={id} className="flex items-center gap-3 rounded-[1.2rem] bg-[#0d2a3a] py-1.5 pl-2 pr-5 text-left" style={{ boxShadow: `0 5px 0 ${CORES[id]}` }}>
        <Rosto id={id} nome={nomeDe(id, assentos)} tamanho="clamp(44px, 7vh, 76px)" />
        <span className="leading-tight">
          <span className="block max-w-[9rem] truncate text-lg font-bold">{nomeDe(id, assentos)}</span>
          {decisao.dados.times && <span className="block text-sm opacity-80">time {corrida.timeDo(id) + 1}</span>}
        </span>
        <span className="flex items-baseline gap-1.5"><b className="text-[clamp(1.8rem,4.6vh,3rem)] font-black leading-none tabular-nums">{corrida.placar(id)}</b><span className="text-sm opacity-80">{unidade(jogo, corrida.placar(id))}</span></span>
      </li>)}
    </ul>
  </div>
}
