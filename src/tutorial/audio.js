// Nome do arquivo de voz: muda junto com o texto, então áudio velho nunca toca por engano.
export function chaveDaFala(texto) {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0')
}
export const arquivoDaFala = (jogo, texto) => `tutorial/${jogo}-${chaveDaFala(texto)}.mp3`
