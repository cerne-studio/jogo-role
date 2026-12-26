// Textos em português da TV e do celular. JS puro (roda no node --test).
import { NUMEROS } from './dados/numeros.js'
import { casaDe, tabuleiros } from './dados/tabuleiros.js'
import { classificar } from './motor/ranking.js'

export const ITENS = {
  dadoDuplo: { nome: 'Dado duplo', descricao: 'Joga dois dados e soma' },
  passeBonde: { nome: 'Passe livre', descricao: 'Leva você para perto do troféu' },
  maoLeve: { nome: 'Mão leve', descricao: `Tira até ${NUMEROS.maoLeve} moedas de um rival` },
  guardaSol: { nome: 'Guarda-sol', descricao: 'Protege da próxima perda de moedas' },
}
// Troféus bônus do final: `porque` completa a frase com o número da partida.
export const BONUS = {
  minigames: { nome: 'Rei dos minigames', porque: n => `Venceu ${n} ${n === 1 ? 'minigame' : 'minigames'}` },
  casas: { nome: 'Pé na estrada', porque: n => `Andou ${n} ${n === 1 ? 'casa' : 'casas'}` },
  eventos: { nome: 'Ímã de surpresas', porque: n => `Caiu em ${n} ${n === 1 ? 'evento' : 'eventos'}` },
  ganhas: { nome: 'Mão de ouro', porque: n => `Ganhou ${moedas(n)} na partida` },
  perdidas: { nome: 'Bolso furado', porque: n => `Perdeu ${moedas(n)} na partida` },
  itens: { nome: 'Mochila cheia', porque: n => `Usou ${n} ${n === 1 ? 'item' : 'itens'}` },
  duelos: { nome: 'Bom de briga', porque: n => `Venceu ${n} ${n === 1 ? 'duelo' : 'duelos'}` },
  vices: { nome: 'Quase lá', porque: n => `Ficou em segundo em ${n} ${n === 1 ? 'minigame' : 'minigames'}` },
}

export const nomeItem = id => ITENS[id]?.nome || 'Item'
export const nomeCasa = id => casaDe(id)?.nome || 'outra casa'
export const nomeRota = id => Object.values(tabuleiros).map(t => t.rotas?.[id]?.nome).find(Boolean) ?? nomeCasa(id)
export const moedas = n => `${n} ${n === 1 ? 'moeda' : 'moedas'}`
export const trofeus = n => `${n} ${n === 1 ? 'troféu' : 'troféus'}`

// Assento sem dono tem nome igual ao id (j2): vira "Bot 2". Nomes repetidos ganham o número.
export function nomeDe(id, assentos = {}) {
  const numero = String(id || '').replace(/\D/g, '')
  const nome = assentos?.[id]?.nome
  if (!nome || nome === id) return `Bot ${numero}`
  const repetido = Object.entries(assentos).some(([outro, s]) => outro !== id && s?.nome === nome)
  return repetido ? `${nome} ${numero}` : nome
}
const lista = nomes => nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0] || ''
export const listaNomes = (ids = [], assentos) => lista(ids.map(id => nomeDe(id, assentos)))

// "14 casas, cerca de 4 rodadas": o mesmo texto na TV e no celular.
export const casasAte = n => `${n} ${n === 1 ? 'casa' : 'casas'}`
export const rodadasAteTrofeu = ({ falta, casas, rodadas }) => `${casasAte(falta ?? casas)}, cerca de ${rodadas} ${rodadas === 1 ? 'rodada' : 'rodadas'}`
const NO_CAMINHO = { moeda: ['moeda', 'moedas'], item: ['item', 'itens'], loja: ['loja', 'lojas'], evento: ['surpresa', 'surpresas'], duelo: ['duelo', 'duelos'], perde: ['armadilha', 'armadilhas'] }
export const resumoDaRota = r => `${r.dica ? `${r.dica[0].toUpperCase()}${r.dica.slice(1)}: ` : ''}${lista(Object.keys(NO_CAMINHO).filter(t => r.tipos[t]).map(t => `${r.tipos[t]} ${NO_CAMINHO[t][r.tipos[t] === 1 ? 0 : 1]}`))}`

