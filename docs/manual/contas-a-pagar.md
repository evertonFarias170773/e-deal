# Contas a Pagar: lançar título (boleto, nota, fatura) e parcelas

> **Última revisão:** 23/12/2026 (quadro **Notas recebidas**: prazo de 10 dias da Sefaz na linha e, depois dele, **Copiar chave** e **Importar XML**, que abre o **Novo título** esperando o XML daquela nota; veja [Notas recebidas](contas-a-pagar-notas-recebidas.md)). 15/12/2026 (visual no padrão do Vibe, como a Carteira; **Aprovar** foi para a coluna **Ações**: faixa azul-escura no topo com **Financeiro / Contas a Pagar**, cards, filtros, abas e tabela iguais às das outras telas, situação em etiqueta colorida; nada mudou nas regras nem no que cada botão faz). 15/12/2026 (a DSEG IMPRESSOS saiu do módulo: filtro, **Novo título**, XML e **Ler chave** mostram só Ideal Gráfica, Ideal Birô e E3 Brindes). 15/12/2026 (título salvo com a chave de uma nota recebida pela Focus liga a nota na hora: ela sai do quadro **Notas recebidas** e do filtro **Anteriores à automação**; veja [Notas recebidas](contas-a-pagar-notas-recebidas.md)). 14/12/2026 (card **Aguardando aprovação** conta títulos, com as parcelas embaixo; botão **Aprovar** na linha do título aguardando aprovação; faixa roxa com **Mostrar só esses**; quadro **Notas recebidas**: **Lançar esta nota** no lugar de **Ver nota completa**, etapas na linha; antes, no mesmo dia: detalhe da linha e **Importar**; 11/12: notas recebidas pela Focus: quadro **Notas recebidas** na lista, **Ler chave** procura a nota na Focus, título de origem automática, aviso de nota já lançada com link para o título; 10/12: pagamento: quadro **Pagamentos**, card **Pendente de conferência**, situação **Quitado**, caixa de seleção para pagar parcelas na lista; aprovação: **Aprovar**, **Pedir correção**, **Reprovar**, **Aprovar selecionados** na lista, título aprovado alterado volta para aprovação; botão **Escolher XML**, arrastar o arquivo e leitura da chave da DANFE no **Importar XML da NF-e**; quadro **Anexos** no título: nota, XML, boleto, contrato, recibo e comprovante)
> **Caminho no menu:** Financeiro → Contas a Pagar
> **Endereço:** `/contas-a-pagar` (lista), `/contas-a-pagar/novo` (novo título), `/contas-a-pagar/<número>` (título)

## Para que serve

Aqui se lança o que a empresa tem a pagar: boleto, NF-e, NFS-e, fatura, recibo, contrato ou despesa sem documento, com as parcelas e os vencimentos, e se anexam a nota, o XML, o boleto e os demais documentos do título. A lista mostra as parcelas por vencimento, com os avisos de vencidos, vence hoje, próximos 3 dias e aguardando aprovação. O sistema recusa lançamento em duplicidade (o mesmo boleto, a mesma nota ou o mesmo número de documento duas vezes).

O título vai de **Rascunho** para **Aguardando aprovação** e daí para **Aprovado** (ou **Reprovado**, ou volta para rascunho com correção pedida). Com todas as parcelas pagas, fica **Quitado**. Registrar o pagamento, estornar e tratar diferença de valor estão na ficha [Contas a Pagar: registrar pagamento (baixa), estorno e diferença de valor](contas-a-pagar-pagamentos.md).

## Quem acessa

