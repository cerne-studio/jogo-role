// Evita que uma ultrapassagem de poucos quadros faça a transmissão trocar de câmera.
export function liderComHisterese(estado, ordem, agora) {
  const candidato = ordem.find((k) => !k.eliminado && !k.chegou) ?? ordem[0]
  if (!candidato) return estado
  const atual = ordem.find((k) => k.id === estado.id)
  if (!atual || atual.eliminado || atual.chegou) return { id: candidato.id, candidato: null, desde: agora }
  if (atual.id === candidato.id) return { ...estado, candidato: null }
  if (estado.candidato !== candidato.id) return { ...estado, candidato: candidato.id, desde: agora }
  return agora - estado.desde >= 1500 ? { id: candidato.id, candidato: null, desde: agora } : estado
}
