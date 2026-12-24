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
// Lado em que o celular está deitado (90 = topo pra esquerda, 270 = topo pra direita). A tela só decide se estiver
// deitada; com ela em pé (rotação travada ou girou sozinha) quem decide é a gravidade. Sem certeza, fica o que estava.
export function ladoDeitado(anguloTela, telaDeitada, beta, gama, antes = 90) {
  if (telaDeitada) return anguloTela
  if (beta == null || gama == null) return antes
  const ux = -Math.cos(beta * RAD) * Math.sin(gama * RAD)
  return ux > 0.6 ? 90 : ux < -0.6 ? 270 : antes
}
// Ponto da tela visto pelo controle, que está girado em relação à página. A origem é o centro.
export function pontoNoControle(x, y, giro, larg, alt) {
  const r = giro * RAD, X = x - larg / 2, Y = y - alt / 2
  return { x: X * Math.cos(r) + Y * Math.sin(r), y: Y * Math.cos(r) - X * Math.sin(r) }
}
export function curvaVolante(graus, sensibilidade = 1) {
  const max = 34 / sensibilidade, morta = 2.5
  const a = Math.abs(graus)
  if (a < morta) return 0
  return Math.sign(graus) * Math.min(1, (a - morta) / (max - morta)) ** 1.15
}
// Sacudida = tranco rápido em qualquer direção. Compara com a média recente da própria leitura, então funciona
// também em aparelho que só informa a aceleração junto com a gravidade. Virar o "volante" é lento e não dispara.
export function detectorSacudida(limite = 6.5) {
  let media = null
  return (e) => {
    const l = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity
    if (l?.x == null) return false
    const a = [l.x, l.y, l.z]
    if (!media) { media = a; return false }
    const tranco = Math.hypot(a[0] - media[0], a[1] - media[1], a[2] - media[2])
    media = media.map((m, i) => m + (a[i] - m) * 0.12)
    return tranco > limite
  }
}
// As duas permissões são pedidas juntas, no mesmo toque: o iPhone recusa a segunda se ela vier depois de uma espera.
export async function pedirPermissao() {
  try {
    const pedir = (E) => (E?.requestPermission ? E.requestPermission() : Promise.resolve('granted'))
    const movimento = pedir(window.DeviceMotionEvent).catch(() => 'denied')
    const giro = await pedir(window.DeviceOrientationEvent)
    await movimento
    return giro === 'granted' && !!window.DeviceOrientationEvent
  } catch { return false }
}
