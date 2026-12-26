import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CAPAS, LOGO as logoRole } from '../assets/role/index.js'
import { Gamepad2, Lightbulb, Skull, Users, Theater, Hash, HelpCircle, Ban, Target, StickyNote, Milk, TrendingUp, Brain, Layers, MessageCircleQuestion, Trophy, Smartphone, Share2, User, Monitor } from 'lucide-react'
import { observarAuth, temSupabase, usuarioAtual } from '../lib/supabase.js'
import EspacoAnuncio from './EspacoAnuncio.jsx'
import PrivacidadeModal from './PrivacidadeModal.jsx'
import { LARGURA } from './core/Tela.jsx'

// secao: 'celulares' (cada um no seu celular), 'passa' (um celular passando de mão em mão), 'solo'
const GAMES_BASE = [
  {
    id: 'draft',
    nome: 'Draft FC',
    desc: 'Monte seu time sorteando letras, escolha a tática e dispute o campeonato contra os amigos e clubes reais.',
    descBanner: 'Sorteie letras, monte o time e dispute o campeonato.',
    icon: Trophy,
    minPlayers: 1,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#f59e0b',
    tag: '1 a 8 jogadores',
    destaque: true,
  },
  {
    id: 'party',
    nome: 'Brasil Party',
    desc: 'Jogo de tabuleiro 3D em Santos: ande, junte moedas, compre troféus e dispute minigames. A TV mostra, cada um joga no celular.',
    icon: Trophy,
    minPlayers: 1,
    multiDispositivo: true,
    secao: 'celulares',
    cor: 'from-emerald-500 to-sky-600',
    tag: '1 a 4 · TV + celulares',
  },
  {
    id: 'kart',
    nome: 'Nitro Rumble',
    desc: 'Corrida de kart 3D: jogue na TV ou cada um na sua própria tela de celular.',
    icon: Gamepad2,
    minPlayers: 1,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#ff2f6d',
    tag: '1 a 8 na TV · até 4 sem TV',
  },
  {
    id: 'pdf',
    nome: 'P.D.F',
    desc: 'O juiz lê a pergunta e todo mundo responde com a pior carta que tem.',
    icon: Layers,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#ef4444',
    tag: '18+ · 3 a 20',
  },
  {
    id: 'manada',
    nome: 'Efeito Manada',
    desc: 'Adivinhe o que a maioria vai responder e fuja da Vaca Rosa.',
    icon: Milk,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#ec4899',
    tag: '3+ jogadores',
  },
  {
    id: 'themind',
    nome: 'The Mind',
    desc: 'Cooperativo e sem falar: jogue as cartas em ordem só na sintonia do grupo.',
    icon: Brain,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#8b5cf6',
    tag: '3+ jogadores',
  },
  {
    id: 'respostas',
    nome: 'Respostas sem Perguntas',
    desc: 'Você sabe a resposta, mas não sabe a pergunta. Revele palavras uma a uma: quanto menos revelar, mais pontos.',
    icon: MessageCircleQuestion,
    minPlayers: 2,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#22d3ee',
    tag: '2+ jogadores',
  },
  {
    id: 'hint',
    nome: 'HINT',
    desc: 'Dois times, uma roda de cartas. Faça seu time adivinhar falando, desenhando, na mímica ou cantarolando.',
    icon: Lightbulb,
    minPlayers: 4,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#facc15',
    tag: 'Times · 4 a 12',
  },
  {
    id: 'palpite-online',
    jogoOnline: 'palpite',
    capaDe: 'palpite',
    nome: 'Palpite',
    desc: 'Cada um chuta em segredo no próprio celular. Quem chega mais perto ganha ponto.',
    icon: Target,
    minPlayers: 2,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#14b8a6',
    tag: 'Online · 2 a 20',
  },
  {
    id: 'mimica-online',
    jogoOnline: 'mimica',
    capaDe: 'mimica',
    nome: 'Mímica',
    desc: 'A palavra aparece só no celular de quem faz a mímica.',
    icon: Theater,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#10b981',
    tag: 'Online · 3 a 20',
  },
  {
    id: 'tabu-online',
    jogoOnline: 'tabu',
    capaDe: 'tabu',
    nome: 'Tabu',
    desc: 'Descreva sem usar as proibidas. Um fiscal confere no celular.',
    icon: Ban,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#f97316',
    tag: 'Online · 3 a 20',
  },
  {
    id: 'papelitos-online',
    jogoOnline: 'papelitos',
    capaDe: 'papelitos',
    nome: 'Papelitos',
    desc: 'Cada um escreve no celular. Duas equipes, três rodadas.',
    icon: StickyNote,
    minPlayers: 4,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#eab308',
    tag: 'Online · 4 a 20',
  },
  {
    id: 'resistencia-online',
    jogoOnline: 'resistencia',
    capaDe: 'resistencia',
    nome: 'Resistência',
    desc: 'Papéis secretos em cada celular, votação e missões.',
    icon: Users,
    minPlayers: 5,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#ef4444',
    tag: 'Online · 5 a 10',
  },
  {
    id: 'quemsoueu-online',
    jogoOnline: 'quemsoueu',
    capaDe: 'quemsoueu',
    nome: 'Quem Sou Eu',
    desc: 'Todos veem seu personagem, menos você.',
    icon: HelpCircle,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#06b6d4',
    tag: 'Online · 3 a 20',
  },
  {
    id: 'nota-online',
    jogoOnline: 'nota',
    capaDe: 'nota',
    nome: 'Jogo da Nota',
    desc: 'Um dá a dica, o grupo chuta a nota de 0 a 10.',
    icon: Hash,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#a3e635',
    tag: 'Online · 3 a 20',
  },
  {
    id: 'impostor-online',
    jogoOnline: 'impostor',
    capaDe: 'impostor',
    nome: 'Impostor',
    desc: 'Conversem, votem em até todos os impostores e descubram quem é — com modos de palpite, direto e secreto.',
    icon: Skull,
    minPlayers: 3,
    multiDispositivo: true,
    secao: 'celulares',
    cor: '#f43f5e',
    tag: 'Online · 3 a 12',
  },
  {
    id: 'impostor',
    nome: 'Impostor',
    desc: 'Votem em todos os impostores, com modos de palpite, direto e secreto.',
    icon: Skull,
    minPlayers: 3,
    secao: 'passa',
    cor: '#f43f5e',
    tag: '3+ jogadores',
  },
  {
    id: 'resistencia',
    nome: 'A Resistência',
    desc: 'Leais contra traidores: missões, votação e sabotagem.',
    icon: Users,
    minPlayers: 5,
    secao: 'passa',
    cor: '#3b82f6',
    tag: '5 a 10',
  },
  {
    id: 'mimica',
    nome: 'Mímica',
    desc: 'Um mimica, o resto adivinha. Cronômetro e centenas de palavras.',
    icon: Theater,
    minPlayers: 3,
    secao: 'passa',
    cor: '#10b981',
    tag: '3+ jogadores',
  },
  {
    id: 'tabu',
    nome: 'Tabu',
    desc: 'Descreva a palavra sem falar as proibidas. Duplas rotativas.',
    icon: Ban,
    minPlayers: 3,
    secao: 'passa',
    cor: '#f97316',
    tag: '3+ jogadores',
  },
  {
    id: 'papelitos',
    nome: 'Papelitos',
    desc: 'Dois times, três rodadas: descrição, uma palavra e mímica com os mesmos papelitos.',
    icon: StickyNote,
    minPlayers: 4,
    secao: 'passa',
    cor: '#eab308',
    tag: '4+ jogadores',
  },
  {
    id: 'quemsoueu',
    nome: 'Quem Sou Eu',
    desc: 'Só você não vê seu personagem. Pergunte e descubra quem é.',
    icon: HelpCircle,
    minPlayers: 3,
    secao: 'passa',
    cor: '#06b6d4',
    tag: '3+ jogadores',
  },
  {
    id: 'nota',
    nome: 'Jogo da Nota',
    desc: 'Cada um recebe uma nota secreta e responde ao tema dela. Os outros tentam adivinhar.',
    icon: Hash,
    minPlayers: 3,
    secao: 'passa',
    cor: '#a3e635',
    tag: '3+ jogadores',
  },
  {
    id: 'palpite',
    nome: 'Palpite',
    desc: 'Perguntas impossíveis de saber. Quem chega mais perto ganha ponto.',
    icon: Target,
    minPlayers: 2,
    secao: 'passa',
    cor: '#14b8a6',
    tag: '2+ jogadores',
  },
  {
    id: 'carreira',
    nome: 'Carreira NBA',
    desc: 'Do college ao Hall da Fama: draft, contratos, playoffs e recordes. Salva sozinho.',
    icon: TrendingUp,
    minPlayers: 1,
    secao: 'solo',
    cor: '#fb923c',
    tag: 'Solo',
  },
]

