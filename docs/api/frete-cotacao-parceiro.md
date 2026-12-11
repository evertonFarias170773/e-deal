# API de cotação de frete para o portal do cliente

Esta API cota o frete de **um pedido do Vibe para um CEP novo**. Ela serve para o portal mostrar ao cliente o valor do frete antes de ele confirmar a troca de endereço.

Ela **só calcula**: não grava nada no Vibe. Não muda o pedido, o frete escolhido nem as cobranças. Quem aplica o frete novo ao pedido é o Vibe, depois da confirmação.

---

## Endereço

```
POST https://<endereço-do-vibe>/api/v1/parceiros/frete/cotar
Content-Type: application/json
```

Chame do **servidor** do portal, nunca do navegador do cliente: a chamada leva a sua chave.

---

## Como autenticar

Toda chamada precisa do cabeçalho **`x-api-key`** com a chave que o Vibe entregou ao portal.

```
x-api-key: <sua-chave>
```

Cuidados com a chave:

- Guarde a chave no servidor do seu sistema, nunca em página de navegador ou aplicativo instalado no celular.
- Não mande a chave por e-mail nem por mensagem. Se ela vazar, peça uma nova: a antiga deixa de valer.
- O Vibe não registra a chave em log, nem inteira nem em pedaço.

---

## O que enviar

```json
{
  "pedido": 26638,
  "token": "aB3xY9",
  "cep": "95020-000"
}
```

| Campo | O que é |
|---|---|
| `pedido` | Número do pedido no Vibe, o mesmo do link do cliente. |
| `token` | O token do link do cliente desse pedido, o mesmo que o portal já usa para abrir o pedido. |
| `cep` | O CEP novo, com ou sem traço (8 dígitos). |

Só esses três campos são lidos. **Peso, itens, valor e origem saem do pedido, no Vibe.** Qualquer outro campo enviado (peso, valor, cidade…) é ignorado.

---

## Exemplo de chamada

```bash
curl -s https://<endereço-do-vibe>/api/v1/parceiros/frete/cotar \
  -H "x-api-key: <sua-chave>" \
  -H "Content-Type: application/json" \
  -d '{"pedido": 26638, "token": "aB3xY9", "cep": "95020000"}'
```

---

## Exemplo de resposta (200)

Os valores abaixo são **ilustrativos**.

```json
{
  "ok": true,
  "pedido": 26638,
  "cep": "95020000",
  "opcoes": [
    { "transportadora": "Correios SEDEX", "servico": "SEDEX", "valor": 15.64, "prazo": "1 dia útil", "observacao": null },
    { "transportadora": "Transportadora São Miguel", "servico": "SÃO MIGUEL", "valor": 59, "prazo": "Sob consulta", "observacao": null },
    { "transportadora": "VEPPO", "servico": "VEPPO", "valor": 46.97, "prazo": "Sob consulta", "observacao": null },
    { "transportadora": "Retira no Balcão", "servico": "Retirada no local", "valor": 0, "prazo": "A combinar", "observacao": null }
  ],
  "nao_cotaram": []
}
```

---

## O que cada campo significa

| Campo | O que é |
|---|---|
| `pedido`, `cep` | O pedido e o CEP cotados (CEP só com números). |
| `opcoes` | As opções de frete, uma por card. |
| `opcoes[].transportadora` | Nome da transportadora. |
| `opcoes[].servico` | Serviço, por exemplo `SEDEX`, `ECOMM`, `AZUL EXPRESSO`, `SÃO MIGUEL`, `VEPPO`. |
| `opcoes[].valor` | Valor do frete em reais. |
| `opcoes[].prazo` | Prazo em texto. Pode ser "Sob consulta" (São Miguel, Motoboy, VEPPO). |
| `opcoes[].observacao` | Nas opções da Azul vem "retirada na unidade da Azul": mostre junto do card, porque o cliente retira a mercadoria na unidade. Nas demais vem `null`. |
| `nao_cotaram` | Fonte que devia ter cotado e falhou, com o motivo (`{ "fonte": "Azul Cargo", "motivo": "não respondeu" }`). Não mostre essa fonte como R$ 0,00. Transportadora que não atende o CEP simplesmente não aparece. |

A resposta não traz dados do cliente, do pedido nem de cobrança.

Sobre as opções:

- **"Retira no Balcão" vem sempre**, com valor zero. Se for a única opção, o frete para esse CEP não foi cotado.
- Azul: só fora do RS e só em cidade com unidade da Azul que aceite o serviço.
- VEPPO: só em cidades do RS que ela atende e em que o Vibe já tem a distância calculada. Nas demais, ela não aparece.
- Cada transportadora tem até 12 segundos para responder. A chamada inteira leva normalmente de 1 a 3 segundos e nunca passa de 30.

---

## Códigos de resposta

| Código | `codigo` | Quando acontece | O que fazer |
|---|---|---|---|
| **200** | — | Deu certo. | Mostre as opções. |
| **400** | `DADOS_INVALIDOS` | Corpo fora do formato: pedido, token ou CEP inválido. O motivo vem em `erro`. | Corrija a chamada. |
| **401** | `NAO_AUTORIZADO` | Chave ausente ou errada. | Confira o cabeçalho `x-api-key`. |
| **404** | `NAO_ENCONTRADO` | O token não é desse pedido, o link está desativado ou o pedido não existe. A API não diz qual dos três. | Confira o pedido e o token do link. |
| **422** | `SEM_PESO` | O pedido ainda não tem peso para cotar. | Não há valor de frete para mostrar agora. |
| **422** | `RECUSADO` | CEP inexistente. O texto vem em `erro`. | Peça ao cliente para conferir o CEP. |
| **429** | `LIMITE` | Muitas consultas em pouco tempo: **60 por minuto** para a sua chave, ou 30 por minuto por endereço de origem. | Espere o tempo de `Retry-After` (em segundos) e tente de novo. |
| **503** | `INDISPONIVEL` | Falha do lado do Vibe. | Tente de novo em alguns minutos. Se continuar, avise o Vibe. |

Todas as respostas de erro têm o mesmo formato:

```json
{ "ok": false, "codigo": "NAO_ENCONTRADO", "erro": "Pedido ou token não conferem." }
```

---

## Para quem mantém o Vibe

- Rota: `src/app/api/v1/parceiros/frete/cotar/route.ts`; conferência do link, peso e valor em `src/features/integracoes/imposition/frete-cotacao.server.ts`.
- **Chave:** variável **`IMPOSITION_FRETE_KEY`** no servidor (Vercel). Sem ela configurada, toda chamada recebe 401. É separada das chaves da Lisiton e do link de pagamento; a rota do site não tem chave. A chave é comparada em tempo constante (SHA-256 antes do `timingSafeEqual`).
- **Só leitura:** a rota não grava em banco nada, nem o contador do limite do site (`site_frete_consumir`). Lê `pedidos_links_cliente` (mesmo par número + token + `ativo` de `link_cliente_pedido`), `expedicoes`, `cotacao_frete`, `produtos_proposta`, `azul_unidades`, `enderecos`, `cidades_veppo` e `transportadoras`.
- **Cálculo:** `cotarCepSemGravar` (`src/features/site/services/frete-site.server.ts`), o mesmo do site. A trava da VEPPO é a do site: o fluxo do n8n "COORDENADAS - VEPPO" só é chamado onde ele usa a distância já gravada, porque nas outras cidades ele grava latitude, longitude e distância em `enderecos`.
- **Peso:** a precedência da recotação da Expedição (`src/features/expedicao/lib/peso.ts`): peso aferido no despacho, senão o bruto da revisão, senão o peso do frete escolhido, senão a soma dos itens. **Valor declarado:** subtotal dos itens não cancelados, nunca o total com o frete antigo. Pedido com a VEPPO escolhida antes de 03/11/2026 cota sem os 20%, como na recotação.
- **Origem:** a da Ideal, fixa nos fluxos de cotação, como em toda cotação do Vibe.
- **Limite:** em memória, por instância do servidor (`src/lib/security/rate-limit-memory.ts`): 30 por minuto por IP antes da chave e 60 por minuto para a chave.
- **Registro:** uma linha de log na Vercel por consulta, `[parceiro-frete] {"parceiro":"imposition","pedido":…,"cep":…,"resultado":…,"opcoes":…,"ms":…}`. Resultados: `OK`, `OK_PARCIAL` (com `nao_cotaram`), `NAO_ENCONTRADO`, `SEM_PESO`, `RECUSADO`, `LIMITE`, `INDISPONIVEL`. Nunca a chave nem o token.
- **O token do link tem 6 caracteres.** O que segura tentativa em massa é a chave do parceiro e o limite.
