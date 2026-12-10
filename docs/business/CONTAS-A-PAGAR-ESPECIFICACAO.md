# Ideal Financeiro | Contas a Pagar

Relatório de requisitos para desenvolvimento • 9 de dezembro de 2026

## Objetivo e contexto

Controlar obrigações de três CNPJs desde a chegada do documento até a baixa e a conciliação. Hoje, notas e boletos chegam por e-mail ou com a mercadoria. Inclusão, conferência com DDA, baixa e recorrências dependem de trabalho manual. Os prejuízos apontados são títulos omitidos ou lançados em duplicidade.

## Leitura do levantamento

Os 20 capítulos contêm 60 perguntas e 200 funcionalidades. Foram preenchidas 58 respostas e classificadas 199 funcionalidades. Todos os capítulos estão pendentes de revisão. P1 significa primeira versão e P2 significa próxima etapa.

Necessidade registrada: 167 essenciais, 18 desejáveis, 13 a discutir, 1 dispensável e 1 sem classificação. Prioridade registrada: 180 P1, 6 P2 e 14 sem prioridade.

## Como usar este documento

As fichas dos capítulos reúnem as perguntas originais, a resposta registrada, todos os campos narrativos preenchidos e a classificação de cada funcionalidade. Os identificadores C01-Q1 e C01-F01, por exemplo, permitem vincular uma tarefa ou teste à pergunta ou funcionalidade de origem. O texto “Sem resposta” indica campo vazio. Respostas como “a definir” foram preservadas.

A síntese e os cenários de teste são propostas para discussão técnica. A prioridade P1 expressa a preferência registrada pela equipe. A escolha do piloto e as regras ainda abertas dependem de validação pela Ideal.

## Material de referência

Fonte: questionário de Contas a Pagar consultado no Supabase em 09/12/2026. A aplicação existente é o levantamento de requisitos. O painel a seguir é uma referência de interface com dados fictícios.

Painel demonstrativo: https://ideal-painel-pagar.evergreendaffodil5.chatgpt.site

# Fluxo operacional e dependências

**1. Receber e identificar • C01, C02, C06, C08, C09**

Capturar XML por CNPJ, receber anexos e permitir lançamento manual de despesas extraordinárias, contratos ou despesas sem nota. Proposta: armazenar empresa destinatária, fornecedor, documento, origem e parcelas antes de conferir duplicidade.

**2. Conferir e reconhecer a obrigação • C06–C11**

A equipe vincula a inclusão definitiva ao recebimento da mercadoria e à conferência administrativa. Definir o evento equivalente para serviços, o tratamento do recebimento parcial e a responsabilidade do ERP sobre pedido e estoque. Previsões recorrentes devem poder ser vinculadas ao título definitivo.

**3. Aprovar e agendar • C03, C11, C12, C19**

A aprovação da despesa e a autorização do pagamento são etapas distintas. A equipe solicita alçadas por valor e tipo de despesa, nova aprovação de valor divergente e visão de saldo para os próximos dois dias. Falta a matriz por CNPJ, conta e responsável.

**4. Baixar e conciliar • C10, C13–C15, C20**

Usar o DDA para conferência da cobrança e vincular a baixa à evidência de liquidação. A equipe cita tolerância de até dois dias para cada lado e diferença de até R$ 2,00. Proposta: usar a faixa para sugerir correspondências e remeter ambiguidades, pagamentos parciais, diferenças e estornos ao ADM.

**5. Projetar e informar • C16–C18**

Cruzar contas a pagar e receber, visualizar caixa diário e projetar até 90 dias. Direcionar alertas a quem libera pagamentos pelo sistema e WhatsApp. Validar a antecedência geral de três dias e o aviso de cobertura de saldo de pelo menos dois dias.

**Integrações previstas • C03, C08, C18, C20**

Foram citados Itaú, C6, Inter, Cora, Asaas, cartões e cobranças. O ERP também participa de compras, recebimentos e estoque. Levantar para cada origem o CNPJ, conta, identificador, formato, disponibilidade e responsável. CSV, Excel e PDF foram informados como formatos oferecidos; a leitura automática de cada formato exige amostras.

# Decisões que afetam a implementação

**Alçadas e auditoria • C02, C03, C11, C19**

Definir quem pode consultar, cadastrar, confirmar recebimento, aprovar despesa, liberar pagamento e estornar. Registrar limites, substitutos, exceções e permissões por CNPJ. O histórico de fornecedores foi marcado como dispensável e P1, enquanto a aprovação de mudança bancária é essencial. Validar o registro exigido.

