// Três níveis. Só palavra ou nome fechado: quem adivinha tem que falar exatamente o que está na carta,
// então nada de frase montada ("dar banho num gato").
import { embaralhar } from '../lib/aleatorio.js'

export const mimicaBank = {
  'Fácil': [
    'Cachorro', 'Gato', 'Cavalo', 'Macaco', 'Elefante', 'Girafa', 'Sapo', 'Cobra', 'Galinha', 'Pato',
    'Leão', 'Coelho', 'Rato', 'Abelha', 'Borboleta', 'Mosquito', 'Baleia', 'Tubarão', 'Jacaré', 'Pinguim',
    'Canguru', 'Urso', 'Papagaio', 'Coruja', 'Tartaruga', 'Polvo', 'Caranguejo', 'Zebra', 'Boi', 'Porco',
    'Dançar', 'Nadar', 'Dormir', 'Chorar', 'Espirrar', 'Bocejar', 'Correr', 'Pescar', 'Dirigir', 'Cozinhar',
    'Varrer', 'Escrever', 'Pintar', 'Cantar', 'Fotografar', 'Escalar', 'Mergulhar', 'Rezar', 'Roncar', 'Abraçar',
    'Futebol', 'Basquete', 'Vôlei', 'Tênis', 'Boxe', 'Surfe', 'Skate', 'Golfe', 'Boliche', 'Natação',
    'Ciclismo', 'Karatê', 'Yoga', 'Violão', 'Piano', 'Bateria', 'Flauta', 'Violino', 'Pandeiro', 'Samba',
    'Balé', 'Forró', 'Médico', 'Bombeiro', 'Dentista', 'Professor', 'Policial', 'Palhaço', 'Mágico', 'Pedreiro',
    'Garçom', 'Astronauta', 'Goleiro', 'Fotógrafo', 'Cabeleireiro', 'Telefone', 'Tesoura', 'Martelo', 'Escada', 'Guarda-chuva',
    'Espelho', 'Travesseiro', 'Balão', 'Bicicleta', 'Avião', 'Barco', 'Trem', 'Helicóptero', 'Pipa', 'Sorvete',
    'Pipoca', 'Banana', 'Limão', 'Pizza', 'Chiclete', 'Batman', 'Homem-Aranha', 'Hulk', 'Papai Noel', 'Pikachu',
    'Sonic', 'Shrek', 'Titanic', 'Zumbi', 'Vampiro', 'Múmia', 'Fantasma', 'Robô', 'Pirata', 'Rei',
    'Bruxa', 'Sereia', 'Ninja', 'Cowboy',
  ],
  'Médio': [
    'Camaleão', 'Flamingo', 'Pavão', 'Morcego', 'Gorila', 'Foca', 'Águia', 'Avestruz', 'Tucano', 'Urubu',
    'Lagosta', 'Caracol', 'Escorpião', 'Minhoca', 'Vagalume', 'Esquilo', 'Porco-espinho', 'Bicho-preguiça', 'Tamanduá', 'Rinoceronte',
    'Lhama', 'Louva-a-deus', 'Cavalo-marinho', 'Estrela-do-mar', 'Água-viva', 'Esgrima', 'Hipismo', 'Capoeira', 'Judô', 'Sumô',
    'Maratona', 'Parkour', 'Rapel', 'Tirolesa', 'Alpinismo', 'Paraquedismo', 'Rafting', 'Frescobol', 'Peteca', 'Queimada',
    'Pebolim', 'Polichinelo', 'Curling', 'Snowboard', 'Sanfona', 'Saxofone', 'Harpa', 'Berimbau', 'Cuíca', 'Xilofone',
    'Ópera', 'Tango', 'Valsa', 'Frevo', 'Moonwalk', 'Sapateado', 'Karaokê', 'Serenata', 'Maestro', 'Arqueólogo',
    'Apicultor', 'Cirurgião', 'Carteiro', 'Eletricista', 'Encanador', 'Chaveiro', 'Tatuador', 'Escultor', 'Detetive', 'Salva-vidas',
    'Frentista', 'Açougueiro', 'Alfaiate', 'Dublê', 'Equilibrista', 'Trapezista', 'Contorcionista', 'Insônia', 'Ressaca', 'Cócegas',
    'Coceira', 'Soluço', 'Pesadelo', 'Susto', 'Preguiça', 'Saudade', 'Ciúme', 'Vergonha', 'Ansiedade', 'Timidez',
    'Fofoca', 'Segredo', 'Matrix', 'Rocky', 'Tetris', 'Minecraft', 'Pac-Man', 'Chaves', 'Zorro', 'Tarzan',
    'Drácula', 'Frankenstein', 'Pinóquio', 'Aladdin', 'Cinderela', 'Gladiador', 'Godzilla', 'King Kong', 'Michael Jackson', 'Charlie Chaplin',
    'Silvio Santos', 'Mona Lisa', 'Darth Vader', 'Mr. Bean', 'Seu Madruga', 'Ampulheta', 'Bússola', 'Binóculo', 'Catapulta', 'Guilhotina',
    'Liquidificador', 'Aspirador', 'Extintor', 'Estetoscópio', 'Algema', 'Ratoeira', 'Bumerangue', 'Ioiô', 'Estilingue', 'Megafone',
  ],
  'Difícil': [
    'Nostalgia', 'Procrastinação', 'Paranoia', 'Arrependimento', 'Constrangimento', 'Alívio', 'Impaciência', 'Desconfiança', 'Inveja', 'Solidão',
    'Tédio', 'Claustrofobia', 'Vertigem', 'Amnésia', 'Hipnose', 'Superstição', 'Gratidão', 'Teimosia', 'Remorso', 'Ganância',
    'Vaidade', 'Arrogância', 'Humildade', 'Compaixão', 'Perdão', 'Liberdade', 'Esperança', 'Coragem', 'Covardia', 'Suspense',
    'Sonambulismo', 'Déjà vu', 'Utopia', 'Karma', 'Destino', 'Ironia', 'Sarcasmo', 'Hipocrisia', 'Empatia', 'Intuição',
    'Otimismo', 'Pessimismo', 'Burocracia', 'Inflação', 'Democracia', 'Censura', 'Herança', 'Fiança', 'Greve', 'Eclipse',
    'Ventríloquo', 'Taxidermista', 'Sommelier', 'Legista', 'Anestesista', 'Paleontólogo', 'Meteorologista', 'Ourives', 'Relojoeiro', 'Bibliotecário',
    'Camelô', 'Flanelinha', 'Torneiro', 'Agiota', 'Tabelião', 'Sindicalista', 'Ornitorrinco', 'Centopeia', 'Gambá', 'Castor',
    'Coala', 'Hipopótamo', 'Beija-flor', 'Gravidade', 'Magnetismo', 'Evaporação', 'Fotossíntese', 'Metamorfose', 'Reciclagem', 'Algoritmo',
    'Wi-Fi', 'Download', 'Spoiler', 'Meme', 'Captcha', 'Senha', 'Backup', 'Pirataria', 'Ventania', 'Maremoto',
    'Avalanche', 'Miragem', 'Neblina', 'Labirinto', 'Periscópio', 'Metrônomo', 'Guindaste', 'Marionete', 'Caleidoscópio', 'Espantalho',
    'Bacurau', 'Ratatouille', 'Psicose', 'Grease', 'Curupira', 'Saci-Pererê', 'Lampião', 'Santos Dumont', 'Carmen Miranda', 'Albert Einstein',
    'Sherlock Holmes',
  ],
}

export const categorias = Object.keys(mimicaBank)

// Quantas palavras saem de uma vez pra uma rodada: o jogo corre até o tempo acabar, então tem que sobrar.
export const PALAVRAS_POR_RODADA = 30

export function sortearPalavras(categoriasAtivas, excluir = [], quantidade = PALAVRAS_POR_RODADA) {
  const pool = [...new Set(categoriasAtivas.flatMap((cat) => mimicaBank[cat] || []))]
  const disponiveis = pool.filter((p) => !excluir.includes(p))
  // Primeiro as inéditas; se faltar pra completar, entram as usadas há mais tempo.
  const ordemDeUso = new Map(excluir.map((palavra, indice) => [palavra, indice]))
  const usadas = pool
    .filter((p) => ordemDeUso.has(p))
    .sort((a, b) => ordemDeUso.get(a) - ordemDeUso.get(b))
  return [...embaralhar(disponiveis), ...usadas].slice(0, quantidade)
}
