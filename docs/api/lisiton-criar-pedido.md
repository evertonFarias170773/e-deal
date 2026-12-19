# Criar um pedido no Vibe (Lisiton)

Esta API cria **um pedido da Lisiton no Vibe** a partir do seu sistema e devolve o **link de pagamento** (PIX) do pedido.

Num só chamado ela:

1. acha o cliente final pelo CPF ou CNPJ, ou cria o cadastro dele. Ele serve **só para a entrega**: o nome, o documento, o telefone e o endereço que saem na etiqueta;
2. usa o endereço de entrega informado (reaproveita o do cadastro quando é o mesmo CEP e número);
3. cria o pedido em nome da Lisiton, com um item por produto e uma linha por cor;
4. gera a cobrança PIX **para a Lisiton** e devolve o número do pedido e o link da página de pagamento.

Depois que o PIX é pago, o pedido segue sozinho para a produção. Você não precisa chamar mais nada.

## Quem paga e o que sai no papel

- **Quem paga é a Lisiton.** A cobrança PIX sai em nome dela (cadastro 8469). O preço é o do cadastro de cada produto no Vibe, que já é o preço para a Lisiton.
- **Não há documento fiscal** nesta operação: o Vibe não emite nota para estes pedidos, e o despacho sai sem nota.
- **O cliente final só recebe.** A etiqueta de envio, a Declaração de Conteúdo e a pré-postagem dos Correios saem com o **nome, o documento, o telefone e o endereço dele**. Se ele não tiver telefone no cadastro, vai o telefone da Lisiton.
- O cliente final **não fica vinculado à Lisiton** no Vibe: ele não paga e não aparece como opção de pagador.
- Na retirada no balcão (`"codigo": "RETIRA"`), não há envio: a etiqueta do balcão identifica o pedido pela Lisiton.

---

## Endereço

```
POST https://vibe.ai-ideal.com.br/api/v1/lisiton/pedidos
Content-Type: application/json
```

A chamada deve sair **do servidor do seu sistema**, nunca do navegador do cliente.

---

## Como autenticar

Toda chamada precisa do cabeçalho **`x-api-key`** com a chave **de criação de pedidos** que o Vibe entregou para você. É uma chave diferente da chave de consulta de pedidos.

```
x-api-key: <sua-chave-de-criacao>
```

- Guarde a chave no servidor, nunca em página de navegador ou aplicativo.
- Não mande a chave por e-mail nem por mensagem. Se ela vazar, peça uma nova: a antiga deixa de valer.

---

## O que enviar (corpo JSON)

```json
{
  "chave_idempotencia": "LST-2026-000123",
  "cliente": {
    "documento": "418.273.946-92",
    "nome": "Fulano de Tal",
    "email": "fulano@exemplo.com.br",
    "telefone": "(51) 99999-0000"
  },
  "endereco": {
    "cep": "90010-150",
    "logradouro": "Rua dos Andradas",
    "numero": "1000",
    "complemento": "sala 2",
    "bairro": "Centro Histórico",
    "cidade": "Porto Alegre",
    "uf": "RS"
  },
  "transportadora": { "cnpj": "15.165.312/0001-22" },
  "itens": [
    {
      "produto": 9000,
      "cores": [
        { "cor": "Verde Flúor", "quantidade": 3 },
        { "cor": "Azul Médio", "quantidade": 2 }
      ]
    },
    { "produto": 201, "cores": [{ "cor": "Branca", "quantidade": 1 }] }
  ],
  "observacao": "Evento de 10/12",
  "orientacao_producao": "Numerar de 001 a 300\nPacotes de 50, separados por cor",
  "instrucoes_entrega": "Entregar das 8h às 12h\nFalar com Joana (51) 98888-0000\nPortão lateral, ao lado da farmácia",
  "url_documentos": "https://documentos.exemplo.com.br/pedido/LST-2026-000123"
}
```

