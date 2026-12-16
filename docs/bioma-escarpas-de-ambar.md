# Escarpas de Âmbar

Regiões de ilhas ocres no Fim externo. Os bosques de Braseiras e as grandes mesetas marcam o centro. Procure as pequenas plataformas com quatro faixas claras de End Sand para atravessar o vazio com o Sino Celeste.

![Subida a partir do planalto na seed 327706885793721851](pics/amber-ascent.jpg)

## Subida pelas ilhas altas

As Escarpas crescem acima da faixa original. Procure a plataforma com um Sino Celeste acima da ponta mais alta do arquipélago. Dali saem dois caminhos. Cada um passa por duas ilhas de mineração e uma plataforma, em ordens diferentes. As rotas se encontram numa crista central e se dividem de novo antes da ilha-mãe do topo.

Em espaço livre, são **11 formações adicionais** em sete níveis. A base comum chega a 30 formações contando as plataformas. A região com planalto chega a 28, pois as duas metades do planalto formam uma única ilha. Apenas chunks novos recebem a subida.

| Nível de subida | Formações | Altura de referência |
| --- | --- | --- |
| 0 | Plataforma de partida | Y 132–138 |
| 1 | Duas ilhas médias | Y 154–161 |
| 2 e 3 | Uma ilha média e uma plataforma por nível | +12 a 15 blocos por nível, com variação de um bloco |
| 4 | Ilha média de encontro | Mesmo intervalo |
| 5 | Duas ilhas médias | Mesmo intervalo |
| 6 | Cidadela ou Anfiteatro | Y 214–236 |

As alturas são referências de pouso. A rocha e as árvores podem ultrapassá-las. A inclinação varia por região e a caixa completa da ilha-mãe cabe abaixo de Y 256. A neblina procura a superfície a partir de 24 blocos acima do jogador. Os ninhos de Cragling procuram terreno até dez blocos acima ou abaixo do ninho para evitar que os moradores apareçam em outra camada.

![Vela de pedra, Ferradura, Cogumelos de rocha, Cristas paralelas, Sela dupla, Cidadela e Anfiteatro](pics/amber-ascent-variants.jpg)

O gerador combina cinco formações médias (tipos 20 a 24) e duas ilhas-mãe (25 e 26). A Ferradura tem uma abertura até o vazio. A Cidadela tem passagens entre as torres e o Anfiteatro tem degraus em volta de uma depressão. As plataformas reutilizam as formas de losango, sela e gancho.

Na região da imagem, em chunks novos da seed `327706885793721851`, uma rota possível começa no Sino Celeste em **X 3763, Y 104, Z 39**. Mire na borda da plataforma cuja flor fica em **X 3783, Y 132, Z 46**. A ilha-mãe é o Anfiteatro, com um Sino Celeste em **X 3783, Y 225, Z 180**. A imagem isola os blocos das Escarpas capturados no servidor.

## Geração regional da base

A regra `amber_cliffs_region_rule` usa a grade de 768 × 256 do Fim externo. Seleciona a faixa livre do lado da Floresta Corrompida, entre o limite da célula e o início da cobertura vegetal. O centro de referência precisa estar a mais de 1.500 blocos da origem.

Em espaço livre, a camada inferior comum usa 11 plataformas e oito formações maiores. Três dos onze valores do ciclo regional selecionam o planalto. Ele substitui as duas posições centrais e dispensa a plataforma intermediária. Restam dez plataformas e seis formações médias em torno dele.

As plataformas podem se deslocar até nove blocos na horizontal por eixo e quatro na vertical. Os limites dependem da posição e do tamanho das ilhas vizinhas. As nove sondagens de terreno acompanham o centro deslocado. O desnível de referência entre as extremidades da base é de 40 blocos.

![Planalto com dez plataformas](pics/amber-plateau.jpg)

### Planalto

Uma ilha-mãe comum ocupa uma caixa de 47 × 47 blocos na horizontal. O planalto ocupa 47 × 94. Para respeitar o alcance de escrita de cada chunk, dois modelos de orientação fixa se encontram em Y 76 na base. O segundo centro fica 47 blocos ao sul do primeiro. A caverna atravessa a emenda e tem uma entrada em cada extremidade. As duas partes passam por verificações de espaço independentes. Uma estrutura externa pode impedir a geração de uma delas.

