// Desenha o passo do tutorial a partir das peças "tipo:conteúdo" de roteiros.js.
import { motion } from 'motion/react'
import { ArrowDown, Check, Circle, Coins, Crosshair, Dices, Dumbbell, FileText, Flag, Globe, Hand, Heart, Mic, Mountain, Music, Package, Pencil, Rocket, Scale, School, Shield, Smartphone, Sparkles, Star, Store, Swords, Trophy, Vote, X } from 'lucide-react'

const ICONES = { circle: Circle, coins: Coins, crosshair: Crosshair, dices: Dices, dumbbell: Dumbbell, file: FileText, flag: Flag, globe: Globe, hand: Hand, heart: Heart, mic: Mic, mountain: Mountain, music: Music, package: Package, pencil: Pencil, rocket: Rocket, scale: Scale, school: School, shield: Shield, smartphone: Smartphone, sparkles: Sparkles, star: Star, store: Store, swords: Swords, trophy: Trophy, vote: Vote }
const CORES = ['#9d5cf0', '#3f9fd8', '#e4572e', '#2fae6b', '#e0a100', '#e0559b']
const entra = { hidden: { opacity: 0, y: 22, scale: 0.85 }, visible: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 260, damping: 20 } } }
const vaivem = (dur, atraso = 0) => ({ duration: dur, delay: atraso, repeat: Infinity, ease: 'easeInOut' })

function Cartas({ valor }) {
  return <div className="flex justify-center">{valor.split(',').map((c, i, todas) => (
    <motion.div key={i} initial={{ opacity: 0, y: -90, rotate: -40 }} animate={{ opacity: 1, y: 0, rotate: (i - (todas.length - 1) / 2) * 7 }} transition={{ delay: 0.25 + i * 0.16, type: 'spring', stiffness: 220, damping: 18 }}
      className={`-mx-0.5 grid h-20 w-14 place-items-center rounded-lg border-2 font-display text-2xl font-extrabold shadow-xl ${c === '?' ? 'border-[#d9a441] bg-[#2a1b45] text-[#d9a441]' : 'border-black/20 bg-[#fbebd3] text-[#14101c]'}`}>{c}</motion.div>
  ))}</div>
}

function Pessoas({ valor }) {
  return <div className="flex flex-wrap justify-center gap-3">{valor.split(',').map((bruto, i) => {
    const vez = bruto.endsWith('*'), nome = bruto.replace('*', '')
    return <motion.div key={i} variants={entra} className="flex flex-col items-center gap-1">
      <motion.span animate={vez ? { y: [0, -8, 0] } : { y: 0 }} transition={vaivem(1.1, i * 0.15)} className={`grid h-12 w-12 place-items-center rounded-full font-display text-xl font-extrabold text-white shadow-lg ${vez ? 'ring-4 ring-lime' : ''}`} style={{ background: CORES[i % CORES.length] }}>{nome[0]}</motion.span>
      <span className="text-xs font-bold text-white/85">{nome}</span>
    </motion.div>
  })}</div>
}

function Tela({ valor, tv }) {
  const [titulo, ...linhas] = valor.split('|')
  return <motion.div variants={entra} className={tv ? 'w-56 rounded-xl border-4 border-[#0d0b10] bg-[#241a3a] p-3 text-center shadow-2xl' : 'w-28 rounded-[18px] border-4 border-[#0d0b10] bg-[#181322] px-2 py-3 text-center shadow-2xl'}>
    <p className={`font-display font-extrabold leading-tight text-[#ffd23a] ${tv ? 'text-lg' : 'text-sm'}`}>{titulo}</p>
    {linhas.map((l, i) => l.startsWith('[')
      ? <motion.p key={i} animate={{ scale: [1, 1.09, 1] }} transition={vaivem(1.3, 0.6 + i * 0.2)} className="mt-2 rounded-lg bg-lime px-1 py-1 text-[11px] font-extrabold text-black">{l.slice(1, -1)}</motion.p>
      : <p key={i} className="mt-1 text-[12px] leading-snug text-white/85">{l}</p>)}
  </motion.div>
}

