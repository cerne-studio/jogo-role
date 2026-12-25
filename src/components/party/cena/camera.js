import { santos } from '../dados/santos.js'
import { ALTO, CASAS, ELIPSE } from './layout.js'
import { rumoDe } from './personagens/poses.js'

// Câmera do tabuleiro. Puro (sem three): recebe a vista e devolve { olho, mira }; o palco só copia.
// Um plano é { foco, az, el, dist }: az = lado de onde a câmera olha (0 = frente, z+), el = altura, em rad.
export const FOV = 40
export const ABERTURA = 4500 // ms do sobrevoo
const CORTE = 1700 // ms do corte de troféu e de evento (o quadro inteiro dura 3000)
export const LADO_DADO = 3.3 // do meio da casa ao pandeiro
const TAN = Math.tan(FOV * Math.PI / 360)
const SUAVE = 240 // ms do amortecimento
const LONGE = 8 // o foco saltou mais que isto: corta em vez de atravessar o mapa
const PERTO = { el: .6, dist: 9.6 }, FRENTE = { el: .56, dist: 10.5 }
const LUGAR_BONDE = { x: 4.4, y: .8, z: -4 }

const SAIDAS = Object.fromEntries(santos.map(c => [c.id, c.saidas]))
const suave = k => k * k * (3 - 2 * k)
const arco = a => Math.atan2(Math.sin(a), Math.cos(a))
const eixos = (az, el) => {
  const sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el)
  return { r: { x: ca, y: 0, z: -sa }, u: { x: -sa * se, y: ce, z: -ca * se }, b: { x: sa * ce, y: se, z: ca * ce } }
}
const ponto = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z

// Menor distância que deixa todos os pontos dentro das margens (fração da meia tela em cada lado).
function enquadrar(pontos, { az = 0, el, aspecto, lados = .94, topo = .9, base = .84 }) {
  const { r, u, b } = eixos(az, el), tx = TAN * aspecto * lados
  let dir = -Infinity, esq = Infinity, cima = -Infinity, baixo = Infinity
  for (const p of pontos) {
    const x = ponto(p, r), y = ponto(p, u), z = ponto(p, b)
    dir = Math.max(dir, x + tx * z); esq = Math.min(esq, x - tx * z)
    cima = Math.max(cima, y + TAN * topo * z); baixo = Math.min(baixo, y - TAN * base * z)
  }
  const d = Math.max((dir - esq) / (2 * tx), (cima - baixo) / (TAN * (topo + base)))
  const cx = (dir + esq) / 2, cy = ((cima - TAN * topo * d) + (baixo + TAN * base * d)) / 2
  // o foco fica no chão, no meio da tela
  const s = -(cx * r.y + cy * u.y) / b.y
  return { foco: { x: r.x * cx + u.x * cy + b.x * s, y: 0, z: r.z * cx + u.z * cy + b.z * s }, az, el, dist: d - s }
}

const comCabeca = ids => ids.flatMap(id => { const { x, z } = CASAS[id]; return [-1.2, 1.2].flatMap(l => [{ x: x + l, y: 0, z }, { x: x + l, y: ALTO + .5, z }]) })
// 6 = topo da taça, que pode estar em qualquer casa do anel
const TODAS = [...comCabeca(Object.keys(CASAS)), ...Object.values(CASAS).map(({ x, z }) => ({ x, y: 6, z }))], BIFURCACAO = comCabeca(['17', '18', '19', '20', '21', '22', '23', '24', '25'])
export const geral = aspecto => enquadrar(TODAS, { el: .7, aspecto, topo: .97 })
const bifurcacao = aspecto => enquadrar(BIFURCACAO, { el: .8, aspecto, topo: .82, base: .62 })

// Para onde o caminho segue: no pulo, a casa de chegada; parado, a média das saídas.
export function rumoDaCasa(casa) {
  const p = CASAS[casa], saidas = SAIDAS[casa].map(id => CASAS[id])
  const x = saidas.reduce((s, q) => s + q.x, 0) / saidas.length, z = saidas.reduce((s, q) => s + q.z, 0) / saidas.length
  return rumoDe(x - p.x, z - p.z)
}

// Lado de dentro do circuito, sempre à direita de quem anda: fora ficam palmeiras e prédios.
export const ladoDoDado = casa => { const r = rumoDaCasa(casa); return { x: -Math.cos(r), z: Math.sin(r) } }

// A vez de alguém, parado: a câmera está por trás e o personagem se vira para ela.
export const naVez = ({ evento: ev, decisao, salto }) => !salto && (ev ? ev.tipo === 'dado' : decisao === 'turno')
// Três quartos para a lente, já olhando para o lado do dado.
export const olharDaVez = casa => atras(CASAS[casa], rumoDaCasa(casa), 1).az + .6

const recuo = aspecto => Math.max(1, 1.5 / aspecto)

