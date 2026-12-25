// Textos em português da TV e do celular. JS puro (roda no node --test).
import { NUMEROS } from './dados/numeros.js'
import { santos } from './dados/santos.js'
import { classificar } from './motor/ranking.js'

export const ITENS = {
  dadoDuplo: { nome: 'Dado duplo', descricao: 'Joga dois dados e soma' },
  passeBonde: { nome: 'Passe de bonde', descricao: 'Leva você para perto do troféu' },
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
export const nomeCasa = id => santos.find(c => c.id === String(id))?.nome || 'outra casa'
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

export function tituloDecisao(decisao) {
  switch (decisao?.tipo) {
    case 'turno': return 'Sua vez'
    case 'caminho': return 'Para que lado você vai?'
    case 'trofeu': return 'O troféu está aqui!'
    case 'loja': return 'Loja do Cais'
    case 'duelo': return 'Quer desafiar alguém?'
    case 'minigame': return nomeMinigame(decisao.dados)
    default: return 'Olhe para a TV'
  }
}
// `regra` vai para a TV, `dica` e `botao` para o celular, `placar` diz o que o número de cada um conta.
export const JOGOS = {
  ressaca: { nome: 'Ressaca no Deck', regra: 'Pule as ondas baixas e corra para o vão das altas. Quem levar 3 ondas sai.', dica: 'Fuja das ondas', botao: 'Pular', placar: 'vidas' },
  coco: { nome: 'Corre pro Quiosque', regra: 'Pegue até 3 cocos e leve ao quiosque da sua cor. Arranque em cima de um rival para derrubar os dele.', dica: 'Cocos até o seu quiosque', botao: 'Arrancar', placar: 'pontos' },
  paredao: { nome: 'Paredão na Areia', regra: 'Você é o goleiro. Vá para o lado da bola e pule nas altas. A dourada vale 3.', dica: 'Defenda o seu gol', botao: 'Pular', placar: 'pontos' },
  caranguejo: { nome: 'Corrida de caranguejo', regra: 'No celular, toque ESQUERDA e DIREITA, um de cada vez. Repetir o mesmo lado não anda.', dica: 'Um lado de cada vez', botao: 'Correr', placar: 'passos' },
}
// "1 ponto", "0 pontos": todos os rótulos de `placar` fazem o plural só com "s".
export const unidade = (jogo, n) => n === 1 ? JOGOS[jogo].placar.slice(0, -1) : JOGOS[jogo].placar
export function nomeMinigame(dados, jogo) {
  const nome = JOGOS[jogo]?.nome
  if (dados?.proposito === 'ordem') return nome ? `${nome}: quem ganhar começa` : 'Disputa para ver quem começa'
  if (dados?.proposito === 'duelo') return nome ? `Duelo: ${nome}` : 'Hora do duelo'
  return `${nome || 'Hora do minigame'}${dados?.formato === 'times' ? ' em times' : ''}`
}
export const REGRAS = [
  `Ande pelo tabuleiro e compre troféus por ${NUMEROS.custoTrofeu} moedas.`,
  'Ao fim de cada rodada tem minigame valendo moedas.',
  'Ganha quem terminar com mais troféus. No fim saem troféus bônus que podem virar o jogo.',
]

export function rotuloOpcao(decisao, opcao, { assentos = {}, jogadores = {} } = {}) {
  const id = opcao.id
  switch (decisao.tipo) {
    case 'turno':
      if (id === 'dado') return 'Jogar o dado'
      if (id === 'dadoDuplo') return 'Jogar o dado duplo'
      if (id === 'passeBonde') return 'Passe de bonde: ir para perto do troféu'
      if (id === 'guardaSol') return 'Abrir o guarda-sol'
      if (id.startsWith('maoLeve:')) {
        const alvo = id.split(':')[1]
        const valor = Math.min(NUMEROS.maoLeve, jogadores[alvo]?.moedas ?? NUMEROS.maoLeve)
        return `Mão leve: tirar ${valor} de ${nomeDe(alvo, assentos)}`
      }
      break
    case 'caminho': return `Ir por ${nomeCasa(id)}`
    case 'trofeu': return id === 'comprar' ? `Comprar troféu (${moedas(opcao.preco ?? NUMEROS.custoTrofeu)})` : 'Seguir andando'
    case 'loja': return id === 'sair' ? 'Sair da loja' : `${nomeItem(id)} (${moedas(opcao.preco ?? NUMEROS.precos[id])})`
    case 'duelo': return id === 'sair' ? 'Não desafiar' : `Desafiar ${nomeDe(opcao.rival, assentos)} apostando ${moedas(opcao.aposta)}`
    case 'minigame': return 'Jogar'
  }
  return 'Escolher'
}

const MOTIVOS = {
  casa: ['ganhou', 'perdeu', 'na casa'], mare: ['ganhou', 'perdeu', 'com a maré alta'], turistas: ['ganhou', 'perdeu', 'com os turistas'],
  maoLeve: ['pegou', 'perdeu', 'na mão leve'], loja: ['ganhou', 'gastou', 'na loja'], trofeu: ['ganhou', 'pagou', 'pelo troféu'],
  duelo: ['ganhou', 'apostou', 'no duelo'], dueloEmpate: ['recuperou', 'perdeu', 'no empate do duelo'], minigame: ['ganhou', 'perdeu', 'no minigame'],
}
export function legendaEvento(ev, assentos = {}) {
  if (!ev) return ''
  const quem = nomeDe(ev.jogador, assentos)
  switch (ev.tipo) {
    case 'dado': return `${quem} tirou ${ev.valor}${ev.duplo ? ' com o dado duplo' : ''}.`
    case 'passo': return ev.origem === 'passe' ? `${quem} foi de bonde até ${nomeCasa(ev.para)}.` : `${quem} andou até ${nomeCasa(ev.para)}.`
    case 'moedas': {
      const [ganho, perda, onde] = MOTIVOS[ev.motivo] || ['ganhou', 'perdeu', 'no jogo']
      return `${quem} ${ev.delta > 0 ? ganho : perda} ${moedas(Math.abs(ev.delta))} ${onde}.`
    }
    case 'protegido': return `O guarda-sol protegeu ${quem}!`
    case 'semMoedas': return `${quem} não tem moedas para perder.`
    case 'item': return ev.motivo ? `${quem} ganhou: ${nomeItem(ev.item)}.` : `${quem} usou: ${nomeItem(ev.item)}.`
    case 'sorteio': return ev.evento === 'mare' ? `Maré alta! Todos perdem até ${moedas(NUMEROS.perdaMare)}.`
      : ev.evento === 'turistas' ? `Turistas em Santos! ${quem} vai faturar.` : `O bonde passou! ${quem} anda mais ${NUMEROS.bondePassos} casas.`
    case 'trofeuComprado': return `${quem} comprou um troféu!`
    case 'trofeuMudou': return `O troféu mudou para ${nomeCasa(ev.casa)}.`
    case 'duelo': return ev.vencedor ? `${nomeDe(ev.vencedor, assentos)} venceu o duelo!` : `Duelo empatado entre ${quem} e ${nomeDe(ev.rival, assentos)}.`
    case 'minigame': return ev.formato !== 'times' ? 'Fim do minigame!' : ev.vencedor === null ? 'Os times empataram!' : 'Um time venceu o minigame!'
    case 'rodada': return `Fim da rodada ${ev.rodada}.`
    case 'bonus': return `Troféu bônus para ${quem}: ${BONUS[ev.categoria]?.nome || 'destaque'}.`
    case 'fim': return `Fim de jogo! ${listaNomes(ev.vencedores, assentos)} ${ev.vencedores.length > 1 ? 'venceram' : 'venceu'}!`
    default: return ''
  }
}

// Classificação e bônus já vêm prontos do motor; o cálculo só cobre partida em andamento ou salva antes disso.
export const rankingDe = estado => estado.resultadoFinal?.ranking ?? classificar(estado)
export const bonusDe = estado => estado.resultadoFinal?.bonus ?? []
