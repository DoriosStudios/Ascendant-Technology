# Nadir, o Devorador de Auréolas

> Cada Caído me deixou uma auréola. Trouxe a sua?

A história proposta para a prova dá um destino às auréolas dos que falharam ao Ascender. Nadir as reúne no alto de um altar. Quando o jogador derruba a criatura, uma das auréolas se ergue acima das outras.

## Teste no Bedrock

**A luta pode matar o jogador.** Em um mundo de teste com comandos habilitados, escolha uma planície sem árvores, de preferência com pelo menos 64 × 64 blocos. Fique perto do centro, com piso 18 blocos à frente e pelo menos 19 blocos de ar acima do local de invocação. A câmera também precisa de espaço atrás e dos lados. Use Sobrevivência ou Aventura para avaliar o dano.

- `/scriptevent utilitycraft:ascent start` apresenta Nadir e inicia o combate.
- `/scriptevent utilitycraft:ascent stop` encerra a prova do próprio jogador, inclusive durante a introdução.

Apenas uma prova pode existir por mundo. O altar faz parte da criatura e não altera o terreno. A câmera e os selos são individuais. A criatura fica visível aos demais jogadores, que podem atacá-la depois da introdução. A prova não altera as torres nem concede itens. O chefe desaparece quando o participante morre, sai, muda de dimensão, se afasta mais de 32 blocos do altar ou deixa passar cinco minutos de combate.

## Introdução a 20 ticks por segundo

| Tempo | Plano | Sinal |
| --- | --- | --- |
| 0–2 s | Aproximação pelo chão | Inscrição no pedestal e frase de Nadir |
| 2–4,8 s | Subida lateral | Seis braços se abrem e a auréola gira |
| 4,8–6 s | Primeiro plano | A pupila se abre com um clarão |
| 6–10,2 s | Recuo em plano aberto | Rugido, onda de partículas, nome e transição para a câmera normal |

Durante a cena, o script cancela o dano aos dois participantes. A câmera e os comandos de movimento voltam em 10,2 s. A proteção dura até 10,7 s para cobrir a transição. Os tremores respeitam a configuração de câmera do jogador. As barras usam a interface JSON do HUD e podem depender da prioridade de outros pacotes de interface.

Para testar a recuperação, cancele em cada plano e entre novamente no mundo durante uma tentativa interrompida. Confira se a câmera, os controles, o HUD e a vulnerabilidade voltam. Confira também se um título comum aparece sem barras.

## Combate

Nadir tem 360 PV. Golpes no pedestal e flechas no corpo atingem a mesma caixa de colisão. A cada ataque, os selos fixam a posição do jogador por 1,2 s. Cada selo tem raio de dois blocos. Atingir a interseção de dois selos causa dano uma única vez.

- **Acima de 180 PV** alterna um selo e uma linha transversal de três selos. O dano mágico base é 12 e a recuperação dura 1,65 s.
- **Com 180 PV ou menos** alterna uma linha longitudinal e uma cruz de cinco selos. O dano mágico base é 16 e a recuperação dura 0,85 s. Fuja pela diagonal.

O jogo aplica os modificadores de dano e as regras normais de morte. O modo Criativo mantém sua imunidade.

## Recursos

Execute `python tools/build_ascent_echo.py` com Pillow para reconstruir o modelo, a textura, as poses e a textura das barras. Os sons de despertar, rugido e dano usam as [gravações do National Park Service](vozes-do-fim.txt).

## Sons das criaturas

O Campeão dos Caídos, o Colosso da Geada, o Fantasma do Fim, o Cervo de Cristal, o Hushling, o Bloomling, o Recifante, o Arauto da Fenda, o Dorso de Brasa e o Cristalino usam [gravações de Yellowstone](vozes-do-fim.txt). Cada um tem duas chamadas de ambiente e uma reação a dano em Ogg Vorbis mono a 44,1 kHz. A edição combina trechos de animais com filtragem, transposição e sobreposição.

O jogo sorteia uma das duas chamadas a cada evento de ambiente e pode repetir a anterior. O tom dos novos eventos varia de 0,97 a 1,03. O Cristalino e o Bloomling também têm sons próprios de morte.

Para testar, invoque uma criatura por vez e aguarde várias chamadas. Compare o volume em repouso e ao receber dano à mesma distância. Verifique se o fundo da gravação fica audível depois de cada chamada.