**Conciliação e falhas • C01, C13, C15, C20**

Há menções a baixa manual e automática. Definir a evidência bancária por banco, o destino de sobras e diferenças e o tratamento de múltiplas correspondências. A resposta sobre divergência menciona cancelamento. Confirmar quando cabe ajuste, baixa parcial ou estorno.

**Fontes e duplicidade • C01, C06, C08, C20**

Confirmar qual aplicação fornece cada dado. A conferência pedido × nota é P1 e criar pedido é P2. Verificar se o pedido já existe no ERP. A resposta sobre dupla aprovação precisa de regra técnica para reenvio e importação repetida. Confirmar também a menção a Contas a Receber na aprovação da inclusão do capítulo 1.

**Classificação e datas • C03–C05, C10**

Definir transferências entre contas, competência e liquidação, categorias por CNPJ e centros de custo internos. Solicitar exemplos de rateio, arredondamento e renegociação com parcelas já pagas.

**Recebimentos, documentos e calendário • C07–C09, C12**

Fechar regras para recebimento parcial, confirmação de recorrências variáveis e compras de serviços. Os cinco anos de guarda e o tratamento de vencimentos em feriados são respostas da equipe que precisam de validação por documento e tipo de despesa.

**Lacunas explícitas • C02, C03, C20**

Sem resposta: tratamento de transferências internas e operações que devem permanecer manuais. Sem classificação: múltiplos favorecidos. Antes das integrações, confirmar contas de cada empresa, canais bancários, acesso de teste e critérios de reprocessamento.

# Orientação técnica para o programador

## Primeira entrega proposta

Pilotar um CNPJ e uma conta, preservando empresa e conta como dimensões distintas desde o início. Priorizar documento, título e parcelas, conferência de duplicidade, aprovação, agenda, baixa com evidência e conciliação. Validar o fluxo com a equipe antes de ampliar as integrações. A sequência é uma recomendação para ordenar os 180 itens P1.

## Modelo lógico sugerido

| Conjunto | Dados e relações a representar |
| --- | --- |
| Empresa e acesso | CNPJ, conta bancária, usuário, perfil, ações e limites por empresa e conta. |
| Obrigação | Fornecedor, favorecido, documento de origem, anexo, recebimento, título, parcela e recorrência. |
| Classificação | Categoria, centro de custo e rateios associados ao título, com soma verificável. |
| Decisão e movimento | Aprovação da despesa, autorização de pagamento, agendamento, liquidação, estorno, extrato e vínculo de conciliação. |
| Integração | Identificador da origem e do evento, lote importado, resultado por registro e histórico de alterações. |

## Cenários de aceite propostos

**A01 • Importação repetida**

Importar o mesmo XML duas vezes para o mesmo CNPJ. O segundo processamento identifica a origem e preserva um único conjunto de parcelas.

**A02 • Permissão e valor**

O auxiliar consulta a conta permitida. Ao alterar o valor de um título aprovado, o sistema exige nova aprovação conforme a matriz validada.

**A03 • Correspondência ambígua**

Duas parcelas atendem à faixa de datas e valores de um débito. O financeiro vê as duas candidatas e o ADM decide antes da baixa.

**A04 • Previsão e realização**

Confirmar uma despesa recorrente e conferir que previsão e título confirmado não somam duas vezes na projeção.

**A05 • Fechamento do piloto**

Seguir uma nota desde o recebimento até o extrato. Conferir empresa, saldo em aberto, aprovações, valor liquidado e saldo projetado antes e depois.

## Instrução para a sessão de VibeCode com Claude

Leia esta especificação e o código do ERP. Relacione entidades e serviços existentes com os IDs dos capítulos. Apresente o plano da primeira entrega, as dependências e as decisões que exigem resposta da Ideal. Para cada etapa, indique os IDs atendidos e seus testes. Use dados fictícios no desenvolvimento e nas simulações bancárias.

# C01 · Rotinas atuais e dificuldades

Reduzir o trabalho manual e detectar omissões e duplicidades na separação por três CNPJs.

Situação: Pendente   •   Responsável informado: Edina

## Perguntas e respostas

**C01-Q1 · Como uma despesa chega ao financeiro?**

notas e boletos chegam por email ou junto com as mercadorias

**C01-Q2 · Quais tarefas são manuais ou repetidas?**

