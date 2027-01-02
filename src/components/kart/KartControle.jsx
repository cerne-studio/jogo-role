import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Gamepad2, RotateCcw, Settings2, Smartphone, X } from 'lucide-react'
import { temSupabase } from '../../lib/supabase.js'
import { inscrever } from '../../lib/competitivo.js'
import { corTexto, KARTS, PILOTOS } from './dados/garagem.js'
import { ITENS } from './motor/itens.js'
import { BOTOES, RedeControle } from './rede/rede.js'
import { curvaVolante, detectorSacudida, ladoDeitado, pedirPermissao, pontoNoControle, rolagem } from './rede/inclinacao.js'
import Configurar from './tela/Configurar.jsx'
import IconeItem, { corItem } from './tela/IconeItem.jsx'
import { retratoKart, retratoPiloto } from './tela/imagens.js'
import { Som } from './tela/som.js'
import { manterAcesa } from './telaAcesa.js'

const CorridaConvidado = lazy(() => import('./tela/CorridaConvidado.jsx'))

const CHAVE = 'jogo-role:kart:controle'
export const lerAjustes = () => ler()
export const gravarAjustes = (x) => gravar(x)
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) ?? {} } catch { return {} } }
const gravar = (x) => { try { localStorage.setItem(CHAVE, JSON.stringify({ ...ler(), ...x })) } catch { /* não lembra */ } }
function meuId() {
  const teste = new URLSearchParams(window.location.search).get('id') // abas de teste no mesmo navegador
  if (teste) return teste.slice(0, 24)
  const s = ler()
  if (s.id) return s.id
  const id = `c${Math.random().toString(36).slice(2, 11)}`
  gravar({ id })
  return id
}

