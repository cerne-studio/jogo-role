// A tela de cada jogador: lobby com times, tabuleiro, dica do chefe e palpite dos agentes.
import { useEffect, useState } from 'react'
import Tabuleiro from './Tabuleiro.jsx'
import { CORES, NOME_TIME, legenda } from './comum.js'
import { TIMES, problemaDaDica } from './motor.js'

const botao = 'w-full rounded-2xl p-4 font-display text-lg font-extrabold disabled:opacity-35'

function Lobby({ visao, eu, enviar }) {
  const meu = visao.pessoas.find((p) => p.id === eu)
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {TIMES.map((t) => (
          <div key={t} className="flex flex-col gap-2 rounded-2xl border-2 bg-surface p-2" style={{ borderColor: CORES[t] }}>
            <p className="text-center font-display text-lg font-extrabold" style={{ color: CORES[t] }}>{NOME_TIME[t]}</p>
            <ul className="flex min-h-[5rem] flex-col gap-1 text-sm">
              {visao.pessoas.filter((p) => p.time === t).map((p) => (
                <li key={p.id} className="truncate rounded-lg bg-white/5 px-2 py-1">{p.chefe ? '🕵️ ' : ''}{p.nome}{p.id === eu && ' (você)'}</li>
              ))}
            </ul>
            <button type="button" className="rounded-xl bg-white/10 p-2 text-sm font-bold disabled:opacity-35" disabled={meu?.time === t && !meu.chefe} onClick={() => enviar({ t: 'time', time: t, chefe: false })}>Ser agente</button>
            <button type="button" className="rounded-xl bg-white/10 p-2 text-sm font-bold disabled:opacity-35" disabled={meu?.time === t && meu.chefe} onClick={() => enviar({ t: 'time', time: t, chefe: true })}>Ser chefe 🕵️</button>
          </div>
        ))}
      </div>
      <button type="button" className={`${botao} bg-accent text-black`} disabled={!!visao.impedimento} onClick={() => enviar({ t: 'comecar' })}>{visao.impedimento || `Começar com ${visao.pessoas.length}`}</button>
    </div>
  )
}

function DarDica({ jogo, enviar }) {
  const [palavra, setPalavra] = useState('')
  const [numero, setNumero] = useState(1)
  const problema = palavra ? problemaDaDica(jogo, palavra) : ''
  return (
    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (!problemaDaDica(jogo, palavra)) enviar({ t: 'dica', palavra, numero }) }}>
      <div className="flex gap-2">
        <input aria-label="Sua dica" value={palavra} onChange={(e) => setPalavra(e.target.value)} maxLength={20} placeholder="Uma palavra" className="min-w-0 flex-1 rounded-xl bg-surface p-3 text-lg font-bold" />
        <select aria-label="Quantas cartas" value={numero} onChange={(e) => setNumero(Number(e.target.value))} className="rounded-xl bg-surface p-3 text-lg font-bold">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      {problema && <p className="text-sm text-danger">{problema}</p>}
      <button className={`${botao} bg-accent text-black`} disabled={!palavra.trim() || !!problema}>Mandar a dica</button>
    </form>
  )
}

export default function Painel({ visao, eu, chave, enviar }) {
  const jogo = visao.jogo
  const [marcada, setMarcada] = useState(null)
  useEffect(() => setMarcada(null), [jogo?.turno, jogo?.palpites])
  const meu = visao.pessoas.find((p) => p.id === eu)
  const minhaVez = jogo && meu?.time === jogo.vez
  useEffect(() => { if (minhaVez) navigator.vibrate?.(120) }, [minhaVez, jogo?.fase])
  if (!jogo) return <Lobby visao={visao} eu={eu} enviar={enviar} />
  const mandar = (m) => enviar({ ...m, turno: jogo.turno })
  const adivinho = minhaVez && !meu.chefe && jogo.fase === 'palpite'

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-stretch gap-2">
        {TIMES.map((t) => (
          <div key={t} className="flex flex-1 items-center justify-between rounded-2xl px-3 py-1.5" style={{ background: `${CORES[t]}${jogo.vez === t ? '44' : '18'}`, outline: jogo.vez === t ? `2px solid ${CORES[t]}` : 'none' }}>
            <span className="text-sm font-bold" style={{ color: CORES[t] }}>{NOME_TIME[t]}{meu?.time === t && ' · você'}</span>
            <span className="font-display text-2xl font-extrabold">{jogo.faltam[t]}</span>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border-strong bg-surface p-3 text-center" aria-live="polite">
        {jogo.dica
          ? <p className="font-display text-3xl font-extrabold" style={{ color: CORES[jogo.vez] }}>{jogo.dica.palavra} · {jogo.dica.numero}</p>
          : <p className="font-bold">{legenda(visao)}</p>}
        <p className="text-xs text-secondary">{meu?.chefe ? 'Você é o chefe: só você vê as cores.' : 'Você é agente de campo.'}</p>
      </div>
      <Tabuleiro jogo={jogo} chave={chave} marcada={marcada} aoTocar={adivinho ? setMarcada : undefined} />
      <div className="mt-auto flex flex-col gap-2">
        {jogo.fase === 'dica' && minhaVez && meu.chefe && <DarDica jogo={jogo} enviar={mandar} />}
        {adivinho && (
          <>
            <button type="button" className={`${botao} bg-accent text-black`} disabled={marcada === null} onClick={() => mandar({ t: 'abrir', i: marcada })}>{marcada === null ? 'Toque numa palavra' : `Abrir ${jogo.palavras[marcada]}`}</button>
            {jogo.palpites > 0 && <button type="button" className={`${botao} bg-white/10`} onClick={() => mandar({ t: 'parar' })}>Parar por aqui</button>}
          </>
        )}
        {jogo.fase === 'fim' && <button type="button" className={`${botao} bg-accent text-black`} onClick={() => enviar({ t: 'lobby' })}>Jogar de novo</button>}
      </div>
    </div>
  )
}
