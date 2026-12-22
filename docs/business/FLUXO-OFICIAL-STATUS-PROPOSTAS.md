# FLUXO-OFICIAL-STATUS-PROPOSTAS.md

Versão: 3.5  
Status: Oficial  
Última atualização: 12/10/2026  
Projeto: Vibe

---

# Fluxo Oficial de Status das Propostas

Este documento define o fluxo oficial de evolução de `public.propostas.status_interno` no Vibe.

Ele organiza a relação entre:

- Comercial;
- Financeiro;
- Arte;
- Produção;
- Expedição;
- cancelamento;
- auditoria;
- entrada e retirada da fila produtiva.

Este documento não autoriza automações, triggers, migrations, RPCs, views ou alterações de RLS.

---

# 1. Princípios Fundamentais

## 1.1 Entidade central

A entidade comercial principal é:

```text
public.propostas
```

Chave operacional:

```text
public.propostas.id_int
```

## 1.2 Estado operacional global

O campo:

```text
public.propostas.status_interno
```

representa o estado operacional global exibido pela proposta.

Ele não substitui:

- status financeiro;
- confirmação de recebimento;
- situação de boleto;
- status de arte por modelo;
- status de Produção por item;
- liberação para Fiscal;
- entrada na fila de Produção (manual, ou automática para pedido 100% de prateleira — §9.1).

## 1.3 Entrada na Produção

A entrada oficial na fila de Produção é controlada por:

```text
public.propostas.is_prd_aprovado
```

Regra:

```text
is_prd_aprovado = true
```

significa que a proposta foi explicitamente liberada para aparecer no fluxo produtivo.

`status_interno` e `is_prd_aprovado` possuem responsabilidades diferentes.

## 1.4 Evidência não é autorização

Dados de outras tabelas podem servir como evidência para recomendar ou validar uma transição.

Eles não devem alterar `status_interno` automaticamente sem uma automação oficialmente homologada.

---

# 2. Fontes Relacionadas

## Comercial

```text
public.propostas
public.produtos_proposta
public.complementos_frete   (ledger do frete do pedido complementar)
```

## Financeiro

```text
public.pagamentos_v2
public.boletos
```

## Arte e Produção

```text
public.propostas_os           (cabeçalho da OS — 1 por pedido; era public.pedidos)
public.propostas_os_setores   (boletim de cada setor — 1 por setor)
public.pedidos_modelos
public.pedidos_artes          (somente arte/briefing)
```

## Auditoria e comunicação

```text
public.propostas_chat
public.propostas_pendencias
```

Cada fonte mantém sua própria responsabilidade.

Não usar `public.propostas.status_interno` como prova de pagamento.

Não usar `public.pagamentos_v2` como substituto do pedido produtivo.

Não usar `public.boletos` como substituto de `public.pagamentos_v2`.

---

# 3. Lista Oficial de Status

Os status operacionais reconhecidos são:

```text
NOVO
NOVO / EM ARTE
NOVO_ARTE_APROVADA
AGUARDANDO
AGUARDANDO / EM ARTE
AGUARDANDO_ARTE_APROVADA
AGUARDANDO / PENDENTE
LIBERADO
LIBERADO / EM ARTE
CANCELADO
REVISAO ATENDENTE
REVISAO PRODUCAO
EM PRODUCAO
EM IMPRESSAO
EM IMPRESSAO / PENDENTE
EM ACABAMENTO
EM ACABAMENTO / PENDENTE
EXPEDICAO
A RETIRAR
EM TRANSITO
ENTREGUE
```

`EM IMPRESSAO / PENDENTE` e `EM ACABAMENTO / PENDENTE` foram ratificados em 23/07/2026 como pausas operacionais da etapa base correspondente (mesmo padrão de separador de `AGUARDANDO / PENDENTE`).

`NOVO_ARTE_APROVADA` e `AGUARDANDO_ARTE_APROVADA` entraram na lista em 28/09/2026. São automáticos, gravados pelo motor de status quando todas as artes estão aprovadas antes do pagamento, e o sufixo `_ARTE_APROVADA` tem o mesmo tratamento de ` / EM ARTE`: `NOVO_ARTE_APROVADA` conta como `NOVO` e `AGUARDANDO_ARTE_APROVADA` como `AGUARDANDO` — ver §6.5.1.

Status desconhecido não deve ser convertido automaticamente para `NOVO`.

A interface deve preservar o valor recebido e apresentar fallback controlado.

O Maestro usa esta mesma lista (`src/features/maestro/core/agent/maestro-agent-status.ts`). O teste `scripts/testes/maestro-status.test.mts` lê o bloco acima e falha se as duas divergirem: status novo aqui precisa entrar lá no mesmo commit.

---

# 4. Agrupamento Operacional

## Comercial inicial

```text
NOVO
NOVO / EM ARTE
NOVO_ARTE_APROVADA
```

## Financeiro pendente

```text
AGUARDANDO
AGUARDANDO / EM ARTE
AGUARDANDO_ARTE_APROVADA
AGUARDANDO / PENDENTE
```

## Comercial e financeiro liberados

```text
LIBERADO
LIBERADO / EM ARTE
```

## Revisão e Produção

```text
REVISAO ATENDENTE
REVISAO PRODUCAO
EM PRODUCAO
EM IMPRESSAO
EM IMPRESSAO / PENDENTE
EM ACABAMENTO
EM ACABAMENTO / PENDENTE
```

## Expedição

```text
EXPEDICAO
A RETIRAR
EM TRANSITO
ENTREGUE
```

## Encerramento negativo

```text
CANCELADO
```

---

# 5. Fluxo Geral

