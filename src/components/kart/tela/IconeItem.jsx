import { useEffect, useState } from 'react'
import { ITENS } from '../motor/itens.js'
import { retratoItem } from './imagens.js'

const CORES = { nitro: '#2f7bff', nitro3: '#ff5a3a', oleo: '#a07bff', boliche: '#8a3dff', missil: '#ff3b4e', escudo: '#27c4ff', pulso: '#4fc8ff', ovni: '#2ed48b', overdrive: '#ffc21a', gigante: '#ff2f6d', jato: '#2f8bff', ima: '#ff2438', tornado: '#7fcdf5', gelo: '#7fe0ff', chiclete: '#ff5fb0', grave: '#b45cff' }
const IDS = Object.keys(ITENS)
export const corItem = (id) => CORES[id] ?? '#ffffff'

// Item em 3D (render do próprio modelo do jogo). sorteando: passa pelos itens como uma roleta.
export default function IconeItem({ id, sorteando = false, className = '' }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!sorteando) return undefined
    const t = setInterval(() => setN((v) => v + 1), 75)
    return () => clearInterval(t)
  }, [sorteando])
  return <img src={retratoItem(sorteando ? IDS[n % IDS.length] : id)} alt="" className={`object-contain ${sorteando ? '' : 'kart-item'} ${className}`} />
}
