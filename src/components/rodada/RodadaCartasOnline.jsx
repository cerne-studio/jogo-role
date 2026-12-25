// Mímica e Tabu online: cada um no seu celular. A carta vem de rodada_carta (só quem pode ver tem linha);
// o estado público da sala nunca carrega a palavra em jogo. Regras em db/037_mimica_tabu.sql.
import RodadaSala, { BotaoProxima, Moldura, Placar, Rotulo, useConfigSala, useMinhaCarta } from './RodadaSala.jsx'
import { Botao, Chip, Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'

const REGRAS = {
  mimica: {
    tempos: [30, 60, 90, 120],
    padrao: 60,
    texto: 'Na sua vez a palavra aparece só no seu celular. Faça a mímica sem falar e toque em quem acertou: +1 pra você e +1 pra quem acertou.',
  },
  tabu: {
    tempos: [60, 90, 120, 180],
    padrao: 90,
    texto: 'Quem descreve não pode dizer as palavras proibidas. Um adivinha, um fiscaliza. Acertou: +1 pros dois. Falou proibida: -1 pra quem descreve e pra quem adivinha.',
  },
}

// ------------------------------------------------------------------ lobby
function Config({ jogo, categorias, salaId, est, souHost }) {
  const regras = REGRAS[jogo]
  const { cfg, mudar, travado, erro } = useConfigSala(salaId, est, { tempo: regras.padrao, rodadas: 2, categorias }, souHost)
  function alternar(categoria) {
    const tem = cfg.categorias.includes(categoria)
    if (tem && cfg.categorias.length === 1) return
    mudar({ categorias: tem ? cfg.categorias.filter((c) => c !== categoria) : [...cfg.categorias, categoria] })
  }
  return (
    <div className="mt-6">
      <Rotulo>Tempo por vez</Rotulo>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {regras.tempos.map((s) => (
          <Chip key={s} ativo={cfg.tempo === s} disabled={travado} onClick={() => mudar({ tempo: s })}>
            {s}s
          </Chip>
        ))}
      </div>
      <Rotulo className="mt-6">Vezes de cada um</Rotulo>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[1, 2, 3, 5].map((n) => (
          <Chip key={n} ativo={cfg.rodadas === n} disabled={travado} onClick={() => mudar({ rodadas: n })}>
            {n}
          </Chip>
        ))}
      </div>
      <Rotulo className="mt-6">Categorias</Rotulo>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {categorias.map((c) => (
          <Chip key={c} ativo={cfg.categorias.includes(c)} disabled={travado} onClick={() => alternar(c)}>
            {c}
          </Chip>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">{regras.texto} 3 a 20 jogadores.</p>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </div>
  )
}

// ------------------------------------------------------------------ carta secreta
function Carta({ carta }) {
  if (!carta) return <p className="mt-5 text-sm text-muted">Carregando a carta...</p>
  return (
    <div className="mt-4 rounded-2xl border border-border-strong bg-elevated p-5 text-center">
      <h2 className="break-words text-3xl font-bold tracking-tight">{carta.palavra}</h2>
      {carta.proibidas && (
        <>
          <p className="mt-4 text-xs font-medium uppercase tracking-widest text-danger">Não pode falar</p>
          <ul className="mt-2 flex flex-col gap-1">
            {carta.proibidas.map((p) => (
              <li key={p} className="text-base font-semibold text-secondary">{p}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

const RESULTADOS = {
  acerto: ['Acertou', 'text-success'],
  pulo: ['Pulou', 'text-muted'],
  proibida: ['Falou proibida', 'text-danger'],
  tempo: ['Tempo', 'text-muted'],
}

function Cartas({ log, jogadores, userId, limite }) {
  const itens = [...(log ?? [])].reverse().slice(0, limite)
  if (!itens.length) return null
  return (
    <ul className="mt-5 flex flex-col gap-1.5">
      {itens.map((l, i) => (
        <li key={`${l.palavra}-${i}`} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-4 py-2 text-sm">
          <span className="min-w-0 break-words font-medium">{l.palavra}</span>
          <span className={`shrink-0 text-xs ${RESULTADOS[l.res]?.[1]}`}>
            {l.res === 'acerto' && l.quem ? (l.quem === userId ? 'Você acertou' : `${nomeDe(jogadores, l.quem)} acertou`) : RESULTADOS[l.res]?.[0]}
          </span>
        </li>
      ))}
    </ul>
  )
}

// ------------------------------------------------------------------ turno (preparo e jogando)
function Turno({ jogo, salaId, est, jogadores, userId, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const souVez = est.vez === userId
  const souFiscal = est.fiscal === userId
  const souAdivinha = est.adivinha === userId
  const jogando = est.fase === 'jogando'
  const { carta, armada } = useMinhaCarta(salaId, est.n, est.carta_n, jogando && (souVez || souFiscal))
  const quem = (id) => (id === userId ? 'Você' : nomeDe(jogadores, id))
  const agir = (p_acao, p_dados = {}) =>
    rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n, p_carta_n: jogando ? carta?.carta_n : est.carta_n, p_acao, p_dados })
  const travado = ocupado || !armada

  let titulo
  let dica
  if (jogo === 'mimica') {
    titulo = souVez ? (jogando ? 'Faça a mímica!' : 'Sua vez de fazer mímica') : jogando ? 'Adivinhe!' : `Vez de ${quem(est.vez)}`
    dica = souVez
      ? jogando ? 'Sem falar e sem apontar pra coisas. Quando alguém acertar, toque no nome.' : 'Levante, fique onde todos te vejam e toque em Começar. A palavra aparece só aqui.'
      : jogando ? `Olhe para ${quem(est.vez)} e grite o palpite.` : 'Prepare-se pra adivinhar.'
  } else if (souVez) {
    titulo = jogando ? 'Descreva!' : 'Sua vez de descrever'
    dica = `${quem(est.adivinha)} adivinha e ${quem(est.fiscal)} fiscaliza.`
  } else if (souFiscal) {
    titulo = 'Você é o fiscal'
    dica = `Confira o que ${quem(est.vez)} fala. Se sair palavra proibida, toque no botão vermelho.`
  } else if (souAdivinha) {
    titulo = 'Você adivinha'
    dica = `Ouça ${quem(est.vez)} e chute em voz alta.`
  } else {
    titulo = `Vez de ${quem(est.vez)}`
    dica = `${quem(est.adivinha)} adivinha, ${quem(est.fiscal)} fiscaliza. Você só assiste desta vez.`
  }

  return (
    <Moldura onExit={onExit} est={est}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{titulo}</h1>
      <p className="mt-2 text-sm text-secondary">{dica}</p>
      <div className="mt-4">
        <Relogio restante={restante} total={jogando ? est.config?.tempo : 45} />
      </div>

      {!jogando && souVez && (
        <div className="mt-6">
          <Botao disabled={ocupado} onClick={() => agir('comecar')}>Começar</Botao>
        </div>
      )}
      {!jogando && !souVez && <p className="mt-6 text-sm text-muted">Esperando {quem(est.vez)} tocar em Começar...</p>}

      {jogando && (souVez || souFiscal) && <Carta carta={carta} />}

      {jogando && souVez && jogo === 'mimica' && (
        <>
          <Rotulo className="mt-5">Quem acertou?</Rotulo>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {jogadores
              .filter((j) => j.user_id !== userId)
              .map((j) => (
                <button
                  key={j.user_id}
                  disabled={travado}
                  onClick={() => agir('acertou', { quem: j.user_id })}
                  className="min-h-[52px] break-words rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm font-semibold disabled:opacity-40"
                >
                  {j.nome}
                </button>
              ))}
          </div>
          <div className="mt-3">
            <Botao cor="ghost" disabled={travado} onClick={() => agir('pular')}>Pular palavra</Botao>
          </div>
        </>
      )}
      {jogando && souVez && jogo === 'tabu' && (
        <div className="mt-4 flex flex-col gap-3">
          <Botao disabled={travado} onClick={() => agir('acertou')}>Acertou!</Botao>
          <Botao cor="ghost" disabled={travado} onClick={() => agir('pular')}>Pular palavra</Botao>
        </div>
      )}
      {jogando && souFiscal && (
        <div className="mt-4">
          <Botao cor="danger" disabled={travado} onClick={() => agir('proibida')}>Falou proibida (-1)</Botao>
        </div>
      )}
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      {jogando && <Cartas log={est.log} jogadores={jogadores} userId={userId} limite={3} />}
    </Moldura>
  )
}

function Resumo({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const acertos = (est.log ?? []).filter((l) => l.res === 'acerto').length
  return (
    <Moldura onExit={onExit} est={est} colunas>
      <div className="contents lg:block lg:col-start-1 lg:row-start-2">
      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        {est.vez === userId ? 'Você' : nomeDe(jogadores, est.vez)}: {acertos} acerto{acertos === 1 ? '' : 's'}
      </h1>
      <div className="mt-4">
        <Relogio restante={restante} total={12} />
      </div>
      <Cartas log={est.log} jogadores={jogadores} userId={userId} />
      </div>
      <Placar est={est} jogadores={jogadores} userId={userId} />
      {souHost && <div className="contents lg:block lg:col-start-1 lg:row-start-3"><BotaoProxima salaId={salaId} rotulo={est.n >= est.total ? 'Ver o resultado final' : 'Próxima vez já'} /></div>}
    </Moldura>
  )
}

// ------------------------------------------------------------------ jogo
export default function RodadaCartasOnline({ jogo, categorias, onBack }) {
  return (
    <RodadaSala
      jogo={jogo}
      onBack={onBack}
      config={(p) => <Config {...p} jogo={jogo} categorias={categorias} />}
      partida={(p) => <Partida {...p} jogo={jogo} />}
    />
  )
}

function Partida({ jogo, ...props }) {
  const { est } = props
  if (est.fase === 'resumo') return <Resumo {...props} />
  if (est.fase === 'preparo' || est.fase === 'jogando') return <Turno key={est.n} jogo={jogo} {...props} />
  return null
}