```text
NOVO
+-- arte iniciada
¦   +-- NOVO / EM ARTE
¦
+-- cobrança ativa criada
    +-- AGUARDANDO
        +-- arte iniciada
        ¦   +-- AGUARDANDO / EM ARTE
        ¦
        +-- pendência operacional relevante
        ¦   +-- AGUARDANDO / PENDENTE
        ¦
        +-- condição financeira aceita
            +-- LIBERADO
                +-- arte em andamento
                ¦   +-- LIBERADO / EM ARTE
                ¦       +-- artes concluídas
                ¦           +-- REVISAO ATENDENTE
                ¦
                +-- arte não necessária ou concluída
                    +-- REVISAO ATENDENTE
                        +-- revisão do atendente concluída
                            +-- REVISAO PRODUCAO
                                +-- Produção iniciada
                                    +-- EM PRODUCAO
                                        +-- impressão iniciada
                                            +-- EM IMPRESSAO
                                                +-- acabamento iniciado
                                                    +-- EM ACABAMENTO
                                                        +-- envio para Expedição
                                                            +-- EXPEDICAO
                                                                +-- retirada
                                                                ¦   +-- A RETIRAR
                                                                ¦
                                                                +-- transporte
                                                                    +-- EM TRANSITO
                                                                        +-- ENTREGUE
```

`CANCELADO` pode encerrar o fluxo quando o cancelamento for permitido e processado oficialmente.

---

# 6. Regras por Status

## 6.1 `NOVO`

Representa proposta criada, ainda sem cobrança ativa e sem fluxo de arte em andamento.

Não significa:

- pagamento confirmado;
- pedido liberado;
- Produção iniciada;
- proposta aprovada.

Transições esperadas:

```text
NOVO → NOVO / EM ARTE
NOVO → AGUARDANDO
NOVO → CANCELADO
```

## 6.2 `NOVO / EM ARTE`

Representa proposta ainda sem liberação financeira, mas com trabalho de arte iniciado.

A arte pode começar antes da confirmação financeira.

Isso não autoriza:

- impressão;
- fabricação;
- expedição;
- entrada automática na fila produtiva.

Transições esperadas:

```text
NOVO / EM ARTE → AGUARDANDO / EM ARTE
NOVO / EM ARTE → CANCELADO
```

## 6.3 `AGUARDANDO`

Representa proposta com cobrança ativa ou condição financeira pendente.

Cobranças canceladas não devem manter a proposta em `AGUARDANDO` apenas por existirem historicamente.

Evidências possíveis:

```text
public.pagamentos_v2.status = 'A_RECEBER'
public.pagamentos_v2.status = 'A_VENCER'
```

Transições esperadas:

```text
AGUARDANDO → AGUARDANDO / EM ARTE
AGUARDANDO → AGUARDANDO / PENDENTE
AGUARDANDO → LIBERADO
AGUARDANDO → CANCELADO
```

## 6.4 `AGUARDANDO / EM ARTE`

Representa condição financeira ainda pendente e arte em andamento.

A proposta ainda não está liberada para fabricação.

Transições esperadas:

```text
AGUARDANDO / EM ARTE → LIBERADO / EM ARTE
AGUARDANDO / EM ARTE → AGUARDANDO / PENDENTE
AGUARDANDO / EM ARTE → CANCELADO
```

## 6.5 `AGUARDANDO / PENDENTE`

Representa proposta aguardando condição financeira e com pendência operacional que precisa de ação.

A pendência deve estar registrada em:

```text
public.propostas_pendencias
```

Não usar esse status como substituto de uma pendência detalhada.

Transições esperadas:

```text
AGUARDANDO / PENDENTE → AGUARDANDO
AGUARDANDO / PENDENTE → AGUARDANDO / EM ARTE
AGUARDANDO / PENDENTE → LIBERADO
AGUARDANDO / PENDENTE → CANCELADO
```

## 6.5.1 `NOVO_ARTE_APROVADA` e `AGUARDANDO_ARTE_APROVADA`

Vigentes desde 01/07/2026 (primeira gravação no audit); documentados em 28/09/2026.

Representam `NOVO` e `AGUARDANDO` com **todas as artes já aprovadas** antes da liberação financeira. São automáticos: ninguém os escolhe na tela.

**Quem grava.** O motor de status (`src/features/orcamentos/services/status-engine.service.ts`, `calcularStatusRecomendado`), pelo gravador `aplicarStatusRecomendadoProposta` (`status-writer.service.ts`), que registra a mudança no chat do pedido. O motor roda:

- ao abrir o pedido (`/api/orcamentos/sync-status`; no chat, setor `STATUS_ENGINE_FASE_4A`);
- nas rotas financeiras — confirmar e cancelar cobrança, abonar e resolver diferença, `trigger-automacao` (setor `AUTO_FINANCEIRO`).

**Regra que grava.** Proposta não avulsa, com modelos, e todos os modelos com `pedidos_modelos.status_arte` em `APROVADA`, `APROVADO`, `APROVADA_CLIENTE`, `LIBERADA`, `IMPRESSA` ou `NAO_NECESSARIA`. Com isso, o resultado financeiro do motor vira:

```text
NOVO       → NOVO_ARTE_APROVADA
AGUARDANDO → AGUARDANDO_ARTE_APROVADA
LIBERADO   → REVISAO ATENDENTE   (regra já existente, inalterada)
```

**Tratamento como sufixo.** `_ARTE_APROVADA` é tratado como ` / EM ARTE`: o status base é `NOVO` ou `AGUARDANDO`, e o pedido continua na família financeira. Pontos que aplicam isso:

