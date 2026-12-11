# API de frete para o portal do cliente

São duas rotas, com a mesma chave:

- **`cotar`** mostra ao cliente as opções de frete de **um pedido do Vibe para um CEP novo**. Só calcula: não grava nada.
- **`aplicar`** grava no pedido o frete que o cliente escolheu. Ela grava o frete do mesmo jeito que a tela do Vibe. O total do pedido passa a incluir o frete novo. Nenhuma cobrança é criada nem alterada.

## A ordem certa

1. **Cotar** com o CEP novo (`cotar`) e mostrar as opções ao cliente.
2. **Salvar o endereço** de entrega novo, pelo caminho que o portal já usa (`link_cliente_definir_endereco_entrega`).
3. **Aplicar o frete** escolhido (`aplicar`). A rota cota de novo com o endereço de entrega **que está no pedido**, então o endereço tem de ser salvo antes.

## Quando o pedido não aceita a troca

O endereço e o frete só podem ser trocados pelo portal quando o pedido:

- está no status **NOVO**; e
- **não tem cobrança ativa**. Pedido com todas as cobranças canceladas conta como pedido sem cobrança.

Fora disso, as duas gravações recusam: salvar o endereço devolve erro com a dica `ENTREGA_BLOQUEADA_COBRANCA`, e `aplicar` devolve **409 `BLOQUEADO`**. Mostre ao cliente a mensagem "Fale com o seu vendedor". A rota `cotar` continua respondendo, porque só calcula.

---

# Rota `cotar`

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

# Rota `aplicar`

```
POST https://<endereço-do-vibe>/api/v1/parceiros/frete/aplicar
Content-Type: application/json
x-api-key: <sua-chave>
```

A mesma chave e o mesmo limite da rota `cotar`; as duas rotas somam no mesmo limite. Chame do servidor do portal, **depois de salvar o endereço**.

## O que enviar

```json
{
  "pedido": 26642,
  "token": "aB3xY9",
  "opcao": { "transportadora": "Motoboy", "servico": "MOTOBOY", "valor": 65.00 }
}
```

| Campo | O que é |
|---|---|
| `pedido`, `token` | Os mesmos da rota `cotar`. |
| `opcao.transportadora`, `opcao.servico` | A opção que o cliente escolheu, exatamente como veio da `cotar`. |
| `opcao.valor` | Opcional. O valor que o cliente viu. Só serve para conferência: se o valor de agora for outro, a rota recusa com `VALOR_MUDOU` e não grava. |

**O valor gravado é sempre o da cotação que o Vibe faz na hora**, com o endereço de entrega do pedido, o peso e os itens do pedido. CEP, peso e valor enviados no corpo não são usados. "Retira no Balcão" não é aplicada por esta rota.

## Resposta (200)

```json
{
  "ok": true,
  "pedido": 26642,
  "cep": "94574110",
  "frete": { "transportadora": "Motoboy", "servico": "MOTOBOY", "valor": 65, "prazo": "Sob consulta" }
}
```

## Códigos de resposta

| Código | `codigo` | Quando acontece | O que fazer |
|---|---|---|---|
| **200** | — | Frete gravado no pedido. | Mostre o frete e o total novo ao cliente. |
| **400** | `DADOS_INVALIDOS` | Corpo fora do formato. | Corrija a chamada. |
| **401** | `NAO_AUTORIZADO` | Chave ausente ou errada. | Confira o `x-api-key`. |
| **404** | `NAO_ENCONTRADO` | Token não é desse pedido, link desativado ou pedido inexistente (a API não diz qual). | Confira o pedido e o token. |
| **409** | `BLOQUEADO` | Pedido fora do status NOVO ou com cobrança ativa. | "Fale com o seu vendedor." Nada foi gravado. |
| **409** | `OPCAO_INDISPONIVEL` | A opção não aparece na cotação de agora para o endereço do pedido. A resposta traz as `opcoes` atuais. | Mostre as opções novas e peça outra escolha. |
| **409** | `VALOR_MUDOU` | O valor de agora é diferente de `opcao.valor`. A resposta traz o `valor` novo. | Mostre o valor novo e aplique de novo com ele. |
| **409** | `FRETE_MUDOU` | Outra operação mudou o frete do pedido durante a gravação. | Cote e aplique de novo. |
| **422** | `SEM_ENDERECO` | O pedido não tem endereço de entrega, ou o endereço não tem CEP válido. | Salve o endereço antes de aplicar. |
| **422** | `SEM_PESO` | O pedido ainda não tem peso. | Não há frete para aplicar agora. |
| **422** | `RECUSADO` | Pedido sem frete por entrega (retirada ou frete por conta do cliente), retirada escolhida, opção sem valor ou CEP inexistente. O texto vem em `erro`. | Mostre o texto ao cliente. |
| **429** | `LIMITE` | Limite de chamadas. | Espere o `Retry-After`. |
| **503** | `INDISPONIVEL` | Falha do lado do Vibe. Se a gravação falhar no meio, o Vibe desfaz o que já tinha gravado. | Tente de novo em alguns minutos. Se continuar, avise o Vibe. |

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
- **Rota `aplicar`** (`src/app/api/v1/parceiros/frete/aplicar/route.ts`, `src/features/integracoes/imposition/frete-aplicar.server.ts` e `frete-aplicar.ts`):
  - Grava como a aba Fretes num card CIF da fase de orçamento. Em `propostas`: `frete_escolhido`, `valor_frete`, `modalidade_frete`, `transporte_categoria`, `id_transportadora_cliente`, `frete_valor_digitado`, `categoria_frete` e `cep`. Em `cotacao_frete`: DELETE das linhas do pedido e INSERT da escolhida, com origem `COTACAO`. O texto do orçamento (box 9) não é regravado; o próximo Salvar refaz.
  - Os triggers de `cotacao_frete` rodam como no Salvar: o recálculo refaz `valor_total`, e o status financeiro regrava NOVO, porque o pedido está NOVO sem cobrança ativa.
  - A trava (NOVO e nenhuma cobrança ativa em `pagamentos_v2`) é conferida antes de cotar, de novo no próprio UPDATE da proposta (`status_interno = NOVO` e `valor_frete` igual ao lido) e mais uma vez antes de tocar `cotacao_frete`. Se uma cobrança aparecer no meio, a proposta volta ao que era.
  - Log: `[parceiro-frete-aplicar]` com pedido, resultado e valor.
- **Trava do endereço:** migration `20261211a_link_cliente_entrega_trava_cobranca`, em `link_cliente_definir_endereco_entrega`, nos dois caminhos do portal: endereço novo (`criar`) e endereço já cadastrado (`selecionar`/`confirmar`). Confirmar o endereço que já está no pedido continua respondendo ok.
