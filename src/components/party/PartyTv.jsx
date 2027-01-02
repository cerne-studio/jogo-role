import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import QrCode from '../tv/QrCode.jsx'
import { novoCodigo, RedeTv } from '../kart/rede/rede.js'
import { Anfitriao } from './sessao/anfitriao.js'
import { estadoSalvavel } from './sessao/memoria.js'
import { enderecoParty } from './sessao/endereco.js'
import Placar, { CORES } from './tela/Placar.jsx'
import Final from './tela/Final.jsx'
import Ganhos from './tela/Ganhos.jsx'
import { momentoDe, restantes, saldos } from './tela/ganhos.js'
import Resultado from './tela/Resultado.jsx'
import Caminhos from './tela/Caminhos.jsx'
import { tabuleiros } from './dados/tabuleiros.js'
import { NUMEROS } from './dados/numeros.js'
import Rosto, { pedirRetratos } from './tela/Rosto.jsx'
import { legendaEvento, nomeDe, JOGOS, nomeMinigame, REGRAS } from './textos.js'
import { definirElenco } from './cena/personagens/escolha.js'
import BotaoSom from './som/BotaoSom.jsx'
import { useSom } from './som/useSom.js'
import PlacarMinigame from './minigames/PlacarMinigame.jsx'
import { dadoParou } from './cena/fisica.js'
import { ehControle, lerControles } from '../controle/gamepad.js'
import { MesaDeControles } from './controles.js'
import { classificar } from './motor/ranking.js'
import { abrirPartida, encerrarPartida, placarDe } from '../../lib/competitivo.js'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

