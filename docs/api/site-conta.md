# Conta do cliente do site (login por e-mail, celular, ID ou CPF/CNPJ + código)

Área do cliente do site de vendas (02/12/2026). Etapa 1: o cliente entra com o e-mail e um código de 6 dígitos que recebe por e-mail, e vê os orçamentos dos clientes ligados a esse e-mail. Etapa 2: o cliente cria o orçamento (seção 4), que entra no Vibe como proposta nova comum.

- O cliente **não** usa Supabase Auth. As rotas abaixo rodam no Vibe, com a chave de serviço só no servidor.
- A sessão é um token que vai no cabeçalho `Authorization: Bearer <token>`. Não há cookie, por isso o CORS é aberto. Guarde o token no servidor do site (cookie `HttpOnly` do próprio site) e não no `localStorage`.
- Todas as respostas trazem `ok`. Nos erros vêm também `codigo` e `erro` (texto para mostrar ao cliente).

```
https://vibe.ai-ideal.com.br/api/v1/site/conta/...
```

## 0. Identificar (e-mail, celular, ID do cliente ou CPF/CNPJ)

Desde 05/12/2026 o cliente pode se identificar de quatro jeitos. A identificação só **acha** o cliente; o acesso continua dependendo do código.

```
POST /api/v1/site/conta/identificar
Content-Type: application/json

{ "tipo": "celular", "valor": "(79) 92610-8825" }
```

`tipo`: `email`, `celular`, `id` (ID do cliente no Vibe) ou `documento` (CPF/CNPJ, com ou sem pontuação, dígito conferido).

Resposta (200):

```json
{ "ok": true, "opcoes": [{ "id": "eb5a4d9183976b68", "canal": "email", "destino": "te***@webin.com" }] }
```

- As opções são os e-mails do cadastro do cliente achado (principal, de contato, financeiro e de contatos ativos), **mascarados**, sem nome e sem dado completo. Valores vazios, `null`, inválidos e e-mails de quem trabalha no Vibe nunca viram opção. Até 6 opções.
- Celular: casa pelo DDD + 8 últimos dígitos (com ou sem o 9, com ou sem 55) em WhatsApp 1, WhatsApp 2, telefone do cliente e WhatsApp de contato ativo. Só cliente ativo. Número de quem trabalha no Vibe não acha ninguém.
- `tipo: "email"`: a opção é o próprio e-mail (como o caminho antigo, com ou sem cliente).
- Não achou, cliente inativo ou cadastro sem e-mail válido: **404 `NAO_ENCONTRADO`** com o texto "Não encontramos. Fale com o seu vendedor." — sempre a mesma resposta, num tempo mínimo fixo.
- **WhatsApp ainda não é opção** (`canal` só `email` por enquanto). O ChatGuru da Ideal é WABA: texto livre só chega dentro da janela de 24 h, e fora dela só um diálogo com modelo aprovado. Quando existir o diálogo do código, as opções ganham `canal: "whatsapp"` com `destino` do tipo "WhatsApp final 7694".
- Limites: 20 por IP a cada 10 minutos; em celular, ID e documento também 10 por IP por hora, 5 por identificador por hora e 300 por hora no total (**429 `LIMITE`**).

## 1. Pedir código

```
POST /api/v1/site/conta/codigo
Content-Type: application/json

{ "tipo": "celular", "valor": "(79) 92610-8825", "opcao": "eb5a4d9183976b68" }
```

ou, pelo caminho antigo, `{ "email": "cliente@empresa.com.br" }`.

Resposta (200): `{ "ok": true, "validade_segundos": 600, "destino": "te***@webin.com", "ref": "<referência>" }`

- Com `opcao`, mande o mesmo `tipo` e `valor` da identificação: a opção é refeita no servidor e o código vai **só** para ela. Opção que não é daquele identificador: a mesma resposta genérica (404 `NAO_ENCONTRADO`).
- Guarde o `ref` e mande no "confirmar" no lugar do e-mail (vale 15 minutos). O site nunca recebe o e-mail completo.
- A conta é do e-mail de destino: a ligação com clientes, a sessão, "meus orçamentos", o cadastro e o orçamento funcionam como antes.

- O código vale **10 minutos** e aceita **5 tentativas**. Pedir de novo substitui o anterior.
- A resposta é a mesma para e-mail cadastrado ou não: a rota não revela se o e-mail é cliente.
- O e-mail é comparado sem diferença de maiúsculas e sem espaços nas pontas. São recusados com `EMAIL_INVALIDO`: vazio, o texto `null`, sem `@` ou sem domínio com ponto.

## 2. Confirmar código