| Campo | Obrigatório | Regra |
|---|---|---|
| `chave_idempotencia` | sim | Texto de 8 a 100 caracteres, **único por pedido** no seu sistema (por exemplo, o número do pedido de vocês). Veja "Repetir a chamada". |
| `cliente.documento` | sim | CPF (11 dígitos) ou CNPJ (14 dígitos), com ou sem pontuação. Precisa ser válido. |
| `cliente.nome` | sim | Nome ou razão social do cliente final. É o nome que sai na etiqueta (quando ele ainda não tem cadastro no Vibe). |
| `cliente.email` | não | Grava no cadastro novo. No cadastro que já existe, só entra se ele estiver sem e-mail. |
| `cliente.telefone` | não | Grava no cadastro novo. No cadastro que já existe, só entra se ele estiver sem nenhum telefone. É o telefone que sai na etiqueta; sem telefone no cadastro, sai o da Lisiton. |
| `endereco.cep` | sim | 8 dígitos. |
| `endereco.logradouro`, `numero`, `bairro`, `cidade` | sim | Texto. |
| `endereco.complemento` | não | Texto. |
| `endereco.uf` | sim | 2 letras. |
| `transportadora.cnpj` | um dos dois | CNPJ da transportadora que vai retirar (o frete é FOB). Ela precisa estar cadastrada no Vibe. |
| `transportadora.codigo` | um dos dois | `"MELHOR_ENVIO"` (envio pelo Melhor Envio, no lugar do CNPJ) ou `"RETIRA"` (retirada no balcão). Nenhum outro código é aceito. |
| `itens` | sim | Pelo menos um. Cada produto aparece **uma vez**, com todas as cores dele dentro. |
| `itens[].produto` | sim | Um dos 6 códigos da tabela abaixo. |
| `itens[].cores[].cor` | sim | Uma cor da lista do produto (abaixo). Maiúscula, minúscula e acento não importam. |
| `itens[].cores[].quantidade` | sim | Inteiro maior que zero, na unidade de venda do produto (a mesma do orçamento do Vibe). |
| `observacao` | não | Texto livre, até 1.000 caracteres. Fica registrado no pedido, numa linha só, e não chega à produção. Veja "Observação, produção e entrega". |
| `orientacao_producao` | não | Orientação técnica de produção: cor, numeração, corte, acabamento. Texto, até 1.000 caracteres, com as quebras de linha mantidas. Sai na ordem de serviço da produção. |
| `instrucoes_entrega` | não | Instruções de entrega: horário, pessoa de contato, ponto de referência. Texto, até 1.000 caracteres, com as quebras de linha mantidas. Aparece para a expedição na hora de despachar. |
| `url_documentos` | não | Link fixo da página com a nota fiscal e a etiqueta/minuta deste pedido. Só https e só de domínio permitido. Veja "Link dos documentos". |

Quando o cliente final já tem cadastro no Vibe, a API só **completa o que está vazio**: o telefone, se o cadastro não tiver nenhum, e o e-mail, se não tiver e-mail. Um telefone ou e-mail já preenchido nunca é trocado. O nome, o documento, os endereços já cadastrados e os demais dados ficam como estão.

### Transportadora: um campo só

Envie **exatamente um** dos dois campos da transportadora. Os dois juntos, ou nenhum deles, é recusado com `422 dados_invalidos`.

| Como vai | O que enviar | O que o Vibe grava |
|---|---|---|
| Transportadora contratada pelo cliente (FOB) | `"transportadora": { "cnpj": "17.112.478/0001-06" }` | FOB, frete zero, a transportadora do CNPJ |
| Melhor Envio | `"transportadora": { "codigo": "MELHOR_ENVIO" }` | FOB, frete zero, o Melhor Envio |
| Retirada no balcão | `"transportadora": { "codigo": "RETIRA" }` | Retirada, frete zero, sem transportadora (o mesmo que a opção RETIRA da tela do Vibe) |

Na retirada, o endereço do cliente final continua obrigatório e fica registrado no pedido.

### Observação, produção e entrega

Os três campos de texto são opcionais e vão para lugares diferentes do pedido. Mande cada informação no campo dela: a produção não lê a `observacao`, e a expedição só lê as `instrucoes_entrega`.