// cada jogo recebe a capa de mesmo id
const GAMES = GAMES_BASE.map((g) => ({ ...g, capa: CAPAS[g.capaDe ?? g.id] }))

const SECOES = [
  { id: 'celulares', titulo: 'Cada um no seu celular', icon: Smartphone, dica: 'Entra com código de sala' },
  { id: 'passa', titulo: 'Um celular, passa de mão em mão', icon: Share2, dica: 'Todo mundo na mesma mesa' },
  { id: 'solo', titulo: 'Pra jogar sozinho', icon: User, dica: 'No seu ritmo' },
]

function IconeJogo({ icon: Icon, cor, tam = 48 }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-2xl"
      style={{ width: tam, height: tam, background: `${cor}22`, boxShadow: `inset 0 0 0 1px ${cor}40` }}
    >
      <Icon style={{ color: cor, width: tam * 0.5, height: tam * 0.5 }} />
    </div>
  )
}

// Banner do Draft FC: fundo verde escuro, texto numa coluna à esquerda e a arte à direita (cortada sem deformar)
function Destaque({ game, onSelect }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onSelect(game)}
      className="relative flex min-h-[188px] w-full overflow-hidden rounded-3xl border border-white/10 bg-[#04251a] text-left lg:min-h-[240px]"
    >
      <img
        src={game.capa}
        alt=""
        className="absolute inset-y-0 right-0 h-full w-[72%] object-cover object-[78%_50%]"
        style={{ maskImage: 'linear-gradient(to right, transparent 0%, #000 38%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 38%)' }}
      />
      <div className="relative flex w-[54%] flex-col justify-between p-5 lg:w-[44%] lg:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-accent lg:text-sm">{game.tag}</span>
          <h2 className="mt-3 text-[26px] font-black leading-none tracking-tight lg:text-4xl">{game.nome}</h2>
          <p className="mt-2 text-[12px] leading-snug text-white/75 lg:text-base">{game.descBanner ?? game.desc}</p>
        </div>
        <span className="mt-4 inline-flex w-fit rounded-full bg-accent px-5 py-2 text-xs font-extrabold uppercase tracking-wide text-black">Jogar</span>
      </div>
    </motion.button>
  )
}