```
POST /api/v1/site/conta/confirmar
Content-Type: application/json

{ "ref": "<referência do pedir código>", "codigo": "123456" }
```

ou `{ "email": "cliente@empresa.com.br", "codigo": "123456" }` (caminho antigo). `ref` vencida ou adulterada: **401 `CODIGO_EXPIRADO`**.

Resposta (200):

```json
{
  "ok": true,
  "token": "<43 caracteres>",
  "expira_em": "2027-01-01T12:00:00.000Z",
  "clientes": [
    { "id_cliente": 58613, "nome": "Teste Testando", "cnpj": "00.000.000/0001-00" }
  ],
  "nome": "Teste Testando",
  "cadastro_completo": true
}
```

- A sessão vale **30 dias** e pode ser encerrada com "sair".
- `nome` e `cadastro_completo` são os mesmos de "meus dados" (seção 7). Com `cadastro_completo: false`, mande a pessoa para o cadastro (seção 6) antes de qualquer pedido.
- `clientes` são todos os cadastros em que o e-mail aparece: e-mail principal, de contato ou financeiro do cliente, ou e-mail de um contato **ativo** do cliente. Um mesmo e-mail pode estar em vários clientes (ex.: contador), e o login vê todos, cada um com o seu CNPJ.
- Lista vazia é normal: a conta existe, mas ainda não há cliente com esse e-mail. Mande para o cadastro (seção 6).
- **E-mail de quem trabalha no Vibe** (conta da equipe no Supabase Auth ou em `usuarios`) nunca liga a cliente, mesmo que esteja num cadastro: o login entra como conta sem cliente (desde 03/12/2026). Ele vê só os orçamentos que ele mesmo criou pelo site.
  - **Exceção** (05/12/2026): pares e-mail × cliente em `site_cliente_excecoes_equipe` (só service_role). Para o par, a ligação normal volta a valer **só naquele cliente**, e o e-mail vira opção de envio quando a identificação acha aquele cliente. Hoje há um par: everton.prd@gmail.com × 8469 (Lisiton), para teste. Incluir ou tirar par é escrita no banco, com autorização.
- Erros específicos: `CODIGO_INVALIDO` (401, com `tentativas_restantes`), `CODIGO_BLOQUEADO` (403, depois de 5 erros nem o código certo vale mais; peça outro), `CODIGO_EXPIRADO` (401, também quando não há código pedido).

## 3. Meus orçamentos

```
GET /api/v1/site/conta/orcamentos?pagina=1&id_cliente=58613
Authorization: Bearer <token>
```

