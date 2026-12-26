import { CORES, CORES_TIME } from '../cena/layout.js'
import Rosto from '../tela/Rosto.jsx'
import { jogoPara, nomeDe, nomeMinigame, unidade } from '../textos.js'
import { CONTAGEM_MS } from './base.js'

// Placar da TV durante o minigame: fica no topo e na base, com a arena livre no meio.
export default function PlacarMinigame({ corrida, assentos }) {
  const { jogo, decisao } = corrida, { times, solo } = decisao.dados, cheia = corrida.participantes.length > 4, contando = corrida.fase === 'contagem', segundos = Math.ceil(corrida.falta / 1000), faltam = Math.ceil((CONTAGEM_MS - corrida.tempo) / 1000)
  const acabou = corrida.fimEm !== null
  // equipes lado a lado: um time inteiro, depois o outro (e o fundo do cartão muda)
  const ordem = times ? times.flat() : corrida.participantes
  return <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center p-3 text-center text-[#fff4dc]">
    <div className="flex items-center gap-4 rounded-full bg-[#0d2a3a] py-1 pl-6 pr-1.5 shadow-[0_4px_0_#071b27]">
      <h2 className="text-[clamp(1.1rem,2.6vh,1.7rem)] font-bold">{nomeMinigame(decisao.dados, jogo)}</h2>
      <p role="timer" className="min-w-[2.2em] rounded-full px-3 text-[clamp(1.8rem,4.6vh,3rem)] font-black leading-tight tabular-nums text-[#0d2a3a]" style={{ background: segundos <= 5 && !contando ? '#ff8a7a' : '#ffc928' }}>{segundos}</p>
    </div>
    {corrida.recado?.() && !contando && <p className="mt-2 rounded-full bg-[#fff4dc] px-5 py-1 text-[clamp(1.1rem,3vh,1.9rem)] font-black tabular-nums text-[#0d2a3a]">{corrida.recado()}</p>}
    {contando && <div className="mb-3 mt-[52vh] flex max-w-4xl items-center gap-6 rounded-[1.6rem] bg-[#0d2a3a] px-6 py-3 text-left shadow-[0_6px_0_#071b27]">
      {faltam <= 3 && <p className="text-7xl font-black tabular-nums text-[#ffc928]">{Math.max(1, faltam)}</p>}
      <div>
        {(times || solo) && <p className="text-lg font-bold text-[#ffc928]">{solo ? `${nomeDe(solo, assentos)} contra todos` : 'Em equipes: olhe a cor da roupa'}</p>}
        <p className="text-2xl font-bold leading-snug">{jogoPara(jogo, !!solo && !!jogoPara(jogo, true).regra).regra}</p>
      </div>
    </div>}
    {acabou && <p className="my-auto rounded-[1.6rem] bg-[#ffc928] px-8 py-3 text-6xl font-black text-[#0d2a3a] shadow-[0_6px_0_#b98500]">Acabou!</p>}
    <ul className={`mt-auto flex max-w-full flex-nowrap justify-center ${cheia ? 'gap-1.5' : 'gap-3'}`}>
      {ordem.map(id => <li key={id} className={`flex items-center rounded-[1.2rem] text-left ${cheia ? 'gap-1.5 py-1 pl-1 pr-2.5' : 'gap-3 py-1.5 pl-2 pr-5'} bg-[#0d2a3a] ${id === solo ? 'mr-4' : ''}`} style={{ boxShadow: `0 5px 0 ${times && !solo ? CORES_TIME[corrida.timeDo(id)] : CORES[id]}` }}>
        <Rosto id={id} nome={nomeDe(id, assentos)} tamanho={cheia ? 'clamp(34px, 5.4vh, 58px)' : 'clamp(44px, 7vh, 76px)'} />
        <span className="leading-tight">
          <span className={`block truncate font-bold ${cheia ? (ordem.length > 6 ? 'max-w-[4.4vw] text-sm' : 'max-w-[6vw] text-sm')  : 'max-w-[9rem] text-lg'}`}>{nomeDe(id, assentos)}</span>
          {times && !cheia && <span className="block text-sm opacity-80">{id === solo ? 'contra todos' : solo ? 'grupo' : `time ${corrida.timeDo(id) + 1}`}</span>}
        </span>
        <span className="flex items-baseline gap-1.5"><b className="font-black leading-none tabular-nums" style={{ fontSize: cheia ? 'clamp(1.2rem,3.2vh,2rem)' : 'clamp(1.8rem,4.6vh,3rem)' }}>{corrida.placar(id)}</b><span className={`text-sm opacity-80 ${cheia ? 'hidden' : ''}`}>{unidade(jogo, corrida.placar(id), id === solo)}</span></span>
      </li>)}
    </ul>
  </div>
}
