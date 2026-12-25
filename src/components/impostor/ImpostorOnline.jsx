import { useEffect, useState } from 'react'
import { Eye, EyeOff, Trophy } from 'lucide-react'
import ExitButton from '../core/ExitButton.jsx'
import Confete from '../core/Confete.jsx'
import CriarOuEntrarSala from '../sala/CriarOuEntrarSala.jsx'
import SalaLobby from '../sala/SalaLobby.jsx'
import useJogadorAtual from '../sala/useJogadorAtual.js'
import useSala from '../sala/useSala.js'
import { lerSalaAtiva, limparSalaAtiva } from '../sala/salaMemoria.js'
import { sairDaSala } from '../sala/sairDaSala.js'
import { useHostAusenteSala, usePresencaSala, useRelogioSala } from '../sala/salaHooks.js'
import { BannerHost, Botao, Chip, Relogio, nomeDe, useAcaoSala } from '../sala/SalaUi.jsx'
import { CAPAS, PERSONAGENS } from '../../assets/role/index.js'
import { supabase } from '../../lib/supabase.js'
import { SeguirSemFalta } from '../rodada/RodadaSala.jsx'

const JOGO = 'impostor'
const DISCUSSOES = [60, 120, 180, 300]
const TOTAIS = [1, 3, 5, 10]

function TelaMensagem({ mensagem, onExit }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 py-10 text-center">
      <ExitButton onExit={onExit} />
      <p className="max-w-sm text-sm text-secondary lg:max-w-xl xl:max-w-2xl tela-foco">{mensagem}</p>
    </div>
  )
}

function Moldura({ children, onExit, rodada, total }) {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pb-10 pt-8 lg:max-w-3xl">
      <ExitButton onExit={onExit} />
      {rodada && (
        <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">
          Rodada {rodada} de {total}
        </p>
      )}
      {children}
    </div>
  )
}

