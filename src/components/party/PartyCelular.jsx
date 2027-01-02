import { useEffect, useRef, useState } from 'react'
import { RedeControle } from '../kart/rede/rede.js'
import { inscrever } from '../../lib/competitivo.js'
import { Celular } from './sessao/celular.js'
import { CORES, CORES_ROTA } from './cena/layout.js'
import { tabuleiros } from './dados/tabuleiros.js'
import { ateTrofeu, rotas } from './motor/rotas.js'
import {
  BONUS, ITENS, JOGOS, REGRAS, bonusDe, listaNomes, moedas, nomeDe, nomeItem, nomeMinigame,
  rankingDe, resumoDaRota, rodadasAteTrofeu, rotuloOpcao, tituloDecisao, trofeus,
} from './textos.js'
import { IconeItem, Moeda, Trofeu } from './tela/icones.jsx'
import Controle from './minigames/Controle.jsx'
import { ELENCO } from './cena/personagens/elenco.js'

const sair = () => window.location.assign(import.meta.env.BASE_URL)
const BOTAO = 'block w-full touch-manipulation select-none break-words rounded-2xl px-4 py-5 text-xl font-black disabled:opacity-40'
const CLARO = `${BOTAO} bg-white text-black`
const ESCURO = `${BOTAO} bg-white/15 text-white`
const SEM_GESTOS = { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }

export default function PartyCelular({ codigo, identificador }) {
  const celular = useRef(null), rede = useRef(null)
  if (!celular.current) celular.current = new Celular({ storage: window.localStorage, id: identificador })
  const phone = celular.current
  const [rascunho, setRascunho] = useState(phone.nome), [conectado, setConectado] = useState(!!phone.nome), [, atualizar] = useState(0)
  useEffect(() => {
    let cancelar = false, religou = 0
    const timer = setTimeout(() => {
      if (cancelar || !conectado || !phone.nome) return
      rede.current = new RedeControle(codigo, phone.id, { nome: phone.nome, sessao: phone.sessao }, { aoMensagem: m => { phone.receber(m); atualizar(x => x + 1) } }, { prefixo: 'party', webrtc: true })
      phone.transport = { enviar: m => rede.current?.enviar(m) }
      phone.entrar(codigo, phone.nome)
    }, 0)
    const intervalo = setInterval(() => {
      phone.tique()
      // conexão direta que morreu calada: refaz (e enquanto isso volta pelo broadcast)
      if (phone.procurando && rede.current && Date.now() - religou > 6000) { religou = Date.now(); rede.current.reconectar() }
      atualizar(x => x + 1) }, 500)
    return () => { cancelar = true; clearTimeout(timer); clearInterval(intervalo); rede.current?.fechar() }
  }, [codigo, conectado, phone])
  useTelaAcesa(conectado)
  const partidaComp = phone.estado?.competitivo
  useEffect(() => { if (partidaComp) inscrever(partidaComp, phone.id, phone.nome) }, [partidaComp, phone])

  if (!conectado) return <Entrada codigo={codigo} nome={rascunho} aoMudar={setRascunho} aoEntrar={() => {
    if (!rascunho.trim()) return
    phone.nome = rascunho.trim(); phone.salvar(); setConectado(true)
  }} />

  const estado = phone.estado, jogo = estado?.jogo, assentos = estado?.assentos, eu = estado?.eu
  const procurando = phone.procurando && <p role="status" className="mb-3 rounded-xl bg-red-500/30 p-3 font-bold">Procurando a TV…</p>

  if (phone.encerrada) return <Tela><Aviso titulo="A sala foi encerrada." /></Tela>
  if (phone.erro) return <Tela><Aviso titulo="Não deu para entrar" texto={phone.erro} /></Tela>
  if (!jogo) return <Tela>{procurando}<Aviso titulo={estado?.pausada ? 'A TV saiu da sala.' : 'Procurando a TV…'} texto={`Sala ${codigo}. Deixe a TV aberta.`} /></Tela>
  if (estado.fase === 'lobby') return <Tela>
    {procurando}
    <Aviso titulo={`Olá, ${phone.nome}! Você entrou.`} texto="Aguarde a TV começar a partida." cor={CORES[eu]} />
    <Personagens assentos={assentos} eu={eu} aoEscolher={id => rede.current?.enviar({ t: 'personagem', id })} />
    <ul className="mt-6 space-y-2 text-white/80">{REGRAS.map(regra => <li key={regra}>{regra}</li>)}</ul>
  </Tela>

  const status = <MeuStatus jogo={jogo} assentos={assentos} eu={eu} />
  if (estado.fase === 'fim') return <Tela>{procurando}<FimDeJogo jogo={jogo} assentos={assentos} eu={eu} /></Tela>
  if (estado.pausada) return <Tela>{procurando}{status}<Aviso titulo="Partida pausada" texto="Olhe para a TV." /></Tela>

  const mini = estado.minigame
  if (mini?.participo && mini.jogo !== 'caranguejo') {
    return <Controle key={mini.nonce} mini={mini} dados={jogo.decisao?.dados} assentos={assentos} eu={eu} cor={CORES[eu]} procurando={procurando} aoComandar={(dir, apertou) => phone.comandar(dir, apertou)} />
  }
  if (mini?.participo) {
    return <Corrida mini={mini} dados={jogo.decisao?.dados} assentos={assentos} eu={eu} procurando={procurando} aoTocar={lado => phone.toque(lado)} />
  }

  const decisao = estado.decisao
  if (decisao) {
    // Lê direto do celular: dois toques podem chegar antes de a tela redesenhar.
    const pendente = () => {
      const i = phone.ultimaIntencao
      return !!i && i.partida === estado.partida && i.decisaoId === decisao.id
    }
    const escolher = opcao => {
      if (pendente()) return
      phone.escolher(opcao); atualizar(x => x + 1)
    }
    return <Tela>
      {procurando}{status}
      <Decisao key={`${estado.partida}:${decisao.id}`} decisao={decisao} assentos={assentos} jogadores={jogo.jogadores} jogo={jogo} enviando={pendente()} aoEscolher={escolher} />
    </Tela>
  }

  const vez = jogo.decisao?.jogador
  const titulo = jogo.decisao?.tipo === 'minigame' ? nomeMinigame(jogo.decisao.dados, mini?.jogo) : vez ? (vez === eu ? 'Sua vez já vem' : `Vez de ${nomeDe(vez, assentos)}`) : 'Aguarde'
  return <Tela>{procurando}{status}<Aviso titulo={titulo} texto="Olhe para a TV." /></Tela>
}

