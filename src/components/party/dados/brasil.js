// Tabuleiro Brasil: 48 casas de docs/REGIOES.md mais dois caminhos extras (Rota do Mar e Estrada do Interior).
// Colunas: id, região, nome, tipo, x, z, saídas, lado do dado (só quando é o esquerdo).
const L = [
  ['100','santos','Largada','largada',8,23,[101]], ['101','santos','Gonzaga','moeda',11.3,22.3,[102]], ['102','santos','Canal 3','item',14.6,21,[103]],
  ['103','santos','Bonde da Orla','evento',17.5,19,[104]], ['104','santos','Embaré','moeda',19.6,16.2,[105]], ['105','santos','Cais','loja',18.2,13,[106]],
  ['106','sp','Avenida Paulista','moeda',15,11.8,[107]], ['107','sp','Estação do Metrô','evento',12.2,9.8,[108]],
  ['108','sp','Marginal Parada','moeda',12.6,6.4,[109,148]], ['109','sp','Mercadão','item',15.9,5.4,[110]],
  ['110','rio','Calçadão','moeda',19.3,6,[111]], ['111','rio','Roda de Samba','duelo',22.4,7.6,[112]], ['112','rio','Bondinho','evento',25.6,6.6,[113],'e'],
  ['113','rio','Mirante do Morro','moeda',26.9,3.5,[114,120,150]],
  ['114','nordeste','Praia dos Coqueiros','moeda',28.3,0,[115]], ['115','nordeste','Feira de Artesanato','item',30.2,-3,[116]], ['116','nordeste','Vila dos Jangadeiros','moeda',32,-6.1,[117]],
  ['117','nordeste','Porto das Jangadas','evento',32.4,-9.7,[118]], ['118','nordeste','Duna Movediça','perde',30.9,-12.9,[119]], ['119','nordeste','Farol','moeda',28.2,-15.2,[124]],
  ['120','nordeste','Arraial','item',25.4,-.4,[121],'e'], ['121','nordeste','Sol do Meio-Dia','perde',24.4,-4.4,[122],'e'], ['122','nordeste','Feira do Sertão','item',24.1,-8.4,[123],'e'], ['123','nordeste','Desafio de Repente','duelo',24.2,-12.4,[124]],
  ['124','amazonia','Boca da Mata','moeda',24.8,-16.6,[125]], ['125','amazonia','Festa do Boi','duelo',21,-17.4,[126]], ['126','amazonia','Castanheira','item',17.2,-18,[127]],
  ['127','amazonia','Igarapé','moeda',13.4,-18.4,[128]], ['128','amazonia','Atoleiro','perde',9.5,-18.6,[129]], ['129','amazonia','Teatro da Mata','moeda',5.6,-18.5,[130,135]],
  ['130','amazonia','Encontro das Águas','moeda',1.6,-19,[131],'e'], ['131','amazonia','Porto do Barco','evento',-2.4,-18.1,[132]], ['132','amazonia','Lago das Vitórias-Régias','item',-5.5,-15.3,[133]],
  ['133','amazonia','Palafitas','moeda',-6.4,-11.2,[134],'e'], ['134','amazonia','Corredeira','perde',-4.8,-7.3,[138]],
  ['135','amazonia','Ponte de Cordas','duelo',4,-15,[136]], ['136','amazonia','Cipó Solto','perde',2.4,-11.5,[137]], ['137','amazonia','Ninho das Araras','item',.8,-8,[138]],
  ['138','brasilia',"Espelho d'Água",'moeda',-1,-4.5,[139]], ['139','brasilia','Esplanada','evento',2.7,-3.5,[140]], ['140','brasilia','Feira da Torre','loja',5.2,-.6,[141]],
  ['141','brasilia','Eixo Monumental','duelo',4.7,3.1,[142]], ['142','brasilia','Cerrado Florido','moeda',2.6,6.4,[143]],
  ['143','sul','Cataratas','item',.4,9.6,[144]], ['144','sul','Geada','perde',-1.2,13.2,[145]], ['145','sul','Vila do Chalé','evento',-1,17.1,[146],'e'],
  ['146','sul','Parreiral','moeda',1.1,20.5,[147],'e'], ['147','sul','Casa do Mate','item',4.4,22.6,[100]],
  // atalho pelo meio do mapa: curto, mas perde moedas
  ['148','sp','Estrada do Interior','perde',8.6,4.9,[141]],
  // pelo mar: mais longa e mais rica
  ['150','mar','Píer da Baía','moeda',31.2,1.9,[151]], ['151','mar','Banco de Areia','moeda',34.8,-.6,[152]], ['152','mar','Ilha do Tesouro','item',37,-4.2,[153]],
  ['153','mar','Recife de Coral','moeda',37.4,-8.3,[154]], ['154','mar','Piscina Natural','evento',36.2,-12.3,[155]], ['155','mar','Praia do Farol','moeda',32.6,-15.6,[119]],
]
const SEM_TROFEU = ['100', '105', '140']
export const brasil = L.map(([id, regiao, nome, tipo, x, z, saidas, dado]) => ({ id, regiao, nome, tipo, saidas: saidas.map(String), podeTrofeu: !SEM_TROFEU.includes(id), x, z, dado: dado || 'd' }))

// Nome de cada saída nas bifurcações, com o que a pessoa ganha escolhendo.
export const ROTAS_BRASIL = {
  109: { nome: 'Rio e Nordeste', dica: 'a volta completa' }, 148: { nome: 'Atalho do Interior', dica: 'corta o mapa' },
  114: { nome: 'Litoral', dica: 'equilibrado' }, 120: { nome: 'Sertão', dica: 'curto e arriscado' }, 150: { nome: 'Rota do Mar', dica: 'longa e rica' },
  130: { nome: 'Rio Amazonas', dica: 'mais moedas' }, 135: { nome: 'Copa da Mata', dica: 'curto e arriscado' },
}