- motor de status (`baseStatus` / `FAMILIA_FINANCEIRA`): reavalia a cobertura normalmente — pedido pago nesses status vai a `LIBERADO` e, com as artes aprovadas, a `REVISAO ATENDENTE`;
- área do cliente (`/p/<token>`): a página oferece o pagamento, como para `NOVO` e `AGUARDANDO`;
- frete complementar: a rota `/api/orcamentos/complementar/aplicar-frete` e a função `complementar_aplicar_frete` aceitam o complemento nesses dois status;
- exibição (`composeStatusEmArte`): com `propostas.em_arte` ligado, a arte voltou para andamento e a tela mostra `NOVO / EM ARTE` ou `AGUARDANDO / EM ARTE`;
- fase de orçamento do frete (`estaNaFaseDeOrcamento`, `modalidade-frete.ts`), que já reconhecia o sufixo.

**No banco.** `atualizar_status_financeiro_proposta` (trigger de `pagamentos_v2`, `produtos_proposta` e `cotacao_frete`) não protege os dois valores e os trata como família financeira: regrava pelo quadro de pagamentos (`NOVO`, `AGUARDANDO` ou `APROVADO`). Por isso eles alternam com `NOVO`/`AGUARDANDO` quando o orçamento é salvo e o pedido é reaberto — é esperado, não é defeito.

Transições esperadas:

```text
NOVO_ARTE_APROVADA → NOVO | AGUARDANDO | AGUARDANDO_ARTE_APROVADA
NOVO_ARTE_APROVADA → LIBERADO → REVISAO ATENDENTE   (pagamento confirmado)
NOVO_ARTE_APROVADA → CANCELADO
AGUARDANDO_ARTE_APROVADA → AGUARDANDO | NOVO
AGUARDANDO_ARTE_APROVADA → LIBERADO → REVISAO ATENDENTE   (pagamento confirmado)
AGUARDANDO_ARTE_APROVADA → CANCELADO
```

Como `NOVO` e `AGUARDANDO`, não autorizam impressão, fabricação nem entrada na fila produtiva.

## 6.6 `LIBERADO`

Representa proposta com condição comercial e financeira considerada suficiente para avançar.

Não significa automaticamente:

```text
is_prd_aprovado = true
```

A entrada na Produção continua dependendo de ação explícita.

Transições esperadas:

```text
LIBERADO → LIBERADO / EM ARTE
LIBERADO → REVISAO ATENDENTE
LIBERADO → CANCELADO
```

## 6.7 `LIBERADO / EM ARTE`

Representa proposta comercialmente liberada, mas com arte ainda em andamento.

Transições esperadas:

```text
LIBERADO / EM ARTE → REVISAO ATENDENTE
LIBERADO / EM ARTE → CANCELADO
```

Antes de avançar, validar a situação dos modelos e artes existentes.

## 6.8 `REVISAO ATENDENTE`

Representa proposta pronta para conferência final do atendente antes do encaminhamento produtivo.

Validar:

- cliente;
- itens;
- quantidades;
- modelos;
- arte;
- numeração;
- observações;
- frete;
- contexto financeiro;
- pendências abertas.

Transição esperada:

```text
REVISAO ATENDENTE → REVISAO PRODUCAO
```

## 6.9 `REVISAO PRODUCAO`

Representa proposta encaminhada para análise da equipe responsável pela Produção.

Nesse estágio, validar:

- elegibilidade produtiva;
- OS ou Boletim;
- modelos;
- arte;
- numeração;
- prioridade;
- materiais;
- capacidade;
- prazo;
- liberação para Produção (§9.1).

Transição esperada:

```text
REVISAO PRODUCAO → EM PRODUCAO
```

A entrada na lista oficial depende também de `is_prd_aprovado = true`.

## 6.10 `EM PRODUCAO`

Representa execução produtiva iniciada.

Não deve ser atribuído somente porque a arte foi aprovada ou o pagamento foi confirmado.

Transição esperada:

```text
EM PRODUCAO → EM IMPRESSAO
```

## 6.11 `EM IMPRESSAO`

Representa impressão em andamento.

Transições esperadas:

```text
EM IMPRESSAO → EM ACABAMENTO
EM IMPRESSAO → EM IMPRESSAO / PENDENTE
```

## 6.11.1 `EM IMPRESSAO / PENDENTE`

Representa impressão pausada por impedimento operacional (ex.: falta de material, aguardo de arte ou máquina indisponível).

O motivo da pausa é opcional e, quando informado, é registrado na auditoria.

Transições esperadas:

```text
EM IMPRESSAO / PENDENTE → EM IMPRESSAO
```

A retomada da etapa base é a transição natural. Qualquer outra saída é excepcional, com motivo opcional.

## 6.12 `EM ACABAMENTO`

Representa atividades posteriores à impressão, como corte, serrilha, dobra, laminação, revisão e embalagem.

Transições esperadas:

```text
EM ACABAMENTO → EXPEDICAO
EM ACABAMENTO → EM ACABAMENTO / PENDENTE
```

## 6.12.1 `EM ACABAMENTO / PENDENTE`

Representa acabamento pausado por impedimento operacional.

O motivo da pausa é opcional e, quando informado, é registrado na auditoria.

Transições esperadas:

```text
EM ACABAMENTO / PENDENTE → EM ACABAMENTO
```

A retomada da etapa base é a transição natural. Qualquer outra saída é excepcional, com motivo opcional.

## 6.13 `EXPEDICAO`

Representa produto concluído e encaminhado ao fluxo de entrega.

Transições:

```text
EXPEDICAO → A RETIRAR
EXPEDICAO → EM TRANSITO
```

A escolha depende do método real de entrega.

O próximo natural é determinado pela cotação de frete escolhida (`public.cotacao_frete.escolhido = true`):

- serviço de retirada (ex.: `RETIRA BALCÃO`, `RETIRADA LOCAL`) → natural é `A RETIRAR`;
- serviço de transporte (transportadora, SEDEX, motoboy etc.) → natural é `EM TRANSITO`;
- sem cotação escolhida ou serviço não informativo → nenhum dos dois é natural; ambos ficam disponíveis com confirmação.

