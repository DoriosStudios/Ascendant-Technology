# Biomas do Fim · estudos para a 1.0

O [Roadmap](../Roadmap.md#biomes) define oito ambientes. Os Recifes de Nácar, o Ossuário de Aetherium e os Ermos de Obsidiana estão em prototipagem. Os dois ambientes restantes ainda são estudos conceituais. Os nomes em português são provisórios. Valores de frequência, receitas e dimensões aqui descritos são hipóteses de teste.

## Panorama da 1.0

![Horizonte dos seis ambientes do Fim](pics/end-panorama.jpg)

A cena reúne os seis ambientes em uma composição para o menu. As distâncias entre eles são ilustrativas. O pacote de recursos inclui seis faces PNG de 1024 × 1024 e seis versões Radiance de 512 × 512 derivadas da mesma renderização.

O menu principal usa os Recursos Globais antes de carregar o mundo. Para aplicar só o fundo, execute `python tools/build_end_panorama.py AT-Panorama.mcpack`, importe o arquivo e ative **Ascendant Technology • End Panorama** em **Configurações → Recursos Globais** acima de outros pacotes que substituam o panorama.

## Atualização de terreno e população

A janela dos Picos das Almas passou de 480 × 224 para 576 × 256 blocos. As encostas agora se estendem mais nos dois eixos. A seleção dos Recifes caiu de duas em três células elegíveis para uma em cinco. A fundação segue a mesma seleção que os recifes. O Ossuário ganhou até 17 blocos de profundidade. Duas galerias sinuosas se cruzam e se ligam por um circuito subterrâneo. O piso sobe em direção às bordas. Nas interseções, a abóbada se abre em salões com nervuras de osso fóssil, apoios mineralizados e cristais pendentes. O chão alterna entre pedra, cinza e manchas de farelo cristalino. Na seed de laboratório, explore o entorno de X 3488 Z 256 perto de Y 47.

![Galerias da mesma região antes e depois da camada profunda](pics/ossuary-slate-comparison.jpg)

![Corte em Y 45, vistas internas e texturas de Ardósia do Ossuário](pics/ossuary-slate.jpg)

A Ardósia do Ossuário forma uma camada profunda abaixo de uma transição irregular próxima de Y 61. A borda externa conserva a Pedra do Fim. O piso alterna entre sulcos de ardósia, bancos de cinzas e degraus. O teto varia separadamente e se abre em câmaras laterais. Os veios de Aetherium e Nióbio na ardósia usam a aparência da Pedra do Crepúsculo.

Na seed de laboratório, o recorte de 103 × 103 blocos centrado em X 3488 Z 256 ficou com piso entre Y 34 e 46. Na [geração anterior](pics/ossuary-tunnels.jpg), o piso variava de Y 39 a 46. As imagens usam iluminação de estudo no Blender.

## Cobertura da Floresta Corrompida

A posição de cada tentativa de vegetação escolhe entre a mistura original, clareiras de lírios, galerias de copas com corredores de vegetação baixa e bosquetes densos. As quatro tabelas têm peso total 44. O número de tentativas continua em 47 por chunk elegível. As árvores ainda exigem solo corrompido e desnível de até dois blocos nas quatro sondagens a cinco blocos do tronco.

## Geração natural de criaturas

A fauna comum usa as [regras de spawn do Bedrock](../BP/spawn_rules). O jogo escolhe posições, grupos e momentos de reaparecimento. A densidade local depende do piso, da distância aos jogadores e da população já carregada. Não há reposição periódica por script.

As regras de superfície continuam válidas. Nove espécies também podem aparecer sob cobertura no Fim, com limite subterrâneo de até quatro por regra.

| Ambiente | Espécies sob cobertura | Piso |
|---|---|---|
| Floresta | Vaca e porco do Fim, Bloomling e Hushling | Grama Corrompida |
| Escarpas | Cabra das Almas e Fraturante | Grama de Âmbar. O Fraturante também aceita os dois folhelhos. A cabra exige Y 76–190. |
| Ossuário | Ossificado, Flama Prismática e Cristalino | Cinzas do Ossuário e Osso Mineralizado em Y 30–64 |

O [ensaio de geração natural](geracao-natural-do-fim.md) registra a comparação antes da adoção das regras. Os cinco antigos blocos de ninho se convertem no piso local ao carregar. Criaturas já existentes permanecem no mundo.

O Arauto da Fenda exige um terraço de Grama de Âmbar com saídas livres a 26–64 blocos. O Colosso da Geada exige margem glacial ou Gelo de Dark Matter a 28–64 blocos. Os pesos são 4 e 3, respectivamente. Ambos aparecem sozinhos, com limite de densidade de superfície de um por espécie. As vilas, as torres e a atração de fantasmas por altitude têm controles próprios.

## Risco de ascensão

No Fim, jogadores em Sobrevivência ou Aventura atraem Fantasmas do Fim quando passam tempo em altura e a céu aberto. A cada dois segundos, o [script](../BP/scripts/features/mobs/ascentRisk.js) acumula uma fração do tempo da faixa atual. Subir de faixa conserva a fração acumulada. Cada tentativa bem-sucedida atrai um único fantasma.

| Altura dos pés | Tempo para atrair um fantasma na mesma faixa | Limite em um raio de 80 blocos |
| --- | ---: | ---: |
| Y 120–159 | 60 s | 1 |
| Y 160–199 | 36 s | 2 |
| Y 200–224 | 22 s | 3 |
| Y 225–276 | 14 s | 4 |

O limite inclui os fantasmas que já estiverem perto de outros jogadores. O ponto de chegada precisa de espaço livre, linha de visão e um chunk carregado. Os fantasmas circulam, atacam em mergulho e podem revidar contra outros agressores. A caçada termina após cerca de 100 segundos de simulação. O temporizador só se aplica aos fantasmas atraídos pela altitude.

Descer abaixo de Y 120, ficar sob cobertura a até 12 blocos da cabeça, renascer ou mudar de dimensão zera a exposição. Isso não remove os perseguidores existentes. O risco continua por até 20 blocos acima do limite de construção durante um salto. A checagem fica desativada no Pacífico e com `doMobSpawning` desligado.

## Minérios locais

![Aetherium na primeira fila, Nióbio na segunda e antigas texturas de ninho na última](pics/end-habitats.png)

O estado `utilitycraft:host` registra a rocha de origem. As texturas usam as cores dos cristais originais com sombra no encaixe e uma borda clara. Os dois minérios mantêm seus identificadores, ferramentas, receitas e tabelas de saque. Toque Suave entrega o minério padrão do Fim. O Nióbio Denso substitui rocha em pequenos veios. No Fim, cada chunk tem uma chance em 20 de tentar gerar um veio entre Y 29 e 53. Nos Picos das Almas, há uma tentativa adicional em um de cada 16 chunks, de 6 a 14 blocos abaixo do topo de uma coluna elegível.

A cada tentativa local, Nióbio e Aetherium têm um terço de chance cada. O terço restante fica sem minério. Os seis substratos são End Sand, Duskstone, Amber Shale, Banded Shale, Nacre Stone e Pearl Shelf. A superfície das margens dos recifes também tem 0,5% de chance de gerar Nióbio e 0,5% de gerar Aetherium por tentativa elegível. As pequenas plataformas de travessia das Escarpas ficam fora da geração de veios.

## Dois recortes de referência anteriores à revisão dos Picos

![Floresta Corrompida e Picos das Almas, simulados em volumes de 96 blocos por eixo](pics/end-recortes.jpg)

Cada volume contém 96 × 96 × 96 posições, incluindo o ar. A Floresta usa uma base sintética de End Stone. Os Picos começam sobre o vazio. As coordenadas abaixo alimentam as fórmulas de geração do AT. O terreno vanilla varia conforme a seed. A simulação usa as texturas do AT, exceto pela representação da End Stone, e aproxima o sorteio de vegetação, a distribuição de minério e a iluminação. Não inclui criaturas, construções vanilla nem atualizações de fluidos.

| Recorte | Limites inclusivos | O que observar |
| --- | --- | --- |
| Corrupted Forest | X 1872–1967, Y 42–137, Z 96–191 | A máscara cobre 9.012 das 9.216 colunas. A simulação posicionou 23 árvores, 894 tufos e plumas, 154 lírios e 68 orquídeas. |
| Soul Peaks | X 4176–4271, Y 54–149, Z 80–175 | Há 2.380 colunas com gelo, 1.315 de grama com geada, 750 tufos e 158 Sinos de Geada. |

**Floresta.** A [regra de superfície](../BP/features/corrupted_end_plains_column.json) alterna Grama Corrompida e manchas de Terra do Fim sobre três a sete camadas de End Sand. A borda clara do recorte é End Stone. Tufos, plumas, Lírios do Crepúsculo e Orquídeas do Véu nascem nos dois tipos de superfície. Também é possível plantá-los em End Sand.

![Três árvores corrompidas e as sete novas texturas](pics/corrupted-grove.jpg)

Os [três modelos](../BP/features/corrupted_end_plains_crowns.json) têm tronco 2 × 2, raízes que penetram uma camada abaixo da superfície e trepadeiras penduradas nas folhas. O Manto tem a copa larga, a Agulha cresce em andares e a Bifurcada abre os galhos em duas direções. As medidas incluem as raízes. A geração escolhe uma das quatro orientações e procura Grama Corrompida com até dois blocos de desnível a cinco blocos do tronco nos quatro pontos cardeais.

Conferir em chunks novos se as raízes acompanham as encostas, se as clareiras ainda permitem o surgimento dos animais e se as trepadeiras perdem o suporte ao quebrar a folha. Árvores existentes permanecem como foram geradas.

### Picos das Almas

![Transição das encostas para os espinhos antes e depois](pics/soul-peaks-slope.jpg)

A base afina gradualmente nos 27 blocos mais próximos da borda. No interior, o perfil original dos espinhos continua intacto. A comparação usa a mesma seed e posição da captura abaixo.

![Relevo anterior dos Picos das Almas em duas vistas](pics/soul-peaks-diamonds.jpg)

Três losangos de tamanhos e posições variáveis formam a ilha. A subida é mais acentuada nos primeiros 14 blocos de distância da borda e perde inclinação no interior. Na parte inferior, os espinhos descem até Y 2. A imagem usa blocos extraídos do Bedrock Dedicated Server 1.26.70.3 na seed 87013. O recorte isola o maciço do terreno ao redor, com iluminação e textura de End Stone aproximadas. A varredura encontrou terreno nas 44.511 colunas previstas.

#### Perfil arredondado anterior

![Comparação dos Picos das Almas em planta e em corte na mesma escala](pics/soul-peaks-profiles.png)

Na simulação anterior sobre o vazio em X 4224, Z 128, a ilha passou de 450 × 168 para 362 × 200 blocos. Três massas de cantos arredondados se unem e as reentrâncias variam por região. A borda começa em Y 58 e as cristas inferiores descem até Y 4 neste exemplo. O corte acompanha Z 128. Chunks já gerados conservam o relevo anterior. A recuperação manual de lacunas antigas continua usando o perfil original.

A [regra regional](../BP/feature_rules/soul_peaks_rule.json) reserva uma janela de 480 × 224 blocos nas células alternadas com a Floresta cujo centro fica a mais de 1.500 blocos da origem. A [silhueta da ilha](../BP/features/soul_peaks_gate.json) e o [perfil das encostas](../BP/features/soul_peaks_prepare.json) dependem das coordenadas. Assim, a montanha atravessa o vazio e as bordas de ilhas vanilla sem reiniciar a subida. O preenchimento com End Sand preserva blocos sólidos existentes. O mapa de alturas também eleva a borda sobre terreno existente até Y 68. Pequenas manchas de End Stone podem aparecer no encontro com ilhas vanilla.

#### Histórico da geração anterior

![Ilha original dos Picos das Almas simulada sobre o vazio](pics/soul-peaks.jpg)

![Picos das Almas antes e depois da correção, com o relevo isolado da End Stone](pics/soul-peaks-bedrock.jpg)

A comparação usa os blocos gerados na seed 87013, com iluminação aproximada e sem o terreno vanilla ao redor. No Bedrock Dedicated Server 1.26.70.3, a varredura de 480 × 224 blocos ao redor de X 4224, Z 128 confirmou as 53.780 colunas previstas nas seeds 87013, 7777 e 123456. A ilha é contínua de Y 72 a 128 na superfície, com pontas de gelo até Y 130. Entre colunas vizinhas nos eixos X e Z, o terreno varia em até um bloco. Incluindo as pontas de gelo, 0,043% das passagens excedem esse desnível. A medição exclui vegetação, minérios salientes e estruturas externas.

Em cada repetição do [preenchimento](../BP/features/soul_peaks_raise.json), o Bedrock atualiza `v.worldy` com a última posição, mas aplica o deslocamento à origem fixa. O contador sobe um bloco por vez a partir da base. As [camadas de gelo](../BP/features/soul_peaks_ice_layers.json) seguem a mesma regra a partir da superfície.

Entre a areia e a grama há até quatro camadas de Duskstone. As árvores secas se concentram em bosques, com clareiras entre eles.

O gelo acompanha as encostas a partir de Y 88. Uma borda azulada de duas camadas envolve faixas escuras de até quatro blocos. Nos núcleos mais frios, a partir de Y 113, há bolsas de matéria escura líquida sob três blocos de gelo. A Grama das Almas Gelada conserva o identificador `utilitycraft:soul_riverbank` para manter o habitat do Pitch Lizard, inclusive em chunks antigos. Os Sinos de Geada são mais frequentes nessa faixa. A mudança de geração afeta chunks novos.

As texturas de topo usam pesos por bioma. Há seis variações na Floresta, quatro nas Escarpas e três nos Picos. A grama com geada marca a transição para a geleira e não entra na seleção aleatória da grama comum.

As [Escarpas de Âmbar](bioma-escarpas-de-ambar.md) já contam com uma referência regional própria. Usar suas verificações de espaço livre como ponto de partida para ilhas suspensas.

### Recuperar lacunas de versões anteriores

Chunks salvos podem conservar a End Stone entre encostas geradas em versões diferentes. O [comando de recuperação](../BP/scripts/features/environment/repairSoulPeaks.js) só roda quando um operador o solicita, com cheats habilitados. Faça uma cópia do mundo antes de aplicar.

1. No Fim, voe até o centro da área, acima de Y 135, e espere o terreno carregar.
2. Use `/sc:repair_peaks scan`. A prévia mostra quantos chunks estão aptos entre os candidatos e lista as coordenadas X e Z dos seus cantos de menor coordenada. Confira a lista.
3. No mesmo local, use `/sc:repair_peaks apply`. O comando verifica de novo a área de até 11 × 11 chunks centrada no jogador. Repita a prévia para conferir o resultado.

A busca exige cobertura dos Picos em lados opostos, a até três chunks de distância. Uma coluna com grama dos Picos ou gelo já basta para descartar o chunk. A recuperação pula áreas com jogadores na altura da obra, materiais desconhecidos ou vizinhos descarregados. Se a lacuna estiver no limite da simulação, aproxime-se e repita a prévia.

A [entrada por coluna](../BP/features/soul_peaks_column.json) inicializa as coordenadas do Bedrock antes do cálculo do relevo. Na geração natural, a origem é Y 0. Na recuperação, o Y de entrada limita o topo para manter espaço sob as peças da Cidade do Fim. O comando não sorteia árvores nem veios novos. Pode ocupar espaços vazios e substituir plantas de coro. Evite usá-lo em bases ou escavações feitas com os mesmos blocos do terreno natural.

## Atmosfera local

![Geleira nos Picos das Almas à esquerda e salto entre as Escarpas de Âmbar à direita](pics/end-atmosphere.jpg)

Simulação com as texturas do AT e distância de renderização de 12 chunks. Nos Picos e nas Escarpas, a névoa começa a 88% do alcance de cada jogador e só atinge a cor plena no limite da renderização. Com 12 chunks, a transição vai de aproximadamente 169 a 192 blocos. O céu, a luz e o movimento dos fragmentos são aproximações. Conferir no Bedrock com diferentes distâncias de renderização.

- **Picos das Almas** — O horizonte ganha um tom azul-petróleo escuro. O gelo de matéria escura exposto libera trios de fragmentos luminosos que sobem e desaparecem em 2,6 a 4,2 segundos. Para conferir o efeito isolado, usar `/particle utilitycraft:glacier_wisp ~ ~1 ~`.
- **Escarpas de Âmbar** — O horizonte ganha um tom de cobre suave. Durante o salto do Sino Celeste, verificar se a névoa continua sobre o vazio e se a próxima plataforma permanece legível.

![Fragmentos flutuando junto a uma formação de cristal fóssil no Ossuário](pics/ossuary-atmosphere.png)

**Ossuário de Aetherium** — A névoa ameixa ocupa os últimos 9% do alcance de renderização. A poeira sobe das cinzas e do farelo cristalino perto do chão. Colunas de pelo menos oito blocos consecutivos de cristal fóssil ou de ponta de cristal liberam pares de fragmentos junto a uma face exposta. Eles giram e desaparecem em 3,8 a 5,4 segundos. Cada jogador vê no máximo uma emissão de cada tipo por segundo. Para testar os efeitos isoladamente, use `/particle utilitycraft:ossuary_fragment ~ ~1 ~` e `/particle utilitycraft:ossuary_dust ~ ~1 ~`.

A prévia simula o horizonte e os fragmentos a partir do terreno da seed `87013`, perto de X 3441, Y 80, Z 225. Para conferir no jogo, aproxime-se da formação a oeste e depois se afaste até que os fragmentos desapareçam. A atmosfera também funciona em áreas já geradas.

O [script](../BP/scripts/features/environment/endAtmosphere.js) verifica cinco colunas por jogador no Fim a cada dez ticks. Pelo menos duas superfícies características precisam coincidir e superar a contagem de cada outra região. No Ossuário, a busca por cristais verifica até quatro colunas adicionais por segundo, além da amostra atual e de uma coluna recente, que precisa continuar exposta. Construções com esses blocos também podem ativar o efeito. A névoa persiste por até dois segundos fora da região ou dez segundos no ar nas Escarpas, com limite de 48 blocos desde a última detecção. Ao mudar de dimensão, o jogador deve perder apenas a camada do AT. Testar também após reconectar e com dois jogadores em regiões diferentes.

## Cinco estudos de conceito

![Estudos de relevo e cor para os cinco biomas propostos](pics/end-propostas.jpg)

Os estudos usam volumes de 96³ com materiais provisórios. O recorte define o tamanho da amostra. Uma região pode atravessar várias amostras. Cada ambiente deve oferecer uma maneira de colher seu recurso sem combate e uma razão opcional para voltar. Preservar as sete eras, as rotas industriais atuais e os requisitos de Singularidades.

## Recifes de Nácar

![Recifes com margens conectadas e base contínua de Pedra do Fim](pics/nacre-terrace.png)

A [fundação](../BP/feature_rules/nacre_foundation_rule.json) ocupa o vazio sob os recifes com Pedra do Fim. O centro é mais profundo e as extremidades afinam em degraus irregulares até encontrar o relevo existente. A geração calcula a altura de cada coluna a partir das coordenadas do mundo. Duas camadas de Banco Perolado cobrem o interior e formam passagens secas entre as margens. A base surge antes das lagoas e pode ficar exposta nos pontos onde o terreno bloqueia uma bacia.

Cada recife escolhe um perfil regional. O mosaico conserva os oito modelos com pesos iguais. A cadeia de estreitos favorece canais e lagoas gêmeas alinhadas. As coroas concentram atóis no interior e meias-luas nas extremidades. As baías em leque usam deltas ao centro e enseadas com orientações opostas nas laterais. O mesmo perfil altera as ondulações dos bancos. As bacias continuam separadas para conter a água quando uma posição vizinha falha.

Há oito variantes. A lagoa, a meia-lua, o estreito, o atol e o delta se juntam às lagoas gêmeas ligadas por um canal, à enseada em U e à coroa com uma ilhota central. O novo relevo aparece em chunks novos.

**Geração.** A [regra das bacias](../BP/feature_rules/nacre_reefs_rule.json) seleciona uma em cada cinco células da grade de 768 × 256, com centro em X = 768n + 192 e Z = 256m, além de 1.550 blocos da origem. Em cada região selecionada, seis posições centrais e quatro laterais ocupam uma área de até 144 × 192 blocos. As extremidades mudam de lado conforme a região. As posições ficam espaçadas em 48 blocos. Os terraços ocupam inclusive o intervalo de um bloco entre estruturas vizinhas.

Cada modelo ocupa uma caixa de 47 × 36 × 47. A água da bacia principal fica entre Y 66 e 69. Os terraços sobem outros seis ou oito blocos. Nove sondagens descartam posições com terreno alto e a lista de blocos permitidos evita substituir construções de outros materiais. Cada bacia contém sua própria água, com profundidade de um a três blocos. A [sequência de geração](../BP/features/nacre_reef.json) espalha o banco externo e os veios somente depois de posicionar a bacia. Cada bacia recebe nove colônias em três estágios de crescimento. O spawn dos Recifantes depende da margem disponível.

### Enseada das Três Marés

As marés são patamares fixos. A Lagoa, o Estreito e a Enseada têm arcos com pendentes luminosos. Na Meia-Lua, a faixa escura acompanha a espiral da concha. O Atol e as Gêmeas têm fósseis parciais. A Coroa concentra duas lagoas suspensas com quedas para a água de baixo. No Delta, as margens abertas facilitam o cultivo. As oito bacias permitem rotação aleatória.

Na seed de laboratório `-6774901353740565295`, o Bedrock 1.26.70.3 gerou 34 colônias e 41 Gotas da Maré numa amostra de 96 × 96 blocos centrada em X 4032, Z 0. A leitura de Y 50 a 85 encontrou 20 blocos de água corrente e nenhum bloco de água abaixo de Y 64. Chunks já explorados conservam as formações antigas.

### Provisões de exploração

Combine os ingredientes na bancada, em qualquer ordem. Cada receita rende uma unidade, empilhável até 16. É possível consumir os três itens mesmo com a barra de fome cheia.

| Região | Receita | Efeito |
|---|---|---|
| Recifes de Nácar | Dois Nácares do Fim e açúcar → Pastilha de Nácar | Remove Cristalizado e concede Regeneração I por 10 s. A vida desbloqueada volta gradualmente. |
| Floresta Corrompida | Lírio do Crepúsculo, fruta do coro e açúcar → Doce do Crepúsculo | Visão Noturna por 3 min e Velocidade I por 90 s |
| Picos das Almas | Sino de Geada, fragmento congelado de Matéria Escura e açúcar → Bala de Geada | Pressa II por 90 s e Queda Lenta por 30 s |

- Atraia dois Recifantes adultos com Nácar do Fim. Alimente cada um com uma unidade. O filhote acompanha os pais e também aceita Nácar para crescer.
- Na floresta, procure os lírios em grupos e os Cachos do Crepúsculo sob as folhas. O lírio atrai o Bloomling e permite abrir sua flor. As lágrimas continuam funcionando.
- Nos picos, siga os grupos de Sinos de Geada nas encostas frias. Os Sincelos de Geada pendem dos galhos secos. As cabras aceitam tanto os sinos quanto trigo para atração, reprodução e crescimento.
- Os cachos rendem lírios e os sincelos rendem sinos. Com Toque Suave, ambos podem ser levados inteiros como decoração.

### Medições anteriores às Três Marés

**Verificação no servidor.** No Bedrock 1.26.70.3, seed `87013`, dois recortes de 192 × 192 blocos em X 4032, Z 1024 e X 1728, Z 0 contêm nove e oito bacias, respectivamente. As leituras encontraram 7.533 e 5.937 blocos de água parada, sem água corrente. Uma busca na superfície seca com passos de até um bloco alcançou margens de todas as bacias de cada recorte. Essa simulação ignora colisões com vegetação. Os cortes retos nas bordas da imagem delimitam a área amostrada.

### Registro anterior à fundação contínua

![Recifes anteriores em vistas superior, isométrica e laterais](pics/nacre-region.jpg)


### Antes da expansão

![Recifes de Nácar antes e depois da correção, na mesma área da seed 87013](pics/nacre-reefs-bedrock.jpg)

**Verificação no servidor.** Na seed 87013, a área de 96 × 96 blocos ao redor de X 4032, Z 1024 gerou duas bacias com 18 colônias, 24 brotos e 1.348 blocos de água parada. A imagem usa os blocos registrados pelo servidor, com cores e iluminação aproximadas. A varredura de oito áreas em cada uma das seeds 87013, 7777 e 123456 encontrou nove bacias em seis áreas. As outras 18 ficaram sem Banco Perolado.

### Cultivo e testes

Colocar a Colônia de Nácar sobre Pedra de Nácar com água ao lado da pedra, na mesma altura. Dois estágios de 580 a 620 ticks levam cerca de um minuto com a área ativa. Interagir sem agachar com a colônia madura rende um Nácar do Fim. O Verdant Cultivator também colhe sem arrancar a base. Quebrar a colônia permite transportá-la. Combinar uma colônia com quatro nácares na bancada produz duas. O uso no Cryo Reservoir ainda é uma proposta.

**Teste no Bedrock.** Entrar pelos quatro lados em chunks novos e observar as emendas após recarregar. Verificar a retenção da água e o retorno de grupos de dois a cinco Reeflings aos canais. O spawn natural exige Pedra de Nácar com água a até seis blocos na mesma altura. Retirar a água de uma colônia isolada e confirmar que a maturação para. Repetir com matéria escura e com o cultivador.

## Ossuário de Aetherium

A bacia original divide as regiões com três outros perfis. O vale de costelas afasta os rios do eixo e favorece fósseis no corredor seco. O delta abre um braço adicional. O anel de cristais curva o leito ao redor do núcleo e concentra formações cristalinas nas proximidades. A superfície e os marcos calculam as mesmas margens antes de excluir o líquido da área central.

![Distribuição antes e depois da expansão e mapa do Ossuário perto de X 1184, Z −1280](pics/ossuary-distribution.png)

Entre as costelas claras e as agulhas de pontas rosadas, procure uma abertura na encosta de uma elevação coberta de cinzas. Ela leva a uma geoda. A rocha das agulhas é decorativa. As matrizes no interior das geodas são a fonte renovável de fragmentos.

### Distribuição no Fim

O [gerador](../BP/feature_rules/ossuary_terrain.json) reserva quatro em cada 21 pares de células de 768 × 256 blocos, com centros a mais de 1.500 blocos da origem. Antes era um par em 21 além de 2.500 blocos. Os centros antigos permanecem elegíveis. A seleção deixa espaço a oeste para os Recifes de Nácar. A Floresta Corrompida e os Picos das Almas cedem as duas células do par escolhido. **Só chunks novos recebem a mudança.** Podem surgir descontinuidades onde o terreno antigo encontra a nova geração.

Dentro de um raio de 4.096 blocos, o número de centros passou de 4 para 21. Num levantamento de 12.060 pontos a cada 64 blocos entre os raios de 1.024 e 4.096, a distância mediana em linha reta até o centro mais próximo caiu de 1.363 para 611 blocos. O cálculo inclui centros fora do círculo. A seed pode mudar as [formações](../BP/features/ossuary_formations.json) e os obstáculos do percurso. As coordenadas dos centros são fixas.

O terreno tem Ardósia do Ossuário em profundidade, uma faixa de Pedra do Fim, uma camada de Pedra do Crepúsculo, manchas de cinzas e frondas e veios de Aetherium. O rio de Dark Matter corre em Y 69, divide-se em braços e deixa passagens secas entre as margens. Procure essas passagens para evitar a lentidão. As formações evitam o leito, e a área central fica seca para receber uma geoda quando o terreno permite.

- **Ossadas** incluem um leviatã, uma caixa torácica, um crânio e uma sequência de vértebras.
- **Cristais fósseis** formam lâminas chanfradas, leques, coroas, pares inclinados e campos de lascas. Veios rosados percorrem as laterais dos prismas escuros.
- **Geodas** têm uma entrada em rampa. A gruta e a variante com claraboia abrigam uma matriz cada. A câmara dupla abriga duas.

### Transição para as ilhas do Fim

![Cortes verticais do Ossuário antes e depois da extensão da base](pics/ossuary-shore.png)

A Pedra do Fim continua além das cinzas. A camada de Pedra do Crepúsculo diminui de cinco blocos até desaparecer, expondo uma encosta mais baixa que se une ao terreno comum quando há uma ilha próxima. A faixa se estreita perto dos Recifes de Nácar e das Escarpas de Âmbar. Sobre o vazio, a base termina em uma ponta de pedra. Ainda pode haver vãos entre ilhas distantes.

Na seed de laboratório `-6774901353740565295`, os cortes comparam blocos lidos no Bedrock em mundos novos, perto de X 1184, Z −1280. Em Z −1160, a base fechou um vão de 53 blocos. Em Z −1056, a superfície passou a cobrir os 160 blocos do corte com desnível máximo de um bloco entre colunas vizinhas.

### Cobertura do solo

![Frondas, samambaias ósseas e farelo entre as formações do Ossuário](pics/ossuary-ground.jpg)

As samambaias ósseas crescem entre as frondas sobre as cinzas. O farelo cristalino forma manchas de uma ou duas camadas sobre cinzas e Duskstone, longe das fendas úmidas. Junto às bases de cristal, o acúmulo chega a sete camadas. Cada camada tem ⅛ de bloco de altura. Use farelo na face superior para empilhar até oito camadas. Quebrar a pilha devolve todas as camadas. As novas formações e a cobertura surgem em chunks novos.

### Cultivo de Aetherium

![Broto maduro na matriz da geoda central](pics/ossuary-matrix.png)

1. Use uma picareta com Toque Suave para recuperar a matriz. Quebrá-la sem esse encantamento destrói o bloco.
2. Deixe livre o bloco acima dela. A [matriz](../BP/scripts/features/blocks/aetheriumMatrix.js) cria o broto e avança por três estágios visuais, com um intervalo de 60 a 80 segundos por etapa a 20 ticks por segundo. Uma face vazia leva de três a quatro minutos para produzir um broto maduro em área ativa.
3. Interaja com o broto maduro sem se agachar ou quebre o broto para obter um fragmento. A matriz permanece. Brotos jovens não soltam fragmentos.
4. Na bancada, combine [uma matriz, quatro cristais de Aetherium e um bloco de ametista](../BP/recipes/blocks/general/aetherium_budding_matrix.json) para obter duas matrizes.

### Fauna do Ossuário

![Seis habitantes do Ossuário com seus ovos, em escalas diferentes](pics/ossuary-fauna.png)

As seis espécies surgem naturalmente sobre as Cinzas do Ossuário no Fim. O Ossificado também pode surgir nos ossos, e a Flama Prismática e o Cristalino podem aparecer sobre os cristais fósseis. Os três hostis caçam jogadores a partir da dificuldade Fácil. Tanto eles quanto os neutros revidam quando outra criatura os ataca.

| Criatura | Identificador | Encontro |
|---|---|---|
| Ossificado | `utilitycraft:marrowsworn` | Morto-vivo com costelas expostas. O golpe causa lentidão. |
| Flama Prismática | `utilitycraft:prism_flare` | Única fonte da Haste Divina Bruta, uma por abate. Dispara rajadas de três dardos. Cada um deixa um rastro e se estilhaça no primeiro impacto com um bloco ou uma criatura. |
| Litomante | `utilitycraft:geode_caller` | Conjura a até 32 blocos e tenta manter distância. Só luta corpo a corpo durante a recarga, se o alvo estiver a até três blocos. |
| Couraçado do Ocaso | `utilitycraft:duskback` | Neutro, resistente a repulsão. Aceita a aproximação de quem segura uma fronda. |
| Cervo de Cristal | `utilitycraft:shardhart` | Neutro e veloz. Siga o rebanho ou atraia os animais com frondas. |
| Cristalino | `utilitycraft:shardling` | Ofereça fragmentos de Aetherium. Cada tentativa tem 50% de chance de domesticar. Depois, use fragmentos para curar 6 pontos de vida. Pode seguir o dono ou ficar sentado. |

Para reproduzir os Cristalinos, deixe dois adultos domados em pé e próximos. Com a vida cheia, cada um precisa receber um fragmento de Aetherium. O filhote segue os pais e leva 20 minutos para crescer. Oferecer fragmentos acelera o crescimento.

### Verificação do protótipo

Na comparação de três regiões antigas, a área média calculada pelo gerador passou de 147.755 para 191.428 colunas de terreno, um aumento de cerca de 30%. Os centros usados foram (3488, 256), (−2656, −256) e (1952, 2816).

No Bedrock 1.26.70.3, as seeds `87013`, `327706885793721851` e `789012` receberam cinzas e Dark Matter nos três novos centros testados e no centro antigo. Em 11 das 12 amostras de 160 × 160 havia matrizes. Na seed `327706885793721851`, a amostra em (1952, −256) não tinha matriz nesse recorte.

O mapa acima mostra uma região de 576 × 512 da mesma seed em X 1184, Z −1280. As cores distinguem os materiais coletados no servidor. A geoda central continha duas matrizes, em (1188, 79, −1275) e (1196, 79, −1273). A reconstrução encontrou acesso a ambas e três travessias secas entre Z −1408 e Z −1152 com degraus de até um bloco.

#### Registros anteriores à expansão

![Superfície anterior na seed 87013](pics/ossuary-region.png)

No servidor Bedrock 1.26.70.3, a amostra de 480 × 480 em torno de X 3488, Z 256 na seed `87013` continha quatro matrizes. As cinzas se estendiam por 458 × 427 blocos. A matriz central ficava em X 3492, Y 78, Z 265. Uma busca sobre os blocos coletados encontrou caminhos da superfície até as quatro matrizes com dois blocos de altura livre e degraus de até um bloco. As imagens são reconstruções das camadas do bioma a partir dos blocos lidos no servidor, com iluminação simulada e sem a base de Pedra do Fim.

Após a revisão das camadas, uma amostra de 160 × 160 blocos no mesmo centro continha 4.444 pilhas de farelo, 1.820 samambaias e 1.493 frondas. Das pilhas, 570 tinham três a sete camadas. Nenhuma tinha ar logo abaixo. O servidor executou os eventos de nascimento e crescimento. A alimentação do casal e o vínculo do filhote com o dono ainda precisam de teste com jogador.

O [teste automatizado](../tools/test-ossuary.mjs) verifica a reserva das células, o relevo, as ligações entre as regras, as rampas das geodas, o cultivo, os materiais e a localização. O [teste de fauna](../tools/test-ossuary-fauna.mjs) cobre os vínculos entre modelos e animações, os critérios de geração, a domesticação, o ciclo de reprodução e a esquiva da magia. Ainda falta medir a frequência de encontros e testar a domesticação, a exploração a pé e a colheita no cliente. A instalação de pesquisa abandonada e a comparação com fazendas industriais permanecem em estudo.

### Estudo inicial

![Estudo de 96 × 96 × 96 blocos com costelas fossilizadas entre duas geodas](pics/aetherium-ossuary.png)

Uma criatura colossal ficou soterrada no vale. A proposta é que a Essência do Vazio tenha se cristalizado nas fraturas dos ossos por onde se infiltrou a Dark Matter. A ideia vem de duas receitas do AT. O [Catalyst Weaver](../BP/scripts/config/recipes/catalystWeaver.js) combina Pedra do Fim triturada, uma garrafa e Dark Matter para produzir Essência do Vazio. O [Residue Processor](../BP/scripts/config/recipes/residueProcessor.js) recupera dois fragmentos de Aetherium por essência. A origem dos fósseis ainda é uma hipótese narrativa.

O recorte usa as texturas do pacote para Duskstone, minério, bloco cristalino e Dark Matter. As formações inclinadas passam de ameixa escura nas bases a rosa nas pontas. O osso claro destaca as rotas entre as rochas. A iluminação e os blocos experimentais são parte da simulação local.

![Vista do alto da margem, na altura do jogador](pics/aetherium-ribs.png)

## Saque das criaturas do Fim

![Cortes crus e assados, Carne Corrompida e Haste Divina Bruta](pics/end-drops.png)

| Origem | Corte | Fome recuperada após o preparo | Tempo de consumo |
|---|---|---:|---:|
| Porco do Fim | Bisteca do Fim | 10 | 1,6 s |
| Cabra das Almas | Pernil das Almas | 8 | 1,2 s |
| Cervo de Cristal | Filé de Cervo de Cristal | 7 | 0,9 s |
| Couraçado do Ocaso | Costela do Ocaso | 13 | 2 s |

Use fornalha, defumador ou uma das duas fogueiras. A vaca mantém o Bife do Vazio e sua variante dourada. Filhotes de porco e cabra não fornecem carne.

- **Ossificado.** Além de ossos, deixa uma ou duas Carnes Corrompidas. O Processador de Resíduos transforma uma em um couro por 3.400 DE. A carne podre comum continua exigindo quatro unidades.
- **Flama Prismática.** Cada abate fornece uma Haste Divina Bruta além das pontas de cristal. Junte quatro hastes e seis nióbios incandescentes aos demais componentes indicados na Matriz de Kyarium para polir oito Hastes Divinas. O Duplicador rejeita as duas hastes. Essa etapa pertence às ferramentas e armas. A barra e a armadura mantêm as receitas anteriores.
- **Arauto da Fenda.** Deixa duas a quatro pérolas do Ender e concede 25 pontos de experiência quando abatido pelo jogador.
- **Fantasma do Fim.** Deixa uma membrana de fantasma ao morrer. A retirada natural por tempo esgotado não é um abate.

## Ataques especiais do Fim

![Guarda e varredura do Colosso, selo do Arauto e ataques do Litomante e da Flama Prismática](pics/end-spells.jpg)

Prévia em Blender com os modelos e as texturas do pacote. A posição das partículas foi simulada para comparar os avisos. A iluminação e o brilho podem mudar no cliente.

- **Colosso da Geada**. Saia do anel azul antes da onda de gelo (1,1 s). Quando aparecer o arco rosa, passe para trás do Colosso antes da varredura (0,75 s). À distância, os círculos da fenda indicam onde os espinhos vão surgir após um segundo. Na segunda fase, a fenda ganha dois braços laterais. Mesmo na interseção, cada alvo só recebe um golpe.
- **Arauto da Fenda**. A partir de 12 blocos de distância, dois portais anunciam a perseguição. Quebrar a linha de visão antes da travessia interrompe o teleporte. Saia do selo em até 1,2 s ou, se o Arauto erguer os braços de perto, afaste-se mais de quatro blocos para evitar a levitação.
- **Litomante e Flama Prismática**. O círculo no chão fixa a posição da queda do cristal. Há 1,2 s para sair do raio de 1,5 bloco. Durante as rajadas da Flama, use as formações do Ossuário como cobertura.

## Próximos protótipos

### 3. Obsidian Barrens · Ermos de Obsidiana

#### Os Caídos e a Torre de Treinamento

Os Caídos falharam ao Ascender. O Sift os abandonou no Fim. Alguns construíram uma vila em torno das fornalhas, recuperando a escória das fendas para erguer paredes e pavimentar as ruas. Os Campeões continuam a treinar como se ainda pudessem conquistar outra tentativa. A auréola partida é comum aos dois grupos.

Os moradores usam mantos azul-esverdeados, máscaras de osso e incensários. Os Campeões vestem vermelho e carregam malhos e escudos. A auréola partida reaparece na coroa da torre e nas capelas.

##### Vilas

A praça pode ter mercado, poço ou monumento. Dela saem três ou quatro ruas. Bifurcações, curvas e pequenas vielas ligam as casas a oficinas, arquivos e ruínas. Capelas, jardins e santuários fecham os caminhos. As duas plantas residenciais incluem portas, uma ou duas camas e bancadas.

![Mercado, poço e monumento em três vilas geradas pelo Jigsaw](pics/fallen-plazas.jpg)

Os recortes de 109 × 109 blocos mostram a distribuição na seed `-6774901353740565295`. A vila do mercado tem 16 lotes, a do poço tem 17 e a do monumento tem 22. A contagem inclui os edifícios que encerram as ruas e exclui a praça. A terceira vila tem cinco oficinas e três arquivos, mas o mesmo número de casas da primeira.

![Plantas identificando as construções de cada vila](pics/fallen-streets.jpg)

![Interiores de um chalé e um alojamento da vila do mercado](pics/fallen-houses.jpg)

As imagens desta série usam os blocos capturados no Bedrock e os modelos do pacote. A iluminação e as poses foram preparadas no Blender. Os cortes removem partes das paredes e dos tetos. Camas, portas, grades, bancadas e camadas de farelo têm geometria simplificada.

O [script](../BP/scripts/features/mobs/fallen.js) espera a área de sete por sete chunks carregar para chamar `world.structureManager.placeJigsaw`. Os [seis pools](../BP/worldgen/template_pools) combinam 19 peças. Os conectores seguem o modelo da vila das planícies do Bedrock e o formato de [Creator Camp](https://github.com/microsoft/minecraft-samples/tree/main/creator_camp).

Com a geração de criaturas ativa, a vila recebe oito moradores comuns, dois Guardas e dois Mercadores. Cada vaga é preenchida uma vez. Os Guardas usam escudo e perseguem monstros próximos. Os Mercadores levam mochilas e ficam perto da praça. Eles compram escória e pérolas por esmeraldas e vendem tijolos refratários, frutas do coro e fragmentos congelados de Dark Matter. Consulte a [tabela de comércio](../BP/trading/fallen.json).

![Guarda com escudo e Mercador com mochila, de frente e de costas](pics/fallen-roles.jpg)

![Morador e Campeão de frente e de costas](pics/fallen-order.jpg)

##### Torre de Treinamento

A torre ocupa um terraço próprio a 192 blocos a oeste da vila e pode aparecer sem que o jogador visite a praça. A base mede 23 × 23 blocos. A entrada fica em Y 78 e o terraço da recompensa em Y 142. Cada andar abre o próximo encontro depois que todos os seus Campeões forem derrotados em Sobrevivência ou Aventura.

![Exterior, corte e terraço da torre a oeste da vila do mercado](pics/fallen-spire.jpg)

![Oito salas com os grupos de Campeões de cada encontro](pics/fallen-halls.jpg)

| Andar | Y | Campeões | Prova |
|---|---|---|---|
| 1 | 78 | 1 | Salão de entrada |
| 2 | 86 | 2 | Velocidade entre quatro pilares |
| 3 | 94 | 2 | Resistência e cobertura baixa |
| 4 | 102 | 3 | Um Campeão com força junto ao altar |
| 5 | 110 | 3 | Velocidade entre duas fileiras de pilares |
| 6 | 118 | 3 | Resistência e barricadas com passagens |
| 7 | 126 | 4 | Pilares e muretas, um Campeão com força |
| 8 | 134 | 4 | Velocidade e resistência, um Campeão também com força |

Os efeitos duram 20 segundos. Mantenha livre o espaço acima do selo de obsidiana chorona no terraço. Após a última vitória, subir ao topo libera um baú compartilhado por torre. Ele contém escória, fragmentos de Aetherium e Dark Matter Congelados, pérolas e frascos de experiência.

Na seed `-6774901353740565295`, teste a vila em X 2072 Z 136 e a torre em X 1880 Z 136. As [vilas antigas](pics/fallen-jigsaw.jpg) conservam a [torre de quatro andares](pics/fallen-tower-trials.jpg) e o progresso anterior. Para reconstruir e verificar as peças a partir da raiz do projeto, execute `python tools/build_fallen.py` e `python tools/check_fallen_jigsaw.py` com nbtlib e NumPy.

#### Protótipo no Bedrock

A [regra](../BP/feature_rules/barrens_rule.json) escolhe uma em cinco células candidatas à Floresta Corrompida além de 1.600 blocos da origem. O Ossuário tem prioridade. A área de cálculo mede 512 × 256 blocos, com bordas irregulares de Pedra do Fim sob o terreno. O arco central passa sobre uma faixa fria. Os veios vermelhos emitem luz e brasas. Pisar continuamente na Crosta Incandescente causa um ponto de dano por segundo, exceto com resistência ao fogo ou fora de Sobrevivência e Aventura.

Na seed de laboratório `-6774901353740565295`, procure o arco em X 1984 Z 128 ou X -1856 Z 1408 em chunks novos do Fim. A geração não reconstrói chunks antigos.

Ao lado das fraturas, procure as manchas cor de cobre. O [Cadinho Industrial](../BP/scripts/config/recipes/industrialCrucible.js) transforma quatro Escórias Vitrificadas em quatro Tijolos Refratários por 6.400 DE, sem produzir lava. Os tijolos são decorativos nesta etapa.

#### Estudo visual original

![Recorte conceitual dos Ermos com uma frente de pilares fendidos, um arco e veios incandescentes](pics/obsidian-barrens.jpg)

**Estudo de terreno de 128 × 128 blocos por 96 de altura.** O volume foi construído em voxels e renderizado no Blender com texturas de 16 × 16. A luz refletida, o brilho e parte dos materiais são provisórios. O recorte tem faces retas porque atravessa a ilha. A imagem antecede a implementação no Bedrock.

#### Do primeiro pilar à escória

À distância, a referência é uma massa de colunas negras quebradas em alturas diferentes. Procure a abertura entre dois paredões. O caminho por baixo do arco leva ao encontro das fraturas. Caminhar pelas cristas frias permite contorná-las e chegar à outra margem. Os pontos cor de cobre na borda indicam Escória Vitrificada.

![Corredor junto ao arco e depósito de escória na margem da fratura](pics/obsidian-barrens-path.jpg)

- **Orla fria.** A Pedra do Fim sobe sob as placas de Pedra do Crepúsculo. A cobertura escurece aos poucos. Costelas baixas de Pedra Vitrificada oferecem as primeiras coberturas. O jogador pode recolher escória nos veios periféricos antes de entrar no corredor principal.
- **Paliçadas.** Agrupar as colunas em paredões largos e assimétricos. Cortar o topo em planos diagonais deslocados, com degraus, entalhes e arcos incompletos. Estender os veios escuros pelas laterais para evitar uma ponta arredondada de cor diferente. Usar um núcleo de obsidiana e faces de Pedra Vitrificada estriada para que só parte da formação exija a mineração lenta da obsidiana. Reservar pelo menos uma passagem lateral a cada encontro de paredes.
- **Fraturas.** O vermelho marca uma crosta sólida. O calor aparece em linhas finas, sobe por algumas colunas e se apaga nos pontos onde é possível cruzar. Testar dano apenas pelo contato prolongado com o bloco aceso. A escória cobreada fica na rocha fria ao lado. Concentrar as partículas de brasa nas junções e manter a neblina vinho fraca o bastante para enxergar as saídas.

#### Dorso de Brasa · Cinderback

O Dorso de Brasa aparece em grupos de um ou dois sobre Pedra Vitrificada, Crosta Queimada e Escória Vitrificada. As placas escuras se levantam e a cabeça baixa durante a investida. Saia da linha de ataque e use os pilares como cobertura. A criatura também contra-ataca agressores e pode atacar corpo a corpo nos intervalos entre investidas.

O protótipo usa a investida nativa do Bedrock com alcance de oito blocos e intervalo de seis a dez segundos. Tem 40 pontos de vida, rende oito pontos de experiência em abates do jogador e solta uma ou duas Escórias Vitrificadas.

#### Fundição Lacrada e Carcereiro dos Ermos · proposta

Nas ocorrências maiores, um par de sulcos incandescentes sob o arco conduz à porta da Fundição Lacrada. Pelas grades, o jogador vê o cofre e o Carcereiro de pé entre duas fileiras de fornalhas. A estrutura e o elite ainda não aparecem no estudo de terreno.

O Carcereiro arrasta uma laje de obsidiana como escudo. Ao fincá-la no chão, acende as juntas de duas faixas do piso antes de liberar uma onda de calor. A faixa fria dá acesso ao flanco. Quem preferir ficar longe pode usar os pilares como cobertura e mirar nas costas expostas quando o elite erguer a laje. A cada golpe, alternar a direção das faixas e preservar uma rota de fuga.

Testar **160 pontos de experiência** por vitória atribuída ao jogador. A derrota destranca apenas o cofre daquela fundição. Persistir a vitória e o saque por estrutura para que recarregar a área não recrie o guardião nem reponha o conteúdo. O primeiro lote de teste inclui 8–12 Escórias Vitrificadas, 4–8 pérolas do End, 2–4 fragmentos de Dark Matter Congelados e um sorteio entre nióbio e fragmentos de Aetherium. A Haste Divina Bruta continua exclusiva da Flama Prismática.

#### Limites da amostra e teste de geração

![Vistas superior e laterais do mesmo volume dos Ermos](pics/obsidian-barrens-views.jpg)

A partir do canto de Pedra do Fim, uma busca em três dimensões alcançou as quatro bordas, a passagem sob o arco e 83 dos 98 blocos de escória com espaço para ficar em pé. A busca exige dois blocos livres, passos de até um bloco de altura e movimentos nas quatro direções, sem pisar na crosta acesa. Não simula combate nem a movimentação de um jogador no cliente. A quantidade de escória serve ao estudo de visibilidade. Ajustar o rendimento depois de medir a coleta no jogo.

### 4. Pale Wastes · Desertos Pálidos

- Orientar cristas de Pale Stone em faixas lilases. Abrir cavidades transversais que permitam cruzar as elevações. Usar colunas claras perto das entradas para guiar o jogador.
- Coletar fragmentos de Resonant Quartz em cavidades. Testar quatro por cristal na bancada ou no Compactor. Duplicar apenas o fragmento bruto. Um cristal e um nióbio formariam um adaptador opcional de eficiência para a Resonance Probe.
- O Pallid Skitter se esconde entre colunas e foge em arrancadas. Manter nióbio comum aqui e a vantagem de mineração densa nos Picos.
- **Aceite.** Localizar uma entrada sem a sonda, sair por outra abertura e comparar energia por varredura com e sem adaptador usando a mesma área.

### 5. Fractured Expanse · Expansão Fraturada

- Posicionar ilhas índigo no vazio, com alturas desencontradas e pares de pontas de pontes orientadas entre si. Manter núcleos suspensos ao alcance de plataformas sólidas. Reservar as caixas das formações antes de detalhar os fragmentos.
- Extrair Gravitic Shards com picareta de Aetherium. Testar quatro fragmentos, dois nióbios e uma Basic Containment Cell para a Gravitic Anchor, melhoria de alcance do Niobium Grapple. Avaliar duplicação bruta após a descoberta.
- A Drift Ray plana entre ilhas e foge quando atacada. O primeiro percurso precisa funcionar sem montaria, gancho ou élitros.
- **Aceite.** Chegar e voltar com blocos comuns. Testar a rota novamente com uma ilha intermediária ausente. Descartar trechos de ponte que apontariam para uma formação suprimida.

## Geração e validação comuns

1. Mapear as células de 768 × 256 da Floresta e dos Picos e as faixas de Âmbar. Preservar as máscaras atuais no primeiro teste. Procurar áreas restantes com suporte para os quatro primeiros ambientes e espaço vazio para o último. Medir a frequência real antes de fixar pesos.
2. Escolher candidatos por coordenadas com ordenação determinística. Resolver sobreposição entre vizinhos antes de colocar estruturas. Limitar os testes de chão e espaço aos candidatos. Evitar varreduras contínuas por script.
3. Se as áreas livres forem insuficientes, comparar a cobertura com uma variante que redistribua células inteiras em chunks novos. Medir distância ao primeiro recurso, áreas cortadas e continuidade com chunks antigos antes de adotar a alteração.
4. Validar em pelo menos três seeds, nos dois sinais de X e Z e entrando por lados opostos. Registrar tempo de geração, vazamento de fluidos, superfícies de spawn e acesso sem combate. Conferir separadamente as superfícies colocadas pelo jogador.