inclusão no contas a pagar, baixa nos pagamentos, conciliação bancária, conferência com DDA

**C01-Q3 · Quais erros geram maior prejuízo?**

lançamentos em duplicidade ou falta de lançamento no contas a pagar

**Processo atual**

recebimento das notas por email, separação por cnpj, inclusão manual de contas a pagar por data, conferência manual com boletos em DDA no banco, baixa manual das contas pagas, inclusão manual de pagamentos recorrentes

**Processo desejado**

captura de notas pelo cnpj, inclusão no contas a pagar pelo xml recebido, conferencia e aprovação da inclusão no contas a receber pelo ADM, conciliação com DDA, baixa automática dos títulos pagos pelo DDA, inclusão automática de contas recorrentes para programação do pagamento, elaboração de fluxo de caixa Contas a pagar x Contas a receber, inclusão no estoque dos itens recebidos com valores atualizados

**Regras e exceções**

confirmação da inclusão no contas a pagar pelo recebimento do material , previsão de contas recorrentes, conferencia bancária ( conciliação ) por banco

**Necessidades adicionais**

folha de pagamento, DDA em banco, notas recebidas/canceladas por captura do xml separado por cnpj

**Parecer de revisão**

aprovação de pagamentos pelo ADM

# C01 · Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C01-F01 | Mapeamento do processo atual | Essencial | P1 |
| C01-F02 | Responsáveis por cada etapa | Essencial | P2 |
| C01-F03 | Volume mensal de títulos — grande volume de titulos para inclusão, vindos de diferentes fontes - email, expedição, receita | Essencial | P1 |
| C01-F04 | Calendário de fechamento — de 01 a 31 de cada mes | Essencial | P1 |
| C01-F05 | Controles paralelos em planilhas — verificação em mais de uma etapa, conciliação dos pagamentos com  DDA | Essencial | P1 |
| C01-F06 | Gargalos e retrabalho — identificação de duplicidade ou falta de inclusão - conciliação bancária, separação em 03 cnpjs | Essencial | P1 |
| C01-F07 | Indicadores atuais | Essencial | P1 |
| C01-F08 | Exceções frequentes — inclusões manuais para contratos e despesas extraordinárias | Desejável | P1 |
| C01-F09 | Documentação dos procedimentos — notas fiscais, recibos, contratos mensais, contas fixas | Essencial | P1 |
| C01-F10 | Metas de melhoria — captura de notas pelo cnpj, conciliação com banco, baixa manual de títulos pagos | Essencial | P1 |

# C02 · Fornecedores e favorecidos

Usar a nota para iniciar o cadastro e definir a confirmação das alterações bancárias do fornecedor.

Situação: Pendente

## Perguntas e respostas

**C02-Q1 · Quem cadastra e altera fornecedores?**

auxiliar administrativo

**C02-Q2 · Como confirmar mudanças de dados bancários por canal independente?**

setor financeiro do fornecedor, por email ou whatsapp

**C02-Q3 · Quais campos são obrigatórios?**

razão social, endereço completo, cnpj, inscrição estadual, contato comercial, email e whatsapp, dados bancários, meio de pagamento, regime tributário, principais produtos fornecidos, centro de custos, tipo de despesas, saldo acumulado

**Processo atual**

cadastro efetuado manualmente com principais informações do fornecedor

**Processo desejado**

cadastro pela nota fiscal recebida, inclusão de novos campos como regime tributario, principais produtos fornecidos, meios de pagamento, centro de custos destinado, relatorios de compras

**Regras e exceções**

inclusão final no contas a pagar com confirmação/aprovação do administrativo após recebimento do pedido, conferencia de duplicidade de lançamento no erp e banco

**Necessidades adicionais**

inclusão do item no estoque, identificação por centro de custo, conciliação bancária

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C02-F01 | Cadastro por CPF/CNPJ | Essencial | P1 |
| C02-F02 | Integração com cadastro do ERP | Essencial | P1 |
| C02-F03 | Múltiplos favorecidos | Sem classificação | Sem prioridade |
| C02-F04 | Dados bancários e chaves Pix | Essencial | P1 |
| C02-F05 | Validação de titularidade | Desejável | P1 |
| C02-F06 | Bloqueio de fornecedor | Desejável | P1 |
| C02-F07 | Histórico de alterações | Dispensável | P1 |
| C02-F08 | Aprovação de alteração bancária | Essencial | P1 |
| C02-F09 | Detecção de duplicidades | Essencial | P1 |
| C02-F10 | Contatos e condições comerciais | Essencial | P1 |

