# Vila dos Caídos nos Ermos de Obsidiana

A vila continua vinculada ao marcador do bioma no Fim. O script aguarda os chunks carregarem e chama `placeJigsaw` no centro da praça. A torre tem outro marcador e mantém seus oito andares de provações. Os identificadores dos moradores e dos encontros continuam compatíveis com os mundos anteriores.

## Relevo e ruas

A praça de 15 × 15 blocos fica em Y=77. Na vizinhança, duas ondas em eixos diferentes criam encostas entre Y=72 e Y=82. A distância usada para proteger os caminhos é o maior deslocamento horizontal em relação à praça mais metade do menor. Até 55 blocos nessa métrica, não há pilares nem fendas quentes. A transição de volta ao relevo natural ocupa mais 18 blocos.

As ruas e os cruzamentos usam `terrain_matching` com uma única camada de piso. O processador `utilitycraft:fallen_paving` troca 18% dos tijolos de pedra-negra polida por tijolos rachados em média. Os pontos de luz ficam no piso. As praças, casas e jardins usam `rigid`. O jardim também aparece no sorteio dos cruzamentos, onde encerra um ramo.

A entrada de cada prédio fica quatro blocos acima do fundo da peça. A base preenche o declive e os blocos de ar explícitos dão passagem na subida. Os moradores procuram o piso local perto da praça. Guardas e mercadores permanecem no centro nivelado.

## Verificação

- Execute `python tools/build_fallen.py` com NumPy e nbtlib para reconstruir peças e pools.
- Execute `python tools/check_fallen_jigsaw.py` e `node --test tools/test-barrens.mjs tools/test-fallen.mjs`.
- No Bedrock, use chunks novos no Fim. Os centros de teste ficam em X 2072, Z 136 e X -1768, Z 1416. Aproxime-se da praça para carregar os ramos. Confira as soleiras nas ladeiras, o contato das fundações com o chão e os moradores após sair e voltar. A primeira torre fica em X 1880, Z 136.

Os testes locais verificam as expressões de relevo e os conectores. A projeção final depende do mapa de alturas do Bedrock. Vilas já montadas não são reconstruídas.
