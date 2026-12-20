# Geração natural de criaturas no Fim

O Bedrock consegue gerar fauna do AT sem ninhos nem reposição por script. As 18 regras da versão atual usam `minecraft:spawns_on_surface`. Em áreas cobertas, faltava uma condição com `minecraft:spawns_underground`. Essa distinção também importa em ilhas que ficam sob outras ilhas.

## Ensaio

Usei o Bedrock Dedicated Server 1.26.70.3 com a seed `-6774901353740565295`, dificuldade Normal, simulação de quatro chunks e `doMobSpawning` ativo. Em mundos novos de laboratório, um jogador simulado em Criativo permaneceu na posição de teste. Registrei os eventos de criação com `world.afterEvents.entitySpawn`. Os números representam eventos durante o período de observação. Uma manada pode produzir vários eventos na mesma coordenada.

Nas duas configurações, a cópia de teste conserva o registro dos componentes de bloco e desativa o tick dos ninhos, a reposição de fauna, a visita aos assentamentos e o risco de ascensão. Os filtros especiais de costa e relevo continuam ativos. O projeto principal mantém o comportamento original.

### Superfície

Em 960 ticks sobre uma plataforma descoberta de 96 × 96 blocos a Y 182, metade de Grama Corrompida e metade de Cinzas do Ossuário, as regras originais produziram três vacas do Fim, dois Hushlings, dois Cervos de Cristal, quatro Ossificados e uma Flama Prismática. Também apareceram 13 Endermen.

### Caverna gerada pelo mundo

O jogador entrou em X 3453 Y 42 Z 231 e se acomodou em Y 40. Cada observação durou 800 ticks. Separei os eventos abaixo de Y 65 dos que aconteceram na superfície.

| Configuração | Ossificados | Flamas Prismáticas | Cristalinos | Total subterrâneo |
|---|---:|---:|---:|---:|
| Controle com as regras originais | 0 | 0 | 0 | 0 |
| Protótipo, primeira rodada | 1 | 4 | 2 | 7 |
| Protótipo, segunda rodada | 2 | 2 | 2 | 6 |

Na segunda rodada, os seis eventos ocorreram sobre Cinzas do Ossuário entre Y 38 e 43. No controle, houve três eventos da fauna do AT na superfície. A amostra confirma que a geração subterrânea funciona, mas é pequena para estimar frequência por bioma.

### Terrenos cobertos

Em plataformas de 96 × 96 blocos com teto de Pedra do Fim, observei 640 ticks por configuração. Em Y 53, a Grama Corrompida recebeu porcos do Fim e Bloomlings. Em Y 121, sobre Grama de Âmbar, apareceram Cabras das Almas e Fraturantes. Esses ensaios verificam a elegibilidade dos pisos sob cobertura. A densidade em florestas e arquipélagos naturais ainda precisa de medições em outras seeds.

## Protótipo

As nove condições adicionais preservam as regras de superfície, os grupos, a dificuldade e os pesos de cada espécie. O limite de densidade subterrânea por regra é o menor valor entre quatro e o limite de superfície original.

| Ambiente | Espécies | Pisos elegíveis sob cobertura |
|---|---|---|
| Ossuário | Ossificado, Flama Prismática, Cristalino | Cinzas e osso mineralizado entre Y 30 e 64. A Duskstone também ocorre em outros biomas e foi excluída. |
| Floresta | Vaca, porco, Bloomling, Hushling | Grama Corrompida |
| Âmbar | Cabra das Almas, Fraturante | Grama de Âmbar. O Fraturante também aceita os dois folhelhos. A cabra mantém Y 76–190. |

Minha recomendação é usar as regras nativas para a fauna comum. Antes de retirar a reposição, medir encontros em percursos de exploração e no retorno a chunks já visitados. Ninhos ainda permitem manter um par persistente por setor. As regras nativas não garantem esse número. Os encontros da torre, os moradores das vilas e a perseguição por altitude dependem de eventos próprios.

## Reprodução em cópias de desenvolvimento

Na raiz do repositório, execute os comandos abaixo com Python 3.9 ou superior. Use cada BP separadamente com o RP correspondente em mundos descartáveis. As cópias mantêm os identificadores originais e os destinos devem ser novos.

```sh
python tools/build_spawn_trial.py --control builds/controle/BP
python tools/build_spawn_trial.py builds/experimento/BP
python tools/test_spawn_trial.py
```

O [gerador](../tools/build_spawn_trial.py) prepara apenas os pacotes. O jogador simulado e a coleta de eventos pertencem ao ensaio do servidor. Para repetir a observação manualmente, mantenha um jogador parado pelo mesmo período em cada mundo, sem invocar entidades. Compare as criaturas que aparecem na galeria e no terreno acima.
