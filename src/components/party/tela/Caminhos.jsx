import { useEffect, useMemo, useRef } from 'react'
import { CASAS, CORES_ROTA } from '../cena/layout.js'
import { tabuleiros } from '../dados/tabuleiros.js'
import { rotas } from '../motor/rotas.js'
import { nomeDe, rodadasAteTrofeu, resumoDaRota } from '../textos.js'
import { Trofeu } from './icones.jsx'

const Letra = ({ i, letra, tamanho = '1.5em' }) => <b aria-hidden="true" className="inline-grid shrink-0 place-items-center rounded-full font-black leading-none text-white" style={{ background: CORES_ROTA[i], width: tamanho, height: tamanho, boxShadow: '0 0 0 .12em #fff' }}>{letra}</b>

// Bifurcação na TV: a letra em cima de cada saída no mapa e um cartão por caminho embaixo, com o que tem nele e o quanto falta.
function Escolha({ rotas, aoQuadro, quem, restam }) {
  const caixa = useRef(null), letras = useRef([])
  useEffect(() => {
    aoQuadro.current = palco => {
      const area = caixa.current?.getBoundingClientRect()
      if (!area?.width) return
      rotas.forEach((r, i) => {
        const el = letras.current[i], casa = CASAS[r.casas[1]] ?? CASAS[r.id], p = palco.projetar(casa.x, .5, casa.z) // na segunda casa: na primeira as letras se encostam
        if (el) { el.style.opacity = p ? 1 : 0; if (p) el.style.transform = `translate(${p.x * area.width}px, ${p.y * area.height}px) translate(-50%, -50%)` }
      })
    }
    return () => { aoQuadro.current = null }
  }, [rotas, aoQuadro])
  return <div ref={caixa} className="pointer-events-none absolute inset-0 z-10 overflow-hidden text-[#fff4dc]">
    {rotas.map((r, i) => <div key={r.id} ref={el => { letras.current[i] = el }} className="absolute left-0 top-0 opacity-0" style={{ fontSize: 'clamp(26px, 5.4vh, 58px)' }}><Letra i={i} letra={r.letra} /></div>)}
    <section aria-label="Escolha do caminho" className="absolute inset-x-0 bottom-[2.5vh] mx-auto flex w-fit max-w-[96vw] flex-col items-center gap-[1.4vh]">
      <h2 className="rounded-full bg-[#ffc928] px-[1.2em] py-[.25em] text-[clamp(1.2rem,3.6vh,2.4rem)] font-black text-[#0d2a3a]">{quem}, para que lado você vai?{restam > 0 && ` ${restam > 1 ? 'Faltam' : 'Falta'} ${restam} ${restam > 1 ? 'casas' : 'casa'}`}</h2>
      <ol className="flex items-stretch justify-center gap-[1.2vw]">{rotas.map((r, i) => <li key={r.id} className="flex w-[clamp(210px,23vw,400px)] flex-col gap-[.4em] rounded-[1.3rem] bg-[#0d2a3a] px-[1em] py-[.7em] text-left text-[clamp(.9rem,2.1vh,1.35rem)]" style={{ boxShadow: `inset 0 0 0 4px ${CORES_ROTA[i]}, 0 6px 0 #071b27` }}>
        <p className="flex items-center gap-[.5em] text-[1.35em] font-black leading-tight"><Letra i={i} letra={r.letra} /><span>{r.nome}</span></p>
        <p className="flex items-center gap-[.4em] font-bold" style={{ color: r.melhor ? '#ffc928' : undefined }}><Trofeu />{rodadasAteTrofeu(r)}{r.melhor && <span className="whitespace-nowrap rounded-full bg-[#ffc928] px-[.6em] text-[.8em] text-[#0d2a3a]">mais perto</span>}</p>
        <p className="leading-snug opacity-85">{resumoDaRota(r)}</p>
      </li>)}</ol>
    </section>
  </div>
}

export default function Caminhos({ estado, decisao, assentos, aoQuadro }) {
  const lista = useMemo(() => rotas(tabuleiros[estado.tabuleiroId], estado.jogadores[decisao.jogador].casa, estado.trofeuCasa, decisao.opcoes.map(o => o.id)), [decisao.id]) // eslint-disable-line react-hooks/exhaustive-deps -- só muda com a decisão
  return <Escolha rotas={lista} aoQuadro={aoQuadro} quem={nomeDe(decisao.jogador, assentos)} restam={estado.movimento?.restam} />
}
