import { useEffect, useState } from 'react'
import { ArrowLeft, CircleHelp, Gamepad2 } from 'lucide-react'
import { carregarHistorico, carregarResumoPorJogo, mensagemErroConta, migracaoHistoricoAusente } from '../../lib/conta.js'
import { agregarPorJogo, nomeDoJogo } from '../../lib/jogosHistorico.js'
import { CAPAS, FOCOS, LOGO } from '../../assets/role/index.js'
import { Estatisticas, Ranking } from './EstatisticasRanking.jsx'

const ABAS = { partidas: 'Partidas', numeros: 'Números', ranking: 'Ranking' }
const RESULTADOS = { vitoria: 'Vitória', derrota: 'Derrota', sem_vencedor: 'Sem vencedor' }

function ErroHistorico(error) {
  return migracaoHistoricoAusente(error) ? 'Histórico ainda não disponível' : mensagemErroConta(error)
}

function Resumo({ dados, erro, repetir }) {
  const resumo = dados ? agregarPorJogo(dados) : null
  if (!resumo) {
    return (
      <section className="mt-6 rounded-2xl border border-border bg-surface p-4" aria-busy={!erro}>
        {erro ? <div className="text-sm text-secondary" role="alert"><p>{erro}</p><button onClick={repetir} className="mt-3 rounded-lg border border-border px-3 py-2 font-medium text-primary">Tentar de novo</button></div> : <div className="grid grid-cols-3 gap-3 animate-pulse"><span className="h-12 rounded-lg bg-elevated" /><span className="h-12 rounded-lg bg-elevated" /><span className="h-12 rounded-lg bg-elevated" /></div>}
      </section>
    )
  }
  return (
    <section className="mt-6 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-surface px-2 py-4">
      {[[resumo.partidas, 'partidas'], [resumo.vitorias, 'vitórias'], [`${resumo.taxa}%`, 'aproveitamento']].map(([valor, rotulo]) => (
        <div key={rotulo} className="px-2 text-center"><strong className="block font-display text-2xl font-extrabold leading-none text-primary">{valor}</strong><span className="mt-1 block text-xs text-secondary">{rotulo}</span></div>
      ))}
    </section>
  )
}

function Miniatura({ jogo }) {
  const capa = CAPAS[jogo]
  if (!capa) return <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-elevated text-purple"><Gamepad2 className="h-6 w-6" aria-hidden="true" /></span>
  return <img src={capa} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" style={{ objectPosition: FOCOS[jogo] }} />
}

function LinhaPartida({ partida }) {
  const resultado = RESULTADOS[partida.resultado] ?? 'Sem vencedor'
  const cor = partida.resultado === 'vitoria' ? 'bg-lime text-canvas' : partida.resultado === 'derrota' ? 'bg-danger text-primary' : 'bg-elevated text-secondary'
  const pontos = partida.pontos == null ? 'Sem pontos' : `${partida.pontos} pt${partida.pontos === 1 ? '' : 's'}`
  return (
    <li className="flex gap-3 rounded-2xl border border-border bg-surface p-3">
      <Miniatura jogo={partida.jogo} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2"><strong className="truncate text-sm text-primary">{nomeDoJogo(partida.jogo)}</strong><span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${cor}`}>{resultado}</span></div>
        <p className="mt-1 text-xs text-secondary">{new Date(partida.terminou_em).toLocaleDateString('pt-BR')}</p>
        <p className="mt-1 text-xs text-secondary">{pontos} · {partida.jogadores} jogador{partida.jogadores === 1 ? '' : 'es'}</p>
      </div>
    </li>
  )
}