export default function KartControle({ codigo, onSair }) {
  const salvo = useRef(ler()).current
  const [nome, setNome] = useState(salvo.nome ?? '')
  const [dentro, setDentro] = useState(false)
  const [estado, setEstado] = useState(null)
  const [erro, setErro] = useState('')
  const [direto, setDireto] = useState(false)
  const [modo, setModo] = useState(salvo.modo ?? 'inclinar')
  const [auto, setAuto] = useState(salvo.auto ?? false)
  const [sens, setSens] = useState(salvo.sens ?? 1)
  const [ajustes, setAjustes] = useState(false)
  const rede = useRef(null)
  const som = useRef(null)
  const entradaRef = useRef({ v: 0, b: 0, n: 0 })
  const receptorRef = useRef(null)

  useEffect(() => { if (estado?.competitivo) inscrever(estado.competitivo, meuId(), nome.trim()) }, [estado?.competitivo]) // eslint-disable-line react-hooks/exhaustive-deps

  const entrar = (e) => {
    e.preventDefault()
    if (!nome.trim()) return
    // Tudo que o iPhone só aceita dentro do gesto vem antes de qualquer await.
    som.current ??= new Som(); som.current.ligar()
    // sem await antes da tela cheia: iPhone só libera sensor e tela cheia dentro do toque
    pedirPermissao().then((temSensor) => { if (!temSensor && modo === 'inclinar') setModo('joystick') })
    // sem await: em alguns navegadores essa promessa nunca responde e prenderia a entrada
    document.documentElement.requestFullscreen?.().then(() => window.screen.orientation?.lock?.('landscape')).catch(() => { /* iPhone não tem; a tela gira por CSS */ })
    gravar({ nome: nome.trim() })
    setErro('')
    setDentro(true)
  }

  useEffect(() => {
    if (!dentro) return undefined
    const s = ler()
    const r = (rede.current = new RedeControle(codigo, meuId(), { nome: nome.trim(), piloto: s.piloto, kart: s.kart }, {
      aoDireto: setDireto,
      aoMensagem: (m) => {
        if (m.t === 'estado' || m.t === 'corrida') r.online = m.t === 'corrida' || !!m.online
        if (m.visao === 'geral') r.configurarRitmo(8, 8)
        if (m.t === 'estado') { setEstado((anterior) => ({ ...(anterior ?? {}), ...m })); if (m.online) import('./tela/CorridaConvidado.jsx') }
        else if (m.t === 'corrida') setEstado((anterior) => ({ ...(anterior ?? {}), online: true, tela: 'carregando', k: m.k, args: m.args, argsK: m.k, visao: m.visao }))
        else if (m.t === 'f') receptorRef.current?.(m)
        else if (m.t === 'cheio') { setErro(m.motivo); setDentro(false) }
        else if (m.t === 'fim') { setErro('A sala foi encerrada.'); setEstado(null); setDentro(false) }
        else if (m.t === 'treme') navigator.vibrate?.({ golpe: [90, 40, 90], eliminado: 400, batida: 40, choque: 160, turbo: 30, caixa: 20, congelou: [60, 30, 60, 30, 60], grudou: [40, 40, 120], roubado: 120, mato: [15, 15, 15], manobra: [25, 25, 60] }[m.f] ?? 30)
      },
    }))
    const fecha = () => r.enviar({ t: 'tchau' })
    window.addEventListener('pagehide', fecha)
    return () => { window.removeEventListener('pagehide', fecha); r.fechar(); rede.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dentro, codigo])

  useEffect(() => {
    if (!dentro || !estado?.online || !estado.k || estado.argsK === estado.k) return undefined
    const pedir = () => rede.current?.enviar({ t: 'quero', k: estado.k })
    pedir()
    const t = setInterval(pedir, 1000)
    return () => clearInterval(t)
  }, [dentro, estado?.online, estado?.k, estado?.argsK])

  const [meuItem, setMeuItem] = useState(null)
  useEffect(() => setMeuItem(null), [estado?.k])
  useEffect(() => (dentro ? manterAcesa() : undefined), [dentro])
  useEffect(() => () => { som.current?.destruir(); som.current = null }, [])

  const mudar = (campo, set) => (v) => { set(v); gravar({ [campo]: v }) }

  if (!dentro) {
    return (
      <form onSubmit={entrar} className="flex min-h-[100dvh] flex-col justify-center bg-[#0d0f18] px-7 text-white">
        <h1 className="text-5xl font-black italic leading-none" style={{ textShadow: '0 4px 0 #ff2f6d' }}>NITRO<br /><span className="text-[#ffd23a]">RUMBLE</span></h1>
        <p className="mt-3 text-white/70">Sala {codigo}. Entre na corrida por este celular.</p>
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={12} placeholder="Seu nome" aria-label="Seu nome" className="mt-6 rounded-2xl bg-white/10 px-5 py-4 text-lg font-bold outline-none placeholder:text-white/40 focus:ring-2 focus:ring-[#ffd23a]" />
        {erro && <p className="mt-3 text-sm font-semibold text-[#ff8a96]">{erro}</p>}
        {!temSupabase && <p className="mt-3 text-sm text-[#ff8a96]">Conexão não configurada neste site.</p>}
        <button type="submit" disabled={!nome.trim()} className="mt-4 rounded-2xl bg-[#ffd23a] py-4 text-xl font-black text-black disabled:opacity-40">Entrar</button>
        <button type="button" onClick={onSair} className="mt-3 py-3 text-sm text-white/60">Voltar</button>
      </form>
    )
  }
  if (!estado) return <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#0d0f18] text-white"><div className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-[#ffd23a]" /><p className="text-white/70">Procurando a sala…</p><button type="button" onClick={() => setDentro(false)} className="py-2 text-sm text-white/60">Cancelar</button></div>

  const painel = ajustes && <Ajustes {...{ modo, auto, sens }} setModo={mudar('modo', setModo)} setAuto={mudar('auto', setAuto)} setSens={mudar('sens', setSens)} direto={direto} onFechar={() => setAjustes(false)} />
  if (estado.tela === 'corrida' || estado.tela === 'carregando') {
    const pronto = () => rede.current?.enviar({ t: 'pronto', k: estado.k })
    return <Deitado solto={estado.tela === 'carregando' || !estado.hud || estado.hud.fase === 'largada'}>{(tela) => <>{estado.online && estado.args && estado.argsK === estado.k && <Suspense fallback={null}><CorridaConvidado args={estado.args} k={estado.k} meuId={meuId()} rede={rede} som={som.current} estado={estado} entradaRef={entradaRef} receptorRef={receptorRef} onPronto={pronto} onItem={setMeuItem} onPausar={() => { setDentro(false); onSair() }} /></Suspense>}<Volante estado={estado.online && meuItem && estado.hud ? { ...estado, hud: { ...estado.hud, ...meuItem } } : estado} {...{ rede, modo, auto, sens, tela, entradaRef }} onAjustes={() => setAjustes(true)} />{painel}</>}</Deitado>
  }
  return <><Garagem estado={estado} rede={rede} onAjustes={() => setAjustes(true)} onSair={() => { setDentro(false); onSair() }} />{painel}</>
}

const lerTela = () => ({ w: window.innerWidth, h: window.innerHeight, ang: ((window.screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360 })

// O controle fica sempre deitado, do lado em que o celular estava na largada. Se o aparelho girar a tela no meio
// de uma curva, o giro é desfeito aqui por CSS: pra quem está segurando, nada sai do lugar.
export function Deitado({ solto, ligado = true, children }) {
  const [t, setT] = useState(lerTela)
  const [base, setBase] = useState(() => { const q = lerTela(); return ladoDeitado(q.ang, q.w > q.h) })
  const S = useRef({ nasceu: performance.now() }).current
  S.solto = solto
  const detectar = useCallback(() => { const q = lerTela(); setBase((b) => ladoDeitado(q.ang, q.w > q.h, S.beta, S.gama, b)) }, [S])
  useEffect(() => {
    if (!ligado) return undefined
    S.nasceu = performance.now()
    setT(lerTela()); detectar()
    let depois
    // quem entra com a corrida andando tem 1,5 s pra acertar o lado
    const conferir = () => { if (S.solto || performance.now() - S.nasceu < 1500) detectar() }
    const mudou = () => { setT(lerTela()); conferir(); clearTimeout(depois); depois = setTimeout(() => { setT(lerTela()); conferir() }, 250) }
    const sensor = (e) => { S.beta = e.beta; S.gama = e.gamma; conferir() }
    window.addEventListener('resize', mudou)
    window.addEventListener('orientationchange', mudou)
    window.addEventListener('deviceorientation', sensor)
    return () => { clearTimeout(depois); window.removeEventListener('resize', mudou); window.removeEventListener('orientationchange', mudou); window.removeEventListener('deviceorientation', sensor) }
  }, [S, detectar, ligado])
  useEffect(() => {
    if (solto || !ligado) return undefined
    // onde o navegador deixa, trava também o lado exato: assim ele nem tenta girar
    const o = window.screen.orientation
    const travar = (tipo) => { try { o?.lock?.(tipo)?.catch(() => {}) } catch { /* sem suporte */ } }
    if (o?.type?.startsWith('landscape')) travar(o.type)
    return () => travar('landscape')
  }, [solto, ligado])
  const giro = (base - t.ang + 360) % 360
  const vira = giro % 180 !== 0
  // desligado: mesmo <div>, sem giro, para o canvas de dentro não ser recriado
  if (!ligado) return <div className="absolute inset-0">{children({ giro: 0, base, detectar })}</div>
  return <div className="fixed left-1/2 top-1/2 overflow-hidden bg-[#0d0f18] text-white" style={{ width: vira ? t.h : t.w, height: vira ? t.w : t.h, transform: `translate(-50%, -50%) rotate(${giro}deg)` }}>{children({ giro, base, detectar })}</div>
}

function Bt({ b, cor, ativos, children, tam }) {
  const on = ativos & b
  return <div data-b={b} role="button" className={`flex select-none flex-col items-center justify-center rounded-full text-center font-black uppercase leading-none transition-transform ${on ? 'scale-90 brightness-125' : ''}`} style={{ width: tam, height: tam, background: cor, boxShadow: on ? 'none' : '0 6px 0 rgba(0,0,0,.4)' }}>{children}</div>
}

export function Volante({ rede, estado, modo, auto, sens, tela, onAjustes, entradaRef }) {
  const area = useRef(null), marcador = useRef(null), bola = useRef(null)
  const S = useRef({ toques: new Map(), b: 0, v: 0, sacode: 0, centro: 0, graus: 0 }).current
  const [ativos, setAtivos] = useState(0)
  const { eu, hud } = estado
  const cfg = useRef()
  cfg.current = { modo, auto, sens, tela }

  // sensor
  useEffect(() => {
    if (modo !== 'inclinar') return undefined
    const o = (e) => {
      if (e.beta === null) return
      S.graus = rolagem(e.beta, e.gamma, cfg.current.tela.base)
      S.temSensor = true
    }
    window.addEventListener('deviceorientation', o)
    return () => window.removeEventListener('deviceorientation', o)
  }, [modo, S])
  useEffect(() => {
    // sacudir = manobra no ar
    const sacudiu = detectorSacudida()
    const m = (e) => { if (sacudiu(e)) S.sacode = performance.now() + 200 }
    window.addEventListener('devicemotion', m)
    return () => window.removeEventListener('devicemotion', m)
  }, [S])

  // envio contínuo
  useEffect(() => {
    const f = () => {
      const c = cfg.current
      const v = c.modo === 'inclinar' ? curvaVolante(S.graus - S.centro, c.sens) : S.v
      let b = S.b
      if (c.auto && !(b & (BOTOES.freio | BOTOES.acel))) b |= BOTOES.acel | BOTOES.auto
      if (S.sacode > performance.now()) b |= BOTOES.sacode
      const n = rede.current?.entrada(v, b)
      if (entradaRef) entradaRef.current = { v: Math.round(v * 100), b, n }
      if (marcador.current) marcador.current.style.transform = `translateX(${v * 100}%)`
      if (bola.current) bola.current.style.transform = `translateX(${v * 52}px)`
    }
    S.mandar = f
    const id = setInterval(f, 25)
    return () => clearInterval(id)
  }, [S, rede])

  // Toques lidos por geometria: um dedo entre dois botões aperta os dois (dá pra acelerar e derrapar com o mesmo polegar).
  // Tudo em coordenadas do controle, que não mudam se a página girar com o dedo apertado.
  const noControle = (x, y) => pontoNoControle(x, y, cfg.current.tela.giro, window.innerWidth, window.innerHeight)
  const ler = useCallback(() => {
    let b = 0, v = 0
    const alvos = [...area.current.querySelectorAll('[data-b]')].map((el) => { const r = el.getBoundingClientRect(); return { b: +el.dataset.b, ...noControle(r.x + r.width / 2, r.y + r.height / 2), r: Math.max(r.width, r.height) / 2 + 16 } })
    for (const q of S.toques.values()) {
      if (q.joy) { v = Math.max(-1, Math.min(1, (q.x - q.x0) / 52)); v = Math.abs(v) < 0.08 ? 0 : v; continue }
      for (const a of alvos) if (Math.hypot(q.x - a.x, q.y - a.y) < a.r) b |= a.b
    }
    S.v = v
    if (b !== S.b) { if (b & ~S.b) navigator.vibrate?.(8); S.b = b; setAtivos(b); S.mandar?.() }
  }, [S])
  const toque = (e) => {
    if (e.target.closest('[data-livre]')) return
    if (e.type === 'pointerdown') {
      const joy = !!e.target.closest('[data-joy]')
      const p = noControle(e.clientX, e.clientY)
      S.toques.set(e.pointerId, { ...p, x0: p.x, joy })
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* dedo já saiu */ }
    } else if (e.type === 'pointermove') { const q = S.toques.get(e.pointerId); if (!q) return; Object.assign(q, noControle(e.clientX, e.clientY)) }
    else S.toques.delete(e.pointerId)
    ler()
  }
  const item = hud?.item
  const parado = hud?.fora || hud?.chegou
  const joy = modo === 'joystick'

  return (
    <div ref={area} onPointerDown={toque} onPointerMove={toque} onPointerUp={toque} onPointerCancel={toque} onContextMenu={(e) => e.preventDefault()} className="absolute inset-0 touch-none select-none" style={{ background: `radial-gradient(ellipse at 50% 120%, ${eu.cor}88, transparent 65%)` }}>
      <div className={`absolute inset-x-0 flex flex-col items-center ${estado.online ? 'top-20' : 'top-3'}`}>
        {!estado.online && <p className="text-5xl font-black italic leading-none">{hud ? `${hud.pos}º` : '…'}</p>}
        {!joy && <div className="mt-3 h-2.5 w-40 overflow-hidden rounded-full bg-white/15"><div ref={marcador} className="mx-auto h-full w-6 rounded-full bg-[#ffd23a]" style={{ marginLeft: 'calc(50% - 12px)' }} /></div>}
        <div data-livre className="mt-3 flex max-w-[17rem] flex-wrap justify-center gap-2">
          <button type="button" onClick={onAjustes} aria-label="Ajustes" className="rounded-full bg-white/15 p-3"><Settings2 className="h-5 w-5" /></button>
          {!joy && <button type="button" onClick={() => { tela.detectar(); S.centro = Math.max(-20, Math.min(20, S.graus)); navigator.vibrate?.(20) }} className="flex items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-bold"><RotateCcw className="h-4 w-4" /> Centralizar</button>}
          {estado.lider && hud?.podePular && <button type="button" onClick={() => rede.current?.enviar({ t: 'pular' })} className="rounded-full bg-white px-4 text-sm font-black text-black">Acelerar o fim</button>}
        </div>
        {parado && <p className="mt-6 text-lg font-bold">{hud.fora ? (estado.online ? 'Você foi eliminado. Assista daqui.' : 'Você foi eliminado. Assista na TV.') : (estado.online ? 'Corrida encerrada!' : 'Chegou! Espera a galera.')}</p>}
      </div>

      {joy ? (
        <div data-joy className="absolute bottom-0 left-0 top-0 flex w-[42%] items-center justify-center">
          <div className="pointer-events-none flex h-24 w-52 items-center justify-center rounded-full bg-white/10"><div ref={bola} className="h-20 w-20 rounded-full bg-white/85" /></div>
        </div>
      ) : (
        <>
          <div className="absolute bottom-8 left-12"><Bt ativos={ativos} b={BOTOES.pulo} cor="#2f8bff" tam={138}><span className="text-xl">Pulo</span><span className="mt-1 text-xs opacity-85">segura = drift</span></Bt></div>
          <div className="absolute left-14 top-7"><BtItem ativos={ativos} item={item} hud={hud} tam={108} /></div>
        </>
      )}
      <div className="absolute bottom-8 right-12"><Bt ativos={ativos} b={BOTOES.acel} cor="#27c96b" tam={joy ? 128 : 146}><span className="text-lg">Acelera</span>{auto && <span className="mt-1 text-xs opacity-85">automático</span>}</Bt></div>
      {joy && <div className="absolute bottom-11 right-[186px]"><Bt ativos={ativos} b={BOTOES.pulo} cor="#2f8bff" tam={108}><span className="text-lg">Pulo</span><span className="mt-1 text-[10px] opacity-85">drift</span></Bt></div>}
      {joy && <div className="absolute bottom-[148px] right-[146px]"><BtItem ativos={ativos} item={item} hud={hud} tam={92} /></div>}
      <div className="absolute right-14 top-7"><Bt ativos={ativos} b={BOTOES.freio} cor="#e2364a" tam={joy ? 84 : 98}><span className="text-sm">Freio</span><span className="mt-1 text-[10px] opacity-85">segura = ré</span></Bt></div>
    </div>
  )
}
function BtItem({ ativos, item, hud, tam }) {
  return (
    <Bt ativos={ativos} b={BOTOES.item} cor={item ? '#ffffff' : 'rgba(255,255,255,.14)'} tam={tam}>
      {hud?.roleta ? <IconeItem sorteando className="h-16 w-16" /> : item ? <><IconeItem id={item} className="h-14 w-14" /><span className="mt-1 text-[11px]" style={{ color: corItem(item) }}>{ITENS[item].nome}{hud.usos > 1 ? ` ${hud.usos}` : ''}</span></> : <span className="text-sm text-white/60">Item</span>}
    </Bt>
  )
}

export function Ajustes({ modo, setModo, auto, setAuto, sens, setSens, direto, onFechar }) {
  const op = (ativo) => `flex-1 rounded-xl px-3 py-3 text-sm font-bold ${ativo ? 'bg-[#ffd23a] text-black' : 'bg-white/10 text-white'}`
  return (
    <div data-livre className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-black/80 p-4 text-white" style={{ position: 'absolute' }} onPointerDown={(e) => e.stopPropagation()}>
      <div className="w-full max-w-md rounded-3xl bg-[#1a1e30] p-5">
        <div className="flex items-center justify-between"><h2 className="text-xl font-black">Controle</h2><button type="button" onClick={onFechar} aria-label="Fechar" className="rounded-full bg-white/10 p-2.5"><X className="h-5 w-5" /></button></div>
        <p className="mb-1.5 mt-3 text-sm text-white/65">Como você vira</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => { setModo('inclinar'); pedirPermissao() }} className={op(modo === 'inclinar')}><Smartphone className="mr-1.5 inline h-4 w-4 rotate-90" />Inclinar o celular</button>
          <button type="button" onClick={() => setModo('joystick')} className={op(modo === 'joystick')}><Gamepad2 className="mr-1.5 inline h-4 w-4" />Joystick na tela</button>
        </div>
        {modo === 'inclinar' && <><p className="mb-1.5 mt-3 text-sm text-white/65">Sensibilidade</p><div className="flex gap-2">{[[0.75, 'Baixa'], [1, 'Normal'], [1.4, 'Alta']].map(([v, n]) => <button key={v} type="button" onClick={() => setSens(v)} className={op(sens === v)}>{n}</button>)}</div></>}
        <p className="mb-1.5 mt-3 text-sm text-white/65">Acelerador</p>
        <div className="flex gap-2"><button type="button" onClick={() => setAuto(false)} className={op(!auto)}>No botão</button><button type="button" onClick={() => setAuto(true)} className={op(auto)}>Automático</button></div>
        {direto != null && <p className="mt-3 text-xs text-white/50">{direto ? 'Conectado direto pelo Wi-Fi.' : 'Conectado pela internet: no mesmo Wi-Fi o comando responde mais rápido.'}</p>}
      </div>
    </div>
  )
}

export function Garagem({ estado, rede, onAjustes, onSair }) {
  const { eu, ocupados, lider, config, tela } = estado
  const [aba, setAba] = useState('garagem')
  const enviar = (m) => rede.current?.enviar(m)
  const perfil = (x) => { gravar(x); enviar({ t: 'perfil', piloto: eu.piloto, kart: eu.kart, ...x }) }
  const kart = KARTS.find((k) => k.id === eu.kart)
  const principal = 'w-full rounded-2xl bg-[#ffd23a] py-4 text-xl font-black text-black'
  return (
    <div className="min-h-[100dvh] bg-[#0d0f18] px-5 pb-28 pt-5 text-white">
      <div className="flex items-center justify-between">
        <span className="rounded-full px-4 py-1.5 font-black" style={{ background: eu.cor, color: corTexto(eu.cor) }}>{eu.nome}</span>
        <div className="flex gap-2">
          <button type="button" onClick={onAjustes} className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold"><Settings2 className="h-4 w-4" /> Controle</button>
          <button type="button" onClick={onSair} aria-label="Sair da sala" className="rounded-full bg-white/10 p-2.5"><X className="h-5 w-5" /></button>
        </div>
      </div>

      {tela === 'resultado' && (
        <div className="mt-16 text-center">
          <p className="text-8xl font-black italic">{estado.lugar}º</p>
          {estado.copa && <p className="mt-3 text-lg font-bold text-[#ffd23a]">{estado.pontos} pontos · {estado.geral}º no geral</p>}
          {lider ? <button type="button" onClick={() => enviar({ t: 'avancar' })} className={`mt-10 ${principal}`}>Continuar</button> : <p className="mt-10 text-white/60">Esperando o líder da sala continuar.</p>}
        </div>
      )}
      {tela === 'podio' && (
        <div className="mt-24 text-center"><p className="text-3xl font-black italic">{estado.online && estado.visao !== 'geral' ? 'Corrida encerrada!' : 'Olha o pódio na TV!'}</p>{lider && <button type="button" onClick={() => enviar({ t: 'avancar' })} className={`mt-10 ${principal}`}>Jogar de novo</button>}</div>
      )}

      {tela === 'sala' && (
        <>
          {lider && <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-white/5 p-1">{[['garagem', 'Meu kart'], ['corrida', 'Corrida']].map(([id, n]) => <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)} className={`rounded-xl py-2.5 text-sm font-bold ${aba === id ? 'bg-white text-black' : 'text-white/70'}`}>{n}</button>)}</div>}
          {lider && aba === 'corrida' ? <div className="mt-5"><Configurar config={config} onMudar={(c) => enviar({ t: 'config', config: c })} /></div> : (
            <>
              <p className="mb-2 mt-5 text-sm font-bold text-white/65">Piloto</p>
              <div className="grid grid-cols-4 gap-2">
                {PILOTOS.map((p) => {
                  const uso = ocupados.includes(p.id)
                  return <button key={p.id} type="button" disabled={uso} aria-pressed={eu.piloto === p.id} onClick={() => perfil({ piloto: p.id })} className={`rounded-2xl pb-1.5 pt-1 ${eu.piloto === p.id ? 'bg-white text-black' : 'bg-white/10'} ${uso ? 'opacity-25' : ''}`}><img src={retratoPiloto(p.id)} alt="" className="mx-auto h-16 object-contain" /><span className="text-xs font-bold">{p.nome}</span></button>
                })}
              </div>
              <p className="mb-2 mt-5 text-sm font-bold text-white/65">Kart</p>
              <div className="grid grid-cols-3 gap-2">{KARTS.map((k) => <button key={k.id} type="button" aria-pressed={eu.kart === k.id} onClick={() => perfil({ kart: k.id })} className={`rounded-2xl p-1.5 ${eu.kart === k.id ? 'bg-white text-black' : 'bg-white/10'}`}><img src={retratoKart(k.id)} alt="" className="mx-auto h-16 object-contain" /><span className="text-xs font-bold">{k.nome}</span></button>)}</div>
              <div className="mt-3 rounded-2xl bg-white/5 p-4">
                <p className="mb-2 text-sm font-semibold">{kart.desc}</p>
                {[['Velocidade', 'vel'], ['Aceleração', 'acel'], ['Curva', 'curva'], ['Peso', 'peso'], ['Fora da pista', 'terra']].map(([n, c]) => <div key={c} className="flex items-center gap-3 py-1 text-xs text-white/70"><span className="w-24">{n}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-[#ffd23a]" style={{ width: `${kart[c] * 20}%` }} /></span></div>)}
              </div>
            </>
          )}
          <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-[#0d0f18] via-[#0d0f18] to-transparent p-5 pt-8">{lider ? <button type="button" onClick={() => enviar({ t: 'avancar' })} className={principal}>LARGAR</button> : <p className="text-center text-white/65">O líder da sala começa a corrida.</p>}</div>
        </>
      )}
    </div>
  )
}