// Topo do cartão: a capa do jogo quando existe; senão um bloco na cor do jogo com o ícone grande (mesma proporção 3:2)
function TopoCartao({ game, larga }) {
  const caixa = larga ? 'w-[42%] shrink-0 self-stretch lg:aspect-[3/2] lg:w-full' : 'aspect-[3/2] w-full'
  if (game.capa) {
    return <img src={game.capa} alt="" loading="lazy" decoding="async" className={`${caixa} object-cover`} />
  }
  const Icon = game.icon
  return (
    <div
      className={`relative flex ${caixa} items-center justify-center overflow-hidden`}
      style={{ background: `linear-gradient(135deg, ${game.cor}55, ${game.cor}14 70%)` }}
    >
      <Icon className="absolute -bottom-4 -right-3 h-24 w-24 opacity-20" style={{ color: game.cor }} strokeWidth={1.4} />
      <Icon className="relative h-9 w-9" style={{ color: game.cor }} strokeWidth={1.8} />
    </div>
  )
}

function Cartao({ game, i, onSelect, larga }) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.04 * i, type: 'spring', stiffness: 300, damping: 26 }}
      whileTap={{ scale: 0.97 }}
      onClick={() => onSelect(game)}
      className={`overflow-hidden rounded-2xl border border-border bg-surface text-left transition-colors hover:border-border-strong ${larga ? 'col-span-2 flex lg:col-span-1 lg:block' : ''}`}
    >
      <TopoCartao game={game} larga={larga} />
      <div className={`p-3.5 ${larga ? 'flex min-w-0 flex-1 flex-col justify-center lg:block' : ''}`}>
        <h3 className="text-[15px] font-bold leading-tight tracking-tight">{game.nome}</h3>
        <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-secondary">{game.desc}</p>
        <span className="mt-2.5 inline-block text-[10px] font-semibold uppercase tracking-widest" style={{ color: game.cor }}>
          {game.tag}
        </span>
      </div>
    </motion.button>
  )
}