# C03 · Contas bancárias

Mapear as contas de cada CNPJ, permissões e transferências. Dois bancos por empresa foram informados.

Situação: Pendente

## Perguntas e respostas

**C03-Q1 · Quais bancos e contas são utilizados?**

dois bancos para cada cnpj - BANCOS ITAU, C6 E BANCO INTER

**C03-Q2 · Quem pode consultar e movimentar cada conta?**

ADM acesso total, auxiliar administrativo somente consulta

**C03-Q3 · Como são tratadas transferências internas?**

Sem resposta

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C03-F01 | Cadastro de bancos e contas | Essencial | P1 |
| C03-F02 | Contas por empresa | Essencial | P1 |
| C03-F03 | Saldo inicial | Essencial | P1 |
| C03-F04 | Contas ativas e inativas | Essencial | P1 |
| C03-F05 | Contas de caixa físico — não temos caixa físico atualmente | Desejável | P2 |
| C03-F06 | Limites operacionais | Essencial | P1 |
| C03-F07 | Permissões por conta | Essencial | P1 |
| C03-F08 | Transferências internas | Essencial | P1 |
| C03-F09 | Importação de extratos — conciliação bancaria mensal e dda | Essencial | P1 |
| C03-F10 | Controle de moedas — atualmente só usamos uma moeda | Desejável | P2 |

# C04 · Plano de contas financeiro

Construir um plano de contas e definir como competência, caixa e classificação serão registrados.

Situação: Pendente

## Perguntas e respostas

**C04-Q1 · Existe plano de contas atual?**

não

**C04-Q2 · Qual nível de detalhamento é necessário?**

nível necessário conforme exigência do regime tributário, pode ser mais de um para cada cnpj

**C04-Q3 · Como distinguir competência e caixa?**

pelos saldos em conta

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C04-F01 | Categorias hierárquicas | Essencial | P1 |
| C04-F02 | Receitas e despesas separadas — conciliação entre contas a receber e a pagar para o fluxo de caixa | Essencial | P1 |
| C04-F03 | Classificação obrigatória | Essencial | P1 |
| C04-F04 | Categorias inativas | Essencial | P1 |
| C04-F05 | Mapeamento contábil | Essencial | P1 |
| C04-F06 | Classificação sugerida | Essencial | P1 |
| C04-F07 | Despesas operacionais | Essencial | P1 |
| C04-F08 | Investimentos e imobilizado | Essencial | P1 |
| C04-F09 | Impostos e encargos | Essencial | P1 |
| C04-F10 | Histórico de reclassificação | Essencial | P1 |

# C05 · Centros de custos e rateios

Definir centros e critérios de rateio além da identificação da empresa destinatária.

Situação: Pendente

## Perguntas e respostas

**C05-Q1 · Quais setores ou unidades precisam ser separados?**

separação das contas por cnpj do destinatario

**C05-Q2 · Como ratear despesas compartilhadas?**

a definir

**C05-Q3 · Quem aprova alterações?**

adm master

**Processo atual**

sem processo atualmente

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C05-F01 | Cadastro de centros | Essencial | P1 |
| C05-F02 | Vínculo com departamentos | Essencial | P1 |
| C05-F03 | Rateio percentual | Essencial | P1 |
| C05-F04 | Rateio por valor | Essencial | P1 |
| C05-F05 | Rateio por projeto | Desejável | P2 |
| C05-F06 | Validação de soma | Essencial | P1 |
| C05-F07 | Rateios predefinidos | Essencial | P1 |
| C05-F08 | Orçamento por centro | A discutir | P1 |
| C05-F09 | Alteração com auditoria | A discutir | Sem prioridade |
| C05-F10 | Relatórios por centro | Essencial | P1 |

# C06 · Lançamento de contas a pagar

Permitir captura automática e lançamentos manuais com documento, fornecedor, parcelas e vencimentos.

Situação: Pendente

## Perguntas e respostas

**C06-Q1 · Quais campos são indispensáveis?**

fornecedor, vencimentos, valores das parcelas, numero do documento, data inclusão e pagamento, relatorio de compras

**C06-Q2 · Como tratar despesas sem documento fiscal?**

inclusão manual do tipo de despesa

**C06-Q3 · Quando um título pode ser alterado?**

