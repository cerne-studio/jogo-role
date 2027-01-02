// "Como jogar": o texto antes da partida e o vídeo (animação narrada) do mesmo roteiro.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play, PlayCircle, RotateCcw, X } from 'lucide-react'
import { CAPAS, FOCOS } from '../assets/role/index.js'
import { ROTEIROS } from './roteiros.js'
import { arquivoDaFala } from './audio.js'
import Cena from './Cena.jsx'

function Video({ id, passos }) {
  const [i, setI] = useState(0), [tocando, setTocando] = useState(true), [andou, setAndou] = useState(0), [fim, setFim] = useState(false), [volta, setVolta] = useState(0)
  const audio = useRef(null)
  if (!audio.current) audio.current = new Audio()
  const passo = passos[i]

  useEffect(() => {
    const a = audio.current
    let relogio = null
    const proximo = () => { if (i < passos.length - 1) { setI(i + 1); setAndou(0) } else { setFim(true); setTocando(false) } }
    // sem som (arquivo faltando ou navegador bloqueou), o vídeo segue no tempo de leitura
    const semSom = () => { if (!relogio) relogio = setTimeout(proximo, 2000 + passo.texto.length * 55) }
    a.onended = () => { relogio = setTimeout(proximo, 500) }
    a.ontimeupdate = () => setAndou(a.duration ? a.currentTime / a.duration : 0)
    a.onerror = semSom
    a.src = `${import.meta.env.BASE_URL}${arquivoDaFala(id, passo.fala)}`
    a.play().catch((e) => { if (e.name !== 'AbortError') semSom() })
    setTocando(true); setFim(false)
    return () => { clearTimeout(relogio); a.onended = a.ontimeupdate = a.onerror = null; a.pause() }
  }, [i, volta, id, passo, passos.length])

  const ir = (n) => { setAndou(0); setI(Math.min(passos.length - 1, Math.max(0, n))) }
  const alternar = () => {
    if (fim) { setI(0); setAndou(0); setVolta((v) => v + 1) }
    else if (tocando) { audio.current.pause(); setTocando(false) }
    else { audio.current.play().catch(() => {}); setTocando(true) }
  }
  const botao = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 disabled:opacity-30'

  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="relative min-h-[18rem] flex-1 overflow-hidden rounded-2xl bg-[#14101c]">
      <img src={CAPAS[id]} alt="" style={{ objectPosition: FOCOS[id] }} className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-[3px]" />
      <div className="relative h-full overflow-y-auto"><Cena key={`${i}-${volta}`} linhas={passo.cena} /></div>
    </div>
    <p aria-live="polite" className="mt-3 min-h-[5.5rem] text-center text-[15px] leading-snug text-white"><b className="block text-[#ffd23a]">{passo.titulo}</b>{passo.texto}</p>
    <div className="mt-2 flex gap-1">{passos.map((x, n) => <button key={x.titulo} type="button" aria-label={`Parte ${n + 1}`} onClick={() => ir(n)} className="h-3 flex-1 py-1"><span className="block h-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full bg-lime" style={{ width: `${n < i || fim ? 100 : n === i ? andou * 100 : 0}%` }} /></span></button>)}</div>
    <div className="mt-2 flex items-center justify-center gap-4">
      <button type="button" aria-label="Voltar uma parte" disabled={i === 0} onClick={() => ir(i - 1)} className={botao}><ChevronLeft /></button>
      <button type="button" aria-label={fim ? 'Ver de novo' : tocando ? 'Pausar' : 'Tocar'} onClick={alternar} className={`${botao} !h-14 !w-14 !bg-lime text-black`}>{fim ? <RotateCcw /> : tocando ? <Pause /> : <Play />}</button>
      <button type="button" aria-label="Próxima parte" disabled={i === passos.length - 1} onClick={() => ir(i + 1)} className={botao}><ChevronRight /></button>
    </div>
  </div>
}

export default function ComoJogar({ id, acao = 'Entendi', onAcao, onFechar }) {
  const jogo = ROTEIROS[id]
  const [aba, setAba] = useState('ler')
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onFechar])
  if (!jogo) return null
  const guia = (valor, Icone, texto) => <button type="button" role="tab" aria-selected={aba === valor} onClick={() => setAba(valor)} className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 font-display text-base font-extrabold ${aba === valor ? 'bg-white text-black' : 'bg-white/10 text-white'}`}><Icone className="h-5 w-5" />{texto}</button>
  return createPortal(<div role="dialog" aria-modal="true" aria-label={`Como jogar ${jogo.nome}`} className="fixed inset-0 z-[100] flex justify-center bg-black/85 text-left text-white sm:items-center sm:p-4">
    <div className="flex h-[100dvh] w-full max-w-lg flex-col bg-[#101014] p-4 sm:h-[min(52rem,100%)] sm:rounded-3xl sm:border sm:border-white/15">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold leading-tight">{jogo.nome}</h2>
        <button type="button" aria-label="Fechar" onClick={onFechar} className="rounded-full bg-white/10 p-2.5"><X className="h-5 w-5" /></button>
      </div>
      <div role="tablist" className="my-3 flex gap-2">{guia('ler', BookOpen, 'Como jogar')}{guia('video', PlayCircle, 'Ver vídeo')}</div>
      {aba === 'video' ? <Video id={id} passos={jogo.passos} /> : <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {jogo.passos.map((passo, n) => <li key={passo.titulo} className="flex gap-3 rounded-2xl bg-white/5 p-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#ffb71c] font-display font-extrabold text-black">{n + 1}</span>
          <span><b className="block">{passo.titulo}</b><span className="text-sm leading-snug text-white/75">{passo.texto}</span></span>
        </li>)}
      </ol>}
      <button type="button" onClick={onAcao ?? onFechar} className="mt-3 w-full shrink-0 rounded-2xl bg-lime py-3.5 font-display text-xl font-extrabold text-black">{acao}</button>
    </div>
  </div>, document.body)
}
