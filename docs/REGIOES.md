# Regiões do tabuleiro Brasil

Projeto pronto para implementar de São Paulo, Rio, Nordeste, Amazônia, Brasília e Sul. Santos é a base fixa. Estilo: `DIRECAO-ARTE.md` (brinquedo fosco, arredondado). Nada aqui entra em código antes de o dono aprovar o estilo da demo de Santos.

Unidade = 1 metro do mundo; +x direita, +z na direção da câmera, y para cima. Todas as posições são do centro da base.

## 1. Antes de começar

| # | O que falta no código | Por quê |
|---|---|---|
| 1 | Boneco simplificado (LOD) de até 4 mil triângulos | Cada boneco tem 21 a 23 mil, e a sombra conta em dobro. A demo de Santos com 4 bonecos já usa 287 mil dos 300 mil. Só o jogador ativo usa a malha cheia, e só na câmera próxima. |
| 2 | Santos condensado: até 25 mil triângulos (50 mil com sombra) e 16 draw calls | Hoje são 64 mil (90 mil com sombra) e 22 draw calls. |
| 3 | Validador aceitar 2 bifurcações | `validarTabuleiro` exige exatamente uma. É a única reclamação dele com este mapa. |
| 4 | Lado do dado por casa | `ladoDoDado` usa sempre a direita; em 8 casas o dado cairia em marco, trilha ou mar (coluna "Dado" da tabela). |
| 5 | Câmeras sem coordenada fixa | `camera.js` prende bonde, maré e bifurcação a pontos de Santos. Usar a tabela da seção 4. |
| 6 | Textos de evento por região | Em `textos.js` os três eventos citam Santos. |

**Desvio do `PLANO-MAPA.md`:** lá não existe São Paulo e as casas 106 e 107 são de Santos. Aqui 106 a 109 são São Paulo e 110 a 113 são Rio. Ids, 48 casas, 2 bifurcações e volta de 37 a 41 continuam iguais. Minas fica de fora. O "trem" do Centro-Oeste virou ônibus, para não repetir o trem do Sul.

## 2. Casas

Coordenadas valem para o centro da casa. Saída = próxima casa. "Dado" é o lado em que ele aparece em relação ao rumo da casa. O troféu não pode cair em 100, 105 e 140.

| Id | Região | Nome | Tipo | x | z | Saída | Dado |
|---|---|---|---|---|---|---|---|
| 100 | Santos | Largada | largada | 8 | 23 | 101 | dir. |
| 101 | Santos | Gonzaga | moeda | 11.3 | 22.3 | 102 | dir. |
| 102 | Santos | Canal 3 | item | 14.6 | 21 | 103 | dir. |
| 103 | Santos | Bonde da Orla | evento | 17.5 | 19 | 104 | dir. |
| 104 | Santos | Embaré | moeda | 19.6 | 16.2 | 105 | dir. |
| 105 | Santos | Cais | loja | 18.2 | 13 | 106 | dir. |
| 106 | São Paulo | Avenida Paulista | moeda | 15 | 11.8 | 107 | dir. |
| 107 | São Paulo | Estação do Metrô | evento | 12.2 | 9.8 | 108 | dir. |
| 108 | São Paulo | Marginal Parada | perde | 12.6 | 6.4 | 109 | dir. |
| 109 | São Paulo | Mercadão | item | 15.9 | 5.4 | 110 | dir. |
| 110 | Rio | Calçadão | moeda | 19.3 | 6 | 111 | dir. |
| 111 | Rio | Roda de Samba | duelo | 22.4 | 7.6 | 112 | dir. |
| 112 | Rio | Bondinho | evento | 25.6 | 6.6 | 113 | **esq.** |
| 113 | Rio | Mirante do Morro | moeda | 26.9 | 3.5 | 114 ou 120 | dir. |
| 114 | Nordeste | Praia dos Coqueiros | moeda | 28.3 | 0 | 115 | dir. |
| 115 | Nordeste | Feira de Artesanato | item | 30.2 | -3 | 116 | dir. |
| 116 | Nordeste | Vila dos Jangadeiros | moeda | 32 | -6.1 | 117 | dir. |
| 117 | Nordeste | Porto das Jangadas | evento | 32.4 | -9.7 | 118 | dir. |
| 118 | Nordeste | Duna Movediça | perde | 30.9 | -12.9 | 119 | dir. |
| 119 | Nordeste | Farol | moeda | 28.2 | -15.2 | 124 | dir. |
| 120 | Nordeste | Arraial | duelo | 25.4 | -0.4 | 121 | **esq.** |
| 121 | Nordeste | Sol do Meio-Dia | perde | 24.4 | -4.4 | 122 | **esq.** |
| 122 | Nordeste | Feira do Sertão | item | 24.1 | -8.4 | 123 | **esq.** |
| 123 | Nordeste | Desafio de Repente | duelo | 24.2 | -12.4 | 124 | dir. |
| 124 | Amazônia | Boca da Mata | moeda | 24.8 | -16.6 | 125 | dir. |
| 125 | Amazônia | Festa do Boi | duelo | 21 | -17.4 | 126 | dir. |
| 126 | Amazônia | Castanheira | item | 17.2 | -18 | 127 | dir. |
| 127 | Amazônia | Igarapé | moeda | 13.4 | -18.4 | 128 | dir. |
| 128 | Amazônia | Atoleiro | perde | 9.5 | -18.6 | 129 | dir. |
| 129 | Amazônia | Teatro da Mata | moeda | 5.6 | -18.5 | 130 ou 135 | dir. |
| 130 | Amazônia | Encontro das Águas | moeda | 1.6 | -19 | 131 | **esq.** |
| 131 | Amazônia | Porto do Barco | evento | -2.4 | -18.1 | 132 | dir. |
| 132 | Amazônia | Lago das Vitórias-Régias | item | -5.5 | -15.3 | 133 | dir. |
| 133 | Amazônia | Palafitas | moeda | -6.4 | -11.2 | 134 | **esq.** |
| 134 | Amazônia | Corredeira | perde | -4.8 | -7.3 | 138 | dir. |
| 135 | Amazônia | Ponte de Cordas | duelo | 4 | -15 | 136 | dir. |
| 136 | Amazônia | Cipó Solto | perde | 2.4 | -11.5 | 137 | dir. |
| 137 | Amazônia | Ninho das Araras | item | 0.8 | -8 | 138 | dir. |
| 138 | Brasília | Espelho d'Água | moeda | -1 | -4.5 | 139 | dir. |
| 139 | Brasília | Esplanada | evento | 2.7 | -3.5 | 140 | dir. |
| 140 | Brasília | Feira da Torre | loja | 5.2 | -0.6 | 141 | dir. |
| 141 | Brasília | Eixo Monumental | duelo | 4.7 | 3.1 | 142 | dir. |
| 142 | Brasília | Cerrado Florido | moeda | 2.6 | 6.4 | 143 | dir. |
| 143 | Sul | Cataratas | item | 0.4 | 9.6 | 144 | dir. |
| 144 | Sul | Geada | perde | -1.2 | 13.2 | 145 | dir. |
| 145 | Sul | Vila do Chalé | evento | -1 | 17.1 | 146 | **esq.** |
| 146 | Sul | Parreiral | moeda | 1.1 | 20.5 | 147 | **esq.** |
| 147 | Sul | Casa do Mate | item | 4.4 | 22.6 | 100 | dir. |

Voltas possíveis: 41 (litoral + rio), 39, 39 e 37 (sertão + copa). Distância entre casas vizinhas de 3,35 a 4,72. Antes de congelar, rodar `npm run sim:party`: a distribuição de tipos não foi simulada.

