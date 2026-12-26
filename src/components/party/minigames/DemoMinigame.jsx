import { useEffect, useRef, useState } from 'react'
import PartyCena from '../PartyCena.jsx'
import { criarAnfitriaoDemo } from '../demo/roteiro.js'
import { ELENCO } from '../cena/personagens/elenco.js'
import { JOGOS } from '../textos.js'
import { direcaoDe } from './base.js'
import { criarMinigame, JOGOS as CATALOGO, SORTEAVEIS } from './catalogo.js'
import { CORES } from '../cena/layout.js'
import { definirLeveza, levezaPara } from '../cena/personagens/boneco.js'
import { pedir } from './testes/mesa.js'
import PlacarMinigame from './PlacarMinigame.jsx'

const ASSENTOS = Object.fromEntries(Object.keys(CORES).map((id, i) => [id, { nome: ELENCO[i].nome, controle: 'humano', presente: true }]))
const EIXOS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

// Um minigame em sequência, sem partida nem rede: bots em todos, e o teclado assume o primeiro personagem.
function criarAnfitriao(jogo, tipo, mesa, pular) {
  const estado = criarAnfitriaoDemo().estadoExibido(), teclas = new Set()
  let vez = 0, envio = 0, botao = 0, assumiu = false
  const h = {
    fase: 'jogo', corrida: null, pausada: false, apresentacao: [], ocupadoAte: 0, olhar: null, encenar: null,
    clock: () => 0,
    get estado() { return { ...estado, fase: 'turno', decisao: h.corrida.decisao } },
    estadoExibido: () => h.estado,
    novo() {
      const id = `demo-${++vez}`
      envio = botao = 0
      const d = { ...pedir(tipo, mesa), id }
      if (d.dados.solo) { d.dados.solo = 'j1'; d.dados.times = [['j1'], d.dados.participantes.filter(p => p !== 'j1')] }
      h.corrida = criarMinigame(jogo, d, { chave: `${jogo}:${id}`, nonce: id })
      if (vez === 1 && pular) h.corrida.avancar(pular, Object.fromEntries(d.dados.participantes.map(p => [p, { controle: 'bot' }])))
    },
    tecla(codigo, desceu, repetida) {
      if (codigo !== 'Space' && !EIXOS[codigo]) return false
      assumiu = true
      if (codigo === 'Space') { if (desceu && !repetida) botao++ } else if (desceu) teclas.add(codigo); else teclas.delete(codigo)
      return true
    },
    soltar() { teclas.clear() },
    avancar(dt) {
      if (assumiu) {
        const [x, z] = [...teclas].reduce((s, t) => [s[0] + EIXOS[t][0], s[1] + EIXOS[t][1]], [0, 0])
        h.corrida.toque('j1', { dir: direcaoDe(x, z), b: botao, s: ++envio })
      }
      h.corrida.avancar(dt, Object.fromEntries(h.corrida.participantes.map((id, i) => [id, { controle: assumiu && !i ? 'humano' : 'bot' }])))
      if (h.corrida.terminou) h.novo()
    },
  }
  h.novo()
  return h
}

// ?party=demo&jogo=<id>&tipo=todos|times|solo|duelo&mesa=4..8&pular=<ms> · setas e espaço jogam com o primeiro personagem; ui=0 esconde os botões
export default function DemoMinigame({ jogo }) {
  const [busca] = useState(() => new URLSearchParams(window.location.search)), { tipos, ate = 8 } = CATALOGO[jogo]
  const tipo = tipos.includes(busca.get('tipo')) ? busca.get('tipo') : tipos[0], mesa = Math.max(4, Math.min(ate, Number(busca.get('mesa')) || 4))
  const [anfitriao] = useState(() => { definirLeveza(levezaPara(mesa)); return criarAnfitriao(jogo, tipo, mesa, Number(busca.get('pular')) || 0) }), ref = useRef(anfitriao)
  const [, atualizar] = useState(0)
  useEffect(() => {
    let antes = performance.now(), pedido = requestAnimationFrame(function quadro(agora) {
      pedido = requestAnimationFrame(quadro)
      anfitriao.avancar(Math.min(100, agora - antes)); antes = agora
    })
    const timer = setInterval(() => atualizar(x => x + 1), 100)
    const tecla = e => { if (anfitriao.tecla(e.code, e.type === 'keydown', e.repeat)) e.preventDefault() }
    const soltar = () => anfitriao.soltar()
    window.addEventListener('keydown', tecla); window.addEventListener('keyup', tecla); window.addEventListener('blur', soltar)
    return () => {
      cancelAnimationFrame(pedido); clearInterval(timer)
      window.removeEventListener('keydown', tecla); window.removeEventListener('keyup', tecla); window.removeEventListener('blur', soltar)
    }
  }, [anfitriao])

  return <main className="fixed inset-0 text-white">
    <PartyCena anfitriaoRef={ref} />
    <PlacarMinigame corrida={anfitriao.corrida} assentos={ASSENTOS} />
    {busca.get('ui') !== '0' && <details className="absolute right-3 top-3 z-20 text-right text-sm font-semibold"><summary className="cursor-pointer rounded-full bg-amber-300 px-4 py-2 text-black">Trocar jogo</summary><nav aria-label="Minigames" className="mt-2 flex max-h-[80dvh] flex-col items-end gap-1.5 overflow-auto">
      <p className="flex gap-1.5">{tipos.map(t => <a key={t} href={`?party=demo&jogo=${jogo}&tipo=${t}&mesa=${mesa}`} className={`rounded-full px-3 py-1.5 ${t === tipo ? 'bg-amber-300 text-black' : 'bg-black/75'}`}>{{ todos: 'cada um por si', times: 'equipes', solo: '1 contra todos', duelo: 'duelo' }[t]}</a>)}</p>
      <p className="flex gap-1.5">{[4, 6, 8].filter(n => n <= ate).map(n => <a key={n} href={`?party=demo&jogo=${jogo}&tipo=${tipo}&mesa=${n}`} className={`rounded-full px-3 py-1.5 ${n === mesa ? 'bg-amber-300 text-black' : 'bg-black/75'}`}>{n} pessoas</a>)}</p>
      {SORTEAVEIS.map(id => <a key={id} href={`?party=demo&jogo=${id}`} aria-current={id === jogo ? 'page' : undefined} className={`rounded-full px-4 py-2 text-black ${id === jogo ? 'bg-amber-300' : 'bg-white/90'}`}>{JOGOS[id].nome}</a>)}
      <a href="?party=demo" className="rounded-full bg-black/75 px-4 py-2">Tabuleiro</a>
      <p className="rounded-full bg-black/75 px-4 py-2">Setas e espaço jogam com {ELENCO[0].nome}</p>
    </nav></details>}
  </main>
}