quando houver alteração no acordo ou cancelamento

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C06-F01 | Lançamento manual — deve permitir lançamentos manuais | Essencial | P1 |
| C06-F02 | Origem automática no ERP — por captura do cnpj | Essencial | P1 |
| C06-F03 | Fornecedor e documento | Essencial | P1 |
| C06-F04 | Data de emissão e competência | Essencial | P1 |
| C06-F05 | Vencimento e valor | Essencial | P1 |
| C06-F06 | Código de barras | Desejável | P1 |
| C06-F07 | Dados Pix | Essencial | P1 |
| C06-F08 | Anexos — copia das notas capturadas/recebidas | Essencial | P1 |
| C06-F09 | Prevenção de duplicidade | Essencial | P1 |
| C06-F10 | Descontos e acréscimos — conferencia | Essencial | P1 |

# C07 · Recorrências e despesas fixas

Gerar previsões enquanto a recorrência estiver ativa e confirmar valores variáveis.

Situação: Pendente

## Perguntas e respostas

**C07-Q1 · Quais despesas se repetem?**

contratos mensais, salarios, despesas fixas agua, luz, internet, prolabore

**C07-Q2 · Quando gerar as próximas parcelas?**

enquanto estiver ativo, recorrencia pre determinada no cadastro da despesa e lançamento do valor por previsão

**C07-Q3 · Como confirmar valores variáveis?**

pelo inclusão ou conciliação

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C07-F01 | Recorrência mensal | Essencial | P1 |
| C07-F02 | Recorrência anual | Essencial | P1 |
| C07-F03 | Contratos com término | Essencial | P1 |
| C07-F04 | Valores variáveis | Essencial | P1 |
| C07-F05 | Reajustes contratuais | Essencial | P1 |
| C07-F06 | Geração antecipada | Essencial | P1 |
| C07-F07 | Pausa e cancelamento | Essencial | P1 |
| C07-F08 | Previsão sem título confirmado | Essencial | P1 |
| C07-F09 | Alertas de renovação | Essencial | P1 |
| C07-F10 | Prevenção de geração duplicada | Essencial | P1 |

# C08 · Compras e integração com ERP

Vincular obrigação e estoque ao recebimento e definir as regras para entregas parciais.

Situação: Pendente

## Perguntas e respostas

**C08-Q1 · Em qual etapa nasce a obrigação?**

após confirmação do recebimento pelo ADM ou auxiliar

**C08-Q2 · Como tratar recebimento parcial?**

a confirmar

**C08-Q3 · Qual sistema é a fonte oficial de cada informação?**

documento fiscal e ou aprovação pelo adm

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C08-F01 | Pedido de compra | Desejável | P2 |
| C08-F02 | Recebimento de mercadoria | Essencial | P1 |
| C08-F03 | Conferência pedido versus nota | Essencial | P1 |
| C08-F04 | Geração de título | Essencial | P1 |
| C08-F05 | Vínculo com estoque | Essencial | P1 |
| C08-F06 | Compras de serviços | Essencial | P1 |
| C08-F07 | Devoluções | Essencial | P1 |
| C08-F08 | Cancelamentos de compra | Essencial | P1 |
| C08-F09 | Identificador único de origem | Essencial | P1 |
| C08-F10 | Tratamento de falhas de sincronização | Essencial | P1 |

# C09 · Documentos fiscais e anexos

Conferir documentos no recebimento e validar o prazo de guarda informado para cada espécie.

Situação: Pendente

## Perguntas e respostas

**C09-Q1 · Quais documentos são exigidos por despesa?**

diversos: nota, recibo, contrato, boleto

**C09-Q2 · Quem confere documentos e retenções?**

auxiliar a adm ao recebimento

**C09-Q3 · Por quanto tempo devem ser guardados?**

5 anos

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C09-F01 | Importação XML NF-e | Essencial | P1 |
| C09-F02 | Registro NFS-e | Essencial | P1 |
| C09-F03 | Boletos | Essencial | P1 |
| C09-F04 | Contratos | Essencial | P1 |
| C09-F05 | Comprovantes | Essencial | P1 |
| C09-F06 | Validação de chave fiscal | Desejável | P1 |
| C09-F07 | Múltiplos anexos | Essencial | P1 |
| C09-F08 | Controle de acesso | Essencial | P1 |
| C09-F09 | Retenção documental | Essencial | P1 |
| C09-F10 | Impostos retidos | Desejável | P2 |

# C10 · Parcelamentos e renegociações

Renegociações passam pelo ADM. Especificar saldo substituído, diferenças de centavos e histórico.

Situação: Pendente

