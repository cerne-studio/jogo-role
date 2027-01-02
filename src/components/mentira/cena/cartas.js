// Desenho das cartas em canvas, usado na cena 3D e no celular (a mesma cara nos dois).
import { CORINGA, NOMES } from '../motor.js'
import marca from '../../../assets/role/cerne.webp'

// O baralho é da Cerne. O logo carrega depois: quem desenhou antes redesenha quando `logoPronto` resolver.
const logo = new Image()
logo.src = marca
export const logoPronto = logo.decode().catch(() => {})
export const temLogo = () => logo.complete && logo.naturalWidth > 0

export const ESTILO = {
  J: { cor: '#2ee6c5' },
  Q: { cor: '#ff5fc4' },
  K: { cor: '#ffc857' },
  A: { cor: '#58a9ff' },
  [CORINGA]: { cor: '#b48cff' },
}
export const rotuloDaCarta = (v) => (v === CORINGA ? 'Coringa' : NOMES[v])

const LETRA = '"Segoe UI", "SF Pro Display", Roboto, system-ui, sans-serif'
const retangulo = (c, x, y, l, a, r) => { c.beginPath(); c.roundRect(x, y, l, a, r) }
const poligono = (c, pontos) => { c.beginPath(); pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath() }
const hexagono = (c, x, y, r) => poligono(c, Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((Math.PI / 3) * i - Math.PI / 2), y + r * Math.sin((Math.PI / 3) * i - Math.PI / 2)]))

// Fundo comum: obsidiana, malha fina, trilhas de circuito e moldura metálica com a cor da carta.
function base(c, cor) {
  const fundo = c.createLinearGradient(0, 0, 256, 358)
  fundo.addColorStop(0, '#15212b')
  fundo.addColorStop(0.5, '#090d13')
  fundo.addColorStop(1, '#111a24')
  retangulo(c, 0, 0, 256, 358, 22)
  c.fillStyle = fundo
  c.fill()
  c.save()
  c.clip()
  c.strokeStyle = 'rgba(255,255,255,.045)'
  c.lineWidth = 1
  for (let x = 16; x < 256; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 358); c.stroke() }
  for (let y = 16; y < 358; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke() }
  c.strokeStyle = cor
  c.fillStyle = cor
  c.globalAlpha = 0.35
  c.lineWidth = 2
  for (const t of [[[18, 150], [40, 150], [56, 134], [56, 104]], [[18, 178], [48, 178], [66, 196]], [[238, 208], [216, 208], [200, 224], [200, 254]], [[238, 180], [208, 180], [190, 162]]]) {
    c.beginPath()
    t.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
    const [x, y] = t.at(-1)
    c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill()
  }
  c.globalAlpha = 1
  // reflexo diagonal, o toque de carta envernizada
  const reflexo = c.createLinearGradient(0, 0, 256, 260)
  reflexo.addColorStop(0.3, 'rgba(255,255,255,0)')
  reflexo.addColorStop(0.45, 'rgba(255,255,255,.09)')
  reflexo.addColorStop(0.6, 'rgba(255,255,255,0)')
  c.fillStyle = reflexo
  c.fillRect(0, 0, 256, 358)
  c.restore()
  const metal = c.createLinearGradient(0, 0, 256, 358)
  metal.addColorStop(0, cor)
  metal.addColorStop(0.35, '#ffffff')
  metal.addColorStop(0.55, cor)
  metal.addColorStop(1, '#2b3a46')
  c.strokeStyle = metal
  c.lineWidth = 5
  retangulo(c, 5, 5, 246, 348, 18)
  c.stroke()
  c.strokeStyle = 'rgba(255,255,255,.16)'
  c.lineWidth = 1.5
  retangulo(c, 15, 15, 226, 328, 12)
  c.stroke()
}