export function tituloDecisao(decisao) {
  switch (decisao?.tipo) {
    case 'turno': return 'Sua vez'
    case 'caminho': return 'Para que lado você vai?'
    case 'trofeu': return 'O troféu está aqui!'
    case 'loja': return 'Lojinha'
    case 'duelo': return 'Quer desafiar alguém?'
    case 'minigame': return nomeMinigame(decisao.dados)
    default: return 'Olhe para a TV'
  }
}
// `regra` vai para a TV, `dica` e `botao` para o celular, `placar` diz o que o número de cada um conta.
// `comando`: 'lateral' (só esquerda e direita) ou 'botao' (só o botão). `solo`: o que muda para quem joga contra todos.
export const JOGOS = {
  ressaca: { nome: 'Ressaca no Deck', regra: 'Pule as ondas baixas e corra para o vão das altas. Quem levar 3 ondas sai.', dica: 'Fuja das ondas', botao: 'Pular', placar: 'vidas' },
  coco: { nome: 'Corre pro Quiosque', regra: 'Pegue até 3 cocos e leve ao quiosque da sua cor. Arranque em cima de um rival para derrubar os dele.', dica: 'Cocos até o seu quiosque', botao: 'Arrancar', placar: 'pontos' },
  paredao: { nome: 'Paredão na Areia', regra: 'Você é o goleiro. Vá para o lado da bola e pule nas altas. A dourada vale 3.', dica: 'Defenda o seu gol', botao: 'Pular', placar: 'pontos' },
  caranguejo: { nome: 'Corrida de caranguejo', regra: 'No celular, toque ESQUERDA e DIREITA, um de cada vez. Repetir o mesmo lado não anda.', dica: 'Um lado de cada vez', botao: 'Correr', placar: 'passos' },
  fogueira: { nome: 'Pula Fogueira', regra: 'A tora gira em volta da fogueira. Pule quando ela chegar. Três toques e você sai.', dica: 'Pule a tora', botao: 'Pular', placar: 'vidas' },
  tinta: { nome: 'Festival de Cores', regra: 'Pinte o chão andando. O jato pinta tudo em volta. Ganha quem tiver mais área no fim.', dica: 'Pinte o máximo que puder', botao: 'Jato', placar: 'quadros' },
  cadeiras: { nome: 'Dança das Cadeiras', regra: 'Dance em volta e corra para uma cadeira quando a música parar. Quem ficar em pé sai.', dica: 'Corra quando a música parar', botao: 'Arrancar', placar: 'rodadas' },
  trapiche: { nome: 'Empurra no Trapiche', regra: 'Arranque para jogar os outros na água. O trapiche vai encolhendo.', dica: 'Derrube e não caia', botao: 'Empurrar', placar: 'vidas' },
  mangas: { nome: 'Chuva de Mangas', regra: 'Pegue as mangas. A dourada vale 3. Fuja da jaca: ela derruba e tira 1 ponto.', dica: 'Pegue mangas, fuja da jaca', botao: 'Arrancar', placar: 'pontos' },
  vitoria: { nome: 'Vitória-Régia', regra: 'As folhas afundam depois da pisada. Não pare, e pule os buracos.', dica: 'Não fique parado', botao: 'Pular', placar: 'vidas' },
  cores: { nome: 'Cor Certa', regra: 'Corra para a cor do telão. O resto do chão cai.', dica: 'Olhe a cor no telão', botao: 'Arrancar', placar: 'vidas' },
  batata: { nome: 'Batata Quente', regra: 'Encoste em alguém para passar a batata. Quem estiver com ela na explosão perde uma vida.', dica: 'Passe a batata ou fuja', botao: 'Arrancar', placar: 'vidas' },
  estatua: { nome: 'Estátua', regra: 'Avance quando o espantalho estiver de costas. Pare antes de ele virar.', dica: 'Pare quando ele virar', botao: 'Embalo', placar: '%', solo: { regra: 'O espantalho é de carne e osso: ele escolhe a hora de virar. O grupo precisa chegar do outro lado.', dica: 'Vire e pegue quem se mexer', botao: 'Virar', comando: 'botao', placar: 'flagras' } },
  ladeira: { nome: 'Descida da Ladeira', regra: 'Desvie dos barris e pule os cavaletes. Ganha quem for mais longe.', dica: 'Desvie e pule', botao: 'Pular', placar: 'metros', comando: 'lateral' },
  baloes: { nome: 'Estoura Balão', regra: 'Mire com o direcional e atire. O dourado vale 3 e o preto tira 2.', dica: 'Mire nos balões', botao: 'Atirar', placar: 'pontos' },
  batucada: { nome: 'Batucada', regra: 'Bata quando a nota chegar no círculo. Seguir sem errar vale mais.', dica: 'Siga o ritmo', botao: 'Bater', placar: 'pontos', comando: 'botao' },
  pilha: { nome: 'Pilha do Porto', regra: 'Solte a caixa bem em cima da outra. O que sobra cai no mar. Encaixe perfeito devolve tamanho.', dica: 'Solte na hora certa', botao: 'Soltar', placar: 'caixas', comando: 'botao' },
  futebol: { nome: 'Pelada na Praia', regra: 'Encoste para conduzir a bola e chute forte com o botão. Ganha quem fizer mais gols.', dica: 'Faça gols pelo seu time', botao: 'Chutar', placar: 'gols' },
  cabo: { nome: 'Cabo de Guerra', regra: 'Aperte quando a marca passar no verde. No ritmo, o puxão vale muito mais.', dica: 'Puxe quando a marca passar no verde', botao: 'Puxar', placar: 'puxões', comando: 'botao' },
  canhao: { nome: 'Canhão do Forte', regra: 'Uma pessoa atira do forte. O grupo ganha se alguém ficar de pé até o fim.', dica: 'Desvie das bolas', botao: 'Arrancar', placar: 'vidas', solo: { dica: 'Acerte todo mundo', botao: 'Atirar', comando: 'lateral', placar: 'acertos' } },
  boi: { nome: 'Solta o Boi', regra: 'Uma pessoa é o boi e precisa encostar em todos. O grupo ganha se alguém escapar.', dica: 'Fuja do boi', botao: 'Arrancar', placar: 'vidas', solo: { dica: 'Encoste em todo mundo', botao: 'Investir', placar: 'pegos' } },
  farol: { nome: 'Farol do Contrabando', regra: 'Uma pessoa controla a luz. O grupo leva os baús até o barco sem ser visto.', dica: 'Leve baús ao barco, longe da luz', botao: 'Arrancar', placar: 'baús', solo: { dica: 'Mantenha a luz em cima deles', botao: 'Acelerar a luz', placar: 'flagras' } },
}
// O que vale para esta pessoa neste jogo.
export const jogoPara = (jogo, sozinho) => ({ ...JOGOS[jogo], ...(sozinho ? JOGOS[jogo]?.solo : null) })
// "1 ponto", "0 pontos": quase todos fazem o plural só com "s".
const SINGULAR = { gols: 'gol', 'puxões': 'puxão', 'baús': 'baú', '%': '%' }
export const unidade = (jogo, n, sozinho = false) => { const p = jogoPara(jogo, sozinho).placar; return n === 1 ? SINGULAR[p] ?? p.slice(0, -1) : p }
export function nomeMinigame(dados, jogo) {
  const nome = JOGOS[jogo]?.nome
  if (dados?.proposito === 'ordem') return nome ? `${nome}: quem ganhar começa` : 'Disputa para ver quem começa'
  if (dados?.proposito === 'duelo') return nome ? `Duelo: ${nome}` : 'Hora do duelo'
  return `${nome || 'Hora do minigame'}${dados?.solo ? ': 1 contra todos' : dados?.formato === 'times' ? ' em times' : ''}`
}
export const REGRAS = [
  `Ande pelo tabuleiro e compre troféus por ${NUMEROS.custoTrofeu} moedas.`,
  'Toda rodada termina em minigame: cada um por si, em equipes ou 1 contra todos.',
  'Ganha quem terminar com mais troféus. No fim saem troféus bônus que podem virar o jogo.',
]

