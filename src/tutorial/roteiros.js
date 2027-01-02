// Tutorial de cada jogo: o mesmo texto é o "como jogar" escrito e a narração do vídeo.
// Mudou um texto? Rode `npm run narrar` para regravar a voz (o teste cobra).
//
// `cena` desenha o passo: lista de linhas, cada linha uma lista de peças "tipo:conteúdo".
//   cel:Título|linha|[botão]   tela de celular        tv:Título|linha      telão
//   pessoas:Ana,Bia*,Caio      gente (* = destacada)  balao:Fala           balão de fala
//   cartas:K,K,?,★             cartas                 icone:nome|legenda   ícone grande
//   pontos:+2|legenda          ponto ganho            tempo:60             relógio
//   sim:texto  /  nao:texto    pode / não pode        selo:texto           etiqueta
//   seta                       passa adiante
// `fala` só é usada quando a voz precisa ler diferente do que está escrito.

const p = (titulo, texto, cena, fala) => ({ titulo, texto, cena, fala: fala ?? texto })

export const ROTEIROS = {
  golpe: {
    nome: 'Golpe',
    passos: [
      p('Dois cargos secretos', 'Cada um recebe dois cargos no próprio celular e duas moedas. Os cargos são as suas duas vidas.', [['cel:Suas cartas|Matador · Ladrão|[2 moedas]'], ['pessoas:Ana*,Bia,Caio']]),
      p('Na sua vez', 'Junte moedas ou use o poder de um cargo. Você não precisa ter o cargo: basta dizer que tem.', [['balao:Sou o Tesoureiro, pego três!'], ['sim:Pode ser verdade', 'sim:Pode ser blefe']]),
      p('É mentira!', 'Qualquer um pode duvidar. Quem estava blefando perde um cargo. Se era verdade, quem perde é quem duvidou.', [['pessoas:Ana,Bia*', 'balao:É mentira!'], ['nao:Blefou: perde um cargo'], ['nao:Duvidou errado: perde um cargo']]),
      p('Barrar', 'O guarda-costas barra o matador. Ladrão e informante barram o roubo. O tesoureiro barra a ajuda de custo. Quem barra também pode estar mentindo.', [['icone:hand|Barrar'], ['balao:Sou guarda-costas!']]),
      p('O golpe', 'Com sete moedas você dá o golpe e derruba um cargo de alguém, sem defesa. Com dez moedas, é obrigado.', [['icone:crosshair|7 moedas'], ['nao:Sem defesa']]),
      p('Quem vence', 'Perdeu os dois cargos, saiu. Vence o último que sobrar.', [['icone:trophy|Último de pé'], ['pessoas:Ana*']]),
    ],
  },
  agentes: {
    nome: 'Agentes Secretos',
    passos: [
      p('Dois times', 'São dois times e cada um tem um chefe. Na mesa ficam vinte e cinco palavras. Só os chefes veem, no celular, quais são os agentes de cada time.', [['tv:Agentes Secretos|25 palavras'], ['pessoas:Ana*,Bia,Caio,Duda']]),
      p('A dica', 'Na sua vez, o chefe fala uma palavra só e um número. A palavra liga as cartas do time e o número diz quantas são.', [['balao:Praia, dois'], ['seta'], ['cel:Você é o chefe|Praia · 2|[Mandar a dica]']]),
      p('Adivinhe', 'O time toca nas palavras, uma de cada vez. Acertou, continua, até uma carta a mais que o número da dica. Errou, passa a vez.', [['cel:Dica: Praia · 2|AREIA|[Abrir]'], ['sim:Do seu time: continua'], ['nao:Errada: passa a vez']]),
      p('O sabotador', 'Existe uma carta sabotador. Quem abrir essa carta perde a partida na hora.', [['icone:crosshair|1 sabotador'], ['nao:Abriu, perdeu']]),
      p('Quem vence', 'Vence o time que achar primeiro todos os seus agentes.', [['icone:trophy|Todos os agentes'], ['pessoas:Ana*,Bia*']]),
    ],
  },
  mentira: {
    nome: 'Mar de Mentiras',
    passos: [
      p('A mesa', 'Cada um recebe cinco cartas no próprio celular. A rodada tem uma mesa: de valetes, damas, reis ou ases.', [['tv:Mesa de Reis|rodada 1'], ['cartas:K,A,Q,★,J']]),
      p('Jogue virado pra baixo', 'Na sua vez, baixe de uma a três cartas dizendo que são da mesa. Pode ser verdade ou pode ser mentira. O coringa vale por qualquer carta.', [['pessoas:Ana*,Bia,Caio', 'balao:Dois reis!'], ['cartas:?,?'], ['selo:★ coringa vale tudo']]),
      p('Duvide', 'O próximo da mesa escolhe: joga as cartas dele ou duvida de quem acabou de jogar. Aí as cartas são abertas.', [['pessoas:Ana,Bia*', 'balao:Duvido!'], ['seta'], ['cartas:K,Q'], ['nao:Era mentira']]),
      p('A roleta', 'Quem errou puxa o gatilho da própria pistola. São seis câmaras e uma bala só. Se mentiu, atira quem jogou. Se era verdade, atira quem duvidou.', [['icone:crosshair|1 bala em 6'], ['sim:Mentiu: atira quem jogou'], ['nao:Era verdade: atira quem duvidou']]),
      p('Quem vence', 'Quem leva o tiro sai da partida. O último que sobrar na mesa vence.', [['icone:trophy|Último de pé'], ['pessoas:Ana*']]),
    ],
  },
  party: {
    nome: 'Brasil Party',
    passos: [
      p('Tabuleiro na TV', 'A TV mostra o tabuleiro e cada celular vira um controle. Todo mundo começa com dez moedas.', [['tv:Brasil Party|leia o QR code'], ['cel:Você entrou|Aguarde|[Jogar o dado]', 'cel:Você entrou|Aguarde|[Jogar o dado]']]),
      p('Ande e junte', 'Na sua vez, jogue o dado e escolha o caminho. As casas dão ou tiram moedas, e na lojinha dá pra comprar itens.', [['icone:dices|Jogue o dado', 'seta', 'icone:coins|Moedas'], ['icone:store|Lojinha']]),
      p('Troféus', 'Passou pelo troféu com catorze moedas? Compre. É ele que decide a partida.', [['pontos:14|moedas', 'seta', 'icone:trophy|1 troféu']]),
      p('Minigames', 'Toda rodada termina num minigame: cada um por si, em equipes ou um contra todos. Quem vai bem ganha moedas.', [['tv:Minigame!|Pule as ondas'], ['cel:Corrida|Seu controle|[Pular]'], ['pontos:+9|moedas']]),
      p('Quem vence', 'No fim saem troféus bônus que podem virar o jogo. Ganha quem tiver mais troféus.', [['icone:trophy|Mais troféus'], ['pessoas:Ana,Bia*,Caio']]),
    ],
  },
  kart: {
    nome: 'Nitro Rumble',
    passos: [
      p('Entre na corrida', 'Abra na TV e leia o QR code com o celular. Escolha seu piloto e seu kart. Quem entra primeiro é o líder da sala e dá a largada.', [['tv:Nitro Rumble|leia o QR code'], ['cel:Seu kart|Piloto|[LARGAR]']]),
      p('Seu celular é o volante', 'Segure o celular deitado e incline para virar. Se preferir, troque para o joystick na tela. Os botões aceleram, freiam e usam o item.', [['icone:smartphone|Incline para virar'], ['sim:Acelerar', 'sim:Frear', 'sim:Item']]),
      p('Pegue as caixas', 'Passe por cima das caixas para ganhar um item: nitro para disparar, óleo e míssil para atrapalhar, escudo para se defender.', [['icone:package|Caixa de item'], ['icone:rocket|Nitro', 'icone:crosshair|Míssil', 'icone:shield|Escudo']]),
      p('Onde cada um vê', 'Com até quatro jogadores, a TV divide a tela. Com até oito, na visão geral, cada um acompanha o próprio kart no celular.', [['tv:Tela dividida|até 4'], ['cel:Meu kart|até 8', 'cel:Meu kart|até 8']]),
      p('Quem vence', 'No campeonato, cada colocação vale pontos e o pódio sai no fim das corridas. Na eliminação, quem fica para trás sai.', [['icone:flag|Chegada', 'seta', 'icone:trophy|Pódio']]),
    ],
  },
  draft: {
    nome: 'Draft FC',
    passos: [
      p('Monte a sala', 'Jogue sozinho ou com até oito pessoas, cada um no seu celular. Primeiro, escolha sua formação.', [['pessoas:Ana,Bia,Caio,Duda'], ['cel:Formação|4-3-3|[Confirmar]']]),
      p('O leilão', 'Cada um começa com cem moedas. O jogo põe um jogador à venda e vocês dão lances, um de cada vez. Quem não quiser, passa.', [['icone:dices|Jogador em leilão', 'cartas:?'], ['balao:Mais cinco!'], ['tempo:10']]),
      p('Quem dá mais, leva', 'O maior lance fica com o jogador. São onze titulares e depois quatro reservas, então guarde moedas. Sozinho, você só decide se compra ou passa.', [['pessoas:Ana*,Bia', 'balao:É meu!'], ['nao:Sem repetir jogador']]),
      p('Tática', 'Com o time pronto, escolha a tática: ofensiva, equilibrada ou defensiva. Time mais fraco na defesa aumenta a chance de zebra.', [['icone:swords|Ofensiva', 'icone:scale|Equilibrada', 'icone:shield|Defensiva']]),
      p('O campeonato', 'Fase de grupos e depois mata-mata contra os outros jogadores e clubes reais. Assista às partidas e levante a taça.', [['tv:Ana FC 2 x 1|Final'], ['icone:trophy|Campeão']]),
    ],
  },
  pdf: {
    nome: 'P.D.F',
    passos: [
      p('Só pra maiores', 'É um jogo de cartas de humor pesado, para maiores de dezoito. Cada um joga no próprio celular.', [['selo:18+'], ['pessoas:Ana,Bia,Caio,Duda']]),
      p('O juiz', 'Em cada rodada, uma pessoa é o juiz. Aparece uma carta preta com uma frase para completar.', [['pessoas:Ana*', 'balao:Sou o juiz'], ['tv:Carta preta|O rolê acabou quando ____']]),
      p('Responda', 'Os outros escolhem, entre as cartas da própria mão, a que completa a frase da forma mais engraçada. Ninguém vê quem mandou o quê.', [['cel:Sua mão|Carta 1|Carta 2|[Jogar]'], ['cartas:?,?,?']]),
      p('Julgamento', 'O juiz lê tudo em voz alta e escolhe a melhor. Quem mandou ganha o ponto e o juiz passa para o próximo.', [['pessoas:Ana*', 'balao:Essa aqui!'], ['pontos:+1|autor da carta']]),
      p('Quem vence', 'Ganha quem chegar primeiro na meta de pontos escolhida antes de começar.', [['icone:trophy|3, 5 ou 7 pontos']]),
    ],
  },
  manada: {
    nome: 'Efeito Manada',
    passos: [
      p('Uma pergunta para todos', 'Aparece a mesma pergunta em todos os celulares. Cada um responde em segredo.', [['tv:Cite uma fruta|todo mundo responde'], ['cel:Resposta|Banana|[Enviar]', 'cel:Resposta|Maçã|[Enviar]']]),
      p('Pense como a manada', 'Não responda o que você acha melhor. Responda o que você acha que a maioria vai responder.', [['pessoas:Ana*,Bia*,Caio*,Duda', 'balao:Banana!'], ['sim:Igual à maioria']]),
      p('Vacas', 'Quem está no grupo da maioria ganha uma vaca. Se der empate no topo, ninguém pontua.', [['balao:Banana, banana, banana'], ['pontos:+1|vaca']]),
      p('A vaca rosa', 'Se só uma pessoa ficar isolada, ela leva a vaca rosa. Enquanto estiver com ela, não pode vencer.', [['pessoas:Ana,Bia,Caio,Duda*', 'balao:Jiló?'], ['nao:Vaca rosa']]),
      p('Quem vence', 'Ganha quem juntar oito vacas primeiro, sem estar com a vaca rosa.', [['icone:trophy|8 vacas']]),
    ],
  },
  themind: {
    nome: 'The Mind',
    passos: [
      p('Todos no mesmo time', 'Cada um recebe cartas de um a cem no celular. Na primeira rodada é uma carta, na segunda são duas, e assim por diante.', [['pessoas:Ana,Bia,Caio'], ['cartas:17,42,88']]),
      p('Em ordem e em silêncio', 'O grupo precisa jogar todas as cartas em ordem crescente, sem falar e sem fazer sinal. Sinta a hora certa.', [['cartas:8', 'seta', 'cartas:17', 'seta', 'cartas:42'], ['nao:Falar', 'nao:Gesticular']]),
      p('Errou, perdeu vida', 'Se alguém jogar uma carta e outra pessoa tiver uma menor, o grupo perde uma vida e as menores são descartadas. São cinco vidas.', [['cartas:50'], ['nao:Alguém tinha o 31'], ['icone:heart|5 vidas']]),
      p('Shuriken', 'O grupo tem dois shurikens. Ao usar um, a menor carta de cada um é revelada e sai do jogo, sem perder vida.', [['icone:sparkles|2 shurikens'], ['cartas:3,12,19']]),
      p('A vitória', 'Sobrevivam às sete rodadas e todo mundo vence junto.', [['icone:trophy|7 rodadas'], ['pessoas:Ana*,Bia*,Caio*']]),
    ],
  },
  respostas: {
    nome: 'Respostas sem Perguntas',
    passos: [
      p('A pergunta escondida', 'Existe uma pergunta na tela, mas as palavras estão todas escondidas.', [['tv:▢ ▢ ▢ ▢ ▢|qual é a pergunta?']]),
      p('Revele uma palavra', 'Na sua vez, toque em uma palavra escondida para revelar.', [['pessoas:Ana*,Bia,Caio'], ['cel:Sua vez|▢ Brasil ▢ ▢|[Revelar]']]),
      p('Chute a resposta', 'Depois tente responder antes do tempo acabar. Errou ou não sabe? A vez passa, com mais uma palavra à mostra.', [['balao:Brasília?'], ['tempo:30'], ['seta']]),
      p('Quem vence', 'Quem acertar primeiro ganha o ponto. No fim das perguntas, vence quem tiver mais pontos.', [['sim:Resposta correta'], ['pontos:+1|ponto'], ['icone:trophy|Mais pontos']]),
    ],
  },
  hint: {
    nome: 'HINT',
    passos: [
      p('Duas equipes', 'São duas equipes, azul e vermelha, de quatro a doze pessoas. Na vez da equipe, ela escolhe uma carta da roda.', [['pessoas:Azul*,Azul*,Vermelho,Vermelho'], ['icone:circle|Roda de cartas']]),
      p('Um jeito só', 'Só uma pessoa vê as respostas. A carta diz como passar as dicas: falando, desenhando, fazendo mímica ou cantarolando. Quem fala ainda cumpre um desafio.', [['icone:mic|Falar', 'icone:pencil|Desenhar'], ['icone:hand|Mímica', 'icone:music|Cantarolar']]),
      p('A palavra proibida', 'Cada resposta acertada vale um ponto. Se disser a palavra proibida, a equipe perde dois pontos.', [['sim:Acertou: +1'], ['nao:Proibida: -2'], ['tempo:90']]),
      p('O palpite do outro time', 'No fim, os adversários têm um palpite: acertar uma que faltou vale um, e descobrir a proibida vale dois. Errar tira um.', [['pessoas:Vermelho*,Vermelho*', 'balao:Já sei!'], ['pontos:+2|se for a proibida']]),
      p('Quem vence', 'Cada ponto é uma casa no tabuleiro. A primeira equipe a chegar no fim vence. Perto do fim, é o adversário que escolhe a sua carta.', [['icone:trophy|Meta de pontos']]),
    ],
  },
  palpite: {
    nome: 'Palpite',
    passos: [
      p('Uma pergunta de número', 'Aparece uma pergunta cuja resposta é um número. Ninguém precisa saber de cor: é no chute.', [['tv:Quantos ossos|tem o corpo humano?']]),
      p('Chute em segredo', 'Cada um manda o seu palpite sem os outros verem, no próprio celular ou no celular que passa de mão em mão.', [['cel:Seu palpite|180|[Enviar]', 'cel:Seu palpite|250|[Enviar]'], ['tempo:30']]),
      p('Quem chegou perto', 'Quem chegar mais perto ganha um ponto. Acertou em cheio, ganha dois.', [['pontos:+1|mais perto', 'pontos:+2|em cheio']]),
      p('Quem vence', 'Depois das perguntas, vence quem somou mais pontos.', [['icone:trophy|Mais pontos'], ['pessoas:Ana*,Bia,Caio']]),
    ],
  },
  mimica: {
    nome: 'Mímica',
    passos: [
      p('A palavra secreta', 'Na sua vez, só você vê a palavra na tela.', [['pessoas:Ana*,Bia,Caio'], ['cel:Só você vê|Girafa|[Começar]']]),
      p('Sem um pio', 'Faça a mímica sem falar, sem fazer som e sem apontar para objetos. O resto grita os palpites antes do tempo acabar.', [['icone:hand|Só gestos'], ['nao:Falar', 'nao:Apontar'], ['tempo:60']]),
      p('Acertou', 'Quando alguém acertar, toque no nome dessa pessoa. Ponto para quem adivinhou e para quem fez a mímica. Travou? Pule a palavra.', [['balao:Girafa!'], ['pontos:+1|você', 'pontos:+1|quem acertou']]),
      p('Quem vence', 'Todo mundo tem a sua vez. No fim, vence quem tiver mais pontos.', [['icone:trophy|Mais pontos']]),
    ],
  },
  tabu: {
    nome: 'Tabu',
    passos: [
      p('Faça adivinhar', 'Na sua vez, você vê uma palavra e precisa fazer a outra pessoa adivinhar.', [['cel:Sua carta|Praia|Não diga: mar, areia, sol|[Começar]']]),
      p('As proibidas', 'Você não pode dizer a palavra nem as proibidas da carta. Alguém fica de olho em você.', [['balao:Lugar de férias...'], ['nao:Mar', 'nao:Areia', 'nao:Sol']]),
      p('Pontos', 'Acertou, ponto. Escapou uma palavra proibida, perde ponto. No online, quem descreve e quem adivinha somam juntos.', [['sim:Acertou: +1'], ['nao:Proibida: -1'], ['tempo:90']]),
      p('Quem vence', 'Passa a vez e troca a dupla. No fim, vence quem somou mais.', [['pessoas:Ana*,Bia*,Caio', 'seta'], ['icone:trophy|Mais pontos']]),
    ],
  },
  papelitos: {
    nome: 'Papelitos',
    passos: [
      p('Escreva os nomes', 'Cada um escreve em segredo alguns nomes: famosos, personagens, o que quiser. Depois, divida em dois times.', [['cel:Seu papelito|Chaves|[Guardar]'], ['pessoas:Azul,Azul,Vermelho,Vermelho']]),
      p('Rodada um', 'Na vez do time, uma pessoa tira um papelito e descreve à vontade, sem falar o que está escrito.', [['balao:Mora num barril...'], ['tempo:60']]),
      p('Rodada dois', 'Os mesmos papelitos voltam, mas agora só vale dizer uma palavra por papelito.', [['balao:Barril!'], ['selo:Uma palavra só']]),
      p('Rodada três', 'Os mesmos nomes de novo, agora só na mímica, sem falar nada.', [['icone:hand|Só gestos'], ['nao:Falar']]),
      p('Quem vence', 'Cada acerto é um ponto para o time. Depois das três rodadas, vence quem tiver mais.', [['pontos:+1|por acerto'], ['icone:trophy|Melhor time']]),
    ],
  },
  resistencia: {
    nome: 'A Resistência',
    passos: [
      p('Papéis secretos', 'De cinco a dez pessoas. Cada um descobre em segredo se é leal ou traidor. Os traidores sabem quem são os parceiros.', [['pessoas:Ana,Bia,Caio,Duda,Edu'], ['cel:Seu papel|Traidor|[Entendi]']]),
      p('Monte a equipe', 'O líder escolhe quem vai para a missão e todo mundo vota se aprova. Cinco equipes reprovadas seguidas dão a vitória aos traidores.', [['pessoas:Ana*,Bia', 'balao:Vão Bia e Caio'], ['sim:Aprovar', 'nao:Reprovar']]),
      p('A missão', 'Quem está na equipe escolhe em segredo: sucesso ou sabotagem. Leal só pode mandar sucesso. Uma sabotagem já derruba a missão, e em mesas grandes a quarta pede duas.', [['cel:Missão|Escolha em segredo|[Sucesso]|[Sabotar]'], ['nao:1 sabotagem derruba']]),
      p('Quem vence', 'Três missões com sucesso e vencem os leais. Três sabotadas e vencem os traidores. Conversem, acusem e desconfiem.', [['sim:3 sucessos: leais'], ['nao:3 sabotagens: traidores']]),
    ],
  },
  quemsoueu: {
    nome: 'Quem Sou Eu?',
    passos: [
      p('Um personagem secreto', 'Cada um ganha um personagem que todos os outros veem, menos você.', [['cel:Personagem da Ana|Pelé', 'seta', 'pessoas:Bia,Caio'], ['nao:A Ana não pode ver']]),
      p('Pergunte', 'Na sua vez, faça perguntas de sim ou não para o grupo.', [['pessoas:Ana*', 'balao:Eu jogo bola?'], ['pessoas:Bia,Caio', 'balao:Sim!']]),
      p('Arrisque', 'Quando achar que sabe, diga o nome. O grupo confirma se acertou.', [['balao:Sou o Pelé!'], ['sim:Acertou'], ['pontos:+1|ponto']]),
      p('Quem vence', 'Depois de todo mundo jogar, vence quem acertou mais.', [['icone:trophy|Mais acertos']]),
    ],
  },
  nota: {
    nome: 'Jogo da Nota',
    passos: [
      p('A nota secreta', 'Quem está na vez recebe em segredo uma nota de zero a dez.', [['pessoas:Ana*,Bia,Caio'], ['cel:Só você vê|Sua nota: 8']]),
      p('Dê a dica', 'Sem dizer o número, responda perguntas ou dê um exemplo do tema que valha exatamente essa nota.', [['balao:Comida nota 8? Lasanha!'], ['nao:Dizer o número']]),
      p('Chutem', 'Os outros discutem e cada um palpita em segredo qual é a nota.', [['cel:Palpite|7|[Enviar]', 'cel:Palpite|8|[Enviar]']]),
      p('Pontos', 'Quem cravar a nota ganha um ponto, e quem deu a dica ganha um ponto por cada pessoa que acertou. Vence quem somar mais.', [['pontos:+1|quem cravou', 'pontos:+1|por acerto'], ['icone:trophy|Mais pontos']]),
    ],
  },
  impostor: {
    nome: 'Impostor',
    passos: [
      p('A palavra', 'Cada um vê uma palavra em segredo. Mas tem um impostor, que não sabe a palavra do grupo: ele recebe só uma parecida.', [['cel:Sua palavra|Pizza', 'cel:Sua palavra|Pizza', 'cel:Impostor|Lasanha']]),
      p('Uma dica cada', 'Um de cada vez, dê uma dica sobre a palavra. Nem tão óbvia que o impostor pegue, nem tão vaga que desconfiem de você.', [['pessoas:Ana*,Bia,Caio', 'balao:Tem queijo'], ['seta']]),
      p('Votação', 'Conversem e votem em segredo em quem vocês acham que é o impostor.', [['pessoas:Ana,Bia,Caio*', 'balao:Foi o Caio!'], ['icone:vote|Voto secreto']]),
      p('Última chance', 'Impostor descoberto ainda pode chutar a palavra do grupo. Se acertar, vira o jogo. Algumas partidas mudam essa regra, como mostra a tela de configuração.', [['balao:A palavra é pizza?'], ['sim:Acertou: impostor vence']]),
      p('Pontos', 'Impostor que escapa ganha dois pontos. Se for pego, cada inocente ganha um, e quem votou certo leva mais um.', [['pontos:+2|impostor', 'pontos:+1|inocentes'], ['icone:trophy|Mais pontos']]),
    ],
  },
  carreira: {
    nome: 'Carreira NBA',
    passos: [
      p('Crie seu jogador', 'É um jogo para uma pessoa. Escolha o nome, a posição, o estilo de jogo e de onde você vem.', [['cel:Novo jogador|Armador|Brasil|[Começar]']]),
      p('O caminho até a liga', 'Comece na faculdade, num clube profissional ou sem ninguém de olho. Depois vem o draft.', [['icone:school|Faculdade', 'icone:globe|Clube', 'icone:mountain|Na raça'], ['seta', 'icone:star|Draft']]),
      p('Temporada a temporada', 'Treine, tome decisões, assine contratos e jogue os playoffs. Suas escolhas mudam a sua carreira.', [['icone:dumbbell|Treino', 'icone:file|Contrato'], ['tv:Playoffs|jogo 7']]),
      p('Modo rápido ou completo', 'No rápido, é draft e temporadas com poucos toques. No completo, tem treino, eventos e dinheiro.', [['sim:Rápido', 'sim:Completo']]),
      p('O legado', 'Brigue por títulos e prêmios até se aposentar e tente chegar ao Hall da Fama. A carreira fica salva no aparelho.', [['icone:trophy|Hall da Fama']]),
    ],
  },
}