- Vêm os orçamentos dos clientes ligados ao e-mail **e** os que esta conta criou pela seção 4. Num cliente que não é ligado (documento já cadastrado), só os que a conta criou.
- `id_cliente` é opcional: sem ele vêm todos. Cliente que não é ligado ao e-mail e onde a conta não criou orçamento recebe **403 `CLIENTE_NAO_LIGADO`**.
- `grupo` é opcional (desde 05/12/2026): `orcamentos` (não pagos), `pedidos` (pagos ou liberados, da arte à entrega), `cancelados` ou `todos` (o mesmo que não mandar). Proposta sem status no Vibe só aparece em `todos`. Cada linha traz `etapa` (seção 8).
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
      "link_pagamento": "https://vibe.ai-ideal.com.br/p/22336-...",
      "criado_no_site": false,
      "etapa": { "codigo": "AGUARDANDO_PAGAMENTO", "rotulo": "Aguardando pagamento" }
    }
  ],
  "pagina": 1,
  "tem_mais": false
}
```

(Os valores acima são só ilustração.)

- `status` é o status do pedido no Vibe, como está gravado (`NOVO`, `APROVADO`, `EM PRODUCAO`, `ENTREGUE`, `CANCELADO`...).
- `link_pagamento` é o mesmo link da área do cliente que o Vibe já usa (`/p/...`). A própria página mostra se o pedido está pago, em revisão ou disponível para pagar. Vem `null` em pedido avulso (tratado com o atendente) ou quando o pagamento pelo link está desligado.

- `criado_no_site` é `true` no orçamento que esta conta criou pela seção 4.

## 4. Criar orçamento

```
POST /api/v1/site/conta/orcamentos
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "id_cliente": 58613,
  "itens": [{ "id_produto": 3001, "quantidade": 100, "opcoes": [36] }],
  "frete": { "transportadora": "Correios SEDEX", "servico": "SEDEX" },
  "entrega": { "cep": "90010-000", "endereco": "Rua dos Andradas", "numero": "1000", "complemento": null,
               "bairro": "Centro Histórico", "cidade": "Porto Alegre", "uf": "RS" },
  "orientacoes_arte": "Logo centralizado, azul marinho.",
  "anexos": [{ "nome": "logo.pdf", "tamanho": 123456 }]
}
```

Resposta (201):

```json
{
  "ok": true,
  "numero": 26217,
  "total": 250.0,
  "status": "NOVO",
  "link_pagamento": "https://vibe.ai-ideal.com.br/p/26217-...",
  "anexos": [
    { "nome": "logo.pdf", "caminho": "proposta/26217/<uuid>.pdf", "content_type": "application/pdf",
      "token": "<token>", "url_envio": "https://...supabase.co/storage/v1/object/upload/sign/site-anexos/..." }
  ]
}
```

**Nunca mande valor.** Preço, peso e frete são refeitos no servidor; qualquer campo de valor no corpo é ignorado. O `total` da resposta é o que ficou gravado na proposta.

**Cliente**

- Login **ligado** a cliente(s): o orçamento é de um deles. Com um só, `id_cliente` pode faltar; com mais de um, é obrigatório. `id_cliente` de outro cliente: **403 `CLIENTE_NAO_LIGADO`**. Mandar `cliente` nesse caso: **422 `CLIENTE_JA_LIGADO`**.
- Login **sem cliente** que já fez o cadastro (seção 6) com um documento que já era de outro cliente (ou login da equipe): mande o pedido **sem** `cliente` e sem `id_cliente`. Vale o documento guardado na conta, com a regra de documento já cadastrado logo abaixo. `entrega` é opcional: sem ela, vale o endereço do cadastro do site.
- Login **sem cliente** e sem cadastro (caminho antigo, continua aceito até a tela nova): mande `cliente` em vez de `id_cliente`:

  ```json
  "cliente": { "documento": "123.456.789-09", "nome": "Nome ou razão social", "telefone": "(51) 99999-0000" }
  ```

  - `entrega` é obrigatória junto com `cliente` (**422 `ENTREGA_OBRIGATORIA`**), seja o documento novo ou não.
  - Documento novo: o cliente é cadastrado na hora, com o e-mail do login, e recebe o vendedor do rodízio do site. Daí em diante o login fica ligado a ele.
  - Documento já cadastrado: o orçamento vai para esse cliente, com o vendedor dele, e fica marcado para o vendedor conferir (o e-mail do login não está no cadastro). O cadastro não é alterado. A conta vê só os orçamentos que ela criou nesse cliente. A resposta é a mesma do documento novo.
  - CPF/CNPJ com dígito errado, nome com menos de 2 letras ou telefone sem DDD: **400**.

**Entrega**

- **Escolher um endereço do cadastro (06/12/2026):** mande `"id_endereco": "<enderecos[].id de GET conta/eu>"` no lugar de `entrega`. O endereço é usado como está, sem gravar nada no cadastro. O código só vale para a conta que o recebeu e para o cliente do orçamento; de outro cliente ou de outra conta: **403 `ENDERECO_NAO_LIGADO`**. `id_endereco` junto com `entrega`, ou fora do formato: **400**.
- Opcional para cliente que já existe: sem `entrega` nem `id_endereco`, vale o endereço do cadastro (o de entrega; senão o principal). Num cliente do próprio login, o endereço digitado em `entrega` é gravado como endereço de entrega, a não ser que o cliente já tenha um igual (mesmo CEP, número e rua, sem diferenciar maiúscula, acento, espaço e pontuação): aí usa o que existe, sem duplicar.
- Em documento já cadastrado, o endereço enviado não entra no cadastro: o vendedor vê o que foi digitado.

**Itens:** os mesmos da cotação de frete (até 20; `opcoes` = `site_produto(slug).variacoes[].opcoes[].id`). Produto não publicado, abaixo do mínimo, opção inativa ou não ligada, grupo obrigatório vazio: **422 `RECUSADO`**.

**Modelos (06/12/2026):** todo produto que **não é de prateleira** é dividido em modelos no fechamento, como os lotes da aba Pedido do Vibe: cada modelo tem nome, quantidade e, quando o produto tem escolha de cor, a cor. `site_produto(slug)` diz quem pede: `pede_modelos: true` (não é prateleira) ou `false` (prateleira, vai pronto). As cores para escolher continuam em `modelos_cores`.

```json
"itens": [{ "id_produto": 104, "quantidade": 100, "opcoes": [],
            "modelos": [{ "nome": "VIP", "quantidade": 50 }, { "nome": "Camarote", "quantidade": 50 }] },
          { "id_produto": 101, "quantidade": 3500, "opcoes": [],
            "modelos": [{ "nome": "VIP", "id_cor": "84d98643-31b3-4de4-975e-237ec6b75933", "quantidade": 1500 },
                        { "nome": "Camarote", "id_cor": "3d5391e2-60cc-4dd2-b4c3-7e421d4266f1", "quantidade": 2000 }] }]