![Entrada norte e corte do túnel](pics/amber-tunnel.jpg)

![Comparação da distribuição antes e depois do planalto](pics/amber-plateau-routes.jpg)

Na seed `327706885793721851`, X 3728–3839 e Z 0–255, o maior vão horizontal na rede de menor distância passou de 13 para 14 blocos. As linhas ligam as projeções de grama e areia. As medidas não incluem o desnível. A entrada norte fica próxima de X 3788, Y 84, Z 86.

![Variantes das Escarpas de Âmbar](pics/amber-variants.jpg)

A tabela descreve as posições da base antes da seleção de variantes. O gerador escolhe o modelo de cada posição pelas coordenadas da região e da ilha.

| Tipo em `at_ac_kind` | Estrutura | Posições | Papel na paisagem |
| --- | --- | ---: | --- |
| 1 | `arch` | 1 | Arco de referência |
| 2 | `terraces` | 1 ou 2 | Mesetas, incluindo a posição central alternativa |
| 3 | `grove` | 1 | Bosque baixo de Braseiras |
| 4 | `spires` | 1 | Agulhas de rocha |
| 5 | `steps` | 2 | Sequências de ilhotas nas extremidades |
| 6 | `mother` | 1 ou 2 | Ilhas-mãe de 47 × 35 × 47, com bosques, patamares e Sunamber |
| 7 | `platform` | 10 ou 11 | Plataformas de 13 × 9 × 13 com uma flor central |

As ilhas-mãe também podem formar uma caldeira (8), uma fenda com duas pontes naturais (9), uma abóbada com dois arcos naturais (16) ou uma coroa de patamares e agulhas de rocha (17). As posições médias podem receber um poço aberto para o vazio (10), cristas paralelas (11) ou chaminés de rocha com topos largos (12). As plataformas alternam entre a original, o losango (13), a sela (14) e o gancho (15). Todos os modelos mantêm a caixa e a quantidade de flores do tipo de origem.

As dimensões indicam a caixa de cada modelo, incluindo o ar. Os tipos 1 a 5 e 10 a 12 usam 31 × 29 × 31. O tipo zero pula a posição. Com `rotate_around_center`, o Bedrock recebe o centro da estrutura. O deslocamento (8, 8) mantém a ilha-mãe entre −15 e 31 nos dois eixos em relação à origem do chunk. Isso permite girar o modelo dentro dos três chunks disponíveis em cada direção. As ilhas médias da subida podem deslocar o centro até oito blocos por eixo. Cada candidato consulta nove amostras de altura ajustadas ao próprio raio e aceita terreno pelo menos seis blocos abaixo da base. A estrutura ainda exige ar nos blocos que vai ocupar. Terreno existente pode suprimir uma ilha ou interromper a rota. A verificação não garante distância mínima das Cidades do Fim.

No Bedrock Dedicated Server 1.26.70.3, o teste isolou uma ilha-mãe em Y 130 no chunk de origem X 3072, Z 576. Usar o canto como âncora gerou 5.102 blocos. Com a âncora central, os 16.763 blocos do modelo apareceram dentro do limite.

## Histórico anterior ao planalto no Bedrock 1.26.70.3

![Abóbada e Coroa, duas ilhas-mãe na mesma região](pics/amber-vault.jpg)

![Mapa dos vãos antes e depois](pics/amber-routes.jpg)

Na seed `327706885793721851`, o recorte X 6144–6255 e Z 0–255 passou de 12 para 21 formações. O mapa conecta todas as formações minimizando a soma dos vãos entre as projeções horizontais da grama e da areia. O maior vão dessa rede caiu de 34,7 para 10 blocos. Desnível e obstáculos ainda influenciam o voo. As imagens isolam os blocos das Escarpas do restante do terreno.

![Região com todas as 25 posições ocupadas](pics/amber-full.jpg)