- **Ver** a lista e os títulos: permissão **Visualizar Contas a Pagar**.
- **Lançar, editar e cancelar** título: permissão **Lançar Contas a Pagar**.
- **Aprovar, reprovar e pedir correção**: permissão **Aprovar Títulos a Pagar**. Quem lançou ou enviou o título para aprovação não aprova o próprio título, exceto quem tem **Administrar Contas a Pagar**. Não há limite de valor.
- Hoje (10/12/2026) só o Super Administrador tem essas permissões. O perfil Administrador não tem.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Novo título** | Faixa azul-escura no topo da lista | Abre o formulário de título novo. |
| **Escolher XML** (ou arrastar o arquivo .xml para o quadro) | Quadro **Importar XML da NF-e**, no topo do formulário de título novo | Lê o XML da nota e preenche o título. |
| **Ou leia a chave de acesso da DANFE** e **Ler chave** | Quadro **Importar XML da NF-e** | Recebe a chave de 44 dígitos, digitada ou passada no leitor de código de barras (o leitor já aperta Enter), e preenche chave, série, número e fornecedor. |
| **Notas recebidas (N)**, **Lançar esta nota**, **Importar**, **Copiar chave**, **Importar XML**, **Ignorar** | Lista, abaixo dos cards (só aparece quando há nota) | Notas emitidas contra a empresa que a automação não lançou sozinha; clicar na linha mostra o emitente e, com a nota completa, os produtos e vencimentos. Veja a ficha [notas recebidas](contas-a-pagar-notas-recebidas.md). |
| **Abrir o título X** | Junto do erro "Esta nota já está lançada no título X." | Abre o título onde a nota já está. |
| **Descartar importação** | Quadro **Importar XML da NF-e**, depois de ler um XML ou uma chave | Limpa o formulário para começar de novo. |
| **Vencidos**, **Vence hoje**, **Próximos 3 dias**, **Aguardando aprovação**, **Pendente de conferência** | Cards no topo da lista | Mostram quantas parcelas há em cada caso; **Aguardando aprovação** mostra quantos **títulos** (e, embaixo, quantas parcelas eles têm). Clicar filtra a lista; clicar de novo tira o filtro. |
| **Buscar fornecedor, CNPJ ou número** | Filtros da lista | Procura pelo nome, código ou CNPJ do fornecedor, pelo número do documento ou pela descrição. |
| **Todas as empresas** / **Todas as situações** / **De** / **Até** | Filtros da lista | Filtram por empresa, situação do título e período de vencimento. |
| **Limpar filtros** | Filtros da lista | Volta a lista ao normal. |
| Etiqueta da coluna **Situação** | Lista | Mostra a situação do título em cor: **Rascunho** (cinza), **Aguardando aprovação** (roxo), **Aprovado** (azul), **Reprovado** (vermelho), **Quitado** (verde), **Cancelado** (cinza). Parcela aberta com vencimento passado ganha também a etiqueta **Vencido** (vermelho); parcela paga, pendente de conferência ou cancelada mostra a etiqueta da parcela embaixo. |
| Linha da parcela | Lista | Abre o título. |
| **Empresa**, **Fornecedor**, **Tipo de documento**, **Número**, **Série**, **Chave de acesso (NF-e)** | Quadro **Documento** | Identificam o título. O campo acima de **Fornecedor** filtra a lista por nome, CNPJ ou código. |
| **Emissão**, **Competência**, **Valor total**, **Forma de pagamento**, **Conta prevista**, **Categoria (opcional)**, **Descrição**, **Observações** | Quadro **Documento** | Demais dados do título. |
| **Dividir o total em**, **Primeiro vencimento**, **Gerar parcelas** | Quadro **Parcelas** | Cria as parcelas iguais, uma por mês. |
| **Vencimento**, **Valor**, **Desconto**, **Acréscimo**, **Código de barras ou linha digitável**, **PIX copia e cola** | Linha da parcela | Dados de cada parcela. |
| **Adicionar parcela** / lixeira (**Remover parcela**) | Quadro **Parcelas** | Inclui ou tira uma parcela. |
| **Salvar rascunho** | Rodapé do formulário | Grava sem mandar para aprovação. |
| **Enviar para aprovação** | Rodapé do formulário | Grava e deixa o título em **Aguardando aprovação**. |
| **Salvar alterações** | Rodapé do título aprovado | Grava a mudança. Se mudou o que a aprovação cobre, o título volta para **Aguardando aprovação**. |
| **Motivo**, **Aprovar**, **Pedir correção**, **Reprovar** | Quadro **Aprovação** do título aguardando aprovação | Decidem o título. O motivo é obrigatório para reprovar e pedir correção. |
| **Histórico** | Quadro **Aprovação** | Lista cada decisão: aprovado, reprovado, correção pedida ou volta para aprovação, com quem, quando, valor e motivo. |
| **Aprovar** (ou **Aprovar título**, quando tem mais de uma parcela) | Coluna **Ações** da lista, nas linhas de título aguardando aprovação (em roxo, só para quem aprova) | Aprova aquele título na hora, com as mesmas regras do quadro **Aprovação** do título. Num título de 3 parcelas, o botão aparece nas 3 linhas e aprova o título inteiro. |
| Faixa roxa, **Mostrar só esses** | Acima da lista, quando há título aguardando aprovação | Diz quantos títulos (e parcelas) aguardam aprovação na lista; **Mostrar só esses** filtra a lista por eles. |
| Caixa de seleção, **Marcar todos**, **Aprovar selecionados (N)** | Lista (só para quem aprova, nas linhas de título aguardando aprovação) | Aprova vários títulos de uma vez. |
| Caixa de seleção e **Registrar pagamento (N)** | Lista (só para quem registra pagamento, nas parcelas abertas de título aprovado) | Paga várias parcelas num pagamento só. Veja a ficha de pagamentos. |
| Quadro **Pagamentos** | Título aprovado ou quitado | Pagamentos registrados, comprovante, estorno e pendências de diferença de valor. Veja a ficha de pagamentos. |
| **Motivo do cancelamento** e **Cancelar título** | Rodapé do título já gravado | Cancela o título e as parcelas. O motivo é obrigatório. |
| **Motivo**, **Confirmar e salvar**, **Voltar** | Aviso **Título parecido já lançado** | Confirma o lançamento de um título parecido com outro, gravando o motivo. |
| **Arquivo**, **Tipo do anexo** (**Nota fiscal**, **XML**, **Boleto**, **Contrato**, **Recibo**, **Comprovante**), **Descrição (opcional)**, **Enviar anexo** | Quadro **Anexos** do título já gravado | Envia um arquivo para o título. |
| **Abrir** / **Baixar** | Linha do anexo | Abre o arquivo numa aba nova ou baixa com o nome original. |
| **Remover**, **Motivo da remoção**, **Confirmar remoção**, **Voltar** | Linha do anexo | Tira o anexo da lista do título. O motivo é obrigatório. |
| **Mostrar removidos (N)** | Quadro **Anexos** (só aparece quando há anexo removido) | Mostra também os anexos removidos, com quando e por quê. |