function Peca({ peca }) {
  const corte = peca.indexOf(':')
  const tipo = corte < 0 ? peca : peca.slice(0, corte)
  const valor = corte < 0 ? '' : peca.slice(corte + 1)
  if (tipo === 'cartas') return <Cartas valor={valor} />
  if (tipo === 'pessoas') return <Pessoas valor={valor} />
  if (tipo === 'cel' || tipo === 'tv') return <Tela valor={valor} tv={tipo === 'tv'} />
  if (tipo === 'seta') return <motion.span variants={entra}><motion.span className="block" animate={{ y: [0, 6, 0] }} transition={vaivem(0.9)}><ArrowDown className="h-7 w-7 text-[#ffb71c]" /></motion.span></motion.span>
  if (tipo === 'balao') return <motion.p variants={entra} className="relative max-w-[16rem] rounded-2xl bg-white px-4 py-2 text-center font-display text-lg font-extrabold leading-tight text-[#14101c] shadow-xl after:absolute after:-top-2 after:left-6 after:border-x-8 after:border-b-8 after:border-x-transparent after:border-b-white">{valor}</motion.p>
  if (tipo === 'sim' || tipo === 'nao') {
    const Sinal = tipo === 'sim' ? Check : X
    return <motion.p variants={entra} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-extrabold text-white shadow-lg ${tipo === 'sim' ? 'bg-[#1f8f4e]' : 'bg-[#c9303e]'}`}><Sinal className="h-4 w-4 shrink-0" />{valor}</motion.p>
  }
  if (tipo === 'selo') return <motion.p variants={entra} className="rounded-full bg-[#ffb71c] px-4 py-1.5 text-sm font-extrabold text-[#14101c] shadow-lg">{valor}</motion.p>
  if (tipo === 'tempo') return <motion.div variants={entra} className="relative grid h-20 w-20 place-items-center">
    <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90"><circle cx="20" cy="20" r="17" fill="#181322" stroke="#ffffff22" strokeWidth="4" /><motion.circle cx="20" cy="20" r="17" fill="none" stroke="#ffb71c" strokeWidth="4" initial={{ pathLength: 1 }} animate={{ pathLength: 0.08 }} transition={{ duration: 7, ease: 'linear' }} /></svg>
    <span className="relative font-display text-xl font-extrabold text-white">{valor}s</span>
  </motion.div>
  const [um, dois] = valor.split('|')
  if (tipo === 'pontos') return <motion.div variants={entra} className="flex flex-col items-center"><motion.span animate={{ y: [0, -7, 0], scale: [1, 1.12, 1] }} transition={vaivem(1.4)} className="font-display text-4xl font-extrabold text-lime drop-shadow-[0_3px_0_rgba(0,0,0,.6)]">{um}</motion.span><span className="text-xs font-bold text-white/85">{dois}</span></motion.div>
  const Icone = ICONES[um] ?? Star
  return <motion.div variants={entra} className="flex w-24 flex-col items-center gap-1 text-center">
    <motion.span animate={{ rotate: [0, -7, 7, 0] }} transition={vaivem(2.4)} className="grid h-16 w-16 place-items-center rounded-2xl bg-[#fbebd3] text-[#14101c] shadow-[5px_6px_0_rgba(0,0,0,.45)]"><Icone className="h-8 w-8" /></motion.span>
    <span className="text-xs font-bold leading-tight text-white">{dois}</span>
  </motion.div>
}

export default function Cena({ linhas }) {
  return <motion.div initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.45, delayChildren: 0.15 } } }} className="flex h-full flex-col items-center justify-center gap-4 p-3">
    {linhas.map((linha, i) => <motion.div key={i} variants={{ visible: { transition: { staggerChildren: 0.25 } } }} className="flex w-full flex-wrap items-center justify-center gap-3">
      {linha.map((peca, j) => <Peca key={j} peca={peca} />)}
    </motion.div>)}
  </motion.div>
}