Contorno da ilha (x,z), curva fechada suave por estes pontos:

```
5,-33  8.5,-26.5  13,-24.5  19,-23.5  27,-21  33.5,-17  36,-11.5  35.5,-6  33,-0.5  31.5,4  30.5,8.5  27,11.5  23.5,14  23.2,18  19.5,22.5  14.5,25  11,27.5  7,31  3,34.5  -1,31  -4.5,26.5  -7.5,21.5  -7,15  -6,11.5  -9,8  -9.5,3  -11,-1.5  -19,-6  -28,-6  -34,-12  -28.5,-18  -27.5,-26  -22,-28  -17,-27  -14.5,-31.5  -11,-33.5  -9,-28.5  -2.7,-29  3,-30
```

## 3. Regras comuns

**Chão.** Um plano só, como em Santos. A cor vem de uma textura de canvas 2048×2048 desenhada na montagem, cobrindo x de −45 a 51 e z de −48 a 48; o canal alfa é a máscara de água. O shader só lê a textura e anima a água com `uTempo`. Isso evita calcular dezenas de distâncias por pixel na TV. Fora do contorno é mar (#7ee8de raso a #26bed6 fundo) com faixa de areia de .9 e espuma #ffffff de .25.
Cor de base de cada ponto: média das 3 casas mais próximas, com peso 1/d⁴, usando a cor de chão da região de cada casa. A divisa sai suave sem desenho manual. Depois, por cima: manchas, água, asfalto e trilha (largura 1,5, #fffaee com borda #e6d6b4).

Rio amazônico: faixa de 2,2 de largura, #a9743f, por (-5.5, -29) (-7.6, -23) (-10.5, -17) (-11.6, -11) (-14.5, -7) (-20, -5).

| Outras águas (#4cc3de) | centro x, z | raio x, z |
|---|---|---|
| Sob a ponte em X | 13, 2.6 | 1, 2 |
| Lagoa das dunas 1 | 28.4, -5 | 0.9, 0.6 |
| Lagoa das dunas 2 | 27.6, -10.4 | 0.8, 0.7 |
| Espelho d’água (Brasília) | -5, 2.4 | 2, 1.1 |
| Lagoa das cataratas | -5.6, 8.3 | 2, 0.7 |

**Luz.** As mesmas três luzes de `base.js`; nenhuma nova por região. Ao mudar a região em foco, interpolar em 600 ms: cor e força do sol, cores e força do hemisfério, horizonte, topo e meio do céu. Horizonte, fundo e névoa usam sempre a mesma cor. Direção do sol fixa. Vista geral usa os valores de Santos.

**Névoa.** De 95 a 210 na vista geral; de 75 a 170 na próxima.

**Sombra.** Uma, de 2048. O alvo do sol segue o foco da câmera. Quadro de ±28 na câmera próxima e ±46 na vista geral (sol 1,6 vez mais longe, `far` 150). Trocar só no corte de câmera, com `updateProjectionMatrix`.

**Fusão.** Cada região vira 1 malha fosca com cor por vértice (`criarObra`), com sombra. Nada de material por peça. Rugosidade .8, metal 0. Exceção: as duas linhas `queda` das cataratas vão para uma malha própria, animada e sem sombra.

**Repetidos.** Cada espécie é uma única `InstancedMesh` no mapa inteiro, não uma por região. A cor da instância só tinge as partes `#ffffff` do molde: gravar por vértice um atributo `tinge` (1 no branco, 0 no resto) e trocar em `color_vertex` a linha de `instanceColor` por `vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tinge);`.

**Nomes e marcas.** Marcos sem letreiro, brasão, bandeira ou logo. Os nomes próprios deste documento são de trabalho; na tela aparecem só os nomes das casas.

**Movimento.** `atualizar(tempo, dt)` só mexe em matrizes e uniforms. Com movimento reduzido ligado, tudo para na pose inicial.

### Como ler as peças

`forma medidas @x,y,z #cor opções`. Vários pontos separados por `;` repetem a forma. Posições relativas ao centro do marco. Opções: `rx ry rz` em radianos, `s=` escala x,y,z (escala, depois rotação, depois posição). As peças são texto para virar chamadas de `obra.poe`, ou para ler com um montador de poucas linhas.

Já no kit (`pecas.js`): `caixa l a p`, `macia l a p raio`, `tubo raioTopo raioBase altura lados`, `bola raio detalhe`. Estas são centradas no próprio meio, assim como `cone`. As outras novas têm a base em y = 0. Cor sem indicação na instância = branco.

Novas (acrescentar ao kit; já testadas em r188):

```js
// T = three; mergeGeometries = three/examples/jsm/utils/BufferGeometryUtils.js
const bg=(pos)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
const novas={
cone:(r,h,l)=>new T.ConeGeometry(r,h,l),meia:r=>new T.SphereGeometry(r,14,5,0,Math.PI*2,0,Math.PI/2),
prisma:(w,h,d)=>{const s=new T.Shape([[-w/2,0],[w/2,0],[0,h]].map(p=>new T.Vector2(...p)));return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}).translate(0,0,-d/2)},
abobada:(r,w,l)=>new T.CylinderGeometry(r,r,w,l,1,false,0,Math.PI).rotateZ(Math.PI/2),
arcada:(n,w,h,e)=>{const s=new T.Shape([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]].map(p=>new T.Vector2(...p))),v=w/n;for(let i=0;i<n;i++){const c=-w/2+v*(i+.5),r=v*.33,o=new T.Path();o.moveTo(c-r,.02);o.lineTo(c+r,.02);o.lineTo(c+r,h*.5);o.absarc(c,h*.5,r,0,Math.PI,false);o.lineTo(c-r,.02);s.holes.push(o)}return new T.ExtrudeGeometry(s,{depth:e,bevelEnabled:false,curveSegments:6}).translate(0,0,-e/2)},
vela:(w,h,e)=>{const s=new T.Shape();s.moveTo(0,0);s.quadraticCurveTo(w*.1,h*.55,w/2,h);s.lineTo(-w/2,h);s.quadraticCurveTo(-w*.1,h*.55,0,0);return new T.ExtrudeGeometry(s,{depth:e,bevelEnabled:false,curveSegments:5})},
costelas:(n,r,rc,h,e)=>{const g=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,p=[[r,0],[rc+.12,h*.55],[rc,h*.78],[rc+.35,h]];for(let k=0;k<3;k++)g.push(cabo(Math.cos(a)*p[k][0],p[k][1],Math.sin(a)*p[k][0],Math.cos(a)*p[k+1][0],p[k+1][1],Math.sin(a)*p[k+1][0],e))}return mergeGeometries(g)},
queda:(w,h)=>{const q=new T.PlaneGeometry(w,h,4,4).toNonIndexed();return q.translate(0,h/2,.02)},
triangulo:(h,b)=>bg([0,0,0,0,h,0,0,0,-b,0,0,0,0,0,-b,0,h,0]),triangulo2:(w,d)=>bg([0,0,-d/2,0,0,d/2,-w,.15,0,0,0,-d/2,w,.15,0,0,0,d/2]),
folhas:(n,c,l,q)=>{const p=[];for(let i=0;i<n;i++){const a=i/n*6.283,f=(t,s)=>{const w=l*Math.sin(Math.PI*(.15+.85*t))*s,x=t*c,y=.34*Math.sin(t*2.2)-q*t*t-Math.abs(w)*.5;return[x*Math.cos(a)-w*Math.sin(a),y,x*Math.sin(a)+w*Math.cos(a)]};for(let k=0;k<4;k++)for(const s of[-1,1]){const A=f(k/4,0),B=f((k+1)/4,0),D=f(k/4,s),F=f((k+1)/4,s);p.push(...(s<0?[...A,...D,...B,...D,...F,...B]:[...A,...B,...D,...D,...B,...F]))}}return bg(p)}}
function cabo(x0,y0,z0,x1,y1,z1,e){const a=new T.Vector3(x0,y0,z0),b=new T.Vector3(x1,y1,z1),d=b.clone().sub(a),g=new T.BoxGeometry(e,d.length(),e);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));return g.translate(...a.add(b).multiplyScalar(.5).toArray())}
```

`cabo x0,y0,z0,x1,y1,z1 espessura` liga dois pontos.

## 4. Eventos e câmeras

O motor não muda: os três eventos continuam `mare` (todos perdem moedas), `bonde` (quem caiu anda 3 casas) e `turistas` (quem caiu ganha moedas). Muda o nome e a cena. O evento toca na região da casa onde o jogador caiu.

| Região | Casa | mare | bonde | turistas |
|---|---|---|---|---|
| Santos | 103 | Ressaca | Bonde | Turistas |
| São Paulo | 107 | Enchente | Metrô | Turma da avenida |
| Rio | 112 | Chuva de verão | Bondinho | Foliões |
| Nordeste | 117 | Maré alta | Jangada | Romeiros |
| Amazônia | 131 | Cheia do rio | Barco | Pesquisadores |
| Brasília | 139 | Tromba-d’água | Ônibus de excursão | Romaria do cerrado |
| Sul | 145 | Geada | Trem da serra | Mochileiros |

Cena do evento, igual em todas as regiões:
- `mare`: 64 gotas ou flocos (1 `InstancedMesh` reutilizada, até 12 triângulos cada, sem sombra) caem na área por 1,6 s e a água do chão sobe pela máscara. Em Santos continua a onda da demo.
- `bonde`: a câmera mostra o veículo da região por 1,2 s e o boneco anda as 3 casas.
- `turistas`: os mesmos 64 elementos viram moedas ou confete em volta do jogador. Sem multidão modelada.

Câmera (alvo x, y, z; azimute; elevação; distância; FOV 40):

| Região | Área (mare) | Veículo (bonde) |
|---|---|---|
| São Paulo | (11, 0, 5) az 0.3 el 0.55 dist 20 | (13, 1.6, 2.6) az 0 el 0.45 dist 12 |
| Rio | (25, 1, 6) az 0.2 el 0.5 dist 22 | (33.5, 2.6, 6.5) az 0.25 el 0.35 dist 13 |
| Nordeste | (27, 0, -8) az 0.45 el 0.5 dist 20 | (39.5, 0.6, -6) az 0.7 el 0.4 dist 12 |
| Amazônia | (-4, 0, -15) az 0.35 el 0.6 dist 21 | (-9.9, 0.6, -18.6) az 0.6 el 0.45 dist 12 |
| Brasília | (-5, 0.4, 1) az 0.35 el 0.55 dist 14 | (8.9, 1.8, -4.6) az -0.35 el 0.4 dist 12 |
| Sul | (-3, 0.5, 14) az 0.5 el 0.55 dist 20 | (5.1, 0.6, 11.4) az -0.4 el 0.5 dist 10 |

Vista geral: alvo (11.5, 0, 8), elevação .7, distância 45,5. Mostra as 48 casas em 16:9.

Bifurcações: enquadrar a casa e as saídas dela até a segunda casa de cada ramo, lendo do grafo (113: 114, 115, 120, 121; 129: 130, 131, 135, 136).

## 5. São Paulo

Metrópole compacta: prédios claros, um museu vermelho suspenso e uma ponte em X cruzando a trilha de água.

**Casas.** 106 a 109, linha única subindo de Santos ao Rio. 107 (evento) fica na frente da entrada do metrô; 108 (perde) ao pé da ponte. Sem bifurcação.

**Luz e paleta**

| Sol | Hemisfério céu / chão | Horizonte e névoa | Céu topo / meio | Chão escuro / claro |
|---|---|---|---|---|
| #ffe9d0 × 2.5 | #e6eef8 / #c9b9a6 × 1.2 | #cfe0ee | #3f86cf / #8fbfe6 | #8b91a0 / #9ba1ad |

Tarde clara de garoa leve. Sombra macia, um pouco menos contraste que Santos. Chão: calçada em ondas finas #f7f2e7 sobre #5a6070; duas faixas de asfalto #4a505e com guia #fffaee; grama #6fae52 só junto das árvores.

**Marcos**

Museu Vermelho em (8.1, 8), altura 2,9, 876 triângulos

```
macia 4.9 .16 2.5 .06 @0,.08,0 #cfc8bb
macia 4.4 .95 1.6 .08 @0,1.95,0 #d8322a
caixa 4.1 .5 1.66 @0,1.95,0 #2c5570
macia .3 2.75 .3 .06 @-2,1.4,.55;2,1.4,.55;-2,1.4,-.55;2,1.4,-.55 #e23b3b
macia 4.5 .28 .3 .06 @0,2.72,.55;0,2.72,-.55 #e23b3b
```

Prédios da Avenida em (13.3, -1.5), altura 6,6, 720 triângulos

```
macia 1.2 3.4 1.2 .1 @-1.6,1.7,.2 #f3ead9
macia 1.1 4.6 1.1 .1 @-.3,2.3,-.5 #7f8fb3
macia 1.3 2.6 1.1 .1 @.9,1.3,.5 #ffb25e
macia 1 3.8 1 .1 @1.8,1.9,-.4 #b9a3e0
caixa 1.24 .16 1.24 @-1.6,.8,.2;-1.6,1.4,.2;-1.6,2,.2;-1.6,2.6,.2 #2c5570
caixa 1.14 .16 1.14 @-.3,1,-.5;-.3,1.7,-.5;-.3,2.4,-.5;-.3,3.1,-.5;-.3,3.8,-.5 #dff1fb
caixa 1.34 .16 1.14 @.9,.8,.5;.9,1.4,.5;.9,2,.5 #2c5570
caixa 1.04 .16 1.04 @1.8,1,-.4;1.8,1.7,-.4;1.8,2.4,-.4;1.8,3.1,-.4 #2c5570
tubo .1 .22 .5 6 @-.3,4.85,-.5;-.3,5.85,-.5 #e23b3b
tubo .06 .14 .5 6 @-.3,5.35,-.5;-.3,6.35,-.5 #ffffff
```

Ponte em X em (13, 2.6), altura 4,7, 204 triângulos

```
macia 6.4 .2 1 .06 @0,.95,0 #d9d4c8
caixa .28 4.9 .3 @0,2.35,.3 #f3f0e8 rz=.36
caixa .28 4.9 .3 @0,2.35,-.3 #f3f0e8 rz=-.36
cabo -.75,4.4,.3,-3,1.05,.4 .05 #ffc21f
cabo -.6,4,.3,-2.3,1.05,.4 .05 #ffc21f
cabo -.45,3.6,.3,-1.6,1.05,.4 .05 #ffc21f
cabo .75,4.4,-.3,3,1.05,-.4 .05 #ffc21f
cabo .6,4,-.3,2.3,1.05,-.4 .05 #ffc21f
cabo .45,3.6,-.3,1.6,1.05,-.4 .05 #ffc21f
```

Entrada do metrô em (9.2, 12), altura 2,0, 388 triângulos

```
macia 1.9 .2 1.3 .05 @0,.1,0 #cfc8bb
abobada .62 1.7 10 @0,.2,0 #8fd3ea
abobada .68 .12 10 @-.85,.2,0;0,.2,0;.85,.2,0 #7a4fd0
caixa .12 1.6 .12 @1.2,.8,.5 #40475a
macia .6 .5 .14 .05 @1.2,1.7,.5 #7a4fd0
```

**Veículo do evento** (`visible = false` fora dele)

Metrô sobre a ponte em (13, 1.07, 2.6), 396 triângulos: x de 11 a 15 em 1,2 s; passa entre as pernas da torre (vão de .3, vagão de .24)

```
macia .95 .42 .22 .06 @-1,.23,0;0,.23,0;1,.23,0 #f4f6fb
caixa .8 .14 .24 @-1,.28,0;0,.28,0;1,.28,0 #2c5570
caixa .96 .05 .24 @-1,.1,0;0,.1,0;1,.1,0 #7a4fd0
```

**Repetidos** (x, z; com três números é x, y, z)

| Espécie | Qtd. | Escala | Cor da instância e posições |
|---|---|---|---|
| Árvore redonda | 7 | 0.7 | #4fb53f: (8.1, 6.3) (8.9, 5.5) (7.2, 4.4)<br>#58bd45: (9, 4.3) (6.4, 6.1)<br>#ff8fc0: (11.5, 13.7) (11.8, 12.4) |
| Arbusto florido | 5 | 0.7 | #ff8fc0: (6, 10.7) (7.5, 11.6) (7.1, 12.4) (11.3, 11.6) (7.9, 10.9) |

**Animação**

- Metrô: cruza a ponte só no evento `bonde`.
- Água sob a ponte: a máscara de água do chão já anima.
- Janelas: sem piscar (evita ruído na TV).

**Custo.** Marcos 2.188 triângulos, móveis 0, repetidos 2.948 (sem contar sombra). Draw calls: marcos 2 com sombra; os repetidos são do mapa todo.

## 6. Rio

Dois morros com cabo no mar, arcos brancos com bondinho e a estátua de braços abertos no alto.

**Casas.** 110 a 113. 113 (Mirante do Morro) é a **bifurcação 1**: 114 = litoral (6 casas, mais longa), 120 = sertão (4 casas, 2 duelos e 1 perde). As duas saídas partem de frente para a câmera, sem marco no meio.

**Luz e paleta**

| Sol | Hemisfério céu / chão | Horizonte e névoa | Céu topo / meio | Chão escuro / claro |
|---|---|---|---|---|
| #ffe2ad × 2.95 | #e2f3ff / #d8b48c × 1.15 | #bfe8f4 | #1f86dc / #67c4f2 | #52a03c / #62b044 |

Fim de tarde dourado, o sol mais quente do mapa. Chão: calçadão em ondas #fffaf0/#444c5c ao longo de 110 a 112; areia #f6d696 na borda leste.

**Marcos**

Morro do Redentor em (18.7, 0.6), altura 6,3, 440 triângulos

```
tubo 1.2 2.4 2.2 10 @0,1.1,0 #3f9d38
tubo .45 1.3 1.6 9 @0,2.95,0 #4fb53f
tubo .3 .55 .7 8 @0,4,0 #8b8f8a
macia .42 .4 .42 .05 @0,4.5,0 #d9d4c8
tubo .15 .3 1.35 9 @0,5.35,0 #eef0ea
macia 1.75 .2 .24 .07 @0,5.72,0 #eef0ea
bola .17 1 @0,6.16,0 #eef0ea
```

Arcos do Bonde em (22.9, 3.9), altura 2,1, 644 triângulos

```
arcada 5 3.7 1.1 .4 @0,0,0 #fffaf0
arcada 5 3.7 .9 .4 @0,1.1,0 #fffaf0
caixa 3.8 .12 .55 @0,2.06,0 #e8dcc4
```

Morro do Bondinho (menor) em (30, 7.6), altura 2,2, 274 triângulos

```
tubo .9 1.4 1.5 10 @0,.75,0 #6f8f5a
meia .9 @0,1.5,0 #4fb53f s=1,.5,1
macia .8 .3 .6 .06 @0,2,0 #fff3d9
```

Morro do Bondinho (maior, no mar) em (37, 5.4), altura 4,5, 442 triângulos

```
tubo 1.35 1.9 2.6 12 @0,1,0 #8d8478
meia 1.35 @0,2.3,0 #9a9184 s=1,1.5,1
bola .75 1 @-1.5,.1,.7;1.4,.1,.8 #4fb53f s=1.2,.7,1
macia .7 .3 .6 .06 @0,4.35,0 #fff3d9
```

Cabo do bondinho em (30, 7.6), altura 4,5, 12 triângulos

```
cabo 0,2.2,0,7,4.5,-2.2 .05 #40475a
```

**Peças móveis** (malha própria cada uma)

Cabine do bondinho em (33.5, 3.1, 6.5), 132 triângulos

```
macia .8 .5 .5 .12 @0,-.35,0 #ffc21f
caixa .7 .22 .52 @0,-.3,0 #2c5570
caixa .05 .3 .05 @0,.05,0 #40475a
```

Bondinho amarelo dos Arcos em (22.9, 2.12, 3.9), 228 triângulos

```
macia 1.3 .4 .45 .08 @0,.3,0 #ffc21f
caixa 1.2 .22 .47 @0,.52,0 #2c5570
macia 1.4 .1 .55 .04 @0,.7,0 #ffc21f
```

**Repetidos** (x, z; com três números é x, y, z)

| Espécie | Qtd. | Escala | Cor da instância e posições |
|---|---|---|---|
| Coqueiro | 6 | 0.85 | (25.3, 10.7) (27.1, 10.1) (27, 8.8) (21.1, 13.8) (24.8, 11.9) (20.5, 11) |
| Árvore de copa larga | 4 | 0.6 | (21.5, -2.4) (21.9, -1.1) (21.7, 1.6) (21.5, 2.7) |
| Arbusto florido | 5 | 0.8 | #ffd23f: (28.4, 5.6) (24.9, 9) (28.3, 7.1) (23.4, 3.3) (21.6, 9.6) |
| Ave | 3 | 1 | (33, 6, 9) (34.2, 6.3, 8) (35, 6.1, 10) |

**Animação**

- Cabine: posição = mistura de (30, 2.2, 7.6) a (37, 4.5, 5.4) com t entre .1 e .9, −.25 em y; 14 s por trecho, seno suave; balanço rz ±.04.
- Bondinho dos arcos: x = 22.9 ± 1.1, 9 s por ida.
- 3 aves em círculo de raio 1,5.

**Custo.** Marcos 1.812 triângulos, móveis 360, repetidos 3.278 (sem contar sombra). Draw calls: marcos 2 com sombra, móveis 4; os repetidos são do mapa todo.

## 7. Nordeste

Dois caminhos: litoral claro de dunas e jangadas à direita, sertão de barro com casario e mandacaru à esquerda.

**Casas.** Litoral 114 a 119 (trilha contorna a costa; 117 é o evento, em frente às jangadas). Sertão 120 a 123 (mais curto e mais arriscado). As duas se juntam em 124.

**Luz e paleta**

| Sol | Hemisfério céu / chão | Horizonte e névoa | Céu topo / meio | Chão escuro / claro |
|---|---|---|---|---|
| #fff0c4 × 3.05 | #eaf7ff / #e6bd8a × 1.2 | #c6eef4 | #148fe0 / #62ccf0 | #f0d08e / #fbe4b2 |

Sol forte e alto, cores mais saturadas. Chão: litoral: areia #f6d696/#fce2ac, lagoas #4cc3de. Sertão: barro #d98a4e/#e59c60 com rachadura larga #c0713a; a divisa segue a crista entre as duas trilhas.

**Marcos**

Igreja Barroca em (18.7, -9.6), altura 3,1, 660 triângulos

```
macia 2 1.9 2.4 .08 @0,.95,0 #fff6e4
prisma 2.1 .7 2.4 @0,1.9,0 #d9683c
macia .7 2.6 .7 .06 @-1.05,1.3,1.1;1.05,1.3,1.1 #fff6e4
meia .38 @-1.05,2.6,1.1;1.05,2.6,1.1 #2f8fc4 s=1,1.3,1
caixa .74 .12 .74 @-1.05,1.9,1.1;1.05,1.9,1.1 #ffc21f
caixa .6 1 .1 @0,.5,1.22 #2b7a5b
tubo .24 .24 .1 10 @0,1.6,1.22 #2f8fc4 rx=1.5708
```

Casario Colorido em (17.8, -5.4), altura 2,3, 700 triângulos

```
macia .95 1.6 1.2 .05 @-2,.8,0 #ff7fb0
macia .95 1.9 1.2 .05 @-1,.95,0 #ffd23f
macia .95 1.5 1.2 .05 @0,.75,0 #38b6e0
macia .95 1.8 1.2 .05 @1,.9,0 #ff8a3d
macia .95 1.6 1.2 .05 @2,.8,0 #2bb673
prisma 1.24 .4 .98 @-2,1.6,0;-1,1.9,0;0,1.5,0;1,1.8,0;2,1.6,0 #c9582f ry=1.5708
caixa .26 .65 .06 @-2.2,.33,.61;-1.2,.33,.61;-.2,.33,.61;.8,.33,.61;1.8,.33,.61 #ffffff
caixa .24 .32 .06 @-1.78,1.1,.61;-.78,1.25,.61;.22,1.05,.61;1.22,1.2,.61;2.22,1.1,.61 #ffffff
```

Torre do Elevador em (14.9, -8.6), altura 4,6, 444 triângulos

```
macia .8 4.4 .9 .08 @0,2.2,0 #f6e3bf
caixa .3 3.8 .94 @0,2.1,0 #d9b98a
macia 1.05 .3 1.1 .06 @0,4.45,0 #fff6e4
macia 1.7 .35 .55 .06 @1.1,3.7,0 #f6e3bf
macia .5 3.5 .6 .06 @1.75,1.75,0 #f6e3bf
```

Dunas em (28.2, -7.6), altura 0,7, 540 triângulos

```
bola 1.3 2 @-.5,0,-.6 #f7e6bd s=1,.55,1.3
bola 1.05 2 @.5,0,.9 #fbeecb s=1,.5,1.2
bola 1 2 @.5,0,-2.1 #f3dcab s=1.1,.5,1
```

Farol Listrado em (37, -15.8), altura 4,1, 376 triângulos

```
bola 1.1 1 @0,-.35,0 #8d8478 s=1.3,.5,1.2
tubo .42 .5 .8 12 @0,.4,0;0,2,0 #ffffff
tubo .36 .42 .8 12 @0,1.2,0;0,2.8,0 #e23b3b
tubo .5 .5 .1 12 @0,3.25,0 #40475a
tubo .26 .26 .45 8 @0,3.5,0 #fff6c9
cone .4 .35 12 @0,3.9,0 #e23b3b
```

**Peças móveis** (malha própria cada uma)

Luz do farol em (37, 3.5, -15.8), 16 triângulos

```
cone .5 3 8 @0,0,1.7 #fff6c9 rx=-1.5708
```

**Repetidos** (x, z; com três números é x, y, z)

| Espécie | Qtd. | Escala | Cor da instância e posições |
|---|---|---|---|
| Coqueiro | 6 | 1 | (34.6, -7.9) (30.9, -16.3) (33.7, -13.1) (31.4, -0.3) (33.8, -4.6) (32.9, -3.1) |
| Coqueiro | 3 | 0.6 | (27.2, -2.7) (28.7, -11.4) (26.5, -13.5) |
| Mandacaru | 9 | 0.9 | (21.4, -11) (19.8, -12.1) (17.9, -12.9) (19.9, -14.5) (18.1, -15.3) (16.8, -14.3) (21.5, -6.4) (16.5, -11.4) (21.9, -14.9) |
| Jangada | 5 | 1 | #ffffff: (38, -3) (42, -1.5)<br>#ff8a3d: (40.5, -6.5) (41.5, -12)<br>#ffd23f: (38.8, -10) |
| Ave | 2 | 1 | (36, 6, -6) (37.2, 6.3, -7) |

**Animação**

- Jangadas: y ±.06, rz ±.05, fase por índice.
- Luz do farol: gira em y, 6 s por volta, material básico aditivo com opacidade .35, sem sombra.
- Coqueiros com o mesmo balanço de Santos.
- 2 aves em círculo.

**Custo.** Marcos 2.720 triângulos, móveis 16, repetidos 4.672 (sem contar sombra). Draw calls: marcos 2 com sombra, móveis 1; os repetidos são do mapa todo.

## 8. Amazônia

Massa de copas redondas, rio barrento largo, uma samaúma gigante e um teatro cor-de-rosa com cúpula de mosaico.

**Casas.** 124 a 129 em linha pela borda norte. 129 (Teatro da Mata) é a **bifurcação 2**: 130 = rio (5 casas, com evento e item), 135 = copa (3 casas: duelo, perde, item). Juntam-se em 138.

**Luz e paleta**

| Sol | Hemisfério céu / chão | Horizonte e névoa | Céu topo / meio | Chão escuro / claro |
|---|---|---|---|---|
| #fff2c8 × 2.45 | #d6f2dc / #5f8a4c × 1.35 | #c4e6d8 | #2f97c4 / #86cdd0 | #2f8a3a / #3f9d42 |

Hemisfério esverdeado e névoa úmida; as sombras ficam verdes, não pretas. Chão: rio #a9743f com beira #c98f55; manchas de folha #58b84a; trilha de tábuas #b98352 entre 130 e 134.

**Marcos**

Teatro da Mata em (3.2, -24.6), altura 3,8, 842 triângulos

```
macia 5 .3 3.4 .06 @0,.15,0 #e8dcc4
macia 4.2 1.7 2.4 .08 @0,1.15,-.2 #e79a8c
tubo .11 .13 1.4 8 @-1.5,1,1.25;-.9,1,1.25;-.3,1,1.25;.3,1,1.25;.9,1,1.25;1.5,1,1.25 #fffaf0
macia 3.5 .25 .8 .05 @0,1.82,1.1 #fffaf0
prisma 3.5 .6 .7 @0,1.94,1.1 #e79a8c
tubo .95 .95 .5 14 @0,2.25,-.4 #fffaf0
meia .95 @0,2.5,-.4 #2b9e6b s=1,1.15,1
tubo .97 .97 .1 14 @0,2.55,-.4 #ffc21f
bola .14 1 @0,3.7,-.4 #ffc21f
```

Samaúma Gigante em (-12.5, -21), altura 6,3, 900 triângulos

```
tubo .4 .85 4.6 9 @0,2.3,0 #9a7650
macia .2 1.3 1.5 .05 @0,.6,.9 #8a6642
macia .2 1.3 1.5 .05 @.8,.6,-.4 #8a6642 ry=2.1
macia .2 1.3 1.5 .05 @-.8,.6,-.4 #8a6642 ry=-2.1
bola 1.7 2 @0,5.3,0 #3f9d38 s=1.2,.6,1.2
bola 1.2 2 @1.6,4.8,.5;-1.6,4.9,.3 #4fb53f s=1.1,.65,1.1
```

Palafitas em (-10.2, -13.6), altura 2,3, 816 triângulos

```
caixa .1 1 .1 @-.6,.3,-2.5;.6,.3,-2.5;-.6,.3,-1.5;.6,.3,-1.5;-.6,.3,-.5;.6,.3,-.5;-.6,.3,.5;.6,.3,.5;-.6,.3,1.5;.6,.3,1.5;-.6,.3,2.5;.6,.3,2.5 #8a5a36
macia 1.5 .14 1.6 .04 @0,.85,-2;0,.85,0;0,.85,2 #a8713f
macia 1.1 .85 1.1 .05 @0,1.35,-2 #38b6e0
macia 1.1 .85 1.1 .05 @0,1.35,0 #ffd23f
macia 1.1 .85 1.1 .05 @0,1.35,2 #ff7fb0
prisma 1.5 .5 1.3 @0,1.77,-2;0,1.77,0;0,1.77,2 #a5543a
```

Mirante da Copa em (7.9, -10.3), altura 4,6, 348 triângulos

```
tubo .1 .13 2.6 6 @-.6,1.3,-.6;.6,1.3,-.6;-.6,1.3,.6;.6,1.3,.6 #8a5a36
macia 1.7 .16 1.7 .05 @0,2.6,0 #a8713f
caixa 1.7 .08 .08 @0,3.1,.8;0,3.1,-.8 #8a5a36
caixa .08 .08 1.7 @.8,3.1,0;-.8,3.1,0 #8a5a36
cone 1.4 .9 8 @0,4.1,0 #d9a94e
tubo .06 .06 1.2 5 @-.7,3.2,-.7;.7,3.2,-.7;-.7,3.2,.7;.7,3.2,.7 #8a5a36
```

**Peças móveis** (malha própria cada uma)

Barco de redes em (-9.9, 0.05, -18.6), 552 triângulos

```
macia 1.1 .45 3 .15 @0,.2,0 #ffffff
caixa 1.12 .1 2.8 @0,.3,0 #2b9e6b
macia .95 .5 2.1 .05 @0,.7,-.1 #fff3d9
macia 1.1 .08 2.4 .03 @0,1,-.1 #e23b3b
macia .8 .4 1.5 .05 @0,1.25,-.2 #fff3d9
macia 1 .08 1.8 .03 @0,1.5,-.2 #e23b3b
```

**Repetidos** (x, z; com três números é x, y, z)

| Espécie | Qtd. | Escala | Cor da instância e posições |
|---|---|---|---|
| Árvore de copa larga | 26 | 1.15 | (7.3, -23.3) (0, -22) (10, -23.6) (2.3, -27.9) (-0.8, -24.4) (11.4, -21.8) (0.4, -27.3) (-3, -25.4) (-4.7, -23.8) (6.6, -26.8) (-8.9, -26.1) (14.8, -23.2) (5.8, -29.4) (7.6, -25.1) (12.2, -23.8) (-3, -27.2) (-2.6, -22) (7.8, -21.3) (4.9, -27.7) (18.8, -22.3) (-10, -28.2) (15.3, -21.4) (-1.3, -28) (-5.5, -22) (16.7, -22.6) (4, -29.2) |
| Árvore de copa larga | 34 | 1.3 | (-16.5, -8.4) (-26.1, -23) (-25.3, -19.6) (-17, -12.5) (-30.6, -13.6) (-18.6, -15.1) (-23.4, -11) (-21.1, -24.4) (-22.8, -15.6) (-25.7, -16.2) (-28, -14.6) (-19.4, -7.4) (-19.2, -20.4) (-17, -10.4) (-23.8, -7.8) (-26.4, -8.7) (-26.2, -11.8) (-18.1, -25.6) (-20.1, -10.4) (-21.4, -17.7) (-14.3, -10.7) (-18, -18.1) (-28.7, -11.6) (-19.7, -12.7) (-16.3, -21.1) (-24.3, -24.2) (-13.8, -25.7) (-21.4, -20.9) (-22.3, -26) (-27.5, -17.4) (-15, -14.7) (-18.7, -23.7) (-13.5, -13.2) (-27.2, -20.8) |
| Árvore de copa larga | 5 | 0.9 | (10.6, -13.8) (7.6, -14.8) (8.4, -12.7) (5.8, -13.1) (11.4, -15.7) |
| Arbusto florido | 8 | 0.9 | #ff7a4d: (5.9, -11.6) (3.2, -26.8) (-2.2, -14.4) (-1.4, -26.7) (0.6, -14.7) (6, -9.9) (-8.6, -14.3) (-4.9, -18.8) |
| Ave | 4 | 1.3 | #e23b3b: (-6, 6, -16) (6, 6.5, -19)<br>#1f7fe0: (-7.2, 6.4, -17)<br>#ffc21f: (-4.8, 6.3, -17.2) |
| Vitória-régia | 7 | 1 | (-6.2, -26.5) (-7, -24) (-7.9, -23.3) (-8.6, -20.4) (-11.6, -10) (-13.6, -8.2) (-16, -6.4) |

**Animação**

- Barco: desliza ±1,2 ao longo do eixo do rio, ry ≈ −.45, y ±.04, 16 s.
- Vitórias-régias: y ±.02.
- Copas: mola lenta, amplitude metade da dos coqueiros.
- 4 aves (vermelha, azul, amarela, vermelha) em círculo sobre o mirante e a mata.

**Custo.** Marcos 2.906 triângulos, móveis 552, repetidos 19.484 (sem contar sombra). Draw calls: marcos 2 com sombra, móveis 2; os repetidos são do mapa todo.

## 9. Brasília

Monumentos brancos e curvos sobre terra vermelha, com muito espaço vazio em volta e ipês coloridos.

**Casas.** 138 a 142, linha única que recebe rio e copa. 139 é o evento, 140 a loja (Feira da Torre). A região fica no centro da ilha e é vista de quase toda câmera: manter baixa.

**Luz e paleta**

| Sol | Hemisfério céu / chão | Horizonte e névoa | Céu topo / meio | Chão escuro / claro |
|---|---|---|---|---|
| #fff6e6 × 3 | #f0f8ff / #dc9468 × 1.15 | #d4ecf8 | #1c74d4 / #5cb4f0 | #cf7446 / #dc8656 |

Céu seco e limpo; o rebatimento avermelhado do chão aparece na base dos prédios brancos. Chão: gramado #7fb552 em volta das cúpulas; eixo de asfalto #4a505e com guia #fffaee; espelho d’água #4cc3de.

**Marcos**

Palácio das Cúpulas em (8.9, -4.6), altura 4,4, 450 triângulos

```
macia 5 .45 1.9 .06 @0,.65,0 #fdfdf8
caixa 4.6 .5 1.5 @0,.25,0 #2c5570
caixa .42 4 .95 @-.32,2.4,-.5;.32,2.4,-.5 #fdfdf8
caixa .3 3.7 .99 @-.32,2.4,-.5;.32,2.4,-.5 #5b8fae
caixa .4 .22 .5 @0,2.6,-.5 #fdfdf8
meia .72 @-1.55,.87,.1 #fdfdf8 s=1,.62,1
tubo 1 .45 .5 18 @1.55,1.12,.1 #fdfdf8
tubo .88 .88 .03 18 @1.55,1.37,.1 #d5dde0
```

Catedral das Colunas em (12.6, -9.2), altura 2,5, 776 triângulos

```
tubo 1.75 1.75 .12 20 @0,.06,0 #e8e4da
tubo .35 1.25 1.6 16 @0,.9,0 #6fc0e6
costelas 16 1.5 .38 2.4 .11 @0,.1,0 #fdfdf8
tubo .42 .42 .08 14 @0,1.85,0 #fdfdf8
```

Palácio da Alvorada em (-5, -1.4), altura 1,1, 428 triângulos

```
macia 3.7 .14 1.7 .05 @0,.07,0 #e8e4da
caixa 3 .8 1 @0,.55,0 #3f7f9e
macia 3.6 .14 1.5 .05 @0,1.02,0 #fdfdf8
vela .7 .92 .1 @-1.4,.07,.72;-.7,.07,.72;0,.07,.72;.7,.07,.72;1.4,.07,.72 #fdfdf8
```

**Veículo do evento** (`visible = false` fora dele)

Ônibus de excursão em (9, 0.05, -3), 196 triângulos: x de 7,2 a 10,8 em 1,2 s, na frente do palácio

```
macia 1.5 .55 .5 .1 @0,.4,0 #38b6e0
caixa 1.25 .2 .52 @0,.5,0 #2c5570
caixa 1.4 .06 .52 @0,.24,0 #ffc21f
tubo .13 .13 .54 8 @-.48,.13,0;.48,.13,0 #30343d rx=1.5708
```

**Repetidos** (x, z; com três números é x, y, z)

| Espécie | Qtd. | Escala | Cor da instância e posições |
|---|---|---|---|
| Árvore redonda | 9 | 0.9 | #ffc21f: (-7.8, 0.3) (-7.5, 1.9) (-2.5, 1.7)<br>#ffd23f: (-8.4, -3.5) (-5.7, 4.6) (-8.7, -1.5)<br>#e07ad0: (-8.3, 3.6) (-4.2, 4.5) (-4.4, -3.3) |
| Árvore redonda | 6 | 0.75 | #ffc21f: (10.2, -8.4) (10.1, -6.4)<br>#e07ad0: (5.9, -6.2) (8.2, 0.8)<br>#58bd45: (5.8, -5) (13.4, -3.1) |
| Capivara | 5 | 0.8 | (-7.6, 1.6) (-7.2, 3.2) (-3.4, 3.9) (-5.4, 4.2) (-2.6, 1.9) |
| Ave | 2 | 1.1 | #1f7fe0: (-4, 5.5, 1) (-5.2, 5.8, 0.4) |

**Animação**

- Ônibus: cruza a frente do palácio só no evento `bonde`.
- Capivaras: leve aceno de escala y ±2 %, uma por vez.
- Espelho d’água: máscara de água do chão.
- 2 aves em círculo.

**Custo.** Marcos 1.654 triângulos, móveis 0, repetidos 5.324 (sem contar sombra). Draw calls: marcos 2 com sombra; os repetidos são do mapa todo.

## 10. Sul

Frio de serra: chalé de madeira aparente, araucárias em taça, cataratas e o trem.

**Casas.** 143 a 147, linha única que volta à largada. 145 é o evento, na frente do trem; 147 liga em 100 e fecha a volta.

**Luz e paleta**

| Sol | Hemisfério céu / chão | Horizonte e névoa | Céu topo / meio | Chão escuro / claro |
|---|---|---|---|---|
| #fff0dc × 2.45 | #dceafc / #a9b7a0 × 1.25 | #d2e2f0 | #4a90d2 / #9ac6ea | #6aa84e / #7cb85c |

Manhã fria: hemisfério azulado, sol baixo em intensidade, não em ângulo. Chão: geada #eaf4fb em manchas ao redor de 144; trilho #6b5a4e em z 11.4, x de 2 a 8; lagoa das cataratas #4cc3de.

**Marcos**

Chalé Enxaimel em (-4.7, 18.6), altura 3,8, 448 triângulos

```
macia 2.2 1.5 1.8 .06 @0,.75,0 #fff3d9
prisma 2.6 1.3 2.1 @0,1.5,0 #a5432f
caixa .1 1.5 .06 @-1.02,.75,.92;-.35,.75,.92;.35,.75,.92;1.02,.75,.92 #5b3a26
caixa 2.2 .1 .06 @0,.05,.92;0,.8,.92;0,1.47,.92 #5b3a26
caixa .08 .95 .06 @-.68,.42,.93 #5b3a26 rz=.75
caixa .08 .95 .06 @.68,.42,.93 #5b3a26 rz=-.75
macia .8 2.6 .8 .05 @-1.3,1.3,-.5 #fff3d9
cone .72 1.2 4 @-1.3,3.2,-.5 #a5432f ry=.7854
macia .5 .1 .2 .03 @0,.72,1.02 #ff5a8a
```

Cataratas em (-5.6, 6.6), altura 2,0, 744 triângulos

```
macia 4.6 1.9 1.3 .15 @0,.95,-.7 #7d6a55
macia 1.3 1.5 1.5 .15 @-1.8,.75,.4;1.8,.75,.4 #8a765f
macia 4.6 .2 1.2 .08 @0,1.95,-.75 #4fb53f
macia 1.3 .2 1.3 .08 @-1.8,1.55,.45;1.8,1.55,.45 #4fb53f
queda 2 1.95 @0,0,0 #dff6ff
queda .8 1.55 @-1.8,0,1.18;1.8,0,1.18 #dff6ff
```

Parreiral em (-2.6, 24.6), altura 0,9, 600 triângulos

```
caixa 3.4 .06 .06 @0,.75,-1.1;0,.75,0;0,.75,1.1 #8a5a36
macia 3.2 .5 .4 .12 @0,.6,-1.1;0,.6,0;0,.6,1.1 #58a83a
bola .13 0 @-1.2,.4,.24;-.4,.4,.24;.4,.4,.24;1.2,.4,.24;-1.2,.4,1.34;-.4,.4,1.34;.4,.4,1.34;1.2,.4,1.34;-1.2,.4,-.86;-.4,.4,-.86;.4,.4,-.86;1.2,.4,-.86 #7a3fa8
```

**Peças móveis** (malha própria cada uma)

Trem da serra em (5.1, 0.1, 11.4), 568 triângulos

```
macia .9 .55 .6 .08 @1.1,.45,0 #2b7a5b
tubo .09 .12 .35 7 @1.35,.85,0 #30343d
macia 1.1 .5 .6 .06 @-.05,.45,0;-1.3,.45,0 #a5432f
macia 1.15 .08 .7 .03 @-.05,.75,0;-1.3,.75,0 #fff3d9
```

**Repetidos** (x, z; com três números é x, y, z)

| Espécie | Qtd. | Escala | Cor da instância e posições |
|---|---|---|---|
| Araucária | 10 | 0.85 | (-3.2, 12.3) (-5.6, 15.4) (-4.1, 15.2) (-5.2, 12.1) (-5.7, 14.1) (-0.1, 27.5) (0.3, 28.8) (0.5, 30.5) (0.1, 26.1) (-1, 28.9) |
| Arbusto florido | 12 | 0.9 | #7fa2ff: (-2.9, 26.8) (-2.7, 19.8) (-2, 21.4) (2.4, 13.3)<br>#a98bff: (-3.9, 20.5) (-4.7, 20.1) (-1.6, 22.4) (1.4, 26.3)<br>#ffffff: (1.8, 27.8) (-3.2, 15.9) (-1.5, 26.7) (-2.7, 22.9) |

**Animação**

- Cataratas: faixas claras descendo no shader (uTempo), 1 malha própria sem sombra.
- Trem: x = 5.1 ± .9 no trilho reto, 10 s por ida, para 1 s em cada ponta.
- Fumaça do trem: nenhuma (transparência custa na TV).

**Custo.** Marcos 1.792 triângulos, móveis 568, repetidos 4.000 (sem contar sombra). Draw calls: marcos 2 com sombra, móveis 2, cataratas 1; os repetidos são do mapa todo.

## 11. Espécies repetidas

Giro em y livre por instância; variar a escala em até ±8 %. As jangadas usam ry .5.

Coqueiro: 176 triângulos, 23 no mapa

```
tubo .1 .2 3 6 @0,1.5,0 #a8713f
folhas 7 1.6 .36 .8 @0,2.95,0 #4dbb40
bola .15 0 @.15,2.8,.05;-.12,2.8,.12 #6d4225
```

Árvore de copa larga: 264 triângulos, 69 no mapa

```
tubo .12 .2 1.5 6 @0,.75,0 #8a5a36
bola .85 1 @0,2,0 #3f9d38 s=1.1,.75,1.1
bola .6 1 @.55,1.6,.2;-.55,1.65,-.1 #4fb53f s=1,.8,1
```

Árvore redonda: 264 triângulos, 22 no mapa

```
tubo .1 .16 .9 6 @0,.45,0 #8a5a36
bola .65 1 @0,1.35,0 #ffffff
bola .42 1 @.45,1.1,.15;-.42,1.12,.1 #ffffff
```

Araucária: 136 triângulos, 10 no mapa

```
tubo .11 .2 3 6 @0,1.5,0 #7a5a4c
tubo 1.25 .25 .3 10 @0,2.75,0 #2f6b3a
tubo .95 .2 .28 10 @0,3.1,0 #3a7d45
tubo .55 .1 .25 8 @0,3.4,0 #2f6b3a
```

Mandacaru: 266 triângulos, 9 no mapa

```
tubo .17 .2 1.6 7 @0,.8,0 #3f8f4f
meia .17 @0,1.6,0 #3f8f4f
tubo .11 .12 .7 6 @.42,1.15,0;-.4,.95,0 #4aa05b
caixa .4 .18 .18 @.25,.85,0;-.24,.65,0 #4aa05b
bola .1 0 @0,1.8,0;.42,1.55,0 #ff5a8a
```

Arbusto florido: 220 triângulos, 30 no mapa

```
bola .42 1 @0,.28,0 #3f9f3b
bola .3 1 @.38,.2,.04 #52b544
bola .1 0 @.1,.62,.2;-.25,.5,.25;.42,.45,.2 #ffffff
```

Jangada: 130 triângulos, 5 no mapa

```
macia .9 .16 2.6 .06 @0,.1,0 #c99a63
tubo .04 .05 2.5 5 @0,1.35,.5 #8a5a36
triangulo 2.3 1.9 @0,.35,.5 #ffffff
```

Capivara: 264 triângulos, 5 no mapa

```
macia .38 .4 .8 .14 @0,.38,0 #9a6b42
macia .3 .3 .36 .1 @0,.62,.48 #a87a4e
caixa .09 .2 .09 @-.12,.1,.25;.12,.1,.25;-.12,.1,-.25;.12,.1,-.25 #6d4225
```

Ave: 22 triângulos, 11 no mapa, sem sombra

```
bola .13 0 @0,0,0 #ffffff s=.8,.7,2
triangulo2 .9 .3 @0,.03,0 #ffffff
```

Vitória-régia: 68 triângulos, 7 no mapa, sem sombra

```
tubo .55 .48 .1 12 @0,.02,0 #58b84a
bola .12 0 @.15,.12,0 #ff9ccb
```

## 12. Santos dentro do mapa

Mesmo desenho da demo, nas casas 100 a 105. O que muda para caber:

- Coqueiros passam para a espécie única do mapa: escala 0.7 em (2.6, 30.1) (4.8, 30.6) (3.4, 32.5) (2.5, 31.8); escala 0.85 em (23.6, 12.6) (21.8, 17.6) (21.7, 12.4) (20.4, 12.3).
- Estádio em volume simples, sem escudo nem nome, em (7.6, 15.6):

```
tubo 2.9 2.7 1.3 18 @0,.65,0 #fffdf6
tubo 2.3 2.3 .1 18 @0,1.32,0 #54c545
```

- Bonde, barco, prédios tortos, canal e guarda-sóis: manter as malhas da demo e reposicionar em volta das casas 101 a 105, até o teto do item 2 da seção 1. Este documento não dá posição para eles; conferir contra as trilhas e as câmeras.

## 13. Orçamento do mapa inteiro

Contado como o teste `tabuleiro3d.test.js`: malha com sombra vale duas vezes.

| Parte | Triângulos | Draw calls | Base |
|---|---|---|---|
| Marcos das 6 regiões | 26.144 | 12 | triângulos medidos na geometria |
| Repetidos (191 instâncias, 10 espécies) | 81.510 | 18 | triângulos medidos na geometria |
| Móveis | 2.976 | 9 | triângulos medidos na geometria |
| Efeito de evento, veículo do evento e cataratas animadas | 1.560 | 4 | teto |
| Casas, ícones, taça, céu, chão e interface | 32.000 | 31 | estimado a partir da demo (25,5 mil com menos casas) |
| Santos condensado | 50.000 | 16 | teto a cumprir |
| 4 bonecos simplificados | 32.000 | 8 | teto a cumprir |
| **Vista geral** | **226.190** | **98** | |
| Câmera próxima (ativo em malha cheia, 3 simplificados) | 261.690 | 98 | |
| **Câmera próxima com o dado** | **272.202** | **104** | pior caso; limite 300.000 e 150 |

Se passar: 1) tirar a sombra dos arbustos; 2) cortar a mata de 65 para 45; 3) esconder com `visible = false` as regiões fora da câmera próxima. Metas: 60 fps no PC, 30 na TV, montagem em até 2 s. Nenhuma foi medida ainda com este mapa.

