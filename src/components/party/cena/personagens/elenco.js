// O elenco. Só dados (sem three): o celular também pode importar para a escolha.
// solto: peça que balança { pai, p }. jeito: postura somada ao parado/andar. comemora: estilo da pose de festa.
// parado: atuação própria (gestos.js). solto2 e pende: ponta do cabelo e acessório, também { pai?, p, leve? }.
// Os 4 primeiros são os dos assentos j1..j4 (tabuleiro, minigames e pódio); o resto aguarda a tela de escolha.
export const ELENCO = [
  { id: 'neymar', nome: 'Jogador de Futebol', papel: 'Craque da pelada', frase: 'Dribla até a fila do pão.', escala: 1, parado: 'ginga', comemora: 'careta', solto: { pai: 'cabeca', p: [0, 1.6, 0], leve: 0.22 }, jeito: { bracoE: [0, 0.3, 0.2], bracoD: [0, -0.3, -0.2] } },
  { id: 'rei', nome: 'Rei do Futebol', papel: 'Camisa 10 da galera', frase: 'Só comemora pulando.', escala: 1, parado: 'ginga', comemora: 'soco', solto: { pai: 'cabeca', p: [0, 1.6, 0], leve: 0.06 } },
  { id: 'baiana', nome: 'Baiana', papel: 'Rainha do acarajé', frase: 'Quente ou frio? Pense bem antes de responder.', escala: 1, parado: 'cintura', comemora: 'saia', solto: { pai: 'cabeca', p: [0, 1.7, 0.03], leve: 0.3 }, pende: { pai: 'quadril', p: [0, 0.64, 0], leve: 0.5 } },
  { id: 'surfista', nome: 'Surfista', papel: 'Local da orla', frase: 'Se tem marola, tem reunião remarcada.', escala: 1, parado: 'prancha', comemora: 'onda', solto: { pai: 'cabeca', p: [0, 1.42, -0.12], leve: 0.6 } },
  { id: 'paulista', nome: 'Paulista', papel: 'Sempre atrasada', frase: 'Tô chegando! (Acabou de sair de casa.)', escala: 1, parado: 'celular', comemora: 'selfie', solto: { pai: 'cabeca', p: [0, 1.42, -0.12], leve: 0.6 }, solto2: { p: [0, 1.0, -0.33] }, pende: { pai: 'quadril', p: [0.27, 0.62, 0.03], leve: 0.7 } },
  { id: 'canela', nome: 'Canela', papel: 'Atacante de várzea', frase: 'Chuteira trocada, chute certeiro.', escala: 0.97, comemora: 'pulo', solto: { pai: 'tronco', p: [0, 0.94, -0.17] } },
  { id: 'mare', nome: 'Dona Maré', papel: 'Surfista veterana', frase: 'Surfa desde antes da prancha.', escala: 0.98, comemora: 'pulo', solto: { pai: 'cabeca', p: [0.2, 1.24, -0.12] } },
  { id: 'batuque', nome: 'Batuque', papel: 'Percussionista de bloco', frase: 'Chega primeiro pelo som.', escala: 1.03, comemora: 'samba', solto: { pai: 'tronco', p: [0, 0.8, 0.24] }, jeito: { bracoE: [-0.55, 0, 0.12], bracoD: [-0.55, 0, -0.12], anteE: [-0.5, 0, -0.3], anteD: [-0.5, 0, 0.3] } },
  { id: 'pipoca', nome: 'Pipoca', papel: 'Vendedora de praia', frase: 'Doce ou salgada, sempre quentinha.', escala: 0.92, comemora: 'samba', solto: { pai: 'cabeca', p: [0, 1.56, 0] } },
  { id: 'trilho', nome: 'Zé do Trilho', papel: 'Motorneiro do bonde', frase: 'Nunca atrasou. Hoje também não.', escala: 1.04, comemora: 'pulo', solto: { pai: 'tronco', p: [0.09, 0.74, 0.19] }, jeito: { tronco: [-0.04, 0, 0] } },
  { id: 'iara', nome: 'Iara Turbo', papel: 'Pilota de barco amazônica', frase: 'No rio, freio é opcional.', escala: 0.98, comemora: 'pulo', solto: { pai: 'cabeca', p: [0, 1.56, -0.24] } },
]
export const personagemPorId = (id) => ELENCO.find((p) => p.id === id) ?? ELENCO[0]