// ------------------------------------------------------------------ lobby: configuração
function Config({ salaId, est, souHost, qtdJogadores }) {
  const cfg = est?.config ?? { impostores: 1, discussao: 120, total: 5 }
  const modo = cfg.modo ?? 'palpite'
  // Só o host descobre se o banco é antigo (ele aceita a configuração e devolve sem modo); sem modo, vale o palpite.
  const [bancoAntigo, setBancoAntigo] = useState(false)
  const modosDisponiveis = Boolean(cfg.modo) || !bancoAntigo
  const [compatibilidadeChecada, setCompatibilidadeChecada] = useState(false)
  const { ocupado, erro, rodar } = useAcaoSala()
  const maxImp = Math.max(1, Math.min(4, Math.floor((qtdJogadores - 1) / 2)))
  const mudar = async (p) => {
    const r = await rodar('rodada_config', {
      p_sala_id: salaId,
      p_config: {
        impostores: p.impostores ?? cfg.impostores,
        discussao: p.discussao ?? cfg.discussao,
        total: p.total ?? cfg.total,
        modo: p.modo ?? modo,
      },
    })
    if (r?.config) setBancoAntigo(!r.config.modo)
  }
  useEffect(() => {
    // A 043 sempre devolve modo. Se esta checagem falhar, a próxima mudança do host confere de novo.
    if (souHost && !cfg.modo && !compatibilidadeChecada) {
      setCompatibilidadeChecada(true)
      mudar({ modo: 'palpite' })
    }
  }, [souHost, cfg.modo, compatibilidadeChecada])
  return (
    <div className="mt-6">
      <p className="text-xs font-medium uppercase tracking-widest text-muted">Impostores</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((n) => (
          <Chip key={n} ativo={cfg.impostores === n} disabled={!souHost || ocupado || n > maxImp} onClick={() => mudar({ impostores: n })}>
            {n}
          </Chip>
        ))}
      </div>

      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">Modo</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[['palpite', 'Com palpite'], ['sem_palpite', 'Sem palpite'], ['secreto', 'Secreto']].map(([id, texto]) => (
          <Chip key={id} ativo={modo === id} disabled={!souHost || ocupado || (!modosDisponiveis && id !== 'palpite')} onClick={() => mudar({ modo: id })}>
            {texto}{!modosDisponiveis && id !== 'palpite' ? ' · em breve' : ''}
          </Chip>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{!modosDisponiveis ? 'Os novos modos chegam quando a atualização do servidor for aplicada.' : modo === 'secreto' ? 'Todos recebem uma palavra parecida e ninguém sabe seu papel.' : modo === 'sem_palpite' ? 'Ser pego decide a rodada.' : 'Quem for pego pode tentar adivinhar a palavra.'}</p>
      <p className="mt-2 text-xs text-muted">Com {qtdJogadores} jogador{qtdJogadores === 1 ? '' : 'es'}, no máximo {maxImp} (sempre menos que a metade).</p>

      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">Tempo de conversa</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {DISCUSSOES.map((s) => (
          <Chip key={s} ativo={cfg.discussao === s} disabled={!souHost || ocupado} onClick={() => mudar({ discussao: s })}>
            {s / 60} min
          </Chip>
        ))}
      </div>

      <p className="mt-6 text-xs font-medium uppercase tracking-widest text-muted">Rodadas</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {TOTAIS.map((t) => (
          <Chip key={t} ativo={cfg.total === t} disabled={!souHost || ocupado} onClick={() => mudar({ total: t })}>
            {t}
          </Chip>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        Cada um vê a própria palavra no celular. Conversem de viva voz (na mesma mesa ou numa chamada), depois todos votam. 3 a 12 jogadores.
      </p>
      {erro && <p className="mt-2 text-xs text-danger">{erro}</p>}
    </div>
  )
}

// papel e palavra do jogador (só ele lê a própria linha); escondido por padrão contra olhares curiosos
function useMinhaCarta(salaId, rodada) {
  const [papel, setPapel] = useState(null)
  useEffect(() => {
    let cancelado = false
    setPapel(null)
    if (!salaId || !rodada) return () => { cancelado = true }
    const buscar = () => {
      supabase
        .from('rodada_carta')
        .select('n,conteudo')
        .eq('sala_id', salaId)
        .eq('n', rodada)
        .maybeSingle()
        .then(({ data }) => {
          if (!cancelado && data?.n === rodada) setPapel(data.conteudo)
        })
    }
    buscar()
    const id = setInterval(buscar, 900)
    return () => {
      cancelado = true
      clearInterval(id)
    }
  }, [salaId, rodada])
  return papel
}

function CartaPapel({ papel, categoria, aberta, setAberta, modo = 'palpite' }) {
  if (!papel) return <p className="mt-6 text-sm text-muted">Carregando seu papel...</p>
  const secreto = modo === 'secreto'
  const imp = papel.papel === 'impostor'
  return (
    <div className="mt-5 rounded-2xl border border-border-strong bg-elevated p-6 text-center">
      {aberta ? (
        <>
          {(imp || secreto) && <img src={PERSONAGENS.impostor} alt="" className="mx-auto mb-2 h-20 w-20 object-contain" />}
          <p className={`text-xs font-medium uppercase tracking-widest ${imp && !secreto ? 'text-danger' : 'text-secondary'}`}>{secreto ? 'Sua palavra é' : imp ? 'Você é o impostor' : 'A palavra é'}</p>
          <p className="mt-2 inline-block rounded-full border border-border px-3 py-1 text-[11px] text-secondary">Categoria: {categoria}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">{papel.palavra}</h2>
          <p className="mt-3 text-sm text-secondary">
            {secreto ? 'Talvez o impostor seja você.' : imp ? 'Essa não é a palavra real. Blefe com base nela e descubra a verdadeira sem ser pego.' : 'Um de vocês não sabe essa palavra. Descubram quem, conversando.'}
          </p>
        </>
      ) : (
        <p className="py-6 text-sm text-secondary">Seu papel está escondido. Confira que ninguém está olhando e toque em “Ver meu papel”.</p>
      )}
      <button onClick={() => setAberta(!aberta)} className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-strong px-4 py-2 text-sm font-semibold text-secondary">
        {aberta ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {aberta ? 'Esconder' : 'Ver meu papel'}
      </button>
    </div>
  )
}

// ------------------------------------------------------------------ fases
function Papel({ salaId, est, naRodada, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const papel = useMinhaCarta(salaId, est.carta_n ?? est.rodada)
  const [aberta, setAberta] = useState(false)
  const pronto = (est.prontos ?? []).includes(userId)
  return (
    <Moldura onExit={onExit} rodada={est.rodada} total={est.total}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Veja seu papel</h1>
      <CartaPapel papel={papel} categoria={est.categoria} aberta={aberta} setAberta={setAberta} modo={est.modo} />
      <div className="mt-5">
        <Relogio restante={restante} total={45} />
      </div>
      <div className="mt-4">
        <Botao
          disabled={ocupado || pronto}
          onClick={() => {
            setAberta(false)
            rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n ?? est.rodada, p_carta_n: est.carta_n ?? est.rodada, p_acao: 'pronto', p_dados: {} })
          }}
        >
          {pronto ? `Entendi ✓ (${(est.prontos ?? []).length} de ${naRodada.length})` : 'Entendi, vamos jogar'}
        </Botao>
      </div>
      {souHost && <SeguirSemFalta salaId={salaId} est={est} />}
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
    </Moldura>
  )
}

function Discussao({ salaId, est, jogadores, naRodada, userId, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const papel = useMinhaCarta(salaId, est.carta_n ?? est.rodada)
  const [aberta, setAberta] = useState(false)
  const quer = est.quer_votar ?? []
  const euQuero = quer.includes(userId)
  const precisam = Math.floor(naRodada.length / 2) + 1
  return (
    <Moldura onExit={onExit} rodada={est.rodada} total={est.total}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Conversem</h1>
      <p className="mt-2 text-sm text-secondary">
        Cada um dá uma dica sobre a palavra, sem entregar demais. Quem começa: <b className="text-accent">{est.quem_comeca === userId ? 'você' : nomeDe(jogadores, est.quem_comeca)}</b>.
        {est.modo !== 'secreto' && est.qtd_impostores > 1 ? ` São ${est.qtd_impostores} impostores.` : ''}
      </p>
      <div className="mt-4">
        <Relogio restante={restante} total={est.discussao} />
      </div>
      <CartaPapel papel={papel} categoria={est.categoria} aberta={aberta} setAberta={setAberta} modo={est.modo} />
      <div className="mt-5">
        <Botao cor="ghost" disabled={ocupado || euQuero} onClick={() => rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n ?? est.rodada, p_carta_n: est.carta_n ?? est.rodada, p_acao: 'querer_votar', p_dados: {} })}>
          {euQuero ? `Pediu pra votar ✓ (${quer.length} de ${precisam})` : 'Já dá pra votar'}
        </Botao>
        <p className="mt-2 text-center text-xs text-muted">A votação abre quando {precisam} pessoas pedirem, ou quando o tempo acabar.</p>
      </div>
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
    </Moldura>
  )
}

