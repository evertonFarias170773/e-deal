# Contas a Pagar: notas de fornecedor recebidas pela Focus (automação e quadro Notas recebidas)

> **Última revisão:** 23/12/2026 (prazo da Sefaz para a ciência: a linha mostra quantos dias faltam; passados 10 dias da autorização, no lugar de **Lançar esta nota** aparecem o aviso **Prazo da Sefaz encerrado: peça o XML ao fornecedor**, **Copiar chave** e **Importar XML**; ciência recusada mostra o motivo na própria linha). 15/12/2026 (visual no padrão do Vibe, como a Carteira: faixa azul-escura no topo com **Financeiro / Contas a Pagar**, cards, filtros, abas e tabela iguais às das outras telas, situação em etiqueta colorida; nada mudou nas regras nem no que cada botão faz). 15/12/2026 (título salvo com a chave de uma nota recebida, por **Importar**, XML ou **Ler chave**, liga a nota na hora: ela sai do quadro e do filtro **Anteriores à automação** sem esperar a rodada de hora em hora). 14/12/2026 (clareza: **Ver nota completa** virou **Lançar esta nota**; a linha mostra a etapa **1. Ciência registrada...** ou **2. Nota completa: confira e clique em Importar**, com o **Importar** em destaque; antes, no mesmo dia: detalhe da linha com CNPJ, inscrição estadual e emitente na Receita; **Ver nota completa** no lugar de **Aceitar**; produtos, vencimentos e **Abrir o DANFE** com a nota completa; **Importar**; 11/12: automação só para Ideal Gráfica, Ideal Birô e E3 Brindes; filtro **Anteriores à automação** fora da contagem do quadro; rodada de hora em hora pelo n8n, no minuto 7; criação: automação de hora em hora por empresa, ciência da operação, título automático aguardando aprovação, quadro **Notas recebidas** com **Aceitar** e **Ignorar**, **Ler chave** procurando a nota na Focus, **Simular**)
> **Caminho no menu:** Financeiro → Contas a Pagar (quadro **Notas recebidas**) e Configurações → Contas a Pagar (liga e desliga)
> **Endereço:** `/contas-a-pagar`, `/contas-a-pagar/novo?nfe=<número da nota recebida>` e `/configuracoes/contas-a-pagar`

## Para que serve

Toda NF-e emitida contra o CNPJ de uma empresa do grupo aparece na Focus. A automação vale só para **Ideal Gráfica**, **Ideal Birô** e **E3 Brindes**; outras empresas cadastradas no Vibe não aparecem no quadro de Configurações nem entram na rodada. Com a automação ligada para a empresa, o Vibe olha essas notas de hora em hora e lança sozinho as notas de compra de fornecedor conhecido:

1. registra a **ciência da operação** na Sefaz (é o que libera o XML completo da nota; ciência não confirma a compra);
2. quando o XML completo chega (em geral cerca de 1 hora depois), cria o título pela mesma regra da importação do XML, em **Aguardando aprovação**, com o XML anexado e a origem marcada como automática.

O que a automação não lança sozinha vai para o quadro **Notas recebidas** da lista, com o motivo, para a conferência decidir. As notas emitidas antes de a automação ser ligada ficam à parte, no filtro **Anteriores à automação**, sem contar no quadro.

A rodada roda de hora em hora, no minuto 7 (horário de Brasília), chamada por um fluxo do n8n. Com a empresa desligada, ela não faz nada.

## Quem acessa

