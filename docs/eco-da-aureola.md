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

Os arquivos originais em `RP/sounds/mob/ascent` foram sintetizados localmente em Ogg Vorbis mono a 44,1 kHz. Cada família tem sons de ambiente, ferimento e morte. A faixa de altura varia por criatura. Escute os ambientes por pelo menos 30 segundos e compare com os impactos em combate.

- **Máscara** combina voz grave e sopro para os Caídos, Campeões, Riftcaller e Marrowsworn.
- **Cristal** usa parciais metálicos para Geode Caller, Shardhart, Shardling e Prism Flare.
- **Pedra** combina ruído e graves para Rime Colossus, Cinderback, Duskback e Cragling.
- **Asa** usa chamados agudos para Bloomling, Reefling, Hushling e End Phantom.

Para dar mais variação às vozes, a skill oficial [ElevenLabs Sound Effects](https://github.com/elevenlabs/skills/tree/main/sound-effects) aceita descrições, duração e repetição. Requer chave de API. Para o Campeão, experimente pedir uma expiração abafada por uma máscara de cerâmica rachada, de 0,7 segundo, sem fala, música ou reverberação. Compare três tomadas em mono e no mesmo volume antes de incluí-las no evento de ambiente.
