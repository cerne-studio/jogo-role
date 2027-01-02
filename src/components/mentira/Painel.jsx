// A tela do jogador no celular: a própria mão, jogar ou duvidar, e um resumo da mesa (dá pra jogar sem TV).
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import MesaCelular from './MesaCelular.jsx'
import Retrato from './Retrato.jsx'
import { CAMARAS, MAX_POR_JOGADA, MIN_JOGADORES, PLURAIS, dizer } from './motor.js'
import { desenharCarta, logoPronto, rotuloDaCarta, temLogo } from './cena/cartas.js'
import { CORES, ROTULOS } from './cena/bichos.js'
import { legenda, nomeDe, useDepois } from './comum.js'

const imagens = {}
// só guarda no cache a carta já com o logo
export const imagemDaCarta = (v) => imagens[v] ?? (temLogo() ? (imagens[v] = desenharCarta(v).toDataURL()) : desenharCarta(v).toDataURL())

export function Camaras({ disparos, vivo = true }) {
  return (
    <span className="inline-flex gap-1" aria-label={`${disparos} de ${CAMARAS} gatilhos puxados`}>
      {Array.from({ length: CAMARAS }, (_, i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${!vivo ? 'bg-danger' : i < disparos ? 'bg-white/25' : 'bg-[#ffc933]'}`} />
      ))}
    </span>
  )
}

const botao = 'w-full rounded-2xl p-4 font-display text-xl font-extrabold disabled:opacity-35'

export default function Painel({ visao, eu, mao, enviar }) {
  const [, setComLogo] = useState(false)
  useEffect(() => { logoPronto.then(() => setComLogo(true)) }, [])
  const jogo = visao.jogo
  const [escolhidas, setEscolhidas] = useState([])
  const minhas = useRef([])
  useEffect(() => setEscolhidas([]), [jogo?.turno])
  const veredito = useDepois(`${jogo?.rodada}:${jogo?.fase}`, jogo?.fase === 'revelando' ? 2600 : 0)
  const euNoJogo = jogo?.jogadores.find((j) => j.id === eu)
  const minhaVez = jogo?.fase === 'jogando' && jogo.vez === eu
  useEffect(() => { if (minhaVez) navigator.vibrate?.(120) }, [minhaVez])
  useEffect(() => { if (jogo?.fase === 'disparo' && jogo.tiro.de === eu) navigator.vibrate?.(jogo.tiro.fatal ? [300, 80, 300] : 60) }, [jogo?.fase, jogo?.tiro, eu])

  if (!jogo) {
    const dono = visao.pessoas[0]?.id === eu
    const meu = visao.pessoas.find((p) => p.id === eu)
    return (
      <div className="flex flex-col gap-3">
        {/* a tripulação: cada um com o seu retrato, em cartaz de procurado */}
        <ul className="grid grid-cols-2 gap-3">
          {visao.pessoas.map((p) => (
            <motion.li key={`${p.id}-${p.bicho}`} initial={{ opacity: 0, scale: 0.6, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}
              className="flex flex-col items-center gap-1 rounded-3xl border-2 bg-surface px-2 py-4" style={{ borderColor: p.id === eu ? CORES[p.bicho] : 'transparent', background: `radial-gradient(circle at 50% 30%, ${CORES[p.bicho]}55, transparent 70%), var(--bg-surface)` }}>
              <Retrato bicho={p.bicho} className="h-24 w-24" />
              <span className="mt-2 max-w-full truncate font-display text-lg font-extrabold">{p.nome}{p.id === eu && ' (você)'}</span>
              <span className="text-xs text-secondary">{ROTULOS[p.bicho]}</span>
            </motion.li>
          ))}
        </ul>
        {meu && <button type="button" className={`${botao} bg-white/10`} onClick={() => enviar({ t: 'bicho' })}>Trocar de bicho</button>}
        {dono
          ? <button type="button" className={`${botao} bg-accent text-black`} disabled={visao.pessoas.length < MIN_JOGADORES} onClick={() => enviar({ t: 'comecar' })}>{visao.pessoas.length < MIN_JOGADORES ? 'Esperando mais gente…' : `Começar com ${visao.pessoas.length}`}</button>
          : <p className="text-center text-secondary">Esperando {visao.pessoas[0]?.nome ?? 'alguém'} começar…</p>}
      </div>
    )
  }

  const alternar = (i) => setEscolhidas((a) => (a.includes(i) ? a.filter((x) => x !== i) : a.length < MAX_POR_JOGADA ? [...a, i] : a))
  const mandar = (m) => {
    if (m.t === 'jogar') minhas.current = m.cartas.map((i) => mao[i]) // para virarem no caminho até a mesa
    enviar({ ...m, turno: jogo.turno })
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="rounded-2xl border border-[#b8860b] bg-surface p-3 text-center">
        <p className="text-xs uppercase tracking-widest text-secondary">Rodada {jogo.rodada} · mesa de</p>
        <p className="font-display text-4xl font-extrabold text-[#ffc933]">{PLURAIS[jogo.mesa]}</p>
        <p className="mt-1 min-h-[3rem] text-lg font-semibold" aria-live="polite">{legenda(visao, veredito)}</p>
      </div>

      {/* zoom: na sua vez a mesa afasta e a sua mão vem para a frente */}
      <motion.div animate={{ scale: minhaVez ? 0.84 : 1, marginTop: minhaVez ? -18 : 0, marginBottom: minhaVez ? -26 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }}>
        <MesaCelular visao={visao} eu={eu} minhas={minhas.current} veredito={veredito} imagem={imagemDaCarta} />
      </motion.div>

      <div className="mt-auto flex flex-col gap-3 pt-2">
        {jogo.fase === 'fim' && (visao.pessoas[0]?.id === eu
          ? <button type="button" className={`${botao} bg-accent text-black`} onClick={() => enviar({ t: 'lobby' })}>Jogar de novo</button>
          : <p className="text-center text-secondary">Esperando {visao.pessoas[0]?.nome} chamar outra partida…</p>)}
        {jogo.fase !== 'fim' && euNoJogo && !euNoJogo.vivo && <p className="text-center text-lg font-bold text-danger">Você caiu. Agora é torcer (ou secar).</p>}
        {jogo.fase !== 'fim' && euNoJogo?.vivo && (
          <>
            <motion.div className="relative z-30 flex origin-bottom justify-center gap-1.5" aria-label="Suas cartas" initial={false} animate={{ scale: minhaVez ? 1 : 0.78, opacity: minhaVez ? 1 : 0.75 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}>
              {mao.map((c, i) => (
                <button key={`${jogo.rodada}-${i}`} type="button" aria-pressed={escolhidas.includes(i)} aria-label={rotuloDaCarta(c)} disabled={!minhaVez || jogo.obrigado} onClick={() => alternar(i)}
                  className={`w-[18.5%] max-w-[84px] rounded-lg transition-transform ${escolhidas.includes(i) ? '-translate-y-4 ring-4 ring-accent' : ''}`}>
                  <img src={imagemDaCarta(c)} alt="" className="w-full rounded-lg" />
                </button>
              ))}
              {!mao.length && <p className="py-6 text-secondary">Sem cartas: você está a salvo nesta mão.</p>}
            </motion.div>
            {minhaVez ? (
              <div className="flex gap-2">
                {jogo.ultima && <button type="button" className={`${botao} bg-danger`} onClick={() => mandar({ t: 'duvidar' })}>DUVIDO!</button>}
                {!jogo.obrigado && <button type="button" className={`${botao} bg-accent text-black`} disabled={!escolhidas.length} onClick={() => mandar({ t: 'jogar', cartas: escolhidas })}>{escolhidas.length ? `É ${dizer(escolhidas.length, jogo.mesa)}` : 'Escolha até 3'}</button>}
              </div>
            ) : <p className="py-4 text-center text-secondary">{jogo.fase === 'jogando' ? 'Espere a sua vez… e faça cara de paisagem.' : 'Olho na mesa!'}</p>}
          </>
        )}
      </div>
    </div>
  )
}