### Pedido complementar (14/09/2026)

O pedido complementar é uma **proposta própria**, vinculada ao principal por `propostas.id_int_pedido_principal`. Ele nasce em `NOVO` e percorre o mesmo fluxo de qualquer proposta: cobrança própria, arte própria, liberação e produção. Nenhum status é herdado do principal.

Na Expedição, os dois saem na mesma caixa:

- o despacho é feito **pelo principal**, e o complemento que está em `EXPEDICAO` e pago integralmente faz a **mesma transição** (`A RETIRAR`, `EM TRANSITO` ou permanência em `EXPEDICAO` aguardando coleta), registrada em `os_status_log` com o motivo *"Despacho conjunto com #X"*;
- a confirmação de coleta e a marcação de entregue do principal acompanham o complemento que está no mesmo status;
- **"Voltar status" do principal não acompanha**: o complemento permanece onde está.

Regra completa em `PEDIDO-COMPLEMENTAR.md`.

## 6.14 `A RETIRAR`

Representa pedido pronto aguardando retirada.

A confirmação da retirada deve seguir o fluxo oficial.

A transição final pode ser:

```text
A RETIRAR → ENTREGUE
```

## 6.15 `EM TRANSITO`

Representa pedido coletado ou despachado.

Transição:

```text
EM TRANSITO → ENTREGUE
```

A confirmação deve vir de evidência operacional válida.

## 6.16 `ENTREGUE`

Representa entrega concluída.

É estado terminal positivo, inclusive para o fluxo público de QR de produção: após `ENTREGUE`, o QR apenas informa a conclusão e não oferece transições.

Uma reabertura precisa de fluxo específico e auditoria, executado exclusivamente pelo ERP.

Desde 11/10/2026 existe um atalho para chegar a `ENTREGUE` sem passar pela produção nem pela Expedição: **Marcar como entregue**, no menu Ações da lista de Pedidos, só para administrador e só a partir de `LIBERADO` (commit `c818220`). Ele grava `expedicoes.data_entrega` com o dia da marcação (uma data existente não é sobrescrita), muda o status e registra em `os_status_log` com a origem `ATALHO_LISTA_ENTREGUE`. Não toca em faturamento, cobranças, boletos, Conta Corrente nem Conferência, e não tem desmarcar.

## 6.17 `CANCELADO`

Representa encerramento cancelado da proposta.

O cancelamento precisa considerar:

- cobrança;
- pagamento;
- boleto;
- produção iniciada;
- nota fiscal;
- expedição;
- integração externa;
- permissões;
- motivo;
- auditoria.

Não retornar automaticamente para `NOVO`.

---

# 7. Regra Financeira

## 7.1 Recebimento real

Fonte:

```text
public.pagamentos_v2
```

Recebimento efetivo:

```text
status = 'PAID'
```

Quando exigido pelo fluxo atual:

```text
confirmado = true
```

## 7.2 Recebimento futuro aprovado

Um registro:

```text
status = 'A_VENCER'
AND confirmado = true
```

representa condição futura aprovada.

Ele não deve ser descrito como dinheiro já recebido.

Pode ser aceito como condição para avanço comercial quando a regra oficial permitir.

## 7.3 Cobrança pendente

```text
status = 'A_RECEBER'
```

representa cobrança ainda não aprovada ou não concluída.

## 7.4 Cancelamento

```text
status = 'CANCELADO'
```

não conta como cobrança ativa para manter a proposta em `AGUARDANDO`.

## 7.5 Boletos

Fonte:

```text
public.boletos
```

Boletos representam contas a receber e vencimentos.

Eles não devem substituir `public.pagamentos_v2` na apuração de recebimento real.

---

# 8. Regra de Arte

Fontes:

```text
public.pedidos_modelos
public.pedidos_artes
```

A arte pode fornecer evidência para estados compostos.

Ela não deve promover o status global sem transição homologada.

Antes de avançar de `LIBERADO / EM ARTE` para `REVISAO ATENDENTE`, confirmar:

- modelos esperados;
- arte exigida;
- existência do arquivo;
- situação de cada modelo;
- ausência de pendência bloqueante;
- responsável pela aprovação.

O fluxo atual de arte precisa respeitar as permissões da Matriz de Segurança.

## 8.1 Arte dispensada — produto de prateleira

Vigente desde 10/08/2026.

Produto de prateleira é vendido pronto: não existe arte para criar, revisar ou
aprovar. O indicador é:

```text
public.produtos.is_estoque = true
```

congelado no item da proposta no momento do save:

```text
public.produtos_proposta.is_estoque
```

A dispensa vale quando a proposta **não é avulsa**, tem **ao menos um item
ativo** (`status_item <> 'CANCELADO'`) e **todos** os itens ativos são de
prateleira. Uma única linha sem o flag mantém o fluxo de arte integral.

Nesse caso a transição `LIBERADO → REVISAO ATENDENTE` ocorre sem passar por
arte — é a materialização do "ou dispensada" já previsto em §6.6 e na matriz da
§13. Não há status novo.

A dispensa **não** altera:

- a exigência financeira (cobertura integral pela regra oficial de quitação);
- a revisão do atendente;
- a liberação para Produção (`is_prd_aprovado`, §9.1) — que, para pedido
  100% de prateleira, pode ser automática, mas passa pelas mesmas validações.

Aplicada em três pontos, para não depender da interface:

```text
src/features/orcamentos/services/status-engine.service.ts   (evidência arteDispensada)
public.check_and_promote_proposta                            (garantia no banco)
public.atualiza_flag_arte_proposta                           (flag propostas.em_arte)
```

Ocultar a aba "Artes" na proposta é apenas apresentação.

