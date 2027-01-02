// A tela de cada jogador: a mesa resumida, as suas cartas e o que dá pra fazer agora.
import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Coins } from 'lucide-react'
import Carta from './Carta.jsx'
import { ACOES, MIN_JOGADORES, PAPEIS } from './motor.js'
import { legenda, nomeDe } from './comum.js'

const botao = 'w-full rounded-2xl p-3 font-display text-lg font-extrabold disabled:opacity-30'

function Moedas({ n }) {
  return <span className="inline-flex items-center gap-1 text-[#ffc857]" aria-label={`${n} moedas`}><Coins aria-hidden="true" className="h-[1em] w-[1em]" />{n}</span>
}

export function Jogador({ p, ativo, eu, grande = false }) {
  const fora = p.cartas.every((c) => c.morta)
  return (
    <motion.div animate={{ scale: ativo ? 1.04 : 1 }} className={`rounded-2xl border-2 bg-surface ${grande ? 'p-4' : 'p-2'} ${ativo ? 'border-accent' : 'border-transparent'} ${fora ? 'opacity-40' : ''}`}>
      <p className={`truncate font-display font-extrabold ${grande ? 'text-3xl' : 'text-sm'}`}>{p.nome}{eu && ' (você)'}</p>
      <div className="mt-1 flex items-end justify-between gap-1">
        <span className={`font-black ${grande ? 'text-4xl' : 'text-lg'}`}><Moedas n={p.moedas} /></span>
        <span className="flex gap-1">
          {p.cartas.map((c, i) => <Carta key={i} papel={c.p} morta={c.morta} mini={!grande} className={grande ? 'w-24' : 'w-8'} />)}
        </span>
      </div>
    </motion.div>
  )
}

function Lobby({ visao, eu, enviar }) {
  const dono = visao.pessoas[0]?.id === eu
  const poucos = visao.pessoas.length < MIN_JOGADORES
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-2">
        {visao.pessoas.map((p) => (
          <motion.li key={p.id} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} className="truncate rounded-2xl bg-surface p-4 text-center font-display text-lg font-extrabold">{p.nome}{p.id === eu && ' (você)'}</motion.li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2">{Object.keys(PAPEIS).map((k) => <Carta key={k} papel={k} comPoder className="w-[31%]" />)}</div>
      {dono
        ? <button type="button" className={`${botao} bg-accent text-black`} disabled={poucos} onClick={() => enviar({ t: 'comecar' })}>{poucos ? `Faltam ${MIN_JOGADORES - visao.pessoas.length} pra começar` : `Começar com ${visao.pessoas.length}`}</button>
        : <p className="text-center text-secondary">Esperando {visao.pessoas[0]?.nome ?? 'alguém'} começar…</p>}
    </div>
  )
}

function Acoes({ jogo, eu, enviar }) {
  const meu = jogo.jogadores.find((p) => p.id === eu)
  const [tipo, setTipo] = useState(null)
  const obrigado = meu.moedas >= 10
  const escolher = (k) => (ACOES[k].alvo ? setTipo(k) : enviar({ t: 'agir', tipo: k }))
  if (tipo) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-center font-bold">{ACOES[tipo].nome}: em quem?</p>
        {jogo.jogadores.filter((p) => p.id !== eu && p.cartas.some((c) => !c.morta)).map((p) => (
          <button key={p.id} type="button" className={`${botao} bg-danger text-white`} onClick={() => enviar({ t: 'agir', tipo, alvo: p.id })}>{p.nome} · {p.moedas} moedas</button>
        ))}
        <button type="button" className="p-2 text-secondary" onClick={() => setTipo(null)}>Voltar</button>
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {Object.entries(ACOES).map(([k, a]) => (
        <button key={k} type="button" disabled={(obrigado && k !== 'golpe') || (a.custo ?? 0) > meu.moedas} onClick={() => escolher(k)}
          className="rounded-2xl border-2 bg-surface p-2 text-left disabled:opacity-30" style={{ borderColor: a.papel ? PAPEIS[a.papel].cor : '#ffffff22' }}>
          <span className="block font-display text-base font-extrabold leading-tight">{a.nome}</span>
          <span className="block text-xs text-secondary">{a.efeito}</span>
          {a.papel && <span className="block text-[10px] font-bold uppercase" style={{ color: PAPEIS[a.papel].cor }}>{PAPEIS[a.papel].nome}</span>}
        </button>
      ))}
    </div>
  )
}