export function atras(p, rumo, aspecto, lado = null) {
  const costas = arco(rumo + Math.PI)
  const foco = { x: p.x + Math.sin(rumo) * .8, y: 1.3, z: p.z + Math.cos(rumo) * .8 }
  if (lado) { foco.x += lado.x * 1.2; foco.z += lado.z * 1.2 }
  // três quartos, puxando para a frente da maquete, sem salto quando o rumo dá a volta
  return { foco, az: costas - .5 * Math.sin(costas), el: PERTO.el, dist: PERTO.dist * recuo(aspecto) }
}
export const frente = (p, aspecto) => ({ foco: { x: p.x, y: 1.4, z: p.z }, az: 0, el: FRENTE.el, dist: FRENTE.dist * recuo(aspecto) })

// Fim de partida: baixo e perto, o rosto e os braços de quem venceu enchem a tela.
export const comemoracao = (p, aspecto) => ({ foco: { x: p.x, y: 1.75, z: p.z }, az: .22, el: .3, dist: 7.6 * recuo(aspecto) })

// Plano pedido pela vista. Só decide o que mostrar; o movimento é de criarCamera.
export function plano({ vista, posicao, aspecto }) {
  const { evento: ev, salto, ativo, caminho, decisao } = vista ?? {}
  if (caminho) return { tipo: 'bifurcacao', ...bifurcacao(aspecto) }
  const corte = ev && vista.agora - ev.inicio < CORTE
  if (corte && ev.tipo === 'trofeuMudou') {
    const p = CASAS[ev.casa]
    return { tipo: 'trofeu', corte: true, foco: { x: p.x, y: 2.6, z: p.z }, az: 0, el: .42, dist: 13 * recuo(aspecto) }
  }
  if (corte && ev.tipo === 'sorteio' && ev.evento === 'bonde') return { tipo: 'evento', corte: true, foco: LUGAR_BONDE, az: .5, el: .5, dist: 11 * recuo(aspecto) }
  if (corte && ev.tipo === 'sorteio' && ev.evento === 'mare') return { tipo: 'evento', corte: true, foco: { x: 0, y: 0, z: ELIPSE.b }, az: .55, el: .3, dist: 27 * recuo(aspecto) }
  const campeao = vista?.vencedores?.length && posicao(vista.vencedores[0])
  if (campeao) return { tipo: 'comemoracao', ...comemoracao(campeao, aspecto) }
  const p = ativo && posicao(ativo)
  if (!p) return { tipo: 'geral', ...geral(aspecto) }
  const anda = salto?.jogador === ativo && !salto.teleporte
  if (anda) return { tipo: 'atras', ...atras(p, rumoDe(CASAS[salto.para].x - CASAS[salto.de].x, CASAS[salto.para].z - CASAS[salto.de].z), aspecto) }
  const casa = vista.casas[ativo]
  if (!salto && (ev ? ['dado', 'passo'].includes(ev.tipo) : decisao === 'turno')) return { tipo: 'atras', ...atras(p, rumoDaCasa(casa), aspecto, ladoDoDado(casa)) }
  return { tipo: 'frente', ...frente(p, aspecto) }
}

export function criarCamera() {
  let atual = null, antes = null, lobby = null, voo = ABERTURA, passeio = 0
  const pronto = () => {
    const { b } = eixos(atual.az, atual.el), { foco: f, dist: d } = atual
    return { tipo: antes?.tipo, mira: { ...f }, olho: { x: f.x + b.x * d, y: f.y + b.y * d, z: f.z + b.z * d } }
  }
  return {
    cortar() { atual = null }, // voltando de outra cena
    atualizar({ vista = null, noLobby = false, posicao, aspecto, dt }) {
      if (noLobby ? lobby !== true : lobby === true) voo = 0 // sala aberta e partida começando; partida retomada não tem
      lobby = noLobby
      if (vista?.evento || vista?.caminho) voo = ABERTURA // o jogo andou: acabou o passeio
      let alvo = plano({ vista, posicao, aspecto })
      if (voo < ABERTURA) {
        const k = 1 - suave(voo / ABERTURA), g = geral(aspecto)
        voo += dt; passeio = 0
        alvo = { tipo: 'abertura', foco: g.foco, az: -1.15 * k, el: g.el - .4 * k, dist: g.dist * (1 + .35 * k) }
        atual = { ...alvo, foco: { ...alvo.foco } }; antes = alvo
        return pronto()
      }
      if (noLobby) { passeio += dt / 1000; alvo.az = Math.sin(passeio * .12) * .3 }
      const abre = alvo.tipo === 'geral' || alvo.tipo === 'bifurcacao' || antes?.tipo === 'geral' || antes?.tipo === 'bifurcacao' || antes?.tipo === 'abertura'
      const pulou = antes && !abre && Math.hypot(alvo.foco.x - antes.foco.x, alvo.foco.z - antes.foco.z) > LONGE
      if (!atual || pulou || (!!alvo.corte !== !!antes.corte)) atual = { ...alvo, foco: { ...alvo.foco } }
      else {
        const k = 1 - Math.exp(-dt / SUAVE)
        for (const e of ['x', 'y', 'z']) atual.foco[e] += (alvo.foco[e] - atual.foco[e]) * k
        atual.az += arco(alvo.az - atual.az) * k
        atual.el += (alvo.el - atual.el) * k
        atual.dist *= (alvo.dist / atual.dist) ** k
      }
      antes = alvo
      return pronto()
    },
  }
}