O flag `propostas.em_arte` é calculado exclusivamente pelo trigger
`trg_sync_arte_pendente` → `atualiza_flag_arte_proposta()`, e ele também
dispensa a arte: quando todos os itens ativos de `produtos_proposta` têm
`is_estoque = true`, `em_arte` recebe `false` sem consultar os modelos. A
definição de dispensa é a mesma de `check_and_promote_proposta` — ao menos um
item ativo (`status_item <> 'CANCELADO'`) e todos de prateleira.

Isso vale desde 18/08/2026 (`supabase/migrations/20260818_em_arte_dispensada_produto_prateleira.sql`).
Antes disso o documento afirmava que pedido de prateleira não gera pendência de
arte porque não teria modelos — **premissa falsa**: os lotes de cor/quantidade
da aba Pedido são `pedidos_modelos` como quaisquer outros e nascem
`status_arte = 'PENDENTE'`. Como não há arte para aprovar, esse status nunca
mudava e `em_arte` ficava `true` para sempre: a proposta aparecia como
"LIBERADO / EM ARTE", caía no card EM ARTE e carregava na produção a pendência
"Aguardando liberação de arte" — uma etapa sem como ser concluída.

**Limitação conhecida:** o recálculo do flag só acontece em eventos de
`pedidos_modelos` (INSERT/DELETE/UPDATE de `status_arte` ou `id_int`). Marcar ou
desmarcar `is_estoque` em `produtos_proposta` sem salvar nenhum modelo depois
deixa `em_arte` desatualizado até o próximo evento de modelo.

`public.pedidos_artes` continua recebendo linha só quando a aba Artes é usada.

## 8.2 Status de arte escrito pelo projeto de Artes

Vigente desde 20/08/2026 (migration `20260820_arte_guardas_promocao_e_lista_aprovados`).

`public.pedidos_modelos.status_arte` é escrito pelo **outro projeto** — o painel
de Artes e o link de aprovação do cliente. Os valores que ele grava são
`PENDENTE`, `AGUARDANDO_CLIENTE`, `APROVADA_CLIENTE`, `APROVADA`,
`REPROVADA_CLIENTE` e `EM_REVISAO_INTERNA`. Três consequências para quem lê este
fluxo:

**1. `APROVADA` e `APROVADA_CLIENTE` são equivalentes.** As duas funções que
julgam arte aprovada usavam listas diferentes: `recalcular_status_arte_briefing`
aceitava `APROVADO` mas não `APROVADA`, e `atualiza_flag_arte_proposta` o
contrário. Uma proposta com `APROVADA` ficava com `em_arte = false` e
`pedidos_artes.status = 'EM ARTE'` ao mesmo tempo — nunca promovida, nunca
liberável, e ainda assim exibida como arte concluída. As duas listas agora são a
mesma:

```text
APROVADO, APROVADA, APROVADA_CLIENTE, LIBERADA, IMPRESSA, NAO_NECESSARIA
```

`PENDENTE`, `AGUARDANDO_CLIENTE`, `REPROVADA_CLIENTE` e `EM_REVISAO_INTERNA`
seguem fora — todos contam como pendente.

**2. Reescrever o mesmo valor não dispara mais a cadeia.** `UPDATE OF status_arte`
dispara quando a coluna está no `SET`, mesmo sem mudança de valor — o que fazia
um write de linha inteira do outro projeto refazer a cadeia inteira a cada
escrita. `sync_status_arte_to_briefing` e `atualiza_flag_arte_proposta` agora
retornam cedo quando `status_arte` e `id_int` não mudaram. Só transição real de
valor (ou INSERT/DELETE de modelo) move alguma coisa.

**3. Pendência aberta — proposta 20927.** Ela tem um modelo único em `APROVADA`
e ficou justamente no estado descrito no item 1. A correção
das listas **não** a conserta sozinha: as funções só rodam quando disparadas, e
não houve backfill. Ela está parada aguardando **um disparo real do lado do
projeto de Artes** — qualquer mudança de valor de `status_arte` naquele modelo,
inclusive uma normalização de `APROVADA` para `APROVADA_CLIENTE`. Quando isso
acontecer ela se resolve inteira sozinha: arte vira `APROVADO`, o gatilho promove
a proposta a `REVISAO ATENDENTE` e a liberação passa a ser possível pela tela.
Do nosso lado não há caminho: nenhuma tela nossa altera `status_arte` de modelo
existente.

## 8.3 O financeiro do banco reescreve `status_interno` — com guarda de etapa

Levantado em 20/08/2026 como pendência. **Corrigido:** guarda de etapa aplicada em
25/08/2026 (`20260825_guard_status_protegido_status_financeiro`); `CANCELADO` entrou
na guarda em 08/09/2026 (`20260908_guarda_cancelado_status_financeiro`), por decisão
do dono. Texto revisto em 28/09/2026 contra o corpo vivo das funções.

**Quem dispara.** `atualizar_status_financeiro_proposta` é chamada por três triggers
AFTER INSERT/UPDATE/DELETE — não só por pagamento: salvar o orçamento também dispara.

| trigger | tabela | função intermediária |
|---|---|---|
| `trg_sync_status_proposta` | `pagamentos_v2` | `tg_sync_status_financeiro_proposta` |
| `trg_produto_sync_financeiro` | `produtos_proposta` | `tg_recalc_financeiro_por_produto` |
| `trg_frete_sync_financeiro` | `cotacao_frete` | `tg_recalc_financeiro_por_frete` |

**A guarda.** Antes de qualquer cálculo a função lê o status atual. Se ele estiver
nesta lista, ela retorna **sem gravar nada**:

```text
CANCELADO
REVISAO ATENDENTE
REVISAO PRODUCAO
EM PRODUCAO
EM IMPRESSAO
EM IMPRESSAO / PENDENTE
EM ACABAMENTO
EM ACABAMENTO / PENDENTE
EXPEDICAO
A RETIRAR
EM TRANSITO
ENTREGUE
RECEBIDO
```

