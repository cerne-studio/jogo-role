import { useEffect, useRef, useState } from 'react'
import { urlDoPareamentoTv } from '../../lib/urlPublica.js'
import { JOGOS_TV_LISTA } from '../../lib/jogosTv.js'
import QrCode from './QrCode.jsx'
import TvPalco from './TvPalco.jsx'
import { abrirRedeTv, novoCodigoTv } from './redeTv.js'
import { conferirSala } from './salaTv.js'

export default function TvEntrada({ onEntrar, onSair }) {
  const [jogo, setJogo] = useState(JOGOS_TV_LISTA[0].id)
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [tvCodigo, setTvCodigo] = useState(novoCodigoTv)
  const rede = useRef(null)
  const par = useRef({ fila: [], lider: null, expirou: false, timer: null })
  const jogoRef = useRef(jogo)
  const entrarRef = useRef(onEntrar)
  entrarRef.current = onEntrar

  const zerar = () => {
    const p = par.current
    clearTimeout(p.timer)
    par.current = { fila: [], lider: null, expirou: false, timer: null }
  }

  useEffect(() => {
    let vivo = true
    const enviar = (m) => rede.current?.enviar(m)
    const prazo = (ms) => {
      const p = par.current
      clearTimeout(p.timer)
      p.expirou = false
      // passa a vez só quando há outro celular esperando
      p.timer = setTimeout(() => { p.expirou = true; if (p.fila.length) proximo() }, ms)
    }
    const proximo = () => {
      const p = par.current
      if (p.lider) enviar({ t: 'revogado', para: p.lider })
      clearTimeout(p.timer)
      p.lider = p.fila.shift() ?? null
      p.expirou = false
      if (p.lider) { enviar({ t: 'lider', para: p.lider }); prazo(20000) }
    }
    rede.current = abrirRedeTv(tvCodigo, async (m) => {
      if (!m?.de) return
      const p = par.current
      if (m.t === 'pedir' && m.jogo === jogoRef.current) {
        if (m.de === p.lider) { enviar({ t: 'lider', para: m.de }); return }
        if (!p.fila.includes(m.de)) p.fila.push(m.de)
        if (!p.lider || p.expirou) proximo()
        if (p.lider !== m.de) enviar({ t: 'aguarde', para: m.de })
      }
      if (m.t === 'criando') {
        if (m.de === p.lider) prazo(30000)
        else enviar({ t: 'revogado', para: m.de })
      }
      if (m.t === 'desistiu') {
        p.fila = p.fila.filter((x) => x !== m.de)
        if (m.de === p.lider) { p.lider = null; proximo() }
      }
      if (m.t === 'sala' && m.de === p.lider && m.jogo === jogoRef.current && /^[0-9]{6}$/.test(m.codigo)) {
        clearTimeout(p.timer)
        let problema = await conferirSala(m.codigo, m.jogo)
        // o celular manda o código uma vez só: tenta de novo antes de desistir
        if (problema) { await new Promise((ok) => setTimeout(ok, 1500)); problema = await conferirSala(m.codigo, m.jogo) }
        if (!vivo || par.current !== p) return
        if (problema) { setErro(problema); prazo(5000); return }
        setErro('')
        await enviar({ t: 'sala', jogo: m.jogo, codigo: m.codigo })
        setTimeout(() => { if (vivo) entrarRef.current(m.codigo) }, 400)
      }
    })
    return () => { vivo = false; zerar(); rede.current?.fechar(); rede.current = null }
  }, [tvCodigo])

  const escolher = (novo) => {
    if (novo === jogoRef.current) return
    rede.current?.enviar({ t: 'trocou', jogo: jogoRef.current })
    zerar()
    jogoRef.current = novo
    setJogo(novo)
  }
  const abrir = async (e) => {
    e.preventDefault()
    if (codigo.length !== 6) return
    const problema = await conferirSala(codigo)
    if (problema) setErro(problema)
    else onEntrar(codigo)
  }

  return (
    <TvPalco onSair={onSair} onTrocarCodigo={() => setTvCodigo(novoCodigoTv())}>
      <div className="grid w-full grid-cols-[minmax(0,1fr)_32rem] items-center gap-12 px-12 py-6">
        <section className="min-w-0">
          <p className="text-3xl text-muted">Modo TV</p>
          <h1 className="mt-3 text-7xl font-bold">Escolha um jogo</h1>
          <div className="mt-8 grid grid-cols-2 gap-3">
            {JOGOS_TV_LISTA.map((item, i) => (
              <button key={item.id} autoFocus={i === 0} aria-pressed={item.id === jogo} onClick={() => escolher(item.id)} className={`rounded-xl border px-5 py-4 text-left text-3xl focus:outline-none focus:ring-4 focus:ring-accent ${item.id === jogo ? 'border-accent bg-accent/10' : 'border-border bg-surface'}`}>
                {item.nome}
              </button>
            ))}
          </div>
        </section>
        <aside className="rounded-3xl border border-border-strong bg-elevated p-6 text-center">
          <QrCode texto={urlDoPareamentoTv(tvCodigo, jogo)} tamanho="22rem" rotulo="QR code para abrir o controle" className="mx-auto rounded-xl" />
          <p className="mt-4 text-4xl font-bold">Entre pelo celular</p>
          <p className="mt-1 text-3xl text-secondary">O primeiro cria a sala.</p>
          <form onSubmit={abrir} className="mt-4">
            <label className="block text-3xl text-secondary">
              Já tem código?
              <input value={codigo} inputMode="numeric" onChange={(e) => { setErro(''); setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6)) }} placeholder="000000" className="mt-2 w-full rounded-xl border border-border bg-canvas px-4 py-2 text-center text-4xl outline-none focus:ring-4 focus:ring-accent" />
            </label>
            <button aria-disabled={codigo.length !== 6} className="mt-3 rounded-xl bg-accent px-6 py-2 text-3xl font-bold text-black focus:outline-none focus:ring-4 focus:ring-white aria-disabled:opacity-40">Abrir sala</button>
          </form>
          {erro && <p className="mt-2 text-3xl text-danger">{erro}</p>}
        </aside>
      </div>
    </TvPalco>
  )
}