export default function HistoricoTela({ onBack }) {
  const [aba, setAba] = useState('partidas')
  const [pagina, setPagina] = useState(0)
  const [dados, setDados] = useState({ partidas: [], total: 0 })
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [resumo, setResumo] = useState({ dados: null, erro: '', tentativa: 0 })
  const [mostrarAjuda, setMostrarAjuda] = useState(false)

  useEffect(() => {
    let cancelado = false
    setCarregando(true)
    setErro('')
    carregarHistorico(pagina)
      .then((valor) => { if (!cancelado) setDados(valor) })
      .catch((e) => { if (!cancelado) setErro(ErroHistorico(e)) })
      .finally(() => { if (!cancelado) setCarregando(false) })
    return () => { cancelado = true }
  }, [pagina])

  useEffect(() => {
    let cancelado = false
    setResumo((atual) => ({ ...atual, dados: null, erro: '' }))
    carregarResumoPorJogo()
      .then((valor) => { if (!cancelado) setResumo((atual) => ({ ...atual, dados: valor, erro: '' })) })
      .catch((e) => { if (!cancelado) setResumo((atual) => ({ ...atual, dados: null, erro: ErroHistorico(e) })) })
    return () => { cancelado = true }
  }, [resumo.tentativa])

  const repetirResumo = () => setResumo((atual) => ({ ...atual, tentativa: atual.tentativa + 1 }))
  const totalPaginas = Math.max(1, Math.ceil(dados.total / 20))
  const resumoProps = { dados: resumo.dados, erro: resumo.erro, repetir: repetirResumo }

  return (
    <main className="min-h-[100dvh] px-5 py-8">
      <div className="mx-auto w-full max-w-md lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center">
          <button onClick={onBack} aria-label="Voltar" className="grid h-11 w-11 place-items-center rounded-xl border border-border bg-surface text-secondary"><ArrowLeft className="h-5 w-5" /></button>
          <img src={LOGO} alt="Jogo do Rolê" className="justify-self-center h-14 w-auto" />
        </header>
        <h1 className="mt-5 font-display text-3xl font-extrabold text-primary">Histórico</h1>
        <div role="group" aria-label="Seções do histórico" className="mt-5 flex border-b border-purple">
          {Object.entries(ABAS).map(([chave, nome]) => (
            <button key={chave} aria-pressed={aba === chave} onClick={() => setAba(chave)} className={`flex-1 rounded-t-xl px-2 py-3 text-sm font-bold ${aba === chave ? 'bg-lime text-canvas' : 'text-secondary'}`}>{nome}</button>
          ))}
        </div>

        {aba === 'numeros' && <Estatisticas {...resumoProps} />}
        {aba === 'ranking' && <Ranking />}
        {aba === 'partidas' && (<>
          <Resumo {...resumoProps} />
          <div className="mt-6 flex items-start gap-2">
            <h2 className="text-base font-semibold text-primary">Partidas online concluídas</h2>
            <button type="button" aria-label="Sobre as partidas online" aria-expanded={mostrarAjuda} onClick={() => setMostrarAjuda((valor) => !valor)} className="grid h-11 w-11 place-items-center rounded-full text-purple"><CircleHelp className="h-5 w-5" /></button>
          </div>
          {mostrarAjuda && <div className="mt-2 rounded-xl border border-border bg-surface p-3 text-xs leading-relaxed text-secondary"><p>Só entram partidas online em sala que foram até o fim. O resultado vem do servidor do jogo. Jogos elegíveis: Efeito Manada, The Mind, P.D.F, Respostas sem Perguntas, HINT, Palpite, Impostor, Mímica, Tabu, Jogo da Nota, Quem Sou Eu, Papelitos e Resistência.</p><p className="mt-2">O ranking tem contagem própria (começou depois, até 30 partidas por dia), então pode não bater com este resumo.</p></div>}

          {carregando && <p className="mt-8 text-sm text-secondary">Carregando...</p>}
          {erro && <p className="mt-8 rounded-xl border border-border bg-surface p-4 text-sm text-secondary" role="alert">{erro}</p>}
          {!carregando && !erro && dados.partidas.length === 0 && <p className="mt-8 text-sm text-secondary">Você ainda não terminou uma partida online.</p>}
          {!carregando && !erro && dados.partidas.length > 0 && <ul className="mt-4 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 xl:grid-cols-3">{dados.partidas.map((partida) => <LinhaPartida key={partida.id} partida={partida} />)}</ul>}
          {!erro && dados.total > 20 && <nav aria-label="Páginas do histórico" className="mt-6 flex items-center justify-between"><button disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} className="text-sm text-secondary disabled:opacity-30">Anterior</button><span className="text-xs text-muted">Página {pagina + 1} de {totalPaginas}</span><button disabled={pagina + 1 >= totalPaginas} onClick={() => setPagina((p) => p + 1)} className="text-sm text-secondary disabled:opacity-30">Próxima</button></nav>}
        </>)}
      </div>
    </main>
  )
}