- **Ligar e desligar** a automação e **Simular**: permissão **Administrar Contas a Pagar**.
- Quadro **Notas recebidas** (detalhe da linha, **Lançar esta nota**, **Importar**, **Ignorar**, **Abrir importação**): permissão **Lançar Contas a Pagar**.
- Hoje (11/12/2026) só o Super Administrador tem essas permissões.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Notas recebidas pela Focus (automação)** | Configurações → Contas a Pagar | Quadro com uma linha por empresa da automação (Ideal Gráfica, Ideal Birô e E3 Brindes): token da Focus no servidor, situação (ligada desde quando) e última rodada. |
| **Ligar** / **Desligar** e **Confirmar** | Linha da empresa | Liga ou desliga a automação da empresa. Ao ligar, a data e a hora ficam gravadas: nota emitida antes disso vai para o quadro. |
| **Simular**, **Como se tivesse sido ligada em**, **Simular**, **Fechar** | Linha da empresa | Mostra o que a rodada faria com cada nota da empresa, sem registrar ciência e sem criar título. |
| **Notas recebidas (N)** | Lista do Contas a Pagar, abaixo dos cards (só aparece quando há nota) | Abre ou fecha o quadro das notas que precisam de decisão. O número não conta as anteriores à automação. |
| **Para decidir (N)** / **Anteriores à automação (N)** | Topo do quadro **Notas recebidas** | Troca entre as notas para decidir e as emitidas antes da ligação. Nas duas valem os mesmos botões. |
| Clique na linha (seta à esquerda) | Linha da nota no quadro | Abre o detalhe, sem registrar nada na Sefaz: CNPJ, inscrição estadual e o emitente na Receita (razão social, fantasia, cidade/UF, atividade principal). Com a nota completa, mostra também os produtos (descrição, quantidade, valor unitário, valor, CFOP) e os vencimentos. |
| **Lançar esta nota** | Linha da nota sem ciência | Primeiro passo para lançar a nota: registra a ciência da operação na Sefaz **só desta nota**, no clique, para liberar a nota completa. Ainda não cria o título. A linha passa a mostrar a etapa **1. Ciência registrada, aguardando a nota completa (cerca de 1 hora)**. (Até 14/12 o botão se chamava **Ver nota completa**.) |
| **Prazo da Sefaz para a ciência: faltam N dias (até ...)** | Coluna **Por que está aqui**, nota sem ciência | Quanto falta para acabar o prazo de 10 dias, contado da autorização da nota. Com 2 dias ou menos, fica em laranja. |
| **Prazo da Sefaz encerrado: peça o XML ao fornecedor** | Coluna **Por que está aqui**, nota sem ciência há mais de 10 dias | A Sefaz não aceita mais a ciência. O botão **Lançar esta nota** sai e entram **Copiar chave** e **Importar XML**. |
| **Copiar chave** | Linha com o prazo encerrado | Copia a chave de acesso, para mandar ao fornecedor. Depois do clique mostra **Chave copiada**. |
| **Importar XML** | Linha com o prazo encerrado | Abre o **Novo título** com a empresa escolhida, esperando o XML desta nota no **Escolher XML**. |
| **2. Nota completa: confira e clique em Importar** | Coluna **Por que está aqui**, quando a nota completa chegou | Aviso de que a nota está pronta para lançar. O botão **Importar** fica em destaque, em verde. |
| **Importar** | Linha da nota com a nota completa | Abre o **Novo título** com o XML da nota, para conferir e salvar. Só aqui a nota vira título. |
| **Abrir o DANFE** | Detalhe da nota completa | Abre o PDF da DANFE numa aba nova (link temporário da Focus). |
| **Abrir importação** | Linha de nota aceita antes de 14/12 (botão **Aceitar**, que saiu da tela) | Abre o **Novo título** com o XML da nota, para conferir e salvar. |
| **Ignorar**, **Motivo (opcional)**, **Confirmar**, **Voltar** | Linha da nota no quadro | Tira a nota do quadro. |
| **Ler chave** | **Novo título**, quadro **Importar XML da NF-e** | Agora procura a nota na Focus: com o XML completo, preenche o título inteiro como a importação do XML; sem ele, traz emissão e valor. |

## Passo a passo

### Ligar a automação de uma empresa

1. Em **Configurações → Contas a Pagar**, no quadro **Notas recebidas pela Focus (automação)**, confira se o **Token da Focus** da empresa está **Configurado**.
2. Clique em **Simular** e depois em **Simular** para ver o que aconteceria com as notas da empresa.
3. Clique em **Ligar** e em **Confirmar**. Notas emitidas a partir deste momento entram na rodada de hora em hora.

### Decidir uma nota do quadro Notas recebidas

