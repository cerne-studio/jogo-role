import { useEffect, useState } from 'react'
import { ArrowLeft, Gamepad2, Tv } from 'lucide-react'
import KartControle from './KartControle.jsx'
import KartTv from './KartTv.jsx'

// Porta de entrada: esta tela vira a TV (roda o jogo) ou o controle de alguém.
export default function KartEntrada({ onBack }) {
  const [papel, setPapel] = useState(null)
  const [codigo, setCodigo] = useState('')
  // esculpir os modelos segura a tela por uns segundos na primeira vez: mostra o aviso antes de começar
  useEffect(() => {
    if (papel !== 'abrindo') return undefined
    const t = setTimeout(() => setPapel('tv'), 80)
    return () => clearTimeout(t)
  }, [papel])
  if (papel === 'abrindo') return <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0d0f18] text-white"><h1 className="text-6xl font-black italic" style={{ textShadow: '0 5px 0 #ff2f6d' }}>NITRO <span className="text-[#ffd23a]">RUMBLE</span></h1><p className="mt-5 text-lg text-white/70">Montando os karts…</p></div>
  if (papel === 'tv') return <KartTv onSair={() => setPapel(null)} />
  if (papel === 'controle') return <KartControle codigo={codigo} onSair={() => setPapel(null)} />
  return (
    <div className="min-h-[100dvh] bg-[#0d0f18] px-6 py-8 text-white">
      <div className="mx-auto max-w-md lg:max-w-xl xl:max-w-2xl">
        <button type="button" onClick={onBack} aria-label="Voltar" className="rounded-full bg-white/10 p-2.5"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="mt-8 text-6xl font-black italic leading-none" style={{ textShadow: '0 5px 0 #ff2f6d' }}>NITRO<br /><span className="text-[#ffd23a]">RUMBLE</span></h1>
        <p className="mt-4 text-white/70">Corrida de kart com 24 na pista. A TV mostra a corrida e o celular é o volante. De 1 a 4 jogadores.</p>
        <button type="button" onClick={() => setPapel('abrindo')} className="mt-8 flex w-full items-center gap-4 rounded-2xl bg-[#ffd23a] p-5 text-left text-black"><Tv className="h-9 w-9 shrink-0" /><span><b className="block text-xl font-black">Esta é a TV</b><span className="text-sm">Abra no computador ligado na TV</span></span></button>
        <form onSubmit={(e) => { e.preventDefault(); if (codigo.length === 4) setPapel('controle') }} className="mt-4 rounded-2xl bg-white/10 p-5">
          <p className="flex items-center gap-3 text-xl font-black"><Gamepad2 className="h-8 w-8" /> Sou o controle</p>
          <p className="mt-1 text-sm text-white/65">Aponte a câmera pro QR da TV ou digite o código.</p>
          <div className="mt-3 flex gap-2"><input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="ABCD" aria-label="Código da sala" autoComplete="off" className="min-w-0 flex-1 rounded-xl bg-black/40 px-4 py-3 text-center text-2xl font-black tracking-[0.25em] outline-none focus:ring-2 focus:ring-[#ffd23a]" /><button type="submit" disabled={codigo.length !== 4} className="rounded-xl bg-white px-6 font-black text-black disabled:opacity-40">Entrar</button></div>
        </form>
      </div>
    </div>
  )
}
