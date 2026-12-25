# Direção de arte e técnica — Party Brasil (24/12/2026)

Referências do dono: `.route/refs/01..08*.png`. Preservar regras e mecânicas já prontas.
Objetivo: Brasil em miniatura, aparência de brinquedo colecionável, cenário vivo, personagens carismáticos. Tudo por código (Three.js), sem arquivo de modelo.

## Visual
Geometria arredondada; material de brinquedo fosco; luz ambiente suave e sombra de contato; cores vivas e harmônicas; animação com aceleração, desaceleração e elasticidade; geometria reutilizada.

## Personagens
Base compartilhada (configuração: corpo, pele, cabelo, roupa, acessórios, personalidade, jeito de andar, comemoração). Articulações independentes, cabeça grande e expressiva, corpo compacto, movimento secundário em cabelo e acessório, expressões faciais, personalidade visível parado. 4 batidas: parado, preparação, ação, finalização.

## Mapa (depois da demo)
Tabuleiro contínuo com regiões, caminhos, bifurcações, atalhos e áreas desbloqueáveis. Santos (Vila Belmiro, canais, jardins da orla, porto, bonde); São Paulo (MASP, Paulista, metrô, prédios, Ponte Estaiada); Rio (Pão de Açúcar, Cristo, praias, bondinho); Amazônia (floresta, rios, barcos, fauna); Nordeste (dunas, casarões, coqueiros, jangadas); Centro-Oeste (Pantanal, cerrado, capivaras, Brasília); Sul (araucárias, vinhedos, chalés, serras). Geradores reutilizáveis de prédio, palmeira, canal, ponte, praia, estádio, casa, portão.

## Câmera
Geral, regional, turno (boneco + dado), movimentação, bifurcação (abre), comemoração (expressão). Transições suaves.

## Mundo vivo
Ondas, coqueiros, bondes e carros, barcos, pássaros, turistas, moedas girando, troféus brilhando.

## Primeira etapa (demo, padrão de qualidade para o resto)
1. Região pequena de Santos. 2. Quatro personagens de personalidades diferentes. 3. Bifurcação funcional. 4. Dado com física. 5. Câmera dinâmica. 6. Animação e iluminação refinadas.
Não expandir o Brasil antes de o dono aprovar o estilo da demo.

Organização: adaptar à arquitetura existente (`src/components/party/`), sem árvore paralela.
Limites: ≤150 draw calls, ≤300k triângulos, montagem ≤2 s, uma luz com sombra, pixelRatio ≤1.5; PC 60 fps, TV 30 fps.