A comparação é exata, sobre o valor em maiúsculas. Proposta cancelada não volta ao
fluxo por trigger nenhum: a reativação é ato deliberado na tela.

**`LIBERADO` só cai se a cobertura conferida se perder** (22/12/2026, casos 26331 e
26333, `20261222a_liberado_so_cai_sem_cobertura`; decisão do dono). Enquanto as cobranças
conferidas cobrirem o total ao centavo, a função retorna sem gravar. Gerar título, trocar
o pagador, mudar o vencimento, salvar o orçamento com o mesmo total ou ter uma cobrança
extra em aberto não tira o pedido de `LIBERADO`. Desfazer a conferência, cancelar cobrança
ou aumentar o total, quando deixam saldo descoberto, continuam rebaixando pela tabela
abaixo. Cobrança `PAID` ainda não conferida não conta para manter `LIBERADO`.

**Fora dessas duas guardas**, o status é recalculado só a partir do quadro de pagamentos:

| situação dos pagamentos | `status_interno` gravado |
|---|---|
| nenhum pagamento | `NOVO` |
| todos cancelados | `NOVO` (proposta a refaturar; esta função não cancela proposta) |
| algum `A_RECEBER`, ou `A_VENCER`/`PAID` não confirmado | `AGUARDANDO` |
| algum `A_VENCER` ou `PAID` **confirmado**, com cobertura integral | `APROVADO` |
| qualquer outro caso com pagamento | `AGUARDANDO` |

`APROVADO` é o valor legado que o motor de status depois leva a `LIBERADO` (ou a
`REVISAO ATENDENTE`, com as artes aprovadas) — ver §7.

**O que continua sendo reescrito.** Tudo que não está na guarda:

```text
NOVO                      NOVO / EM ARTE            NOVO_ARTE_APROVADA
AGUARDANDO                AGUARDANDO / EM ARTE      AGUARDANDO_ARTE_APROVADA
AGUARDANDO / PENDENTE     LIBERADO                  LIBERADO / EM ARTE
APROVADO
```

Para a família financeira isso é o desenho. Duas consequências a conhecer:

- **`LIBERADO` sem cobertura conferida é rebaixado** para `AGUARDANDO` ou `NOVO`. Com a
  cobertura íntegra ele fica (regra de 22/12/2026, acima). `LIBERADO / EM ARTE` gravado
  não tem essa proteção; hoje nenhum pedido tem esse valor no banco.
- **Os sufixos não sobrevivem ao recálculo.** A função grava o valor base:
  `AGUARDANDO / PENDENTE`, `* / EM ARTE` e `*_ARTE_APROVADA` voltam para `NOVO`,
  `AGUARDANDO` ou `APROVADO`. No caso de `*_ARTE_APROVADA` o motor de status os
  regrava na próxima abertura do pedido (§6.5.1).

**Existem duas sobrecargas.** `atualizar_status_financeiro_proposta(integer)` — a
que roda hoje nos três triggers: `id_int` é `integer` em `pagamentos_v2`,
`produtos_proposta` e `cotacao_frete` (em `propostas` é `bigint`) — e
`atualizar_status_financeiro_proposta(bigint)`. As duas têm a mesma guarda. Diferem
num caso: com uma cobrança confirmada e outra `A_VENCER`/`PAID` **não** confirmada,
a `integer` grava `AGUARDANDO` e a `bigint` grava `APROVADO`. Qualquer mudança
precisa ir nas duas.

**O trigger antigo está desabilitado.**
`tg_atualiza_status_proposta_pagamento` → `atualizar_status_proposta_por_pagamento`,
que grava `NOVO` / `A_RECEBER` / `QUITADO`, está com `tgenabled = 'D'` em
`pg_trigger` — não executa. Valores como `A_RECEBER` e `QUITADO` não fazem parte do
fluxo oficial desta documentação.

---

# 9. Entrada e Retirada da Produção

## 9.1 Liberação

A ação oficial altera:

```text
public.propostas.is_prd_aprovado
```

para:

```text
true
```

**A entrada na Produção NÃO é sempre manual.** Existem duas entradas, e as
duas passam pela mesma função, `liberarPropostaParaProducao`
(`src/features/orcamentos/services/orcamentos.service.ts`), executada NO
SERVIDOR:

| Entrada | Quando | Onde |
|---|---|---|
| Manual | o atendente usa "Liberar para Produção" na lista de orçamentos | rota `POST /api/orcamentos/liberar-producao` |
| Automática de prateleira | a confirmação de uma cobrança deixa coberta, por inteiro, uma proposta 100% de prateleira em `REVISAO ATENDENTE` | `/api/cobrancas/confirmar` |

A liberação só acontece se TODAS as validações passarem:

1. a proposta não está liberada, não é avulsa e está em `REVISAO ATENDENTE`;
2. há pagamento válido e nenhum pendente (confirmados, `PAID`/`A_VENCER`);
3. todas as artes estão `APROVADO`;
4. **cada item ativo tem quantidade vendida IGUAL à soma dos seus lotes**
   (`produtos_proposta.qtd` = soma de `pedidos_modelos.quantidade`). Soma
   maior, menor e item sem lote nenhum reprovam, produto de prateleira
   inclusive. Item `CANCELADO` não entra. A recusa lista cada divergência:
   "Produto X: vendido N, lotes somam M" (Etapa 7, 22/09/2026 — o 22194
   entrou em produção com a Triband vendida em 500 e sem lote).

Recusada na entrada automática, a proposta **fica em `REVISAO ATENDENTE`** e o
chat da proposta recebe a lista de divergências; o atendente acerta os lotes e
libera pelo botão.

