import { memo, useSyncExternalStore } from 'react'
import { CORES } from '../cena/layout.js'
import { ouvirElenco, personagemDe } from '../cena/personagens/escolha.js'

let fotos = {}, pediu = false
const ouvintes = new Set()
const guardar = novas => { fotos = novas; ouvintes.forEach(f => f()) }
// three só entra no pacote de quem pede retrato (TV e demo); o celular nunca importa este arquivo.
// Uma foto por dupla de assento e personagem: a roupa sai na cor de quem joga.
export function pedirRetratos() {
  if (pediu) return
  pediu = true
  const fotografar = () => import('../podio/retratos.js').then(m => m.retratos(guardar)).catch(() => {})
  ouvirElenco(fotografar); fotografar()
}
const assinar = f => { pedirRetratos(); ouvintes.add(f); const parar = ouvirElenco(f); return () => { ouvintes.delete(f); parar() } }

// O busto sai por cima do disco colorido do jogador. Sem foto, fica a inicial.
export default memo(function Rosto({ id, nome = '', tamanho = '3rem' }) {
  const foto = useSyncExternalStore(assinar, () => fotos[`${id}:${personagemDe(id)}`])
  return <span aria-hidden="true" className="relative inline-block shrink-0" style={{ width: tamanho, height: tamanho }}>
    <span className="absolute inset-0 rounded-full" style={{ background: CORES[id], boxShadow: 'inset 0 0 0 .14em #fff4dc' }} />
    {foto
      ? <img src={foto} alt="" draggable="false" className="absolute bottom-0 left-1/2 max-w-none -translate-x-1/2" style={{ width: '118%', height: '118%', clipPath: 'inset(0 0 0 0 round 0 0 50% 50%)' }} />
      : <b className="absolute inset-0 flex items-center justify-center text-[#0d2a3a]" style={{ fontSize: `calc(${tamanho} * .5)` }}>{nome.slice(0, 1)}</b>}
  </span>
})
