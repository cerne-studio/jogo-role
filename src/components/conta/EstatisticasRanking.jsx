import { useEffect, useState } from 'react'
import { Crown, Gamepad2, Shield, Sword, Trophy, Users } from 'lucide-react'
import { carregarEstatisticas, carregarRankingComAvatar, mensagemErroConta, migracaoHistoricoAusente } from '../../lib/conta.js'
import { avatarPorId } from '../../lib/avatares.js'
import { agregarPorJogo, nomeDoJogo } from '../../lib/jogosHistorico.js'
import { CAPAS, FOCOS, PERSONAGENS } from '../../assets/role/index.js'
import { img } from './Avatares.jsx'

const DESTAQUES = [
  ['fregues', 'Seu freguês', ['vitória', 'vitórias'], Sword, 'bg-purple/20 text-purple'],
  ['carrasco', 'Seu carrasco', ['derrota', 'derrotas'], Shield, 'bg-danger/15 text-danger'],
  ['dupla_favorita', 'Dupla favorita', ['partida', 'partidas'], Users, 'bg-lime/15 text-lime'],
  ['dupla_vencedora', 'Dupla vencedora', ['vitória', 'vitórias'], Trophy, 'bg-purple/20 text-purple'],
]

function useCarregado(carregar) {
  const [estado, setEstado] = useState({ dados: null, erro: '' })
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    let cancelado = false
    setEstado({ dados: null, erro: '' })
    carregar()
      .then((dados) => { if (!cancelado) setEstado({ dados, erro: '' }) })
      .catch((e) => { if (!cancelado) setEstado({ dados: null, erro: migracaoHistoricoAusente(e) ? 'Ainda não disponível' : mensagemErroConta(e) }) })
    return () => { cancelado = true }
  }, [carregar, tentativa])
  return { ...estado, repetir: () => setTentativa((n) => n + 1) }
}

function Aviso({ erro, repetir, compacto = false }) {
  if (!erro) return <p className={`${compacto ? 'mt-3' : 'mt-6'} text-sm text-secondary`} aria-busy="true">Carregando...</p>
  return <div className={`${compacto ? 'mt-3' : 'mt-6'} rounded-xl border border-border bg-surface p-4 text-sm text-secondary`} role="alert"><p>{erro}</p><button onClick={repetir} className="mt-3 rounded-lg border border-border px-4 py-2 font-medium text-primary">Tentar de novo</button></div>
}

