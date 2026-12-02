# Conta do cliente do site (login por e-mail + código)

Etapa 1 de 3 da área do cliente do site de vendas (02/12/2026). O cliente entra com o e-mail e um código de 6 dígitos que recebe por e-mail, e vê os orçamentos dos clientes ligados a esse e-mail.

- O cliente **não** usa Supabase Auth. As rotas abaixo rodam no Vibe, com a chave de serviço só no servidor.
- A sessão é um token que vai no cabeçalho `Authorization: Bearer <token>`. Não há cookie, por isso o CORS é aberto. Guarde o token no servidor do site (cookie `HttpOnly` do próprio site) e não no `localStorage`.
- Todas as respostas trazem `ok`. Nos erros vêm também `codigo` e `erro` (texto para mostrar ao cliente).

```
https://vibe.ai-ideal.com.br/api/v1/site/conta/...
```

## 1. Pedir código

```
POST /api/v1/site/conta/codigo
Content-Type: application/json

{ "email": "cliente@empresa.com.br" }
```

Resposta (200): `{ "ok": true, "validade_segundos": 600 }`

- O código vale **10 minutos** e aceita **5 tentativas**. Pedir de novo substitui o anterior.
- A resposta é a mesma para e-mail cadastrado ou não: a rota não revela se o e-mail é cliente.
- O e-mail é comparado sem diferença de maiúsculas e sem espaços nas pontas. São recusados com `EMAIL_INVALIDO`: vazio, o texto `null`, sem `@` ou sem domínio com ponto.

## 2. Confirmar código

```
POST /api/v1/site/conta/confirmar
Content-Type: application/json

{ "email": "cliente@empresa.com.br", "codigo": "123456" }
```

Resposta (200):

```json
{
  "ok": true,
  "token": "<43 caracteres>",
  "expira_em": "2027-01-01T12:00:00.000Z",
  "clientes": [
    { "id_cliente": 58613, "nome": "Teste Testando", "cnpj": "00.000.000/0001-00" }
  ]
}
```

- A sessão vale **30 dias** e pode ser encerrada com "sair".
- `clientes` são todos os cadastros em que o e-mail aparece: e-mail principal, de contato ou financeiro do cliente, ou e-mail de um contato **ativo** do cliente. Um mesmo e-mail pode estar em vários clientes (ex.: contador), e o login vê todos, cada um com o seu CNPJ.
- Lista vazia é normal: a conta existe, mas ainda não há cliente com esse e-mail (o cadastro vem na etapa 2).
- Erros específicos: `CODIGO_INVALIDO` (401, com `tentativas_restantes`), `CODIGO_BLOQUEADO` (403, depois de 5 erros nem o código certo vale mais; peça outro), `CODIGO_EXPIRADO` (401, também quando não há código pedido).

## 3. Meus orçamentos

```
GET /api/v1/site/conta/orcamentos?pagina=1&id_cliente=58613
Authorization: Bearer <token>
```

- `id_cliente` é opcional: sem ele vêm os orçamentos de todos os clientes ligados. Cliente que não é ligado ao e-mail recebe **403 `CLIENTE_NAO_LIGADO`**.
- `pagina` é opcional (começa em 1). 50 orçamentos por página, do mais novo para o mais antigo. `tem_mais` diz se há próxima página.

Resposta (200):

```json
{
  "ok": true,
  "email": "cliente@empresa.com.br",
  "clientes": [{ "id_cliente": 58613, "nome": "Teste Testando", "cnpj": "00.000.000/0001-00" }],
  "orcamentos": [
    {
      "numero": 22336,
      "data": "2026-09-27T14:03:11.000+00:00",
      "status": "NOVO",
      "id_cliente": 58613,
      "itens": [{ "produto": "Ingresso", "quantidade": 1000, "subtotal": 150.0 }],
      "total": 150.0,
      "link_pagamento": "https://vibe.ai-ideal.com.br/p/22336-..."
    }
  ],
  "pagina": 1,
  "tem_mais": false
}
```

(Os valores acima são só ilustração.)

- `status` é o status do pedido no Vibe, como está gravado (`NOVO`, `APROVADO`, `EM PRODUCAO`, `ENTREGUE`, `CANCELADO`...).
- `link_pagamento` é o mesmo link da área do cliente que o Vibe já usa (`/p/...`). A própria página mostra se o pedido está pago, em revisão ou disponível para pagar. Vem `null` em pedido avulso (tratado com o atendente) ou quando o pagamento pelo link está desligado.

## 4. Sair

```
POST /api/v1/site/conta/sair
Authorization: Bearer <token>
```

Resposta (200): `{ "ok": true }`. Encerra a sessão desse token. Pode ser chamada mais de uma vez.

## Erros

| Status | `codigo` | Quando |
|---|---|---|
| 400 | `DADOS_INVALIDOS` | Corpo fora do formato, código sem 6 dígitos, `id_cliente` ou `pagina` inválidos |
| 400 | `EMAIL_INVALIDO` | E-mail vazio, `null`, sem `@` ou sem domínio |
| 401 | `SEM_SESSAO` | Falta `Authorization: Bearer <token>` |
| 401 | `SESSAO_INVALIDA` | Sessão expirada, encerrada ou inexistente. Peça o login de novo |
| 401 | `CODIGO_INVALIDO` | Código errado; `tentativas_restantes` diz quantas faltam |
| 401 | `CODIGO_EXPIRADO` | Código vencido ou não pedido |
| 403 | `CODIGO_BLOQUEADO` | 5 erros no mesmo código |
| 403 | `CLIENTE_NAO_LIGADO` | `id_cliente` não é ligado ao e-mail da sessão |
| 429 | `LIMITE` | Limite atingido; `Retry-After` em segundos (tabela abaixo) |
| 502 | `ENVIO_FALHOU` | O serviço de e-mail recusou o envio; o código não fica valendo |
| 503 | `ENVIO_NAO_CONFIGURADO` | "Envio de e-mail ainda não configurado" (faltam as variáveis do servidor) |
| 503 | `INDISPONIVEL` | Falha do lado do Vibe |

## Limites

| Rota | Limite |
|---|---|
| Pedir código | 10 por IP a cada 10 minutos; 5 por e-mail por hora; 300 por hora no total |
| Confirmar código | 30 por IP a cada 10 minutos; e 5 erros por código |

O IP não é gravado (só um balde do HMAC da rede, como na rota de frete), e o e-mail entra no contador também só como HMAC.

## Servidor (para quem mantém o Vibe)

- Variáveis: `EMAIL_API_KEY` (chave do Resend) e `EMAIL_REMETENTE` (ex.: `Ideal <nao-responda@dominio>`, domínio verificado no Resend). Sem as duas, "pedir código" responde 503 `ENVIO_NAO_CONFIGURADO`. `EMAIL_API_URL` é só para teste local.
- Envio num ponto só: `src/features/site/services/email-envio.server.ts`.
- Tabelas `site_cliente_contas`, `site_cliente_codigos`, `site_cliente_sessoes` (migration `20261202b_site_cliente_acesso`): RLS ligada, sem política, sem permissão para `anon` e `authenticated`. Código e token guardados só como HMAC com a chave de serviço; trocar essa chave derruba todas as sessões e códigos abertos.
- A ligação e-mail → clientes é calculada a cada chamada (`site_cliente_ids_do_email`), então um e-mail novo no cadastro vale já no próximo acesso, e um e-mail removido deixa de ver aquele cliente.
