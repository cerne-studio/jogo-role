// Curadoria manual — palavras difíceis de mimicar sem falar, mesma pegada
// específica/criativa do banco do Tabu. Nada de "Cachorro" ou "Gato" fácil.
import { embaralhar } from '../lib/aleatorio.js'

export const mimicaBank = {
  'Filmes e séries': [
    'Titanic', 'Jurassic Park', 'Matrix', 'De Volta para o Futuro', 'O Poderoso Chefão', 'Star Wars', 'O Rei Leão',
    'Vingadores', 'Bacurau', 'Cidade de Deus', 'Coringa', 'La La Land', 'Tubarão', 'E.T.', 'Esqueceram de Mim',
    'Harry Potter', 'O Senhor dos Anéis', 'Procurando Nemo', 'Toy Story', 'Shrek', 'Frozen',
    'Tropa de Elite', 'Central do Brasil', 'O Auto da Compadecida', 'Round 6', 'Stranger Things', 'Breaking Bad',
    'Game of Thrones', 'La Casa de Papel', 'Friends', 'The Office', 'Chaves', 'Todo Mundo Odeia o Chris',
    'Os Simpsons', 'Bob Esponja', 'Homem-Aranha', 'Batman', 'Mad Max', 'Gladiador', 'O Exterminador do Futuro', 'Kung Fu Panda',
    'Rocky', 'Karatê Kid', 'Indiana Jones', 'Piratas do Caribe', 'Carros', 'Ratatouille', 'Up: Altas Aventuras', 'Monstros S.A.',
    'Os Incríveis', 'Aladdin', 'A Bela e a Fera', 'A Pequena Sereia', 'Cinderela', 'Branca de Neve', 'Madagascar', 'A Era do Gelo',
    'Meu Malvado Favorito', 'Minions', 'Avatar', 'King Kong', 'Godzilla', 'Homem de Ferro', 'Superman', 'Pantera Negra',
    'Transformers', 'Velozes e Furiosos', 'Missão Impossível', 'Os Caça-Fantasmas', 'Edward Mãos de Tesoura', 'A Família Addams', 'MIB: Homens de Preto', 'O Máskara',
    'Ghost', 'Dirty Dancing', 'Grease', 'Cantando na Chuva', 'Psicose', 'The Walking Dead', 'Wandinha', 'Power Rangers',
    'Tom e Jerry', 'Pica-Pau', 'Scooby-Doo', 'Caverna do Dragão', 'Peppa Pig', 'Os Flintstones',
  ],
  'Personagens e artistas': [
    'Michael Jackson', 'Charlie Chaplin', 'Silvio Santos', 'Freddie Mercury', 'Darth Vader', 'Zorro',
    'Drácula', 'Sherlock Holmes', 'Ayrton Senna', 'Cristiano Ronaldo', 'Neymar', 'Pelé', 'Elvis Presley', 'Shakira',
    'Anitta', 'Gisele Bündchen', 'Pinóquio', 'Peter Pan', 'Tarzan', 'Capitão América',
    'Hulk', 'Super Mario', 'Pikachu', 'Sonic', 'Chapolin', 'Seu Madruga', 'Mônica', 'Cebolinha', 'Jack Sparrow',
    'Michael Phelps', 'Usain Bolt', 'Naruto', 'Goku', 'Papai Noel', 'Saci-Pererê', 'Curupira', 'Lampião',
    'Marilyn Monroe', 'Mr. Bean', 'James Bond', 'Yoda', 'Frankenstein', 'Robin Hood', 'Mulher-Maravilha',
    'Wolverine', 'Thanos', 'Elsa', 'Chapeuzinho Vermelho', 'Lobo Mau', 'Emília', 'Magali', 'Cascão',
    'Chico Bento', 'Quico', 'Dona Florinda', 'Faustão', 'Xuxa', 'Gretchen', 'Ivete Sangalo', 'Roberto Carlos',
    'Raul Seixas', 'Carmen Miranda', 'Beyoncé', 'Lady Gaga', 'Madonna', 'Bob Marley', 'Albert Einstein', 'Mona Lisa',
    'Santos Dumont', 'Marta', 'Ronaldinho Gaúcho', 'Gandalf', 'Voldemort', 'Wally', 'Olaf',
  ],
  'Emoções e conceitos': [
    'Ciúme', 'Nostalgia', 'Déjà vu', 'Procrastinação', 'Paranoia', 'Insônia', 'Timidez', 'Arrependimento', 'Curiosidade',
    'Constrangimento', 'Alívio', 'Impaciência', 'Vergonha alheia', 'Saudade', 'Ansiedade', 'Euforia', 'Preguiça',
    'Desconfiança', 'Orgulho', 'Inveja', 'Solidão', 'Raiva', 'Tédio', 'Surpresa', 'Medo de altura', 'Claustrofobia',
    'Ressaca', 'Culpa', 'Esperança', 'Frustração', 'Pânico', 'Gratidão', 'Teimosia', 'Distração', 'Esquecimento', 'Sorte',
    'Alegria', 'Tristeza', 'Medo', 'Nojo', 'Amor à primeira vista', 'Paixão não correspondida', 'Decepção', 'Indignação',
    'Empolgação', 'Desespero', 'Calma', 'Concentração', 'Confusão', 'Dúvida', 'Desprezo', 'Admiração',
    'Compaixão', 'Remorso', 'Cansaço', 'Fome', 'Sede', 'Frio', 'Calor', 'Coceira',
    'Cócegas', 'Dor de dente', 'Dor de barriga', 'Enjoo', 'Sono', 'Pesadelo', 'Sonambulismo', 'Coragem',
    'Covardia', 'Ganância', 'Generosidade', 'Vaidade', 'Arrogância', 'Humildade', 'Susto', 'Suspense',
    'Liberdade', 'Pressa', 'Mau humor', 'Fofoca', 'Mentira', 'Segredo', 'Perdão', 'Azar',
    'Superstição', 'Hipnose', 'Amnésia', 'Vertigem',
  ],
  'Profissões difíceis': [
    'Arqueólogo', 'Contorcionista', 'Ventríloquo', 'Domador de leões', 'Legista', 'Apicultor', 'Sommelier', 'Taxidermista',
    'Engenheiro de som', 'Alfaiate', 'Astronauta', 'Mergulhador', 'Cirurgião', 'Bombeiro', 'Faxineiro de janelas de prédio',
    'Maestro', 'DJ', 'Lutador de sumô', 'Mágico', 'Palhaço', 'Torneiro mecânico', 'Barista', 'Entregador de pizza',
    'Salva-vidas', 'Piloto de Fórmula 1', 'Guarda de trânsito', 'Jardineiro', 'Pescador', 'Soldador', 'Pintor de parede',
    'Detetive particular', 'Locutor de futebol', 'Caixa de supermercado', 'Personal trainer',
    'Dentista', 'Veterinário', 'Cabeleireiro', 'Manicure', 'Tatuador', 'Fotógrafo', 'Cinegrafista', 'Pedreiro',
    'Eletricista', 'Encanador', 'Marceneiro', 'Chaveiro', 'Sapateiro', 'Costureira', 'Padeiro', 'Pizzaiolo',
    'Açougueiro', 'Garçom', 'Carteiro', 'Gari', 'Motorista de ônibus', 'Comissário de bordo', 'Juiz de futebol', 'Goleiro',
    'Professor de yoga', 'Massagista', 'Enfermeiro', 'Anestesista', 'Paleontólogo', 'Astrônomo', 'Escultor', 'Apresentador de telejornal',
    'Meteorologista', 'Dublê', 'Equilibrista', 'Trapezista', 'Engolidor de espadas', 'Frentista', 'Fazendeiro', 'Vaqueiro',
    'Ourives', 'Relojoeiro', 'Bibliotecário', 'Camelô', 'Flanelinha',
  ],
  'Ações específicas': [
    'Fazer origami', 'Tocar bateria em uma banda', 'Pilotar um avião', 'Costurar um botão', 'Jogar xadrez contra um mestre',
    'Discar um telefone de disco antigo', 'Trocar um pneu furado', 'Empinar pipa com vento fraco', 'Desentupir uma pia',
    'Fazer malabarismo com tochas de fogo', 'Equilibrar-se numa corda bamba', 'Pescar com rede', 'Passar roupa',
    'Cortar cebola chorando', 'Dar banho num gato', 'Montar uma barraca de camping', 'Tirar uma selfie em grupo',
    'Abrir um pote emperrado', 'Fugir de uma abelha', 'Tentar acordar de manhã', 'Esperar o ônibus na chuva',
    'Dirigir no trânsito parado', 'Dançar forró', 'Lavar um carro', 'Plantar uma árvore', 'Tomar banho gelado',
    'Passar por um corredor escuro', 'Equilibrar pratos', 'Fazer uma massagem', 'Esculpir uma estátua',
    'Atravessar um rio de pedra em pedra', 'Remar numa canoa', 'Montar um móvel sem o manual', 'Procurar o celular que está na mão',
    'Escovar os dentes', 'Passar fio dental', 'Fazer a barba', 'Passar maquiagem', 'Pintar as unhas', 'Amarrar o cadarço', 'Dar nó em gravata', 'Vestir uma calça apertada',
    'Calçar uma meia furada', 'Fritar um ovo', 'Fazer pipoca', 'Sovar massa de pão', 'Descascar uma banana', 'Comer macarrão com hashi', 'Morder um limão', 'Engolir um comprimido',
    'Trocar uma lâmpada', 'Pendurar um quadro', 'Martelar o dedo', 'Varrer a casa', 'Arrumar a cama', 'Estender roupa no varal', 'Trocar fralda', 'Ninar um bebê',
    'Passear com um cachorro teimoso', 'Matar um pernilongo', 'Pisar numa peça de Lego', 'Escorregar numa casca de banana', 'Tropeçar na calçada', 'Carregar muitas sacolas', 'Empurrar um carro quebrado', 'Encher um balão',
    'Soprar velas de aniversário', 'Embrulhar um presente', 'Enfiar a linha na agulha', 'Espremer uma laranja', 'Ligar um cortador de grama', 'Andar na areia quente', 'Entrar numa piscina gelada', 'Abrir um guarda-chuva no vendaval',
    'Procurar o controle remoto', 'Tirar água do ouvido',
  ],
  'Animais (difícil)': [
    'Camaleão', 'Polvo', 'Flamingo', 'Pavão', 'Canguru', 'Tatu-bola', 'Pinguim escorregando', 'Cobra se enrolando',
    'Tartaruga virada de costas', 'Louva-a-deus', 'Morcego', 'Gorila batendo no peito', 'Foca aplaudindo', 'Águia caçando',
    'Cavalo-marinho', 'Aranha tecendo', 'Caranguejo', 'Beija-flor', 'Elefante bebendo água', 'Girafa bebendo água', 'Leão-marinho',
    "Peixe fora d'água", 'Coruja', 'Lagarta virando borboleta', 'Hipopótamo bocejando', 'Tamanduá', 'Ornitorrinco',
    'Canguru boxeando', 'Macaco comendo banana', 'Galinha ciscando', 'Galo cantando', 'Pato nadando', 'Cisne', 'Peru', 'Avestruz escondendo a cabeça',
    'Pica-pau furando árvore', 'Tucano', 'Papagaio', 'Urubu', 'Gavião', 'Sapo pegando mosca', 'Rã pulando', 'Jacaré',
    'Tubarão atacando', 'Baleia soltando água', 'Golfinho saltando', 'Estrela-do-mar', 'Água-viva', 'Lagosta', 'Caracol', 'Formiga carregando folha',
    'Abelha', 'Borboleta', 'Mosquito', 'Barata virada', 'Escorpião', 'Minhoca', 'Centopeia', 'Vagalume',
    'Grilo', 'Cigarra', 'Joaninha', 'Rato roendo', 'Esquilo guardando nozes', 'Coelho', 'Porco-espinho', 'Gambá',
    'Castor construindo represa', 'Urso se coçando', 'Panda comendo bambu', 'Coala', 'Bicho-preguiça', 'Lobo uivando', 'Leão rugindo', 'Tigre',
    'Zebra', 'Rinoceronte', 'Lhama cuspindo', 'Cavalo galopando', 'Boi bravo', 'Bode',
  ],
  'Esportes e movimentos': [
    'Salto com vara', 'Arremesso de peso', 'Esgrima', 'Hipismo', 'Ginástica rítmica', 'Remo', 'Golfe', 'Surfe', 'Skate',
    'Judô', 'Tiro com arco', 'Patinação no gelo', 'Levantamento de peso', 'Slackline', 'Escalada', 'Mergulho', 'Boliche',
    'Pingue-pongue', 'Sinuca', 'Corrida de obstáculos', 'Natação sincronizada', 'Cabo de guerra', 'Handebol', 'Rugby',
    'Hóquei', 'Maratona', 'Capoeira', 'Bobsled', 'Parkour', 'Pular amarelinha',
    'Futebol americano', 'Basquete', 'Vôlei', 'Tênis', 'Beisebol', 'Badminton', 'Boxe', 'Karatê',
    'Taekwondo', 'Jiu-jítsu', 'Sumô', 'Luta greco-romana', 'Ciclismo', 'Motocross', 'Automobilismo', 'Canoagem',
    'Rafting', 'Kitesurf', 'Stand up paddle', 'Salto em altura', 'Salto em distância', 'Salto ornamental', 'Arremesso de dardo', 'Arremesso de disco',
    'Lançamento de martelo', 'Corrida com barreiras', 'Revezamento', 'Marcha atlética', 'Ginástica artística', 'Trampolim', 'Esqui', 'Snowboard',
    'Curling', 'Paraquedismo', 'Bungee jump', 'Asa-delta', 'Alpinismo', 'Rapel', 'Tirolesa', 'Frescobol',
    'Futevôlei', 'Peteca', 'Queimada', 'Pebolim', 'Polichinelo', 'Flexão de braço', 'Abdominal', 'Yoga',
    'Pilates', 'Dardos', 'Corrida de saco', 'Bambolê',
  ],
  'Música e dança': [
    'Tocar violino', 'Tocar guitarra elétrica', 'Cantar ópera', 'Dançar balé', 'Dançar valsa', 'Dançar break', 'Fazer rap',
    'Tocar sanfona', 'Reger uma orquestra', 'Tocar flauta', 'Tocar pandeiro', 'Fazer beatbox', 'Dançar macarena',
    'Dançar tango', 'Dançar axé', 'Dançar funk', 'Dançar quadrilha', 'Karaokê desafinado', 'Tocar trompete', 'Tocar harpa',
    'Tocar tambor', 'Cantar no chuveiro', 'Dançar lambada', 'Cantar no coral da igreja',
    'Tocar piano', 'Tocar violão', 'Tocar contrabaixo', 'Tocar violoncelo', 'Tocar saxofone', 'Tocar clarinete', 'Tocar gaita', 'Tocar cavaquinho',
    'Tocar berimbau', 'Tocar triângulo', 'Tocar chocalho', 'Tocar xilofone', 'Tocar pratos', 'Tocar cuíca', 'Tocar gaita de fole', 'Tocar órgão',
    'Afinar um instrumento', 'Dançar samba', 'Dançar frevo', 'Dançar maracatu', 'Dançar sertanejo', 'Dançar salsa', 'Dançar flamenco', 'Dançar hip hop',
    'Dançar sapateado', 'Dançar o moonwalk', 'Dança do ventre', 'Dança do robô', 'Dança da cadeira', 'Dança da cordinha', 'Dançar ciranda', 'Dançar K-pop',
    'Dançar bolero', 'Dançar zumba', 'Dançar hula', 'Dançar country', 'Pogo num show de rock', 'DJ fazendo scratch', 'Cantar parabéns', 'Cantar uma canção de ninar',
    'Fazer serenata', 'Assobiar uma música', 'Pedir bis no show', 'Bater cabeça no heavy metal', 'Desfilar como porta-bandeira', 'Mestre-sala', 'Tocar numa fanfarra',
  ],
  'Games e internet': [
    'Fortnite', 'Minecraft', 'Pac-Man', 'Tetris', 'Mario Kart', 'FIFA', 'Free Fire', 'Among Us', 'Pokémon GO', 'Flappy Bird',
    'Candy Crush', 'Angry Birds', 'Just Dance', 'Guitar Hero', 'Zelda', 'GTA', 'League of Legends', 'Street Fighter',
    'Mortal Kombat', 'Subway Surfers', 'Tela azul do computador', 'Internet lenta', 'Meme', 'Live no Instagram',
    'Vídeo que viralizou', 'Notificação do celular', 'Ligação de vídeo travando', 'Bateria acabando',
    'Roblox', 'Sonic correndo', 'Donkey Kong', 'Crash Bandicoot', 'Resident Evil', 'Counter-Strike', 'Valorant', 'Clash Royale',
    'Fruit Ninja', 'Jogo da cobrinha', 'The Sims', 'Stardew Valley', 'Rocket League', 'Fall Guys', 'Guerra de polegares no controle', 'Space Invaders',
    'Campo minado', 'Paciência no computador', 'Controle sem bateria', 'Game over', 'Passar de fase', 'Jogar com óculos de realidade virtual', 'Selfie com biquinho', 'Dancinha de rede social',
    'Desafio do balde de gelo', 'Unboxing', 'Tutorial de maquiagem', 'Youtuber pedindo inscrição', 'Influenciador fazendo publi', 'Curtir uma foto antiga sem querer', 'Mandar áudio longo', 'Digitar e apagar mensagem',
    'Visualizar e não responder', 'Senha errada', 'Carregando a página', 'Procurar sinal de Wi-Fi', 'Reiniciar o roteador', 'Computador travado', 'Vírus no computador', 'Captcha',
    'Videochamada com microfone desligado', 'Figurinha no grupo da família', 'Spoiler', 'Maratonar série', 'Compra online chegando', 'Rolar o feed sem parar', 'Filtro de cachorrinho',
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