const PartyCena = lazy(() => import('./PartyCena.jsx'))
const sair = () => window.location.assign(import.meta.env.BASE_URL)
const painel = 'rounded-2xl bg-[#0d2a3a] p-4 text-[#fff4dc]'
const Escolha = ({ rotulo, children }) => <div className="flex items-center gap-2"><span className="font-bold">{rotulo}</span>{children}</div>
const Opcao = ({ ligada, desligada, aoTocar, nome, children }) => <button type="button" aria-label={nome} aria-pressed={ligada} disabled={desligada} className={`min-w-10 rounded-lg px-4 py-2 font-bold disabled:opacity-30 ${ligada ? 'bg-[#ffc928] text-black' : 'bg-white/10'}`} onClick={aoTocar}>{children}</button>
export default function PartyTv() {
  const codigo = useRef((() => {
    try { const salvo = JSON.parse(window.localStorage.getItem('jogo-role:party:tv') || 'null'); if (estadoSalvavel(salvo)) return salvo.code } catch { /* nova sala */ }
    return novoCodigo()
  })()).current
  const anfitriao = useRef(null), rede = useRef(null), ultimaCorrida = useRef(null), aoQuadro = useRef(null), aoQuadroMapa = useRef(null)
  const [, atualizar] = useState(0), elenco = JSON.stringify(anfitriao.current ? Object.entries(anfitriao.current.assentosPublicos()).map(([id, s]) => [id, s.personagem]) : [])
  useLayoutEffect(() => definirElenco(Object.fromEntries(JSON.parse(elenco))), [elenco])
  const [aviso, setAviso] = useState('')
  const mesa = useRef(null)
  mesa.current ??= new MesaDeControles()
  const [controles, setControles] = useState(0)
  const som = useSom(anfitriao)
  useEffect(pedirRetratos, [])
  useEffect(() => {
    let cancelar = false, liberar
    const iniciar = () => {
      if (cancelar) return undefined
      const abrir = () => {
        if (cancelar) return undefined
        const host = anfitriao.current = new Anfitriao({
          code: codigo, storage: window.localStorage,
          ritmo: true, minigame: true,
          transport: { enviar: (id, m) => (ehControle(id) ? mesa.current.receber(id, m) : rede.current?.enviar(id, m)), fechar: () => rede.current?.fechar() },
        })
        rede.current = new RedeTv(codigo, {
          aoEntrar: (id, dados) => host.aoEntrar(id, dados), aoSair: id => host.aoSair(id), aoSumir: (id, sumiu) => host.aoSumir(id, sumiu), aoMensagem: (id, m) => host.aoMensagem(id, m), aoLigar: () => {}, aoEntrada: () => {},
        }, { prefixo: 'party', webrtc: true }) // direto pelo Wi-Fi; sem isso, 8 celulares passam do limite de mensagens do Supabase
        atualizar(x => x + 1)
        return new Promise(resolve => { liberar = resolve })
      }
      if (navigator.locks?.request) return navigator.locks.request('jogo-role:party:tv', { ifAvailable: true }, lock => {
        if (cancelar) return undefined
        if (!lock) { setAviso('Outra aba já está hospedando esta sala.'); return undefined }
        return abrir()
      })
      setAviso('Este navegador não impede duas TVs abertas.')
      return abrir()
    }
    const timer = setTimeout(iniciar, 0)
    let anterior = performance.now()
    const intervalo = setInterval(() => { anfitriao.current?.tique(); atualizar(x => x + 1) }, 500)
    const corrida = setInterval(() => {
      const agora = performance.now(), dt = Math.min(250, agora - anterior); anterior = agora
      const host = anfitriao.current, atual = host?.corrida
      // A sessão apaga a corrida ao terminar; guardamos o placar para mostrar na TV.
      if (host?.avancarMinigame(dt) && atual) ultimaCorrida.current = { jogo: atual.jogo, scores: { ...atual.scores }, placar: Object.fromEntries(atual.participantes.map(id => [id, atual.placar?.(id) ?? atual.scores[id]])), resultado: atual.resultado(atual.decisao), dados: atual.decisao.dados, ate: host.clock() + 6000 }
      atualizar(x => x + 1)
    }, 1000 / 30)
    // Controles de videogame ligados neste computador (ver controles.js).
    let quadroControles, menusAntes = '', ligados = 0
    const lerPads = () => {
      quadroControles = requestAnimationFrame(lerPads)
      const host = anfitriao.current
      if (!host) return
      const pads = lerControles()
      if (mesa.current.passo(host, pads) === 'jogarDeNovo') { ultimaCorrida.current = null; host.novoJogo(host.rodadas) }
      if (pads.length !== ligados) { ligados = pads.length; setControles(pads.length) }
      const menus = JSON.stringify(mesa.current.menus().map(m => [m.id, m.cursor, m.opcoes.length]))
      if (menus !== menusAntes) { menusAntes = menus; atualizar(x => x + 1) }
    }
    quadroControles = requestAnimationFrame(lerPads)
    return () => { cancelar = true; cancelAnimationFrame(quadroControles); clearTimeout(timer); clearInterval(intervalo); clearInterval(corrida); rede.current?.fechar(); liberar?.() }
  }, [codigo])
  const host = anfitriao.current
  // competitivo: abre quando a partida começa e encerra no fim (controles de videogame não têm conta)
  const emPartida = !!host && host.fase !== 'lobby', terminou = emPartida && host.estado.fase === 'fim', numero = host?.partida
  const chaveComp = `jogo-role:party:competitivo:${codigo}:${numero}`
  useEffect(() => {
    if (!emPartida || terminou) return
    let vivo = true
    const guardado = sessionStorage.getItem(chaveComp)
    ;(guardado ? Promise.resolve(guardado) : abrirPartida('party')).then((id) => {
      if (!vivo || !id || !anfitriao.current) return
      sessionStorage.setItem(chaveComp, id)
      anfitriao.current.competitivo = id
      anfitriao.current.transmitir()
    })
    return () => { vivo = false }
  }, [emPartida, numero, terminou, chaveComp])
  useEffect(() => {
    const h = anfitriao.current
    if (!terminou || !h?.competitivo) return
    const linhas = classificar(h.estado).filter((l) => h.seats[l.jogador]?.owner)
    encerrarPartida(h.competitivo, placarDe(linhas.map((l) => h.seats[l.jogador].owner), linhas.filter((l) => l.posicao === 1).map((l) => h.seats[l.jogador].owner)))
    h.competitivo = null
    sessionStorage.removeItem(chaveComp)
  }, [terminou, numero])
  const endereco = enderecoParty({ location, base: import.meta.env.BASE_URL, host: import.meta.env.VITE_PARTY_HOST, dev: import.meta.env.DEV })
  const url = `${endereco.url}${codigo}`
  if (!host) return <main className="min-h-[100dvh] bg-[#101014] p-8 text-white">Abrindo a sala…{aviso && <p className="mt-3 text-[#ffc928]">{aviso}</p>}</main>

  const lobby = host.fase === 'lobby'
  // Enquanto a apresentação roda, mostra o estado anterior para não estragar a surpresa.
  const estado = host.estadoExibido()
  const assentos = host.assentosPublicos()
  const { decorrido, quadro, passados } = momentoDe(host)
  const dado = quadro && ['dado', 'passo'].includes(quadro.tipo) ? [...passados].reverse().find(q => q.tipo === 'dado') : null // cópia invertida: TVs antigas não têm findLast
  const rolando = !!dado && !dadoParou(dado, decorrido) // o número só aparece quando o dado 3D para
  const decisao = !lobby && !quadro ? estado.decisao : null
  const corrida = decisao?.tipo === 'minigame' && host.corrida?.id === decisao.id ? host.corrida : null
  const arena = !!corrida && corrida.jogo !== 'caranguejo' // minigame com personagem: a tela é dele
  const ultima = ultimaCorrida.current
  const resultado = !lobby && !corrida && ultima && host.clock() < ultima.ate && !passados.some(q => q.tipo === 'dado') ? ultima : null // o dado nunca rola escondido
  const caminhos = decisao?.tipo === 'caminho'
  const vez = decisao?.jogador || quadro?.jogador || null
  const revelando = passados.some(q => q.tipo === 'bonus' || q.tipo === 'fim')
  const acabou = !lobby && estado.fase === 'fim'

  const novaPartida = rodadas => {
    ultimaCorrida.current = null
    host.novoJogo(rodadas); atualizar(x => x + 1)
  }
  const configurar = ajuste => { host.configurar(ajuste); atualizar(x => x + 1) }
  const donos = Object.values(host.seats).filter(s => s.owner).length, gente = estado.ordem.length

  return <main className="fixed inset-0 overflow-hidden bg-[#101014] text-white">
    {!acabou && <div className="absolute inset-0"><Suspense fallback={<p className="p-8">Montando o tabuleiro…</p>}><PartyCena anfitriaoRef={anfitriao} aoQuadro={aoQuadro} aoQuadroMapa={aoQuadroMapa} /></Suspense></div>}

    {!lobby && !acabou && !revelando && !arena && <div className="absolute left-3 top-3 z-10"><Placar estado={estado} assentos={assentos} vez={vez} saldos={saldos(estado, passados, decorrido)} /></div>}
    {caminhos && <Caminhos key={decisao.id} estado={estado} decisao={decisao} assentos={assentos} aoQuadro={aoQuadroMapa} />}
    {!lobby && !acabou && !revelando && <Ganhos aoQuadro={aoQuadro} quadro={quadro} restam={!caminhos && restantes(estado, passados, quadro, decorrido)} assentos={assentos} />}

    <BotaoSom {...som} className="absolute right-3 top-14 z-20" />
    <details className="absolute right-3 top-3 z-30 text-right text-sm">
      <summary className="cursor-pointer rounded-lg bg-[#0d2a3a] px-3 py-2 text-[#fff4dc]">Menu da sala {codigo}</summary>
      <div className={`${painel} mt-2 max-h-[80dvh] overflow-auto text-left`}>
        {Object.entries(assentos).map(([id, s]) => <p key={id} className="mb-1">{nomeDe(id, assentos)}: {s.controle}{s.presente ? ' (conectado)' : ''} <button type="button" className="ml-2 underline" onClick={() => { host.liberar(id); atualizar(x => x + 1) }}>Liberar</button></p>)}
        {!lobby && <p className="mt-3"><button type="button" className="mr-3 underline" onClick={() => novaPartida(7)}>Nova partida (7)</button><button type="button" className="underline" onClick={() => novaPartida(10)}>Nova partida (10)</button></p>}
        <button type="button" className="mt-3 underline" onClick={() => { host.encerrar(); sair() }}>Fechar sala</button>
      </div>
    </details>

    {aviso && <p className="absolute left-1/2 top-2 z-30 -translate-x-1/2 rounded bg-[#0d2a3a] text-[#fff4dc] px-3 py-1 text-[#ffc928]">{aviso}</p>}

    {lobby && <div className="absolute inset-0 z-10 flex items-center justify-center overflow-auto p-4"><section className={`${painel} max-w-5xl text-center`}>
      <h1 className="text-4xl font-black">Brasil Party</h1>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
        <QrCode texto={url} tamanho={220} />
        <div className="text-left">
          <p>Aponte a câmera do celular para entrar.</p>
          <p className="mt-1 break-all text-sm text-white/70">{url}</p>
          {endereco.aviso && <p className="mt-2 max-w-sm text-sm text-[#ffc928]">{endereco.aviso}</p>}
          <p className="mt-1">Código: <b className="text-4xl tracking-widest">{codigo}</b></p>
          <ul className={`mt-3 grid gap-x-5 gap-y-3 ${gente > 4 ? 'grid-cols-4' : 'grid-cols-2'}`}>{Object.keys(assentos).map(id => <li key={id} className="flex items-center gap-2">
            <Rosto id={id} nome={nomeDe(id, assentos)} />
            <span className="leading-tight"><b className="block">{nomeDe(id, assentos)}</b><span className={`text-sm ${assentos[id].presente ? 'text-[#ffc928]' : 'opacity-70'}`}>{assentos[id].presente ? 'na sala' : 'esperando'}</span></span>
          </li>)}</ul>
        </div>
      </div>
      <ul className="mt-4 space-y-1 text-white/80">{REGRAS.map(r => <li key={r}>{r}</li>)}</ul>
      <BotaoComoJogar id="party" className="mt-3 rounded-full bg-white/15 px-5 py-2 font-bold" />
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        <Escolha rotulo="Mapa">{Object.values(tabuleiros).map(t => <Opcao key={t.id} ligada={host.tabuleiroId === t.id} aoTocar={() => configurar({ tabuleiroId: t.id })}>{t.nome}</Opcao>)}</Escolha>
        <Escolha rotulo="Jogadores">
          <Opcao desligada={gente <= Math.max(NUMEROS.minJogadores, donos)} aoTocar={() => configurar({ vagas: gente - 1 })} nome="Menos jogadores">−</Opcao>
          <b className="w-8 text-center text-2xl tabular-nums">{gente}</b>
          <Opcao desligada={gente >= NUMEROS.maxJogadores} aoTocar={() => configurar({ vagas: gente + 1 })} nome="Mais jogadores">+</Opcao>
        </Escolha>
        <Escolha rotulo="Rodadas">{[7, 10].map(n => <Opcao key={n} ligada={host.rodadas === n} aoTocar={() => configurar({ rodadas: n })}>{n}</Opcao>)}</Escolha>
      </div>
      <p className="mt-3 rounded-xl bg-white/10 px-4 py-2 text-sm">{controles
        ? <><b className="text-[#ffc928]">{controles} {controles > 1 ? 'controles ligados' : 'controle ligado'}.</b> ✕ entra · ◀ ▶ troca o personagem · ○ sai · OPTIONS começa. Nos minigames: analógico anda e ✕ usa o botão.</>
        : 'Controle de PS5? Ligue neste computador por cabo ou Bluetooth e aperte um botão dele. Não precisa de celular.'}</p>
      <p className="mt-2 text-sm text-white/70">Quem não entrar pelo celular ou controle vira bot. Dá para jogar com até {NUMEROS.maxJogadores} pessoas.</p>
      <div className="mt-3 flex justify-center">
        <button type="button" className="rounded-lg bg-[#ffc928] px-8 py-3 text-xl font-black text-black" onClick={() => { host.iniciar(host.rodadas); atualizar(x => x + 1) }}>Iniciar</button>
      </div>
    </section></div>}

    {arena && <PlacarMinigame corrida={corrida} assentos={assentos} />}

    {!lobby && !acabou && !revelando && mesa.current.menus().map(m => <section key={m.id} className={`${painel} absolute right-3 top-1/2 z-20 w-80 -translate-y-1/2 text-left`} style={{ borderLeft: `8px solid ${CORES[m.assento]}` }}>
      <p className="font-bold" style={{ color: CORES[m.assento] }}>{nomeDe(m.assento, assentos)}, sua vez</p>
      <h2 className="text-xl font-black">{m.titulo}</h2>
      <ul className="mt-2 max-h-[45dvh] space-y-1 overflow-auto">{m.opcoes.map((o, i) => <li key={o.id} ref={i === m.cursor ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined} className={`rounded-lg px-3 py-2 font-bold ${i === m.cursor ? 'bg-[#ffc928] text-black' : 'bg-white/10'}`}>{o.rotulo}</li>)}</ul>
      <p className="mt-2 text-xs text-white/70">▲ ▼ escolhe · ✕ confirma</p>
    </section>)}

    {!lobby && !acabou && !revelando && <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center gap-3 px-4 text-center">
      {resultado && <Resultado ultima={resultado} assentos={assentos} />}
      {corrida && !arena && <section className={`${painel} w-full max-w-2xl`}>
        <h2 className="text-2xl font-black">{nomeMinigame(corrida.decisao.dados, corrida.jogo)}</h2>
        <p className="text-white/80">{JOGOS.caranguejo.regra}</p>
        {corrida.fase === 'contagem' && <p className="text-7xl font-black text-[#ffc928]">{Math.max(1, Math.ceil((3000 - corrida.tempo) / 1000))}</p>}
        {corrida.participantes.map(id => <div key={id} className="mt-2 flex items-center gap-3">
          <span className="w-32 truncate text-left">{nomeDe(id, assentos)}{corrida.decisao.dados.times ? ` (time ${corrida.timeDo(id) + 1})` : ''}</span>
          <span className="h-3 flex-1 overflow-hidden rounded-full bg-white/15"><span className="block h-full" style={{ width: `${100 * corrida.scores[id] / corrida.distancia}%`, background: CORES[id] }} /></span>
        </div>)}
      </section>}
      {quadro && <p role="status" className={`rounded-2xl bg-[#0d2a3a] text-[#fff4dc] font-bold ${['moedas', 'trofeuComprado'].includes(quadro.tipo) ? 'px-4 py-2 text-xl' : 'px-6 py-3 text-3xl'}`}>{rolando ? `${nomeDe(quadro.jogador, assentos)} jogou o dado…` : legendaEvento(quadro, assentos)}</p>}
      {decisao && !corrida && !caminhos && decisao.jogador && <p className="rounded-2xl bg-[#0d2a3a] text-[#fff4dc] px-6 py-3 text-2xl font-bold">Vez de <span style={{ color: CORES[decisao.jogador] }}>{nomeDe(decisao.jogador, assentos)}</span></p>}
    </div>}

    {!lobby && (revelando || acabou) && <Final estado={host.estado} assentos={assentos} completo={acabou}
      revelados={passados.filter(q => q.tipo === 'bonus')}
      aoJogarDeNovo={() => novaPartida(host.rodadas)} />}

    {!lobby && !acabou && host.pausada && <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60"><section className={`${painel} text-center`}>
      <p className="text-2xl font-bold">Pausada: sem jogadores conectados ou a TV foi retomada.</p>
      <button type="button" className="mt-3 rounded-lg bg-[#ffc928] px-6 py-3 font-black text-black" onClick={() => { host.continuarComBots(); atualizar(x => x + 1) }}>Continuar com bots</button>
    </section></div>}
  </main>
}