## Passo a passo

### Lançar um boleto ou uma nota a pagar

1. Em **Financeiro → Contas a Pagar**, clique em **Novo título**.
2. Escolha a **Empresa** e o **Fornecedor**, o **Tipo de documento**, e preencha **Número** e **Valor total**. Para NF-e, preencha a **Chave de acesso (NF-e)**.
3. Em **Parcelas**, preencha **Vencimento** e **Valor**. No boleto, cole o **Código de barras ou linha digitável**.
4. Clique em **Enviar para aprovação** (ou **Salvar rascunho** para terminar depois).

### Importar o XML da NF-e do fornecedor

1. Clique em **Novo título** e escolha a **Empresa** que recebeu a nota.
2. No quadro **Importar XML da NF-e**, clique em **Escolher XML** e escolha o arquivo .xml da nota (ou arraste o arquivo para o quadro).
3. O sistema confere a chave e se a nota foi emitida para a empresa escolhida, e preenche fornecedor, número, série, chave, emissão, competência, valor e as duplicatas como parcelas.
4. Se o fornecedor não tinha cadastro, ele é cadastrado como **Fornecedor** com os dados do XML (razão social, CNPJ, IE e endereço). A mensagem verde diz o que aconteceu.
5. Confira os dados. Se a nota não tem duplicatas, a parcela vem com o valor total e o **Vencimento** em branco: preencha.
6. Clique em **Salvar rascunho**. O título nasce em **Rascunho** e o XML fica no quadro **Anexos**, como tipo **XML**. Depois, confira e clique em **Enviar para aprovação**.