Na mesma seed, X 3728–3839 e Z 0–255 recebeu todas as 25 formações. A amostra de 19 regiões com centros em X 768 × n, de n = 3 até 21, e Z 128 passou de 140 para 372 formações. A mediana da distância horizontal entre cada Skybell de plataforma e a Skybell de outra plataforma mais próxima na mesma região caiu de 42,4 para 16 blocos. Regiões com menos de duas plataformas não entram nessa mediana.

## Travessia

Pise no Sino Celeste (`utilitycraft:skybell`) ou interaja com ele e direcione o movimento para o destino. Agache-se para não ativá-lo. A flor pode ser recolhida e plantada sobre Amber Grass, Amber Shale, Banded Shale ou End Sand.

O efeito de levitação XII dura 60 ticks. A proteção de queda lenta começa junto com o impulso e dura 260 ticks, deixando 200 ticks após a subida. Uma levitação em curso impede novo lançamento. O efeito de queda lenta é renovado se o tempo restante for insuficiente. Cada formação maior possui quatro flores para a volta. O planalto possui oito.

## Minérios

O Sunamber aparece nas faixas de Duskstone. Aetherium e Nióbio usam a rocha hospedeira de cada veio. A cada tentativa, o sorteio favorece Nióbio na proporção de dois para um. As plataformas ficam fora do sorteio.

Até Y 110, cada ilha média recebe seis tentativas e cada modelo de ilha-mãe recebe 14. A cada 48 blocos acima dessa referência, soma-se outra parcela do mesmo tamanho, com progressão linear e arredondamento para baixo. O gerador pode atingir ar ou uma rocha incompatível. O resultado varia de ilha para ilha.

| Amostra de 19 regiões | Modelos gerados | Média de blocos de Aetherium e Nióbio somados por modelo |
| --- | ---: | ---: |
| Médias da base | 91 | 6,3 |
| Médias do nível 1 | 38 | 13,0 |
| Médias do nível 2 | 19 | 15,1 |
| Médias do nível 3 | 19 | 17,0 |
| Médias do nível 4 | 19 | 17,8 |
| Médias do nível 5 | 38 | 23,3 |
| Ilhas-mãe do topo | 19 | 61,8 |

## Fauna e exploração

- Experimentar um pequeno herbívoro de repisa que vive em bandos e se afasta quando nota o jogador.
- Experimentar um predador territorial que observa da parte alta das escarpas e desce por trajetos acessíveis antes de atacar. Delimitar a área de caça para o jogador poder escapar.
- Deixar a função dos drops em aberto até confirmar se o material âmbar terá uma rota de fabricação ou um uso ambiental.

## Validação

No Bedrock Dedicated Server 1.26.70.3, a seed da imagem foi amostrada em Z 0–255 nas regiões de X 768 × n, de n = 3 até 21. As 209 formações superiores coincidiram com os modelos rotacionados, descontando a substituição de rochas por minérios. As 1.367 flores das duas camadas tinham 34 blocos livres acima delas.

O impulso medido com uma entidade de teste atingiu 32,14 blocos. A simulação de voo encontrou aproximações para todas as formações superiores usando a trajetória vertical, velocidade horizontal de até 4,3 blocos por segundo e colisão com os blocos capturados. Ela pressupõe deslocamento horizontal uniforme e livre acesso às flores de partida. A dirigibilidade em Sobrevivência ainda precisa de teste com jogador.

Execute `node --test tools/test-amber-cliffs.mjs tools/test-skybell.mjs tools/test-end-atmosphere.mjs tools/test-end-habitats.mjs` na raiz. Os testes verificam as expressões de distribuição, as configurações centrais e a passagem pelo túnel, limites e separação das caixas, conectividade entre candidatos, rejeição individual e duração dos efeitos em jogadores simulados.

No Bedrock, explore chunks inéditos do Fim. Confira as duas entradas do planalto e a emenda entre os modelos. A ocupação depende da seed. Teste em Sobrevivência a partida, a volta, as diferenças de altura, o uso agachado e o pouso sem dano. Verifique também se a passagem entre chunks interrompe a travessia.
