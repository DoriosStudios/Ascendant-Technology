# Escarpas de Âmbar

Bioma laranja-dourado do Fim para o Ascendant Technology. O nome é provisório. O objetivo é criar uma paisagem de escarpas, mesetas e arcos erodidos, com vegetação quente e passagens abertas entre as formações.

## Geração regional

A região usa a grade de 768 × 256 blocos do Fim externo. A regra `amber_cliffs_region_rule` escolhe a faixa livre do lado das Planícies Corrompidas, entre o limite da célula e o início da cobertura vegetal. O centro de referência da grade deve ficar a mais de 1.500 blocos da origem. O teste vale para a região inteira.

Em espaço livre, nove formações ocupam uma área de 95 × 159 blocos. A orientação das estruturas varia. As posições, a inversão do traçado e a altura relativa são calculadas a partir das coordenadas da região. Cada formação usa uma caixa de 31 × 29 × 31 blocos. Os centros das caixas vizinhas ficam separados por pelo menos 32 blocos em um dos eixos horizontais.

| Tipo em `at_ac_kind` | Estrutura | Posições | Papel na paisagem |
| --- | --- | ---: | --- |
| 1 | `arch` | 1 | Arco central e referência visual |
| 2 | `terraces` | 2 | Mesetas com caminhos entre paredões |
| 3 | `grove` | 2 | Bosques baixos de Braseiras |
| 4 | `spires` | 2 | Agulhas de rocha nas laterais |
| 5 | `steps` | 2 | Sequências de ilhotas nas extremidades |

O valor zero indica um chunk sem formação. Apenas as posições selecionadas consultam a altura em nove pontos. Se houver terreno em uma amostra, a geração ignora aquela posição. Cada estrutura ainda exige apenas ar na área de colocação. Com isso, as regiões podem ter clareiras ou aparecer parcialmente. O teste de altura não garante uma distância mínima das Cidades do Fim.

## Materiais e vegetação

- Criar uma cobertura própria de cor ocre, com tufos âmbar esparsos e faixas douradas em rocha exposta. Testar os tiles de topo em uma grade 3 × 3 para conferir as emendas nos dois eixos.
- Colocar árvores baixas ou arbustos retorcidos nas repisas protegidas. Usar troncos escuros com madeira quente no corte e agrupamentos de folhagem clara. Concentrar vegetação em bolsões para manter as paredes de pedra legíveis à distância.
- Usar reflexos dourados em pequenos pontos. A leitura do bioma deve vir primeiro do relevo e dos materiais.

## Fauna e exploração

- Experimentar um pequeno herbívoro de repisa que vive em bandos e se afasta quando nota o jogador.
- Experimentar um predador territorial que observa da parte alta das escarpas e desce por trajetos acessíveis antes de atacar. Delimitar a área de caça para o jogador poder escapar.
- Deixar a função dos drops em aberto até confirmar se o material âmbar terá uma rota de fabricação ou um uso ambiental.

## Validação

Execute `node --test tools/test-amber-cliffs.mjs` na raiz. O teste avalia as expressões da regra, a distribuição em coordenadas positivas e negativas, a ausência de sobreposição e o descarte individual de posições ocupadas.

Em um mundo de teste, explore chunks inéditos no Fim externo. A área de X 1536 a 1630 e Z 48 a 206 é um exemplo de região candidata. A ocupação depende da semente do mundo. Confira o percurso entre ilhas, as emendas, a distância das estruturas vanilla e o custo de geração em sequência.