## Perguntas e respostas

**C10-Q1 · Como renegociar sem duplicar dívida?**

conferencia duplicidade

**C10-Q2 · Como distribuir diferenças de centavos?**

conforme a nota fiscal ou manual

**C10-Q3 · Quem autoriza renegociações?**

adm

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C10-F01 | Parcelas iguais | Essencial | P1 |
| C10-F02 | Parcelas variáveis | Essencial | P1 |
| C10-F03 | Vencimentos personalizados | Essencial | P1 |
| C10-F04 | Entrada | Essencial | P1 |
| C10-F05 | Juros negociados | Essencial | P1 |
| C10-F06 | Desconto negociado | Essencial | P1 |
| C10-F07 | Renegociação de saldo | Essencial | P1 |
| C10-F08 | Vínculo com título original | Essencial | P1 |
| C10-F09 | Cancelamento de parcelas substituídas | Essencial | P1 |
| C10-F10 | Arredondamento de centavos | Essencial | P1 |

# C11 · Aprovação de despesas e pagamentos

Distinguir autorização do pagamento e aprovação da despesa, com alçadas por valor e tipo.

Situação: Pendente

## Perguntas e respostas

**C11-Q1 · Quem aprova e até qual valor?**

por alcada e tipo de despesa

**C11-Q2 · A aprovação da despesa é distinta da autorização de pagamento?**

sim

**C11-Q3 · Quais alterações exigem nova aprovação?**

valores diferente da nota fiscal ou lancamento

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C11-F01 | Alçadas por valor | Essencial | P1 |
| C11-F02 | Aprovação por centro de custo | Essencial | P1 |
| C11-F03 | Aprovação em etapas | Essencial | P1 |
| C11-F04 | Separação entre lançamento e aprovação | Essencial | P1 |
| C11-F05 | Reprovação com motivo | Desejável | Sem prioridade |
| C11-F06 | Solicitação de correção | Essencial | P1 |
| C11-F07 | Substituto de aprovador | Essencial | P1 |
| C11-F08 | Reaprovação após alteração | Desejável | P1 |
| C11-F09 | Aprovação em lote | Essencial | P1 |
| C11-F10 | Exceções emergenciais | Essencial | P1 |

# C12 · Agendamento de pagamentos

Agendar pelo responsável definido e alertar para a cobertura de saldo dos próximos dois dias.

Situação: Pendente   •   Responsável informado: edina   •   Data de situação informada: 03/12/2026, 18:38:59

## Perguntas e respostas

**C12-Q1 · Quem agenda pagamentos?**

ADM ou por tipo de despesa

**C12-Q2 · Como tratar vencimentos em feriados?**

impostos com vencimento e antecipado e demais no proximo dia util conforme legislacao bancaria

**C12-Q3 · O que fazer quando não há saldo suficiente?**

aviso de saldo considerando pagamentos dos proximos dois dias

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C12-F01 | Agenda diária | Essencial | P1 |
| C12-F02 | Calendário de vencimentos | Essencial | P1 |
| C12-F03 | Seleção de conta bancária | Essencial | P1 |
| C12-F04 | Seleção de forma de pagamento | Essencial | P1 |
| C12-F05 | Agendamento em lote | Essencial | P1 |
| C12-F06 | Dias úteis e feriados | Essencial | P1 |
| C12-F07 | Prioridade de pagamentos | Essencial | P1 |
| C12-F08 | Previsão de saldo — previsao no minimo para dois dias | Essencial | P1 |
| C12-F09 | Cancelamento de agendamento | Essencial | P1 |
| C12-F10 | Controle de retorno bancário | Essencial | P1 |

# C13 · Efetivação e baixa

Confirmar pagamento por conciliação e tratar duplicidades, divergências e estornos.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C13-Q1 · Qual evidência confirma pagamento?**

conciliação bancaria

**C13-Q2 · Como tratar pagamento parcial ou a maior?**

cancelamento em caso de divergencia com lancamento

**C13-Q3 · Quem pode estornar e reabrir títulos?**

adm

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C13-F01 | Baixa manual | Essencial | P1 |
| C13-F02 | Baixa por retorno bancário | Essencial | P1 |
| C13-F03 | Pagamento parcial | Desejável | P1 |
| C13-F04 | Pagamento de múltiplos títulos | Essencial | P1 |
| C13-F05 | Juros e multas | A discutir | Sem prioridade |
| C13-F06 | Desconto por antecipação | A discutir | Sem prioridade |
| C13-F07 | Comprovante de pagamento | Essencial | P1 |
| C13-F08 | Estorno com motivo | Essencial | P1 |
| C13-F09 | Falha ou rejeição bancária | Essencial | P1 |
| C13-F10 | Bloqueio de pagamento duplicado — em caso de duplicidade bloquear pagamento | Essencial | P1 |

