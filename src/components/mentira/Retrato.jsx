// O marujo em retrato, para o celular. A folha tem 4×2 desenhos, na ordem de BICHOS.
import folha from '../../assets/role/piratas.webp'
import { BICHOS } from './anfitriao.js'
import { CORES } from './cena/bichos.js'

export default function Retrato({ bicho, className = 'h-11 w-11', style }) {
  const i = Math.max(0, BICHOS.indexOf(bicho))
  return (
    <span
      aria-hidden="true"
      className={`block shrink-0 rounded-full ${className}`}
      style={{ backgroundImage: `url(${folha})`, backgroundSize: '400% 200%', backgroundPosition: `${((i % 4) / 3) * 100}% ${Math.floor(i / 4) * 100}%`, boxShadow: `0 0 0 3px ${CORES[bicho]}, 0 6px 14px rgba(0,0,0,.55)`, ...style }}
    />
  )
}
