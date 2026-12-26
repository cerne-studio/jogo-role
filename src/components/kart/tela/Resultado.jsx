import { retratoPiloto } from './imagens.js'
import { corTexto } from '../dados/garagem.js'

function Coluna({ itens, mostraGanho }) {
  return (
    <ol className="flex min-w-0 flex-1 flex-col gap-1">
      {itens.map((k) => (
        <li key={k.id} className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-bold ${k.humano ? 'text-black' : 'bg-white/10 text-white'}`} style={k.humano ? { background: k.cor, color: corTexto(k.cor) } : undefined}>
          <span className="w-7 text-right text-base font-black italic tabular-nums">{k.pos}</span>
          <img src={retratoPiloto(k.piloto)} alt="" className="h-8 w-8 object-contain" />
          <span className="min-w-0 flex-1 truncate">{k.nome}</span>
          {mostraGanho && <span className="tabular-nums opacity-75">+{k.ganhou}</span>}
          {k.pontos !== undefined && <span className="w-9 text-right text-base font-black tabular-nums">{k.pontos}</span>}
        </li>
      ))}
    </ol>
  )
}

export default function Resultado({ partida, geral, titulo, onProxima, rotulo }) {
  const copa = partida.config.modo === 'copa'
  const r = partida.resultado
  const lista = geral ? r.geral : r.ordem.map((k) => (copa ? k : { ...k, pontos: undefined }))
  const meio = Math.ceil(lista.length / 2)
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-6 backdrop-blur-sm">
      <div className="w-full max-w-4xl rounded-3xl bg-[#141726]/95 p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#ffd23a]">{copa ? `Corrida ${partida.n + 1} de ${partida.total}` : 'Fim de corrida'}</p>
            <h2 className="text-3xl font-black italic text-white">{titulo}</h2>
          </div>
          <button type="button" onClick={onProxima} className="rounded-2xl bg-[#ffd23a] px-7 py-3.5 text-lg font-black text-black">{rotulo}</button>
        </div>
        <div className="flex gap-4"><Coluna itens={lista.slice(0, meio)} mostraGanho={copa} />{lista.length > meio && <Coluna itens={lista.slice(meio)} mostraGanho={copa} />}</div>
      </div>
    </div>
  )
}
