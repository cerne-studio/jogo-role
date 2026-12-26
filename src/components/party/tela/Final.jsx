import { lazy, Suspense, useCallback, useRef } from 'react'
import { lugares } from '../podio/lugares.js'
import { BONUS, bonusDe, listaNomes, nomeDe, rankingDe } from '../textos.js'
import { Moeda, Trofeu } from './icones.jsx'
import Rosto from './Rosto.jsx'

const Podio = lazy(() => import('../podio/Podio.jsx'))

// Um troféu bônus por vez, na base da tela: o tabuleiro continua à mostra com quem ganhou comemorando.
function Revelacao({ categorias, bonus, assentos }) {
  const atual = bonus[categorias.length - 1]
  if (!atual) return <p role="status" className="absolute inset-x-0 bottom-[8vh] mx-auto w-fit rounded-[1.6rem] bg-[#0d2a3a] px-8 py-4 text-[clamp(1.6rem,4.4vh,3rem)] font-black shadow-[0_6px_0_#071b27]">Hora dos troféus bônus</p>
  const { nome, porque } = BONUS[atual.categoria]
  return <>
    <ul className="absolute left-4 top-4 space-y-2">{bonus.slice(0, categorias.length - 1).map(b => <li key={b.categoria} className="flex w-fit items-center gap-3 rounded-full bg-[#0d2a3a] py-1.5 pl-4 pr-2 text-[clamp(1rem,2.4vh,1.5rem)] font-bold">
      {BONUS[b.categoria].nome}<span className="flex gap-1">{b.vencedores.map(id => <Rosto key={id} id={id} nome={nomeDe(id, assentos)} tamanho="clamp(34px, 5vh, 56px)" />)}</span>
    </li>)}</ul>
    <section key={atual.categoria} role="status" className="podio-entra absolute inset-x-0 bottom-[6vh] mx-auto flex w-fit max-w-[94vw] items-center gap-[3vw] rounded-[2rem] bg-[#0d2a3a] py-5 pl-8 pr-10 text-left shadow-[0_8px_0_#071b27]">
      <span className="text-[clamp(4rem,14vh,9rem)] leading-none"><Trofeu /></span>
      <div>
        <h2 className="text-[clamp(2rem,6.4vh,4.4rem)] font-black leading-none text-[#ffc928]">{nome}</h2>
        <p className="mt-2 text-[clamp(1.1rem,2.8vh,1.8rem)]">{porque(atual.valor)}</p>
      </div>
      <ul className="flex gap-4">{atual.vencedores.map(id => <li key={id} className="text-center">
        <Rosto id={id} nome={nomeDe(id, assentos)} tamanho="clamp(72px, 14vh, 150px)" />
        <b className="mx-auto mt-1 block max-w-[11ch] text-balance leading-tight text-[clamp(1rem,2.6vh,1.6rem)]">{nomeDe(id, assentos)}</b>
      </li>)}</ul>
    </section>
  </>
}

// `revelados` cresce conforme a TV conta cada bônus; o pódio monta escondido e aparece quando `completo`.
export default function Final({ estado, assentos, revelados, completo, aoJogarDeNovo }) {
  const legenda = useRef(null), vaga = useRef(0)
  const aoVaga = useCallback(px => { vaga.current = px; legenda.current?.style.setProperty('--vaga', `${px}px`) }, [])
  const ranking = rankingDe(estado), bonus = bonusDe(estado), cheia = ranking.length > 4
  const campeoes = ranking.filter(l => l.posicao === 1).map(l => l.jogador)
  return <div className="absolute inset-0 z-20 overflow-hidden text-[#fff4dc]">
    <style>{'@media (prefers-reduced-motion: no-preference){.podio-entra{animation:podio-entra .45s cubic-bezier(.2,1.3,.4,1)}@keyframes podio-entra{from{transform:translateY(60%);opacity:0}}}'}</style>
    <Suspense fallback={completo ? <div className="absolute inset-0 bg-[#2a8fe0]" /> : null}><Podio ranking={ranking} visivel={completo} aoVaga={aoVaga} /></Suspense>
    {!completo && <Revelacao categorias={[...new Set(revelados.map(q => q.categoria))]} bonus={bonus} assentos={assentos} />}
    {completo && <>
      <h2 className="absolute inset-x-0 top-[2.5vh] mx-auto w-fit max-w-[92vw] text-balance rounded-[1.6rem] bg-[#0d2a3a] px-8 py-2 text-center text-[clamp(1.6rem,min(6vh,4.4vw),4rem)] font-black leading-tight shadow-[0_6px_0_#071b27]">{listaNomes(campeoes, assentos)} {campeoes.length > 1 ? 'venceram' : 'venceu'}!</h2>
      <div ref={legenda} className="absolute inset-x-0 bottom-[2.5vh] flex flex-col items-center gap-[2vh]" style={{ '--vaga': vaga.current ? `${vaga.current}px` : '17vw' }}>
        <ol className="flex">{lugares(ranking).map(({ jogador, posicao }) => {
          const l = ranking.find(r => r.jogador === jogador), extras = bonus.filter(b => b.vencedores.includes(jogador)).length
          return <li key={jogador} className="px-[.4vw] text-center" style={{ width: 'var(--vaga)' }}>
            <div className={`h-full rounded-[1.2rem] bg-[#0d2a3a] py-[1.1vh] leading-tight ${cheia ? 'px-1.5' : 'px-3'}`}>
              <b className={`block truncate ${cheia ? 'text-[clamp(.75rem,1.9vh,1.2rem)]' : nomeDe(jogador, assentos).length > 13 ? 'text-[clamp(.85rem,2vh,1.35rem)] leading-[1.625]' : 'text-[clamp(1rem,2.6vh,1.7rem)]'}`}><span className="sr-only">{posicao}º lugar: </span>{nomeDe(jogador, assentos)}</b>
              <p className={`flex items-center justify-center ${cheia ? 'gap-[.35em] text-[clamp(.85rem,2vh,1.3rem)]' : 'gap-[.6em] text-[clamp(1.1rem,2.6vh,1.7rem)]'} font-bold tabular-nums`}>
                <span className="inline-flex items-center gap-[.15em] text-[1.7em] font-black"><Trofeu titulo="Troféus" />{l.trofeus}</span>
                <span className="inline-flex items-center gap-[.25em]"><Moeda titulo="Moedas" />{l.moedas}</span>
              </p>
              {bonus.length > 0 && !cheia && <p className="text-[clamp(.85rem,1.9vh,1.2rem)] opacity-80">{extras ? `${extras} ${extras > 1 ? 'vieram' : 'veio'} de bônus` : 'sem bônus'}</p>}
            </div>
          </li>
        })}</ol>
        <button type="button" className="rounded-2xl bg-[#ffc928] px-8 py-[1.2vh] text-[clamp(1.1rem,2.8vh,1.8rem)] font-black text-[#0d2a3a] shadow-[0_5px_0_#b98500] focus-visible:outline focus-visible:outline-4 focus-visible:outline-white active:translate-y-1 active:shadow-none" onClick={aoJogarDeNovo}>Jogar de novo</button>
      </div>
    </>}
  </div>
}