# C14 · Adiantamentos e reembolsos

Controlar adiantamentos e reembolsos por lançamento ou conciliação, com comprovação e autorização.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C14-Q1 · Como controlar adiantamentos em aberto?**

conciliacao bancaria ou lancamento

**C14-Q2 · Quais comprovantes são aceitos?**

documentos fiscais ou inclusao por adm

**C14-Q3 · Como tratar despesas superiores ao adiantamento?**

aprovacao dupla ou confirmacao do adm

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C14-F01 | Adiantamento a fornecedor | Desejável | P1 |
| C14-F02 | Adiantamento a funcionário | Essencial | P1 |
| C14-F03 | Prestação de contas | Essencial | P1 |
| C14-F04 | Reembolso de despesas | Essencial | P1 |
| C14-F05 | Compensação em título futuro | Desejável | P1 |
| C14-F06 | Saldo de adiantamento | Essencial | P1 |
| C14-F07 | Devolução de saldo | Essencial | P1 |
| C14-F08 | Anexos de prestação | Essencial | P1 |
| C14-F09 | Aprovação de reembolso | Essencial | P1 |
| C14-F10 | Alertas de pendências | Essencial | P1 |

# C15 · Conciliação bancária

Importar informações bancárias e encaminhar as divergências ao ADM.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C15-Q1 · Quais formatos os bancos oferecem?**

CSV, PDF, EXCEL

**C15-Q2 · Qual tolerância de datas e valores é aceitável?**

ate dois dias antes e depois, valores até 2,00

**C15-Q3 · Quem resolve divergências?**

adm

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C15-F01 | Importação OFX | Desejável | Sem prioridade |
| C15-F02 | Importação CSV | Essencial | P1 |
| C15-F03 | Integração por API | Essencial | P1 |
| C15-F04 | Correspondência por valor e data — com pequena tolerancia | Essencial | P1 |
| C15-F05 | Identificador bancário | Essencial | P1 |
| C15-F06 | Conciliação um para muitos | Essencial | P1 |
| C15-F07 | Conciliação manual | Essencial | P1 |
| C15-F08 | Tarifas bancárias | A discutir | Sem prioridade |
| C15-F09 | Divergências e pendências | Essencial | P1 |
| C15-F10 | Desfazer conciliação com auditoria | Essencial | P1 |

# C16 · Fluxo de caixa e previsões

Projetar pagamentos e recebimentos com visão diária e horizonte de até 90 dias.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C16-Q1 · Qual horizonte de previsão é útil?**

minimo semanal até 90 dias

**C16-Q2 · Como incluir despesas ainda não confirmadas?**

manual com alcada

**C16-Q3 · Como integrar recebimentos do ERP?**

fluxo de caixa por vencimento e recebimento

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C16-F01 | Projeção diária | Essencial | P1 |
| C16-F02 | Projeção semanal e mensal | Essencial | P1 |
| C16-F03 | Saldo por banco | Essencial | P1 |
| C16-F04 | Integração com contas a receber — fluxo de caixa diario | Essencial | P1 |
| C16-F05 | Despesas previstas | Essencial | P1 |
| C16-F06 | Cenários de caixa | Essencial | P1 |
| C16-F07 | Contas vencidas | Essencial | P1 |
| C16-F08 | Compromissos futuros | Essencial | P1 |
| C16-F09 | Alertas de insuficiência — aviso de insuficiencia de saldo para proxima semana, mínimo 2 dias | Essencial | P1 |
| C16-F10 | Separação realizado versus previsto | Essencial | P1 |

# C17 · Alertas e notificações

Notificar quem libera o pagamento pelo sistema e WhatsApp, com antecedência definida.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C17-Q1 · Quem recebe cada alerta?**

quem libera o pagamento

**C17-Q2 · Com qual antecedência?**

mínimo 3 dias

**C17-Q3 · Quais canais devem ser usados?**

