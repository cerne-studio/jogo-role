// Desenho das cartas em canvas, usado na cena 3D e no celular (a mesma cara nos dois).
import { CORINGA, NOMES } from '../motor.js'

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
  c.fillStyle = verso ? '#14213d' : '#f6ecd2'
  c.fill()
  c.lineWidth = 8
  c.strokeStyle = verso ? '#e9b949' : ESTILO[valor].cor
  retangulo(c, 12, 12, 232, 334, 16)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (verso) {
    // rosa dos ventos
    c.translate(128, 179)
    c.strokeStyle = c.fillStyle = '#e9b949'
    c.lineWidth = 4
    for (const r of [78, 58]) { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke() }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.rotate((i * Math.PI) / 4)
      c.beginPath()
      c.moveTo(0, i % 2 ? -62 : -104)
      c.lineTo(13, 0)
      c.lineTo(-13, 0)
      c.fill()
      c.restore()
    }
    c.fillStyle = '#14213d'
    c.beginPath()
    c.arc(0, 0, 17, 0, Math.PI * 2)
    c.fill()
    return el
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
