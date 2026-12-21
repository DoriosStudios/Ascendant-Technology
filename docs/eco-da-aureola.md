# Eco da Auréola Partida

O Eco é uma hipótese para a história dos Caídos. Quando um Campeão tenta Ascender novamente, a auréola guarda uma cópia da tentativa. Ao vencê-la, o jogador vê a própria sombra subir junto com a do Campeão. Fica em aberto se o Sift aceitou algum dos dois.

## Teste no Bedrock

Em um mundo de teste com comandos habilitados, escolha um lugar plano, com seis blocos livres à frente e três de altura. Use uma espada comum para acompanhar a mudança de ritmo. Execute como jogador.

- `/scriptevent utilitycraft:ascent start` inicia uma prova de até dois minutos.
- `/scriptevent utilitycraft:ascent stop` interrompe a prova do próprio jogador.

Apenas uma prova pode existir por mundo. A câmera, os avisos e a contagem de acertos são individuais. A entidade e a barra de chefe ficam visíveis para quem estiver perto. Outros jogadores também podem atingir o Eco. A prova não concede itens nem altera as torres. Os pulsos não causam dano real. Perigos do mundo continuam ativos.

## O que observar

| Momento | Sinal | Verificação |
| --- | --- | --- |
| Introdução | A câmera avança em direção ao rosto. Anéis sobem aos pés do Eco. | Em 60 ticks a visão volta ao jogador e o Eco perde a proteção. |
| Pulso | Um som ascendente acompanha o círculo no chão. | A marca fica parada. Afaste-se mais de 1,5 bloco em 24 ticks. |
| Fratura | Estilhaços surgem na auréola quando restam 50 PV ou menos. | O intervalo após o impacto cai de 36 para 16 ticks. O aviso continua com 24 ticks. |
| Fim | Três acertos encerram a tentativa. Derrubar o Eco toca o acorde final. | Tente novamente. Verifique também a câmera ao cancelar durante a introdução e ao sair do mundo. |

## Sons das criaturas

O Campeão dos Caídos, o Colosso da Geada, o Fantasma do Fim, o Cervo de Cristal, o Hushling, o Bloomling, o Recifante, o Arauto da Fenda, o Dorso de Brasa e o Cristalino usam [gravações de Yellowstone](vozes-do-fim.txt). Cada um tem duas chamadas de ambiente e uma reação a dano em Ogg Vorbis mono a 44,1 kHz. A edição combina trechos de animais com filtragem, transposição e sobreposição.

O jogo sorteia uma das duas chamadas a cada evento de ambiente e pode repetir a anterior. O tom dos novos eventos varia de 0,97 a 1,03. O Cristalino e o Bloomling também têm sons próprios de morte. Os efeitos da simulação do Eco mantêm a configuração original.

Para testar, invoque uma criatura por vez e aguarde várias chamadas. Compare o volume em repouso e ao receber dano à mesma distância. Verifique se o fundo da gravação fica audível depois de cada chamada.