sistema, whatsapp

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C17-F01 | Vencimento próximo | Essencial | P1 |
| C17-F02 | Título vencido | Essencial | P1 |
| C17-F03 | Aprovação pendente | Essencial | P1 |
| C17-F04 | Pagamento rejeitado | Essencial | P1 |
| C17-F05 | Saldo insuficiente — com previsao mínima de 2 dias | Essencial | P1 |
| C17-F06 | Documento faltante | Essencial | P1 |
| C17-F07 | Alteração bancária | Essencial | P1 |
| C17-F08 | Renovação contratual | Essencial | P1 |
| C17-F09 | Resumo diário | Essencial | P1 |
| C17-F10 | Preferências por usuário | Essencial | P1 |

# C18 · Relatórios e indicadores

Dar visibilidade a vencimentos, cobranças, extratos, saldo e cobertura, com filtros por fornecedor e vencimento.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C18-Q1 · Quais relatórios são usados hoje?**

pagamentos a vencer, dda, extrato bancario

**C18-Q2 · Quais filtros e agrupamentos são necessários?**

fornecedor, vencimento, titulos a vencer, titulos  em aberto, fluxo de caixa , saldo e cobertura

**C18-Q3 · Quais indicadores a direção acompanha?**

extratos, fluxo de caixa, titulos a receber, cobrancas bancarias, pagamentos com cartao

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C18-F01 | Contas em aberto | Essencial | P1 |
| C18-F02 | Contas pagas | Essencial | P1 |
| C18-F03 | Aging de vencimentos | Essencial | P1 |
| C18-F04 | Despesas por fornecedor | Essencial | P1 |
| C18-F05 | Despesas por categoria | Essencial | P1 |
| C18-F06 | Despesas por centro | Essencial | P1 |
| C18-F07 | Juros e multas | A discutir | Sem prioridade |
| C18-F08 | Previsão versus realizado | Essencial | P1 |
| C18-F09 | Exportação Excel e CSV | Essencial | P1 |
| C18-F10 | Fechamento por competência e caixa | Essencial | P1 |

# C19 · Usuários, permissões e auditoria

Detalhar a matriz de acesso do ADM e do financeiro e a responsabilidade por ações por usuário.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C19-Q1 · Quais perfis existem?**

adm e financeiro

**C19-Q2 · Quem pode visualizar valores e anexos?**

adm e financeiro

**C19-Q3 · Como tratar exclusão, cancelamento e fechamento?**

por usuario

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C19-F01 | Perfis de acesso | Essencial | P1 |
| C19-F02 | Permissões por ação | Essencial | P1 |
| C19-F03 | Permissões por empresa | Essencial | P1 |
| C19-F04 | Segregação de funções | Essencial | P1 |
| C19-F05 | Registro de alterações antes e depois | A discutir | Sem prioridade |
| C19-F06 | Histórico de aprovações | Essencial | P1 |
| C19-F07 | Bloqueio de período fechado | A discutir | Sem prioridade |
| C19-F08 | Reabertura autorizada | A discutir | Sem prioridade |
| C19-F09 | Autenticação reforçada | Desejável | P1 |
| C19-F10 | Backup e recuperação | Essencial | P1 |

# C20 · Integrações e automações

Mapear bancos, Asaas, cartões e cobranças. Validar quais operações continuarão manuais.

Situação: Pendente   •   Responsável informado: edina

## Perguntas e respostas

**C20-Q1 · Quais sistemas e bancos precisam integrar?**

BANCO ITAU, C6 BANK, BANCO CORA, BANCO INTER, ASAAS, CARTOES DE CREDITO E COBRANCAS

**C20-Q2 · Como evitar duplicidade após falha ou reenvio?**

com aprovacao dupla

**C20-Q3 · Quais operações devem permanecer manuais?**

Sem resposta

## Funcionalidades e observações

| ID | Funcionalidade e observação registrada | Necessidade | Prioridade |
| --- | --- | --- | --- |
| C20-F01 | API do ERP | Essencial | P1 |
| C20-F02 | Integração bancária Pix | A discutir | P1 |
| C20-F03 | Remessa e retorno CNAB | Essencial | P1 |
| C20-F04 | Importação de extratos | Essencial | P1 |
| C20-F05 | Integração contábil | A discutir | Sem prioridade |
| C20-F06 | Faturas de cartão de crédito | Desejável | P1 |
| C20-F07 | Retentativas controladas | A discutir | Sem prioridade |
| C20-F08 | Idempotência de operações | A discutir | Sem prioridade |
| C20-F09 | Monitoramento de falhas | Essencial | P1 |
| C20-F10 | Ambiente de testes | Essencial | P1 |