// Mantém a tela do celular ligada; o navegador solta a trava quando a aba some.
function useTelaAcesa(ativo) {
  useEffect(() => {
    if (!ativo) return
    let trava = null, pedindo = false, saiu = false
    const pedir = async () => {
      if (pedindo || document.visibilityState !== 'visible' || (trava && !trava.released)) return
      pedindo = true
      try {
        const nova = await navigator.wakeLock?.request('screen')
        if (saiu) nova?.release().catch(() => {})
        else trava = nova
      } catch { /* sem suporte ou bateria fraca: segue sem */ }
      pedindo = false
    }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { saiu = true; document.removeEventListener('visibilitychange', pedir); trava?.release().catch(() => {}) }
  }, [ativo])
}

function Tela({ children }) {
  return <main className="min-h-[100dvh] break-words bg-[#101014] p-4 text-white"><div className="mx-auto max-w-md">
    {children}
    <button type="button" className="mt-8 p-2 text-white/60 underline" onClick={sair}>Sair</button>
  </div></main>
}

function Entrada({ codigo, nome, aoMudar, aoEntrar }) {
  return <Tela>
    <h1 className="text-2xl font-black">Entrar na sala {codigo}</h1>
    <form onSubmit={e => { e.preventDefault(); aoEntrar() }}>
      <label className="mt-6 block">Seu nome
        <input className="mt-2 block w-full rounded-xl bg-white/10 p-4 text-xl" value={nome} maxLength={24} onChange={e => aoMudar(e.target.value)} autoFocus />
      </label>
      <button className={`${BOTAO} mt-4 bg-amber-300 text-black`} disabled={!nome.trim()}>Entrar</button>
    </form>
  </Tela>
}

function Aviso({ titulo, texto, cor }) {
  return <section className="mt-4 rounded-2xl bg-white/10 p-5 text-center" style={cor ? { borderTop: `8px solid ${cor}` } : undefined}>
    <h2 className="text-2xl font-black">{titulo}</h2>
    {texto && <p className="mt-2 text-lg text-white/80">{texto}</p>}
  </section>
}

