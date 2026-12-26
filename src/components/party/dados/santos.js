// Percurso dirigido, com uma única bifurcação (17 -> 18 ou 21) que se reencontra em 25.
export const santos = [
  ['0','Largada','largada',[1],0], ['1','Gonzaga','moeda',[2],1], ['2','Pompeia','item',[3],1], ['3','Canal 3','perde',[4],1],
  ['4','José Menino','evento',[5],1], ['5','Embaré','moeda',[6],1], ['6','Ponta da Praia','duelo',[7],1], ['7','Aquário','item',[8],1],
  ['8','Porto','moeda',[9],1], ['9','Museu do Café','evento',[10],1], ['10','Paquetá','perde',[11],1], ['11','Centro','moeda',[12],1],
  ['12','Valongo','duelo',[13],1], ['13','Mercado','item',[14],1], ['14','Estação','moeda',[15],1], ['15','Cais','loja',[16],0],
  ['16','Bonde 1','evento',[17],1], ['17','Encruzilhada','moeda',[18,21],1], ['18','Vila Belmiro','perde',[19],1],
  ['19','Orquidário','item',[20],1], ['20','Praia do Itararé','moeda',[25],1], ['21','Monte Serrat','duelo',[22],1],
  ['22','Saboó','evento',[23],1], ['23','Alemoa','perde',[24],1], ['24','Santa Maria','item',[25],1],
  ['25','Macuco','moeda',[26],1], ['26','Aparecida','evento',[27],1], ['27','Boqueirão','duelo',[28],1],
  ['28','Canal 1','perde',[29],1], ['29','Ponta da Praia 2','moeda',[30],1], ['30','Ferry Boat','item',[31],1], ['31','Ilha','moeda',[0],1],
].map(([id,nome,tipo,saidas,podeTrofeu]) => ({ id, nome, tipo, saidas: saidas.map(String), podeTrofeu: !!podeTrofeu, x: Number(id) * 1.2, z: Number(id) % 2 ? 1 : -1 }))
export const ROTAS_SANTOS = { 18: { nome: 'Pelo Estádio', dica: 'mais curto' }, 21: { nome: 'Pelo Morro', dica: 'mais longo' } }
