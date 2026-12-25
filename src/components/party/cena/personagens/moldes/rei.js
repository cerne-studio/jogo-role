import { comTinta } from '../../../../kart/cena/geo.js'
import { esculpir } from '../../../../kart/cena/escultura.js'
import { elip, par } from '../../../../kart/cena/pilotos.js'
import { aba, bacia, bocaTriste, bocona, braco, cabeca, calcado, casco, corado, dez, mao, nariz, olhos, olhosFechados, perna, sobrancelhas, tronco } from '../fabrica.js'

const PELE = '#8f5a3a', CABELO = '#1f1715', CACHO = '#30231e', AMARELO = '#ffd21c', VERDE = '#149a4a', AZUL = '#2258d6'

// Cabelo curto e crespo: gomos baixos em anéis do topo à nuca, que só fecham atrás abaixo da testa. Sem bola solta no cocuruto.
const CACHOS = [[0.42, 6, 0.098], [0.84, 11, 0.09], [1.24, 14, 0.08], [1.62, 14, 0.074], [1.98, 13, 0.066]].flatMap(([polo, n, t], f) => Array.from({ length: n }, (_, i) => {
  const a = (i + f * 0.5) / n * Math.PI * 2, r = Math.sin(polo) * 0.36
  return [Math.sin(a) * r, 1.35 + Math.cos(polo) * 0.36 + (f === 2 && Math.cos(a) > 0.3 ? 0.05 : 0), Math.cos(a) * r * (Math.cos(a) < 0 ? 1.05 : 0.94), t]
}).filter(([, , z]) => f < 3 || z < -0.1))
const cabelo = () => esculpir(CACHOS.map(([x, y, z, t], i) => elip([x, y, z], [t, t * 0.8, t], i % 2 ? CACHO : CABELO, { k: 0.02 })), { passo: 0.049, material: [0.85, 0, 0] })

export function rei() {
  const rosto = cabeca(PELE, { queixo: [0.225, 0.135, 0.21] }), camisa = tronco(AMARELO)
  const pernas = par((l) => perna(l, PELE, { calca: AZUL, bainha: 0.36, folga: 0.128, barra: '#ffffff', meia: '#ffffff', alto: 0.25, faixa: l > 0 ? VERDE : AMARELO }))
  return [
    ['cabeca', rosto, casco(CABELO, { testa: 1.57 }), nariz('#7a452c', 0.058), ...corado(rosto, '#b5654a')],
    ...olhos('#3a2015'), olhosFechados(), ...sobrancelhas('#1a1210', { r: 0.027, cai: 0.01 }),
    ['sorriso', ...bocona(rosto, { y: 1.19, w: 0.15, h: 0.11 })],
    ['aberta', ...bocona(rosto, { y: 1.19, w: 0.165, h: 0.15 })],
    bocaTriste(),
    ['solto', cabelo()],
    ['tronco', camisa, aba([0, 0.985, 0.004], [0, 1], 0.13, 0.02, VERDE), ...dez(camisa, 0, 0.79, 0.1, VERDE), ...dez(camisa, 0, 0.82, 0.115, VERDE, { costas: true })],
    bacia(AZUL),
    ...par((l) => braco(l, PELE, { manga: AMARELO, punho: VERDE })),
    // a munhequeira leva a cor do jogador
    ...par((l) => ['ante' + (l > 0 ? 'E' : 'D'), mao(l, PELE, 'punho'), comTinta(aba([l * 0.366, 0.597, 0.01], [l * 0.12, -0.99], 0.083, 0.026, '#ffffff'))]),
    ...pernas,
    ...par((l) => calcado(l, '#23232b', { sola: '#ffffff', bico: '#34343f' })),
  ]
}