```

- **Cor de cada modelo**, pelo `modelos_cores` do produto:
  - mais de uma cor: `id_cor` obrigatório (`modelos_cores[].id`); a mesma cor pode aparecer em modelos diferentes;
  - uma cor só: `id_cor` opcional; o modelo leva essa cor;
  - nenhuma: não mande `id_cor`; o modelo leva a cor com que o lote novo nasce na aba Pedido (a cor padrão do produto, ex.: "Bracelete", "Mobi"). Se o checklist do produto não tem cor, fica sem cor, como na tela.
- `nome` obrigatório, até 120 caracteres, sem repetir no item (sem diferenciar maiúscula, acento e espaço: "VIP" e " vip " são o mesmo). `quantidade` inteira maior que zero; a soma tem de dar a `quantidade` do item. Até 50 modelos por item.
- Cada modelo vira um lote da aba Pedido da proposta (`pedidos_modelos` do item): o nome do modelo no lote e a cor em "Cor papel". Arte e produção leem dali; o vendedor acerta a numeração na própria aba.
- **Item sem `modelos`**: vira **um** lote com o nome do produto e a quantidade toda (a cor única ou a padrão), e o vendedor divide depois. Exceção: produto com mais de uma cor (Triband, ColorBand, Pulseira Botão) continua exigindo a divisão (422).
- **Prateleira** (`pede_modelos: false`): `modelos` é recusado com **400 `MODELOS_NAO_ACEITOS`** e o item não ganha lote.
- **Formato anterior, ainda aceito:** `"cores": [{ "id": "<modelos_cores[].id>", "quantidade": 600 }, ...]` (cada cor uma vez só, soma = quantidade do item, até 30). Cada cor vira um lote com o **nome do produto**. Não mande `modelos` e `cores` no mesmo item (**400**).
- Erros de regra (soma diferente, cor que não é do produto, `id_cor` faltando quando há mais de uma cor ou sobrando quando não há escolha, nome repetido): **422 `CORES_INVALIDAS`** (texto em `erro`). Nome vazio ou longo demais, `id_cor` fora do formato, quantidade zero, negativa ou quebrada: **400 `DADOS_INVALIDOS`**.
- A divisão **não muda o preço**: vale o da quantidade total do item, que continua um item só na proposta. Não existe mínimo por modelo nem por cor.
- A cotação de frete não usa `modelos` nem `cores` (o peso é o da quantidade total); pode mandar o mesmo item nas duas rotas.

**Frete:** opcional. Mande `transportadora` e `servico` exatamente como vieram de `POST /api/v1/site/frete`. O servidor cota de novo para o CEP da entrega e usa o valor dele; opção que a cotação não trouxe: **422 `FRETE_INDISPONIVEL`** (cote de novo). Sem `frete`, ou com "Retira no Balcão", o orçamento entra como retirada no balcão e o vendedor ajusta.

**Anexos:** até 10 arquivos de até 50 MB: PDF, PNG, JPG, WEBP, GIF, TIFF, AI, CDR ou ZIP (pela extensão do nome). O corpo traz só `nome` e `tamanho`; o arquivo vai **direto para o armazenamento**, depois do 201, com o link de cada anexo:

```bash
curl -X PUT "<url_envio>" -H "Content-Type: <content_type>" --data-binary @logo.pdf
```

ou, com `@supabase/supabase-js` (chave pública do site):
`supabase.storage.from("site-anexos").uploadToSignedUrl(caminho, token, arquivo, { contentType })`.

O link de envio vale 2 horas e serve só para aquele caminho. Use o `content_type` devolvido: o armazenamento recusa outro tipo. O arquivo não pode ser lido de volta pelo site: só a equipe do Vibe abre, pela proposta.

**Limites:** 10 orçamentos por conta por hora e 200 por hora no total (**429 `LIMITE`**).

## 5. Sair

```
POST /api/v1/site/conta/sair
Authorization: Bearer <token>
```

Resposta (200): `{ "ok": true }`. Encerra a sessão desse token. Pode ser chamada mais de uma vez.

## 6. Completar cadastro

Logo depois do login, para a conta sem cliente ligado (`cadastro_completo: false`), antes de qualquer pedido.

```
POST /api/v1/site/conta/cadastro
Authorization: Bearer <token>
Content-Type: application/json

