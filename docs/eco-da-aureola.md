# Vórago, o Devorador de Auréolas

> Cada Caído me deixou uma auréola. Trouxe a sua?

A história proposta para a prova dá um destino às auréolas dos que falharam ao Ascender. Vórago as reúne no alto de um altar. Quando o jogador derruba a criatura, uma das auréolas se ergue acima das outras.

## Teste no Bedrock

**A luta pode matar o jogador.** Em um mundo de teste com comandos habilitados, escolha uma planície sem árvores, de preferência com pelo menos 64 × 64 blocos. Fique perto do centro, com piso 18 blocos à frente e pelo menos 19 blocos de ar acima do local de invocação. A base do altar cobre um desnível de até um bloco. Evite bordas de ilhas e deixe as laterais livres para a câmera. Use Sobrevivência ou Aventura para avaliar o dano.

- `/scriptevent utilitycraft:ascent start` apresenta Vórago e inicia o combate.
- `/scriptevent utilitycraft:ascent stop` encerra a prova do próprio jogador, inclusive durante a introdução.

Apenas uma prova pode existir por mundo. O altar faz parte da criatura e não altera o terreno. A câmera e os selos são individuais. A criatura fica visível aos demais jogadores, que podem atacá-la depois da introdução. A prova não altera as torres nem concede itens. O chefe desaparece quando o participante morre, sai, muda de dimensão, se afasta mais de 32 blocos do altar ou deixa passar cinco minutos de combate.

## Introdução a 20 ticks por segundo

| Tempo | Plano | Sinal |
| --- | --- | --- |
| 0–2 s | Aproximação pelo chão | Círculo de runas ao redor do altar e frase de Vórago |
| 2–4,8 s | Subida lateral | Seis braços se abrem e a auréola gira |
| 4,8–6 s | Primeiro plano | A pupila se abre entre pequenas faíscas |
| 6–10,2 s | Recuo em plano aberto | Rugido, onda de partículas, nome e transição para a câmera normal |

Durante a cena, o script cancela o dano aos dois participantes. A câmera e os comandos de movimento voltam em 10,2 s. A proteção dura até 10,7 s para cobrir a transição. Os tremores respeitam a configuração de câmera do jogador. A frase aparece na barra inferior nos primeiros 3,2 s. Aos 7,2 s, o nome e o epíteto aparecem na parte inferior da tela. As barras e as legendas usam a interface JSON do HUD. Outros pacotes que substituem essa interface ou enviam títulos durante a cena podem interferir na exibição.

Para testar a recuperação, cancele em cada plano e entre novamente no mundo durante uma tentativa interrompida. Confira se a câmera, os controles, o HUD e a vulnerabilidade voltam. Confira também se um título comum aparece sem barras.

## Combate

Vórago tem 360 PV. Golpes no pedestal e flechas no corpo atingem a mesma caixa de colisão. Os ataques fixam a mira no começo do aviso. As mensagens na barra de ação indicam a esquiva.

| Golpe | Sinal | Esquiva | Aviso | Dano base |
| --- | --- | --- | --- | --- |
| Selo do Sift | Dois chamados secos e círculos dourados | Saia do raio de 2 blocos. Na segunda fase, fuja pela diagonal. | 1,2 s | 12 |
| Olhar do Abismo | Som de sucção e faixa azul | Dê um passo lateral de mais de 1,6 bloco. | 1,6 s | 16 |
| Garras | Três estalos e faixa vermelha transversal | Avance ou recue mais de 2,2 blocos. | 1,4 s | 14 |
| Maré da Ruína | Batidas graves e anel violeta | Salte ao ouvir o estalo curto e ver a indicação de salto. | 1,6 s até a onda sair | 10 |
| Muralha do Sift | Três fileiras de runas com uma abertura alinhada | Atravesse pela passagem de 3,5 blocos. Ela alterna de lado a cada muralha. | 1,6 s | 14 |
| Coroa de Cinzas | Anel de runas douradas e vermelhas | Fique a menos de 2 ou a mais de 5 blocos do centro. | 1,6 s | 15 |

A muralha percorre 8 blocos em 0,8 s e só acerta uma vez. A coroa explode de uma vez. As chamas são partículas e não incendeiam o terreno.

A onda sai do pedestal a 2,5 blocos do centro e avança 15 blocos por segundo. O aviso de salto considera a distância atual e antecipa a chegada em cerca de seis ticks para quem está parado. Os pés precisam estar pelo menos 0,55 bloco acima do piso do altar na passagem da onda. Teste em terreno plano.

Ao chegar a 180 PV, Vórago termina a técnica atual antes de fraturar a auréola. A fratura leva 2,4 s. Os selos passam a formar uma cruz, a sequência de golpes muda, Vórago causa 30% mais dano e recebe 25% menos dano e a recuperação cai de 1,6 para 0,95 s. A sobreposição de selos atinge o jogador uma única vez.

Nas duas fases, 20% do dano de cada golpe ignora a armadura. Nos 80% restantes, cada ponto de armadura reduz 4% até o limite de 20 pontos. O StatsCore aplica a redução adicional da armadura nessa mesma parcela. Com 20 pontos e sem outras defesas, o Selo do Sift passa de 12 para 4,32 de dano na primeira fase. A segunda fase eleva esse valor para 5,616 antes do arredondamento do jogo. Um único impacto preserva as regras de morte, absorção e demais modificadores.

Vórago é imune ao fogo, afogamento, veneno comum e fatal e levitação. Decomposição e outros efeitos continuam válidos. O modo Criativo mantém sua imunidade.

## Recursos

Execute `python tools/build_ascent_echo.py` com Pillow para reconstruir o modelo, a textura, as poses e a textura das barras. Use `python tools/build_ascent_runes.py` para gerar as runas e chamas. Os sons de despertar, rugido e dano usam as [gravações do National Park Service](vozes-do-fim.txt).

## Sons das criaturas

O Campeão dos Caídos, o Colosso da Geada, o Fantasma do Fim, o Cervo de Cristal, o Hushling, o Bloomling, o Recifante, o Arauto da Fenda, o Dorso de Brasa e o Cristalino usam [gravações de Yellowstone](vozes-do-fim.txt). Cada um tem duas chamadas de ambiente e uma reação a dano em Ogg Vorbis mono a 44,1 kHz. A edição combina trechos de animais com filtragem, transposição e sobreposição.

O jogo sorteia uma das duas chamadas a cada evento de ambiente e pode repetir a anterior. O tom dos novos eventos varia de 0,97 a 1,03. O Cristalino e o Bloomling também têm sons próprios de morte.

Para testar, invoque uma criatura por vez e aguarde várias chamadas. Compare o volume em repouso e ao receber dano à mesma distância. Verifique se o fundo da gravação fica audível depois de cada chamada.
