import { motion } from 'motion/react'
import { User, Users } from 'lucide-react'
import { CAPAS, FOCOS } from '../assets/role/index.js'
import Cabecalho, { AlternadorModo } from './core/Cabecalho.jsx'
import EspacoAnuncio from './EspacoAnuncio.jsx'
import PrivacidadeModal from './PrivacidadeModal.jsx'
import { useState } from 'react'

const GAMES_BASE = [
  { id: 'draft', nome: 'Draft FC', minPlayers: 1, multiDispositivo: true, secao: 'celulares', faixa: '1–8', destaque: true },
  { id: 'golpe', nome: 'Golpe', minPlayers: 2, multiDispositivo: true, secao: 'celulares', faixa: '3–8', selo: 'TV' },
  { id: 'agentes', nome: 'Agentes Secretos', minPlayers: 2, multiDispositivo: true, secao: 'celulares', faixa: '4–12', selo: 'TV' },
  { id: 'mentira', nome: 'Mar de Mentiras', minPlayers: 2, multiDispositivo: true, secao: 'celulares', faixa: '2–8', selo: 'TV' },
  { id: 'party', nome: 'Brasil Party', minPlayers: 1, multiDispositivo: true, secao: 'celulares', faixa: '1–4', selo: 'TV' },
  { id: 'kart', nome: 'Nitro Rumble', minPlayers: 1, multiDispositivo: true, secao: 'celulares', faixa: '1–8', selo: 'TV' },
  { id: 'pdf', nome: 'P.D.F', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3–20', selo: '18+' },
  { id: 'manada', nome: 'Efeito Manada', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3+' },
  { id: 'themind', nome: 'The Mind', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3+' },
  { id: 'respostas', nome: 'Respostas sem Perguntas', minPlayers: 2, multiDispositivo: true, secao: 'celulares', faixa: '2+' },
  { id: 'hint', nome: 'HINT', minPlayers: 4, multiDispositivo: true, secao: 'celulares', faixa: '4–12', selo: 'Times' },
  { id: 'palpite-online', jogoOnline: 'palpite', capaDe: 'palpite', nome: 'Palpite', minPlayers: 2, multiDispositivo: true, secao: 'celulares', faixa: '2–20' },
  { id: 'mimica-online', jogoOnline: 'mimica', capaDe: 'mimica', nome: 'Mímica', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3–20' },
  { id: 'tabu-online', jogoOnline: 'tabu', capaDe: 'tabu', nome: 'Tabu', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3–20' },
  { id: 'papelitos-online', jogoOnline: 'papelitos', capaDe: 'papelitos', nome: 'Papelitos', minPlayers: 4, multiDispositivo: true, secao: 'celulares', faixa: '4–20' },
  { id: 'resistencia-online', jogoOnline: 'resistencia', capaDe: 'resistencia', nome: 'A Resistência', minPlayers: 5, multiDispositivo: true, secao: 'celulares', faixa: '5–10' },
  { id: 'quemsoueu-online', jogoOnline: 'quemsoueu', capaDe: 'quemsoueu', nome: 'Quem Sou Eu?', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3–20' },
  { id: 'nota-online', jogoOnline: 'nota', capaDe: 'nota', nome: 'Jogo da Nota', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3–20' },
  { id: 'impostor-online', jogoOnline: 'impostor', capaDe: 'impostor', nome: 'Impostor', minPlayers: 3, multiDispositivo: true, secao: 'celulares', faixa: '3–12' },
  { id: 'impostor', nome: 'Impostor', minPlayers: 3, secao: 'passa', faixa: '3+' },
  { id: 'resistencia', nome: 'A Resistência', minPlayers: 5, secao: 'passa', faixa: '5–10' },
  { id: 'mimica', nome: 'Mímica', minPlayers: 3, secao: 'passa', faixa: '3+' },
  { id: 'tabu', nome: 'Tabu', minPlayers: 3, secao: 'passa', faixa: '3+' },
  { id: 'papelitos', nome: 'Papelitos', minPlayers: 4, secao: 'passa', faixa: '4+' },
  { id: 'quemsoueu', nome: 'Quem Sou Eu?', minPlayers: 3, secao: 'passa', faixa: '3+' },
  { id: 'nota', nome: 'Jogo da Nota', minPlayers: 3, secao: 'passa', faixa: '3+' },
  { id: 'palpite', nome: 'Palpite', minPlayers: 2, secao: 'passa', faixa: '2+' },
  { id: 'carreira', nome: 'Carreira NBA', minPlayers: 1, secao: 'solo', faixa: '1 jogador' },
]

const CORES_ESCURAS = { impostor: '#450711', resistencia: '#090E22', mimica: '#0F2E13', tabu: '#4F1709', papelitos: '#563D01', quemsoueu: '#01272D', nota: '#0F2E13', palpite: '#090E22' }
const GAMES = GAMES_BASE.map((jogo) => {
  const chave = jogo.capaDe ?? jogo.id
  return { ...jogo, capa: CAPAS[chave], foco: FOCOS[chave], corEscura: CORES_ESCURAS[chave] ?? '#14101C' }
})
const MODOS = { celular: { secoes: ['passa', 'solo'], frase: 'Um aparelho só, passando de mão em mão.' }, online: { secoes: ['celulares'], frase: 'Cada um no seu celular, com código de sala.' } }

function MarcaDaguaControle() {
  return <svg aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 hidden h-[183px] w-[327px] text-[#441768] lg:block" viewBox="0 0 327 183" fill="currentColor"><circle cx="102" cy="88" r="80" /><circle cx="225" cy="88" r="80" /><path d="M102 40h123v96H102zM45 135l-13 43 55-18zm237 0 13 43-55-18z" /><path d="M95 68v44m-22-22h44" stroke="#1C0B30" strokeWidth="15" strokeLinecap="round" /><circle cx="219" cy="103" r="11" fill="#1C0B30" /><circle cx="244" cy="76" r="11" fill="#1C0B30" /></svg>
}

function TraçosTitulo() {
  return <svg aria-hidden="true" className="ml-1 hidden h-[52px] w-[53px] align-top text-lime lg:inline-block" viewBox="0 0 53 52" fill="none"><path d="M8 24 12 5m10 26 16-19M28 41l19-4" stroke="currentColor" strokeWidth="6" strokeLinecap="round" /></svg>
}

function Arte({ game, className = '' }) {
  return <div className={`relative overflow-hidden ${className}`} style={{ backgroundColor: game.corEscura }}>
    <img src={game.capa} alt="" loading="lazy" decoding="async" className="h-full w-full scale-[1.03] object-cover" style={{ objectPosition: game.foco }} />
    {game.selo && <span className="absolute left-2 top-2 rounded-full bg-[#0A0A0D]/80 px-2 py-1 font-display text-[10px] font-extrabold leading-none text-primary">{game.selo}</span>}
  </div>
}

function Cartao({ game, i, onSelect }) {
  return <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.035 }} whileTap={{ scale: 0.98 }} onClick={() => onSelect(game)} className="group relative aspect-[5/4] overflow-hidden rounded-[14px] text-left lg:aspect-auto lg:rounded-[18px] lg:border-[1.5px] lg:border-purple/80 lg:bg-[#181322] lg:transition-colors lg:hover:border-purple" style={{ backgroundColor: game.corEscura }}>
    <Arte game={game} className="w-full max-lg:!absolute max-lg:inset-0 lg:aspect-[370/173]" />
    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/65 via-black/15 to-transparent lg:static lg:flex lg:h-[57px] lg:items-center lg:justify-between lg:bg-[#181322] lg:px-5">
      <h3 className={`absolute bottom-3 left-3 right-3 line-clamp-2 font-display text-[clamp(17px,5vw,21px)] font-extrabold leading-none text-primary drop-shadow-[0_2px_2px_rgba(0,0,0,.8)] lg:static lg:leading-tight ${game.nome.length > 18 ? 'lg:text-sm xl:text-lg 2xl:text-[22px]' : 'lg:text-base xl:text-[21px] 2xl:text-[28px]'}`}>{game.nome}</h3>
      <span className="absolute bottom-3 right-3 hidden items-center gap-1 whitespace-nowrap font-display text-xl font-medium leading-none text-primary lg:static lg:inline-flex"><Users className="h-5 w-5 text-lime" />{game.faixa}</span>
    </div>
  </motion.button>
}

function Destaque({ game, onSelect }) {
  return <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} whileTap={{ scale: 0.99 }} onClick={() => onSelect(game)} className="relative mt-6 flex h-[150px] w-full overflow-hidden rounded-[18px] border-[1.5px] border-purple bg-[#181322] text-left lg:h-[220px]">
    <Arte game={game} className="!absolute inset-y-0 right-0 w-[68%]" />
    <div className="absolute inset-y-0 right-0 w-[70%] bg-gradient-to-r from-[#181322] via-[#181322]/55 to-transparent" />
    <div className="relative flex w-[60%] flex-col justify-end p-4 lg:p-7"><span className="mb-2 w-fit rounded-full bg-lime px-2 py-1 font-display text-[11px] font-extrabold leading-none text-[#0A0A0D]">Destaque</span><h2 className="font-display text-[27px] font-extrabold leading-none text-primary lg:text-4xl">{game.nome}</h2><span className="mt-2 inline-flex items-center gap-1 font-display text-lg leading-none text-primary"><Users className="h-4 w-4 text-lime" />{game.faixa} jogadores</span></div>
  </motion.button>
}

function Solo({ game, onSelect }) {
  return <section className="mt-8 lg:mt-12 lg:flex lg:items-center lg:gap-[46px]" aria-labelledby="titulo-solo"><div className="shrink-0"><h2 id="titulo-solo" className="font-display text-[22px] font-extrabold leading-none text-primary lg:text-[34px] xl:text-[40px]">Pra jogar sozinho</h2><svg aria-hidden="true" className="mt-1 h-5 w-[174px] text-lime" viewBox="0 0 174 20" fill="none"><path d="M3 14c35-15 81 8 168-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg></div><button onClick={() => onSelect(game)} className="mt-3 flex h-[100px] w-full overflow-hidden rounded-[14px] bg-[#17111F] text-left lg:h-[134px] lg:mt-0 lg:w-[588px] lg:rounded-[18px] lg:border-[1.5px] lg:border-purple"><Arte game={game} className="h-full w-[48%] shrink-0" /><span className="flex min-w-0 flex-1 flex-col justify-center px-4"><strong className="font-display text-xl font-extrabold leading-none text-primary lg:text-[30px]">Carreira NBA</strong><span className="mt-2 inline-flex items-center gap-1 font-display text-base leading-none text-primary"><User className="h-4 w-4 text-lime" />1 jogador</span></span></button></section>
}

export default function Home({ modo, onModo, onSelectGame, onAccount, onTv }) {
  const [privacidade, setPrivacidade] = useState(false)
  const atual = MODOS[modo] ?? MODOS.celular
  const jogos = GAMES.filter((jogo) => atual.secoes.includes(jogo.secao))
  const destaque = jogos.find((jogo) => jogo.destaque)
  const normais = jogos.filter((jogo) => !jogo.destaque && jogo.secao !== 'solo')
  const solo = jogos.find((jogo) => jogo.secao === 'solo')
  return <div className="relative min-h-[100dvh] overflow-x-hidden"><Cabecalho onAccount={onAccount} onTv={onTv}><AlternadorModo modo={modo} onModo={onModo} /></Cabecalho><main className="relative px-4 pb-14 pt-6 lg:px-[34px] lg:pt-0"><div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(167,64,245,.16),transparent_70%)]" /><div className="relative mx-auto w-full max-w-md md:max-w-3xl lg:max-w-[1520px]"><section className="relative isolate lg:h-[184px] lg:px-10 lg:pt-11"><div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 hidden w-screen -translate-x-1/2 bg-[linear-gradient(120deg,#13091E,#220B35)] lg:block" /><h1 className="font-display text-[26px] font-extrabold leading-none text-primary lg:text-[44px] xl:text-[60px]">Escolha o <span className="lg:text-lime">jogo do rolê</span><TraçosTitulo /></h1><p className="mt-3 hidden lg:block font-display text-base font-medium leading-tight text-secondary lg:text-[28px]">{atual.frase}</p><MarcaDaguaControle /></section>{destaque && <Destaque game={destaque} onSelect={onSelectGame} />}<section className={`mt-6 ${destaque ? 'lg:mt-[17px]' : 'lg:mt-0'}`} aria-label="Jogos"><div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4 lg:gap-[17px]">{normais.map((game, i) => <Cartao key={game.id} game={game} i={i} onSelect={onSelectGame} />)}</div></section>{solo && <Solo game={solo} onSelect={onSelectGame} />}<EspacoAnuncio /><p className="mt-12 text-center text-[11px] text-muted">Feito pela Cerne Studio · <button type="button" onClick={() => setPrivacidade(true)} className="py-2 underline underline-offset-4">Privacidade</button></p></div></main><EspacoAnuncio variante="lateral" />{privacidade && <PrivacidadeModal onClose={() => setPrivacidade(false)} />}</div>
}
