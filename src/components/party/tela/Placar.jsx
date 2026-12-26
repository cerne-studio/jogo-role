import { CORES } from '../cena/layout.js'
import { classificar } from '../motor/ranking.js'
import { ateTrofeu } from '../motor/rotas.js'
import { tabuleiros } from '../dados/tabuleiros.js'
import { nomeDe, nomeItem } from '../textos.js'
import { IconeItem, Moeda, Trofeu } from './icones.jsx'
import Rosto from './Rosto.jsx'

export { CORES }

// Letra legível em cima da cor cheia do jogador (amarelo e verde são claros demais para branco).
const TINTA = { j1: '#fff', j2: '#fff', j3: '#0d2a3a', j4: '#06231a', j5: '#fff', j6: '#3a0a24', j7: '#06282e', j8: '#331300' }

// Fica na ordem de jogada; a posição muda no número, não no lugar da linha, para o olho não se perder.
// Quem está na vez sai da coluna e toma a própria cor.
export default function Placar({ estado, assentos, vez, saldos }) {
  const agora = { ...estado, jogadores: Object.fromEntries(estado.ordem.map(id => [id, { ...estado.jogadores[id], ...saldos?.[id] }])) }
  const posicao = Object.fromEntries(classificar(agora).map(r => [r.jogador, r.posicao]))
  const mapa = tabuleiros[estado.tabuleiroId], cheia = estado.ordem.length > 4 // com mais gente as linhas encolhem para caber na TV
  const falta = id => mapa && estado.trofeuCasa ? ateTrofeu(mapa, estado.jogadores[id].casa, estado.trofeuCasa) : null
  return <aside aria-label="Placar" className="text-[#fff4dc]" style={{ '--h': cheia ? `clamp(38px, ${(64 / estado.ordem.length).toFixed(1)}vh, 84px)` : 'clamp(50px, 8.4vh, 104px)', fontSize: 'calc(var(--h) * .3)' }}>
    <p className="mb-[.9em] inline-block rounded-full bg-[#0d2a3a] px-[.9em] py-[.25em] font-bold">Rodada {Math.min(estado.rodada, estado.rodadas)} de {estado.rodadas}</p>
    <ol className={`flex flex-col ${cheia ? 'gap-[.5em]' : 'gap-[.75em]'}`}>{estado.ordem.map(id => {
      const j = estado.jogadores[id], ativo = vez === id, nome = nomeDe(id, assentos)
      const { moedas, trofeus, pulso = 0, pulsoTrofeu = 0, perdendo } = saldos?.[id] ?? j
      const fundo = ativo ? CORES[id] : '#0d2a3a', tinta = ativo ? TINTA[id] : '#fff4dc'
      const destaque = ativo ? tinta : '#ffc928', d = falta(id)
      return <li key={id} aria-current={ativo ? 'true' : undefined} className="relative flex items-center rounded-[calc(var(--h)*.24)] motion-safe:transition-[transform,background-color] motion-safe:duration-300"
        style={{ width: 'calc(var(--h) * 4.6)', height: 'var(--h)', background: fundo, color: tinta, transform: ativo ? 'translateX(calc(var(--h) * .4))' : 'none', boxShadow: `0 calc(var(--h) * .06) 0 ${ativo ? 'rgba(6,24,34,.55)' : '#071b27'}` }}>
        <b className="w-[1.75em] shrink-0 text-center text-[1.5em] font-black leading-none tabular-nums" style={{ color: posicao[id] === 1 ? destaque : tinta }}>{posicao[id]}º</b>
        <span className="relative shrink-0">
          <Rosto id={id} nome={nome} tamanho="calc(var(--h) * .84)" />
          {j.controle === 'bot' && !/^Bot /.test(nome) && <span className="absolute inset-x-0 bottom-0 mx-auto w-fit rounded-full bg-[#fff4dc] px-[.5em] text-[.6em] font-bold leading-[1.5] text-[#0d2a3a]">bot</span>}
        </span>
        <div className="min-w-0 flex-1 pl-[.6em] leading-tight">
          <b className={nome.length > 11 ? 'line-clamp-2 text-[.72em] leading-[1.1]' : 'block truncate'}>{nome}</b>
          <p className="flex items-center gap-[.5em] text-[1.15em] font-bold tabular-nums">
            <span data-placar={`${id}:moedas`} className="inline-flex origin-left items-center gap-[.25em]" style={{ transform: `scale(${1 + pulso * .35})`, color: pulso ? (perdendo ? (ativo ? tinta : '#ff8a7a') : destaque) : undefined }}><Moeda titulo="Moedas" />{moedas}</span>
            <span className="inline-flex gap-[.15em] text-[.95em]">
              {j.guardaSol && <IconeItem id="guardaSol" titulo="Guarda-sol aberto" />}
              {j.itens.map((item, i) => <IconeItem key={i} id={item} titulo={nomeItem(item)} />)}
            </span>
          </p>
        </div>
        <span data-placar={`${id}:trofeu`} className="inline-flex shrink-0 items-center gap-[.12em] pl-[.2em] pr-[.35em] text-[2.15em] font-black leading-none tabular-nums" style={{ transform: `scale(${1 + pulsoTrofeu * .6})`, color: pulsoTrofeu ? destaque : undefined }}><span className="text-[.72em]"><Trofeu titulo="Troféus" /></span>{trofeus}</span>
        {d && <span title={`Troféu a ${d.casas} casas`} className="absolute left-[calc(100%-.4em)] top-1/2 -z-10 flex -translate-y-1/2 items-center gap-[.3em] whitespace-nowrap rounded-r-full bg-[#fff4dc] py-[.2em] pl-[.9em] pr-[.8em] text-[.82em] font-bold tabular-nums leading-tight text-[#0d2a3a]"><Trofeu titulo="Distância até o troféu" />~{d.rodadas} {d.rodadas === 1 ? 'rodada' : 'rodadas'}</span>}
      </li>
    })}</ol>
  </aside>
}