### Lançar pela chave de acesso da DANFE (sem o XML)

1. Clique em **Novo título** e escolha a **Empresa** que recebeu a nota.
2. Clique no campo **Ou leia a chave de acesso da DANFE** e passe o leitor de código de barras no código da DANFE (ou digite os 44 números da chave e clique em **Ler chave**).
3. Nas empresas da automação (Ideal Gráfica, Ideal Birô e E3 Brindes), o sistema procura a nota na Focus. Se a Focus já tem o XML completo, o título vem inteiro, como na importação do XML (pule para o passo 5).
4. Senão, o sistema confere o dígito da chave, acha o fornecedor pelo CNPJ e preenche chave, série, número, fornecedor e competência (e emissão e valor, se a nota está na Focus). Preencha olhando a DANFE o que faltar: **Emissão**, **Valor total** e as parcelas (vencimento e valor de cada duplicata).
5. Clique em **Salvar rascunho** ou **Enviar para aprovação**.
6. Se o fornecedor ainda não tem cadastro, a chave não basta (ela não traz razão social nem endereço): use **Escolher XML**.

### Lançar um título em várias parcelas

1. Preencha o **Valor total**.
2. Em **Dividir o total em**, informe o número de parcelas e o **Primeiro vencimento**, e clique em **Gerar parcelas**.
3. As parcelas saem uma por mês, com a diferença de centavos na última. Ajuste vencimentos e valores se precisar: a soma das parcelas tem que ficar igual ao total (a tela mostra a soma em verde quando bate).

### Quando aparece "Título parecido já lançado"

1. O aviso aparece quando o mesmo fornecedor já tem parcela do mesmo valor com vencimento a até 3 dias. Nada foi gravado ainda.
2. Abra o título listado e confira se não é o mesmo pagamento.
3. Se for o mesmo, clique em **Voltar** e não lance. Se não for, escreva o **Motivo** e clique em **Confirmar e salvar**. O motivo fica gravado no título.

### Ver o que vence hoje, nos próximos dias ou está vencido

1. Clique no card **Vence hoje**, **Próximos 3 dias** ou **Vencidos**.
2. A lista mostra só as parcelas abertas daquele caso. Vencimento em vermelho é parcela vencida.

### Anexar a nota, o XML ou o boleto ao título

1. Abra o título (salve antes, se for novo: o quadro **Anexos** aparece depois de gravado).
2. No quadro **Anexos**, escolha o **Arquivo** e o **Tipo do anexo** (arquivo .xml já vem como **XML**). Se quiser, escreva uma **Descrição (opcional)**.
3. Clique em **Enviar anexo**. O arquivo aparece na lista do quadro, com tipo, tamanho e data.
4. Para ver, clique em **Abrir** ou **Baixar**. Para tirar um anexo errado, clique em **Remover**, escreva o motivo e **Confirmar remoção**.

### Aprovar, reprovar ou pedir correção de um título

1. Abra o título aguardando aprovação (o card **Aguardando aprovação** filtra a lista).
2. Confira os dados, as parcelas e os anexos.
3. No quadro **Aprovação**:
   - **Aprovar**: o título fica **Aprovado** e a mercadoria fica marcada como recebida.
   - **Pedir correção**: escreva no **Motivo** o que falta; o título volta para **Rascunho** de quem lançou, com o motivo no quadro.
   - **Reprovar**: escreva o **Motivo**; o título fica **Reprovado** e não segue para pagamento.