function ArteDestaque({ indice, Icone, classe }) {
  const personagem = indice === 0 ? PERSONAGENS.vaca : indice === 1 ? PERSONAGENS.impostor : null
  if (personagem) return <img src={personagem} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
  return <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full ${classe}`}><Icone className="h-6 w-6" aria-hidden="true" /></span>
}

function Destaques() {
  const { dados, erro, repetir } = useCarregado(carregarEstatisticas)
  return (
    <section className="mt-6">
      <h2 className="font-display text-2xl font-extrabold text-primary">Seu rolê em números</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">Só partidas online. Duplas em HINT, Papelitos e Resistência.</p>
      {!dados ? <Aviso erro={erro} repetir={repetir} compacto /> : <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {DESTAQUES.map(([chave, titulo, [um, varios], Icone, classe], indice) => {
          const destaque = dados[chave]
          return <li key={chave} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface p-3"><ArteDestaque indice={indice} Icone={Icone} classe={classe} /><span className="min-w-0 flex-1"><span className="block text-xs text-secondary">{titulo}</span>{destaque ? <strong className="block break-words text-base text-lime">{destaque.nome}</strong> : <span className="block text-sm text-secondary">Ainda ninguém</span>}</span>{destaque && <span className="shrink-0 text-right text-xs text-secondary">{destaque.vezes}<br />{destaque.vezes === 1 ? um : varios}</span>}</li>
        })}
      </ul>}
    </section>
  )
}

function CapaJogo({ jogo, tamanho = 'h-12 w-12' }) {
  const capa = CAPAS[jogo]
  if (!capa) return <span className={`grid ${tamanho} shrink-0 place-items-center rounded-xl bg-elevated text-purple`}><Gamepad2 className="h-5 w-5" aria-hidden="true" /></span>
  return <img src={capa} alt="" className={`${tamanho} shrink-0 rounded-xl object-cover`} style={{ objectPosition: FOCOS[jogo] }} />
}

function CardMelhorJogo({ rotulo, jogo, tipo }) {
  if (!jogo) return null
  const contagem = tipo === 'vitorias' ? `${jogo.vitorias} vitória${jogo.vitorias === 1 ? '' : 's'} · ${jogo.taxaVitoria}%` : tipo === 'derrotas' ? `${jogo.derrotas} derrota${jogo.derrotas === 1 ? '' : 's'} · ${jogo.taxaDerrota}%` : `${jogo.partidas} partida${jogo.partidas === 1 ? '' : 's'} · ${jogo.taxaVitoria}%`
  return <li className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3"><CapaJogo jogo={jogo.jogo} /><span className="min-w-0 flex-1"><span className="block text-xs text-secondary">{rotulo}</span><strong className="block truncate text-sm text-primary">{nomeDoJogo(jogo.jogo)}</strong></span><span className="shrink-0 text-right text-xs text-secondary">{contagem}</span></li>
}

function JogosNumeros({ dados, erro, repetir }) {
  const resumo = dados ? agregarPorJogo(dados) : null
  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl font-extrabold text-primary">Seus jogos</h2>
      {!resumo ? <Aviso erro={erro} repetir={repetir} compacto /> : resumo.partidas === 0 ? <p className="mt-3 text-sm text-secondary">Você ainda não terminou uma partida online.</p> : <>
        <ul className="mt-3 grid gap-3 lg:grid-cols-3">
          <CardMelhorJogo rotulo="Mais joga" jogo={resumo.maisJogado} tipo="partidas" />
          <CardMelhorJogo rotulo="Mais vence" jogo={resumo.maisGanho} tipo="vitorias" />
          <CardMelhorJogo rotulo="Mais perde" jogo={resumo.maisPerdido} tipo="derrotas" />
        </ul>
        <ul className="mt-4 space-y-2">
          {resumo.jogos.map((jogo) => <li key={jogo.jogo} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3"><CapaJogo jogo={jogo.jogo} tamanho="h-11 w-11" /><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-primary">{nomeDoJogo(jogo.jogo)}</strong><span className="block text-xs text-secondary">{jogo.partidas} partida{jogo.partidas === 1 ? '' : 's'} · {jogo.vitorias} V · {jogo.derrotas} D{jogo.semVencedor ? ` · ${jogo.semVencedor} sem vencedor` : ''}</span><span className="mt-2 block h-1 overflow-hidden rounded-full bg-elevated"><span className="block h-full bg-lime" style={{ width: `${jogo.taxaVitoria}%` }} /></span></span><span className="shrink-0 text-sm font-bold text-lime">{jogo.taxaVitoria}%</span></li>)}
        </ul>
      </>}
    </section>
  )
}

export function Estatisticas({ dados, erro, repetir }) {
  return <><Destaques /><JogosNumeros dados={dados} erro={erro} repetir={repetir} /></>
}

function LinhaRanking({ j, destaque = false }) {
  const avatar = avatarPorId(j.avatar)
  return <li className={`flex min-w-0 items-center gap-3 rounded-2xl border px-3 py-2 ${j.eu ? 'border-lime bg-lime/10' : 'border-border bg-surface'} ${destaque ? 'py-3' : ''}`}><span className="w-7 shrink-0 text-center font-display font-extrabold text-secondary">{j.posicao}º</span><img src={img(avatar.id)} alt="" className={`shrink-0 rounded-full border-2 object-cover ${destaque ? 'h-14 w-14' : 'h-11 w-11'}`} style={{ borderColor: avatar.cor }} /><span className="min-w-0 flex-1"><strong className="block break-words text-sm text-primary">{j.nome}{j.eu && ' (você)'}</strong><span className="block text-xs text-secondary">{j.vitorias} vitória{j.vitorias === 1 ? '' : 's'} em {j.partidas} partida{j.partidas === 1 ? '' : 's'}</span></span><span className="shrink-0 text-right"><strong className="block font-display text-lg font-extrabold text-primary">{j.pontos}</strong><span className="text-xs text-muted">pt{j.pontos === 1 ? '' : 's'}</span></span></li>
}

function Podio({ dados }) {
  const porPosicao = new Map(dados.map((jogador) => [jogador.posicao, jogador]))
  const ordem = [2, 1, 3].map((posicao) => porPosicao.get(posicao)).filter(Boolean)
  if (!ordem.length) return null
  return <ol className="mt-4 grid grid-cols-3 items-end gap-2">{ordem.map((j) => { const avatar = avatarPorId(j.avatar); const primeiro = j.posicao === 1; return <li key={j.posicao} className={`min-w-0 rounded-2xl border p-2 text-center ${primeiro ? 'col-start-2 border-lime bg-lime/10 pt-6' : j.posicao === 2 ? 'col-start-1 border-purple bg-surface' : 'col-start-3 border-purple bg-surface'}`}><span className="sr-only">{j.posicao}º lugar</span><div className="relative mx-auto w-fit"><img src={img(avatar.id)} alt="" className={`rounded-full border-2 object-cover ${primeiro ? 'h-16 w-16' : 'h-12 w-12'}`} style={{ borderColor: avatar.cor }} />{primeiro && <Crown className="absolute -top-4 left-1/2 h-5 w-5 -translate-x-1/2 text-lime" fill="currentColor" />}</div><strong className="mt-2 line-clamp-2 break-words text-xs text-primary">{j.nome}</strong><span className="text-xs text-secondary">{j.pontos} pt{j.pontos === 1 ? '' : 's'}</span></li> })}</ol>
}

export function Ranking() {
  const { dados, erro, repetir } = useCarregado(carregarRankingComAvatar)
  if (!dados) return <Aviso erro={erro} repetir={repetir} />
  const eu = dados.find((jogador) => jogador.eu)
  return <section className="mt-6"><div className="rounded-2xl bg-purple p-4 text-primary"><div className="flex items-center gap-3"><Trophy className="h-8 w-8 shrink-0 text-lime" aria-hidden="true" />{eu ? <><span className="min-w-0 flex-1"><strong className="block font-display text-xl font-extrabold">Você está em {eu.posicao}º lugar</strong><span className="text-xs text-primary/80">1 ponto por partida + 3 por vitória</span></span><span className="rounded-full bg-lime px-3 py-1 text-sm font-extrabold text-canvas">{eu.pontos} pt{eu.pontos === 1 ? '' : 's'}</span></> : <span><strong className="block font-display text-xl font-extrabold">Jogue online para entrar no ranking</strong><span className="text-xs text-primary/80">1 ponto por partida + 3 por vitória</span></span>}</div></div>{dados.length === 0 ? <p className="mt-6 text-sm text-secondary">Ninguém pontuou ainda.</p> : <><Podio dados={dados} /><ol className="mt-4 space-y-2">{dados.map((j) => <LinhaRanking key={j.posicao} j={j} />)}</ol></>}</section>
}