O pedido complementar não é uma terceira entrada: `criar_pedido_complementar` NÃO copia `is_prd_aprovado`: o complementar nasce
com `is_prd_aprovado = false`, `status_interno = 'NOVO'`, `libera_nf = false` e
`liberado_producao_em` nulo — valores literais no INSERT, iguais no banco e em
`20260914_criar_pedido_complementar.sql` (conferido em 22/09/2026: corpo vivo e
arquivo com o mesmo md5). Ele entra em produção pelo mesmo botão, com a trava.

A RLS de `propostas` é permissiva: a regra vale para o sistema, não contra quem
escrever direto no banco — fechar isso exigiria um trigger, não autorizado até
aqui.

A liberação continua explícita, auditável (`audit.logs_v2`) e confirmada pelo
banco.

## 9.2 Consulta da fila

A lista de pedidos produtivos deve filtrar:

```text
is_prd_aprovado = true
```

Não usar somente `status_interno`.

## 9.3 Retirada da fila

A ação oficial pode alterar:

```text
is_prd_aprovado = false
```

somente quando:

- o perfil possuir permissão;
- a etapa atual permitir;
- não houver bloqueio produtivo;
- houver confirmação;
- a operação for auditada.

A retirada da fila não deve apagar o histórico nem redefinir `status_interno` automaticamente.

---

# 10. Transições Manuais e Automáticas

## Estado atual

As transições devem ser consideradas manuais ou controladas pelo fluxo oficial.

Automações descritas em documentos históricos permanecem suspensas até homologação explícita.

Não implementar automaticamente:

- mudança ao criar cobrança;
- mudança ao confirmar pagamento;
- mudança ao atribuir designer;
- mudança ao aprovar arte;
- mudança ao iniciar Produção;
- mudança ao concluir impressão;
- mudança por Expedição.

A transição conjunta do pedido complementar na Expedição (§6.13) **não é automação nesse sentido**: é o mesmo gesto manual do expedidor sobre a caixa, aplicado aos dois pedidos que estão nela, com a mesma guarda de concorrência e a mesma trilha em `os_status_log`.

Uma automação futura exige:

1. evento;
2. origem;
3. estado anterior;
4. estado posterior;
5. condição;
6. permissão;
7. idempotência;
8. auditoria;
9. feature flag;
10. modo sombra;
11. rollback;
12. homologação.

---

# 11. Auditoria

Toda escrita real em `status_interno` deve registrar:

- `id_int`;
- status anterior;
- status novo;
- usuário;
- perfil;
- origem;
- motivo;
- data e hora;
- resultado da operação.

A timeline pode utilizar:

```text
public.propostas_chat
```

A mensagem não substitui a gravação oficial.

A falha na auditoria deve ser tratada conforme a criticidade definida pelo fluxo.

---

# 12. Proteções

Não permitir:

- regressão silenciosa para `NOVO`;
- avanço produtivo somente por pagamento;
- avanço produtivo somente por arte;
- alteração por texto do chat;
- alteração por componente sem serviço oficial;
- escrita sem permissão;
- escrita sem validação do estado anterior;
- mudança em massa sem autorização;
- automação sem feature flag;
- bypass de RLS;
- uso de `service_role` no frontend;
- sucesso visual sem confirmação do banco.

---

# 13. Matriz Resumida de Transições

| Origem | Destino | Condição mínima | Execução atual |
|---|---|---|---|
| `NOVO` | `NOVO / EM ARTE` | Arte iniciada | Controlada |
| `NOVO` | `AGUARDANDO` | Cobrança ativa | Controlada |
| `NOVO / EM ARTE` | `AGUARDANDO / EM ARTE` | Cobrança ativa | Controlada |
| `AGUARDANDO` | `AGUARDANDO / EM ARTE` | Arte iniciada | Controlada |
| `AGUARDANDO` | `AGUARDANDO / PENDENTE` | Pendência relevante | Controlada |
| `AGUARDANDO` | `LIBERADO` | Condição financeira aceita | Controlada |
| `AGUARDANDO / EM ARTE` | `LIBERADO / EM ARTE` | Condição financeira aceita | Controlada |
| `LIBERADO` | `LIBERADO / EM ARTE` | Arte ainda necessária | Controlada |
| `LIBERADO` | `REVISAO ATENDENTE` | Arte concluída ou dispensada (§8.1 — produto de prateleira) | Controlada |
| `LIBERADO / EM ARTE` | `REVISAO ATENDENTE` | Artes concluídas | Controlada |
| `REVISAO ATENDENTE` | `REVISAO PRODUCAO` | Revisão final aprovada | Manual |
| `REVISAO PRODUCAO` | `EM PRODUCAO` | Produção iniciada | Manual |
| `EM PRODUCAO` | `EM IMPRESSAO` | Impressão iniciada | Manual (ERP ou QR de Produção) |
| `EM IMPRESSAO` | `EM IMPRESSAO / PENDENTE` | Pausa (motivo opcional) | Manual (ERP ou QR de Produção) |
| `EM IMPRESSAO / PENDENTE` | `EM IMPRESSAO` | Impedimento resolvido | Manual (ERP ou QR de Produção) |
| `EM IMPRESSAO` | `EM ACABAMENTO` | Impressão concluída | Manual (ERP ou QR de Produção) |
| `EM ACABAMENTO` | `EM ACABAMENTO / PENDENTE` | Pausa (motivo opcional) | Manual (ERP ou QR de Produção) |
| `EM ACABAMENTO / PENDENTE` | `EM ACABAMENTO` | Impedimento resolvido | Manual (ERP ou QR de Produção) |
| `EM ACABAMENTO` | `EXPEDICAO` | Produção concluída | Manual (ERP, QR de Produção ou "Confirmar revisão" do boletim) |
| `EXPEDICAO` | `A RETIRAR` | Retirada definida | Manual (ERP ou QR de Produção) |
| `EXPEDICAO` | `EM TRANSITO` | Coleta confirmada | Manual (ERP ou QR de Produção) |
| `A RETIRAR` | `ENTREGUE` | Retirada confirmada | Manual (ERP ou QR de Produção) |
| `EM TRANSITO` | `ENTREGUE` | Entrega confirmada | Manual (ERP ou QR de Produção) |
| `LIBERADO` | `ENTREGUE` | Pedido que terminou no sistema antigo (paliativo da migração, 11/10/2026) | Manual, só administrador: **Marcar como entregue** no menu Ações da lista de Pedidos (`POST /api/orcamentos/marcar-entregue`) |