// O retrato aparece na TV assim que a pessoa toca; aqui vão só nome e jeito, para o celular não baixar o 3D.
function Personagens({ assentos, eu, aoEscolher }) {
  const dono = Object.fromEntries(Object.entries(assentos).filter(([, s]) => s.presente).map(([id, s]) => [s.personagem, id]))
  return <section className="mt-6">
    <h2 className="text-xl font-black text-amber-300">Escolha seu personagem</h2>
    <p className="text-white/80">Olhe na TV como ele é.</p>
    <ul className="mt-3 grid grid-cols-2 gap-2">{ELENCO.map(p => {
      const meu = dono[p.id] === eu, ocupado = dono[p.id] && !meu
      return <li key={p.id}><button type="button" aria-pressed={meu} disabled={!!ocupado} onClick={() => aoEscolher(p.id)} className="h-full w-full touch-manipulation rounded-2xl bg-white/10 p-3 text-left disabled:opacity-40" style={meu ? { background: CORES[eu], color: '#0d2a3a' } : undefined}>
        <b className="block text-lg leading-tight">{p.nome}</b><span className="block text-sm">{ocupado ? `Já é de ${nomeDe(dono[p.id], assentos)}` : p.papel}</span>
      </button></li>
    })}</ul>
  </section>
}

function MeuStatus({ jogo, assentos, eu }) {
  const j = jogo.jogadores[eu]
  if (!j) return null
  const mapa = tabuleiros[jogo.tabuleiroId], falta = mapa && jogo.trofeuCasa && ateTrofeu(mapa, j.casa, jogo.trofeuCasa)
  return <header className="rounded-2xl bg-white/10 p-4" style={{ borderLeft: `8px solid ${CORES[eu]}` }}>
    <p className="font-bold" style={{ color: CORES[eu] }}>{nomeDe(eu, assentos)}</p>
    <p className="mt-1 flex flex-wrap items-center gap-x-5 text-2xl font-black tabular-nums">
      <span className="inline-flex items-center gap-2"><Trofeu />{trofeus(j.trofeus + j.trofeusBonus)}</span>
      <span className="inline-flex items-center gap-2"><Moeda />{moedas(j.moedas)}</span>
    </p>
    {falta && <p className="mt-1 font-bold text-amber-200">Troféu a {rodadasAteTrofeu(falta)}</p>}
    <p className="mt-1 text-white/80">Itens: {j.itens.length ? j.itens.map(nomeItem).join(', ') : 'nenhum'}</p>
    {j.guardaSol && <p className="flex items-center gap-2 text-white/80"><IconeItem id="guardaSol" />Guarda-sol aberto</p>}
  </header>
}

function Decisao({ decisao, assentos, jogadores, jogo, enviando, aoEscolher }) {
  const [rival, setRival] = useState(null)
  const rotulo = opcao => rotuloOpcao(decisao, opcao, { assentos, jogadores })
  const botao = (opcao, texto, classe = CLARO, detalhe) => <button type="button" key={opcao.id} className={classe} disabled={enviando} onClick={() => aoEscolher(opcao.id)}>
    {texto}
    {detalhe && <span className="mt-1 block text-sm font-normal">{detalhe}</span>}
  </button>

  let opcoes
  if (decisao.tipo === 'duelo') {
    const rivais = [...new Set(decisao.opcoes.filter(o => o.rival).map(o => o.rival))]
    const desistir = decisao.opcoes.find(o => o.id === 'sair')
    opcoes = rival ? <>
      <p className="text-lg">Quanto apostar contra {nomeDe(rival, assentos)}?</p>
      {decisao.opcoes.filter(o => o.rival === rival).map(o => botao(o, `Apostar ${moedas(o.aposta)}`))}
      <button type="button" className={ESCURO} disabled={enviando} onClick={() => setRival(null)}>Voltar</button>
    </> : <>
      {rivais.map(id => <button type="button" key={id} className={CLARO} disabled={enviando} onClick={() => setRival(id)}>Desafiar {nomeDe(id, assentos)}</button>)}
      {desistir && botao(desistir, rotulo(desistir), ESCURO)}
    </>
  } else if (decisao.tipo === 'caminho') {
    // mesma letra e mesma cor das setas da TV
    opcoes = rotas(tabuleiros[jogo.tabuleiroId], jogadores[decisao.jogador].casa, jogo.trofeuCasa, decisao.opcoes.map(o => o.id)).map((r, i) => <button type="button" key={r.id} disabled={enviando} onClick={() => aoEscolher(r.id)}
      className="flex w-full touch-manipulation select-none items-center gap-4 rounded-2xl px-4 py-4 text-left text-white disabled:opacity-40" style={{ background: CORES_ROTA[i] }}>
      <b aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-3xl font-black" style={{ color: CORES_ROTA[i] }}>{r.letra}</b>
      <span className="min-w-0"><b className="block text-xl font-black leading-tight">{r.nome}</b>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-bold"><span className="inline-flex items-center gap-1"><Trofeu />{rodadasAteTrofeu(r)}</span>{r.melhor && <span className="rounded-full bg-white px-2 text-sm text-black">mais perto</span>}</span>
        <span className="block text-sm">{resumoDaRota(r)}</span></span>
    </button>)
  } else {
    opcoes = decisao.opcoes.map(o => botao(o, rotulo(o), o.id === 'sair' || o.id === 'seguir' ? ESCURO : CLARO, decisao.tipo === 'loja' ? ITENS[o.id]?.descricao : null))
  }
  return <section className="mt-4 space-y-3">
    <h2 className="text-2xl font-black text-amber-300">{tituloDecisao(decisao)}</h2>
    {enviando && <p role="status" className="rounded-xl bg-amber-300 p-3 text-center font-bold text-black">Enviando… olhe para a TV</p>}
    {opcoes}
  </section>
}

