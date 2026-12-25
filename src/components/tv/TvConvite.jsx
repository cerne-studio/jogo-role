import { useEffect, useRef, useState } from 'react'
import { ensureAnonSession, supabase } from '../../lib/supabase.js'
import { guardarConvite } from '../../lib/convite.js'
import { abrirRedeTv, novoIdConvite } from './redeTv.js'
import { conferirSala, traduzErro } from './salaTv.js'

const CAMPO = 'mt-4 w-full rounded-xl border border-border-strong bg-canvas px-4 py-3 text-center text-lg outline-none focus:border-accent'

export default function TvConvite({ jogo, codigoTv, codigoSala, onPronto, onSair }) {
  const [nome, setNome] = useState('')
  const [codigo, setCodigo] = useState('')
  const [sala, setSala] = useState(codigoSala ?? null) // sala que já existe; sem ela, este celular cria
  const [estado, setEstado] = useState(codigoSala ? 'nome' : 'esperando')
  const [erro, setErro] = useState('')
  const rede = useRef(null)
  const id = useRef(novoIdConvite())
  const atual = useRef(estado)
  atual.current = estado
  const mudar = (novo) => { atual.current = novo; setEstado(novo) }

  useEffect(() => {
    if (codigoSala) return undefined
    let demora
    // sem resposta da TV por 10s, cai no campo de código
    const armar = () => {
      clearTimeout(demora)
      demora = setTimeout(() => { if (atual.current === 'esperando') mudar('codigo') }, 10000)
    }
    const pedir = () => {
      if (atual.current === 'esperando' || atual.current === 'codigo') rede.current?.enviar({ t: 'pedir', de: id.current, jogo })
    }
    rede.current = abrirRedeTv(codigoTv, (m) => {
      if (!m || atual.current === 'criando') return
      if (m.t === 'sala' && !m.para && m.jogo === jogo && /^[0-9]{6}$/.test(m.codigo)) {
        clearTimeout(demora); setSala(m.codigo); mudar('nome'); return
      }
      if (m.t === 'trocou' && m.jogo === jogo) { armar(); setErro('A TV trocou de jogo. Leia o QR code de novo.'); mudar('esperando'); return }
      if (m.para !== id.current) return
      armar()
      if (m.t === 'lider') mudar('nome')
      if (m.t === 'aguarde' && atual.current === 'codigo') mudar('esperando')
      if (m.t === 'revogado') mudar('esperando')
    }, pedir)
    const intervalo = setInterval(pedir, 5000)
    armar()
    const desistir = () => rede.current?.enviar({ t: 'desistiu', de: id.current })
    window.addEventListener('pagehide', desistir)
    return () => {
      clearInterval(intervalo); clearTimeout(demora)
      window.removeEventListener('pagehide', desistir)
      rede.current?.fechar(); rede.current = null
    }
  }, [codigoSala, codigoTv, jogo])

  const enviar = async (e) => {
    e.preventDefault()
    const limpo = nome.trim()
    const existente = estado === 'codigo' ? codigo : sala
    if (!limpo || (estado === 'codigo' && codigo.length !== 6)) return
    const volta = estado
    const falhar = (mensagem) => { setErro(mensagem); mudar(volta) }
    setErro(''); mudar('criando')
    if (!existente) rede.current?.enviar({ t: 'criando', de: id.current })
    try {
      await ensureAnonSession()
      if (existente) {
        const problema = await conferirSala(existente, jogo)
        if (problema) return falhar(problema)
      }
      const { data, error } = existente
        ? await supabase.rpc('entrar_sala', { p_codigo: existente, p_nome: limpo })
        : await supabase.rpc('criar_sala', { p_jogo: jogo, p_nome: limpo })
      if (error) return falhar(traduzErro(error.message))
      guardarConvite(jogo, { codigo: data.codigo, nome: limpo })
      if (!existente) {
        await rede.current?.enviar({ t: 'sala', de: id.current, codigo: data.codigo, jogo })
        setTimeout(onPronto, 600)
        return undefined
      }
      onPronto()
    } catch {
      falhar('Sem conexão. Tente de novo.')
    }
    return undefined
  }

  const formulario = ['nome', 'criando', 'codigo'].includes(estado)
  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-6 text-center">
      <form onSubmit={enviar} className="w-full max-w-sm rounded-2xl border border-border-strong bg-surface p-6">
        <button type="button" onClick={onSair} className="float-left text-sm text-secondary">Voltar</button>
        <h1 className="clear-both pt-5 text-2xl font-bold">Entrar pela TV</h1>
        {estado === 'esperando' && <p className="mt-5 text-secondary">Aguardando a TV escolher quem cria a sala...</p>}
        {estado === 'codigo' && <p className="mt-5 text-secondary">A TV não respondeu. Se ela já mostra o código de 6 dígitos da sala, digite aqui.</p>}
        {formulario && (
          <>
            {estado !== 'codigo' && <p className="mt-3 text-sm text-secondary">Como você quer ser chamado?</p>}
            {estado === 'codigo' && <input value={codigo} inputMode="numeric" onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))} className={CAMPO} placeholder="Código de 6 dígitos" />}
            <input value={nome} maxLength={20} onChange={(e) => setNome(e.target.value)} className={CAMPO} placeholder="Seu nome" />
            <button disabled={!nome.trim() || estado === 'criando' || (estado === 'codigo' && codigo.length !== 6)} className="mt-4 w-full rounded-xl bg-accent px-4 py-3 font-bold text-black disabled:opacity-40">
              {estado === 'criando' ? 'Entrando...' : 'Continuar'}
            </button>
          </>
        )}
        {erro && <p className="mt-3 text-sm text-danger">{erro}</p>}
      </form>
    </div>
  )
}
