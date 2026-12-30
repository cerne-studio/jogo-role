// Controles de videogame (PS5/PS4/Xbox) no computador da TV, pela Gamepad API do navegador.
// Só o mapeamento "standard" (Chrome e Edge entregam o DualSense assim, por cabo ou Bluetooth).
export const PREFIXO = 'pad:'
export const ehControle = (id) => typeof id === 'string' && id.startsWith(PREFIXO)
export const idDoControle = (indice) => `${PREFIXO}${indice}`
export const indiceDoControle = (id) => Number(id.slice(PREFIXO.length))

const BOTOES = ['x', 'circulo', 'quadrado', 'triangulo', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'cima', 'baixo', 'esquerda', 'direita']
const ZONA_MORTA = 0.14

const eixo = (v = 0) => (Math.abs(v) < ZONA_MORTA ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - ZONA_MORTA) / (1 - ZONA_MORTA)))

export function mapear(gp) {
  const b = Object.fromEntries(BOTOES.map((nome, i) => {
    const botao = gp.buttons[i]
    return [nome, !!botao && (botao.pressed || botao.value > 0.35)]
  }))
  return { indice: gp.index, id: idDoControle(gp.index), x: eixo(gp.axes[0]), y: eixo(gp.axes[1]), b }
}

export function lerControles(nav = globalThis.navigator) {
  const lista = nav?.getGamepads?.() ?? []
  return Array.from(lista).filter((gp) => gp && gp.connected && gp.mapping === 'standard').map(mapear)
}

// Guarda o quadro anterior de cada controle e devolve os botões que acabaram de ser apertados.
// O primeiro quadro conta: o navegador só mostra o controle depois de um aperto, e esse aperto tem que valer.
export function criarBordas() {
  const antes = new Map()
  return (pad) => {
    const a = antes.get(pad.indice) ?? {}
    antes.set(pad.indice, pad.b)
    return Object.fromEntries(BOTOES.map((n) => [n, pad.b[n] && !a[n]]))
  }
}

// Direção pra menus: direcional ou analógico, um passo por empurrão.
export function criarNavegador() {
  const antes = new Map()
  return (pad) => {
    const dir = pad.b.esquerda || pad.x < -0.5 ? 'esquerda' : pad.b.direita || pad.x > 0.5 ? 'direita' : pad.b.cima || pad.y < -0.5 ? 'cima' : pad.b.baixo || pad.y > 0.5 ? 'baixo' : null
    const a = antes.get(pad.indice)
    antes.set(pad.indice, dir)
    return a !== undefined && dir !== a ? dir : null
  }
}

export function vibrar(indice, { forca = 0.6, ms = 180 } = {}) {
  const gp = globalThis.navigator?.getGamepads?.()?.[indice]
  gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: forca, weakMagnitude: forca })?.catch?.(() => {})
}

// Volante e botões do kart, no mesmo formato que o teclado e o celular usam (v: -100..100, b: bits).
export function entradaKart(pad) {
  const { b } = pad
  const direcional = (b.direita ? 1 : 0) - (b.esquerda ? 1 : 0)
  // curva leve no analógico: fino no meio, total na ponta
  const analogico = Math.sign(pad.x) * Math.pow(Math.abs(pad.x), 1.4)
  const v = Math.round(100 * Math.max(-1, Math.min(1, direcional || analogico)))
  const bits = (b.x || b.r2 ? 1 : 0) | (b.quadrado || b.l2 ? 2 : 0) | (b.r1 ? 4 : 0) | (b.l1 || b.circulo ? 8 : 0) | (b.triangulo ? 16 : 0)
  return { v, b: bits }
}
