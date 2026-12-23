// Curadoria manual — personagens conhecidos, fáceis de adivinhar com
// perguntas sim/não. Mistura de famosos globais e referências BR.
import { embaralhar } from '../lib/aleatorio.js'

export const personagensBank = [
  // Super-heróis e vilões
  'Batman', 'Superman', 'Mulher Maravilha', 'Homem-Aranha', 'Hulk', 'Homem de Ferro', 'Capitão América', 'Thor', 'Pantera Negra',
  'Coringa', 'Darth Vader', 'Thanos', 'Lex Luthor', 'Magneto', 'Wolverine', 'Deadpool', 'Flash', 'Aquaman', 'Viúva Negra', 'Groot',
  'Robin', 'Mulher-Gato', 'Arlequina', 'Pinguim (Batman)', 'Charada (Batman)', 'Lanterna Verde', 'Ciborgue', 'Supergirl', 'Gavião Arqueiro', 'Doutor Estranho',
  'Homem-Formiga', 'Capitã Marvel', 'Feiticeira Escarlate', 'Visão (Vingadores)', 'Loki', 'Professor Xavier', 'Ciclope (X-Men)', 'Tempestade (X-Men)', 'Mística', 'Venom',
  'Duende Verde', 'Doutor Octopus', 'Ultron', 'Rocket Raccoon', 'Senhor das Estrelas', 'Gamora', 'Homem-Elástico', 'Senhor Incrível', 'Mulher-Elástica', 'Gelado (Os Incríveis)',
  'O Máscara', 'Shazam', 'Nick Fury', 'Homem de Areia', 'Tartarugas Ninja',
  // Desenhos e games
  'Homer Simpson', 'Bob Esponja', 'Patrick Estrela', 'Scooby-Doo', 'Mickey Mouse', 'Pato Donald', 'Pluto', 'Pernalonga', 'Tom (Tom e Jerry)',
  'Mario (Super Mario)', 'Luigi', 'Sonic', 'Pikachu', 'Link (Zelda)', 'Donkey Kong', 'Pac-Man', 'Naruto', 'Goku', 'Vegeta', 'Luffy',
  'Shrek', 'Burro (Shrek)', 'Buzz Lightyear', 'Woody', 'Nemo', 'Dory', 'Elsa (Frozen)', 'Olaf', 'Simba', 'Mufasa', 'Timão e Pumba',
  'Cinderela', 'Branca de Neve', 'Bela (A Bela e a Fera)', 'Aladdin', 'Moana', 'Mulan', 'Peppa Pig', 'Mônica', 'Cebolinha', 'Cascão',
  'Magali', 'Chico Bento', 'Gasparzinho', 'Garfield', 'Snoopy', 'Pinóquio', 'Peter Pan', 'Capitão Gancho', 'Hello Kitty', 'Minion',
  'Lula Molusco', 'Seu Sirigueijo', 'Plankton', 'Sandy Bochechas', 'Bart Simpson', 'Lisa Simpson', 'Pateta', 'Minnie Mouse', 'Margarida (Disney)', 'Tio Patinhas',
  'Patolino', 'Piu-Piu', 'Frajola', 'Papa-Léguas', 'Coiote', 'Picapau', 'Pantera Cor-de-Rosa', 'Popeye', 'Fred Flintstone', 'Salsicha (Scooby-Doo)',
  'Ben 10', 'Dexter (O Laboratório de Dexter)', 'As Meninas Superpoderosas', 'Johnny Bravo', 'Coragem, o Cão Covarde', 'Finn (Hora de Aventura)', 'Jake, o Cão', 'Steven Universo', 'Gumball', 'Phineas e Ferb',
  'Perry, o Ornitorrinco', 'Kung Fu Panda', 'Gato de Botas', 'Fiona', 'Sid (A Era do Gelo)', 'Scrat', 'Alex, o Leão', 'Rei Julien', 'Mike Wazowski', 'Sulley',
  'Relâmpago McQueen', 'Remy (Ratatouille)', 'Wall-E', 'Stitch', 'Dumbo', 'Bambi', 'Ariel (A Pequena Sereia)', 'Rapunzel', 'Jasmine', 'Pocahontas',
  'Tiana', 'Merida', 'Gênio da Lâmpada', 'Scar (O Rei Leão)', 'Malévola', 'Úrsula', 'Cruella', 'Gru', 'Kratos', 'Lara Croft',
  'Kirby', 'Princesa Peach', 'Bowser', 'Yoshi', 'Tails', 'Crash Bandicoot', 'Steve (Minecraft)', 'Creeper', 'Sakura (Naruto)', 'Sasuke',
  'Kakashi', 'Gohan', 'Freeza', 'Piccolo', 'Seiya (Cavaleiros do Zodíaco)', 'Sailor Moon', 'Ash Ketchum', 'Charizard', 'Tanjiro', 'Zoro (One Piece)',
  'Franjinha', 'Galinha Pintadinha', 'Masha (Masha e o Urso)', 'Show da Luna', 'Emília (boneca)',
  // Cinema, séries, literatura
  'Harry Potter', 'Hermione', 'Dumbledore', 'Voldemort', 'Gandalf', 'Frodo', 'Sherlock Holmes', 'Jack Sparrow', 'James Bond',
  'Indiana Jones', 'Rocky Balboa', 'Forrest Gump', 'Rambo', 'Terminator', 'Neo (Matrix)', 'Yoda', 'Chewbacca', 'Luke Skywalker',
  'Jon Snow', 'Daenerys', 'Walter White', 'Eleven (Stranger Things)', 'Chaves', 'Chapolin Colorado', 'Seu Madruga', 'Dona Florinda',
  'Rei Arthur', 'Zorro', 'Drácula', 'Frankenstein', 'Alice no País das Maravilhas', 'Papai Noel', 'Saci-Pererê', 'Curupira', 'Iara',
  'Rony Weasley', 'Hagrid', 'Severo Snape', 'Draco Malfoy', 'Dobby', 'Legolas', 'Gollum', 'Bilbo Bolseiro', 'Aragorn', 'Princesa Leia',
  'Han Solo', 'R2-D2', 'C-3PO', 'Marty McFly', 'Doc Brown', 'E.T.', 'King Kong', 'Godzilla', 'Katniss Everdeen', 'Edward Cullen',
  'Bella Swan', 'Percy Jackson', 'Wandinha Addams', 'Mr. Bean', 'Kevin (Esqueceram de Mim)', 'Willy Wonka', 'Mary Poppins', 'Chucky', 'Pennywise', 'Barbie',
  'Ken (Barbie)', 'Optimus Prime', 'Bumblebee', 'Kiko', 'Chiquinha', 'Professor Girafales', 'Senhor Barriga', 'Bruxa do 71', 'Robin Hood', 'Romeu',
  'Julieta', 'Dom Quixote', 'Pequeno Príncipe', 'Chapeuzinho Vermelho', 'Lobo Mau', 'João e Maria', 'Coelhinho da Páscoa', 'Fada do Dente', 'Boitatá', 'Mula sem Cabeça',
  'Boto-cor-de-rosa', 'Lobisomem', 'Múmia', 'Capitu', 'Visconde de Sabugosa', 'Cuca', 'Narizinho',
  // Música, TV, famosos
  'Michael Jackson', 'Elvis Presley', 'Freddie Mercury', 'Madonna', 'Beyoncé', 'Rihanna', 'Taylor Swift', 'Shakira', 'Justin Bieber',
  'Lady Gaga', 'Eminem', 'Bob Marley', 'John Lennon', 'Roberto Carlos', 'Anitta', 'Pabllo Vittar', 'Gusttavo Lima', 'Ivete Sangalo',
  'Caetano Veloso', 'Gilberto Gil', 'Cazuza', 'Raul Seixas', 'Tim Maia', 'Zeca Pagodinho', 'Xuxa', 'Silvio Santos', 'Faustão',
  'Ana Maria Braga', 'Luciano Huck', 'Fátima Bernardes', 'Gugu', 'Hebe Camargo', 'Tiago Leifert', 'Paulo Gustavo', 'Fernanda Montenegro',
  'Sandy', 'Junior Lima', 'Luan Santana', 'Marília Mendonça', 'Michel Teló', 'Claudia Leitte', 'Ludmilla', 'Luísa Sonza', 'IZA', 'Alok',
  'Chitãozinho', 'Xororó', 'Zezé Di Camargo', 'Daniel (cantor)', 'Alcione', 'Elis Regina', 'Rita Lee', 'Chico Buarque', 'Djavan', 'Seu Jorge',
  'Thiaguinho', 'Ed Sheeran', 'Bruno Mars', 'Billie Eilish', 'Ariana Grande', 'Katy Perry', 'Adele', 'Harry Styles', 'Selena Gomez', 'Dua Lipa',
  'Rodrigo Faro', 'Celso Portiolli', 'Eliana', 'Angélica', 'Serginho Groisman', 'Marcos Mion', 'William Bonner', 'Galvão Bueno', 'Tadeu Schmidt', 'Maisa Silva',
  'Larissa Manoela', 'Lázaro Ramos', 'Taís Araújo', 'Tony Ramos', 'Selton Mello', 'Ingrid Guimarães', 'Whindersson Nunes', 'Felipe Neto', 'Luccas Neto', 'Renato Aragão (Didi)',
  'Mazzaropi', 'Charlie Chaplin', 'Marilyn Monroe', 'Will Smith', 'Tom Cruise', 'Leonardo DiCaprio', 'Jackie Chan', 'The Rock', 'Adam Sandler', 'Jim Carrey',
  'Zendaya', 'Tom Holland',
  // Esportistas
  'Pelé', 'Neymar', 'Cristiano Ronaldo', 'Messi', 'Ronaldinho Gaúcho', 'Ronaldo Fenômeno', 'Maradona', 'Zidane', 'Romário', 'Kaká',
  'Ayrton Senna', 'Lewis Hamilton', 'Gustavo Kuerten', 'Michael Jordan', 'LeBron James', 'Usain Bolt', 'Rebeca Andrade', 'Marta',
  'Muhammad Ali', 'Mike Tyson', 'Anderson Silva', 'Michael Phelps', 'Serena Williams', 'Cesar Cielo', 'Daiane dos Santos',
  'Vini Jr.', 'Mbappé', 'Haaland', 'Zico', 'Sócrates (jogador)', 'Garrincha', 'Cafu', 'Roberto Baggio', 'Taffarel', 'Rivaldo',
  'David Beckham', 'Ibrahimovic', 'Endrick', 'Formiga (futebol)', 'Rayssa Leal', 'Gabriel Medina', 'Italo Ferreira', 'Hortência', 'Oscar Schmidt', 'Giba',
  'Bernardinho', 'Rubens Barrichello', 'Felipe Massa', 'Michael Schumacher', 'Max Verstappen', 'Roger Federer', 'Rafael Nadal', 'Simone Biles', 'Stephen Curry', 'Popó',
  'Maria Esther Bueno', 'Isaquias Queiroz',
  // História e ciência
  'Albert Einstein', 'Isaac Newton', 'Leonardo da Vinci', 'Pablo Picasso', 'Frida Kahlo', 'Van Gogh', 'Mozart', 'Beethoven', 'Shakespeare',
  'Cleópatra', 'Napoleão', 'Júlio César', 'Tiradentes', 'Dom Pedro I', 'Princesa Isabel', 'Getúlio Vargas', 'Santos Dumont', 'Machado de Assis',
  'Monteiro Lobato', 'Clarice Lispector', 'Chico Xavier', 'Madre Teresa', 'Gandhi', 'Martin Luther King', 'Nelson Mandela', 'Che Guevara',
  'Jesus Cristo', 'Elon Musk', 'Steve Jobs', 'Bill Gates', 'Mark Zuckerberg', 'Papa Francisco', 'Rainha Elizabeth', 'Princesa Diana',
  'Galileu Galilei', 'Charles Darwin', 'Marie Curie', 'Stephen Hawking', 'Nikola Tesla', 'Thomas Edison', 'Sigmund Freud', 'Aristóteles', 'Platão', 'Cristóvão Colombo',
  'Pedro Álvares Cabral', 'Dom Pedro II', 'Zumbi dos Palmares', 'Anita Garibaldi', 'Maria Quitéria', 'Irmã Dulce', 'Carlos Drummond de Andrade', 'Cecília Meireles', 'Jorge Amado', 'Ziraldo',
  'Mauricio de Sousa', 'Walt Disney', 'Michelangelo', 'Salvador Dalí', 'Tarsila do Amaral', 'Oscar Niemeyer', 'Anne Frank', 'Joana d\'Arc', 'Alexandre, o Grande', 'Tutancâmon',
  'Abraham Lincoln', 'Neil Armstrong', 'Malala', 'Marco Polo', 'Moisés', 'Noé',
]

// Sorteia personagens sem repetir os que já saíram (`excluir`); se faltar, recomeça do zero.
export function sortearPersonagens(quantidade, excluir = []) {
  const disponiveis = personagensBank.filter((p) => !excluir.includes(p))
  const fonte = disponiveis.length >= quantidade ? disponiveis : personagensBank
  return embaralhar(fonte).slice(0, quantidade)
}
