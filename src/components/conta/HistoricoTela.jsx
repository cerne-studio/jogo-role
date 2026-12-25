import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { carregarHistorico, mensagemErroConta, migracaoHistoricoAusente } from '../../lib/conta.js'
import { Estatisticas, Ranking } from './EstatisticasRanking.jsx'

const NOMES = { manada: 'Efeito Manada', themind: 'The Mind', pdf: 'P.D.F', respostas: 'Respostas sem Perguntas', hint: 'HINT', palpite: 'Palpite', impostor: 'Impostor', mimica: 'Mímica', tabu: 'Tabu', papelitos: 'Papelitos', quemsoueu: 'Quem Sou Eu', nota: 'Jogo da Nota', resistencia: 'Resistência' }
const ABAS = { partidas: 'Partidas', numeros: 'Números', ranking: 'Ranking' }
const RESULTADOS = { vitoria: 'Vitória', derrota: 'Derrota', sem_vencedor: 'Sem vencedor' }

export default function HistoricoTela({ onBack }) {
  const [aba, setAba] = useState('partidas')
  const [pagina, setPagina] = useState(0)
  const [dados, setDados] = useState({ partidas: [], total: 0 })
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let cancelado = false
    setCarregando(true)
    setErro('')
    carregarHistorico(pagina)
      .then((valor) => { if (!cancelado) setDados(valor) })
      .catch((e) => { if (!cancelado) setErro(migracaoHistoricoAusente(e) ? 'Histórico ainda não disponível' : mensagemErroConta(e)) })
      .finally(() => { if (!cancelado) setCarregando(false) })
    return () => { cancelado = true }
  }, [pagina])

  const totalPaginas = Math.max(1, Math.ceil(dados.total / 20))
  return (
    <main className="min-h-[100dvh] px-5 py-8">
      <div className="mx-auto w-full max-w-md lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-secondary"><ArrowLeft className="h-4 w-4" /> Voltar</button>
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Histórico</h1>
        <div role="group" aria-label="Seções do histórico" className="mt-5 flex gap-1 rounded-xl border border-border bg-surface p-1 lg:max-w-md">
          {Object.entries(ABAS).map(([chave, nome]) => (
            <button key={chave} aria-pressed={aba === chave} onClick={() => setAba(chave)} className={`flex-1 rounded-lg py-2 text-sm font-medium ${aba === chave ? 'bg-accent text-black' : 'text-secondary'}`}>{nome}</button>
          ))}
        </div>
        {aba === 'numeros' && <Estatisticas />}
        {aba === 'ranking' && <Ranking />}
        {aba === 'partidas' && (<>
        <p className="mt-3 text-sm leading-relaxed text-secondary">Só entram partidas online em sala que foram até o fim. O resultado vem do servidor do jogo.</p>
        <p className="mt-2 text-xs leading-relaxed text-muted">Jogos elegíveis: Efeito Manada, The Mind, P.D.F, Respostas sem Perguntas, HINT, Palpite, Impostor, Mímica, Tabu, Jogo da Nota, Quem Sou Eu, Papelitos e Resistência.</p>

        {carregando && <p className="mt-8 text-sm text-secondary">Carregando...</p>}
        {erro && <p className="mt-8 rounded-xl border border-border bg-surface p-4 text-sm text-secondary" role="alert">{erro}</p>}
        {!carregando && !erro && dados.partidas.length === 0 && <p className="mt-8 text-sm text-secondary">Você ainda não terminou uma partida online.</p>}
        {!carregando && !erro && dados.partidas.length > 0 && (
          <ul className="mt-6 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 xl:grid-cols-3">
            {dados.partidas.map((partida) => (
              <li key={partida.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-3"><strong className="text-sm">{NOMES[partida.jogo] ?? partida.jogo}</strong><span className={`text-sm font-medium ${partida.resultado === 'vitoria' ? 'text-success' : partida.resultado === 'derrota' ? 'text-danger' : 'text-secondary'}`}>{RESULTADOS[partida.resultado]}</span></div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-secondary"><span>{new Date(partida.terminou_em).toLocaleDateString('pt-BR')}</span><span>{partida.pontos == null ? 'Sem pontos' : `${partida.pontos} ponto${partida.pontos === 1 ? '' : 's'}`}</span><span>{partida.jogadores} jogador{partida.jogadores === 1 ? '' : 'es'}</span></div>
              </li>
            ))}
          </ul>
        )}
        {!erro && dados.total > 20 && <nav aria-label="Páginas do histórico" className="mt-6 flex items-center justify-between"><button disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} className="text-sm text-secondary disabled:opacity-30">Anterior</button><span className="text-xs text-muted">Página {pagina + 1} de {totalPaginas}</span><button disabled={pagina + 1 >= totalPaginas} onClick={() => setPagina((p) => p + 1)} className="text-sm text-secondary disabled:opacity-30">Próxima</button></nav>}
        </>)}
      </div>
    </main>
  )
}