4. Se o título foi lançado ou enviado por você, os botões não aparecem: outra pessoa aprova (o ADM do Contas a Pagar pode aprovar o próprio).

### Aprovar um título pela lista

1. As linhas de título aguardando aprovação aparecem em roxo (para quem aprova). Clique em **Mostrar só esses**, na faixa roxa, para ver só elas.
2. Clique em **Aprovar** na coluna **Ações** da linha. Para conferir antes, clique na linha: abre o título.
3. O quadro verde confirma. Título que você lançou ou enviou aparece em vermelho, com o motivo.

### Aprovar vários títulos de uma vez

1. Na lista, clique no card **Aguardando aprovação**.
2. Marque os títulos na primeira coluna (ou clique em **Marcar todos**).
3. Clique em **Aprovar selecionados (N)**.
4. O quadro verde diz quantos foram aprovados. Título que você lançou ou enviou aparece em vermelho, com o motivo; os outros ficam aprovados mesmo assim.

### Alterar um título já aprovado

1. Abra o título aprovado, altere e clique em **Salvar alterações**.
2. Mudou empresa, fornecedor, valor total, vencimento, valor, desconto ou acréscimo de parcela, quantidade de parcelas, forma de pagamento, código de barras ou PIX: o título volta para **Aguardando aprovação** e precisa ser aprovado de novo. O **Histórico** mostra o que mudou.
3. Mudou só descrição, observações, categoria, conta prevista, número, série, chave ou datas do documento: continua aprovado.

### Corrigir ou cancelar um título lançado

1. Abra o título pela lista.
2. Enquanto estiver em **Rascunho** ou **Aguardando aprovação**, altere e clique de novo em **Salvar rascunho** ou **Enviar para aprovação**.
3. Para desistir dele (em **Rascunho**, **Aguardando aprovação** ou **Reprovado**), escreva o **Motivo do cancelamento** e clique em **Cancelar título**.

## Regras e bloqueios

- **Só as empresas do grupo**: o Contas a Pagar vale para **Ideal Gráfica**, **Ideal Birô** e **E3 Brindes**. A **DSEG IMPRESSOS** (da Lisiton) não aparece no filtro de empresas, no **Novo título**, nas contas bancárias, na baixa, na importação do XML nem no **Ler chave**. O cadastro dela e as outras telas do Vibe que a usam não mudam.
- **O mesmo boleto não entra duas vezes**: o código de barras é único entre parcelas não canceladas. Vale também colando a linha digitável no lugar do código de barras: o sistema converte e compara o mesmo boleto.
- **A mesma NF-e não entra duas vezes na mesma empresa**: a chave de acesso é única em título não cancelado.
- **O mesmo documento não entra duas vezes**: mesmo fornecedor, tipo, número e série na mesma empresa é recusado. Zeros à esquerda não contam (000123 é o mesmo que 123).
- Título cancelado libera o boleto, a chave e o número para um lançamento novo.
- A soma das parcelas tem que ser igual ao valor total do título.
- Código de barras aceita 44 dígitos (código de barras), 47 (linha digitável de boleto) ou 48 (conta de consumo e tributos), com ou sem pontos e espaços.
- Fornecedor bloqueado não recebe título novo. Transportadora e cadastro inativo recebem, desde que tenham dados de pagamento.
- O fornecedor da lista é qualquer cadastro com dados de pagamento preenchidos (Fornecedor ou Transportadora).
- **Categoria** é opcional por enquanto, até a lista de categorias ser cadastrada.
- A **Conta prevista** tem que ser uma conta ativa da mesma empresa do título.
- Título **Reprovado**, **Quitado** ou **Cancelado** não se altera nesta tela. Título **Aprovado** se altera, mas volta para aprovação quando muda o que a aprovação cobre; com parcela paga ou pendente de conferência, não se altera: estorne o pagamento antes.
- Título **Quitado** não tem mais o que pagar; estornar um pagamento dele volta o título para **Aprovado**.
- Título **Aprovado** não se cancela nesta tela. **Reprovado** se cancela (e libera o boleto, a chave e o número).
- A aprovação já marca a mercadoria como recebida.
- Títulos já aprovados no sistema antigo entram pela carga inicial direto como **Aprovado**; no **Histórico** aparecem como "(carga inicial do sistema antigo)", com quem fez a carga.
- Toda gravação fica no histórico do sistema, com quem fez e quando.
- Importação do XML: só NF-e (modelo 55); a nota tem de ser para o CNPJ da empresa do título; a chave tem de ter o dígito verificador certo; a mesma nota não é importada duas vezes na mesma empresa (enquanto o título anterior não estiver cancelado). Depois de ler o XML, a **Empresa** fica travada; para trocar, use **Descartar importação**.
- Na importação, emitente já cadastrado como **Cliente** não vira fornecedor: o ADM decide. CNPJ com mais de um cadastro também precisa ser resolvido no cadastro antes.
- Se as duplicatas não somam o valor da nota (desconto ou parte à vista), o título usa a soma das duplicatas e a mensagem avisa a diferença.
- O título importado só tem **Salvar rascunho** no primeiro salvar; **Enviar para aprovação** aparece depois, no título salvo.
- A chave de acesso digitada à mão também é conferida (dígito verificador).
- Anexo aceita PDF, imagem (PNG, JPG, WEBP) ou XML, até 15 MB por arquivo, e vários por título. Título cancelado não recebe anexo.
- Remover anexo não apaga o arquivo: ele sai da lista do título, fica guardado e aparece em **Mostrar removidos**, com quem removeu, quando e o motivo.
- Ver e baixar anexo pede a permissão **Visualizar Contas a Pagar**; enviar e remover pedem **Lançar Contas a Pagar**. O link do arquivo vale por 1 minuto: para abrir de novo, clique outra vez em **Abrir**.

