import { useEffect, useRef, useState } from 'react'
import PartyCena from './PartyCena.jsx'
import { criarAnfitriaoDemo } from './demo/roteiro.js'
import { ELENCO } from './cena/personagens/elenco.js'
import DemoMinigame from './minigames/DemoMinigame.jsx'
import DemoPodio from './demo/DemoPodio.jsx'
import { SORTEAVEIS } from './minigames/catalogo.js'
import Placar from './tela/Placar.jsx'
import Ganhos from './tela/Ganhos.jsx'
import Caminhos from './tela/Caminhos.jsx'
import { momentoDe, restantes, saldos } from './tela/ganhos.js'

const PLANOS = [['auto', 'Rodar tudo'], ['geral', 'Geral'], ['turno', 'Turno'], ['dado', 'Dado'], ['movimento', 'Movimento'], ['bifurcacao', 'Bifurcação'], ['ganhos', 'Ganhos'], ['comemoracao', 'Comemoração']]
const ASSENTOS = Object.fromEntries(['j1', 'j2', 'j3', 'j4'].map((id, i) => [id, { nome: ELENCO[i].nome, controle: 'humano', presente: true }]))
const FILA = [-4, 28] // calçada da frente, longe das casas
const botao = (ligado) => ({
  border: 0, borderRadius: 999, padding: '9px 15px', font: '600 14px system-ui, sans-serif', cursor: 'pointer',
  background: ligado ? '#ffd23f' : 'rgba(255,255,255,.92)', color: '#1d2a3a',
})

// Câmera de perto: a fila inteira (quem = -1) ou um boneco só, com giro.
function olharDePerto(quem, giro) {
  const x = quem < 0 ? FILA[0] : FILA[0] + (quem - 1.5) * 2.3, dist = quem < 0 ? 12.5 : 5.6
  return { olho: { x: x + Math.sin(giro) * dist, y: quem < 0 ? 3 : 2.5, z: FILA[1] + Math.cos(giro) * dist }, mira: { x, y: 1.68, z: FILA[1] } }
}

// Placar e ganhos iguais aos da TV, com relógio próprio para não redesenhar a página inteira.
function Painel({ anfitriao, aoQuadro, aoQuadroMapa }) {
  const [, atualizar] = useState(0)
  useEffect(() => { const timer = setInterval(() => atualizar(x => x + 1), 1000 / 30); return () => clearInterval(timer) }, [])
  const estado = anfitriao.estadoExibido(), { decorrido, quadro, passados } = momentoDe(anfitriao), d = estado.decisao?.tipo === 'caminho' && !quadro ? estado.decisao : null
  return <>
    {d && <Caminhos estado={estado} decisao={d} assentos={ASSENTOS} aoQuadro={aoQuadroMapa} />}
    <div style={{ position: 'absolute', left: 12, top: 12, zIndex: 10, color: '#fff' }}><Placar estado={estado} assentos={ASSENTOS} vez={anfitriao.trecho.quem ?? quadro?.jogador ?? null} saldos={saldos(estado, passados, decorrido)} /></div>
    <Ganhos aoQuadro={aoQuadro} quadro={quadro} restam={!d && restantes(estado, passados, quadro, decorrido)} assentos={ASSENTOS} />
  </>
}

export default function PartyDemo() {
  const jogo = new URLSearchParams(window.location.search).get('jogo')
  if (jogo === 'podio') return <DemoPodio />
  return SORTEAVEIS.includes(jogo) ? <DemoMinigame jogo={jogo} /> : <DemoTabuleiro />
}

// ?party=demo · parâmetros para captura repetível: plano, t (ms, a partir do plano se houver), quem (0-3 ou fila), acao, giro, parar=1, ui=0
function DemoTabuleiro() {
  const [anfitriao] = useState(criarAnfitriaoDemo), ref = useRef(anfitriao), aoQuadro = useRef(null), aoQuadroMapa = useRef(null)
  const [busca] = useState(() => new URLSearchParams(window.location.search))
  const [plano, setPlano] = useState(busca.get('plano') || 'auto')
  const [perto, setPerto] = useState(() => { const q = busca.get('quem'); return q === null ? null : q === 'fila' ? -1 : Number(q) })
  const [acao, setAcao] = useState(busca.get('acao') || 'parado')
  const giro = Number(busca.get('giro') || 0)

  useEffect(() => {
    anfitriao.irPara(0) // montagem dupla do React em desenvolvimento não pode pular para o plano seguinte
    if (plano !== 'auto') anfitriao.irAoPlano(plano, Number(busca.get('t') || 0))
    else if (busca.has('t')) anfitriao.irPara(Number(busca.get('t')))
    if (busca.get('olho')) {
      const [a, b, c, d, e, f] = busca.get('olho').split(',').map(Number)
      anfitriao.olhar = { olho: { x: a, y: b, z: c }, mira: { x: d, y: e, z: f } }
    }
    if (busca.get('parar') === '1') anfitriao.pausada = true
    let antes = performance.now(), pedido = requestAnimationFrame(function quadro(agora) {
      pedido = requestAnimationFrame(quadro)
      anfitriao.avancar(Math.min(100, agora - antes)); antes = agora
    })
    return () => cancelAnimationFrame(pedido)
    // só na montagem: depois disso quem manda são os botões
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (perto === null) { anfitriao.encenar = null; if (!busca.get('olho')) anfitriao.olhar = null; return }
    anfitriao.encenar = { fila: FILA, acao }
    anfitriao.olhar = olharDePerto(perto, giro)
  }, [anfitriao, perto, acao, giro, busca])

  const irPara = (p) => { setPerto(null); setPlano(p); if (p === 'auto') anfitriao.irPara(0); else anfitriao.irAoPlano(p) }
  return (
    <main style={{ position: 'fixed', inset: 0, background: '#7fc4ee' }}>
      <PartyCena anfitriaoRef={ref} aoQuadro={aoQuadro} aoQuadroMapa={aoQuadroMapa} />
      {perto === null && <Painel anfitriao={anfitriao} aoQuadro={aoQuadro} aoQuadroMapa={aoQuadroMapa} />}
      {busca.get('ui') !== '0' && (
        <nav aria-label="Demonstração" style={{ position: 'absolute', left: 16, right: 16, bottom: 16, display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {PLANOS.map(([id, nome]) => <button key={id} type="button" style={botao(perto === null && plano === id)} onClick={() => irPara(id)}>{nome}</button>)}
          <a href="?party=demo&jogo=ressaca" style={{ ...botao(false), textDecoration: 'none' }}>Minigames</a><a href="?party=demo&jogo=podio" style={{ ...botao(false), textDecoration: 'none' }}>Pódio</a>
          <button type="button" style={botao(perto === -1)} onClick={() => setPerto(-1)}>Os quatro</button>
          {ELENCO.slice(0, 4).map((p, i) => <button key={p.id} type="button" style={botao(perto === i)} onClick={() => setPerto(i)}>{p.nome}</button>)}
          {perto !== null && <button type="button" style={botao(acao === 'festa')} onClick={() => setAcao(a => (a === 'festa' ? 'parado' : 'festa'))}>Comemorar</button>}
        </nav>
      )}
    </main>
  )
}