{
  "documento": "123.456.789-09",
  "nome": "Nome ou razão social",
  "telefone": "(51) 99999-0000",
  "entrega": { "cep": "90010-000", "endereco": "Rua dos Andradas", "numero": "1000", "complemento": null,
               "bairro": "Centro Histórico", "cidade": "Porto Alegre", "uf": "RS" }
}
```

Resposta (200): `{ "ok": true, "cadastro_completo": true, "nome": "Nome ou razão social" }`

- Documento novo: o cliente é cadastrado na hora, com o vendedor do rodízio, o e-mail do login e o endereço (que vale para entrega e faturamento). Do próximo login em diante a conta já vem ligada a ele.
- Documento que já é de um cliente: nada é criado nem alterado nesse cliente. O documento fica guardado na conta, e os pedidos dela vão para esse cliente, com o aviso de e-mail não confirmado para o vendedor.
- A resposta é **a mesma nos dois casos**, inclusive no tempo (cerca de 6,5 s), para não revelar quem já é cliente. Mostre uma espera na tela.
- Só uma vez por conta: conta já ligada a cliente, ou que já completou, recebe **409 `CADASTRO_JA_COMPLETO`**.
- CPF/CNPJ com dígito errado, nome com menos de 2 letras, telefone sem DDD ou endereço incompleto: **400 `DADOS_INVALIDOS`**.
- Limite: 5 por conta por hora e 100 por hora no total.

## 7. Meus dados

```
GET /api/v1/site/conta/eu
Authorization: Bearer <token>
```

Resposta (200):

```json
{ "ok": true, "email": "cliente@empresa.com.br", "nome": "Nome para a saudação", "cadastro_completo": true,
  "clientes": [{ "id_cliente": 58613, "nome": "Teste Testando", "cnpj": "00.000.000/0001-00" }],
  "enderecos": [
    { "id": "b43dde03e3a4ed44f96dc717bee4868a", "id_cliente": 58613, "tipo": "principal", "rua": "Travessa Canoas", "numero": "39",
      "complemento": "casa", "bairro": "Centro", "cidade": "Santa Cruz do Sul", "uf": "RS", "cep": "96810-400" },
    { "id": "8be48fa8b35e423a5a60edd84e650ebe", "id_cliente": 58613, "tipo": "entrega", "rua": "Av. Mário Simões Lopes", "numero": "867",
      "complemento": null, "bairro": "centro", "cidade": "Pinheiro Machado", "uf": "RS", "cep": "96470-000" }
  ] }