1. Na lista do Contas a Pagar, abra **Notas recebidas** e leia **Por que está aqui**.
2. Clique na linha para ver o CNPJ, a inscrição estadual e o emitente na Receita. Isso não registra nada na Sefaz.
3. Para lançar a nota, clique em **Lançar esta nota**. A ciência é registrada só para esta nota, e a linha mostra **1. Ciência registrada, aguardando a nota completa (cerca de 1 hora)**. Volte mais tarde.
4. Quando a nota completa chega (ou se ela já veio completa), a linha mostra **2. Nota completa: confira e clique em Importar**, e o detalhe mostra produtos, vencimentos e **Abrir o DANFE**.
5. Clique em **Importar** (o botão verde em destaque): abre o **Novo título** já preenchido; confira e clique em **Salvar rascunho** ou **Enviar para aprovação**. A nota não vira título sozinha por este caminho.
6. Se a nota não é para pagar (por exemplo, remessa para conserto), clique em **Ignorar** e em **Confirmar**.

### Lançar uma nota com o prazo da Sefaz encerrado

1. Na linha da nota, clique em **Copiar chave** e peça o XML ao fornecedor.
2. Com o arquivo em mãos, clique em **Importar XML** na mesma linha.
3. Clique em **Escolher XML** (ou arraste o arquivo). Só é aceito o XML dessa nota.
4. Confira e clique em **Salvar rascunho**. A nota fica ligada ao título e sai da lista na hora.

### Lançar uma nota emitida antes da ligação

1. No quadro **Notas recebidas**, clique em **Anteriores à automação (N)**.
2. Ache a nota e siga os passos de uma nota do quadro principal (**Lançar esta nota** e depois **Importar**).
3. Ao salvar o título, a nota sai do filtro na hora. As outras podem ficar ali: não contam no quadro e não precisam ser ignoradas uma por uma. **Ignorar** também tira a nota do filtro.

### Lançar pela chave da DANFE

1. Em **Novo título**, escolha a **Empresa** e leia a chave em **Ou leia a chave de acesso da DANFE**.
2. Se a Focus já tem o XML completo da nota, o título vem inteiro (fornecedor, valor, duplicatas). Senão, vêm chave, série, número, fornecedor, emissão e valor; preencha as parcelas olhando a DANFE.

## Regras e bloqueios

- **Ciência automática** só para nota de **fornecedor conhecido** (um cadastro só, categoria **Fornecedor**, ativo e não bloqueado no Contas a Pagar) emitida **a partir da data de ligação**. Confirmação, desconhecimento e operação não realizada nunca são registrados pelo Vibe.
- **Vão para o quadro**, sem ciência e sem título: fornecedor sem cadastro, com mais de um cadastro, cadastrado como cliente, inativo ou bloqueado; nota de entrada emitida pelo próprio fornecedor. Nota emitida antes de ligar fica no filtro **Anteriores à automação**, sem ciência e sem título, fora da contagem.
- **Depois do XML, também vão para o quadro**: nota sem duplicata; nota que não é de compra pelo CFOP (devolução, remessa, retorno, conserto, bonificação, amostra, demonstração, comodato, transferência, outras saídas); título parecido com outro já lançado (mesmo fornecedor e valor, vencimento a até 3 dias); qualquer recusa do lançamento.
- **Título salvo com a chave de uma nota recebida** (por **Importar**, pelo XML ou pelo **Ler chave**, em **Salvar rascunho** ou **Enviar para aprovação**, e também ao pôr a chave num título já existente): a nota vira **Importada**, ligada a esse título, na mesma hora, e sai do quadro e do filtro **Anteriores à automação**. Vale para título da mesma empresa que não esteja cancelado. Se essa ligação falhar, o título fica salvo e a nota sai na rodada seguinte, de hora em hora, como antes de 15/12/2026.
- **Nota já lançada à mão**: a automação pula sem erro e liga a nota ao título. **Nota já lançada pela automação**: a importação por XML ou por chave recusa com "Esta nota já está lançada no título X", com o link **Abrir o título X**.
- Nota cancelada ou denegada pelo emitente é ignorada. Se for cancelada depois de virar título, volta ao quadro pedindo para conferir o título.
- O título automático nasce **Aguardando aprovação** e passa pela aprovação como qualquer outro. Quem aprova pode ser qualquer pessoa com **Aprovar Títulos a Pagar** (não há "quem lançou").
- Uma falha numa nota ou numa empresa não para as outras. Ciência recusada 5 vezes manda a nota para o quadro com o erro.
- **Lançar esta nota** registra a ciência de uma nota por vez, no clique, e não importa a nota: só **Importar** cria o título, e quem salva é a conferência. Nota que já tem ciência ou já está completa não recebe outra. Nada registra ciência ao abrir o detalhe, ao listar, ao simular ou ao ler a chave.
- **Prazo de 10 dias:** a Sefaz só aceita a ciência até 10 dias depois da autorização da nota. A linha mostra quanto falta. Depois disso o Vibe não tenta mais registrar, e a nota só entra com o XML do fornecedor.
- **Ciência recusada:** o motivo aparece na hora, em vermelho, na própria linha, e continua lá depois de recarregar a página. A nota não passa para a etapa 1.
- O resumo da Focus não traz inscrição estadual: o detalhe mostra a do XML, quando a nota está completa, ou a da Receita.
- Nota aceita antes de 14/12 pelo botão **Aceitar** (que saiu da tela) segue a regra antiga: a rodada lança o título quando o XML completo chegar.
- Desligada, a empresa não entra na rodada. Hoje (11/12/2026) todas as empresas estão **desligadas**.

