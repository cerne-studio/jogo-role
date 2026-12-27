import { useEffect, useState } from 'react'
import { Monitor, Smartphone, User, Wifi } from 'lucide-react'
import { LOGO } from '../../assets/role/index.js'
import { observarAuth, temSupabase, usuarioAtual } from '../../lib/supabase.js'

export default function Cabecalho({ onAccount, onTv, children }) {
  const [temConta, setTemConta] = useState(false)

  useEffect(() => {
    let cancelado = false
    const atualizar = (user) => {
      if (!cancelado) setTemConta(Boolean(user && !user.is_anonymous))
    }
    if (!temSupabase) return undefined
    usuarioAtual().then(atualizar).catch(() => {})
    const cancelarObservacao = observarAuth(atualizar)
    return () => {
      cancelado = true
      cancelarObservacao?.()
    }
  }, [])

  return (
    <header className="relative z-10 border-b border-[#221829] bg-[#08070F]">
      <div className="mx-auto flex min-h-[104px] w-full max-w-[1588px] flex-wrap items-center gap-x-2 min-[400px]:gap-x-3 px-4 py-3 lg:grid lg:h-[121px] lg:min-h-0 lg:grid-cols-[1fr_auto_1fr] lg:px-[34px] lg:py-0">
        <img src={LOGO} alt="Jogo do Rolê" className="h-auto w-[40%] max-lg:flex-1 max-lg:basis-0 min-w-[120px] max-w-[157px] lg:col-start-1 lg:row-start-1 lg:w-auto lg:min-w-0 lg:max-w-none lg:h-[72px] xl:h-24" />
        <span aria-hidden="true" className="h-[38px] w-px shrink-0 bg-[#3D2E48] lg:hidden" />
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:col-start-3 lg:row-start-1">
          <button type="button" onClick={onTv} className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#211629] px-2.5 font-display text-xs font-extrabold leading-none text-primary lg:h-11 lg:rounded-[14px] lg:border-2 lg:border-purple lg:bg-transparent lg:px-4 lg:text-base xl:h-[55px] xl:px-5 xl:text-xl">
            <Monitor className="h-3.5 w-3.5 lg:h-4 lg:w-4 xl:h-5 xl:w-5" />
            Modo TV
          </button>
          <button type="button" onClick={onAccount} aria-label={temConta ? 'Minha conta' : undefined} className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#211629] px-2.5 font-display text-xs font-extrabold leading-none text-primary lg:h-11 lg:rounded-[14px] lg:border-2 lg:border-purple lg:bg-purple lg:px-4 lg:text-base xl:h-[55px] xl:px-5 xl:text-xl">
            <User className="h-3.5 w-3.5 lg:h-4 lg:w-4 xl:h-5 xl:w-5" />
            <span className={temConta ? 'max-[400px]:hidden' : undefined}>{temConta ? 'Minha conta' : 'Entrar'}</span>
            {temConta && <span className="hidden max-[400px]:inline">Conta</span>}
          </button>
        </div>
        {children && <div className="w-full max-lg:mt-2 lg:col-start-2 lg:row-start-1 lg:w-auto">{children}</div>}
      </div>
    </header>
  )
}

export function AlternadorModo({ modo, onModo }) {
  const modos = [
    { id: 'celular', rotulo: 'Um celular', icon: Smartphone },
    { id: 'online', rotulo: 'Online', icon: Wifi },
  ]
  return (
    <div role="group" aria-label="Como vocês vão jogar" className="grid h-[46px] grid-cols-2 gap-1 rounded-full border border-[#50276F] bg-[#1A1424] p-1 lg:h-11 lg:w-80 xl:h-[62px] xl:w-[436px]">
      {modos.map(({ id, rotulo, icon: Icone }) => {
        const ativo = modo === id
        return <button key={id} type="button" aria-pressed={ativo} onClick={() => onModo(id)} className={`flex items-center justify-center gap-2 rounded-full font-display text-sm font-extrabold leading-none transition-colors xl:text-xl ${ativo ? 'bg-lime text-[#0A0A0D]' : 'text-primary hover:bg-white/5'}`}><Icone className="h-4 w-4 shrink-0 xl:h-5 xl:w-5" />{rotulo}</button>
      })}
    </div>
  )
}