export function rotuloOpcao(decisao, opcao, { assentos = {}, jogadores = {} } = {}) {
  const id = opcao.id
  switch (decisao.tipo) {
    case 'turno':
      if (id === 'dado') return 'Jogar o dado'
      if (id === 'dadoDuplo') return 'Jogar o dado duplo'
      if (id === 'passeBonde') return 'Passe livre: ir para perto do troféu'
      if (id === 'guardaSol') return 'Abrir o guarda-sol'
      if (id.startsWith('maoLeve:')) {
        const alvo = id.split(':')[1]
        const valor = Math.min(NUMEROS.maoLeve, jogadores[alvo]?.moedas ?? NUMEROS.maoLeve)
        return `Mão leve: tirar ${valor} de ${nomeDe(alvo, assentos)}`
      }
      break
    case 'caminho': return `Ir por ${nomeRota(id)}`
    case 'trofeu': return id === 'comprar' ? `Comprar troféu (${moedas(opcao.preco ?? NUMEROS.custoTrofeu)})` : 'Seguir andando'
    case 'loja': return id === 'sair' ? 'Sair da loja' : `${nomeItem(id)} (${moedas(opcao.preco ?? NUMEROS.precos[id])})`
    case 'duelo': return id === 'sair' ? 'Não desafiar' : `Desafiar ${nomeDe(opcao.rival, assentos)} apostando ${moedas(opcao.aposta)}`
    case 'minigame': return 'Jogar'
  }
  return 'Escolher'
}