// as duas telas da Home: cada uma mostra só os jogos daquele jeito de jogar
const MODOS = [
  { id: 'celular', rotulo: 'Um celular', icon: Share2, secoes: ['passa', 'solo'], frase: 'Um aparelho só, passando de mão em mão.' },
  { id: 'online', rotulo: 'Online', icon: Smartphone, secoes: ['celulares'], frase: 'Cada um no seu celular, com código de sala.' },
]

export default function Home({ modo, onModo, onSelectGame, onAccount, onTv }) {
  const atual = MODOS.find((m) => m.id === modo) ?? MODOS[0]
  const jogos = GAMES.filter((g) => atual.secoes.includes(g.secao))
  const destaque = jogos.find((g) => g.destaque)
  const [temConta, setTemConta] = useState(false)
  const [privacidade, setPrivacidade] = useState(false)

  useEffect(() => {
    let cancelado = false
    if (!temSupabase) return undefined
    usuarioAtual().then((user) => {
      if (!cancelado) setTemConta(Boolean(user && !user.is_anonymous))
    })
    return observarAuth((user) => {
      if (!cancelado) setTemConta(Boolean(user && !user.is_anonymous))
    })
  }, [])

  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden px-5 pb-14 pt-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(255,186,56,0.14),transparent_70%)]" />
      <div className={`relative mx-auto w-full max-w-md lg:max-w-4xl xl:max-w-[clamp(72rem,75vw,90rem)]`}>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }} className="lg:grid lg:grid-cols-[auto_1fr_auto] lg:items-center">
          <div className="flex items-start justify-between gap-4 lg:contents">
            <img src={logoRole} alt="Rolê" className="h-auto w-28" />
            <div className="flex items-center gap-2 lg:col-start-3 lg:row-start-1"><button onClick={onTv} className="hidden items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-secondary transition-colors hover:bg-white/5 hover:text-primary [@media(min-width:900px)_and_(min-height:500px)]:inline-flex"><Monitor className="h-3.5 w-3.5" />Modo TV</button><button onClick={onAccount} className="rounded-lg px-2 py-1 text-xs font-medium text-secondary transition-colors hover:bg-white/5 hover:text-primary">{temConta ? 'Minha conta' : 'Entrar'}</button></div>
          </div>
          <h1 className="sr-only">Jogo do Rolê</h1>
          <div role="group" aria-label="Como vocês vão jogar" className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1 lg:col-start-2 lg:row-start-1 lg:mt-0 lg:w-[360px] lg:justify-self-center">
            {MODOS.map((m) => {
              const ativo = m.id === atual.id
              const Icone = m.icon
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => onModo(m.id)}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold tracking-tight transition-colors ${ativo ? 'bg-accent text-black' : 'text-secondary hover:bg-white/5 hover:text-primary'}`}
                >
                  <Icone className="h-4 w-4 shrink-0" />
                  {m.rotulo}
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-sm text-secondary lg:col-span-3">{atual.frase} {jogos.length} jogos.</p>
        </motion.div>

        {destaque && (
          <div className="mt-7">
            <Destaque game={destaque} onSelect={onSelectGame} />
          </div>
        )}

        {SECOES.filter((s) => atual.secoes.includes(s.id)).map((s, indice) => {
          const lista = jogos.filter((g) => g.secao === s.id && !g.destaque)
          if (lista.length === 0) return null
          const Icone = s.icon
          return (
            <section key={s.id} aria-label={s.titulo} className={indice === 0 ? 'mt-6' : 'mt-9'}>
              {indice > 0 && (
                <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight">
                    <Icone className="h-4 w-4 shrink-0 text-accent" />
                    {s.titulo}
                  </h2>
                  <span className="text-[11px] text-muted">{s.dica}</span>
                </div>
              )}
              <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
                {lista.map((g, i) => (
                  <Cartao key={g.id} game={g} i={i} onSelect={onSelectGame} larga={lista.length % 2 === 1 && i === lista.length - 1} />
                ))}
              </div>
            </section>
          )
        })}

        {!privacidade && <EspacoAnuncio />}

        <p className="mt-12 text-center text-[11px] text-muted">
          Feito pela Cerne Studio ·{' '}
          <button type="button" onClick={() => setPrivacidade(true)} className="py-2 underline underline-offset-4">Privacidade</button>
        </p>
      </div>
      {!privacidade && <EspacoAnuncio variante="lateral" />}
      {privacidade && <PrivacidadeModal onClose={() => setPrivacidade(false)} />}
    </div>
  )
}
