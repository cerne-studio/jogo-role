import { useCallback, useEffect, useRef, useState } from 'react'
import { Keyboard, Maximize, Play, Smartphone, Volume2, VolumeX, X } from 'lucide-react'
import QrCode from '../tv/QrCode.jsx'
import { temSupabase } from '../../lib/supabase.js'
import { abrirPartida, encerrarPartida, inscrever, placarDe } from '../../lib/competitivo.js'
import { CORES, CORES_JOGADOR, KARTS, PILOTOS, kartPorId, pilotoPorId } from './dados/garagem.js'
import { PISTAS, pistaPorId } from './dados/pistas.js'
import { montarPista } from './motor/pista.js'
import { Corrida } from './motor/corrida.js'
import { Palco, Relogio } from './cena/Palco.js'
import { BOTOES, RedeTv, novoCodigo } from './rede/rede.js'
import { lerEntrada } from './motor/entrada.js'
import { fotografar } from './motor/foto.js'
import { Som } from './tela/som.js'
import { manterAcesa } from './telaAcesa.js'
import { criarBordas, criarNavegador, ehControle, entradaKart, indiceDoControle, lerControles, vibrar } from '../controle/gamepad.js'
import Hud, { lerHud } from './tela/Hud.jsx'
import HudGeral from './tela/HudGeral.jsx'
import Resultado from './tela/Resultado.jsx'
import Configurar from './tela/Configurar.jsx'
import { retratoKart, retratoPiloto } from './tela/imagens.js'
import { CONFIG_PADRAO, criarPartida, encerrarCorrida, limparConfig, pistaAtual, proximaCorrida } from './tela/partida.js'
import { Ajustes, Deitado, Volante, gravarAjustes, lerAjustes } from './KartControle.jsx'
import BotaoComoJogar from '../../tutorial/Botao.jsx'

const TECLADO = 'teclado'
// jogador deste computador (teclado ou controle): não existe celular do outro lado
const ehLocal = (id) => id === TECLADO || ehControle(id)
const cachePista = {}
const obterPista = (id) => (cachePista[id] ??= montarPista(pistaPorId(id)))
const lerConfig = () => { try { return limparConfig(JSON.parse(localStorage.getItem('jogo-role:kart:config'))) } catch { return CONFIG_PADRAO } }

// Os bots mantêm a força enquanto a noite de jogo durar: 6 h sem largar nenhuma corrida começa outra sessão.
function sessaoDeHoje() {
  const agora = Date.now()
  let s = null
  try { s = JSON.parse(localStorage.getItem('jogo-role:kart:sessao')) } catch { /* começa outra */ }
  if (!Number.isFinite(s?.semente) || !(agora - s.usada < 6 * 3600e3)) s = { semente: agora }
  try { localStorage.setItem('jogo-role:kart:sessao', JSON.stringify({ ...s, usada: agora })) } catch { /* só não lembra */ }
  return s.semente
}

function corridaDemo() {
  const pista = obterPista(PISTAS[Math.floor(Math.random() * PISTAS.length)].id)
  const c = new Corrida({ pista, dificuldade: 'dificil', voltas: 99, semente: Math.random() * 1e9, participantes: Array.from({ length: 16 }, (_, i) => ({ id: `d${i}`, nome: '', piloto: PILOTOS[i % PILOTOS.length].id, kart: KARTS[(i * 5) % 6].id, cor: CORES[i % CORES.length] })) })
  for (let i = 0; i < 700; i++) { c.passo(); c.lerEventos() }
  return c
}

