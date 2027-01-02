// Artes do Rolê (capas e personagens). Decorativas: alt vazio quando o nome do jogo está ao lado.
import logo from './logo-role.png'
import draft from './capa-draft.webp'
import impostor from './rb-impostor.webp'
import manada from './capa-manada.webp'
import themind from './capa-themind.webp'
import mimica from './rb-mimica.webp'
import pdf from './capa-pdf.webp'
import resistencia from './rb-resistencia.webp'
import tabu from './rb-tabu.webp'
import papelitos from './rb-papelitos.webp'
import quemsoueu from './rb-quemsoueu.webp'
import nota from './rb-nota.webp'
import palpite from './rb-palpite.webp'
import carreira from './rb-nba.webp'
import hint from './capa-hint.webp'
import respostas from './capa-respostas.webp'
import kart from './capa-kart.webp'
import party from './capa-party.webp'
import personagemImpostor from './personagem-impostor.webp'
import personagemVaca from './personagem-vaca.webp'
import mentira from './capa-mentira.webp'
import agentes from './capa-agentes.webp'
import golpe from './capa-golpe.webp'

export const LOGO = logo
export const CAPAS = { draft, impostor, manada, themind, mimica, pdf, resistencia, tabu, papelitos, quemsoueu, nota, palpite, carreira, hint, respostas, kart, party, mentira, agentes, golpe }

// Onde cortar quando a capa vira faixa larga (3:1): mantém o assunto principal visível
export const FOCOS = {
  draft: '78% 50%', impostor: '66% 40%', manada: '50% 40%', themind: '50% 50%', mimica: '45% 45%', pdf: '50% 45%', resistencia: '50% 50%',
  tabu: '62% 45%', papelitos: '50% 45%', quemsoueu: '32% 30%', nota: '50% 60%', palpite: '45% 55%', carreira: '54% 45%', hint: '50% 50%', respostas: '50% 45%', kart: '50% 60%', party: '50% 45%', mentira: '50% 45%', agentes: '40% 45%', golpe: '50% 45%',
}
export const PERSONAGENS = { impostor: personagemImpostor, vaca: personagemVaca }