// Emblemas desenhados em traço (não dependem da fonte do aparelho), centrados em 0,0.
const EMBLEMA = {
  J(c) { // âncora
    c.beginPath(); c.arc(0, -42, 12, 0, Math.PI * 2); c.moveTo(0, -30); c.lineTo(0, 48); c.moveTo(-26, -12); c.lineTo(26, -12); c.moveTo(-46, 12); c.quadraticCurveTo(-36, 50, 0, 50); c.quadraticCurveTo(36, 50, 46, 12); c.stroke()
    for (const s of [-1, 1]) { poligono(c, [[s * 46, 2], [s * 58, 22], [s * 34, 22]]); c.fill() }
  },
  Q(c) { // joia lapidada
    poligono(c, [[-30, -40], [30, -40], [54, -10], [0, 52], [-54, -10]]); c.stroke()
    c.beginPath(); c.moveTo(-54, -10); c.lineTo(54, -10); c.moveTo(-30, -40); c.lineTo(-16, -10); c.lineTo(0, 52); c.lineTo(16, -10); c.lineTo(30, -40); c.moveTo(-16, -10); c.lineTo(0, -40); c.lineTo(16, -10); c.stroke()
  },
  K(c) { // coroa
    poligono(c, [[-52, 30], [-56, -32], [-26, -4], [0, -46], [26, -4], [56, -32], [52, 30]]); c.stroke()
    c.beginPath(); c.moveTo(-50, 46); c.lineTo(50, 46); c.stroke()
    for (const [x, y] of [[-56, -34], [0, -48], [56, -34]]) { c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill() }
  },
  A(c) { // estrela-guia
    poligono(c, [[0, -56], [12, -12], [56, 0], [12, 12], [0, 56], [-12, 12], [-56, 0], [-12, -12]]); c.stroke()
    c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fill()
    for (const [x, y] of [[-32, -32], [32, -32], [-32, 32], [32, 32]]) { c.beginPath(); c.arc(x, y, 3.5, 0, Math.PI * 2); c.fill() }
  },
  [CORINGA](c) { // caveira
    c.beginPath(); c.arc(0, -10, 40, Math.PI * 0.75, Math.PI * 2.25); c.lineTo(22, 40); c.lineTo(-22, 40); c.closePath(); c.stroke()
    for (const x of [-16, 16]) { hexagono(c, x, -8, 12); c.fill() }
    poligono(c, [[0, 8], [7, 20], [-7, 20]]); c.fill()
    c.beginPath(); for (const x of [-9, 0, 9]) { c.moveTo(x, 28); c.lineTo(x, 40) } c.stroke()
  },
}

export function desenharCarta(valor) {
  const el = document.createElement('canvas')
  el.width = 384
  el.height = 537
  const c = el.getContext('2d')
  c.scale(1.5, 1.5)
  const verso = !valor
  const cor = verso ? '#5fd3ab' : ESTILO[valor].cor
  base(c, cor)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const brilho = c.createRadialGradient(128, 170, 8, 128, 170, 125)
  brilho.addColorStop(0, `${cor}66`)
  brilho.addColorStop(1, `${cor}00`)
  c.fillStyle = brilho
  c.fillRect(16, 40, 224, 260)
  c.strokeStyle = cor
  c.fillStyle = cor

  if (verso) {
    c.lineWidth = 2
    c.globalAlpha = 0.55
    hexagono(c, 128, 166, 108); c.stroke()
    c.globalAlpha = 0.25
    hexagono(c, 128, 166, 122); c.stroke()
    c.globalAlpha = 1
    if (temLogo()) c.drawImage(logo, 48, 86, 160, 160)
    c.fillStyle = '#eafff6'
    c.font = `800 30px ${LETRA}`
    c.letterSpacing = '10px'
    c.fillText('CERNE', 133, 308)
    return el
  }

  c.lineWidth = 2
  c.globalAlpha = 0.45
  hexagono(c, 128, 166, 94); c.stroke()
  c.globalAlpha = 1
  c.save()
  c.translate(128, 166)
  c.lineWidth = 7
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.shadowColor = cor
  c.shadowBlur = 18
  EMBLEMA[valor](c)
  c.restore()

  const letra = valor === CORINGA ? '★' : valor
  c.shadowColor = cor
  c.shadowBlur = 12
  c.fillStyle = '#ffffff'
  c.font = `900 66px ${LETRA}`
  c.fillText(letra, 52, 60)
  c.shadowBlur = 0
  // o nome numa plaqueta embaixo (a letra de ponta-cabeça ficava estranha)
  const nome = rotuloDaCarta(valor).toUpperCase()
  retangulo(c, 34, 280, 188, 48, 12)
  c.fillStyle = `${cor}2b`
  c.fill()
  c.strokeStyle = cor
  c.lineWidth = 2
  c.stroke()
  c.fillStyle = '#ffffff'
  c.font = `800 26px ${LETRA}`
  c.letterSpacing = '4px'
  c.fillText(nome, 130, 305)
  // marca da casa no canto de cima
  c.letterSpacing = '0px'
  if (temLogo()) c.drawImage(logo, 184, 30, 44, 44)
  return el
}
