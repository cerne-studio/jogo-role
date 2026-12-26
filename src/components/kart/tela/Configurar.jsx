import { CILINDRADAS, DIFICULDADES } from '../dados/garagem.js'
import { PISTAS } from '../dados/pistas.js'
import { TEMAS } from '../cena/temas.js'
import { MODOS, OPCOES } from './partida.js'

function Linha({ titulo, dica, children }) {
  return (
    <div>
      <p className="mb-1.5 flex items-baseline gap-2 text-[11px] font-bold uppercase tracking-widest text-white/60">{titulo}{dica && <span className="font-medium normal-case tracking-normal text-white/45">{dica}</span>}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}
function Op({ ativo, onClick, children, className = '' }) {
  return (
    <button type="button" aria-pressed={ativo} onClick={onClick} className={`min-h-10 rounded-xl px-3.5 text-sm font-bold transition-colors ${ativo ? 'bg-[#ffd23a] text-black' : 'bg-white/10 text-white hover:bg-white/20'} ${className}`}>
      {children}
    </button>
  )
}

// Usado na TV e no celular do líder da sala: os dois mexem na mesma configuração.
export default function Configurar({ config: c, onMudar, online = false, tvGeral = false }) {
  const muda = (x) => onMudar({ ...c, ...x })
  const elim = c.modo === 'eliminacao'
  return (
    <div className="flex flex-col gap-4">
      <Linha titulo="Modo" dica={MODOS[c.modo].desc}>
        {Object.entries(MODOS).filter(([id]) => !online || id !== 'eliminacao').map(([id, m]) => <Op key={id} ativo={c.modo === id} onClick={() => muda({ modo: id })}>{m.nome}</Op>)}
      </Linha>
      <Linha titulo={c.modo === 'copa' ? 'Começa em' : 'Pista'}>
        {PISTAS.map((p) => (
          <button key={p.id} type="button" aria-pressed={c.pista === p.id} onClick={() => muda({ pista: p.id })} className={`flex h-14 w-[6.6rem] items-end rounded-xl p-2 text-left text-xs font-extrabold leading-tight text-white ${c.pista === p.id ? 'outline outline-[3px] outline-[#ffd23a]' : ''}`} style={{ background: `linear-gradient(180deg, ${TEMAS[p.tema].ceu[0]}, ${TEMAS[p.tema].ceu[1]} 45%, ${TEMAS[p.tema].chao?.[2] ?? '#2b2360'})`, textShadow: '0 1px 4px rgba(0,0,0,.75)' }}>
            {p.nome}
          </button>
        ))}
      </Linha>
      <div className="flex flex-wrap gap-x-7 gap-y-4">
        <Linha titulo="Cilindrada" dica={CILINDRADAS[c.cc].desc}>{OPCOES.cc.map((v) => <Op key={v} ativo={c.cc === v} onClick={() => muda({ cc: v })}>{v}cc</Op>)}</Linha>
        <Linha titulo="Bots">{OPCOES.dificuldade.map((v) => <Op key={v} ativo={c.dificuldade === v} onClick={() => muda({ dificuldade: v })}>{DIFICULDADES[v].nome}</Op>)}</Linha>
        {c.modo === 'copa' && <Linha titulo="Corridas">{OPCOES.corridas.map((v) => <Op key={v} ativo={c.corridas === v} onClick={() => muda({ corridas: v })}>{v}</Op>)}</Linha>}
        {!elim && <Linha titulo="Voltas">{OPCOES.voltas.map((v) => <Op key={v} ativo={c.voltas === v} onClick={() => muda({ voltas: v })}>{v}</Op>)}</Linha>}
        {!elim && <Linha titulo="Karts na pista">{OPCOES.grid.filter((v) => !tvGeral || [8, 12, 16].includes(v)).map((v) => <Op key={v} ativo={c.grid === v} onClick={() => muda({ grid: v })}>{v}</Op>)}</Linha>}
        <Linha titulo="Itens"><Op ativo={c.itens} onClick={() => muda({ itens: true })}>Com</Op><Op ativo={!c.itens} onClick={() => muda({ itens: false })}>Sem</Op></Linha>
      </div>
    </div>
  )
}