```

- `enderecos` (05/12/2026, só leitura): endereço principal e de entrega de cada cliente ligado, por cliente, principal antes de entrega (até 50 por cliente). Só os campos de endereço: sem observação, recebedor ou documento do recebedor. Conta **sem** cliente ligado recebe só o endereço que digitou no cadastro do site (`id` e `id_cliente` nulos), nunca o do cliente cujo documento foi informado. Para trocar endereço, o caminho continua sendo o pedido (`entrega` em criar orçamento) ou a equipe.
- `id` (06/12/2026) é um código opaco de 32 caracteres, não o id interno: serve só para mandar em `id_endereco` ao criar orçamento, e só nesta conta (outra conta recebe outro código para o mesmo endereço). O código não muda entre sessões da mesma conta.
- `nome` é para chamar o cliente na tela. No primeiro cliente ligado: o nome do contato quando o e-mail está só num contato; senão o nome fantasia, ou a razão social. Conta sem cliente ligado: o nome digitado no cadastro do site. Sem nada disso: `null` (use o e-mail).
- `cadastro_completo` é `true` quando a conta tem cliente ligado ou já completou o cadastro.

## 8. Painel do cliente: resumo, detalhe e nota fiscal (05/12/2026)

Só leitura. Mesma sessão e mesmo escopo de "meus orçamentos": a proposta precisa ser de um cliente ligado ao e-mail **ou** ter sido criada por esta conta (seção 4). Fora disso, **403 `PEDIDO_NAO_LIGADO`**, inclusive para número que não existe (a resposta não diz qual dos dois).

### Etapa (status do Vibe → etapa do cliente)

| Status do Vibe (`propostas.status_interno`) | `etapa.codigo` | `etapa.rotulo` |
|---|---|---|
| NOVO, NOVO / EM ARTE, NOVO_ARTE_APROVADA, AGUARDANDO, AGUARDANDO / EM ARTE, AGUARDANDO_ARTE_APROVADA, AGUARDANDO / PENDENTE | `AGUARDANDO_PAGAMENTO` | Aguardando pagamento |
| APROVADO, LIBERADO, LIBERADO / EM ARTE | `AGUARDANDO_ARTE` | Aguardando arte |
| REVISAO ATENDENTE, REVISAO PRODUCAO, EM PRODUCAO, EM IMPRESSAO(/ PENDENTE), EM ACABAMENTO(/ PENDENTE), EXPEDICAO | `EM_PRODUCAO` | Em produção |
| A RETIRAR | `PRONTO_RETIRADA` | Pronto para retirada |
| EM TRANSITO | `ENVIADO` | Enviado |
| ENTREGUE | `ENTREGUE` | Entregue |
| CANCELADO (e grafias) | `CANCELADO` | Cancelado |
| vazio ou fora da lista oficial | `EM_ANALISE` | Em análise |

A lista oficial é a do §3 de `docs/business/FLUXO-OFICIAL-STATUS-PROPOSTAS.md`; o teste `scripts/testes/painel-site.test.mts` falha se um status oficial ficar sem etapa.

### Resumo

```
GET /api/v1/site/conta/resumo
Authorization: Bearer <token>
```

```json
{
  "ok": true,
  "clientes": [{ "id_cliente": 8469, "nome": "...", "cnpj": "..." }],
  "contagens": { "a_pagar": 113, "em_producao": 7, "enviados": 2, "entregues": 300, "cancelados": 16 },
  "a_pagar": [{ "numero": 25988, "data": "...", "id_cliente": 8469, "etapa": { "codigo": "AGUARDANDO_PAGAMENTO", "rotulo": "Aguardando pagamento" }, "total": 270, "a_pagar": 270, "link_pagamento": "https://vibe.ai-ideal.com.br/p/25988-..." }],
  "em_producao": [{ "numero": 22761, "...": "..." }],
  "enviados": [{ "numero": 20464, "...": "...", "rastreio": { "codigo": "AD808641055BR", "link": "https://rastreamento.correios.com.br/app/index.php?objetos=AD808641055BR", "...": "..." } }],
  "entregues_recentes": [{ "numero": 26177, "...": "...", "rastreio": null }]
}
```

- Listas com até 5, da mais nova para a mais antiga. `em_producao` junta Aguardando arte, Em produção e Pronto para retirada.
- `a_pagar` de cada cartão é o que falta pela mesma conta da trava de quitação do Vibe. Some do cartão quando não deu para calcular, e nesse caso vale só o `total`.

### Detalhe

```
GET /api/v1/site/conta/orcamentos/<numero>
Authorization: Bearer <token>
```

```json
{
  "ok": true,
  "pedido": {
    "numero": 24261, "data": "...", "id_cliente": 8469, "cliente": "DSEG IMPRESSOS", "status": "ENTREGUE",
    "etapa": { "codigo": "ENTREGUE", "rotulo": "Entregue" }, "criado_no_site": false,
    "itens": [{ "ref": 9000, "produto": "Dseg - Triband", "descricao": "Pulseira lisa...", "opcoes": [{ "grupo": "Cor", "opcao": "Azul" }],
                "quantidade": 4, "unitario": 65, "total": 260 }],
    "frete": { "modalidade": "Entrega contratada pela gráfica", "transportadora": "SEDEX", "servico": "SEDEX", "prazo": "3 dias úteis", "valor": 29.73 },
    "rastreio": { "codigo": "AE082464918BR", "transportadora": "SEDEX", "link": "https://rastreamento.correios.com.br/app/index.php?objetos=AE082464918BR",
                  "enviado_em": "...", "entregue_em": "...", "ultimo_evento": null, "ultimo_evento_em": null },
    "valores": { "total": 289.73, "pago": 289.73, "a_pagar": 0 },
    "pagamentos": [{ "forma": "PIX", "valor": 260, "data": "...", "vencimento": "2026-10-29", "situacao": "Pago", "situacao_codigo": "PAGO", "link": null }],
    "link_pagamento": null, "aviso_pagamento": null,
    "notas": [{ "tipo": "NF-e", "numero": "49060", "data": "...", "valor": 500,
                "pdf": "/api/v1/site/conta/orcamentos/24261/nota?ref=NFE-...&arquivo=pdf", "xml": "/api/v1/site/conta/orcamentos/24261/nota?ref=NFE-...&arquivo=xml" }],
    "link_arte": null
  }
}
```

- `itens`: `ref` é o código do produto (o "Ref." do site). As `opcoes` vêm pelo nome. `unitario` é o total do item dividido pela quantidade, então o fixo de preparação já vem diluído. Item cancelado não entra.
- `frete.modalidade`: "Entrega contratada pela gráfica" (CIF), "Frete por conta do cliente" (FOB) ou "Retirada na gráfica". `prazo` e `servico` vêm da cotação escolhida. A transportadora é a do despacho; sem despacho, a escolhida no pedido.
- `rastreio`: o código confirmado no despacho, senão o objeto da prepostagem, senão o registro antigo da OS. `link` só existe quando o despacho é dos Correios; transportadora e motoboy vêm sem link. `null` quando ainda não há código.
- `pagamentos`: sem cobrança cancelada, estornada ou recusada. `situacao_codigo` pode ser `PAGO`, `EM_CONFERENCIA` (pago, à espera da conferência), `A_VENCER`, `VENCIDO` ou `A_PAGAR`. `link` é a página da cobrança no banco e só vem em cobrança aberta e não vencida.
- `valores`: o total e o pago seguem a mesma conta da área do cliente `/p/`. Em pedido cancelado, `a_pagar` é 0.
- `link_pagamento`: a área do cliente `/p/`, só quando o pedido espera pagamento e há saldo. Quando há saldo mas não há link (valor em revisão, pedido avulso, cadastro sem CPF/CNPJ...), `aviso_pagamento` traz o motivo em texto para o cliente.
- `notas`: `tipo` é "NF-e", "NF-e de remessa", "NF-e de devolução" (desde 21/12/2026) ou "NFS-e". Só notas **autorizadas, de produção e não canceladas**, o mesmo filtro do portal do parceiro. `pdf` e `xml` são caminhos desta API, `null` quando o arquivo não foi guardado.
- `link_arte`: o link ativo do portal de aprovação de arte do pedido, o mesmo do botão da lista do Vibe. `null` quando não há link.
- Nunca vêm: custo, margem, comissão, observações, chat, vendedor, dados do pagador ou faturado, PIX copia-e-cola.

### Nota fiscal (download)

```
GET /api/v1/site/conta/orcamentos/<numero>/nota?ref=<ref>&arquivo=pdf|xml
Authorization: Bearer <token>
```

- O arquivo vem no corpo da resposta, com `Content-Disposition: attachment; filename="NF-e-49060-Pedido-26289.pdf"` (cabeçalho exposto no CORS).
- O caminho exige o Bearer, então não serve como `<a href>`. O site busca com `fetch` e salva o arquivo (por exemplo, com `URL.createObjectURL(await r.blob())`).
- Pedido de outro cliente: **403 `PEDIDO_NAO_LIGADO`**. Ref que não é de nota autorizada **deste** pedido: **404 `NOTA_NAO_ENCONTRADA`**.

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
| 403 | `ENDERECO_NAO_LIGADO` | `id_endereco` que não é de um endereço do cliente do orçamento, recebido por esta conta |
| 403 | `PEDIDO_NAO_LIGADO` | Detalhe ou nota de pedido fora do escopo da conta (ou inexistente) |
| 404 | `NOTA_NAO_ENCONTRADA` | Ref que não é nota autorizada deste pedido, ou arquivo não guardado |
| 404 | `NAO_ENCONTRADO` | Identificação sem cliente ativo com e-mail válido, ou opção que não é daquele identificador: "Não encontramos. Fale com o seu vendedor." |
| 409 | `CADASTRO_JA_COMPLETO` | Completar cadastro numa conta já ligada a cliente ou que já completou |
| 422 | `CLIENTE_JA_LIGADO` | Criar orçamento com `cliente` num login que já tem cliente ligado |
| 422 | `CLIENTE_OBRIGATORIO` | Criar orçamento sem dizer o cliente (`id_cliente` com mais de um ligado; `cliente` sem nenhum) |
| 422 | `ENTREGA_OBRIGATORIA` | `cliente` sem `entrega`, ou cliente do login sem endereço e sem `entrega` |
| 422 | `ENTREGA_INDISPONIVEL` | Documento já cadastrado cujo cadastro não tem endereço |
| 422 | `FRETE_INDISPONIVEL` | O frete escolhido não veio na cotação para o CEP da entrega |
| 400 | `MODELOS_NAO_ACEITOS` | `modelos` num produto de prateleira (`pede_modelos: false`) |
| 422 | `CORES_INVALIDAS` | Divisão do item fora da regra: soma diferente da quantidade, cor que não é do produto, `id_cor` faltando ou sobrando, nome de modelo repetido, cor repetida em `cores`, ou produto com mais de uma cor sem divisão |
| 422 | `RECUSADO` | Item fora do que o site publica, ou o Vibe recusou o orçamento; o texto está em `erro` |
| 429 | `LIMITE` | Limite atingido; `Retry-After` em segundos (tabela abaixo) |
| 502 | `ENVIO_FALHOU` | O serviço de e-mail recusou o envio; o código não fica valendo |
| 503 | `ENVIO_NAO_CONFIGURADO` | "Envio de e-mail ainda não configurado" (faltam as variáveis do servidor) |
| 503 | `INDISPONIVEL` | Falha do lado do Vibe |

## Limites

| Rota | Limite |
|---|---|
| Identificar | 20 por IP a cada 10 minutos; celular, ID e documento: também 10 por IP por hora, 5 por identificador por hora, 300 por hora no total |
| Pedir código | 10 por IP a cada 10 minutos; 5 por e-mail por hora; 300 por hora no total |
| Confirmar código | 30 por IP a cada 10 minutos; e 5 erros por código |
| Criar orçamento | 10 por conta por hora; 200 por hora no total (conta também a tentativa recusada) |
| Completar cadastro | 5 por conta por hora; 100 por hora no total |

O IP não é gravado (só um balde do HMAC da rede, como na rota de frete), e o e-mail entra no contador também só como HMAC.

## Servidor (para quem mantém o Vibe)

- Variáveis: `EMAIL_API_KEY` (chave do Resend) e `EMAIL_REMETENTE` (ex.: `Ideal <nao-responda@dominio>`, domínio verificado no Resend). Sem as duas, "pedir código" responde 503 `ENVIO_NAO_CONFIGURADO`. `EMAIL_API_URL` é só para teste local.
- Envio num ponto só: `src/features/site/services/email-envio.server.ts`.
- Tabelas `site_cliente_contas`, `site_cliente_codigos`, `site_cliente_sessoes` (migration `20261202b_site_cliente_acesso`): RLS ligada, sem política, sem permissão para `anon` e `authenticated`. Código e token guardados só como HMAC com a chave de serviço; trocar essa chave derruba todas as sessões e códigos abertos.
- A ligação e-mail → clientes é calculada a cada chamada (`site_cliente_ids_do_email`), então um e-mail novo no cadastro vale já no próximo acesso, e um e-mail removido deixa de ver aquele cliente.
- Etapa 2 (migration `20261202c_site_cliente_orcamento`): a proposta é gravada por `saveProposta` (o Salvar da tela, como o Maestro no servidor) com a chave de serviço e o `user_id` do vendedor; empresa = `empresa_padrao` do cliente, senão "Ideal Grafica"; status NOVO. Origem e ligação com a conta em `site_cliente_propostas`; anexos em `site_cliente_anexos` + bucket privado `site-anexos` (`proposta/<número>/<uuid>.<ext>`). Cliente novo pela mesma função do cadastro online.
- Rodízio: `site_cliente_rodizio` (posição, `user_id`, ativo; edite a ordem ali) e `site_cliente_rodizio_vez` (última posição). `site_cliente_proximo_vendedor()` trava a linha da vez, então dois pedidos ao mesmo tempo nunca pegam o mesmo vendedor. Só cliente novo (ou cliente sem vendedor válido) usa o rodízio.
- Dono da proposta (06/12/2026, `src/features/site/lib/vendedor-site.ts`): o código de vendedor do cliente com um usuário só segue a escolha do cadastro online. Código **dividido** (hoje Lisiane/Everton Farias/Everton Dev e Edina/Edison Jr, 214 clientes): o usuário cujo nome bate com `clientes.nome_vendedor`; se nenhum bater, o dono do código (`user_id = id_vendedor`); nunca a ordem alfabética. Cliente novo do rodízio: o dono é a pessoa da vez, que recebe o próprio código e nome no cadastro. Só o orçamento do site usa essa regra; o cadastro online e as outras rotas seguem como estavam.
- Painel (seção 8): `src/features/site/services/painel-site.server.ts` (escopo, resumo, detalhe) e `nota-site.server.ts` (arquivo da nota); regras puras em `src/features/site/lib/painel-site.ts`. O painel só lê, sem migration. As fontes são as do Vibe: rastreio na precedência de `rastreio-lista.service`, saldo por `montarSituacaoAreaCliente`, notas no filtro de `link_cliente_notas_fiscais` e arquivo no bucket privado `nfe-documentos` (`<ref>/danfe.pdf`, `<ref>/nfe.xml`), baixado pela chave de serviço e entregue pela rota. Nenhuma URL do Storage sai e nada de fora é chamado.
- No Vibe, o quadro **Pedido do site** (aba Geral) lê por `/api/orcamentos/pedido-do-site/{id_int}` e abre o anexo por `/api/orcamentos/pedido-do-site/anexo/{id}` (link de 60 s), para quem enxerga a proposta pela própria sessão.
