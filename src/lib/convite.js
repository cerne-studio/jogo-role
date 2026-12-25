import { salvarSalaAtiva } from '../components/sala/salaMemoria.js'

/** Guarda a sala do convite para o jogo entrar direto nela ao montar (substitui a sala antiga só desse jogo). */
export function guardarConvite(jogo, sala) {
  salvarSalaAtiva(jogo, sala)
  try { sessionStorage.setItem('jogo-role:convite-tv', jogo) } catch { /* opcional */ }
}
