import { useMemo } from 'react'
import QRCode from 'qrcode'

// QR em SVG desenhado por nós (sem innerHTML): um retângulo por módulo escuro.
export default function QrCode({ texto, tamanho = '10rem', rotulo = 'QR code para entrar', className = '' }) {
  const { n, escuros } = useMemo(() => {
    const qr = QRCode.create(texto, { errorCorrectionLevel: 'M' })
    const n = qr.modules.size
    const escuros = []
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(y, x)) escuros.push([x, y])
    return { n, escuros }
  }, [texto])
  return (
    <svg
      role="img"
      aria-label={rotulo}
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      width={tamanho}
      height={tamanho}
      className={className}
      shapeRendering="crispEdges"
    >
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      {escuros.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0b0b10" />
      ))}
    </svg>
  )
}