| Campo | Para quê | Onde a Ideal vê | Quebra de linha | Limite |
|---|---|---|---|---|
| `observacao` | Registro geral do pedido | Observações internas do pedido. Não sai na ordem de serviço nem no despacho. | Não: as linhas viram uma só | 1.000 caracteres; o que passar é cortado |
| `orientacao_producao` | Como fabricar: cor, numeração, corte, acabamento | Orientação técnica de produção do pedido: ordem de serviço (impressa) e boletim da produção | Sim | 1.000 caracteres; acima disso, `422` |
| `instrucoes_entrega` | Como entregar: horário, contato, ponto de referência | Instruções de entrega do pedido: painel e janela de despacho da expedição, ordem de serviço e boletim | Sim | 1.000 caracteres; acima disso, `422` |

- No JSON, a quebra de linha é `\n`. `\r\n` também é aceito e vira uma quebra só.
- Espaços nas pontas são tirados. Um texto vazio, só com espaços ou `null` é o mesmo que não mandar o campo.
- O limite conta caracteres, depois de juntar o `\r\n`. Um emoji conta como um.
- Acima do limite, ou com um valor que não é texto (número, lista, objeto), a resposta é `422 dados_invalidos` e **nada é gravado**. A `mensagem` diz o campo e o tamanho:

```json
{
  "erro": "dados_invalidos",
  "mensagem": "instrucoes_entrega tem 1.240 caracteres; o limite é 1.000. Nada foi gravado."
}
```

- Os dois textos **não saem na etiqueta** de envio.
- Eles fazem parte do conteúdo do pedido: repetir a `chave_idempotencia` com outro texto é recusado com `409 chave_reusada`. Depois de criado o pedido, a correção é feita pela Ideal no Vibe.
- Quem não manda os campos novos não precisa mudar nada: o pedido sai como antes.

### Link dos documentos

`url_documentos` é o endereço da página do seu sistema com a nota fiscal e a etiqueta/minuta do pedido. A expedição da Ideal abre esse link na hora de despachar.

- É **um link fixo por pedido**, que abre sem login. Os arquivos podem ficar prontos depois: até lá a página mostra "aguardando".
- Precisa começar com `https://` e ser de um **domínio permitido**. A lista fica no Vibe: peça à Ideal para incluir o seu antes de usar o campo. Enquanto a lista estiver vazia, o pedido com o campo é recusado.
- O domínio é comparado **por inteiro**: com `documentos.exemplo.com.br` liberado, `exemplo.com.br` e `outro.exemplo.com.br` não valem.
- O link não pode ter usuário, senha, porta nem espaços, e vai até 1.000 caracteres.
- Fora dessas regras, a resposta é `422 dados_invalidos`, a `mensagem` diz o motivo e nada é gravado.
- Sem o campo (ou com ele vazio ou `null`), o pedido é criado normalmente, sem link.
- O link faz parte do conteúdo do pedido: repetir a `chave_idempotencia` com outro link, ou com um link que antes não foi enviado, é recusado com `409 chave_reusada`. O link não pode ser trocado depois.

| `url_documentos` (com `documentos.exemplo.com.br` liberado) | Resultado |
|---|---|
| `https://documentos.exemplo.com.br/pedido/LST-2026-000123` | aceito |
| `http://documentos.exemplo.com.br/pedido/LST-2026-000123` | `422`: precisa ser https |
| `https://outro.com.br/pedido/LST-2026-000123` | `422`: domínio não permitido |

Exemplo da recusa:

```json
{
  "erro": "dados_invalidos",
  "mensagem": "url_documentos: o domínio outro.com.br não está entre os permitidos (documentos.exemplo.com.br)."
}
```

### Produtos e cores aceitos

| Código | Produto | Cores aceitas |
|---|---|---|
| 9000 | Dseg - Triband | as 20 cores Triband |
| 9002 | Dseg - Jet Band | **só Branca** |
| 9003 | Dseg - Bracelete | as 20 cores Triband |
| 9004 | Dseg - Pino | as 20 cores Triband |
| 201 | Pulseira Hospitalar Infantil | Branca |
| 202 | Pulseira Hospitalar Adulto | Branca |

As 20 cores Triband, com os nomes exatos do Vibe: Amarela Canario, Amarelo Fluor, Azul Claro, Azul Médio, Branca, Creme, Dourada, Laranja Fluor, Lilás, Pink Fluor, Prata, Púrple, Rosa Bebê, Azul Escuro, Verde Flúor, Vermelho Fluor, Verde Claro, Preta - Tarja, Verde Bandeira, Marron.