“Controlada” significa que a transição deve passar pelo serviço oficial e pelas validações do projeto.

Não significa automação autônoma.

O QR de Produção (página pública `/os`, origem `qr_producao`) é um executor oficial das transições entre os status operacionais de produção e expedição listados acima. Regras específicas do QR:

- salto, retorno, pausa e troca entre `A RETIRAR` e `EM TRANSITO` aceitam motivo **opcional** — quando informado, é registrado na auditoria e na timeline (regra vigente desde 23/07/2026; a obrigatoriedade anterior foi removida);
- `ENTREGUE` exige confirmação reforçada e é terminal (sem transições posteriores via QR);
- destino igual ao status atual é rejeitado;
- status fora da lista de produção/expedição permanecem controlados exclusivamente pelo ERP (`FORA_DO_FLUXO` no QR);
- toda transição registra `os_status_log` (status anterior, novo, tipo, motivo, origem `qr_producao`) e mensagem SISTEMA na timeline;
- desde 16/08/2026, quem escaneia **já logado no ERP e com `pedidos.view`** é redirecionado para a edição do boletim em vez da página de troca de status. O QR impresso é o mesmo; a decisão é do client, a partir de `GET /api/os-qr/sessao` (só lê a sessão do cookie, nunca recebe o token do QR). Sem sessão ou sem permissão, o fluxo público continua idêntico. Ver `PEDIDOS-PRODUCAO.md` §8.

Além do QR e do painel `/expedicao`, `EM ACABAMENTO → EXPEDICAO` também é executada pelo botão "Confirmar revisão e liberar para Expedição" da aba Revisão do boletim. Ela **não é um caminho paralelo**: delega a `marcarPronto`, com a mesma guarda de concorrência e a mesma trilha em `os_status_log` (`EXPEDICAO.md` §3.4).

---

# 14. Validação Obrigatória

Antes de alterar `status_interno`, validar:

- proposta correta;
- `id_int`;
- status atual;
- transição permitida;
- usuário autenticado;
- permissão;
- empresa;
- setor;
- vendedor;
- evidências;
- pendências;
- financeiro;
- arte;
- Produção;
- Expedição;
- bloqueios;
- auditoria;
- retorno real do banco.

Depois da escrita:

- confirmar o novo valor;
- atualizar a interface;
- evitar cache antigo;
- registrar a transição;
- validar ausência de regressão.

---

# 15. Responsabilidade dos Módulos

## Comercial

Pode conduzir:

```text
NOVO
NOVO / EM ARTE
AGUARDANDO
AGUARDANDO / EM ARTE
AGUARDANDO / PENDENTE
LIBERADO
LIBERADO / EM ARTE
REVISAO ATENDENTE
```

conforme permissões.

## Financeiro

Fornece evidências de:

- cobrança;
- aprovação;
- recebimento;
- cancelamento;
- vencimento.

O Financeiro não deve alterar estados produtivos arbitrariamente.

## Arte

Fornece evidências sobre modelos e arquivos.

A Arte não libera a proposta para Produção sozinha.

## Produção

Conduz:

```text
REVISAO PRODUCAO
EM PRODUCAO
EM IMPRESSAO
EM IMPRESSAO / PENDENTE
EM ACABAMENTO
EM ACABAMENTO / PENDENTE
```

conforme permissões.

## Expedição

Conduz:

```text
EXPEDICAO
A RETIRAR
EM TRANSITO
ENTREGUE
```

conforme permissões.

---

# 16. Documentação Relacionada

- `../BUSINESS_RULES.md`
- `../PROJECT_CONTEXT.md`
- `../SECURITY.md`
- `./PEDIDOS-PRODUCAO.md`
- `./CHECKOUT-PAGAMENTOS.md`
- `./CANCELAMENTO-COBRANCAS.md`
- `./CHAT-INTERNO.md`
- `../technical/MATRIZ-SEGURANCA-ESCRITA-SUPABASE.md`
- `../technical/PERFIS-PERMISSOES.md`
- `../maestro/MAESTRO-KNOWLEDGE-BASE.md`
- `../history/STATUS-INTERNO-PROPOSTAS.md`

---

# Fonte da Verdade

`public.propostas.status_interno` representa o estado operacional global da proposta.

`public.propostas.is_prd_aprovado` controla a entrada na fila de Produção (manual ou automática de prateleira, §9.1).

`public.pagamentos_v2` representa pagamentos e recebimentos.

`public.boletos` representa contas a receber e vencimentos.

`public.pedidos_modelos` e `public.pedidos_artes` representam evidências operacionais de modelos e arte.

`public.propostas_os_setores.status_producao` é a fase de CADA setor
(PVC/LASER/FLEXO/TEXTIL). Desde 13/08/2026 `propostas.status_interno` espelha a
fase do setor menos adiantado enquanto houver setor em aberto; quando todos
concluem, nada é escrito — a saída da produção continua manual. Expedição não é
por setor: o pedido é despachado inteiro.

Nenhuma tabela secundária deve alterar automaticamente o status global sem automação oficialmente homologada.

Qualquer alteração deste fluxo precisa ser refletida neste documento, no código central, na Matriz de Segurança e nos testes.
