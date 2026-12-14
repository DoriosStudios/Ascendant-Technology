# Escarpas de Âmbar

Regiões de ilhas ocres no Fim externo. Os bosques de Braseiras e as grandes mesetas marcam o centro. Procure as pequenas plataformas com quatro faixas claras de End Sand para atravessar o vazio com o Sino Celeste.

## Geração regional

A regra `amber_cliffs_region_rule` usa a grade de 768 × 256 do Fim externo. Seleciona a faixa livre do lado da Floresta Corrompida, entre o limite da célula e o início da cobertura vegetal. O centro de referência precisa estar a mais de 1.500 blocos da origem.

Em espaço livre, são 25 formações. A ilha-mãe prioritária ocupa a posição central mais alta. A segunda aparece em cinco de cada sete valores do ciclo regional. O centro sobe seis blocos e as encostas intermediárias sobem três. Cada plataforma pequena pode variar até dois blocos em X e um em Y e Z. As nove sondagens de terreno acompanham o centro deslocado. A posição, a inversão do traçado e a altura são calculadas a partir das coordenadas da região. A orientação das estruturas varia. Os níveis de referência das extremidades diferem em 48 blocos. A altura de cada ponto de pouso depende do relevo local.

![Variantes das Escarpas de Âmbar](pics/amber-variants.jpg)

A tabela descreve as posições antes da seleção de variantes. O gerador escolhe o modelo de cada posição pelas coordenadas da região e da ilha.

| Tipo em `at_ac_kind` | Estrutura | Posições | Papel na paisagem |
| --- | --- | ---: | --- |
| 1 | `arch` | 1 | Arco de referência |
| 2 | `terraces` | 1 ou 2 | Mesetas, incluindo a posição central alternativa |
| 3 | `grove` | 1 | Bosque baixo de Braseiras |
| 4 | `spires` | 1 | Agulhas de rocha |
| 5 | `steps` | 2 | Sequências de ilhotas nas extremidades |
| 6 | `mother` | 1 ou 2 | Ilhas-mãe de 47 × 35 × 47, com bosques, patamares e Sunamber |
| 7 | `platform` | 17 | Plataformas de 13 × 9 × 13 com uma flor central |

As ilhas-mãe também podem formar uma caldeira (8), uma fenda com duas pontes naturais (9), uma abóbada com dois arcos naturais (16) ou uma coroa de patamares e agulhas de rocha (17). As posições médias podem receber um poço aberto para o vazio (10), cristas paralelas (11) ou chaminés de rocha com topos largos (12). As plataformas alternam entre a original, o losango (13), a sela (14) e o gancho (15). Todos os modelos mantêm a caixa e a quantidade de flores do tipo de origem.

As dimensões indicam a caixa de cada modelo, incluindo o ar. Os tipos 1 a 5 e 10 a 12 usam 31 × 29 × 31. O tipo zero pula a posição. Com `rotate_around_center`, o Bedrock recebe o centro da estrutura. O deslocamento (8, 8) mantém a ilha-mãe entre −15 e 31 nos dois eixos em relação à origem do chunk. Isso permite girar o modelo dentro dos três chunks disponíveis em cada direção. Cada candidato consulta nove amostras de altura ajustadas ao próprio raio e aceita terreno pelo menos seis blocos abaixo da base. A estrutura ainda exige ar nos blocos que vai ocupar. Terreno existente pode suprimir uma ilha ou interromper a rota. A verificação não garante distância mínima das Cidades do Fim.

No Bedrock Dedicated Server 1.26.70.3, o teste isolou uma ilha-mãe em Y 130 no chunk de origem X 3072, Z 576. Usar o canto como âncora gerou 5.102 blocos. Com a âncora central, os 16.763 blocos do modelo apareceram dentro do limite.

## Distribuição no Bedrock 1.26.70.3

![Abóbada e Coroa, duas ilhas-mãe na mesma região](pics/amber-vault.jpg)

![Mapa dos vãos antes e depois](pics/amber-routes.jpg)

Na seed `327706885793721851`, o recorte X 6144–6255 e Z 0–255 passou de 12 para 21 formações. O mapa conecta todas as formações minimizando a soma dos vãos entre as projeções horizontais da grama e da areia. O maior vão dessa rede caiu de 34,7 para 10 blocos. Desnível e obstáculos ainda influenciam o voo. As imagens isolam os blocos das Escarpas do restante do terreno.

![Região com todas as 25 posições ocupadas](pics/amber-full.jpg)

Na mesma seed, X 3728–3839 e Z 0–255 recebeu todas as 25 formações. A amostra de 19 regiões com centros em X 768 × n, de n = 3 até 21, e Z 128 passou de 140 para 372 formações. A mediana da distância horizontal entre cada Skybell de plataforma e a Skybell de outra plataforma mais próxima na mesma região caiu de 42,4 para 16 blocos. Regiões com menos de duas plataformas não entram nessa mediana.

## Travessia

Pise no Sino Celeste (`utilitycraft:skybell`) ou interaja com ele e direcione o movimento para o destino. Agache-se para não ativá-lo. A flor pode ser recolhida e plantada sobre Amber Grass, Amber Shale, Banded Shale ou End Sand.

O efeito de levitação XII dura 60 ticks. A proteção de queda lenta começa junto com o impulso e dura 260 ticks, deixando 200 ticks após a subida. Uma levitação em curso impede novo lançamento. O efeito de queda lenta é renovado se o tempo restante for insuficiente. Cada formação maior possui quatro flores em posições abertas para a volta.

## Minérios

As ilhas-mãe expõem Sunamber em faixas de Duskstone. Para futuras variantes, testar primeiro nióbio comum em Pale Stone nos Desertos Pálidos e manter o nióbio denso nos Picos das Almas. Conservar os mesmos produtos e regras de mineração do minério de origem quando apenas a rocha hospedeira mudar. Essas variantes ainda são propostas.

## Fauna e exploração

- Experimentar um pequeno herbívoro de repisa que vive em bandos e se afasta quando nota o jogador.
- Experimentar um predador territorial que observa da parte alta das escarpas e desce por trajetos acessíveis antes de atacar. Delimitar a área de caça para o jogador poder escapar.
- Deixar a função dos drops em aberto até confirmar se o material âmbar terá uma rota de fabricação ou um uso ambiental.

## Validação

Execute `node --test tools/test-amber-cliffs.mjs tools/test-skybell.mjs` na raiz. Os testes verificam as expressões de distribuição, as duas configurações centrais, limites e separação das caixas, conectividade entre candidatos, rejeição individual e duração dos efeitos em jogadores simulados.

No Bedrock, explore chunks inéditos do Fim. Use os recortes acima para conferir as duas ilhas-mãe. A ocupação depende da seed. Teste em Sobrevivência a partida, a volta, as diferenças de altura, o uso agachado e o pouso sem dano. Verifique também se a passagem entre chunks interrompe a travessia.
