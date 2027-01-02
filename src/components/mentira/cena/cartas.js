// Desenho das cartas em canvas, usado na cena 3D e no celular (a mesma cara nos dois).
import { CORINGA, NOMES } from '../motor.js'
import marca from '../../../assets/role/cerne.webp'

// O baralho é da Cerne. O logo carrega depois: quem desenhou antes redesenha quando `logoPronto` resolver.
const logo = new Image()
logo.src = marca
export const logoPronto = logo.decode().catch(() => {})
export const temLogo = () => logo.complete && logo.naturalWidth > 0

export const ESTILO = {
  J: { cor: '#1d6f5f', simbolo: '⚓' },
  Q: { cor: '#8a2d6b', simbolo: '❀' },
  K: { cor: '#a4161a', simbolo: '♛' },
  A: { cor: '#1d3557', simbolo: '✦' },
  [CORINGA]: { cor: '#5a189a', simbolo: '☠' },
}
export const rotuloDaCarta = (v) => (v === CORINGA ? 'Coringa' : NOMES[v])

const retangulo = (c, x, y, l, a, r) => { c.beginPath(); c.roundRect(x, y, l, a, r) }

export function desenharCarta(valor) {
  const el = document.createElement('canvas')
  el.width = 256
  el.height = 358
  const c = el.getContext('2d')
  const verso = !valor
  retangulo(c, 0, 0, 256, 358, 22)
  c.fillStyle = verso ? '#07130f' : '#f6ecd2'
  c.fill()
  c.lineWidth = 8
  c.strokeStyle = verso ? '#5fd3ab' : ESTILO[valor].cor
  retangulo(c, 12, 12, 232, 334, 16)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (verso) {
    c.strokeStyle = 'rgba(95,211,171,.28)'
    c.lineWidth = 3
    retangulo(c, 24, 24, 208, 310, 10)
    c.stroke()
    const brilho = c.createRadialGradient(128, 160, 10, 128, 160, 130)
    brilho.addColorStop(0, 'rgba(95,211,171,.35)')
    brilho.addColorStop(1, 'rgba(95,211,171,0)')
    c.fillStyle = brilho
    c.fillRect(24, 24, 208, 310)
    if (temLogo()) c.drawImage(logo, 38, 70, 180, 180)
    c.fillStyle = '#d9fbee'
    c.font = '800 34px Georgia, serif'
    c.fillText('CERNE', 128, 292)
    return el
  }
  // marca da casa na frente também: selo escuro no canto de cima
  if (temLogo()) {
    c.fillStyle = '#07130f'
    c.beginPath()
    c.arc(208, 56, 28, 0, Math.PI * 2)
    c.fill()
    c.drawImage(logo, 186, 34, 44, 44)
  }
  const { cor, simbolo } = ESTILO[valor]
  c.fillStyle = cor
  const letra = valor === CORINGA ? '★' : valor
  c.font = '800 62px Georgia, serif'
  c.fillText(letra, 48, 56)
  c.fillText(letra, 208, 306)
  c.font = '128px "Segoe UI Symbol", serif'
  c.fillText(simbolo, 128, 162)
  c.font = '800 40px Georgia, serif'
  c.fillText(rotuloDaCarta(valor).toUpperCase(), 128, 268)
  return el
}