// Os três eventos, com a cara de cada região: todos perdem / quem caiu anda / quem caiu ganha.
export const EVENTOS = {
  santos: ['Maré alta', 'O bonde passou', 'Turistas na orla'], sp: ['Enchente', 'O metrô chegou', 'Turma da avenida'], rio: ['Chuva de verão', 'Olha o bondinho', 'Chegaram os foliões'],
  nordeste: ['Maré cheia', 'A jangada saiu', 'Chegaram os romeiros'], mar: ['Ressaca', 'Carona de jangada', 'Turistas no mergulho'], amazonia: ['Cheia do rio', 'O barco apitou', 'Chegaram os pesquisadores'],
  brasilia: ["Tromba-d'água", 'O ônibus de excursão passou', 'Romaria do cerrado'], sul: ['Geada', 'O trem da serra partiu', 'Chegaram os mochileiros'],
}
const MOTIVOS = {
  casa: ['ganhou', 'perdeu', 'na casa'], mare: ['ganhou', 'perdeu', 'com o mau tempo'], turistas: ['ganhou', 'perdeu', 'com as visitas'],
  maoLeve: ['pegou', 'perdeu', 'na mão leve'], loja: ['ganhou', 'gastou', 'na loja'], trofeu: ['ganhou', 'pagou', 'pelo troféu'],
  duelo: ['ganhou', 'apostou', 'no duelo'], dueloEmpate: ['recuperou', 'perdeu', 'no empate do duelo'], minigame: ['ganhou', 'perdeu', 'no minigame'],
}
export function legendaEvento(ev, assentos = {}) {
  if (!ev) return ''
  const quem = nomeDe(ev.jogador, assentos)
  switch (ev.tipo) {
    case 'dado': return `${quem} tirou ${ev.valor}${ev.duplo ? ' com o dado duplo' : ''}.`
    case 'passo': return ev.origem === 'passe' ? `${quem} pegou carona até ${nomeCasa(ev.para)}.` : `${quem} andou até ${nomeCasa(ev.para)}.`
    case 'moedas': {
      const [ganho, perda, onde] = MOTIVOS[ev.motivo] || ['ganhou', 'perdeu', 'no jogo']
      return `${quem} ${ev.delta > 0 ? ganho : perda} ${moedas(Math.abs(ev.delta))} ${onde}.`
    }
    case 'protegido': return `O guarda-sol protegeu ${quem}!`
    case 'semMoedas': return `${quem} não tem moedas para perder.`
    case 'item': return ev.motivo ? `${quem} ganhou: ${nomeItem(ev.item)}.` : `${quem} usou: ${nomeItem(ev.item)}.`
    case 'sorteio': {
      const [mare, veiculo, visita] = EVENTOS[casaDe(ev.casa)?.regiao] ?? EVENTOS.santos
      return ev.evento === 'mare' ? `${mare}! Todos perdem até ${moedas(NUMEROS.perdaMare)}.`
        : ev.evento === 'turistas' ? `${visita}! ${quem} vai faturar.` : `${veiculo}! ${quem} anda mais ${NUMEROS.bondePassos} casas.`
    }
    case 'trofeuComprado': return `${quem} comprou um troféu!`
    case 'trofeuMudou': return `O troféu mudou para ${nomeCasa(ev.casa)}.`
    case 'duelo': return ev.vencedor ? `${nomeDe(ev.vencedor, assentos)} venceu o duelo!` : `Duelo empatado entre ${quem} e ${nomeDe(ev.rival, assentos)}.`
    case 'minigame': return ev.formato !== 'times' ? 'Fim do minigame!' : ev.vencedor === null ? 'Os times empataram!' : ev.solo ? (ev.vencedor === 0 ? `${nomeDe(ev.solo, assentos)} venceu todo mundo!` : `O grupo venceu ${nomeDe(ev.solo, assentos)}!`) : 'Um time venceu o minigame!'
    case 'rodada': return `Fim da rodada ${ev.rodada}.`
    case 'bonus': return `Troféu bônus para ${quem}: ${BONUS[ev.categoria]?.nome || 'destaque'}.`
    case 'fim': return `Fim de jogo! ${listaNomes(ev.vencedores, assentos)} ${ev.vencedores.length > 1 ? 'venceram' : 'venceu'}!`
    default: return ''
  }
}

// Classificação e bônus já vêm prontos do motor; o cálculo só cobre partida em andamento ou salva antes disso.
export const rankingDe = estado => estado.resultadoFinal?.ranking ?? classificar(estado)
export const bonusDe = estado => estado.resultadoFinal?.bonus ?? []
