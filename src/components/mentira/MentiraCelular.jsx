// O celular: ou entra numa mesa pelo código, ou é ele mesmo quem comanda a partida (modo sem TV).
import { useEffect, useRef, useState } from 'react'
import QrCode from '../tv/QrCode.jsx'
import { novoCodigo, RedeControle, RedeTv } from '../kart/rede/rede.js'
import { manterAcesa } from '../kart/telaAcesa.js'
import { Mesa } from './anfitriao.js'
import { abrirPartida, encerrarPartida, inscrever, placarDe } from '../../lib/competitivo.js'
import Painel from './Painel.jsx'
import { enderecoDaMesa, sair } from './comum.js'

const guardar = (chave, valor) => { try { localStorage.setItem(chave, valor) } catch { /* sem localStorage */ } }
const ler = (chave) => { try { return localStorage.getItem(chave) } catch { return null } }

function meuId() {
  const forcado = new URLSearchParams(location.search).get('id')
  if (forcado) return forcado
  let id = ler('jogo-role:mentira:id')
  if (!id) guardar('jogo-role:mentira:id', (id = Math.random().toString(36).slice(2, 10)))
  return id
}

function Moldura({ codigo, aviso, aoSair, children }) {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-canvas px-4 py-4 text-primary">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3">
        <header className="flex items-center justify-between">
          <button type="button" className="text-secondary" onClick={aoSair}>Sair</button>
          <h1 className="font-display text-xl font-extrabold text-[#ffc933]">Mar de Mentiras</h1>
          <span className="rounded-lg bg-surface px-2 py-1 text-sm font-bold tracking-widest text-accent">{codigo}</span>
        </header>
        {aviso && <p className="rounded-xl bg-danger/15 p-3 text-center text-sm text-danger">{aviso}</p>}
        {children}
      </div>
    </main>
  )
}

function PedirNome({ codigo, onNome }) {
  const [nome, setNome] = useState(ler('jogo-role:mentira:nome') ?? '')
  return (
    <Moldura codigo={codigo} aoSair={sair}>
      <form className="mt-10 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const n = nome.trim(); if (n) { guardar('jogo-role:mentira:nome', n); onNome(n) } }}>
        <label htmlFor="nome-marujo" className="font-bold">Seu nome de marujo</label>
        <input id="nome-marujo" autoFocus maxLength={16} value={nome} onChange={(e) => setNome(e.target.value)} className="rounded-2xl bg-surface p-4 text-center text-xl" />
        <button className="rounded-2xl bg-accent p-4 font-display text-xl font-extrabold text-black disabled:opacity-35" disabled={!nome.trim()}>Sentar à mesa</button>
      </form>
    </Moldura>
  )
}

function Convidado({ codigo, nome }) {
  const rede = useRef(null)
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (msg?.partida) inscrever(msg.partida, msg.voce.id, nome) }, [msg?.partida, msg?.voce.id, nome])
  const [aviso, setAviso] = useState('')
  useEffect(() => {
    let r
    const abrir = setTimeout(() => { r = new RedeControle(codigo, meuId(), { nome }, {
      aoMensagem: (m) => {
        if (m.t === 'estado') { setMsg(m); setAviso('') }
        else if (m.t === 'recusado') { setMsg(null); setAviso(m.motivo) }
        else if (m.t === 'fim') setAviso('A mesa fechou.')
      },
    }, { prefixo: 'mentira', webrtc: true, online: true })
    rede.current = r }, 0)
    const soltar = manterAcesa()
    return () => { clearTimeout(abrir); soltar(); r?.fechar() }
  }, [codigo, nome])
  return (
    <Moldura codigo={codigo} aviso={aviso} aoSair={sair}>
      {msg ? <Painel visao={msg} eu={msg.voce.id} mao={msg.voce.mao} enviar={(m) => rede.current.enviar(m)} /> : !aviso && <p className="mt-10 text-center text-secondary">Procurando a mesa {codigo}…</p>}
    </Moldura>
  )
}

function Anfitriao({ nome }) {
  const mesa = useRef(null)
  const eu = meuId()
  const [msg, setMsg] = useState(null)
  const [codigo] = useState(() => Mesa.codigoSalvo(localStorage, eu) ?? novoCodigo())
  useEffect(() => {
    let rede
    const m = new Mesa({ codigo, storage: localStorage, competitivo: { abrir: () => abrirPartida('mentira'), encerrar: (p, ids, vencedor) => encerrarPartida(p, placarDe(ids, [vencedor])) }, transport: { enviar: (id, x) => (id === eu ? x.t === 'estado' && setMsg(x) : rede?.enviar(id, x)) } })
    mesa.current = m
    const abrir = setTimeout(() => { rede = new RedeTv(codigo, {
      aoEntrar: (id, d) => m.aoEntrar(id, d), aoSair: (id) => m.aoSair(id), aoSumir: (id, s) => m.aoSumir(id, s),
      aoMensagem: (id, x) => m.aoMensagem(id, x), aoLigar: () => {}, aoEntrada: () => {},
    }, { prefixo: 'mentira', webrtc: true, privado: true }) }, 0)
    m.aoEntrar(eu, { nome, local: true })
    const relogio = setInterval(() => m.tique(), 250)
    const soltar = manterAcesa()
    return () => { clearTimeout(abrir); clearInterval(relogio); soltar(); rede?.fechar() }
  }, [codigo, eu, nome])
  const url = enderecoDaMesa(codigo)
  useEffect(() => { if (msg?.partida) inscrever(msg.partida, eu, nome) }, [msg?.partida, eu, nome])
  return (
    <Moldura codigo={codigo} aoSair={() => { if (confirm('Sair fecha a mesa de todo mundo. Sair?')) { mesa.current.encerrar(); sair() } }}>
      {msg && !msg.jogo && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface p-4 text-center">
          <QrCode texto={url} tamanho="10rem" />
          <p className="text-sm text-secondary">Os outros leem o QR ou entram com <b className="text-accent">{codigo}</b>. Deixe esta tela aberta: é o seu celular que comanda a partida.</p>
          <div className="flex w-full gap-2">
            <button type="button" className="flex-1 rounded-xl bg-white/10 p-3 font-bold disabled:opacity-35" disabled={msg.pessoas.length >= 8} onClick={() => mesa.current.adicionarBot()}>+ Bot</button>
            <button type="button" className="flex-1 rounded-xl bg-white/10 p-3 font-bold disabled:opacity-35" disabled={!msg.pessoas.some((p) => p.bot)} onClick={() => mesa.current.tirarBot()}>− Bot</button>
          </div>
          {msg.pessoas.some((p) => p.bot) && <p className="text-xs text-secondary">Mesa com bot é treino: não vale para o ranking.</p>}
        </div>
      )}
      {msg && <Painel visao={msg} eu={eu} mao={msg.voce.mao} enviar={(x) => mesa.current.aoMensagem(eu, x)} />}
    </Moldura>
  )
}

export default function MentiraCelular({ codigo }) {
  const [nome, setNome] = useState(null)
  if (!nome) return <PedirNome codigo={codigo} onNome={setNome} />
  return codigo ? <Convidado codigo={codigo} nome={nome} /> : <Anfitriao nome={nome} />
}