function Troca({ opcoes, enviar }) {
  const [marcadas, setMarcadas] = useState([])
  const marcar = (i) => setMarcadas((a) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i].slice(-opcoes.ficam)))
  return (
    <div className="flex flex-col gap-2">
      <p className="text-center font-bold">Escolha {opcoes.ficam} pra ficar</p>
      <div className="flex justify-center gap-2">
        {opcoes.opcoes.map((p, i) => (
          <button key={i} type="button" aria-pressed={marcadas.includes(i)} onClick={() => marcar(i)} className={`w-[23%] rounded-2xl ${marcadas.includes(i) ? '-translate-y-2 ring-4 ring-accent' : ''}`}><Carta papel={p} className="w-full" /></button>
        ))}
      </div>
      <button type="button" className={`${botao} bg-accent text-black`} disabled={marcadas.length !== opcoes.ficam} onClick={() => enviar({ t: 'trocar', indices: marcadas })}>Ficar com essas</button>
    </div>
  )
}

export default function Painel({ visao, voce, enviar }) {
  const jogo = visao.jogo
  const eu = voce.id
  const minhaVez = jogo?.fase === 'acao' && jogo.vez === eu
  const perco = jogo?.fase === 'perder' && jogo.perder.quem === eu
  const reajo = !!jogo?.esperando.includes(eu)
  useEffect(() => { if (minhaVez || perco || reajo) navigator.vibrate?.(120) }, [minhaVez, perco, reajo])
  if (!jogo) return <Lobby visao={visao} eu={eu} enviar={enviar} />
  const responder = (m) => enviar({ ...m, pergunta: jogo.pergunta })

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {jogo.jogadores.filter((p) => p.id !== eu).map((p) => <Jogador key={p.id} p={p} ativo={jogo.vez === p.id && jogo.fase !== 'fim'} />)}
      </div>
      <div className="rounded-2xl border border-border-strong bg-surface p-3 text-center" aria-live="polite">
        <motion.p key={legenda(visao)} initial={{ y: 10, scale: 0.96 }} animate={{ y: 0, scale: 1 }} className="font-display text-xl font-extrabold">{legenda(visao)}</motion.p>
        <p className="mt-1 text-xs text-secondary">{jogo.log.at(-1)}</p>
      </div>

      {voce.cartas && (
        <div>
          <p className="mb-1 text-center text-sm font-bold">Suas cartas · <Moedas n={jogo.jogadores.find((p) => p.id === eu)?.moedas} /></p>
          <div className="flex justify-center gap-3">
            {voce.cartas.map((c, i) => (
              <motion.button key={`${i}-${c.p}`} type="button" disabled={!perco || c.morta} onClick={() => enviar({ t: 'perder', i })} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} className={`rounded-2xl ${perco && !c.morta ? 'ring-4 ring-danger' : ''}`}>
                <Carta papel={c.p} morta={c.morta} comPoder className="w-32" />
              </motion.button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2">
        {perco && <p className="text-center font-bold text-danger">Toque na carta que você vai perder.</p>}
        {minhaVez && <Acoes jogo={jogo} eu={eu} enviar={enviar} />}
        {voce.opcoes && <Troca opcoes={voce.opcoes} enviar={enviar} />}
        {reajo && (
          <>
            {voce.duvidar && <button type="button" className={`${botao} bg-danger text-white`} onClick={() => responder({ t: 'duvidar' })}>É MENTIRA!</button>}
            {voce.bloquear.map((p) => <button key={p} type="button" className={`${botao} text-black`} style={{ background: PAPEIS[p].cor }} onClick={() => responder({ t: 'bloquear', papel: p })}>Barrar como {PAPEIS[p].nome}</button>)}
            <button type="button" className={`${botao} bg-white/10`} onClick={() => responder({ t: 'passar' })}>Deixa passar</button>
            <p className="text-center text-xs text-muted">Passa sozinho em 25 s.</p>
          </>
        )}
        {jogo.esperando.length > 0 && !reajo && <p className="text-center text-secondary">Esperando {jogo.esperando.map((id) => nomeDe(visao, id)).join(', ')}…</p>}
        {jogo.fase === 'fim' && (visao.pessoas[0]?.id === eu
          ? <button type="button" className={`${botao} bg-accent text-black`} onClick={() => enviar({ t: 'lobby' })}>Jogar de novo</button>
          : <p className="text-center text-secondary">Esperando {visao.pessoas[0]?.nome} chamar outra partida…</p>)}
      </div>
    </div>
  )
}