function Votacao({ salaId, est, naRodada, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const [meusVotos, setMeusVotos] = useState([])
  const votaram = est.votaram ?? []
  const maxVotos = est.max_votos ?? 1
  function marcar(alvo) {
    if (maxVotos === 1) {
      setMeusVotos([alvo])
      enviar([alvo])
      return
    }
    setMeusVotos((anteriores) => anteriores.includes(alvo) ? anteriores.filter((id) => id !== alvo) : anteriores.length < maxVotos ? [...anteriores, alvo] : anteriores)
  }
  async function enviar(alvos) {
    const r = await rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n ?? est.rodada, p_carta_n: est.carta_n ?? est.rodada, p_acao: 'voto', p_dados: maxVotos === 1 ? { alvo: alvos[0] } : { alvos } })
    if (!r) setMeusVotos([])
  }
  return (
    <Moldura onExit={onExit} rodada={est.rodada} total={est.total}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">Quem é o impostor?</h1>
      <p className="mt-2 text-sm text-secondary">{maxVotos === 1 ? 'Voto secreto. Dá pra mudar até o tempo acabar. Em quem você acha?' : `Voto secreto. Marque de 1 a ${maxVotos} pessoas e confirme; dá pra mudar até o tempo acabar.`}</p>
      <div className="mt-4">
        <Relogio restante={restante} total={60} />
      </div>
      <ul className="mt-5 flex flex-col gap-2">
        {naRodada
          .filter((j) => j.user_id !== userId)
          .map((j) => (
            <li key={j.user_id}>
              <button
                disabled={ocupado}
                onClick={() => marcar(j.user_id)}
                className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-base font-semibold transition ${
                  meusVotos.includes(j.user_id) ? 'border-danger bg-danger/15 text-danger' : 'border-border bg-surface text-primary'
                }`}
              >
                {j.nome}
                {meusVotos.includes(j.user_id) && <span className="text-xs">seu voto</span>}
              </button>
            </li>
          ))}
      </ul>
      {maxVotos > 1 && (
        <div className="mt-4">
          <Botao disabled={ocupado || meusVotos.length === 0} onClick={() => enviar(meusVotos)}>
            Confirmar voto ({meusVotos.length} de {maxVotos})
          </Botao>
        </div>
      )}
      <p className="mt-4 text-center text-xs text-muted">
        {votaram.length} de {naRodada.length} já votaram
      </p>
      {souHost && <SeguirSemFalta salaId={salaId} est={est} />}
      {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
    </Moldura>
  )
}

function Chute({ salaId, est, jogadores, userId, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const [texto, setTexto] = useState('')
  const pegos = est.pegos ?? (est.pego ? [est.pego] : [])
  const euSouPego = pegos.includes(userId)
  // No palpite cada um já conhece o próprio papel; a tela não mostra aos outros quais pegos são impostores.
  const papel = useMinhaCarta(salaId, est.carta_n ?? est.rodada)
  const euChuto = euSouPego && papel?.papel === 'impostor'
  // O servidor não publica quem já chutou (isso denunciaria impostor), então o próprio celular lembra. `fim` só muda na próxima fase.
  const chave = `impostor:chute:${salaId}:${est.fim}`
  const [enviado, setEnviado] = useState(() => sessionStorage.getItem(chave) === '1')
  const jaChutou = enviado || erro.includes('uma vez')
  async function chutar() {
    const ok = await rodar('rodada_acao', { p_sala_id: salaId, p_n: est.n ?? est.rodada, p_carta_n: est.carta_n ?? est.rodada, p_acao: 'chute', p_dados: { texto } })
    if (!ok) return
    sessionStorage.setItem(chave, '1')
    setEnviado(true)
  }
  return (
    <Moldura onExit={onExit} rodada={est.rodada} total={est.total}>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{euSouPego ? 'Você foi pego!' : `${pegos.map((id) => nomeDe(jogadores, id)).join(', ')} ${pegos.length > 1 ? 'foram pegos!' : 'foi pego!'}`}</h1>
      <p className="mt-2 text-sm text-secondary">
        {euChuto
          ? 'Última chance: se você adivinhar a palavra do grupo, vira o jogo e os impostores vencem.'
          : euSouPego && papel
            ? 'Você é inocente, então não chuta. Quem for impostor entre os pegos está tentando adivinhar a palavra. Silêncio!'
            : 'O impostor tem uma última chance: se adivinhar a palavra do grupo, vira o jogo. Silêncio!'}
      </p>
      <div className="mt-4">
        <Relogio restante={restante} total={30} />
      </div>
      {euChuto && !jaChutou && (
        <form
          className="mt-6 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (texto.trim()) chutar()
          }}
        >
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={60}
            autoFocus
            placeholder="A palavra do grupo é..."
            aria-label="Palavra do grupo"
            className="w-full rounded-xl border border-border-strong bg-surface px-4 py-4 text-lg text-primary outline-none focus:border-accent"
          />
          <Botao tipo="submit" disabled={ocupado || !texto.trim()}>
            Chutar
          </Botao>
        </form>
      )}
      {euChuto && jaChutou && <p className="mt-6 text-center text-sm text-secondary">Palpite enviado. Aguardando o fim dos palpites...</p>}
      {erro && !jaChutou && <p className="mt-2 text-sm text-danger">{erro}</p>}
    </Moldura>
  )
}

function Resultado({ salaId, est, jogadores, userId, souHost, restante, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const r = est.resultado
  const grupo = r.vencedor === 'grupo'
  const mapa = est.placar ?? {}
  const ranking = [...jogadores].sort((a, b) => (mapa[b.user_id] ?? 0) - (mapa[a.user_id] ?? 0))
  const euGanhei = grupo !== r.impostores.includes(userId) // comemora quem está no time que venceu
  const pegos = r.pegos ?? (r.pego ? [r.pego] : [])
  const inocentes = pegos.filter((id) => !r.impostores.includes(id))
  const chutes = r.chutes ?? (r.chute ? [{ jogador: r.pego, ...r.chute }] : [])
  return (
    <Moldura onExit={onExit} rodada={est.rodada} total={est.total}>
      {euGanhei && <Confete quantidade={18} />}
      <h1 className={`mt-2 text-3xl font-bold tracking-tight ${grupo ? 'text-success' : 'text-danger'}`}>{grupo ? 'O grupo venceu!' : 'Os impostores venceram!'}</h1>
      <p className="mt-2 text-sm text-secondary">
        {pegos.length ? `${pegos.map((id) => nomeDe(jogadores, id)).join(', ')} ${pegos.length > 1 ? 'foram pegos' : 'foi pego'}.` : 'Ninguém foi pego.'}
        {inocentes.length > 0 && ` ${inocentes.map((id) => nomeDe(jogadores, id)).join(', ')} ${inocentes.length > 1 ? 'eram inocentes' : 'era inocente'}.`}
      </p>
      <div className="mt-4 rounded-2xl border border-border bg-surface p-4 text-sm">
        <p>
          A palavra era <b className="text-accent">{r.palavra_base}</b>
          <span className="text-muted"> (o impostor recebeu “{r.palavra_impostor}”)</span>
        </p>
        <p className="mt-2">
          {r.impostores.length > 1 ? 'Os impostores eram' : 'O impostor era'}{' '}
          <b className="text-danger">{r.impostores.map((id) => (id === userId ? 'você' : nomeDe(jogadores, id))).join(', ')}</b>
        </p>
      </div>

      <p className="mt-5 text-xs font-medium uppercase tracking-widest text-muted">Votos</p>
      <ul className="mt-2 flex flex-col gap-1 text-xs text-secondary">
        {r.votos.length === 0 && <li>Ninguém votou.</li>}
        {r.votos.map((v) => (
          <li key={v.votante}>
            {v.votante === userId ? 'Você' : nomeDe(jogadores, v.votante)} → {(v.alvos ?? [v.alvo]).map((id) => id === userId ? 'você' : nomeDe(jogadores, id)).join(', ')}
            {(v.alvos ?? [v.alvo]).some((id) => r.impostores.includes(id)) ? ' ✓' : ''}
          </li>
        ))}
      </ul>
      {chutes.length > 0 && <p className="mt-3 text-xs text-secondary">Palpites: {chutes.map((c) => `${nomeDe(jogadores, c.jogador)} ${c.texto ? `chutou “${c.texto}” e ${c.certo ? 'acertou' : 'errou'}` : 'não chutou'}`).join(' · ')}</p>}
      {r.escaparam?.length > 0 && <p className="mt-2 text-xs text-danger">Escaparam: {r.escaparam.map((id) => nomeDe(jogadores, id)).join(', ')}</p>}

      <p className="mt-5 text-xs font-medium uppercase tracking-widest text-muted">Placar</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {ranking.map((j, i) => (
          <li key={j.user_id} className="flex items-center justify-between rounded-lg bg-white/5 px-4 py-2 text-sm">
            <span>
              <span className="mr-2 text-muted">{i + 1}</span>
              {j.user_id === userId ? 'Você' : j.nome}
            </span>
            <span>
              {(r.pontos?.[j.user_id] ?? 0) > 0 && <span className="mr-2 text-xs text-success">+{r.pontos[j.user_id]}</span>}
              <b className="tabular-nums text-accent">{mapa[j.user_id] ?? 0}</b>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-5">
        <Relogio restante={restante} total={25} />
        {souHost && (
          <div className="mt-3">
            <Botao pequeno disabled={ocupado} onClick={() => rodar('rodada_proxima', { p_sala_id: salaId })}>
              {est.rodada >= est.total ? 'Ver o resultado final' : 'Próxima rodada já'}
            </Botao>
          </div>
        )}
        {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      </div>
    </Moldura>
  )
}

function Fim({ salaId, est, jogadores, userId, souHost, hostAusente, onExit }) {
  const { ocupado, erro, rodar } = useAcaoSala()
  const mapa = est.placar ?? {}
  const ranking = [...jogadores].sort((a, b) => (mapa[b.user_id] ?? 0) - (mapa[a.user_id] ?? 0))
  const topo = mapa[ranking[0]?.user_id] ?? 0
  const campeoes = ranking.filter((j) => (mapa[j.user_id] ?? 0) === topo)
  const euGanhei = campeoes.some((j) => j.user_id === userId) && topo > 0
  return (
    <Moldura onExit={onExit}>
      {euGanhei && <Confete />}
      <div className="mt-8 flex flex-col items-center text-center">
        <Trophy className="h-14 w-14 text-accent" />
        <p className="mt-4 text-xs font-medium uppercase tracking-widest text-muted">{campeoes.length > 1 ? 'Empate na frente' : 'Melhor do jogo'}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{campeoes.map((j) => (j.user_id === userId ? 'Você' : j.nome)).join(' e ')}</h1>
        <p className="mt-1 text-sm text-secondary">{topo} ponto{topo === 1 ? '' : 's'}</p>
        {est.aviso && <p className="mt-2 text-sm text-danger">{est.aviso}</p>}
      </div>
      <ul className="mt-8 flex flex-col gap-2">
        {ranking.map((j, i) => (
          <li key={j.user_id} className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3">
            <span className="text-sm font-medium">
              <span className="mr-3 text-muted">{i + 1}</span>
              {j.nome}
            </span>
            <b className="tabular-nums text-accent">{mapa[j.user_id] ?? 0}</b>
          </li>
        ))}
      </ul>
      <div className="mt-6">
        {souHost || hostAusente ? (
          <Botao disabled={ocupado} onClick={() => rodar('rodada_nova_partida', { p_sala_id: salaId })}>
            Nova partida (mesmo grupo)
          </Botao>
        ) : (
          <p className="text-center text-sm text-secondary">Aguardando o host começar outra partida...</p>
        )}
        {erro && <p className="mt-2 text-sm text-danger">{erro}</p>}
      </div>
    </Moldura>
  )
}

// ------------------------------------------------------------------ jogo
export default function ImpostorOnline({ onBack }) {
  const { userId, carregando, erro: erroSessao } = useJogadorAtual()
  const [salaInfo, setSalaInfo] = useState(null)
  const [reconectando, setReconectando] = useState(true)
  const [erroIniciar, setErroIniciar] = useState('')
  const [iniciando, setIniciando] = useState(false)
  const { sala, jogadores, removido } = useSala(salaInfo?.salaId)
  const salaId = salaInfo?.salaId
  const souHost = sala?.host_id === userId
  const { restante } = useRelogioSala(salaId, sala?.estado, 'rodada_avancar', sala?.status === 'em_andamento')
  usePresencaSala(salaId)
  const hostAusente = useHostAusenteSala(salaId, souHost)

  function sair() {
    if (salaId) sairDaSala(salaId)
    limparSalaAtiva(JOGO)
    onBack()
  }

  useEffect(() => {
    if (carregando || !userId) return
    const lembrada = lerSalaAtiva(JOGO)
    if (!lembrada) {
      setReconectando(false)
      return
    }
    let cancelado = false
    supabase.rpc('entrar_sala', { p_codigo: lembrada.codigo, p_nome: lembrada.nome }).then(({ data, error }) => {
      if (cancelado) return
      if (error) {
        if (!/Failed to fetch|NetworkError|fetch/i.test(error.message)) limparSalaAtiva(JOGO)
      } else if (data.jogo === JOGO) setSalaInfo({ salaId: data.sala_id, codigo: data.codigo })
      setReconectando(false)
    })
    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregando, userId])

  if (carregando || reconectando) return <TelaMensagem mensagem="Conectando..." onExit={sair} />
  if (erroSessao) return <TelaMensagem mensagem={erroSessao} onExit={sair} />
  if (!salaInfo) return <CriarOuEntrarSala capa={CAPAS.impostor} jogo={JOGO} onEntrou={setSalaInfo} onExit={sair} />
  if (removido) return <TelaMensagem mensagem="Você não está mais nessa sala (saiu ou foi removido pelo host)." onExit={sair} />
  if (!sala) return <TelaMensagem mensagem="Entrando na sala..." onExit={sair} />

  const est = sala.estado
  const banner = <BannerHost ausente={hostAusente} salaId={salaId} />

  if (sala.status === 'lobby') {
    return (
      <>
        <SalaLobby
          salaId={salaId}
          userId={userId}
          capa={CAPAS.impostor}
          codigo={salaInfo.codigo}
          jogadores={jogadores}
          souHost={souHost}
          minimo={3}
          erro={erroIniciar}
          iniciando={iniciando}
          onIniciar={async () => {
            setIniciando(true)
            setErroIniciar('')
            const { error } = await supabase.rpc('rodada_iniciar', { p_sala_id: salaId })
            setIniciando(false)
            if (error) setErroIniciar(error.message)
          }}
          onExit={sair}
        >
          <Config salaId={salaId} est={est} souHost={souHost} qtdJogadores={jogadores.length} />
        </SalaLobby>
        {banner}
      </>
    )
  }

  if (est?.fase === 'fim' || sala.status === 'finalizado') {
    return (
      <>
        <Fim salaId={salaId} est={est} jogadores={jogadores} userId={userId} souHost={souHost} hostAusente={hostAusente} onExit={sair} />
        {banner}
      </>
    )
  }
  if (!est?.fase) return <TelaMensagem mensagem="Abrindo a partida..." onExit={sair} />

  // quem está nesta rodada (ausente ou recém-chegado entra na próxima)
  const naRodada = est.participantes ? jogadores.filter((j) => est.participantes.includes(j.user_id)) : jogadores
  if (est.participantes && !est.participantes.includes(userId) && est.fase !== 'resultado') {
    return (
      <>
        <TelaMensagem mensagem="Rodada em andamento. Você entra na próxima." onExit={sair} />
        {banner}
      </>
    )
  }
  const props = { salaId, est, jogadores, naRodada, userId, souHost, restante, onExit: sair }
  return (
    <>
      {est.fase === 'papel' && <Papel {...props} />}
      {est.fase === 'discussao' && <Discussao {...props} />}
      {est.fase === 'votacao' && <Votacao {...props} />}
      {est.fase === 'chute' && <Chute {...props} />}
      {est.fase === 'resultado' && est.resultado && <Resultado {...props} souHost={souHost} />}
      {banner}
    </>
  )
}
