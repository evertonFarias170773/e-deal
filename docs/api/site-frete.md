# Cotação de frete do site

Rota pública do Vibe para o site de vendas mostrar as mesmas opções de frete do orçamento. Não exige login nem chave e não grava pedido, cotação ou cadastro.

```
POST https://vibe.ai-ideal.com.br/api/v1/site/frete
Content-Type: application/json
```

Pode ser chamada do navegador (CORS liberado).

## Entrada

```json
{
  "cep": "01310-100",
  "itens": [
    { "id_produto": 3011, "quantidade": 100, "opcoes": [61] }
  ]
}
```

- Mande o carrinho inteiro numa chamada só: cotar item a item e somar dá outro valor.
- `opcoes` são os `id` das opções em `site_produto(slug).variacoes[].opcoes`. Pode faltar quando o produto não tem opção obrigatória.
- Peso, preço e cidade saem do servidor. Qualquer outro campo enviado é ignorado.
- Até 20 itens, 20 opções por item e 100.000 unidades por item.

## Resposta (200)

```json
{
  "ok": true,
  "opcoes": [
    { "transportadora": "Correios SEDEX", "servico": "SEDEX", "valor": 0.0, "prazo": "2 dias úteis", "observacao": null },
    { "transportadora": "Azul Cargo", "servico": "ECOMM", "valor": 0.0, "prazo": "3 dias úteis", "observacao": "retirada na unidade da Azul" },
    { "transportadora": "Retira no Balcão", "servico": "Retirada no local", "valor": 0, "prazo": "A combinar", "observacao": null }
  ],
  "nao_cotaram": [{ "fonte": "Azul Cargo", "motivo": "não respondeu" }]
}
```

(Os valores acima são só ilustração.)

- Mostre `observacao` junto do card: o frete da Azul é para retirada na unidade.
- `prazo` pode ser "Sob consulta" (São Miguel, Motoboy, VEPPO).
- `nao_cotaram` é a fonte que devia ter cotado e falhou. Não a mostre como R$ 0,00. Quem não atende a cidade só não aparece.
- Só "Retira no Balcão" tem valor zero, e ela vem sempre. Se for a única opção, o frete não foi cotado.

## Erros

| Status | `codigo` | Quando |
|---|---|---|
| 400 | `DADOS_INVALIDOS` | CEP, itens, quantidade ou opções fora do formato |
| 422 | `RECUSADO` | Produto não publicado, abaixo do mínimo, opção inativa ou não ligada, grupo obrigatório vazio, CEP inexistente. O texto está em `erro` |
| 429 | `LIMITE` | Limite de 20 chamadas por IP a cada 10 minutos, ou 300 cotações novas por hora no total. `Retry-After` em segundos |
| 503 | `INDISPONIVEL` | Cotação indisponível no momento |

## Regras

- Valor dos produtos: preço do site quando preenchido, senão o do cadastro, mais o valor fixo e as opções.
- Azul: +15% só no ECOMM, fora do RS, só serviço de unidade elegível na cidade. Sem conseguir conferir a cidade, a Azul não aparece.
- VEPPO: +20%, cidades ativas do RS, e só onde a distância já está gravada e o fluxo não precisa gravar nada.
- Sem a consulta do CEP: só SEDEX e retirada no balcão.
- Cotação completa fica guardada 30 minutos por CEP + peso + valor (na memória de cada servidor). Cotação com falha não fica.
- Cada fonte tem até 12 segundos.
