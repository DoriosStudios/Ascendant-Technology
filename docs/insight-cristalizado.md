# Cristalizado no Insight

Alyx, o Ascendant Technology já calcula o bloqueio e limita a cura no servidor. O Insight precisa representar as metades indisponíveis na barra de vida e exibir o tempo do efeito. O jogador continua com o mesmo máximo de vida no componente do Bedrock.

## Leitura do estado

Use a integração de efeitos que já recebe as atualizações do StatsCore. A chamada direta é `DoriosAPI.insight.effects.replace(target, effects, "ascendant.statscore")`. Entre pacotes, o evento é `insight:effects_send_v1`, com compatibilidade para `insight:custom_effects_send_v1`. Todos os caminhos entregam a mesma lista.

Exemplo com cinco meios corações cristalizados. O trecho mostra os campos relevantes da mensagem.

```json
{
  "targetId": "42",
  "playerId": "42",
  "namespace": "ascendant.statscore",
  "action": "replace",
  "effects": [{
    "id": "crystallized",
    "name": "Crystallized",
    "icon": "crystallized",
    "polarity": "debuff",
    "level": 1,
    "displayMode": "charges_and_duration",
    "currentCharges": 5,
    "maxCharges": 20,
    "expiresAtTick": 1900,
    "remainingTicks": 1800,
    "persistent": false
  }]
}
```

- Filtre pelo jogador, pelo namespace e pelo ID. Use **Cristalizado** em português e **Crystallized** em inglês.
- Guarde o último valor de `currentCharges` como total absoluto. Uma carga corresponde a 1 HP, ou meio coração. O StatsCore repete o estado a cada 40 ticks. Somar mensagens duplicaria o bloqueio.
- Use `remainingTicks` para a contagem local a partir do recebimento. Um segundo de jogo equivale a 20 ticks. Quando o contador zerar ou um novo `replace` desse namespace omitir o efeito, remova a camada de cristal. Descarte o cache na morte e na saída.
- `maxCharges` registra o máximo no momento do golpe. Consulte `minecraft:health.effectiveMax` a cada alteração de vida máxima. Mantenha os corações dourados de absorção em uma camada separada.
- O comando pode enviar zero cargas. Exiba o efeito e o tempo, mantendo os corações intactos até o primeiro ataque válido.

## Desenho das metades

Numere as metades da vida vermelha a partir de zero, seguindo a ordem de preenchimento em todas as fileiras. Reserve as últimas posições para os cristais. Preserve a vida ainda presente quando o arredondamento ou uma mudança de máximo causar sobreposição. Um contorno lilás sobre a metade preenchida pode sinalizar esse caso.

```js
function heartHalves(health, effect) {
    const total = Math.floor(health.effectiveMax);
    const locked = Math.min(Math.max(0, total - 1), Math.max(0, effect?.currentCharges ?? 0));
    const firstCrystal = total - locked;
    return Array.from({ length: total }, (_, i) => ({
        heart: Math.floor(i / 2),
        side: i % 2 === 0 ? "left" : "right",
        filled: i < Math.ceil(health.currentValue),
        crystal: i >= firstCrystal,
    }));
}
```

Com 20 HP máximos e 5 bloqueados, a cura para em 15 HP. Com 12 HP atuais, desenhe seis corações vermelhos, o sétimo vazio, o oitavo com a metade esquerda vazia e a direita cristalizada, e os dois últimos inteiramente cristalizados. Ao curar até 15, a metade esquerda do oitavo fica vermelha. Ao expirar, os cristais ficam vazios até a próxima cura.

## Teste no Bedrock

1. Em sobrevivência, use `/sc:effects crystallized @s 90` e confira o temporizador de 1 minuto e 30 segundos. Para conferir cinco metades sem armadura ou absorção, use `/damage @s 5 entity_attack`. Confira a perda real de vida antes de comparar com o HUD.
2. Receba outro golpe comum. A quantidade aumenta e o prazo original continua. Os golpes do Escorpião do Eco e os projéteis da Flama Prismática aplicam o efeito desde o primeiro acerto válido e renovam o prazo. Um ataque precisa retirar pelo menos 1 HP real. O AT arredonda cada perda para o inteiro mais próximo.
3. Verifique veneno, queda e absorção. Esses danos não aumentam o contador. Uma cura deve recuperar a parte disponível mesmo enquanto o efeito estiver ativo.
4. Teste outra fileira com vida extra, dois jogadores com valores diferentes, reconexão, morte e expiração. Confira também se o restante da lista de efeitos continua visível.
5. Para reproduzir os testes de integração do AT, execute `node --test tools/test-crystallized.mjs` na raiz do repositório.

A referência de envio está em [insightBridge.js](../BP/scripts/ATCore/StatsCore/effects/insightBridge.js). O cálculo de vida fica em [crystallized.js](../BP/scripts/ATCore/StatsCore/effects/crystallized.js).
