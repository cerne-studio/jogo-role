import { useEffect, useRef, useState } from 'react'
import { Corrida } from '../motor/corrida.js'
import { Espelho } from '../motor/espelho.js'
import { lerEntrada } from '../motor/entrada.js'
import { montarPista } from '../motor/pista.js'
import { pistaPorId } from '../dados/pistas.js'
import { Palco, Relogio } from '../cena/Palco.js'
import Hud, { lerHud } from './Hud.jsx'
import { criarEventosCorrida } from './eventosCorrida.js'

const pistas = {}
const obterPista = (id) => (pistas[id] ??= montarPista(pistaPorId(id)))

export default function CorridaConvidado({ args, k, meuId, rede, som, estado, entradaRef, receptorRef, onPronto, onItem, onPausar }) {
  const caixa = useRef(null), vivo = useRef({}), corrida = useRef(null), R = useRef({ avisos: {}, ultimaFoto: 0 }).current
  const [hud, setHud] = useState(null)
  const [pausou, setPausou] = useState(false)
  const [falhou, setFalhou] = useState(false)
  // tela e callbacks mudam a cada render do controle: ficam num ref pra corrida não ser remontada
  vivo.current = { tela: estado.tela, onPronto, onItem }
  useEffect(() => {
    // canvas novo a cada montagem: o contexto WebGL solto na limpeza não volta a ser usado
    const canvas = document.createElement('canvas')
    canvas.className = 'absolute inset-0 h-full w-full'
    caixa.current.append(canvas)
    let c, espelho, palco
    const relogio = new Relogio()
    try {
      // argumentos vêm da rede: se não montarem, mostra a saída em vez de tela preta
      c = new Corrida({ ...args, pista: obterPista(args.pista), espelho: meuId })
      espelho = new Espelho({ corrida: c, meuId })
      palco = new Palco(canvas, { leve: true })
      corrida.current = c
      palco.carregar(c, [meuId])
    } catch (erro) {
      console.error(erro)
      palco?.destruir(); canvas.remove(); setFalhou(true)
      return undefined
    }
    if (estado.visao !== 'geral') som?.tocar(pistaPorId(args.pista).tema)
    const evento = criarEventosCorrida({ corridaRef: corrida, som, avisos: R.avisos, ids: [meuId] })
    let antes = performance.now(), quadro, tHud = 0, primeiro = false, destruido = false, bipe = 4, ultimoItem = ''
    const foto = (m) => {
      if (m.t !== 'f' || m.k !== k || !espelho.receber(m)) return
      R.ultimaFoto = performance.now(); R.recuo = 1000; primeiro = true; setPausou(false)
    }
    receptorRef.current = foto
    const desenhar = (t) => {
      quadro = requestAnimationFrame(desenhar)
      const dt = Math.min(.1, (t - antes) / 1000); antes = t
      const entrada = entradaRef.current ?? { v: 0, b: 0, n: 0 }
      espelho.anotarEntrada(entrada.n)
      const pausaAte = estado.visao === 'geral' ? 3000 : 1000
      if (primeiro && !espelho.segurando && c.fase !== 'fim' && t - R.ultimaFoto < pausaAte) relogio.avancar(c, palco, dt, { [meuId]: lerEntrada(entrada.v, entrada.b) }, evento, espelho.rapido ? 6 : 1)
      palco.desenhar(dt, 1)
      const eu = c.porId[meuId]
      if (primeiro && eu && vivo.current.tela === 'corrida') {
        const n = Math.ceil(-c.tempo)
        if (n < bipe && n >= 1) { bipe = n; som?.evento('bipe') }
        som?.motor(eu.id, eu.giro > 0 ? eu.giro * c.vmax * 1.15 : eu.v, c.vmax, eu.drift, !eu.eliminado && !eu.chegou, 1, eu.turbo > 0 || eu.jato > 0)
        som?.brilhar(!eu.chegou && (eu.gigante > 0 || eu.invencivel > 0 || eu.jato > 0))
        // o botão de item não pode esperar o estado lento do anfitrião
        const item = { item: eu.item, usos: eu.usos, roleta: eu.roleta > 0 }, chave = JSON.stringify(item)
        if (chave !== ultimoItem) { ultimoItem = chave; vivo.current.onItem?.(item) }
      }
      if (primeiro && t - tHud > 80) { tHud = t; setHud(lerHud(c, R.avisos, meuId)) }
      if (primeiro && vivo.current.tela === 'corrida' && c.fase !== 'fim') {
        const semFoto = t - R.ultimaFoto
        if (semFoto > pausaAte) setPausou(true)
        if (semFoto > 3000 && !document.hidden && !rede.current?.direto()) {
          R.reconecta ??= t + (R.recuo ?? 1000) * (.75 + Math.random() * .5)
          if (t >= R.reconecta) {
            R.reconecta = null; R.recuo = Math.min(10000, (R.recuo ?? 1000) * 2)
            rede.current?.reconectar()
          }
        }
      }
    }
    const ro = new ResizeObserver(() => palco.ajustar()); ro.observe(canvas)
    requestAnimationFrame(() => { if (!destruido) { vivo.current.onPronto?.(); desenhar(performance.now()) } })
    return () => { destruido = true; cancelAnimationFrame(quadro); ro.disconnect(); receptorRef.current = null; som?.pararMotores(); som?.pararMusica(); palco.destruir(); palco.r.forceContextLoss?.(); canvas.remove(); corrida.current = null }
  }, [args, k, meuId, rede, som, entradaRef, receptorRef, R])
  if (falhou) return <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0d0f18] text-center"><p className="text-xl font-black">Não deu pra abrir a corrida</p><button type="button" onClick={onPausar} className="mt-5 rounded-xl bg-white px-5 py-3 font-black text-black">Sair</button></div>
  return <div className="absolute inset-0 overflow-hidden bg-[#0d0f18]"><div ref={caixa} className="absolute inset-0" />{hud && <Hud hud={hud} corridaRef={corrida} celular />}{pausou && <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-center"><p className="text-2xl font-black">{estado.visao === 'geral' ? 'TV pausou' : 'Anfitrião pausou'}</p><button type="button" onClick={onPausar} className="mt-5 rounded-xl bg-white px-5 py-3 font-black text-black">Sair</button></div>}</div>
}
