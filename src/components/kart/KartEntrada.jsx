import { lazy, Suspense, useState } from 'react'
import { ArrowLeft, Gamepad2, Tv, Smartphone } from 'lucide-react'
import KartControle from './KartControle.jsx'
import { KARTS, PILOTOS } from './dados/garagem.js'
import { Som } from './tela/som.js'
import { pedirPermissao } from './rede/inclinacao.js'

const KartTv = lazy(() => import('./KartTv.jsx'))

// Porta de entrada: esta tela vira a TV (roda o jogo) ou o controle de alguém.
export default function KartEntrada({ onBack }) {
  const [papel, setPapel] = useState(null)
  const [escolhaTv, setEscolhaTv] = useState(null) // null: nunca abriu; true: escolhendo o modo; false: voltou
  const [codigo, setCodigo] = useState('')
  const [perfil, setPerfil] = useState({ nome: '', piloto: PILOTOS[0].id, kart: KARTS[0].id })
  const [som, setSom] = useState(null)
  const [sensor, setSensor] = useState(null) // promessa: o celular tem sensor de inclinação?
  const montar = (celular) => {
    const s = new Som(); s.ligar(); setSom(s)
    // sensor e tela cheia só quando este celular também pilota; a TV não precisa (e ela segura a própria tela)
    if (celular) { setSensor(pedirPermissao()); document.documentElement.requestFullscreen?.().then(() => window.screen.orientation?.lock?.('landscape')).catch(() => {}) }
    setPapel(celular ? 'celular-tv' : 'tv')
  }
  const carregar = <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0d0f18] text-white"><h1 className="text-6xl font-black italic" style={{ textShadow: '0 5px 0 #ff2f6d' }}>NITRO <span className="text-[#ffd23a]">RUMBLE</span></h1><p className="mt-5 text-lg text-white/70">Montando os karts…</p></div>
  if (papel === 'tv') return <Suspense fallback={carregar}><KartTv som={som} onSair={() => { som?.destruir(); setPapel(null) }} /></Suspense>
  if (papel === 'tv-geral') return <Suspense fallback={carregar}><KartTv tvGeral som={som} onSair={() => { som?.destruir(); setPapel(null) }} /></Suspense>
  if (papel === 'celular-tv') return <Suspense fallback={carregar}><KartTv celular={perfil} sensor={sensor} som={som} onSair={() => { som?.destruir(); setPapel(null) }} /></Suspense>
  if (papel === 'controle') return <KartControle codigo={codigo} onSair={() => setPapel(null)} />
  return (
    <div className="min-h-[100dvh] bg-[#0d0f18] px-6 py-8 text-white">
      <div className="mx-auto max-w-md lg:max-w-xl xl:max-w-2xl">
        <button type="button" onClick={onBack} aria-label="Voltar" className="rounded-full bg-white/10 p-2.5"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="mt-8 text-6xl font-black italic leading-none" style={{ textShadow: '0 5px 0 #ff2f6d' }}>NITRO<br /><span className="text-[#ffd23a]">RUMBLE</span></h1>
        <p className="mt-4 text-white/70">Corrida de kart com até 24 na pista. Na TV: tela dividida com até 4 (o celular é o volante) ou visão geral com até 8 (cada um corre no próprio celular).</p>
        {escolhaTv ? (
          <div className="mt-8">
            <button type="button" autoFocus onClick={() => montar(false)} className="flex w-full items-center gap-4 rounded-2xl bg-[#ffd23a] p-5 text-left text-black"><Tv className="h-9 w-9 shrink-0" /><span><b className="block text-xl font-black">Tela dividida</b><span className="text-sm">Até 4, o celular é o controle</span></span></button>
            <button type="button" onClick={() => { const s = new Som(); s.ligar(); setSom(s); setPapel('tv-geral') }} className="mt-3 flex w-full items-center gap-4 rounded-2xl bg-white/10 p-5 text-left"><Smartphone className="h-9 w-9 shrink-0" /><span><b className="block text-xl font-black">Visão geral</b><span className="text-sm text-white/65">Até 8, cada um corre no próprio celular</span></span></button>
            <button type="button" onClick={() => setEscolhaTv(false)} className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-white/70"><ArrowLeft className="h-4 w-4" /> Voltar</button>
          </div>
        ) : (
          <button type="button" autoFocus={escolhaTv === false} onClick={() => setEscolhaTv(true)} className="mt-8 flex w-full items-center gap-4 rounded-2xl bg-[#ffd23a] p-5 text-left text-black"><Tv className="h-9 w-9 shrink-0" /><span><b className="block text-xl font-black">Esta é a TV</b><span className="text-sm">Abra no computador ligado na TV</span></span></button>
        )}
        <div className="mt-4 rounded-2xl bg-[#ff2f6d]/20 p-5 ring-1 ring-[#ff2f6d]/40"><p className="flex items-center gap-3 text-xl font-black"><Smartphone className="h-8 w-8" /> Jogar nos celulares</p><p className="mt-1 text-sm text-white/65">Seu celular cria a sala e também entra na corrida.</p><input value={perfil.nome} onChange={(e) => setPerfil((p) => ({ ...p, nome: e.target.value.slice(0, 12) }))} placeholder="Seu nome" className="mt-4 w-full rounded-xl bg-black/30 px-4 py-3 font-bold outline-none" /><div className="mt-3 grid grid-cols-2 gap-2"><select value={perfil.piloto} onChange={(e) => setPerfil((p) => ({ ...p, piloto: e.target.value }))} className="rounded-xl bg-black/30 p-3 font-bold">{PILOTOS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select><select value={perfil.kart} onChange={(e) => setPerfil((p) => ({ ...p, kart: e.target.value }))} className="rounded-xl bg-black/30 p-3 font-bold">{KARTS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></div><button type="button" disabled={!perfil.nome.trim()} onClick={() => montar(true)} className="mt-3 w-full rounded-xl bg-[#ffd23a] py-3 font-black text-black disabled:opacity-40">Criar sala</button></div>
        <form onSubmit={(e) => { e.preventDefault(); if (codigo.length === 4) setPapel('controle') }} className="mt-4 rounded-2xl bg-white/10 p-5">
          <p className="flex items-center gap-3 text-xl font-black"><Gamepad2 className="h-8 w-8" /> Sou o controle</p>
          <p className="mt-1 text-sm text-white/65">Aponte a câmera pro QR da TV ou digite o código.</p>
          <div className="mt-3 flex gap-2"><input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="ABCD" aria-label="Código da sala" autoComplete="off" className="min-w-0 flex-1 rounded-xl bg-black/40 px-4 py-3 text-center text-2xl font-black tracking-[0.25em] outline-none focus:ring-2 focus:ring-[#ffd23a]" /><button type="submit" disabled={codigo.length !== 4} className="rounded-xl bg-white px-6 font-black text-black disabled:opacity-40">Entrar</button></div>
        </form>
      </div>
    </div>
  )
}