## O que não confundir

- **Valor** da parcela é o valor do documento; **Valor** na lista já desconta o **Desconto** e soma o **Acréscimo**.
- **Cancelar título** desiste do lançamento; não tem relação com pagamento, que ainda não é registrado nesta etapa.
- Os cards de vencimento contam **parcelas** (um título em 3 parcelas pode aparecer 3 vezes). **Aguardando aprovação** conta **títulos**, como a faixa roxa; embaixo do número aparecem as parcelas (por exemplo, "1 título · 3 parcelas").

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Este boleto (código de barras) já está lançado no título nº X, parcela Y." | O boleto já foi lançado. | Abra o título X; não lance de novo. |
| "Esta chave de acesso já está lançada nesta empresa, no título nº X." | A nota já foi lançada. | Abra o título X. |
| "Este documento (fornecedor, tipo, número e série) já está lançado nesta empresa, no título nº X." | Mesmo documento do mesmo fornecedor. | Abra o título X; se o número estiver errado, corrija. |
| "A soma das parcelas (R$ ...) é diferente do total do título (R$ ...)." | Parcelas e total não batem. | Ajuste os valores ou use **Gerar parcelas**. |
| "Código de barras ou linha digitável inválido ..." | Faltou ou sobrou dígito. | Cole de novo o código do boleto. |
| "Fornecedor bloqueado: não recebe título novo." | O ADM bloqueou o fornecedor. | Fale com o ADM. |
| "Sem permissão para lançar no Contas a Pagar." | Seu perfil não tem a permissão. | Peça ao ADM. |
| "... só PDF, imagem (PNG, JPG, WEBP) ou XML." ou "... passa de 15 MB." | Arquivo de outro formato ou grande demais. | Salve em PDF ou reduza o arquivo. |
| "Escolha o tipo do anexo." | O **Tipo do anexo** ficou em branco. | Escolha o tipo antes de **Enviar anexo**. |
| "Esta NF-e foi emitida para o CNPJ ..., não para ..." | A nota é de outra empresa do grupo (ou de outro destinatário). | Troque a **Empresa** do título ou use o XML certo. |
| "Esta nota já está lançada no título X." | A nota já foi importada, lançada à mão ou lançada pela automação das notas recebidas. | Clique em **Abrir o título X**. |
| "Chave de acesso ... inválida: o dígito verificador não confere." | XML corrompido ou chave digitada errada. | Baixe o XML de novo ou confira a chave. |
| "Este XML é de modelo 65; a importação aceita só NF-e (modelo 55)." | É uma NFC-e (cupom). | Lance à mão, sem XML. |
| "O emitente (CPF/CNPJ ...) já está cadastrado como CLIENTE ..." | O fornecedor existe como cliente. | Fale com o ADM. |
| "Chave de acesso ... inválida: o dígito verificador não confere. Confira a digitação ou leia de novo." | Número digitado errado ou leitura falhou. | Digite de novo ou passe o leitor outra vez. |
| "A chave de acesso tem 44 dígitos (veio com N)." | Faltou ou sobrou número. | Confira a chave na DANFE. |
| "O emitente desta nota (CNPJ ...) ainda não tem cadastro. ..." | Fornecedor novo: a chave não traz razão social nem endereço. | Use **Escolher XML**. |
| "Título N: quem lançou ou enviou o título para aprovação não pode aprová-lo." | Você lançou ou enviou o título. | Peça a outra pessoa com **Aprovar Títulos a Pagar**. |
| "Informe o motivo da reprovação." / "Informe o que precisa ser corrigido." | **Motivo** em branco. | Escreva o motivo. |
| "Título N está ... e não pode ser aprovado." | Outra pessoa já decidiu, ou o título não foi enviado para aprovação. | Recarregue a página. |
| "Sem permissão para ver anexos do Contas a Pagar." | Seu perfil não tem **Visualizar Contas a Pagar**. | Peça ao ADM. |

