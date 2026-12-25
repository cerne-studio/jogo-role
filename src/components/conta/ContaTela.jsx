import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, LogOut, History, Trash2 } from 'lucide-react'
import {
  confirmarEmailCriacao, confirmarRecuperacao, concluirRecuperacao, definirSenha, entrarConta,
  estadoCriacaoPendente, excluirConta, iniciarCriacaoConta, iniciarRecuperacao, mensagemErroConta,
  limparPendenciasConta, migracaoHistoricoAusente, recuperacaoPendente, reenviarCodigoCriacao, sairDaConta,
} from '../../lib/conta.js'
import { temSupabase, usuarioAtual } from '../../lib/supabase.js'
import PrivacidadeModal from '../PrivacidadeModal.jsx'

const CAMPO = 'mt-1 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base outline-none focus:border-accent'
const BOTAO = 'w-full rounded-xl bg-accent px-5 py-3.5 text-base font-semibold text-black disabled:opacity-30'

function Cabecalho({ onBack, titulo }) {
  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-secondary"><ArrowLeft className="h-4 w-4" /> Voltar</button>
      <h1 className="mt-6 text-2xl font-bold tracking-tight">{titulo}</h1>
    </div>
  )
}

function Campo({ id, label, erro, inputRef, ...props }) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm font-medium text-primary">{label}</label>
      <input ref={inputRef} id={id} aria-invalid={Boolean(erro)} aria-describedby={erro ? `${id}-erro` : undefined} className={CAMPO} {...props} />
      {erro && <p id={`${id}-erro`} className="mt-1.5 text-sm text-danger" role="alert">{erro}</p>}
    </div>
  )
}