function Corrida({ mini, dados, assentos, eu, procurando, aoTocar }) {
  const parceiros = (dados?.times?.[mini.time] || []).filter(id => id !== eu)
  const lado = (valor, texto) => <button type="button" disabled={mini.fase !== 'correndo'} className="min-h-0 touch-none rounded-3xl bg-amber-300 text-3xl font-black text-black active:bg-white disabled:opacity-40"
    onPointerDown={e => { e.preventDefault(); aoTocar(valor) }}>{texto}</button>
  return <main className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#101014] p-3 text-white" style={SEM_GESTOS} onContextMenu={e => e.preventDefault()}>
    {procurando}
    <h1 className="text-xl font-black">{nomeMinigame(dados, mini.jogo)}</h1>
    <p className="mt-1 font-bold text-amber-300">{mini.fase === 'contagem' ? 'Prepare-se! Comece quando a TV mandar.' : 'Valendo! Olhe para a TV.'}</p>
    <p className="mt-1 text-sm text-white/80">{JOGOS.caranguejo.regra}</p>
    {parceiros.length > 0 && <p className="mt-1 text-sm">Seu time: você e {listaNomes(parceiros, assentos)}</p>}
    <div className="mt-3 grid flex-1 grid-cols-2 gap-3">
      {lado('e', 'Esquerda')}
      {lado('d', 'Direita')}
    </div>
  </main>
}

// Disco com a inicial: o retrato 3D fica só na TV, para o celular não baixar o three.
function Inicial({ id, assentos }) {
  return <b aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-[#0d2a3a]" style={{ background: CORES[id] }}>{nomeDe(id, assentos).slice(0, 1)}</b>
}

function FimDeJogo({ jogo, assentos, eu }) {
  const ranking = rankingDe(jogo), minha = ranking.find(l => l.jogador === eu)
  const campeoes = ranking.filter(l => l.posicao === 1).map(l => l.jogador)
  const meusBonus = bonusDe(jogo).filter(b => b.vencedores.includes(eu))
  const venci = campeoes.includes(eu)
  return <section className="mb-4">
    <h2 className="text-4xl font-black leading-tight text-[#ffc928]">{venci ? (campeoes.length > 1 ? 'Você venceu, mas dividiu o topo' : 'Você venceu!') : minha ? `Você ficou em ${minha.posicao}º` : 'Fim de jogo'}</h2>
    {!venci && <p className="mt-1 text-xl font-bold">{listaNomes(campeoes, assentos)} {campeoes.length > 1 ? 'venceram' : 'venceu'}.</p>}
    <ol className="mt-5">{ranking.map(l => <li key={l.jogador} className={`flex items-center gap-3 px-3 py-3 ${l.jogador === eu ? 'rounded-2xl bg-white/15' : ''}`}>
      <b className="w-8 text-2xl tabular-nums">{l.posicao}º</b>
      <Inicial id={l.jogador} assentos={assentos} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-lg">{nomeDe(l.jogador, assentos)}</b>
        <span className="inline-flex items-center gap-1.5 tabular-nums text-white/80"><Moeda titulo="Moedas" />{l.moedas}</span>
      </span>
      <b className="inline-flex items-center gap-1.5 text-3xl tabular-nums"><Trofeu titulo="Troféus" />{l.trofeus}</b>
    </li>)}</ol>
    {meusBonus.length > 0 && <>
      <h3 className="mt-6 text-xl font-black">{meusBonus.length > 1 ? 'Seus troféus bônus' : 'Seu troféu bônus'}</h3>
      <ul className="mt-2 space-y-2">{meusBonus.map(b => <li key={b.categoria} className="flex items-start gap-3">
        <span className="pt-0.5 text-2xl"><Trofeu /></span>
        <span><b className="block text-lg leading-tight">{BONUS[b.categoria].nome}</b><span className="text-white/80">{BONUS[b.categoria].porque(b.valor)}</span></span>
      </li>)}</ul>
    </>}
    <p className="mt-6 text-white/80">Para jogar de novo, use o botão na TV.</p>
  </section>
}