## Veja também

- [Fornecedor: dados de pagamento, dados bancários e PIX](cadastros-fornecedor-dados-de-pagamento.md)
- [Contas a Pagar: registrar pagamento (baixa), estorno e diferença de valor](contas-a-pagar-pagamentos.md)
- [Contas a Pagar: contas bancárias e categorias](configuracoes-contas-a-pagar.md)
- [Contas a Pagar: notas de fornecedor recebidas pela Focus](contas-a-pagar-notas-recebidas.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/contas-a-pagar/`
- `src/features/contas-a-pagar/ContasPagarListaPage.tsx`
- `src/features/contas-a-pagar/components/SituacaoBadge.tsx`
- `src/features/contas-a-pagar/TituloFormPage.tsx`
- `src/features/contas-a-pagar/lib/titulos.ts`
- `src/features/contas-a-pagar/services/titulos.service.ts`
- `src/features/contas-a-pagar/lib/empresas-do-modulo.ts`
- `src/features/contas-a-pagar/components/PortaoContasPagar.tsx`
- `src/features/contas-a-pagar/components/AnexosTituloCard.tsx`
- `src/features/contas-a-pagar/components/AprovacaoTituloCard.tsx`
- `src/features/contas-a-pagar/lib/aprovacao.ts`
- `src/features/contas-a-pagar/services/aprovacao.service.ts`
- `supabase/migrations/20261210i_cp_aprovacao.sql`
- `supabase/migrations/20261210j_cp_mudancas_aprovacao_texto.sql`
- `src/features/contas-a-pagar/lib/anexos.ts`
- `src/features/contas-a-pagar/services/anexos.service.ts`
- `src/app/api/contas-a-pagar/`
- `supabase/migrations/20261210e_cp_anexos.sql`
- `src/features/contas-a-pagar/lib/nfe-xml.ts`
- `src/features/contas-a-pagar/services/importar-xml.service.ts`
- `supabase/migrations/20261210f_cp_importar_xml.sql`
- `supabase/migrations/20261210d_cp_titulos_parcelas.sql`