export default function ContaTela({ onBack, onHistorico }) {
  const [fase, setFase] = useState('carregando')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erro, setErro] = useState('')
  const [campoErro, setCampoErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [privacidade, setPrivacidade] = useState(false)
  const primeiroCampo = useRef(null)

  useEffect(() => {
    let cancelado = false
    async function carregar() {
      if (!temSupabase) {
        if (!cancelado) setFase('indisponivel')
        return
      }
      const pendente = await estadoCriacaoPendente()
      const recuperacao = recuperacaoPendente()
      const user = await usuarioAtual()
      if (cancelado) return
      if (pendente) {
        setEmail(pendente.email)
        setFase(`criar-${pendente.etapa}`)
      } else if (recuperacao?.email) {
        setEmail(recuperacao.email)
        setFase(`recuperar-${recuperacao.etapa}`)
      } else if (user && !user.is_anonymous) {
        setEmail(user.email ?? '')
        setFase('conta')
      } else {
        setFase('escolha')
      }
    }
    carregar()
    return () => { cancelado = true }
  }, [])

  useEffect(() => {
    if (fase !== 'carregando') primeiroCampo.current?.focus()
  }, [fase])

  function mudarFase(proxima) {
    setErro('')
    setCampoErro('')
    setAviso('')
    setCodigo('')
    setFase(proxima)
  }

  async function executar(acao, campo = 'geral', aoFalhar) {
    setErro('')
    setCampoErro('')
    setAviso('')
    setEnviando(true)
    try {
      return await acao()
    } catch (e) {
      if (!aoFalhar?.(e)) {
        setErro(mensagemErroConta(e))
        setCampoErro(campo)
      }
    } finally {
      setEnviando(false)
    }
  }

  const erroEmail = campoErro === 'email' ? erro : ''
  const erroCodigo = campoErro === 'codigo' ? erro : ''
  const erroSenha = campoErro === 'senha' ? erro : ''

  return (
    <main className="min-h-[100dvh] px-5 py-8">
      <div className="mx-auto w-full max-w-md lg:max-w-xl">
        <Cabecalho onBack={onBack} titulo={fase === 'conta' ? 'Minha conta' : 'Conta'} />

        {fase === 'carregando' && <p className="mt-6 text-sm text-secondary">Carregando...</p>}
        {fase === 'indisponivel' && <p className="mt-6 rounded-xl border border-border bg-surface p-4 text-sm text-secondary">A conta não está disponível neste momento.</p>}
        {aviso && <p className="mt-5 rounded-xl border border-border bg-surface p-3 text-sm text-secondary" role="status">{aviso}</p>}
        {campoErro === 'geral' && erro && <p className="mt-5 rounded-xl border border-danger/40 bg-surface p-3 text-sm text-danger" role="alert">{erro}</p>}

        {fase === 'escolha' && (
          <div className="mt-8">
            <p className="text-sm text-secondary">Ter uma conta é opcional. Você continua podendo criar e entrar em salas sem fazer login.</p>
            <button onClick={() => mudarFase('criar-email')} className={`${BOTAO} mt-6`}>Criar conta</button>
            <button onClick={() => mudarFase('entrar')} className="mt-4 w-full text-sm text-secondary underline underline-offset-4">Já tenho uma conta</button>
          </div>
        )}

        {fase === 'criar-email' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { const r = await iniciarCriacaoConta(email); mudarFase(r.precisaCodigo ? 'criar-codigo' : 'criar-senha') }, 'email', (erroCriar) => { const texto = String(erroCriar?.message ?? '').toLowerCase(); if (erroCriar?.code === 'email_exists' || texto.includes('already registered') || texto.includes('already been registered') || texto.includes('email exists')) { mudarFase('entrar'); setErro(mensagemErroConta(erroCriar)); setCampoErro('email'); return true } return false }) }}>
            <p className="text-sm text-secondary">Use seu e-mail para guardar seu histórico. Sua sessão atual continua a mesma.</p>
            <Campo inputRef={primeiroCampo} id="criar-email" label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erroEmail} required />
            <button disabled={enviando || !email.trim()} className={`${BOTAO} mt-6`}>{enviando ? 'Enviando...' : 'Continuar'}</button>
            <button type="button" onClick={() => mudarFase('entrar')} className="mt-4 w-full text-sm text-secondary underline underline-offset-4">Já tenho uma conta</button>
          </form>
        )}

        {fase === 'criar-codigo' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { await confirmarEmailCriacao(email, codigo); mudarFase('criar-senha') }, 'codigo') }}>
            <p className="text-sm text-secondary">Enviamos um código para {email}.</p>
            <Campo inputRef={primeiroCampo} id="criar-codigo" label="Código" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 10))} erro={erroCodigo} required />
            <button disabled={enviando || codigo.length < 6} className={`${BOTAO} mt-6`}>{enviando ? 'Confirmando...' : 'Confirmar código'}</button>
            <button type="button" disabled={enviando} onClick={() => executar(async () => { await reenviarCodigoCriacao(email); setAviso('Enviamos um novo código para seu e-mail.') }, 'codigo')} className="mt-4 w-full text-sm text-secondary underline underline-offset-4">Reenviar código</button>
            <button type="button" disabled={enviando} onClick={() => { limparPendenciasConta({ ignorarNovoEmail: true }); setEmail(''); mudarFase('criar-email') }} className="mt-3 w-full text-sm text-secondary underline underline-offset-4">Trocar e-mail</button>
            <button type="button" disabled={enviando} onClick={() => { limparPendenciasConta({ ignorarNovoEmail: true }); mudarFase('entrar') }} className="mt-3 w-full text-sm text-secondary underline underline-offset-4">Já tenho uma conta</button>
          </form>
        )}

        {fase === 'criar-senha' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { await definirSenha(senha); mudarFase('conta') }, 'senha') }}>
            <p className="text-sm text-secondary">Agora crie uma senha para entrar em outros aparelhos.</p>
            <Campo inputRef={primeiroCampo} id="criar-senha" label="Senha" type="password" autoComplete="new-password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} erro={erroSenha} required />
            <button disabled={enviando || senha.length < 8} className={`${BOTAO} mt-6`}>{enviando ? 'Salvando...' : 'Criar senha'}</button>
          </form>
        )}

        {fase === 'entrar' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { await entrarConta(email, senha); mudarFase('conta') }, 'senha') }}>
            <p className="rounded-xl border border-border bg-surface p-3 text-sm text-secondary">Ao entrar em outra conta, o histórico anônimo deste aparelho não será juntado a ela.</p>
            <Campo inputRef={primeiroCampo} id="entrar-email" label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erroEmail} required />
            <Campo id="entrar-senha" label="Senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} erro={erroSenha} required />
            <button disabled={enviando || !email.trim() || !senha} className={`${BOTAO} mt-6`}>{enviando ? 'Entrando...' : 'Entrar'}</button>
            <button type="button" onClick={() => mudarFase('recuperar-email')} className="mt-4 w-full text-sm text-secondary underline underline-offset-4">Esqueci minha senha</button>
          </form>
        )}

        {fase === 'recuperar-email' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { await iniciarRecuperacao(email); mudarFase('recuperar-codigo') }, 'email') }}>
            <p className="text-sm text-secondary">Vamos enviar um código de recuperação para seu e-mail.</p>
            <Campo inputRef={primeiroCampo} id="recuperar-email" label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erroEmail} required />
            <button disabled={enviando || !email.trim()} className={`${BOTAO} mt-6`}>{enviando ? 'Enviando...' : 'Enviar código'}</button>
          </form>
        )}

        {fase === 'recuperar-codigo' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { await confirmarRecuperacao(email, codigo); mudarFase('recuperar-senha') }, 'codigo') }}>
            <p className="text-sm text-secondary">Digite o código enviado para {email}.</p>
            <Campo inputRef={primeiroCampo} id="recuperar-codigo" label="Código" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 10))} erro={erroCodigo} required />
            <button disabled={enviando || codigo.length < 6} className={`${BOTAO} mt-6`}>{enviando ? 'Confirmando...' : 'Confirmar código'}</button>
            <button type="button" disabled={enviando} onClick={() => executar(async () => { await iniciarRecuperacao(email); setAviso('Enviamos um novo código para seu e-mail.') }, 'codigo')} className="mt-4 w-full text-sm text-secondary underline underline-offset-4">Reenviar código</button>
            <button type="button" disabled={enviando} onClick={() => { limparPendenciasConta(); mudarFase('entrar') }} className="mt-3 w-full text-sm text-secondary underline underline-offset-4">Voltar para entrar</button>
          </form>
        )}

        {fase === 'recuperar-senha' && (
          <form className="mt-6" onSubmit={(e) => { e.preventDefault(); executar(async () => { await concluirRecuperacao(senha); mudarFase('conta') }, 'senha') }}>
            <Campo inputRef={primeiroCampo} id="recuperar-senha" label="Nova senha" type="password" autoComplete="new-password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} erro={erroSenha} required />
            <button disabled={enviando || senha.length < 8} className={`${BOTAO} mt-6`}>{enviando ? 'Salvando...' : 'Salvar nova senha'}</button>
            <button type="button" disabled={enviando} onClick={() => { limparPendenciasConta(); setSenha(''); mudarFase('entrar') }} className="mt-4 w-full text-sm text-secondary underline underline-offset-4">Voltar para entrar</button>
          </form>
        )}

        {fase === 'conta' && (
          <div className="mt-7 lg:grid lg:grid-cols-2 lg:gap-6">
            <p className="text-sm text-secondary lg:col-span-2">{email}</p>
            <button onClick={onHistorico} className="mt-6 flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-4 py-4 text-left text-sm font-medium lg:col-start-1"><History className="h-5 w-5 text-accent" /> Histórico e ranking</button>
            <button onClick={() => executar(async () => { await sairDaConta(); setSenha(''); mudarFase('escolha') })} disabled={enviando} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-border px-4 py-4 text-left text-sm text-secondary lg:col-start-2 lg:mt-6"><LogOut className="h-5 w-5" /> Sair</button>
            <div className="mt-8 border-t border-border pt-6 lg:col-span-2">
              <p className="text-sm text-secondary">Para excluir sua conta, digite <span className="font-medium text-primary">EXCLUIR MINHA CONTA</span>.</p>
              <Campo id="excluir-conta" label="Confirmação" type="text" autoComplete="off" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} erro={campoErro === 'confirmacao' ? erro : ''} />
              <button onClick={() => executar(async () => { await excluirConta(); setConfirmacao(''); setSenha(''); mudarFase('escolha') }, 'confirmacao', (erroExcluir) => { if (migracaoHistoricoAusente(erroExcluir)) { setErro('A exclusão automática ainda não está disponível. Escreva para contato@cerne.dev.br.'); setCampoErro('confirmacao'); return true } return false })} disabled={enviando || confirmacao !== 'EXCLUIR MINHA CONTA'} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-danger px-5 py-3.5 text-base font-semibold text-danger disabled:opacity-30"><Trash2 className="h-5 w-5" /> Excluir conta</button>
            </div>
          </div>
        )}

        <button type="button" onClick={() => setPrivacidade(true)} className="mx-auto mt-10 block py-2 text-xs text-muted underline underline-offset-4">Privacidade</button>
        {privacidade && <PrivacidadeModal onClose={() => setPrivacidade(false)} />}
      </div>
    </main>
  )
}