## O que não confundir

- **Ciência da operação** só diz à Sefaz que a empresa sabe da nota; não aceita nem confirma a compra.
- **Ignorar** tira a nota do quadro; não cancela nada na Sefaz nem no fornecedor.
- O quadro **Notas recebidas** é de notas sem título; títulos lançados ficam na lista de parcelas.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Esta nota já está lançada no título X." | A nota já virou título (à mão ou pela automação). | Clique em **Abrir o título X**. |
| "A Sefaz ainda não liberou o XML completo desta nota. Tente de novo mais tarde." | A ciência foi registrada há pouco. | Espere cerca de 1 hora e clique em **Abrir importação**. |
| "A Sefaz não registrou a ciência: ..." | A Focus ou a Sefaz recusou o evento. O motivo fica na linha da nota. | Tente de novo mais tarde; se repetir, fale com o ADM. |
| "Prazo da Sefaz encerrado: peça o XML ao fornecedor" | Passaram mais de 10 dias da autorização da nota sem ciência. | Peça o XML ao fornecedor e use **Importar XML** na linha. |
| "Este XML é da NF-e X (chave ...), não da nota escolhida no quadro (chave ...)." | O arquivo é de outra nota. | Use o XML da nota certa ou, para lançar a outra nota, abra um **Novo título** pela lista. |
| "Token da Focus desta empresa não configurado no servidor." | Falta a variável do token da empresa no servidor. | Fale com o ADM. |
| "Esta nota não está no quadro." | Outra pessoa ou a rodada já tratou a nota. | Recarregue a página. |
| "Consulta à Receita indisponível agora; tente de novo." | A consulta de CNPJ não respondeu. | Feche e abra a linha de novo. |
| "A Focus ainda não tem o DANFE desta nota." | A nota completa ainda não chegou. | Espere e tente de novo. |

## Veja também

- [Contas a Pagar: lançar título (boleto, nota, fatura) e parcelas](contas-a-pagar.md)
- [Contas a Pagar: contas bancárias e categorias](configuracoes-contas-a-pagar.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/contas-a-pagar/components/NotasRecebidasQuadro.tsx`
- `src/features/contas-a-pagar/components/AutomacaoNfeCard.tsx`
- `src/features/contas-a-pagar/lib/nfe-recebidas.ts`
- `src/features/contas-a-pagar/lib/focus-recebidas.server.ts`
- `src/features/contas-a-pagar/lib/nfe-rodada.server.ts`
- `src/features/contas-a-pagar/services/nfe-recebidas.service.ts`
- `src/app/api/contas-a-pagar/nfe-recebidas/`
- `supabase/migrations/20261211b_cp_nfe_recebidas.sql`