**O orçamento só fecha com os dois pré-requisitos** (bonecos simplificados e Santos condensado). Sem nenhum deles, a câmera geral vai a cerca de 408 mil triângulos (Santos +40 mil, bonecos +142 mil); só com os bonecos simplificados, o pior caso vai a cerca de 312 mil.

## 14. O que foi conferido

Num protótipo de geometria fora do projeto, com o kit e as câmeras reais da demo:

- nenhuma trilha cruza outra e nenhum marco fica a menos de 1,6 de uma trilha;
- nenhum marco ou planta tapa boneco ou casa nas câmeras geral, de acompanhar, de frente, de trás e de pulo;
- marcos não se atravessam (só o cabo encosta no morro maior, de propósito);
- o dado cabe no lado indicado; nas casas 108, 116, 122 e 143 a folga fica até 9 cm abaixo da desejada.

**Falta conferir na implementação:** aparência com luz e sombra reais, cores do chão, desempenho, Santos condensado e equilíbrio das casas. Os valores de luz são ponto de partida.

**Veículos de evento de São Paulo e Brasília:** o ônibus fica livre na câmera de evento; o metrô passa sem encostar na torre nem no morro e fica de 76% a 93% visível, com a ponte na frente do resto.

**Estilizado, não réplica:** fachada rosa do teatro, casario, igreja, chalé e palafitas são tipos genéricos. Proporções reais usadas como base: vão do museu de São Paulo (74 m), torre em X da ponte (138 m), arcos do Rio (17,6 m de altura, dupla fileira), morros do bondinho (cerca de 220 e 396 m), torres gêmeas com cúpula virada para baixo e outra para cima em Brasília, araucária em taça. As alturas foram achatadas para não tapar a trilha.