"Azul", "Azul Celeste", "Roxo" e "Verde Agua" **não existem** no Vibe e são recusados.

O Jet Band (9002), a 201 e a 202 só aceitam Branca: qualquer outra cor é recusada com `422 cor_nao_aceita` e a mensagem "O produto 9002 (Dseg - Jet Band) é só Branca...".

O preço, o frete (FOB ou retirada, sem valor) e a empresa do pedido são definidos pelo Vibe. Você não envia valores.

---

## O que volta

**201** — pedido criado agora. **200** — a mesma chave já tinha criado o pedido (veja "Repetir a chamada").

```json
{
  "id_int": 25950,
  "idempotente": false,
  "url_pagamento": "https://vibe.ai-ideal.com.br/p/25950-3f9a...",
  "pix": {
    "status": "gerado",
    "valor": 377,
    "vencimento": "2026-11-30",
    "copia_e_cola": "00020126..."
  }
}
```

| Campo | O que é |
|---|---|
| `id_int` | Número do pedido no Vibe. É o mesmo da consulta `GET /api/v1/lisiton/pedidos/{id_int}`. |
| `idempotente` | `true` quando a chave já tinha sido usada e nada novo foi criado. |
| `url_pagamento` | Página de pagamento do pedido. A cobrança é da Lisiton. |
| `pix.status` | `gerado` (o copia e cola está pronto), `em_preparacao` (o banco ainda está gerando; a página atualiza sozinha) ou `pendente` (o pedido foi criado, mas o PIX não saiu agora). |
| `pix.valor`, `pix.vencimento`, `pix.copia_e_cola` | Os dados do PIX, quando gerado. |
| `pix.mensagem` | Só no `pendente`: o motivo. O link continua valendo; repita a chamada com a mesma chave para tentar o PIX de novo. |

---

## Repetir a chamada (idempotência)

- **Mesma chave, mesmo conteúdo:** o Vibe não cria outro pedido nem outra cobrança. Devolve o mesmo `id_int` e o mesmo link, com `idempotente: true`. Use isso sempre que a resposta não chegar (queda de rede, tempo esgotado).
- **Mesma chave, conteúdo diferente:** recusado com **409** `chave_reusada`. Um pedido novo precisa de uma chave nova.

---

## Erros

| Código | `erro` | O que fazer |
|---|---|---|
| **400** | `json_invalido`, `chave_invalida` | Confira o corpo e a chave de idempotência. |
| **401** | `nao_autorizado` | Confira o cabeçalho `x-api-key`. |
| **409** | `chave_reusada` | A chave já foi usada com outro conteúdo: use uma chave nova. |
| **409** | `em_processamento` | O mesmo pedido está sendo criado agora. Repita em alguns segundos com a mesma chave. |
| **422** | `dados_invalidos`, `produto_nao_aceito`, `cor_nao_aceita`, `produto_inativo`, `transportadora_nao_cadastrada`, `lisiton_*` | A `mensagem` diz o que corrigir. Nada foi gravado. |
| **429** | `muitas_tentativas` | Espere 1 minuto (limite de 20 chamadas por minuto). |
| **500** | `erro_interno` | Nada foi gravado. Repita com a mesma chave. |
| **503** | `indisponivel` | Pagamento online fora do ar. Nada foi criado; tente mais tarde. |

Toda resposta de erro tem `erro` (código fixo) e `mensagem` (texto para gente).

---

## Cancelar um pedido

**Não existe cancelamento pela API.** Para cancelar, fale com a Ideal: o cancelamento é feito pela equipe dentro do Vibe.

---

## Depois do pagamento

O PIX pago é conferido pelo Vibe, e o pedido vai para a produção sem nenhuma ação sua. O andamento e os dados de envio continuam na consulta `GET /api/v1/lisiton/pedidos/{id_int}` ([lisiton-pedidos.md](lisiton-pedidos.md)). O link de pagamento também pode ser pedido de novo pela API de link ([link-pagamento.md](link-pagamento.md)), com a chave da Lisiton.