export default function KartTv({ onSair, celular, sensor, som: somInicial, tvGeral = false }) {
  const online = !!celular || tvGeral
  const MAX = tvGeral ? 8 : 4
  const [tela, setTela] = useState('sala') // sala | carregando | corrida | resultado | podio
  const [codigo] = useState(novoCodigo)
  const [ligado, setLigado] = useState(false)
  const [jogadores, setJogadores] = useState(() => celular ? [{ id: TECLADO, nome: celular.nome, piloto: celular.piloto, kart: celular.kart, cor: celular.cor ?? CORES_JOGADOR[0] }] : [])
  const [config, setConfig] = useState(() => { const c = limparConfig(lerConfig(), online, tvGeral); return (online && c.grid === 24) || tvGeral && ![8, 12, 16].includes(c.grid) ? { ...c, grid: 12 } : c })
  const [partida, setPartida] = useState(null)
  const [geral, setGeral] = useState(false)
  const [hud, setHud] = useState(null)
  const [mudo, setMudo] = useState(false)
  const [avisoLink, setAvisoLink] = useState('')
  const [controle, setControle] = useState(() => ({ modo: 'inclinar', auto: false, sens: 1, ...lerAjustes() }))
  const [ajustes, setAjustes] = useState(false)
  const [controles, setControles] = useState(0) // controles de videogame ligados neste computador
  const mudar = (campo) => (v) => { setControle((c) => ({ ...c, [campo]: v })); gravarAjustes({ [campo]: v }) }
  useEffect(() => { sensor?.then((tem) => { if (!tem) setControle((c) => (c.modo === 'inclinar' ? { ...c, modo: 'joystick' } : c)) }) }, [sensor])
  const canvas = useRef(null)
  const corrida = useRef(null)
  const R = useRef({ entradas: {}, avisos: {}, teclas: {}, acks: {}, prontos: {}, k: 0, fotoN: 0 }).current // estado do laço de jogo, fora do React
  const vivo = useRef({})
  vivo.current = { tela, jogadores, config, partida, geral }
  R.falsoRede ??= { current: { entrada(v, b) { R.entradas[TECLADO] = { v: Math.round(v * 100), b, n: (R.localN = (R.localN ?? 0) + 1) } }, enviar(m) { R.aoLocalMensagem?.(m) } } }

  const mudarConfig = useCallback((c) => {
    const limpo = limparConfig(c, online, tvGeral)
    setConfig(limpo)
    try { localStorage.setItem('jogo-role:kart:config', JSON.stringify(limpo)) } catch { /* só não lembra */ }
  }, [])

  const adicionar = useCallback((id, dados = {}) => setJogadores((l) => {
    if (l.some((j) => j.id === id)) return l
    if (l.length >= MAX || vivo.current.tela !== 'sala') return l
    const livre = (lista, campo, pref) => (lista.some((o) => (o.id ?? o) === pref) && !l.some((j) => j[campo] === pref) ? pref : lista.map((o) => o.id ?? o).find((v) => !l.some((j) => j[campo] === v)))
    return [...l, { id, nome: String(dados.nome || 'Jogador').slice(0, 12), piloto: livre(PILOTOS, 'piloto', dados.piloto), kart: KARTS.some((k) => k.id === dados.kart) ? dados.kart : KARTS[0].id, cor: livre(CORES_JOGADOR, 'cor') }]
  }), [])

  const irPara = useCallback((p) => {
    const kOnline = online ? ++R.k : 0
    R.args = null
    setPartida(p)
    setTela('carregando')
    setHud(null)
    R.som.pararMusica()
    // deixa a tela de carregamento aparecer antes de montar o mundo (trava ~1 s)
    setTimeout(() => {
      const def = pistaAtual(p)
      const c = new Corrida({ pista: obterPista(def.id), participantes: p.grid, cc: p.config.cc, dificuldade: p.config.dificuldade, modo: p.config.modo === 'eliminacao' ? 'eliminacao' : 'corrida', voltas: p.config.voltas, comItens: p.config.itens, semente: p.semente + p.n * 101 })
      R.entradas = {}
      R.avisos = {}
      R.ultimaVolta = false
      R.bipe = 4
      R.rapido = false
      R.acks = {}
      R.eventos = []
      R.prontos = {}
      R.segAte = online ? performance.now() + 15000 : 0
      R.args = { pista: def.id, participantes: p.grid, cc: p.config.cc, dificuldade: p.config.dificuldade, modo: p.config.modo === 'eliminacao' ? 'eliminacao' : 'corrida', voltas: p.config.voltas, comItens: p.config.itens, semente: p.semente + p.n * 101 }
      R.palco.carregar(c, tvGeral ? ['@lider'] : celular ? [TECLADO] : p.grid.filter((g) => g.humano).map((g) => g.id))
      corrida.current = c
      R.relogio = new Relogio()
      R.som.tocar(def.tema)
      setHud(lerHud(c, R.avisos))
      setTela('corrida')
      if (online) for (const j of vivo.current.jogadores) if (!ehLocal(j.id)) R.rede.enviar(j.id, { t: 'corrida', k: kOnline, args: R.args, visao: tvGeral ? 'geral' : undefined })
    }, 80)
  }, [R, celular, vivo])

  const voltarSala = useCallback(() => {
    R.som.pararMotores()
    R.som.pararMusica()
    setPartida(null)
    setHud(null)
    setTela('sala')
    if (!celular) {
      const d = corridaDemo()
      R.palco.carregar(d, ['d9'])
      corrida.current = d
      R.relogio = new Relogio()
    } else corrida.current = null
    setJogadores((l) => l.filter((j) => !j.sumiu))
  }, [R, celular])

  const avancar = useCallback(() => {
    const { tela: t, partida: p, geral: g, jogadores: js, config: c } = vivo.current
    R.som.evento('clique')
    if (t === 'sala') { if (js.length) irPara(criarPartida(c, js, Date.now(), sessaoDeHoje())) }
    else if (t === 'resultado') {
      const copa = c.modo === 'copa' && p.total > 1
      if (copa && !g) setGeral(true)
      else if (!p.acabou) { setGeral(false); irPara(proximaCorrida(p)) }
      else { setGeral(false); R.palco.montarPodio(p.resultado.geral.slice(0, 3).map((k) => k.id)); R.som.evento('chegou'); setTela('podio') }
    } else if (t === 'podio') voltarSala()
  }, [R, irPara, voltarSala])

  // competitivo: uma corrida (ou copa) inteira é uma partida; teclado, controle e bot não têm conta
  const [competitivo, setCompetitivo] = useState(null)
  const correndo = !!partida && !(partida.resultado && partida.acabou)
  useEffect(() => { if (correndo) { setCompetitivo(null); abrirPartida('kart').then(setCompetitivo) } }, [correndo])
  // quando a sala é um celular, quem criou joga nele e se inscreve aqui
  useEffect(() => { if (competitivo && celular) inscrever(competitivo, TECLADO, celular.nome) }, [competitivo, celular])
  useEffect(() => { vivo.current.competitivo = competitivo }, [competitivo])
  useEffect(() => {
    if (!competitivo || !partida?.resultado || !partida.acabou) return
    const chaves = vivo.current.jogadores.filter((j) => !ehLocal(j.id) || (celular && j.id === TECLADO)).map((j) => j.id)
    encerrarPartida(competitivo, placarDe(chaves, [partida.resultado.geral[0].id]))
    setCompetitivo(null)
  }, [competitivo, partida, celular])

  // rede
  useEffect(() => {
    const rede = new RedeTv(codigo, {
      aoLigar: setLigado,
      aoEntrar: (id, d) => {
        const { jogadores: l, tela: t } = vivo.current
        const ja = l.some((j) => j.id === id)
        if (!ja && (l.length >= MAX || t !== 'sala')) { rede.enviar(id, { t: 'cheio', motivo: l.length >= MAX ? 'A sala já está cheia.' : 'A corrida já começou. Entre quando voltar pra sala.' }); return false }
        if (ja) { marcar(id, false); R.enviarEstado?.(id) }
        else { adicionar(id, d); setTimeout(() => R.enviarEstado?.(id), 0) }
        return true
      },
      aoSair: (id) => { if (vivo.current.tela === 'sala') setJogadores((l) => l.filter((j) => j.id !== id)); else marcar(id, true) },
      aoSumir: (id, sumiu) => marcar(id, sumiu),
      aoEntrada: (id, v, b, n) => { R.entradas[id] = { v: Math.round(v * 100), b, n } },
      aoMensagem: (id, m) => {
        const { jogadores: l } = vivo.current
        const lider = l.find((j) => !ehLocal(j.id))?.id === id
        if (m.t === 'perfil') { setJogadores((a) => a.map((j) => (j.id !== id ? j : { ...j, kart: KARTS.some((k) => k.id === m.kart) ? m.kart : j.kart, piloto: PILOTOS.some((p) => p.id === m.piloto) && !a.some((o) => o.id !== id && o.piloto === m.piloto) ? m.piloto : j.piloto }))); setTimeout(() => R.enviarEstado?.(id), 0) }
        else if (online && m.t === 'quero' && m.k === R.k && R.args) rede.enviar(id, { t: 'corrida', k: R.k, args: R.args, visao: tvGeral ? 'geral' : undefined })
        else if (online && m.t === 'pronto' && m.k === R.k) R.prontos[id] = true
        else if (lider && m.t === 'config') mudarConfig(m.config)
        else if (lider && m.t === 'avancar') avancar()
        else if (lider && m.t === 'pular') R.rapido = true
        else if (lider && m.t === 'sair' && vivo.current.tela !== 'carregando') voltarSala()
      },
    }, { privado: tvGeral })
    function marcar(id, sumiu) {
      setJogadores((l) => l.map((j) => (j.id === id ? { ...j, sumiu } : j)))
      const k = corrida.current?.porId[id]
      if (k) k.ausente = sumiu // enquanto o celular some, um bot segura o volante
    }
    R.rede = rede
    R.aoLocalMensagem = (m) => {
      if (m.t === 'pular') R.rapido = true
      else if (m.t === 'avancar') avancar()
      else if (m.t === 'sair') voltarSala()
    }
    return () => rede.fechar()
  }, [codigo, R, adicionar, avancar, mudarConfig, voltarSala, celular, online, tvGeral, MAX])

  // palco + laço
  useEffect(() => {
    const palco = (R.palco = new Palco(canvas.current, celular ? { leve: true } : undefined))
    const som = (R.som = somInicial ?? new Som())
    const demo = celular ? null : corridaDemo()
    if (demo) palco.carregar(demo, ['d9'])
    corrida.current = demo
    R.relogio = new Relogio()
    if (import.meta.env.DEV) window.kartTv = { R, corrida }
    let antes = performance.now(), quadro, tHud = 0, tCel = 0
    const aviso = (id, texto, cor, grande, ms = 1700) => { R.avisos[id] = { texto, cor, grande, k: performance.now(), ate: performance.now() + ms } }
    const aoEvento = (e) => {
      ;(R.eventos ??= []).push([(R.eventoN = (R.eventoN ?? 0) + 1), e]) // número próprio: dois no mesmo passo chegam os dois
      if (R.eventos.length > 90) R.eventos.splice(0, R.eventos.length - 90)
      const c = corrida.current, { tela: t } = vivo.current
      if (!c || t !== 'corrida') return
      const k = c.porId[e.id]
      if (e.tipo === 'ja') som.evento('ja')
      if (e.tipo === 'corte') { som.evento('corte'); for (const h of c.humanos) if (!h.eliminado) aviso(h.id, `PASSOU! Restam ${e.restam}`, '#7dff9a') }
      if (!k?.humano) return
      if (e.tipo === 'volta' && !k.eliminado) {
        const fim = e.volta === c.voltas
        if (fim && !R.ultimaVolta) { R.ultimaVolta = true; som.ultimaVolta() } else som.evento(fim ? 'final' : 'volta')
        if (c.modo !== 'eliminacao' || fim) aviso(k.id, fim ? 'ÚLTIMA VOLTA!' : `Volta ${e.volta}`, fim ? '#ffd23a' : '#fff', fim)
      } else som.evento(e.tipo, e.item ?? e.como)
      if (e.tipo === 'eliminado') aviso(k.id, 'ELIMINADO', '#ff5a6a', true, 2600)
      if (e.tipo === 'chegou') aviso(k.id, k.chegou === 1 ? 'VITÓRIA!' : `${k.chegou}º LUGAR`, '#ffd23a', true, 4000)
      // espera o "JÁ!" sair da tela
      if (e.tipo === 'largada') setTimeout(() => aviso(k.id, ...{ perfeita: ['LARGADA PERFEITA!', '#ffd23a', true], boa: ['Boa largada!', '#7dff9a'], afogou: ['MOTOR AFOGOU!', '#ff8a5a', true] }[e.como]), 850)
      if (e.tipo === 'congelou') aviso(k.id, 'CONGELOU! Sacode!', '#a9e8ff', false, 1500)
      if (e.tipo === 'grudou') aviso(k.id, 'GRUDOU! Sacode!', '#ff8ccb', false, 1500)
      if (e.tipo === 'roubou') aviso(k.id, 'ROUBOU O ITEM!', '#ffe14a', false, 1200)
      if (e.tipo === 'roubado') aviso(k.id, 'LEVARAM SEU ITEM!', '#ff8a5a', false, 1200)
      if (e.tipo === 'atalho') aviso(k.id, 'ATALHO!', '#7dff9a', true, 1000)
      if (e.tipo === 'manobra') aviso(k.id, 'MANOBRA!', '#ff8fe4', false, 700)
      if (['golpe', 'batida', 'caixa', 'turbo', 'eliminado', 'choque', 'manobra', 'largada', 'congelou', 'grudou', 'roubado', 'mato'].includes(e.tipo)) {
        if (ehControle(k.id)) vibrar(indiceDoControle(k.id), ['golpe', 'batida', 'eliminado', 'choque'].includes(e.tipo) ? { forca: 0.9, ms: 260 } : { forca: 0.35, ms: 90 })
        else R.rede.enviar(k.id, { t: 'treme', f: e.tipo })
      }
    }
    // Controles de videogame ligados neste computador: cada um é um jogador, sem celular.
    const bordas = criarBordas(), navegar = criarNavegador()
    let telaAntes = vivo.current.tela, telaDesde = 0, nPads = 0
    const trocar = (id, campo, passo) => setJogadores((l) => l.map((j) => {
      if (j.id !== id) return j
      const lista = campo === 'piloto' ? PILOTOS : KARTS
      let i = lista.findIndex((o) => o.id === j[campo])
      for (let n = 0; n < lista.length; n++) {
        i = (i + passo + lista.length) % lista.length
        if (campo !== 'piloto' || !l.some((o) => o.id !== id && o.piloto === lista[i].id)) break
      }
      return { ...j, [campo]: lista[i].id }
    }))
    const sumir = (id, sumiu) => {
      setJogadores((l) => l.map((o) => (o.id === id ? { ...o, sumiu } : o)))
      const k = corrida.current?.porId[id]
      if (k) k.ausente = sumiu // bot segura o volante até o controle voltar
    }
    const lerOsControles = (t) => {
      if (celular) return
      const pads = lerControles()
      if (pads.length !== nPads) { nPads = pads.length; setControles(pads.length) }
      const { tela: ta, jogadores: js } = vivo.current
      if (ta !== telaAntes) { telaAntes = ta; telaDesde = t }
      for (const j of js) {
        if (!ehControle(j.id) || pads.some((p) => p.id === j.id)) continue
        delete R.entradas[j.id]
        if (ta === 'sala') setJogadores((l) => l.filter((o) => o.id !== j.id))
        else if (!j.sumiu) sumir(j.id, true)
      }
      for (const pad of pads) {
        const ap = bordas(pad), dir = navegar(pad)
        const j = js.find((o) => o.id === pad.id)
        if (j?.sumiu) sumir(j.id, false)
        if (ta === 'sala') {
          if (!j) {
            if (ap.x) { adicionar(pad.id, { nome: `Jogador ${pad.indice + 1}`, piloto: PILOTOS[pad.indice % PILOTOS.length].id }); vibrar(pad.indice) }
            continue
          }
          if (ap.circulo) setJogadores((l) => l.filter((o) => o.id !== pad.id))
          if (dir === 'esquerda' || dir === 'direita') trocar(pad.id, 'piloto', dir === 'direita' ? 1 : -1)
          if (dir === 'cima' || dir === 'baixo') trocar(pad.id, 'kart', dir === 'baixo' ? 1 : -1)
          if (ap.options) { avancar(); return }
        } else if (ta === 'corrida') {
          if (j) R.entradas[pad.id] = entradaKart(pad)
          const c = corrida.current
          if (j && ap.options && c && c.humanos.every((h) => h.eliminado || h.chegou)) R.rapido = true
        } else if ((ta === 'resultado' || ta === 'podio') && j && (ap.options || ap.x) && t - telaDesde > 1500) {
          // espera um pouco: quem ainda está segurando o acelerador não pula o resultado sem querer
          telaDesde = t
          avancar()
          return
        }
      }
    }
    const laco = (t) => {
      quadro = requestAnimationFrame(laco)
      const dt = Math.min(0.1, (t - antes) / 1000)
      antes = t
      lerOsControles(t)
      const c = corrida.current, { tela: ta, jogadores: js } = vivo.current
      // no modo celular a sala não tem corrida de fundo: o estado precisa ir mesmo assim
      if (!c || ta === 'carregando') { if (online) avisarCelulares(t, ta); return }
      const T = R.teclas
      if (!celular && js.some((j) => j.id === TECLADO)) R.entradas[TECLADO] = { v: 100 * ((T.ArrowRight || T.KeyD ? 1 : 0) - (T.ArrowLeft || T.KeyA ? 1 : 0)), b: (T.ArrowUp || T.KeyW ? 1 : 0) | (T.ArrowDown || T.KeyS ? 2 : 0) | (T.Space ? 4 : 0) | (T.ShiftLeft || T.ShiftRight || T.Enter ? 8 : 0) }
      const ent = {}
      for (const [id, { v, b }] of Object.entries(R.entradas)) {
        ent[id] = lerEntrada(v, b)
      }
      const presentes = online ? js.filter((j) => !ehLocal(j.id) && !j.sumiu) : []
      const segurando = online && ta === 'corrida' && performance.now() < R.segAte && presentes.some((j) => !R.prontos[j.id])
      let f = 1
      if (ta !== 'podio' && !segurando) f = R.relogio.avancar(c, palco, dt, ent, aoEvento, R.rapido && ta === 'corrida' ? 6 : 1)
      palco.desenhar(dt, f)
      if (ta === 'corrida') {
        if (online) {
          for (const j of js) if (!ehLocal(j.id) && R.entradas[j.id]?.n !== R.acks[j.id]?.n) R.acks[j.id] = { n: R.entradas[j.id].n, passo: c.passos }
          if (!segurando && R.segAte) R.segAte = 0
          const acks = Object.fromEntries(Object.entries(R.acks).map(([id, a]) => [id, { n: a.n, idade: c.passos - a.passo }]))
          if (!segurando && R.rede.precisaFoto()) R.rede.foto(fotografar(c, { k: R.k, n: ++R.fotoN, acks, entradas: R.entradas, eventos: R.eventos ?? [], segurando, rapido: R.rapido }))
        }
        const n = Math.ceil(-c.tempo)
        if (n < R.bipe && n >= 1) { R.bipe = n; som.evento('bipe') }
        const ouvidos = tvGeral ? [c.porId[R.palco?.cameraId?.('@lider')]].filter(Boolean) : celular ? c.humanos.filter((k) => k.id === TECLADO) : c.humanos
        for (const k of ouvidos) som.motor(k.id, k.giro > 0 ? k.giro * c.vmax * 1.15 : k.v, c.vmax, k.drift, !k.eliminado && !k.chegou, ouvidos.length, k.turbo > 0 || k.jato > 0)
        som.brilhar(ouvidos.some((k) => !k.chegou && (k.gigante > 0 || k.invencivel > 0 || k.jato > 0)))
        if (t - tHud > 80) { tHud = t; setHud(lerHud(c, R.avisos)) }
        if (c.fase === 'fim') {
          som.pararMotores()
          setPartida((p) => (p.resultado ? p : encerrarCorrida(p, c.ordem.map((k) => k.id))))
          setTela('resultado')
        }
      }
      avisarCelulares(t, ta)
    }
    const avisarCelulares = (t, ta) => {
      const intervalo = online ? (tvGeral ? 3000 : 900) : ta === 'corrida' ? 180 : 900
      const urgente = R.reenviar && t - (R.ultimoEstado ?? -Infinity) >= 1000
      if (urgente || t - tCel > intervalo) { tCel = t; R.ultimoEstado = t; R.reenviar = false; contarCelulares() }
    }
    const contarCelulares = (soId) => {
      const { jogadores: js, tela: ta, config: cf, partida: p } = vivo.current
      const c = corrida.current
      const lider = js.find((j) => !ehLocal(j.id))?.id
      for (const j of js) {
        if (ehLocal(j.id) || soId && j.id !== soId) continue
        const k = ta === 'corrida' ? c?.porId[j.id] : null
        R.rede.enviar(j.id, {
          t: 'estado', competitivo: vivo.current.competitivo, tela: ta, online, privado: tvGeral, visao: tvGeral ? 'geral' : undefined, k: online ? R.k : 0, eu: { nome: j.nome, piloto: j.piloto, kart: j.kart, cor: j.cor }, lider: j.id === lider, ocupados: js.filter((o) => o.id !== j.id).map((o) => o.piloto),
          ...(ta === 'sala' && { config: cf, n: js.length }),
          ...(k && { hud: { pos: k.pos, item: k.item, usos: k.usos, roleta: k.roleta > 0, fora: !!k.eliminado, chegou: !!k.chegou, fase: c.fase, podePular: c.humanos.every((h) => h.eliminado || h.chegou) } }),
          ...(ta === 'resultado' && p?.resultado && { lugar: p.resultado.ordem.find((o) => o.id === j.id)?.pos, pontos: p.resultado.geral.find((o) => o.id === j.id)?.pontos, geral: p.resultado.geral.find((o) => o.id === j.id)?.pos, copa: cf.modo === 'copa' }),
        })
      }
    }
    R.enviarEstado = contarCelulares
    quadro = requestAnimationFrame(laco)
    const mede = () => palco.ajustar()
    const desce = (e) => { if (e.target.tagName === 'INPUT') return; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); R.teclas[e.code] = true }
    const sobe = (e) => { R.teclas[e.code] = false }
    window.addEventListener('resize', mede)
    const observar = new ResizeObserver(mede); observar.observe(canvas.current)
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    const soltarTela = manterAcesa()
    return () => {
      cancelAnimationFrame(quadro)
      window.removeEventListener('resize', mede); observar.disconnect()
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
      soltarTela()
      if (!somInicial) som.destruir()
      palco.destruir()
      R.enviarEstado = null
      corrida.current = null
    }
  }, [R, celular, somInicial, online, tvGeral, adicionar, avancar])

  useEffect(() => { R.reenviar = true }, [R, tela, config, partida, geral])

  const endereco = `${window.location.origin}${import.meta.env.BASE_URL}?kart=${codigo}`
  const compartilhar = async () => {
    try { if (navigator.share) await navigator.share({ title: 'Nitro Rumble', url: endereco }); else throw new Error('copiar') } catch (e) { if (e?.name !== 'AbortError') { try { await navigator.clipboard?.writeText(endereco) } catch { /* sem área de transferência */ } setAvisoLink('Link copiado') } }
  }
  const def = partida && pistaAtual(partida)
  const eliminados = tela === 'corrida' && hud?.jogadores.every((j) => j.eliminado || j.chegou)

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0d0f18] text-white" onPointerDown={() => R.som?.ligar()}>
      {/* no celular, a corrida inteira (3D, placar e volante) gira junto e fica deitada */}
      <Deitado ligado={!!celular && tela === 'corrida'} solto={hud?.contagem != null}>{(orientacao) => <>
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        {hud && tela === 'corrida' && (tvGeral ? <HudGeral hud={hud} corridaRef={corrida} liderId={R.palco?.cameraId?.('@lider')} /> : <Hud hud={celular ? { ...hud, jogadores: hud.jogadores.filter((j) => j.id === TECLADO) } : hud} corridaRef={corrida} celular={!!celular} />)}
        {celular && tela === 'corrida' && <Volante rede={R.falsoRede} estado={{ eu: jogadores.find((j) => j.id === TECLADO), hud: hud?.jogadores?.find((j) => j.id === TECLADO), lider: true, online: true }} {...controle} tela={orientacao} onAjustes={() => setAjustes(true)} />}
        {ajustes && tela === 'corrida' && <Ajustes {...controle} setModo={mudar('modo')} setAuto={mudar('auto')} setSens={mudar('sens')} onFechar={() => setAjustes(false)} />}
      </>}</Deitado>
      {eliminados && !R.rapido && <button type="button" onClick={() => { R.rapido = true }} className="absolute bottom-8 left-1/2 -translate-x-1/2 rounded-2xl bg-white px-6 py-3 font-black text-black">Acelerar até o fim</button>}

      {tela === 'sala' && (
        <div className="absolute inset-0 overflow-auto bg-gradient-to-r from-[#0d0f18]/95 via-[#0d0f18]/80 to-[#0d0f18]/35 p-8">
          <div className="grid min-h-full grid-cols-1 content-center gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
            <div>
              <h1 className="text-6xl font-black italic leading-none tracking-tight text-white" style={{ textShadow: '0 5px 0 #ff2f6d' }}>NITRO <span className="text-[#ffd23a]">RUMBLE</span></h1>
              <BotaoComoJogar id="kart" className="mt-4 rounded-full bg-white/15 px-5 py-2 font-bold" />
              <div className="mt-6 grid grid-cols-4 gap-2.5">
                {Array.from({ length: MAX }, (_, i) => i).map((i) => {
                  const j = jogadores[i]
                  return j ? (
                    <div key={j.id} className={`relative rounded-2xl p-3 ${j.sumiu ? 'opacity-40' : ''}`} style={{ background: `linear-gradient(160deg, ${j.cor}, ${j.cor}55)` }}>
                      <img src={retratoPiloto(j.piloto)} alt="" className="mx-auto h-24 object-contain" />
                      <p className="mt-1 truncate text-center text-lg font-black">{j.nome}</p>
                      <p className="truncate text-center text-xs font-semibold opacity-85">{pilotoPorId(j.piloto).nome} · {kartPorId(j.kart).nome}</p>
                      <button type="button" aria-label={`Tirar ${j.nome}`} onClick={() => { if (ehLocal(j.id)) setJogadores((l) => l.filter((o) => o.id !== j.id)); else { R.rede.enviar(j.id, { t: 'fim' }); R.rede.remover(j.id) } }} className="absolute right-1.5 top-1.5 rounded-full bg-black/30 p-1.5"><X className="h-3.5 w-3.5" /></button>
                      {ehControle(j.id) && <p className="mt-2 rounded-lg bg-black/30 py-1.5 text-center text-[11px] font-bold leading-tight">◀ ▶ piloto · ▲ ▼ kart<br />○ sai da sala</p>}
                      {j.id === TECLADO && <TecladoEscolha j={j} ocupados={jogadores.map((o) => o.piloto)} onMudar={(x) => setJogadores((l) => l.map((o) => (o.id === j.id ? { ...o, ...x } : o)))} />}
                    </div>
                  ) : (
                    <div key={i} className="flex min-h-[11.5rem] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/25 text-white/55"><Smartphone className="h-7 w-7" /><span className="mt-2 text-sm font-semibold">Jogador {i + 1}</span></div>
                  )
                })}
              </div>
              <div className="mt-6"><Configurar config={config} onMudar={mudarConfig} online={online} tvGeral={tvGeral} /></div>
            </div>
            <div className="flex flex-col items-center justify-center gap-5">
              <div className="rounded-3xl bg-white p-4 text-center text-black">
                <QrCode texto={endereco} tamanho={230} />
                <p className="mt-2 text-sm font-semibold">Aponte a câmera do celular</p>
                <p className="text-4xl font-black tracking-[0.2em]">{codigo}</p>
              </div>
              <p className="text-sm text-white/70">{!temSupabase ? 'Sem conexão configurada: só dá pra jogar no teclado.' : ligado ? `Sala aberta. Dá pra entrar até ${MAX}.` : 'Abrindo a sala…'}</p>
              {celular && <><button type="button" onClick={compartilhar} className="rounded-xl bg-white/10 px-5 py-3 font-bold">Compartilhar link</button>{avisoLink && <p className="text-sm text-[#7dff9a]">{avisoLink}</p>}</>}
              <button type="button" disabled={!jogadores.length} onClick={avancar} className="flex w-full max-w-xs items-center justify-center gap-3 rounded-2xl bg-[#ffd23a] py-5 text-2xl font-black italic text-black disabled:opacity-35"><Play className="h-7 w-7 fill-current" /> LARGAR</button>
              {!celular && (
                <p className="max-w-xs text-center text-sm text-white/80">
                  {controles ? <><b className="text-[#7dff9a]">{controles} {controles > 1 ? 'controles ligados' : 'controle ligado'}.</b> Aperte ✕ pra entrar e OPTIONS pra largar.</> : 'Controle de PS5 no computador? Ligue por cabo ou Bluetooth e aperte um botão dele.'}
                  {controles > 0 && <span className="mt-1 block text-xs text-white/60">Na corrida: analógico vira · R2 ou ✕ acelera · L2 ou □ freia · R1 pula e faz drift · L1 ou ○ usa item · △ sacode</span>}
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-2 text-sm font-semibold">
                {!tvGeral && !jogadores.some((j) => j.id === TECLADO) && jogadores.length < MAX && <button type="button" onClick={() => adicionar(TECLADO, { nome: 'Teclado' })} className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5"><Keyboard className="h-4 w-4" /> Jogar no teclado</button>}
                <button type="button" onClick={() => document.documentElement.requestFullscreen?.()} className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5"><Maximize className="h-4 w-4" /> Tela cheia</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tela === 'carregando' && def && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0d0f18]">
          <p className="text-xl font-bold text-[#ffd23a]">{partida.config.modo === 'copa' ? `Corrida ${partida.n + 1} de ${partida.total}` : partida.config.modo === 'eliminacao' ? 'Eliminação: 16, 12, 8, 4…' : 'Corrida única'}</p>
          <h2 className="mt-2 text-7xl font-black italic">{def.nome}</h2>
          <p className="mt-4 text-white/60">{partida.config.cc}cc · {partida.grid.length} karts</p>
        </div>
      )}

      {tela === 'resultado' && partida?.resultado && (
        <Resultado partida={partida} geral={geral} titulo={geral ? 'Classificação geral' : def.nome} onProxima={avancar} rotulo={config.modo === 'copa' && partida.total > 1 && !geral ? 'Ver pontos' : partida.acabou ? 'Pódio' : 'Próxima corrida'} />
      )}

      {tela === 'podio' && partida?.resultado && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-5 bg-gradient-to-t from-black/80 to-transparent p-8 pt-24">
          <p className="text-6xl font-black italic text-[#ffd23a]" style={{ textShadow: '0 4px 0 rgba(0,0,0,.4)' }}>{partida.resultado.geral[0].nome} venceu!</p>
          <p className="flex gap-10 text-xl font-bold">{partida.resultado.geral.slice(0, 3).map((k) => <span key={k.id}>{k.pos}º {k.nome}{config.modo === 'copa' && ` · ${k.pontos} pts`}</span>)}</p>
          <button type="button" onClick={avancar} className="pointer-events-auto rounded-2xl bg-[#ffd23a] px-8 py-4 text-xl font-black text-black">Jogar de novo</button>
        </div>
      )}

      <div className={`absolute flex gap-2 ${tela === 'corrida' ? 'bottom-1 left-1/2 -translate-x-1/2 scale-75 opacity-25 hover:opacity-100' : 'right-6 top-4'}`}>
        <button type="button" aria-label={mudo ? 'Ligar som' : 'Desligar som'} onClick={() => { R.som.mudo(!mudo); setMudo(!mudo) }} className="rounded-full bg-black/45 p-2.5">{mudo ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
        <button type="button" aria-label="Sair" onClick={() => { if (tela === 'sala') onSair(); else if (window.confirm('Voltar pra sala? A corrida atual se perde.')) voltarSala() }} className="rounded-full bg-black/45 p-2.5"><X className="h-5 w-5" /></button>
      </div>
    </div>
  )
}

function TecladoEscolha({ j, ocupados, onMudar }) {
  const roda = (lista, atual, pula = []) => { let i = lista.findIndex((o) => o.id === atual); do i = (i + 1) % lista.length; while (pula.includes(lista[i].id) && lista[i].id !== atual); return lista[i].id }
  return (
    <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] font-bold">
      <button type="button" onClick={() => onMudar({ piloto: roda(PILOTOS, j.piloto, ocupados) })} className="rounded-lg bg-black/30 py-1.5">Piloto</button>
      <button type="button" onClick={() => onMudar({ kart: roda(KARTS, j.kart) })} className="flex items-center justify-center rounded-lg bg-black/30 py-1.5"><img src={retratoKart(j.kart)} alt="" className="mr-1 h-4" />Kart</button>
      <p className="col-span-2 text-center font-medium leading-tight opacity-85">Setas · espaço pula/drift · shift item</p>
    </div>
  )
}
