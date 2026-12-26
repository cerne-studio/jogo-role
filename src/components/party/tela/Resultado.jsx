import { nomeDe, nomeMinigame, unidade } from '../textos.js'
import Rosto from './Rosto.jsx'

// Resultado do minigame: quem venceu cresce, o resto vem em linha, na ordem de chegada.
export default function Resultado({ ultima, assentos }) {
  const { jogo, dados, scores, placar, resultado } = ultima
  const vencedor = resultado.timeVencedor, times = dados.formato === 'times'
  const ordem = [...dados.participantes].sort((a, b) => scores[b] - scores[a])
  const venceu = id => times ? vencedor !== null && dados.times[vencedor].includes(id) : resultado.posicoes?.[id] === 1
  const titulo = times && vencedor === null ? 'Empate entre os times' : nomeMinigame(dados, jogo)
  const cheia = ordem.length > 4
  return <section className="max-w-[96vw] rounded-[1.6rem] bg-[#0d2a3a] px-6 pb-5 pt-4 text-[#fff4dc] shadow-[0_6px_0_#071b27]">
    <h2 className="text-[clamp(1.1rem,2.6vh,1.7rem)] font-bold">{titulo}</h2>
    <ol className={`mt-3 flex items-end justify-center ${cheia ? 'gap-[clamp(.5rem,1.2vw,1.4rem)]' : 'gap-[clamp(1rem,2.4vw,2.6rem)]'}`}>{ordem.map(id => {
      const ganhou = venceu(id)
      return <li key={id} className="flex flex-col items-center" style={{ opacity: ganhou || (times && vencedor === null) ? 1 : .82 }}>
        <Rosto id={id} nome={nomeDe(id, assentos)} tamanho={cheia ? (ganhou ? 'clamp(56px, 10vh, 110px)' : 'clamp(40px, 7vh, 80px)') : ganhou ? 'clamp(72px, 13vh, 150px)' : 'clamp(48px, 8vh, 92px)'} />
        <b className="mt-2 max-w-[11ch] truncate text-[clamp(1rem,2.4vh,1.6rem)]" style={{ color: ganhou ? '#ffc928' : undefined }}>{!times && resultado.posicoes ? `${resultado.posicoes[id]}º ` : ''}{nomeDe(id, assentos)}</b>
        <span className="text-[clamp(.95rem,2vh,1.35rem)] tabular-nums">{placar[id]} {unidade(jogo, placar[id])}</span>
      </li>
    })}</ol>
  </section>
}
