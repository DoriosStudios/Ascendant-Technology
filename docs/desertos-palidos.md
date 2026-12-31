# Desertos Pálidos

## Localização

Em chunks novos do Fim, procure os centros X 480, Z 1536 e X 480, Z −1536. A seleção é espacial e independe da seed. A pedra vanilla no entorno e as criaturas presentes podem variar.

Cada região candidata cobre 768 × 1024 blocos. O eixo longo acompanha Z. A regra escolhe uma coluna em três, com lacunas adicionais, e exclui centros a até 1500 blocos da origem. A congruência garante que as duas metades não pertençam ao Ossuário. As bordas leste e oeste preservam as faixas de Âmbar e Nácar. As regras dos Picos, dos Ermos, das vilas, da floresta e da vegetação externa compartilham a reserva.

A simulação em cinco fases cobre em média 301.080 posições horizontais, incluindo a borda. O teste de proximidade amostra uma grade de 128 blocos dentro de X/Z ±8192, fora do raio central. Mede distância ao centro mais próximo em qualquer direção. Rotas retas podem passar entre as formações.

## Encontros

- O **Escorpião do Eco** nasce naturalmente na areia do deserto e pode ficar enterrado. Aproxime-se agachado. Movimento no solo, uma aterrissagem ou a quebra de blocos podem revelar a emboscada. A animação de saída dura 1,8 segundo antes de habilitar o ataque. A ferroada aplica veneno.
- O **Corredor Pálido** evita jogadores e escorpiões.
- A **Mariposa do Véu** paira perto das formações, inclusive em cavidades. Segue quem segura um fragmento de quartzo ressonante.

Quatro fragmentos formam um cristal na bancada. O adaptador da sonda continua no planejamento.

## Validação

Execute `node --test tools/test-pale-*.mjs tools/test-ascent-risk.mjs`. No Bedrock, compare a travessia agachado e em corrida, recarregue um chunk com uma emboscada e observe a primeira pinçada. Confira as passagens perto do terreno vanilla e a altitude do Fantasma durante a órbita e o mergulho.

## Relevo regional

Em chunks novos, a mesma região combina trechos de cordilheira, mesas entre dunas, anfiteatros abertos e cristas fragmentadas. O campo espacial da coluna calcula os quatro pesos antes de arredondar a altura. O quartzo continua na primeira camada sobre os vãos. Um segundo conjunto de cortes abre as formações novas.

Para comparar mudanças, amostre X 288–671 e Z 1024–2047. Conte apenas as colunas aceitas por `pale_column`. Uma crista tem elevação adicional de pelo menos 12 blocos e teto acima do vão. A simulação dessas regras sem relevo vanilla cobre cerca de 9,5% da área com cristas. Vãos de três blocos indicam locais para verificar a pé, sem garantir uma rota completa.
