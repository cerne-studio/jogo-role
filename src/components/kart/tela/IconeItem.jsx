import { ChevronsUp, CircleDot, Droplets, FastForward, Radio, Rocket, Shield, Sparkles, Zap } from 'lucide-react'

const MAPA = { nitro: [Zap, '#ff8a1f'], nitro3: [FastForward, '#ff5a1f'], oleo: [Droplets, '#a07bff'], boliche: [CircleDot, '#8a3dff'], missil: [Rocket, '#ff3b4e'], escudo: [Shield, '#27c4ff'], pulso: [Radio, '#4fa8ff'], ovni: [ChevronsUp, '#2ed48b'], overdrive: [Sparkles, '#ffc21a'] }
export const corItem = (id) => MAPA[id]?.[1] ?? '#ffffff'
export default function IconeItem({ id, className = '' }) {
  const [I, cor] = MAPA[id] ?? [Sparkles, '#fff']
  return <I className={className} style={{ color: cor }} strokeWidth={2.4} />
}
