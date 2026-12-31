# Desertos Pálidos

## Localização

Em chunks novos do Fim, use como referências as coordenadas X 480, Z 1536 e X 480, Z −1536. A seleção é espacial e independe da seed. A pedra vanilla no entorno e as criaturas presentes podem variar.

Cada região candidata cobre 768 × 1024 blocos. O eixo longo acompanha Z. A regra escolhe uma coluna em três, com lacunas adicionais, e exclui centros a até 1500 blocos da origem. A congruência garante que as duas metades não pertençam ao Ossuário. As bordas leste e oeste preservam as faixas de Âmbar e Nácar. As regras dos Picos, dos Ermos, das vilas, da floresta e da vegetação externa compartilham a reserva.

Na simulação de nove regiões, a área média passou de 301.629 para 411.148 colunas, incluindo a borda. O deserto avança principalmente para oeste e recua perto dos recifes. As linhas candidatas de Nácar ficam em Z = 512 × coluna regional + 1280 × n, para n inteiro. A reserva considera a linha mais próxima e a exclusão central de Nácar. O teste de proximidade amostra uma grade de 128 blocos dentro de X/Z ±8192, fora do raio central. Mede distância ao centro mais próximo em qualquer direção. Rotas retas podem passar entre as formações.

## Encontros

- O **Escorpião do Eco** nasce naturalmente na areia do deserto e pode ficar enterrado. Aproxime-se agachado. Movimento no solo, uma aterrissagem ou a quebra de blocos podem revelar a emboscada. A animação de saída dura 1,8 segundo antes de habilitar o ataque. A ferroada aplica veneno.
- O **Corredor Pálido** evita jogadores e escorpiões.
- A **Mariposa do Véu** paira perto das formações, inclusive em cavidades. Segue quem segura um fragmento de quartzo ressonante.

Quatro fragmentos formam um cristal na bancada. O adaptador da sonda continua no planejamento.

## Validação

Execute `node --test tools/test-pale-*.mjs tools/test-ascent-risk.mjs`. No Bedrock, compare a travessia agachado e em corrida, recarregue um chunk com uma emboscada e observe a primeira pinçada. Confira as passagens perto do terreno vanilla e a altitude do Fantasma durante a órbita e o mergulho.

## Relevo regional

A areia acompanha ondulações baixas. Cada formação usa coordenadas deformadas em duas escalas para variar a distância até as vizinhas, a orientação e a largura. A elevação se anula antes da borda de cada setor. Alguns setores permanecem livres. Cordilheiras, mesas, anfiteatros e cristas fragmentadas compartilham o mesmo piso. O quartzo continua na primeira camada sobre os vãos.

Para comparar, amostre X 0–767 e Z 1024–2047 em chunks novos. Na simulação sem terreno vanilla, a área ocupada passou de 297.781 para 447.365 colunas. O maior quadrado sem elevação adicional com piso a partir de Y 62 e desnível de até cinco blocos passou de 40 × 40 para 189 × 189. O novo quadrado fica em X 280–468 e Z 1229–1417.

O teste conta formações com pelo menos 100 colunas contíguas por face e elevação de 12 blocos ou mais. Para medir a largura, usa o maior quadrado inscrito na projeção horizontal de cada formação. Confira no jogo as passagens, o quartzo e a junção com chunks antigos.
