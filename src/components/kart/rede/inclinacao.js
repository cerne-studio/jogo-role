// Direção pela inclinação do aparelho, segurado deitado com as duas mãos.
// Usa o "para cima" do mundo visto pelo celular: funciona tanto em pé (tipo volante) quanto deitado no colo.
const RAD = Math.PI / 180
export function rolagem(beta, gama, anguloTela) {
  const ux = -Math.cos(beta * RAD) * Math.sin(gama * RAD)
  const uy = Math.sin(beta * RAD)
  const t = anguloTela * RAD
  const subida = ux * Math.cos(t) - uy * Math.sin(t) // quanto o lado direito da tela aponta pra cima
  return -Math.asin(Math.max(-1, Math.min(1, subida))) / RAD // graus; positivo = virou pra direita
}
export function curvaVolante(graus, sensibilidade = 1) {
  const max = 34 / sensibilidade, morta = 2.5
  const a = Math.abs(graus)
  if (a < morta) return 0
  return Math.sign(graus) * Math.min(1, (a - morta) / (max - morta)) ** 1.15
}
export async function pedirPermissao() {
  try {
    const a = window.DeviceOrientationEvent?.requestPermission
    if (a && (await window.DeviceOrientationEvent.requestPermission()) !== 'granted') return false
    if (window.DeviceMotionEvent?.requestPermission) await window.DeviceMotionEvent.requestPermission()
    return !!window.DeviceOrientationEvent
  } catch { return false }
}
