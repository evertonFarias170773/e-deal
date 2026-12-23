# Notas fiscais

> **Última revisão:** 23/12/2026 (voltou à Fila o botão que marca o pedido com nota emitida fora do Vibe, agora com o nome **FATURAR PF**; fica ao lado do **Remessa**, pede o número da nota e recusa pedido com nota autorizada no Vibe; a etiqueta passou a **faturado fora do Vibe**. Antes, no mesmo dia: nota de remessa **antes da venda**: leva o **desconto geral** do pedido e sai com uma linha de pagamento só, **99 - Outros**, no total da nota, que acompanha o total e não pode ser trocada; o botão **Remessa** da Fila pergunta antes de criar). 22/12/2026 (pedido com **Faturado com entrada**: a nota já abre com a entrada e o boleto do restante, e com a frase da entrada nas Informações Complementares; aviso quando há texto nas **Observações Internas**, que não saem na nota; gerar parcelas ou salvar item não apaga mais o texto digitado e não salvo). 21/12/2026 (menu da NF-e de venda autorizada ganhou **Gerar nota de devolução**, explicada na ficha própria; selo **Devolução** na coluna **Pedido** do Histórico; a nota de devolução não conta como nota do pedido, não oferece título e não trava cancelamento). 17/12/2026 (Fila de Faturamento mais fácil de ler, pedido da Edina: o **Emitir NF-e (produto)** passou a se chamar **Emitir NF-e (produto)**, botão azul forte, em cima; o **NFS-e** virou **Emitir NFS-e (serviço)**, roxo; **Gerar nota de remessa (antes da venda)** virou o botão pequeno e cinza **Remessa**; **Marcar como entregue** ficou como botão de contorno; o botão **Nota emitida no sistema antigo** saiu da tela; letra maior no pedido, cliente e valor; etiquetas de cobrança e de status maiores e coloridas. O que cada botão faz e quando aparece não mudou). 14/12/2026 (nota de remessa **antes da venda**: botão **Gerar nota de remessa (antes da venda)** na Fila e no menu do pedido, para pedido sem nota de venda autorizada; a venda depois cita a remessa nas informações adicionais; a AWB da Azul e a etiqueta aceitam a remessa autorizada enquanto não houver venda). 09/12/2026 (a transportadora da Azul na nota é o cadastro 70362, AZUL LINHAS AEREAS BRASILEIRAS S.A.; pedido com o 808, SVT, e frete da Azul sai com o 70362). 09/12/2026 (o botão **NFS-e** da fila aparece também nos pedidos da **INGRESSO IDEAL**, a Ideal Gráfica, que emite NFS-e em produção). 02/12/2026 (Faturar de pedido cujo pagador não tem endereço principal diz qual cliente corrigir, no cadastro). 30/11/2026 (a descrição do item da NF-e usa o **Nome na nota fiscal** do produto, quando o item tem). 25/11/2026 (coluna **Contas a Receber** do Histórico: voltou a mostrar o selo certo em cada nota, depois de todas aparecerem **Sem vencimentos fiscais** desde 30/10; falha de leitura agora mostra **Não foi possível carregar**; os selos estão explicados nas Regras. Antes, no mesmo dia: carta de correção: PDF e XML disponíveis logo depois do registro, sem esperar a cópia de hora em hora, que fica como reserva. Antes, no mesmo dia: o texto pode ter várias linhas, mas sai na carta numa linha só, com as quebras trocadas por espaço; carta não aceita agora diz o motivo: recusa da Focus, falha de comunicação ou empresa sem integração). 24/11/2026 (gerador de parcelas simplificado: com parcelas na nota ele vem fechado, com **Refazer parcelas**, e a tabela se chama **Parcelas que vão na nota (saem na DANFE)**; o gerador tem **Entrada** (liga/desliga, com forma, valor e data, nunca boleto) e **Restante**, sempre boleto; a forma da entrada vem da cobrança de entrada do Faturado com entrada. Antes, no mesmo dia: proteção das parcelas: salvar não troca mais duas ou mais parcelas por um pagamento único à vista; o **Emitir NF-e** para se o salvamento mudou as parcelas e pede confirmação quando elas não batem com o Faturado com entrada do pedido; a janela **Emitir NF-e** mostra **Pagamento que vai na nota**. Antes, no mesmo dia: Pagamentos da NF-e: cada parcela tem a sua forma; **Entrada + boleto** com **Forma da entrada** e **Data da entrada**; pedido com Faturado com entrada traz o gerador preenchido pelas cobranças; vencimento passado só barra parcela de boleto). 17/11/2026 (carta de correção: **Baixar carta de correção (PDF)** e **(XML)** no menu, uma linha por carta; o PDF é gerado pelo Vibe a partir do XML da carta; antes, os itens de carta não apareciam em nenhuma nota). 16/11/2026 (**Baixar comprovante de cancelamento (PDF)**, gerado pelo Vibe a partir do XML do evento; o ícone **Baixar DANFE** da linha passou a baixar a própria nota da linha, inclusive a cancelada, e não mais a nota que a substituiu. Antes, no mesmo dia: prazo para cancelar NF-e passou de 24 para 168 horas, o prazo do RS; antes, no mesmo dia: menu da nota ganhou **Copiar chave de acesso**, na NF-e e na NFS-e autorizada ou cancelada, e **Baixar comprovante de cancelamento** na NF-e cancelada). 15/11/2026 (o telefone do destinatário na NF-e passou a ser o da conversa principal do pedido no ChatGuru, com o 9; antes, no mesmo dia: a NF-e passou a levar o e-mail do destinatário no campo que a Focus lê). 11/11/2026 (com card de frete escolhido, o rascunho só nasce com os Correios se o card for dos Correios; a categoria de frete vale só sem card. Antes, no mesmo dia: **Observação para a nota fiscal** do pedido nas Informações Complementares da NF-e, com contagem até 5.000 e o botão **Incluir**; selos **Obs. para a NF** e **Obs. interna** na Fila e nas telas das notas). 09/11/2026 (transportadora dos Correios na nota é sempre o cadastro de Porto Alegre). 06/11/2026 (lançamento no contas a receber: a parcela conta por cobrança). 05/11/2026 (a condição de pagamento não vai mais escrita na NFS-e). 04/11/2026 (Histórico em duas abas, NF-e e NFS-e; NFS-e com busca própria, mais nova primeiro e começando em Produção; selo Boleto em processamento no banco)
> **Caminho no menu:** Financeiro → Notas fiscais (primeiro item da seção Financeiro do menu lateral)
> **Endereço:** `/notas-fiscais` (a nota aberta fica em `/notas-fiscais/[id]`)

## Para que serve

É a central de faturamento. Na aba **Fila Faturamento** ficam os pedidos que ainda precisam de nota e as notas que estão no meio do caminho (rascunho, processando ou com erro). Na aba **Histórico NF-e / NFS-e** ficam as notas que já viraram documento fiscal: autorizadas e canceladas.

Daqui se emite a NF-e de produto, se acompanha a autorização, se baixa o DANFE e o XML, se envia carta de correção, se cancela a nota e se lança a nota autorizada no contas a receber.

## Quem acessa

- Só vê a tela quem tem a permissão **Visualizar Painel Fiscal**. Sem ela, o item não abre.
- **Emitir NF-e (Produto)**: mostra o botão **Emitir NF-e (produto)** na fila, o **Emitir NF-e** dentro da nota e o **Enviar para Focus** no menu da nota. Sem essa permissão a pessoa consegue abrir e conferir a nota, mas não transmite.
- **Emitir NFS-e (Serviço)**: mostra o botão **NFS-e** na fila, só nos pedidos da **BIRÔ IDEAL** e da **INGRESSO IDEAL** (Ideal Gráfica), e permite criar o rascunho, emitir e consultar a nota de serviço. O servidor confere a mesma permissão em cada passo.
- **Cancelar Nota Fiscal**: mostra **Cancelar NF-e** no menu da NF-e autorizada. O item **Cancelar NFS-e** também aparece, mas apagado: a NFS-e ainda não se cancela pelo Vibe.
- **Liberar para Nota Fiscal**: na tela **Pedidos**, mostra a ação que desfaz a marca **faturado fora do Vibe**; na fila, mostra o botão **FATURAR PF**, que marca. O servidor confere a mesma permissão nos dois.
- **Emitir Carta de Correção**: mostra **Carta de Correção** no menu da nota autorizada. O servidor confere a mesma permissão antes de enviar.
- Hoje os perfis **Administrador** e **Financeiro** têm todas essas permissões, e o **Super Administrador** pode tudo. O perfil **Designer** só visualiza a tela.
- Nota avulsa, segunda nota do pedido e descarte de rascunho não pedem permissão própria: aparecem para quem vê a tela. Transmitir a nota criada continua exigindo **Emitir NF-e (Produto)**.
- Abrir DANFE e XML exige apenas estar logado e enxergar a nota.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia. A tabela segue esta ordem: a lista (`/notas-fiscais`), as janelas que ela abre e, por fim, a nota aberta (`/notas-fiscais/[id]`).

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Nova nota avulsa** | Cabeçalho da tela, à direita | Abre a janela **Nova nota avulsa**, para criar uma NF-e que não nasce de pedido. |
| **Fila Faturamento (N)** (aba) | Abas do topo, 1ª | Mostra os pedidos a faturar e a seção **Notas em processo**. O número conta só os pedidos. |
| **Histórico NF-e / NFS-e** (aba) | Abas do topo, 2ª | Mostra as abas **NF-e (Produtos)** e **NFS-e (Serviços)**. As duas listas se atualizam sozinhas ao abrir a aba, ao voltar para a janela do navegador e quando a janela da NFS-e conclui ou fecha; não precisa de F5. |
| **Buscar fila por Ref, ID Cliente ou Nome...** | Aba Fila, filtros | Busca na lista de pedidos por número, código ou nome do cliente, sócio pagador e vendedor. |
| **NF-e (Produtos)** / **NFS-e (Serviços)** (abas) | Topo do Histórico | Trocam entre a lista de notas de produto e a de serviço. Abre em **NF-e (Produtos)**. A aba escolhida fica no endereço da página (`hist=nfse`), então o link copiado abre direto nela. |
| **Todas as Empresas Emitentes** | Filtros da Fila e dos dois Históricos | Filtra por **INGRESSO IDEAL**, **BIRÔ IDEAL** ou **E3 BRINDES**. |
| **Todos os status do pedido (N)** | Aba Fila, filtros | Filtra a lista de pedidos pelo status do pedido; cada opção mostra quantos pedidos tem. |
| **Só faturados (N)** — as cobranças do Financeiro | Aba Fila, caixa de marcar abaixo dos filtros | Deixa só os pedidos com cobrança do tipo **Faturado**. |
| **Mostrar também pedidos com NFS-e emitida** — inclui pedidos que ainda podem ter NF-e a emitir | Aba Fila, caixa de marcar ao lado de **Só faturados** | Traz de volta os pedidos que saíram da fila por já terem NFS-e autorizada. Desmarcada por padrão. Quando há pedidos escondidos, mostra **(+M com NFS-e emitida)**. |
| Número do pedido (**#N**, dica "Abrir a proposta") | Aba Fila, coluna **Pedido** | Abre a proposta do pedido. |
| Nome do cliente (dica "Abrir o cadastro do cliente") | Aba Fila, coluna **Cliente / Destinatário** | Abre o cadastro do cliente em edição. |
| Selo **Remessa necessária** (vermelho) ou **Conferir remessa** (âmbar) | Aba Fila, abaixo do nome do cliente; só em pedido com entrega em endereço diferente do da NF-e | Não abre nada: é um aviso. Passe o mouse para ver a frase e os dois endereços (o de entrega e o da NF-e) |
| Selo **Obs. para a NF** (roxo) | Aba Fila, abaixo do nome do cliente, e no topo da tela da NF-e e da janela **NFS-e · Pedido**; só em pedido com **Observação para a nota fiscal** | Passe o mouse para ler o texto; clique para abrir o texto embaixo do selo (clique de novo para fechar). É o texto que vai nas Informações Complementares. |
| Selo **Obs. interna** (âmbar, com cadeado) | Mesmos lugares; só em pedido com texto em **10. Observações e Condições** | Passe o mouse ou clique para ler o bloco 10 sem abrir a proposta. Esse texto é interno e não vai para a nota. |
| **Incluir nas Informações Complementares** | Tela da NF-e, bloco **Informações adicionais**, quando a observação do pedido não está no texto | Põe a observação do pedido no fim do texto, em linha própria, sem apagar o que já está. Só muda a tela: grave com **Salvar e sair** ou siga para **Emitir NF-e**, que salva antes de emitir. |
| **Incluir a frase da entrada** / **Atualizar a frase da entrada** | Tela da NF-e, bloco **Informações adicionais**, só em pedido com Faturado com entrada, quando a frase não está no texto ou está diferente das parcelas ou do pagamento | Põe a frase no fim do texto, ou troca só a frase antiga pela atual. O resto do texto não muda. |
| **Copiar para as Informações Complementares** | Tela da NF-e, bloco **Informações adicionais**, abaixo de **Observações Internas (NÃO saem na nota)**, quando alguém escreveu ali | Copia o texto para o campo que sai na nota, sem apagar o que já está lá. |
| **Marcar como entregue** | Aba Fila, coluna **Ação**, botão branco com contorno, abaixo de **Emitir NFS-e (serviço)**; só administrador (marca de administrador no cadastro do usuário) | Aparece em pedido Liberado (LIBERADO, ou APROVADO sem produção, OS nem nota emitida) e em pedido que foi só à Fila de Faturamento, sem produção (status REVISAO ATENDENTE). Abre a janela **Marcar como entregue?**; ao confirmar, o status vira ENTREGUE e a data de entrega gravada é a de hoje. O pedido continua na fila. Não há desmarcar. |
| **Remessa** (dica "Gerar nota de remessa antes da venda") | Aba Fila, coluna **Ação**, botão pequeno, cinza, com contorno, embaixo dos outros; só com a permissão **Emitir NF-e (Produto)**. No menu **Ações** do pedido na tela **Pedidos** o mesmo item se chama **Gerar nota de remessa (antes da venda)** | Cria (ou reabre) o rascunho da nota de remessa do pedido que ainda não tem nota de venda autorizada e abre a nota. Na Fila, antes de criar, pergunta "Gerar a nota de REMESSA do pedido #N?" e lembra que ela não é a nota de venda, que ainda precisa ser emitida. Não transmite nada. Enquanto cria mostra "Gerando...". |
| **FATURAR PF** (dica "Marcar como faturado: nota já emitida fora do Vibe. Não emite nota.") | Aba Fila, coluna **Ação**, botão pequeno e cinza, ao lado do **Remessa**, embaixo dos outros; só com a permissão **Liberar para Nota Fiscal** | Para o pedido cuja nota já foi emitida fora do Vibe. Abre a janela **Marcar como faturado: nota já emitida fora do Vibe**, que pede o **Número da nota \*** e uma **Observação (opcional)**. Tira o pedido da fila. Não emite nota. |
| **Emitir NF-e (produto)** | Aba Fila, coluna **Ação**, botão azul forte, o primeiro | Confere o pedido e abre (ou cria) o rascunho da NF-e. Não transmite nada. |
| **Emitir NFS-e (serviço)** | Aba Fila, coluna **Ação**, botão roxo, abaixo de **Emitir NF-e (produto)**; só em pedido da **BIRÔ IDEAL** e da **IDEAL GRÁFICA** | Abre a janela da NFS-e. Com nota de serviço autorizada ou em análise, o botão fica roxo de contorno e mostra **NFS-e nº N** ou **NFS-e em análise**. Veja [NFS-e](notas-fiscais-nfse.md). |
| Etiquetas **Tipo de cobrança** e **Status do pedido** | Aba Fila, colunas de mesmo nome | Só informam. Cobrança: **PIX** verde, **Cartão** e **Cartão parcelado** azul, **Faturado** âmbar, **Crédito** roxo, **Boleto** cinza. Status: em produção (e aprovado, novo, aguardando) azul, revisão laranja, expedição e a retirar roxo, em trânsito azul-claro, entregue verde. |
| **Notas em processo (N)** | Aba Fila, abaixo da lista de pedidos | Seção com as notas que ainda não são documento fiscal. |
| Ícone de arquivo com seta (dica "Baixar DANFE - ...") | Linha da nota, coluna **Ações** | Abre a DANFE **da própria nota da linha**, autorizada ou cancelada. Não oferece as outras notas do pedido: cada uma tem a sua linha. |
| **Acoes** (na versão de celular, **Ações**) | Linha da nota, coluna **Ações** | Abre o menu da nota. Os itens mudam com o status. |
| **Editar** | Menu da nota Pendente | Abre a nota para edição. |
| **DANFE Preview** | Menu da nota Pendente ou Pronta para Envio; cabeçalho da nota aberta | Gera uma prévia da DANFE em outra aba, sem validade fiscal. |
| **Editar última hora** | Menu da nota Pronta para Envio | Devolve a nota a rascunho e abre para edição. |
| **Enviar para Focus** | Menu da nota Pronta para Envio | Abre a confirmação **Emitir NF-e**. |
| **Consultar status** | Menu da nota Processando; janela de emissão | Consulta a situação da nota. Não emite. |
| **Visualizar detalhes** | Menu da nota Processando, Autorizada, Cancelada ou Denegada | Abre a nota, só para leitura. |
| **Ver detalhes** | Menu da nota Rejeitada ou com erro de envio | Abre a nota para ler o motivo. |
| **Corrigir rascunho** | Menu da nota Rejeitada ou com erro de envio | Devolve a nota a Pendente, limpa o erro e abre para edição. |
| **Reenviar NF-e** | Menu da nota Rejeitada ou com erro de envio | Prepara a nota de novo e abre a confirmação **Emitir NF-e**. |
| **Atualizar status** | Menu da nota Rejeitada ou com erro de envio | Consulta a situação da nota. Não emite. |
| **Gerar outra nota de venda (faturamento parcial)** | Menu da nota de venda Autorizada em produção | Pede confirmação e abre o rascunho de uma segunda nota de venda do pedido. |
| **Gerar nota de remessa** | Menu da nota de venda Autorizada em produção | Pede confirmação e abre o rascunho da nota de remessa do pedido. |
| **Abrir DANFE (PDF)** | Menu da nota Autorizada | Abre a DANFE desta nota em outra aba. O botão de baixar do visualizador salva com o nome "NF-e-N-Pedido-P.pdf"; o link da aba vale 60 minutos. |
| **Copiar Link (PDF)** | Menu da nota Autorizada; menu da NFS-e | Copia um link do PDF que vale por 7 dias. |
| **Baixar XML** | Menu da nota Autorizada; janela de emissão | Baixa o XML da nota. |
| **Copiar Link (XML)** | Menu da nota Autorizada; menu da NFS-e | Copia um link do XML que vale por 7 dias. |
| **Lançar no Contas a Receber** | Menu da nota Autorizada de venda faturada ainda não lançada | Abre a janela **Preparar Cobrança** com as parcelas da nota. |
| **Revisar para gerar boletos** | Menu da nota Autorizada que já tem títulos | Abre a janela **Revisar para Geração Bancária**. |
| **Ver contas a receber** | Menu da nota Autorizada que já tem títulos | Abre a Carteira com a busca pela referência da nota. |
| **Cancelar NF-e** | Menu da nota Autorizada, nas 168 horas (7 dias) seguintes à autorização | Abre a janela **Cancelar NF-e**. |
| **Cancelar NF-e (fora do prazo)** | Menu da nota Autorizada, depois de 168 horas da autorização ou sem data de autorização | Abre a janela **Cancelamento indisponível**, que explica o motivo e orienta procurar a contabilidade. Não envia nada à SEFAZ. |
| **Baixar carta de correção (PDF)** | Menu da nota Autorizada ou Cancelada que tem carta registrada pela SEFAZ | Baixa um PDF da carta, gerado pelo Vibe a partir do XML: emitente, destinatário, número e série, chave, sequência, data e protocolo da carta, o texto da correção e as condições de uso. Com mais de uma carta, aparece uma linha por carta: **Baixar carta de correção nº 1 (PDF)**, **nº 2**... Nome `Carta-de-Correcao-<sequência>-NF-e-<número>-Pedido-<pedido>.pdf`. |
| **Baixar carta de correção (XML)** | Mesmo lugar | Baixa o XML da carta registrado na SEFAZ, que é o documento com valor fiscal. Uma linha por carta, como o PDF. |
| **Carta de Correção** | Menu da nota Autorizada, para quem tem a permissão **Emitir Carta de Correção** | Abre a janela **Carta de Correção (CCe)**. |
| **Abrir XML** | Menu da nota Cancelada ou Denegada; menu da NFS-e | Abre o XML da nota. |
| **Descartar rascunho** | Menu da nota que nunca foi transmitida | Pede confirmação e apaga o rascunho. |
| **Copiar chave de acesso** | Menu da NF-e e da NFS-e Autorizada ou Cancelada | Copia só os números da chave: 44 dígitos na NF-e, 50 na NFS-e Nacional. Aparece **Chave copiada**. |
| **Baixar comprovante de cancelamento (PDF)** | Menu da NF-e Cancelada | Baixa um PDF para mandar ao cliente, gerado pelo Vibe a partir do XML do evento: emitente, destinatário, número e série, chave de acesso, data e protocolo de autorização, data e protocolo do cancelamento, código 135 e justificativa. Nome `Cancelamento-NF-e-<número>-Pedido-<pedido>.pdf`. |
| **Baixar comprovante de cancelamento (XML)** | Menu da NF-e Cancelada | Baixa o XML do evento de cancelamento registrado na SEFAZ (com o protocolo), que é o documento com valor fiscal. Nome `Cancelamento-NF-e-<número>-Pedido-<pedido>.xml`. |
| **Copiar Ref** | Último item do menu de toda nota | Copia a referência da nota. |
| **Buscar por Nº Nota, Ref, ID ou Nome...** | Histórico NF-e, filtros | Busca nas notas autorizadas e canceladas. |
| **Todos os Status** | Histórico NF-e (Autorizada, Cancelada) e Histórico NFS-e (Pendente, Pronta para envio, Processando, Autorizada, Erro de Envio, Rejeitada, Cancelada, Em análise) | Filtra pelo status da nota. |
| **Ambiente** | Aba NFS-e, filtros | Filtra as notas de serviço por **Produção** ou **Homologação**, ou **Ambiente: Todos**. Começa em **Produção**. |
| Selo **HOMOLOGAÇÃO** / **PRODUÇÃO** | Histórico NFS-e, coluna **Ambiente** | Diz em que ambiente a nota de serviço foi emitida. Homologação é nota de teste, sem valor fiscal. |
| **Nº, Ref, Pedido ou Cliente...** (busca) | Aba NFS-e, filtros | Busca só nas notas de serviço, pelo número da nota, pela referência (ex.: NFS-24623-001), pelo número do pedido, pelo nome ou pelo ID do cliente. Não diferencia maiúsculas nem acentos. A lista vem da nota emitida mais nova para a mais antiga; nota ainda sem emissão entra pela data em que foi criada. |
| **Cancelar NFS-e** | Menu da NFS-e Autorizada | Aparece apagado e não faz nada. Parando o mouse sobre ele, a dica explica: o cancelamento de NFS-e ainda não está disponível no Vibe. |
| **Abrir PDF** | Menu da NFS-e | Abre o PDF da nota de serviço em outra aba. O botão de baixar do visualizador salva com o nome "NFS-e-N-Pedido-P.pdf"; o link da aba vale 60 minutos. |
| **Lançar no Contas a Receber** | Menu da NFS-e autorizada de produção com cobrança faturada em aberto | Abre a janela **Preparar Cobrança** com a cobrança faturada do pedido, já preenchida com a condição de pagamento do pedido: a **Condição de Pagamento** escolhida no pedido e as parcelas com o vencimento e o valor gravados na cobrança (por exemplo 1 parcela em 24/11/2026 de R$ 748,80). Tudo continua editável; confira antes de **Confirmar Lançamento**. Com mais de uma cobrança faturada em aberto, ou sem vencimento gravado, a janela abre vazia, como antes. Em parcela única o boleto usa a referência da NFS-e (ex.: NFS-23733-001) e o número da NFS-e vai como número da NF; com 2 ou mais parcelas a referência é P + parcela + total + pedido. Se o pedido também tem NF-e autorizada, vale a NF-e. |
| **Revisar para gerar boletos** / **Ver contas a receber** | Menu da NFS-e com título já lançado | Abre a revisão dos boletos do pedido / abre o Contas a Receber filtrado pelo número do pedido. |
| **Abrir para corrigir** | Janela **A nota não pode ser aberta ainda**, em cada pendência | Leva à tela onde o dado se corrige. Pendência de cadastro abre a **edição** do cadastro certo: o do pagador (quando o aviso diz que não é o cliente do pedido) ou o dono do endereço, já com o campo pendente destacado. Pendência do pedido abre a proposta. |
| **Voltar à Notas fiscais e reconferir #N** | Faixa amarela no topo da edição do cadastro aberta pelo **Abrir para corrigir** | Volta para esta tela e refaz a conferência do pedido, sem recomeçar. Depois de salvar, a faixa fica verde e a edição não pula para a ficha do cadastro. |
| **Reconferir** / **Fechar** | Janela **A nota não pode ser aberta ainda**, rodapé | Repete a conferência do pedido, ou fecha a janela. |
| **Emitir NF-e** / **Cancelar** | Janela **Emitir NF-e** | Transmite a nota, ou fecha sem transmitir. Durante a conferência o botão mostra "Conferindo...". |
| **Abrir DANFE** | Janela de emissão, com a nota autorizada | Abre a DANFE em outra aba, sem fechar a janela. |
| **Abrir a nota** | Janela de emissão, quando há erro (só na lista) | Leva à nota para corrigir. Não muda o status. |
| **Fechar** | Janela de emissão, depois do resultado | Fecha a janela. |
| **Buscar** | Janela **Nova nota avulsa**, ao lado do campo **Destinatário** | Procura o cadastro por código, nome, fantasia ou CNPJ. |
| **Criar rascunho** / **Cancelar** | Janela **Nova nota avulsa**, rodapé | Cria a nota avulsa e abre para edição, ou fecha. |
| **Gerar outra nota de venda** / **Cancelar** | Janela "Gerar OUTRA nota de venda do pedido #N?" | Cria o rascunho da segunda nota de venda, ou fecha. |
| **Gerar nota de remessa** / **Cancelar** | Janela "Gerar nota de REMESSA do pedido #N?" | Cria o rascunho da remessa, ou fecha. |
| **Descartar rascunho** / **Cancelar** | Janela "Descartar o rascunho ...?" | Apaga o rascunho, ou fecha sem apagar. |
| **Enviar CCe** / **Cancelar** | Janela **Carta de Correção (CCe)** | Envia a carta de correção, ou fecha. |
| **Confirmar** / **Cancelar** | Janela **Cancelar NF-e** | **Confirmar** pede o cancelamento à SEFAZ (a nota só vira Cancelada se a SEFAZ confirmar); **Cancelar** só fecha a janela. |
| **Entendi** | Janela **Cancelamento indisponível** | Fecha a janela. |
| **Confirmar Lançamento** / **Cancelar** | Janela **Preparar Cobrança** | Cria os títulos no contas a receber e abre a Carteira, ou fecha. |
| **Depósito em conta** | Janela **Preparar Cobrança**, em cada parcela | Marca a parcela para ser lançada como depósito, sem boleto. |
| **Registrar boleto** | Janela **Revisar para Geração Bancária**, em cada parcela | Registra o boleto da parcela no banco. |
| **Registrar todos os boletos desta proposta** | Janela **Revisar para Geração Bancária** | Registra no banco todos os boletos elegíveis. |
| **Salvar Alterações** / **Cancelar** | Janela **Revisar para Geração Bancária**, rodapé | Grava os ajustes das parcelas, ou fecha. |
| **Voltar** | Cabeçalho da nota aberta | Volta para a lista, sem gravar. |
| **Emitir NF-e** | Cabeçalho da nota | Salva, valida, prepara a nota e abre a confirmação de emissão. Fica desabilitado enquanto houver pendência que impede. |
| **Só concluir rascunho** | Cabeçalho da nota | Salva, valida e, depois de **Confirmar Conclusão**, deixa a nota Pronta para Envio e volta para a lista. Não transmite. |
| **Salvar e sair** | Cabeçalho da nota | Grava o rascunho. A tela continua na nota. |
| **Reconferir** | Painel de pendências, no topo da nota | Recarrega a nota e o cadastro do cliente e refaz a conferência. |
| **Abrir em ...** (nome do bloco) | Painel de pendências, em cada linha | Abre o bloco e leva o cursor ao campo. |
| **Abrir cadastro** | Painel de pendências, em cada linha | Abre o cadastro do cliente em outra aba. |
| **Resumo**, **Emitente**, **Destinatário**, **Itens**, **Transporte/Frete**, **Pagamentos**, **Totais**, **Informações adicionais**, **Validação**, **Documentos/Preview** | Lateral **Conferência da nota** e cabeçalho de cada bloco | Na lateral, abre o bloco e rola até ele. No cabeçalho do bloco, abre ou recolhe. |
| **Natureza da operação** (lista "Selecionar natureza...") | Bloco Resumo | Define a natureza, o CFOP e a situação tributária de todos os itens. |
| **Empresa Emitente** | Bloco Emitente | Troca a empresa que emite a nota. |
| **Voltar ao cadastro** | Bloco Destinatário, abaixo de cada campo "só nesta nota" preenchido | Limpa o campo; a nota volta a usar o cadastro. |
| **Usar endereço de entrega diferente** | Bloco Destinatário, caixa de marcar | Mostra os endereços do cliente para escolher o de entrega. |
| **Informar novo endereço** | Bloco Destinatário, último cartão de endereço | Abre os campos para digitar um endereço de entrega. |
| **Salvar no cadastro do endereço** / **Desfazer** | Bloco Destinatário, só em nota de remessa | Grava nome e CPF do recebedor no cadastro do endereço, ou desfaz o que foi digitado. |
| **Adicionar Item Fiscal** / **Fechar Formulário** | Bloco Itens, à direita do título | Abre ou fecha o formulário **Adicionar Novo Item Fiscal**. |
| **CST** | Bloco Itens, coluna **Ações** de cada item | Abre a **Situação tributária** do item. Um ponto âmbar indica valor diferente do padrão da natureza. |
| **Salvar \*** (vira **Salvo** quando não há mudança) | Bloco Itens, coluna **Ações** | Grava a linha alterada. |
| **Excluir** | Bloco Itens, coluna **Ações** | Pede confirmação e remove o item. |
| **Adicionar Item** | Formulário **Adicionar Novo Item Fiscal** | Inclui o item na nota. |
| **Aplicar esta condição** | Bloco Pagamentos, abaixo de **Condição de pagamento** | Devolve quantidade, dias e intervalo aos valores da condição escolhida. |
| **Parcela única com vencimento específico** | Bloco Pagamentos, caixa de marcar | Gera uma parcela só, no vencimento escolhido. |
| **Arredondar valores das parcelas** | Bloco Pagamentos, caixa de marcar | Arredonda as parcelas e ajusta a diferença na última. |
| **Gerar Parcelas Fiscais** | Bloco Pagamentos, gerador | Cria as parcelas da nota, substituindo as que existirem. |
| **Refazer parcelas** / **Fechar sem refazer** | Bloco Pagamentos, ao lado do título **Parcelas que vão na nota (saem na DANFE)** | Abre o gerador numa nota que já tem parcelas, ou fecha sem mudar nada. Sem parcelas, o gerador já vem aberto. |
| **Entrada** | Bloco Pagamentos, gerador, caixa de marcar | Liga a entrada à vista: **Forma da entrada** (PIX, dinheiro, cartão ou outros; boleto não), **Valor da entrada** e **Data da entrada**. Ligada, o resto sai no quadro **Restante**, sempre em boleto, e o select **Forma de Pagamento** some. |
| **Forma de Pagamento** da linha | Tabela de parcelas, bloco Pagamentos | Com mais de uma parcela, troca a forma só daquela parcela. Com uma parcela só, trocar para outra forma refaz a parcela como pagamento à vista, depois de confirmar. |
| **Usar datas e valores dos títulos** / **Descartar sugestão** | Bloco Pagamentos, aviso de títulos já lançados | Copia datas e valores dos títulos para as parcelas, ou volta ao que estava gravado. |
| **Visualizar arquivo técnico da nota (JSON)** | Bloco Documentos/Preview | Mostra os dados técnicos que serão enviados. |
| **Continuar e Invalidar** / **Cancelar** | Janela **Invalidação de Pagamentos** | Apaga as parcelas e segue com a alteração, ou desiste. |
| **Confirmar Conclusão** / **Cancelar** | Janela **Concluir Rascunho Fiscal** | Deixa a nota Pronta para Envio, ou fecha. |
| **Visualizar Pendências** | Janela **Inconsistências Fiscais Identificadas** | Leva ao bloco Validação. |
| **Reconferir mesmo assim** / **Voltar e salvar antes** | Janela **Reconferir descarta o que não foi salvo** | Recarrega e perde o que não foi salvo, ou volta. |
| **Confirmar** / **Cancelar** | Janelas **Confirmar Remoção**, **Remover Item e Invalidar Pagamentos** e **Alterar Forma de Pagamento** | Confirma a ação, ou fecha. |

## Passo a passo

### Entender a Fila Faturamento

1. Abra **Financeiro → Notas fiscais**. A tela já abre na aba **Fila Faturamento**, com a quantidade de pedidos entre parênteses.
2. A primeira lista é a dos **pedidos** que esperam nota. Cada linha mostra **Pedido** (clique no número para abrir a proposta), **Cliente / Destinatário** (clique para abrir o cadastro; quando quem paga é outro cadastro, aparece **Sócio pagador**), **Em produção desde**, **Empresa Emitente**, **Valor Total**, **Tipo de cobrança** e **Status do pedido**. Abaixo do nome do cliente pode aparecer o selo **Remessa necessária** ou **Conferir remessa**: o pedido é entregue em endereço diferente do que vai na NF-e. Ali também aparecem o selo roxo **Obs. para a NF** (o pedido tem texto que vai impresso na nota) e o selo âmbar **Obs. interna** (o pedido tem texto no bloco 10, que não vai para a nota); passe o mouse ou clique no selo para ler o texto. Pedido de **retrabalho** (criado como Retrabalho pelo Duplicar proposta, ou com cobrança E-Retrabalho não cancelada) aparece com contorno vermelho, o número do pedido em vermelho e o selo **Retrabalho de #<original>** (o pedido de onde ele nasceu; só **Retrabalho** quando não há original gravado), na tabela e no cartão do celular. E-Amostra e E-Permuta não ganham o destaque. O destaque não muda a ordem nem as ações da fila.
3. A lista vem **ordenada pela previsão de entrega** (a segunda linha de **Em produção desde**): primeiro os atrasados e os de hoje (horário de Brasília), com o mais atrasado no topo; depois os de data futura, do mais próximo ao mais distante; no fim, os que ainda não têm previsão, como os pedidos em REVISAO ATENDENTE. A ordem é refeita a cada abertura: quando a produção define a data de um pedido, ele sobe sozinho. Pedidos com a mesma data ficam na ordem do número, do mais novo para o mais antigo. Os filtros continuam valendo e não mudam a ordem.
4. Use os filtros do topo: a busca **Buscar fila por Ref, ID Cliente ou Nome...** (também acha por sócio pagador e por vendedor), **Todas as Empresas Emitentes**, **Todos os status do pedido** e a caixa **Só faturados**, que deixa só os pedidos com cobrança do tipo faturado. A caixa **Mostrar também pedidos com NFS-e emitida** traz de volta os pedidos que já têm nota de serviço autorizada.
5. Abaixo vem a seção **Notas em processo**. Ela lista toda nota que ainda não é documento fiscal: pendente, pronta para envio, processando ou com erro. Os filtros do topo não escondem nada desta seção, de propósito.

O status do pedido é só informação: ele não impede nem libera a emissão. Por isso o pedido que o administrador marca como entregue pela lista de Pedidos ([Pedidos](pedidos.md)) continua na fila enquanto esperar nota, com o status Entregue.

#### O que põe e o que tira um pedido da fila

Entra na fila o pedido que foi **liberado para produção**. Não existe uma liberação separada para nota: a liberação para produção já coloca o pedido na fila.

Entra também:

- o pedido que um administrador enviou por **Enviar para Fila de Faturamento** (lista de Pedidos ou tela da proposta): ele fica na fila em REVISAO ATENDENTE ou Liberado, sem passar pela Produção nem pela Expedição, e a coluna **Em produção desde** fica vazia;
- o pedido ainda em AGUARDANDO (antes do pagamento) liberado por **Liberar nota antecipada (Fila de Faturamento)** na lista de Pedidos (veja **Nota antecipada** abaixo). Enquanto não for liberado assim, o pedido em AGUARDANDO não está na fila — e as ações da fila, inclusive o **FATURAR PF**, não alcançam ele.

Sai da lista de pedidos quando:

- o pedido ganha uma nota de venda que já saiu do rascunho (pronta para envio, processando, autorizada ou com erro). A nota passa a aparecer em **Notas em processo** ou no **Histórico**;
- o pedido foi marcado pelo **FATURAR PF** (faturado fora do Vibe);
- o cliente do pedido está com o interruptor **Nota** desligado no cadastro;
- o pedido foi encerrado como teste;
- a **NFS-e** do pedido foi **autorizada**. Este é o único caso que dá para pedir de volta: marque **Mostrar também pedidos com NFS-e emitida**.

O número da aba **Fila Faturamento (N)**, o de **Só faturados** e os do filtro de status contam só o que está na tela. Quando há pedidos escondidos por NFS-e emitida, aparece **(+M com NFS-e emitida)** ao lado do número da aba e da caixa.

NFS-e em rascunho, em análise ou com erro não tira o pedido da fila: ainda há o que fazer nele. Se o Vibe não conseguir ler as notas de serviço, nenhum pedido é escondido.

Se o pedido com NFS-e emitida ainda precisa de **NF-e** (venda de produto), marque a caixa para ele voltar e use **Emitir NF-e (produto)** normalmente.

Volta para a lista quando a nota é **cancelada** ou **denegada**, quando o rascunho é **descartado** ou quando a marca **faturado fora do Vibe** é desfeita. Rascunho ainda pendente e nota de remessa não tiram o pedido da fila.

### Enviar para a Fila de Faturamento

É o caminho do pedido que só precisa da nota e depois é marcado como entregue, sem passar pela produção. Quem envia é o administrador, de dentro do pedido.

1. Abra o pedido e, no menu **Acoes**, clique em **Enviar para Fila de Faturamento**. O item aparece só para administrador, em pedido REVISAO ATENDENTE que ainda não está na fila nem na produção. Vale também em pedido **Liberado** (APROVADO ou LIBERADO no banco, o caso da cobrança confirmada que nunca passa por REVISAO ATENDENTE).
2. Confirme na janela **Enviar para Fila de Faturamento?** (o foco fica em **Cancelar**).
3. O pedido entra na fila e **não passa pela Produção nem pela Expedição**: não aparece em nenhum dos dois painéis e o status continua REVISAO ATENDENTE.
4. Emita a nota como em qualquer pedido da fila. Depois de enviado, o item some do menu e **Marcar como entregue** passa a aparecer.

O servidor recusa, dizendo o motivo, o pedido que já está na fila ou na produção, que tem OS, que tem NF-e ou NFS-e autorizada, ou que está marcado como faturado fora do Vibe. Nada muda em cobranças nem no boletim. Não existe "tirar da fila"; o nome de quem enviou e a data ficam registrados.

#### Nota antecipada (antes do pagamento)

Para o cliente que só paga mediante a nota. Quem tem **Liberar para Nota Fiscal** libera o pedido ainda em AGUARDANDO, e a NF-e sai pelo **Emitir NF-e (produto)** da fila, com o número do pedido. As travas de segunda nota já a enxergam.

1. Em **Pedidos**, no menu da linha, clique em **Liberar nota antecipada (Fila de Faturamento)** e confirme. O item aparece só em pedido AGUARDANDO, fora da fila e da produção, sem a marca **faturado fora do Vibe**.
2. O pedido entra na fila com o status AGUARDANDO. Status, produção e cobranças não mudam. Quem liberou e quando ficam na linha do tempo do pedido.
3. Clique em **Emitir NF-e (produto)**. A conferência é a mesma de sempre: não pede pagamento confirmado, mas pede cobrança registrada, endereço, itens com NCM, valor e empresa.
4. A nota leva o valor, o desconto e o frete da proposta **no momento do Emitir NF-e (produto)**. Mudar o pedido depois não muda a nota: ao salvar a proposta mudando total, desconto ou frete, a tela avisa com a janela **Este pedido já tem NF-e de venda** (veja [Proposta](proposta.md), **Salvar a proposta**).
5. Para desfazer, no mesmo menu: **Desfazer nota antecipada**. Só em AGUARDANDO e sem NF-e de venda (nem rascunho); o pedido sai da fila.

O servidor recusa pedido fora de AGUARDANDO, já na produção, marcado como faturado fora do Vibe ou com NF-e de venda autorizada ou em processamento. Depois do pagamento, a liberação para a produção segue manual, como sempre.

### Emitir a NF-e de um pedido

1. Na fila, clique em **Emitir NF-e (produto)** na linha do pedido.
2. O sistema confere os dados do pedido antes de abrir a nota. Se faltar algo, aparece **A nota não pode ser aberta ainda**, com cada pendência, o setor que corrige e o botão **Abrir para corrigir**. Em pendência de cadastro, o botão abre a edição do cadastro com o campo destacado: corrija, clique em **Salvar** e use **Voltar à Notas fiscais e reconferir #N**. A tela volta e reconfere o pedido sozinha. Em outras pendências, corrija na origem e clique em **Reconferir**. Quem não tem permissão de editar o cadastro (ou os dados fiscais de CNPJ) vê o campo travado e um aviso para pedir a quem tem.
3. Com tudo certo, abre o rascunho da nota. A referência segue o padrão `NFE-<pedido>-001`. Se o pedido já tinha um rascunho pendente, é ele que abre, e não um novo.
   - **Desconto geral da proposta:** o rascunho mostra o desconto só no total. No envio, o sistema reparte esse valor entre os itens, na proporção do valor de cada um, em centavos; a sobra vai no item de maior valor. Não há nada para preencher. Se uma nota com desconto foi recusada com **Total do Desconto difere do somatório dos itens** (rejeição 537), use **Reenviar NF-e** na lista de Notas Fiscais: o envio é montado de novo, já com o desconto nos itens.
4. No topo, o painel **Falta resolver N coisas antes de emitir** lista o que trava a emissão. Cada linha tem **Abrir em ...** (leva ao campo) ou **Abrir cadastro** (abre o cadastro do cliente em outra aba). Depois de corrigir o cadastro, clique em **Reconferir**.
5. Confira os blocos da nota, na ordem da lateral:
   - **Resumo**: empresa, a linha **Sairá em** (PRODUÇÃO ou HOMOLOGAÇÃO) e a **Natureza da operação**. A natureza define o CFOP e a situação tributária de todos os itens; a lista só oferece as naturezas compatíveis com a operação (dentro ou fora do estado). Quando o pedido é entregue em endereço diferente do da nota, uma faixa no alto do bloco avisa e mostra os dois endereços lado a lado.
   - **Emitente**: a **Empresa Emitente** vem do pedido e pode ser trocada aqui.
   - **Destinatário**: a nota sai no nome de quem paga o pedido, com o endereço principal do cadastro. Confira **Consumidor Final** e **Tipo de Contribuinte**. A Inscrição Estadual vem do cadastro e só se corrige lá. O telefone não aparece nesta tela: ele é levado do cadastro de quem paga direto para a nota (veja "Regras e bloqueios"). A mesma faixa de aviso da remessa aparece aqui.
   - **Itens**: descrição, unidade, quantidade, valores, NCM e peso. O CFOP não se digita. O botão **CST** abre a situação tributária do item. **Adicionar Item Fiscal** inclui um item; **Salvar \*** grava a linha alterada; **Excluir** remove.
   - **Transporte/Frete**: **Modalidade do Frete**, transportadora, valor do frete, volumes e pesos. Em pedido dos Correios a transportadora já vem preenchida com **EMPRESA BRASILEIRA DE CORREIOS E TELEGRAFOS (34028316002661) - Porto Alegre - RS** (veja "Regras e bloqueios").
   - **Pagamentos**: **Forma de Pagamento** e parcelas (veja a tarefa seguinte).
   - **Informações adicionais**: **Informações Complementares (Impresso na DANFE)**, que já nasce com o número do pedido ("Pedido N") e, se o pedido tiver **Observação para a nota fiscal**, com ela na linha de baixo. Revise o texto antes de emitir. Embaixo do campo, a contagem mostra quantos caracteres vão no XML (com o endereço de entrega, quando há) e fica vermelha acima de 5.000, o limite da NF-e. Se a observação do pedido não estiver no texto (rascunho criado antes de ela ser escrita, ou apagada), aparece o quadro roxo com o texto e o botão **Incluir nas Informações Complementares**. **Observações Internas (NÃO saem na nota)** são só para a equipe: o cliente não vê. Se houver texto ali, aparece um aviso com o botão **Copiar para as Informações Complementares**, e ao concluir ou emitir a janela **Este texto não vai sair na nota** pergunta antes: **Voltar e corrigir** ou **Continuar sem ele na nota**.
6. Se quiser ver como a nota vai ficar, clique em **DANFE Preview**, no cabeçalho. A prévia não tem validade fiscal.
7. Clique em **Emitir NF-e**. O sistema salva, confere as parcelas, valida e abre a confirmação **Emitir NF-e**. Leia o aviso (**Esta ação não pode ser desfeita**) e o quadro **Pagamento que vai na nota**: cada forma, à vista ou a prazo, as duplicatas e a fatura, lidos da nota pronta para envio. Se o pagamento não for o combinado, clique em **Cancelar** e corrija no bloco Pagamentos; se estiver certo, confirme em **Emitir NF-e**.
8. Acompanhe na própria janela: **Enviando nota para Focus...**, **Nota enviada. Aguardando processamento da Focus...** e **Consultando autorização e documentos fiscais...**. Enquanto aparecer **Não feche esta tela...**, espere.
9. Com **NF-e autorizada com sucesso.**, o DANFE abre sozinho em outra aba. Use **Abrir DANFE** e **Baixar XML** se precisar e depois **Fechar**: a tela volta para a fila.

Outros botões do cabeçalho da nota:

- **Só concluir rascunho**: valida e deixa a nota **Pronta para Envio**, sem transmitir. Depois, no menu da nota em **Notas em processo**, use **Enviar para Focus**.
- **Salvar e sair**: grava o rascunho como está. Apesar do nome, a tela continua na nota.
- **Voltar**: volta para a lista sem gravar.

#### Gerar outra nota do mesmo pedido

No menu de uma nota de venda autorizada em produção:

- **Gerar outra nota de venda (faturamento parcial)**: cria uma segunda nota de venda do pedido, com número próprio.
- **Gerar nota de remessa**: cria a nota que acompanha a mercadoria, no nome de quem recebe e no endereço de entrega, sem cobrança. Ela não substitui a nota de venda.

Nos dois casos a confirmação lista as notas autorizadas que o pedido já tem. Nada é transmitido na hora: abre um rascunho para conferir e emitir.

#### Nota de remessa antes da venda

Para a mercadoria viajar com nota antes da venda (por exemplo: quem compra está em SP, quem recebe está no RJ, e a cobrança faturada ainda vai vencer).

1. Na **Fila Faturamento**, na linha do pedido, clique no botão pequeno **Remessa** (dica "Gerar nota de remessa antes da venda"). O mesmo item está no menu **Ações** do pedido na tela **Pedidos**, com o nome **Gerar nota de remessa (antes da venda)**. A tela pergunta antes de criar: esta não é a nota de venda, e a venda ainda precisa ser emitida.
2. Abre o rascunho da remessa: no nome de **quem recebe**, no **endereço de entrega** do pedido, com natureza 5949 (mesmo estado) ou 6949 (outro estado), situação 400, PIS/COFINS 99 e uma linha só de pagamento, **99 - Outros**, no total da nota. Itens, quantidades e valores, **desconto geral**, transportadora, volumes e peso vêm do pedido; o frete não vai. Exemplo: produtos R$ 5.410,00, desconto R$ 910,00, total e pagamento R$ 4.500,00.
3. Confira e emita como qualquer nota.
4. O pedido **continua na Fila**. Quando a venda for faturada, use o **Emitir NF-e (produto)** normalmente: a nota de venda sai para quem compra. Na conferência do **Emitir NF-e (produto)** aparece **Este pedido tem nota de remessa: ...**.
5. Ao preparar a venda para envio (**Emitir NF-e** ou **Só concluir rascunho**), o Vibe acrescenta nas **Informações adicionais** da venda: "Mercadoria remetida pela NF-e de remessa nº X, chave Y." Ele não repete a frase se ela já estiver lá.

Se já houver rascunho de remessa antes da venda, o botão reabre esse rascunho em vez de criar outro.

### Emitir a NFS-e (nota de serviço)

A nota de serviço sai pelo botão **NFS-e** da aba **Fila Faturamento**, só em pedido da **BIRÔ IDEAL** e da **INGRESSO IDEAL** (Ideal Gráfica), e tem ficha própria: o passo a passo, as regras e os erros da janela **Gerar NFS-e** estão em [Notas fiscais: NFS-e (nota de serviço)](notas-fiscais-nfse.md).

### Criar uma nota avulsa

1. Clique em **Nova nota avulsa**, no cabeçalho da tela.
2. Escolha a **Empresa emitente**, busque o **Destinatário** por código, nome, fantasia ou CNPJ e confira os **Dados fiscais do destinatário**.
3. Clique em **Criar rascunho**. A nota nasce sem itens e sem cobrança: lance os itens, a natureza e o transporte na própria nota. Nas listas ela aparece como **Avulsa**.

### Conferir parcelas e duplicatas

1. No bloco **Pagamentos**, a tabela **Parcelas que vão na nota (saem na DANFE)** é o que a nota declara. Estas datas saem na nota; os boletos do Contas a Receber são gerados no **Registro de recebíveis**. Com parcelas na nota, o gerador fica fechado: só clique em **Refazer parcelas** se quiser trocar o conjunto.
2. Sem parcelas (ou depois de **Refazer parcelas**), o gerador abre. Sem entrada, escolha a **Forma de Pagamento**: só **15 - Boleto Bancário** gera parcelas; as outras formas são tratadas como à vista, com um pagamento único no total da nota.
3. Para boleto, no quadro **Boleto**, escolha a **Condição de pagamento** (ela preenche **Quantidade de boletos**, **Dias até o 1º boleto** e **Intervalo (dias)**, que continuam editáveis) ou marque **Parcela única com vencimento específico**. Se quiser, marque **Arredondar valores das parcelas**. Clique em **Gerar Parcelas Fiscais**. A contagem de dias parte de hoje.
4. Ajuste **Forma de Pagamento**, **Vencimento** e **Valor Parcela (R$)** direto na tabela, se precisar, e salve. Cada parcela pode ter a sua forma.
5. Se a proposta já tem títulos no contas a receber, aparece o aviso com datas e valores e o botão **Usar datas e valores dos títulos**, que copia os dois para as parcelas de mesmo número. **Descartar sugestão** desfaz.

#### Nota com entrada em PIX e restante em boleto

1. No gerador do bloco **Pagamentos**, marque **Entrada** e preencha **Forma da entrada** (PIX vem marcado; boleto não aparece, porque a entrada é à vista), **Valor da entrada** e **Data da entrada**.
2. No quadro **Restante**, que é sempre boleto, informe a condição (**Quantidade de boletos**, **Dias até o 1º boleto**, **Intervalo (dias)**).
3. Clique em **Gerar Parcelas Fiscais**. O gerador fecha e a tabela mostra as parcelas que vão na nota.
4. Confira na tabela: a parcela 1 é a entrada, na forma escolhida; as outras são boleto. Ajuste as datas dos boletos, se precisar, e salve.
5. Se o pedido tem **Faturado com entrada**, com a entrada em PIX, a nota nova **já abre pronta**: a parcela 1 é a entrada e as outras são o boleto do restante, com o prazo da condição da cobrança contado do dia em que a nota foi criada. Não é preciso clicar em **Refazer parcelas**; só confira. Em rascunho criado antes de 22/12/2026, clique em **Refazer parcelas**: o gerador vem preenchido pelas cobranças do pedido (o aviso **Faturado com entrada do pedido** mostra de onde veio), e as parcelas só mudam ao clicar em **Gerar Parcelas Fiscais**.
6. Depois de gerar, o gerador fica fechado e a tabela já é a nota: não é preciso preencher nada de novo. Salvar e **Emitir NF-e** mantêm as parcelas como estão na tabela.
7. Ao clicar em **Emitir NF-e** ou **Só concluir rascunho**, se o pedido tem Faturado com entrada e as parcelas não batem com ele (entrada na forma e no valor da cobrança de entrada, e o resto em boleto somando o restante), aparece a janela **Parcelas diferentes do Faturado com entrada**, com cada diferença. **Voltar e corrigir** leva ao bloco Pagamentos; **Concluir assim mesmo** segue.

#### Frase da entrada nas Informações Complementares

- A nota nova de pedido com Faturado com entrada nasce com a frase, na linha de baixo do que já sai. Exemplo: "Entrada de R$ 5.500,00 paga via PIX. Saldo de R$ 8.250,00 em boleto, vencimento 12/01/2027."
- A palavra **paga** só aparece se a cobrança da entrada já está paga e confirmada. Sem isso, a frase diz só "Entrada de R$ 5.500,00 via PIX."
- A frase pode ser editada ou apagada antes de emitir. Ela não apaga o que a pessoa escreveu, e quem a apagou não a recebe de volta sozinha.
- Se as parcelas mudarem, a frase automática que está no texto acompanha os novos valores e vencimentos. Frase reescrita à mão não é alterada: confira as datas.
- Se a entrada for confirmada depois de a nota ser criada, use **Atualizar a frase da entrada**.

### Usar endereço de entrega diferente e encurtar dados do destinatário

1. No bloco **Destinatário**, marque **Usar endereço de entrega diferente** só quando a entrega for em endereço diferente do principal. Escolha um endereço cadastrado do cliente ou **Informar novo endereço** e salve. A nota nasce sempre com essa caixa desmarcada.
2. Quando o nome ou o endereço do cadastro passa de 60 caracteres, preencha **Nome / Razão Social (só nesta nota)** ou os campos de **Endereço só nesta nota** (Logradouro, Número, Complemento, Bairro). O cadastro do cliente não muda. **Voltar ao cadastro** limpa o campo.
3. Município, UF e CEP não têm versão só da nota: corrigem-se no cadastro do cliente. O código do município não é digitado em lugar nenhum; ele sai do nome da cidade e da UF do endereço, por isso os dois precisam estar escritos corretamente.

### Acompanhar o status e resolver nota parada

Abra o menu de ações da nota (em **Notas em processo** ou no **Histórico**). As opções mudam com o status:

| Status na tela | O que significa | O que fazer |
|---|---|---|
| Pendente | Rascunho ainda não concluído. | **Editar** para abrir a nota; **DANFE Preview**; **Descartar rascunho** se não for usar. |
| Pronta para Envio | Validada, esperando transmissão. | **Enviar para Focus** para emitir; **Editar última hora** devolve a nota a rascunho. |
| Processando | Transmitida, sem resposta final. | **Consultar status**. Não emita de novo. |
| Autorizada | Documento fiscal válido. | Baixar DANFE e XML, carta de correção, cancelamento. |
| Rejeitada | A SEFAZ recusou. | **Ver detalhes** para ler o motivo, **Corrigir rascunho** para reabrir, corrigir e emitir de novo. |
| ERRO_ENVIO, Falha de integração/envio, Retorno Focus, Não encontrada no Focus | A nota não chegou a ser autorizada por falha no envio ou recusa antes da SEFAZ. | **Atualizar status** primeiro. Se confirmar que não saiu, **Corrigir rascunho** ou **Reenviar NF-e**. |
| CANCELADA | Cancelada na SEFAZ. | **Visualizar detalhes**, **Abrir XML**, **Baixar comprovante de cancelamento (PDF)** e **(XML)**, **Copiar chave de acesso** e o ícone **Baixar DANFE** com a DANFE da própria nota. |

- **Corrigir rascunho** devolve a nota para Pendente, limpa o erro anterior e abre a nota para edição.
- **Reenviar NF-e** prepara a nota de novo e abre a confirmação de emissão, sem passar pela edição.
- Na janela de emissão, quando há erro, **Consultar status** só relê a situação (não emite) e **Abrir a nota** leva à nota para corrigir.

### Baixar DANFE e XML

1. Na linha da nota, clique no ícone **Baixar DANFE**. O PDF que abre é o da nota daquela linha. Na linha de uma nota cancelada, abre a DANFE da cancelada, e não a da nota que a substituiu. Para a DANFE de outra nota do mesmo pedido, use a linha dela.
2. No menu de ações da nota autorizada há **Abrir DANFE (PDF)**, **Copiar Link (PDF)**, **Baixar XML** e **Copiar Link (XML)**.
3. O link copiado vale por 7 dias a partir do momento em que foi copiado. Para mandar de novo depois disso, copie outro.
4. Para colar a chave de acesso em outro lugar (portal da SEFAZ, e-mail ao cliente ou ao contador), use **Copiar chave de acesso** no menu da nota. Vai só o número, sem o "NFe" da frente. Aparece **Chave copiada**.

O ícone **Baixar DANFE** só aparece para nota autorizada ou cancelada em produção, com número e com o arquivo disponível. Nas telas de Orçamentos e Expedição o ícone continua mostrando todas as DANFEs autorizadas do pedido (**NF venda**, **NF complementar**, **NF remessa**). A aba NFS-e não tem esse ícone: o PDF da NFS-e fica no menu de ações.

### Enviar carta de correção (CC-e)

1. No **Histórico**, abra o menu da nota autorizada e clique em **Carta de Correção**.
2. Escreva o texto da correção, com pelo menos 15 caracteres. O botão **Enviar CCe** só libera depois disso. Pode digitar em várias linhas: a carta sai numa linha só, com cada quebra de linha trocada por um espaço (a SEFAZ não aceita quebra de linha no texto da carta).
3. Clique em **Enviar CCe**. Aparece **A solicitação foi enviada. Atualize a nota para conferir o status final.**
4. Depois de registrada, o menu da nota passa a mostrar **Baixar carta de correção (PDF)** e **Baixar carta de correção (XML)**, uma linha de cada por carta. O evento também aparece em **Eventos fiscais**, no bloco Resumo da nota.
5. O PDF e o XML da carta ficam disponíveis logo depois do registro: o XML é copiado da Focus para o Vibe junto com a confirmação da carta. Se essa cópia falhar, a carta continua registrada e a cópia é refeita automaticamente em até uma hora; nesse intervalo, os dois itens respondem **Carta de correção indisponível** com "O XML desta carta de correção ainda não foi copiado para o Vibe". Tente de novo mais tarde. O PDF da carta que a Focus guarda só abre com a senha da empresa na Focus; por isso o PDF do menu é montado pelo Vibe com os dados do XML.

### Cancelar uma nota

1. No **Histórico**, abra o menu da nota autorizada e clique em **Cancelar NF-e**. O item só abre o pedido nas **168 horas** (7 dias) seguintes à autorização da nota, o prazo legal do RS, onde as três empresas emitem.
2. Informe a justificativa, com pelo menos 15 caracteres, e clique em **Confirmar**.
3. A nota só passa a Cancelada quando a SEFAZ confirma o cancelamento. Aparece **Nota cancelada** com **A SEFAZ confirmou o cancelamento. A nota está CANCELADA.** Se o pedido não tiver outra nota de venda, ele volta para a lista da fila e pode ser faturado de novo.
4. Se a SEFAZ não confirmar, aparece **Falha ao cancelar nota fiscal** com **A SEFAZ não confirmou o cancelamento. A nota continua AUTORIZADA.** e a resposta recebida (status, código e mensagem da SEFAZ). A nota segue Autorizada e a tentativa fica registrada em **Eventos fiscais** como falha.
5. Passadas as 168 horas, ou se a nota não tem a data de autorização registrada, o menu mostra **Cancelar NF-e (fora do prazo)**. Ele abre a janela **Cancelamento indisponível**, que explica o motivo e orienta procurar a contabilidade. Nada é enviado à SEFAZ.

#### Comprovante de cancelamento

Na NF-e cancelada, o menu mostra **Baixar comprovante de cancelamento (PDF)** e **Baixar comprovante de cancelamento (XML)**. O XML é o evento de cancelamento que a SEFAZ registrou (código 135, com o protocolo) e é o documento com valor fiscal. A Focus não gera PDF do cancelamento da NF-e: o PDF é montado pelo Vibe com os dados desse XML, para mandar ao cliente, e só sai quando o XML é de cancelamento confirmado e a chave é a da própria nota. O Vibe guarda uma cópia dele no momento do cancelamento e o download sai dessa cópia, sem chamar a Focus de novo e sem cancelar nada.

Se a nota não tem o comprovante guardado, aparece **Comprovante de cancelamento indisponível**. Isso acontece com notas marcadas como canceladas no Vibe sem a SEFAZ ter confirmado o cancelamento. Confira a situação dela na SEFAZ.

Isso vale para a NF-e. **A NFS-e (nota de serviço) não se cancela pelo Vibe**: o item **Cancelar NFS-e** do menu fica apagado. Para cancelar uma NFS-e, use o portal nacional (www.nfse.gov.br) e avise o fiscal.

### Lançar a nota no contas a receber e preparar a cobrança

Vale para nota autorizada de pedido com cobrança do tipo **Faturado**. A coluna **Contas a Receber** da lista diz em que pé está: **Não lançado no contas a receber**, **Parcialmente lançado**, **Divergência**, **A receber criado — boleto não registrado**, **Boleto em processamento no banco**, **Boleto registrado**, **Depósito em conta** ou **Sem vencimentos fiscais**. O **Histórico NFS-e** tem a mesma coluna, para NFS-e autorizada de produção com cobrança faturada: **Não lançado no contas a receber** enquanto não há título do pedido e, com título, o mesmo selo da NF-e calculado sobre os títulos do pedido.

1. No **Histórico**, abra o menu da nota e clique em **Lançar no Contas a Receber**.
2. Abre a janela **Preparar Cobrança**, com o aviso **Parcelas definidas pela NF-e nº ...**. Vencimento e valor vêm da nota e não podem ser alterados aqui.
3. Confira a **Empresa recebedora** e, se precisar, ajuste **Descrição**, **Multa (%)** e **Juros/Dia (%)**. Marque **Depósito em conta** na parcela que não deve gerar boleto.
4. Clique em **Confirmar Lançamento**. O título é criado e o sistema abre a [Carteira](carteira.md) filtrada pela proposta, com a janela **Revisar para Geração Bancária** para registrar o boleto no banco.
5. Para voltar a essa janela depois, use **Revisar para gerar boletos** no menu da nota. **Ver contas a receber** abre a Carteira com a busca pela referência da nota.

Nota com duas parcelas ou mais não é lançada por este caminho: a janela mostra **Nota parcelada ainda não é suportada neste caminho**. Nesse caso, gere os títulos pelo [Registro de recebíveis](registro-de-recebiveis.md).

### FATURAR PF: pedido com a nota emitida fora do Vibe

Use quando a nota do pedido já foi emitida fora do Vibe, à mão ou em outro sistema. É o antigo botão **Nota emitida no sistema antigo**, que saiu da fila em 17/12/2026 e voltou em 23/12/2026 com este nome. Os pedidos marcados antes continuam marcados.

1. Na **Fila Faturamento**, na linha do pedido, clique em **FATURAR PF**. Na janela **Marcar como faturado: nota já emitida fora do Vibe**, preencha o **Número da nota \*** (só números) e, se quiser, a **Observação (opcional)**, e clique em **Marcar como faturado**. O Vibe não vai emitir nota para esse pedido. Ele sai da fila; liberação para nota, status, produção e cobranças ficam como estavam. O número, a observação, quem marcou e quando ficam na aba **Histórico** do pedido.
2. Para a nota antecipada (antes do pagamento), libere o pedido com **Liberar nota antecipada (Fila de Faturamento)** e emita pelo Vibe (veja **Nota antecipada**).
3. Uma venda, uma NF-e: com a marca, o **Emitir NF-e (produto)** e a ação **Gerar outra nota de venda** recusam o pedido com **Este pedido já tem nota emitida fora do Vibe.** Ao contrário também: pedido com NF-e ou NFS-e autorizada no Vibe não pode ser marcado, e a tela diz qual é a nota.
4. Para desfazer, abra **Pedidos** no menu lateral (é a tela que o aviso chama de Orçamentos), ache o pedido (ele mostra a etiqueta **faturado fora do Vibe**), abra o menu da linha e clique em **Voltar para a Fila de Faturamento (desfazer nota emitida fora do Vibe)**. O pedido volta a aparecer na fila quando estiver liberado para nota, e o **Emitir NF-e (produto)** deixa de recusá-lo.
5. Venda a prazo: o **FATURAR PF** não cria o título no Contas a Receber. Gere os títulos pelo [Registro de recebíveis](registro-de-recebiveis.md), onde a cobrança faturada e conferida continua aparecendo até ter título.

### Descartar um rascunho

1. No menu da nota, clique em **Descartar rascunho** e confirme.
2. O rascunho some junto com os itens e as parcelas. O pedido não é alterado e pode ser faturado de novo.

## Regras e bloqueios

- Nota com entrada e boleto: a entrada vai à SEFAZ à vista e sem duplicata; o boleto vai a prazo, como duplicata. As duplicatas contam só os boletos (001, 002…), e a fatura é a soma dos boletos.
- Salvar a nota, ou salvar, incluir ou excluir um item, só refaz a parcela à vista quando a nota tem uma parcela só (ou nenhuma) e a forma não é boleto. Com duas ou mais parcelas, grava o que está na tabela e não troca o conjunto. Mudar o total com duas ou mais parcelas invalida as parcelas, com aviso, para gerar de novo.
- Se, ao salvar antes de emitir ou concluir, o número de parcelas ou as formas mudarem, a nota não é concluída: aparece **As parcelas mudaram ao salvar**, com as parcelas de antes e de agora, e o botão **Ver Pagamentos**.
- A forma de pagamento gravada na nota acompanha as parcelas: uma forma só, ela; entrada com boleto, boleto.
- Vencimento antes da data de emissão só impede concluir a nota quando a parcela é de boleto. A entrada em PIX pode ter sido paga antes da nota.

- Não dá para abrir a nota enquanto o pedido tiver pendência de origem: CPF ou CNPJ inválido de quem paga, tipo de contribuinte não definido, CNPJ contribuinte de ICMS sem Inscrição Estadual, endereço do pedido ausente ou incompleto, item sem NCM de 8 dígitos ou sem produto cadastrado, valor total zerado, pedido sem cobrança registrada ou empresa não habilitada para NF-e. A correção é feita na origem (cadastro, orçamento ou produto), não no fiscal. Exceção: o NCM conferido é o do item dentro do pedido, copiado na venda; corrigir o cadastro do produto não destrava pedido já fechado. Nesse caso, avise o Everton.
- O botão **Emitir NF-e** fica desabilitado enquanto houver pendência que impede a emissão. Avisos não travam.
- Não dá para emitir com a soma das parcelas diferente do total da nota, nem com parcela vencendo antes da data de emissão.
- Nome, logradouro, número, complemento, bairro e município do destinatário, nome e município da transportadora e natureza da operação aceitam no máximo 60 caracteres na NF-e; a descrição do item, 120. Passando disso, a nota não é transmitida e a tela diz qual campo encurtar. Nesses campos nada é cortado automaticamente.
- **O endereço da transportadora nunca trava a nota (desde 23/12/2026).** Acima de 60 caracteres, o Vibe encurta sozinho só o que vai para a nota: tira o complemento; se ainda passar, abrevia (Avenida vira Av, Doutor vira Dr); só então corta o nome da rua, sem partir palavra. O número fica. O cadastro não muda. Não troque a transportadora para conseguir emitir: a nota sairia com o CNPJ de outra empresa.
- **Telefone do destinatário na DANFE (desde 15/11/2026).** O campo FONE/FAX sai com o telefone do **contato principal do pedido**: a conversa do ChatGuru escolhida como principal na aba Geral (a mesma do Comprador da aba Artes). O número passa pela mesma regra do PIX: o 55 da frente sai; celular de 8 dígitos (começando de 6 a 9) ganha o 9 depois do DDD; fixo (começando de 2 a 5) fica como está. Pedido sem conversa principal, ou com número que a regra recusa, continua com o telefone do cadastro de quem paga, como antes: vale o primeiro número válido na ordem **WhatsApp 1**, **Telefone fixo comercial**, **WhatsApp 2** (com DDD e 10 ou 11 dígitos; um 55 ou um 0 na frente é descartado). Nada disso passa pela tela da nota. Vale só na nota de venda: na **nota de remessa** o telefone não entra. Para mudar o número, troque a conversa principal do pedido (ou o cadastro, quando não há conversa) antes de emitir — nota já emitida não muda.
- **E-mail do destinatário (desde 15/11/2026).** A NF-e leva o e-mail de quem paga o pedido, direto do cadastro e sem passar pela tela da nota: o **e-mail financeiro** e, se estiver vazio ou inválido, o **e-mail** principal. A Focus usa esse endereço para mandar o XML e a DANFE ao cliente depois da autorização, quando o envio ao destinatário está ligado na conta da empresa na Focus. Sem e-mail válido no cadastro, a nota sai sem e-mail e a emissão segue. Até 14/11/2026 o e-mail ia num campo que a Focus não lia, e as notas emitidas até ali saíram sem ele; nota já autorizada não muda. O Vibe não tem botão de reenviar o e-mail da nota.
- **Transportadora dos Correios.** Na nota, os Correios são sempre o cadastro da Superintendência Estadual RS: CNPJ 34028316002661, IE 0962055271, Rua Siqueira Campos 1100, Porto Alegre/RS (decisão do financeiro, 09/11/2026). Por isso:
  - o rascunho de pedido dos Correios nasce com essa transportadora, mesmo que o pedido não tenha transportadora vinculada (é pedido dos Correios o que tem card SEDEX ou PAC escolhido, inclusive o card padrão "Entrega Expressa"; sem card escolhido, o que tem categoria de frete Correios; retirada nunca é). Desde 11/11/2026 o card escolhido decide: frete manual ou de outra transportadora não ganha os Correios por causa de uma categoria que sobrou de um SEDEX anterior;
  - pedido ou expedição vinculados ao cadastro antigo da sede em Brasília (CORREIOS SEDE) ou à agência franqueada Beluno saem com o de Porto Alegre;
  - rascunho gravado com um desses dois troca sozinho para o de Porto Alegre ao ser reaberto pelo **Emitir NF-e (produto)** e ao preparar o envio;
  - a lista **Selecionar Transportadora Cadastrada** não mostra mais a sede de Brasília nem a Beluno;
  - se uma nota com um desses dois chegar à emissão, ela é recusada sem transmitir: "A transportadora desta nota é o cadastro #..., que foi substituído pelo #39975. Volte a nota para rascunho e prepare o envio de novo."
  - Nota já autorizada não muda. Para corrigir o transportador de nota autorizada, use carta de correção (CC-e), dentro do prazo da SEFAZ.
- **Transportadora da Azul (desde 09/12/2026).** Na nota, a Azul é o cadastro 70362, AZUL LINHAS AEREAS BRASILEIRAS S.A. (CNPJ 09296295000160, Barueri/SP). Até ali era o 808, SVT PROVEDOR LOGISTICO LTDA, que a Ideal não usa mais. Pedido ou expedição com o 808 e frete da Azul escolhido (Azul Cargo, ECOMM, AZUL EXPRESSO e os outros serviços da Azul) nasce no rascunho com o 70362. Frete próprio da SVT, sem Azul, continua com o 808. O cadastro 808 não foi desativado. Nota já autorizada não muda.
- Alterar quantidade, valor de item ou frete em nota de boleto invalida as parcelas: é preciso gerá-las de novo.
- Trocar a **Forma de Pagamento** do gerador para uma que não seja boleto substitui as parcelas por um pagamento único à vista, depois de confirmar. É o único caminho, além de **Gerar Parcelas Fiscais**, que troca o conjunto de parcelas.
- A entrada é sempre à vista: **Forma da entrada** não oferece boleto, e o que passa da entrada sai em boleto no quadro **Restante**. Sem **Entrada** marcada, não há entrada na nota.
- O gerador só muda a nota ao clicar em **Gerar Parcelas Fiscais**. Abrir **Refazer parcelas** e fechar sem gerar não muda nada.
- A nota sai no ambiente em que a empresa emitente está no momento da transmissão. Com **Sairá em PRODUÇÃO**, a nota tem valor fiscal e número definitivo.
- Nota autorizada não se desfaz: só sai por cancelamento. Nota Autorizada, Cancelada, Denegada ou Processando não pode ser editada.
- Não dá para transmitir duas vezes a mesma nota. Se ela já tem número ou chave, ou se o retorno guardado indica autorização, a nova emissão é bloqueada.
- Só nota **Autorizada** pode ser cancelada, e só uma vez. Justificativa e texto de carta de correção precisam de pelo menos 15 caracteres.
- A nota só vira Cancelada quando a SEFAZ confirma o evento de cancelamento (status "cancelado", código 135 ou 155 e o XML do evento). Qualquer outra resposta deixa a nota Autorizada, mostra o motivo e registra a tentativa como falha.
- Se a nota já tem cancelamento confirmado registrado, um novo pedido é recusado sem ir à SEFAZ.
- Carta de correção só vale para nota **Autorizada**, e o texto aceita no máximo 1.000 caracteres.
- Prazo de cancelamento: 168 horas (7 dias) a partir da autorização, o prazo do RS. Até 16/11/2026 o Vibe usava 24 horas. Fora dele, ou sem data de autorização registrada, o Vibe não envia o pedido e orienta procurar a contabilidade. O prazo da carta de correção não é conferido: quem aceita ou recusa é a SEFAZ, e o motivo da recusa aparece no aviso.
- Só dá para descartar rascunho que nunca foi transmitido. Não dá para desfazer o descarte.
- **Gerar nota de remessa** (menu da nota de venda) só existe depois da nota de venda autorizada. Antes dela, use o **Remessa** da fila (em **Pedidos**, **Gerar nota de remessa (antes da venda)**). As duas exigem nome e CPF ou CNPJ do recebedor no endereço de entrega, não tiram o pedido da fila e não geram título.
- **Remessa antes da venda:** é recusada quando o pedido já tem nota de venda autorizada (use o menu da venda), quando já tem remessa antes da venda autorizada (só sai outra se essa for cancelada) e quando uma remessa está sendo transmitida.
- **Pagamento da remessa antes da venda:** no bloco **Pagamentos** aparece só **99 - Outros** com o total da nota, sem gerador de parcelas e sem escolha de forma. Se o total mudar, o **Salvar** ajusta a linha. Rascunho antigo com PIX, boleto ou parcela não segue para a emissão: salve o rascunho para corrigir. A linha não é cobrança: não gera título nem boleto. A remessa de depois da venda não mudou.
- Enquanto o pedido não tem venda autorizada, a remessa autorizada é a nota que acompanha a mercadoria: a **AWB da Azul**, a **etiqueta** e a coluna de NF da **Expedição** usam o número e a chave dela. Quando a venda é autorizada, voltam a usar a venda. Conferência, boletos, contas a receber, a pré-postagem dos Correios e as listas de pedidos continuam olhando só a nota de venda.
- **Aviso de nota de remessa.** O Vibe compara o endereço de entrega do pedido com o endereço que vai na NF-e de venda (o principal de quem paga). Município ou UF diferentes: **Nota de remessa necessária** (vermelho), com "Entrega em <cidade/UF>, diferente do endereço da NF-e (<cidade/UF>)". Mesmo município, mas CEP, número ou rua diferentes: aviso leve (âmbar), "Entrega em endereço diferente do faturamento: confira se precisa de nota de remessa". Bairro e complemento não entram na comparação; "Av." e "Avenida", acento e maiúsculas não fazem diferença.
- O aviso aparece em três lugares: selo na Fila, faixa no rascunho da NF-e (blocos **Resumo** e **Destinatário**) e, quando a conferência do **Emitir NF-e (produto)** acha alguma pendência, na lista "Também vale conferir". É só aviso: não impede faturar nem emitir, e **não cria a nota de remessa**.
- A nota de remessa continua sendo feita à mão: antes da venda, pelo **Remessa** na fila (ou **Gerar nota de remessa (antes da venda)** em **Pedidos**); depois, pelo **Gerar nota de remessa** no menu da nota de venda.
- O aviso não aparece em pedido de retirada no balcão, em pedido sem endereço de entrega ou com endereço incompleto (sem rua, cidade, UF ou CEP), em pedido que já tem nota de remessa, na própria nota de remessa, em nota avulsa, em nota já transmitida e na NFS-e. Se o Vibe não conseguir ler os endereços, o selo e a faixa simplesmente não aparecem.
- Cliente com o interruptor **Nota** desligado no cadastro não entra na fila. Vale o cliente do pedido, não o pagador. Esses pedidos não têm nota emitida pelo Vibe.
- **Só faturados** e a coluna **Contas a Receber** existem porque só venda faturada vira título. **Lançar no Contas a Receber** só aparece em nota autorizada de pedido com cobrança faturada em aberto.
- Não dá para lançar no contas a receber quando a soma das parcelas da nota difere do total faturado em aberto da proposta, nem quando a parcela já tem título ativo da mesma cobrança (título de outra cobrança do pedido, como o boleto da entrada, não ocupa a parcela). Os valores não se ajustam na janela de lançamento: vêm da nota autorizada.
- Nota de remessa e nota de pedido pago por PIX, cartão, crédito ou boleto à vista não oferecem **Lançar no Contas a Receber**.
- A descrição do item, no rascunho novo, é o **Nome na nota fiscal** do produto (catálogo), como foi digitado, se o item entrou na proposta já com ele; senão, é o nome do produto. Rascunho já criado e nota emitida não mudam. A nota de remessa repete a descrição da nota de venda.
- **Selos da coluna Contas a Receber** (só em nota autorizada de venda faturada; nas demais aparece um traço):
  - **Não foi possível carregar**: o Vibe não conseguiu ler as parcelas ou os títulos da nota. Não quer dizer que falte parcela nem que a nota não foi lançada. Atualize a página; enquanto o selo estiver assim, o menu não oferece **Lançar no Contas a Receber**.
  - **Sem vencimentos fiscais**: a nota não tem parcela fiscal ativa. Não dá para lançar no contas a receber.
  - **Não lançado no contas a receber**: a nota tem parcelas, mas nenhum título foi criado. Use **Lançar no Contas a Receber**.
  - **Parcialmente lançado**: os títulos somam menos que o total da nota (diferença maior que R$ 0,05).
  - **Divergência**: os títulos somam mais que o total da nota (diferença maior que R$ 0,05).
  - **Depósito em conta**: os títulos fecham o total e todos são depósito em conta, sem boleto.
  - **A receber criado — boleto não registrado**: os títulos fecham o total, mas algum boleto ainda não foi registrado no banco. Use **Revisar para gerar boletos**.
  - **Boleto em processamento no banco**: o banco aceitou a cobrança e ainda não emitiu o boleto. Não registre de novo.
  - **Boleto registrado**: os títulos fecham o total e todos os boletos estão registrados no banco.
- A empresa emitente é uma de três: **INGRESSO IDEAL**, **BIRÔ IDEAL** e **E3 BRINDES**. Ela vem do pedido e pode ser trocada no bloco Emitente enquanto a nota ainda puder ser editada.

- **Observação para a nota fiscal** (11/11/2026): o texto que o vendedor escreve na proposta (bloco **4. Dados para nota fiscal** da aba Geral, ou aba **Produção / Expedição / Notas**) vai para as Informações Complementares da NF-e e da NFS-e, depois do que já sai, sem apagar nada. Na NF-e, só o rascunho novo nasce com ele; rascunho que já existia ganha o botão **Incluir nas Informações Complementares**. Nota já emitida não muda; para corrigir uma autorizada, use a carta de correção. O bloco **10. Observações e Condições** é interno e nunca entra na nota: aparece só no selo **Obs. interna**.
- Limites das Informações Complementares: **NF-e até 5.000 caracteres** (o texto mais o endereço de entrega, quando há); **NFS-e até 2.000**. A proposta e as telas das notas avisam em vermelho quando passa; a janela da NFS-e não cria o rascunho acima de 2.000.

## O que não confundir

- **Observação para a nota fiscal** x **Observações e Condições** (bloco 10) x **Observações Internas** da NF-e: a primeira é da proposta e sai impressa na nota; a segunda é da proposta e é interna (só o selo **Obs. interna**); a terceira é da própria nota e não vai para o XML.

- Lista de pedidos da **Fila Faturamento**, **Notas em processo** e **Histórico**: a primeira é de pedidos que ainda não têm nota; a segunda é de notas que ainda não são documento fiscal; o Histórico só tem nota autorizada ou cancelada.
- Número da aba **Fila Faturamento (N)** e **Notas em processo (N)**: o da aba conta só os pedidos a faturar; as notas em processo têm contador próprio.
- **Emitir NF-e (produto)** (na fila), **Emitir NF-e** (dentro da nota) e **Enviar para Focus**: o da fila só abre o rascunho; **Emitir NF-e** (dentro da nota) e **Enviar para Focus** (no menu da nota pronta) transmitem de verdade.
- **Emitir NF-e** e **Só concluir rascunho**: o primeiro transmite; o segundo para em Pronta para Envio e não transmite.
- **Salvar e sair** e **Voltar**: Salvar e sair grava e continua na nota; Voltar sai para a lista sem gravar.
- **DANFE Preview** e **Abrir DANFE (PDF)**: a prévia é de rascunho e não vale como documento; a DANFE é a da nota autorizada.
- **Corrigir rascunho**, **Reenviar NF-e** e **Editar última hora**: Corrigir rascunho reabre a nota com erro para edição; Reenviar tenta de novo sem editar; Editar última hora reabre uma nota que estava pronta e ainda não foi transmitida.
- **Consultar status** e **Atualizar status**: fazem a mesma consulta; o nome muda conforme o status da nota. Nenhum dos dois emite.
- **Editar**, **Ver detalhes** e **Visualizar detalhes**: os três abrem a mesma tela da nota; ela fica só para leitura quando a nota está Autorizada, Cancelada, Denegada ou Processando.
- **Cancelar NF-e**, **Carta de Correção** e **Descartar rascunho**: cancelar anula uma nota autorizada na SEFAZ; a carta corrige um dado sem anular; descartar apaga um rascunho que nunca foi transmitido.
- Botão **Cancelar** e botão **Confirmar** na janela **Cancelar NF-e**: Cancelar só fecha a janela; quem cancela a nota é Confirmar.
- Status **Rejeitada** e aviso **A Focus recusou a nota**: rejeitada chegou à SEFAZ e foi recusada por ela; recusada pela Focus nem chegou à SEFAZ.
- Marca **faturado fora do Vibe** e nota emitida pelo Vibe: a marca só tira o pedido da fila e não cria nota, número nem DANFE no Vibe.
- Etiqueta **faturado fora do Vibe** e tipo de cobrança **Faturado**: a etiqueta diz que a nota saiu por fora; Faturado é a forma de cobrança do pedido (venda a prazo que vira título).
- Caixa **Só faturados** e pedidos já faturados: a caixa filtra pela forma de cobrança Faturado; pedido que já tem nota não aparece na lista de pedidos.
- **Gerar outra nota de venda (faturamento parcial)**, **Gerar nota de remessa** e **Nova nota avulsa**: as duas primeiras criam mais uma nota de um pedido que já tem nota autorizada; a avulsa não tem pedido.
- **NF venda**, **NF complementar** e **NF remessa** na lista **Baixar DANFE** (Orçamentos e Expedição): venda é a primeira nota de venda autorizada do pedido; complementar é cada nota de venda seguinte; remessa acompanha a mercadoria e não cobra.
- **Nº Nota**, referência (`NFE-...`) e **Pedido**: o número é o que a SEFAZ deu e só existe depois da autorização (antes aparece `****`); a referência identifica a nota no Vibe desde o rascunho; o pedido é o número da proposta.
- Status da nota e status do pedido na coluna **Status**: a etiqueta de cima é da nota; a de baixo, em cinza, é do pedido e não interfere na emissão.
- Parcelas da nota (**Gerar Parcelas Fiscais**) e títulos do contas a receber (**Lançar no Contas a Receber**): as parcelas são o que a nota declara à SEFAZ; os títulos são a cobrança na Carteira e só nascem com o lançamento.
- **Lançar no Contas a Receber** e **Revisar para gerar boletos**: o primeiro cria o título; o segundo abre títulos que já existem para registrar o boleto no banco.
- **A receber criado — boleto não registrado**, **Boleto em processamento no banco** e **Boleto registrado**: no primeiro o título existe, mas o boleto ainda não foi registrado no banco; no segundo o banco aceitou a cobrança e ainda não emitiu o boleto (não registre de novo).
- **Empresa Emitente** (nota) e **Empresa recebedora** (janela Preparar Cobrança): a primeira emite a nota; a segunda é a que recebe o título e define o banco do boleto.
- Cliente e **Sócio pagador**: o cliente é quem fez o pedido; a nota sai no nome de quem paga.
- Endereço principal, **Usar endereço de entrega diferente** e **Endereço só nesta nota**: o principal é o do destinatário na nota; o de entrega é um segundo endereço informado na nota; "só nesta nota" apenas encurta o texto do endereço principal.
- **Sairá em** e **Transmitida em**: Sairá em mostra o ambiente em que a empresa está hoje, para nota ainda não transmitida; Transmitida em mostra onde a nota já saiu.
- **Data / Hora** da nota e **Em produção desde** do pedido: a primeira é quando a nota foi criada no Vibe, não a data da autorização; a segunda é quando o pedido foi liberado para produção, com data e hora na mesma linha (horário de Brasília). Logo abaixo vem um selo com a data prevista de entrega que a produção definiu no boletim do pedido. O selo diz o estado e muda de cor: **Previsão: dd/mm/aa** em azul quando a entrega é de amanhã em diante; **Previsão: hoje** em âmbar quando é hoje; **Atrasado: dd/mm/aa** em vermelho quando o dia já passou e o pedido continua na fila; **Sem previsão** em cinza quando a produção ainda não definiu a data. No celular o selo mostra também a data de hoje e há quantos dias está atrasado; no computador, essa informação aparece ao parar o mouse sobre o selo. Se o Vibe não conseguir ler as previsões, a coluna mostra só a data e a hora.
- **Abrir DANFE (PDF)** e **Copiar Link (PDF)**: abrir serve para ver agora; o link copiado é o que se manda a outra pessoa e vale por 7 dias.
- Abas **NF-e (Produtos)** e **NFS-e (Serviços)**: são listas separadas, cada uma com a própria busca e os próprios filtros. A busca da aba NF-e é o mesmo campo da busca da **Fila Faturamento**: o número da aba **Fila Faturamento** muda enquanto se busca uma NF-e. A busca da aba NFS-e não mexe na Fila.
- Permissão **Liberar para Nota Fiscal** e entrada na fila: a permissão controla a marca **faturado fora do Vibe** (**FATURAR PF** e o desfazer); quem põe o pedido na fila é a liberação para produção.
- Menu **Pedidos** e "Orçamentos": são a mesma tela; os avisos desta tela ainda usam o nome antigo.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "O cliente ... não tem endereço principal. Abra o cadastro do cliente e marque um endereço como Principal." | A nota usa o endereço **Principal** de quem paga o pedido, e esse cadastro não tem nenhum. Escolher outro endereço no orçamento não resolve. | Abra o cadastro do cliente indicado (**Clientes**), escolha **Principal** no **Tipo** de um endereço, clique em **Salvar** e clique em **Emitir NF-e (produto)** de novo. |
| "Sem permissão para emitir carta de correção (fiscal.carta_correcao)." | Seu perfil não tem a permissão **Emitir Carta de Correção**. | Peça o envio a quem tem a permissão. |
| "O XML desta carta de correção ainda não foi copiado para o Vibe..." | A cópia feita logo depois do registro falhou, e a cópia automática de reserva (uma vez por hora) ainda não rodou. | Tente de novo depois de uma hora. Se continuar, avise o suporte com o número da nota. |
| "Carta de correção não permitida: a nota está em ..." | A nota deixou de estar Autorizada (foi cancelada, por exemplo). | Atualize a lista e confira o status da nota. |
| "A integração fiscal recusou a chamada (HTTP ...). Nenhuma carta foi enviada." | A integração fiscal (n8n) barrou o pedido antes de chegar à SEFAZ: a carta não saiu. O número entre parênteses é o código do erro. | Não adianta repetir. Avise o suporte com o número da nota e o código HTTP. |
| Motivo da recusa da Focus, seguido de "(Status: 4xx)" (por exemplo "Nota fiscal não encontrada (Status: 404)") | A Focus recebeu o pedido e recusou a carta. Nenhuma carta foi registrada. | Corrija conforme o motivo e envie de novo. |
| "Falha ao chamar a Focus (...). Confira os eventos da nota antes de enviar de novo. (Status: 502)" | Falha de comunicação entre a integração fiscal e a Focus. | Atualize a nota e confira **Eventos fiscais** antes de enviar de novo. Se a carta não aparecer, envie de novo; se repetir, avise o suporte. |
| "Empresa N sem integração de carta de correção. Nenhuma carta foi enviada. (Status: 400)" | A nota é de uma empresa que não tem a integração da carta configurada. | Avise o suporte com o número da nota. |
| "A integração fiscal respondeu sem confirmação (HTTP ...)." | A resposta foi cortada no caminho (tempo esgotado, por exemplo). A carta pode ter sido registrada. | Atualize a nota e confira **Eventos fiscais** antes de enviar de novo. Se a carta não aparecer, avise o suporte. |
| A nota não pode ser aberta ainda | A conferência do **Emitir NF-e (produto)** achou dado faltando no pedido, no cadastro ou no produto. | Use **Abrir para corrigir** em cada pendência. No cadastro, salve e use **Voltar à Notas fiscais e reconferir #N**; nas outras, corrija e clique em **Reconferir**. |
| Falta resolver N coisas antes de emitir | A nota tem pendência que impede a emissão. | Siga cada linha do painel pelo botão **Abrir em ...** ou **Abrir cadastro** e clique em **Reconferir**. |
| A nota não foi enviada: um campo passa do tamanho que a NF-e aceita. | Nome ou endereço do destinatário, nome da transportadora, natureza ou descrição de item acima do limite. | Encurte no campo que o aviso indica (em geral os campos "só nesta nota") e emita de novo. Nada foi transmitido. |
| NF-e rejeitada pela Sefaz | A SEFAZ recusou a nota. A janela mostra o código, **O que significa** e **Como resolver**. | Feche, use **Corrigir rascunho**, ajuste o que o motivo aponta e emita de novo. |
| A Focus recusou a nota | A nota foi barrada antes de chegar à SEFAZ. Quando o motivo fala em município, a cidade ou a UF do endereço do destinatário está errada. | Corrija o que o motivo aponta e use **Reenviar NF-e**. Enviar de novo não gera nota em dobro. |
| Falha de autenticação com a Focus NFe | A credencial da empresa emissora foi recusada. | Peça a revisão da credencial e depois use **Consultar status**. |
| Falha de processamento | Falha de comunicação; não dá para saber se a nota saiu. | Use **Consultar status** antes de tentar de novo. |
| A NF-e ainda está em processamento. Consulte novamente em alguns instantes. | A SEFAZ ainda não respondeu. | Aguarde e use **Consultar status**. |
| Outra emissão desta mesma nota já está em andamento. | Duas pessoas ou dois cliques emitiram ao mesmo tempo. | Aguarde e use **Consultar status**. |
| Esta nota já foi emitida. Nova emissão bloqueada. | A nota já tem número ou chave. | Não reenvie. Atualize o status da nota. |
| Esta nota JÁ PARECE AUTORIZADA na SEFAZ | O retorno guardado indica autorização, mas a nota ficou sem número na tela. | Não emita de novo. Confira na SEFAZ e avise o administrador. |
| Ambiente da empresa não definido | A empresa emitente está sem ambiente de NF-e configurado. | Avise a equipe técnica: hoje o ambiente da empresa (homologação ou produção) é definido direto no banco de dados, e não existe tela para isso. |
| Os pagamentos precisam ser regenerados! | Itens ou frete mudaram depois das parcelas. | No bloco Pagamentos, clique em **Gerar Parcelas Fiscais**. |
| Existe parcela com vencimento anterior à data de emissão. | Há parcela de boleto com data no passado. | Corrija o vencimento no bloco Pagamentos. |
| As parcelas mudaram ao salvar | Ao salvar antes de emitir ou concluir, as parcelas mudaram (por exemplo, um item alterado invalidou as parcelas). A nota não foi concluída. | Em **Ver Pagamentos**, gere as parcelas de novo, confira e clique outra vez em **Emitir NF-e**. |
| Parcelas diferentes do Faturado com entrada | As parcelas da nota não batem com a entrada e o restante cobrados no pedido. | **Voltar e corrigir** e gere com a entrada e o boleto do pedido; ou **Concluir assim mesmo**, se a diferença for intencional. |
| Informe o valor da entrada, ou desligue a Entrada. | **Entrada** marcada com valor zero. | Preencha o **Valor da entrada** ou desmarque **Entrada**. |
| A entrada precisa ser menor que o total da nota: o restante sai em boleto. | O valor da entrada é igual ou maior que o total da nota. | Diminua a entrada, ou desmarque **Entrada** e escolha a forma à vista no select **Forma de Pagamento**. |
| Parcelas geradas, mas a entrada não recebeu a forma… | As parcelas foram geradas, mas a troca da forma da entrada falhou. | Na tabela, troque a forma da parcela 1 e salve. |
| Informe o vencimento do pagamento antes de salvar. | Parcela sem data. | Preencha o vencimento e salve. |
| "O comprovante de cancelamento desta nota não está guardado no Vibe..." | A nota está Cancelada no Vibe, mas não há XML do evento de cancelamento confirmado pela SEFAZ. | Confira a nota na SEFAZ pela chave de acesso. Se ela seguir autorizada, avise o fiscal. |
| Cancelamento não permitido: a nota está em "..." | Só nota Autorizada pode ser cancelada. | Confira o status da nota. |
| Outro cancelamento desta mesma nota já está em andamento. | O cancelamento foi pedido duas vezes. | Aguarde e recarregue a lista. |
| Sem permissão para emitir NF-e / para cancelar nota fiscal | Seu perfil não tem a permissão da ação. | Peça ao administrador. |
| Não foi possível gerar a remessa | O endereço de entrega está sem recebedor ou sem CPF/CNPJ; no menu da venda, o pedido não tem nota de venda autorizada; no **antes da venda**, o pedido já tem venda autorizada, já tem remessa autorizada ou tem remessa sendo transmitida. A mensagem diz qual. | Complete o endereço de entrega no cadastro do cliente, ou siga o caminho que a mensagem indica. |
| Não foi possível descartar | A nota já tem número, chave, protocolo ou evento registrado. | Essa nota não pode ser apagada; se for o caso, cancele. |
| Nota sem parcela fiscal ativa | A nota não tem vencimento gravado para lançar. | Não há o que lançar a partir desta nota. Gere os títulos pelo Registro de recebíveis. |
| Sem faturado em aberto | A proposta não tem cobrança faturada em aberto. | Nada a lançar: só venda faturada entra no contas a receber. |
| Nota parcelada ainda não é suportada neste caminho | A nota tem duas parcelas ou mais. | Gere os títulos pelo Registro de recebíveis. |
| Lançamento bloqueado: totais não fecham | A soma das parcelas da nota difere do total faturado em aberto da proposta. | Regularize a nota ou a cobrança da proposta antes de lançar. |
| **Não foi possível carregar**, na coluna Contas a Receber | O Vibe não conseguiu ler as parcelas ou os títulos das notas (falha de conexão, por exemplo). Não é falta de parcela. | Atualize a página. Se continuar, avise o suporte. |
| Duplicidade detectada! A parcela N desta origem já possui um boleto ativo no Contas a Receber | A parcela já foi lançada. | Use **Revisar para gerar boletos**. Para refazer, cancele o título atual na Carteira antes. |

## Veja também

- [Notas fiscais: NFS-e (nota de serviço)](notas-fiscais-nfse.md)
- [Notas fiscais: nota de devolução de venda](notas-fiscais-devolucao.md)
- [Carteira (contas a receber)](carteira.md)
- [Registro de recebíveis](registro-de-recebiveis.md)
- [Conferência](conferencia.md)
- [Pedidos (lista)](pedidos.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Expedição](expedicao.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/app/(erp)/notas-fiscais/`
- `src/features/fiscal/NotasFiscaisPage.tsx`
- `src/features/fiscal/lib/financeiro-status-nfe.ts`
- `src/lib/fiscal/chave-de-acesso.ts`
- `src/lib/fiscal/comprovante-cancelamento.ts`
- `src/lib/fiscal/carta-correcao-arquivo.ts`
- `src/app/api/fiscal/carta-correcao/arquivo/route.ts`
- `src/features/fiscal/pdf/CartaCorrecaoPdfDocument.tsx`
- `src/features/fiscal/pdf/ComprovanteCancelamentoPdfDocument.tsx`
- `src/app/api/fiscal/comprovante-cancelamento/route.ts`
- `src/features/fiscal/lib/observacao-nota-fiscal.ts`
- `src/features/fiscal/components/SelosDeObservacao.tsx`
- `src/features/fiscal/services/observacoes-do-pedido.service.ts`
- `src/features/fiscal/hooks/useObservacoesDoPedido.ts`
- `src/features/fiscal/services/conferencia-faturamento.ts`
- `src/features/fiscal/components/ConferenciaFaturamentoModal.tsx`
- `src/lib/fiscal/correcao-de-cadastro.ts`
- `src/features/fiscal/lib/faturado-fora.ts`
- `src/features/fiscal/components/MarcarNotaSistemaAntigoModal.tsx`
- `src/features/fiscal/services/faturado-fora.client.ts`
- `src/app/api/fiscal/faturado-fora/route.ts`
- `src/features/fiscal/lib/fila-producao-desde.ts`
- `src/features/fiscal/lib/aviso-remessa.ts`
- `src/lib/fiscal/remessa-antecipada.ts`
- `src/features/fiscal/services/aviso-remessa.service.ts`
- `src/features/fiscal/hooks/useAvisoDeRemessa.ts`
- `src/features/fiscal/components/AvisoDeRemessa.tsx`
- `src/features/fiscal/components/SeloDaPrevisao.tsx`
- `src/features/fiscal/hooks/usePrevisaoDaProducao.ts`
- `src/features/fiscal/components/EmissaoNfeModal.tsx`
- `src/features/nfe/lib/pagamento-entrada-boleto.ts`
- `src/features/nfse/components/GerarNfseModal.tsx`
- `src/features/nfse/lib/regras-emissao.ts`
- `src/features/nfse/lib/janela-nfse.ts`
- `src/features/nfse/lib/composicao-nfse.ts`
- `src/features/nfse/components/PecasNfse.tsx`
- `src/features/nfse/services/nfse-pedido.server.ts`
- `src/features/nfse/lib/historico-nfse.ts`
- `src/app/api/fiscal/rascunho-nfse/route.ts`
- `src/app/api/fiscal/consultar-nfse/route.ts`
- `src/app/api/fiscal/nfse-arquivo/route.ts`
- `src/app/api/fiscal/emitir-nfse/route.ts`
- `src/features/fiscal/components/ConferenciaFaturamentoModal.tsx`
- `src/features/fiscal/components/NovaNotaAvulsaModal.tsx`
- `src/features/fiscal/services/conferencia-faturamento.ts`
- `src/features/fiscal/services/ambiente-fiscal.ts`
- `src/features/fiscal/services/ja-autorizada.ts`
- `src/features/fiscal/services/faturado-fora.client.ts`
- `src/features/fiscal/lib/limites-layout-nfe.ts`
- `src/features/orcamentos/lib/transportadoras-parceiras.ts`
- `src/features/fiscal/lib/confirmacao-segunda-nota.ts`
- `src/features/fiscal/lib/fila-status.ts`
- `src/features/fiscal/constants/sefaz-rejeicoes.ts`
- `src/features/nfe/components/NfeDetailPage.tsx`
- `src/features/nfe/components/ConferenciaNfe.tsx`
- `src/features/nfe/pendencias.ts`
- `src/features/nfe/lib/ambiente-exibido.ts`
- `src/features/nfe/services/nfe.service.ts`
- `src/features/nfe/services/remessa.service.ts`
- `src/app/api/fiscal/emitir-nfe/`
- `src/app/api/fiscal/cancelar-nfe/`
- `src/app/api/fiscal/faturado-fora/`
- `src/app/api/fiscal/documento-nota/`
- `src/app/api/fiscal/emitir-nfse/`
- `src/lib/fiscal/danfes-do-pedido.ts`
- `src/lib/fiscal/documento-nota.ts`
- `src/components/common/BotaoDanfe.tsx`
- `src/components/common/ActionsMenu.tsx`
- `src/features/expedicao/components/ConfirmarAcaoModal.tsx`
- `src/features/cobrancas/PrepararBoletosModal.tsx`
- `src/features/contas-a-receber/components/RevisarGeracaoBancariaModal.tsx`
- `src/features/orcamentos/OrcamentosListPageReal.tsx`
- `src/features/orcamentos/services/orcamentos.service.ts`
- `src/features/cadastros/CadastroFormPage.tsx`
- `src/features/usuarios-perfis/catalogo-permissoes.ts`
- `src/lib/formatters/status.ts`
- `src/constants/navigation.ts`
- `src/app/api/fiscal/carta-correcao/route.ts`
- `src/lib/fiscal/carta-correcao.ts`
- `src/lib/fiscal/cancelamento-nfe.ts`

> **Mudança desta revisão:** 08/10/2026 — aviso de nota de remessa: selo na Fila e faixa no rascunho da NF-e quando o pedido é entregue em endereço diferente do da nota. É só aviso; a remessa segue sendo gerada à mão, depois da venda autorizada.

> **Mudança desta revisão:** 12/10/2026 — pedido marcado como entregue pela lista de Pedidos (commit `c818220`) continua na Fila de Faturamento enquanto esperar nota. Só documentação.

> **Mudança desta revisão:** 29/10/2026 — **Nota antecipada**: **Liberar nota antecipada (Fila de Faturamento)**, no menu da linha em **Pedidos**, coloca na fila o pedido em AGUARDANDO (só liga a liberação para nota; status, produção e cobranças não mudam), para a NF-e sair pelo **Emitir NF-e (produto)** antes do pagamento; **Desfazer nota antecipada** enquanto não houver NF-e de venda.

> **Mudança desta revisão:** 29/10/2026 — **Nota emitida no sistema antigo**: marcar pede o número da nota (vai para a linha do tempo) e continua sendo feito só na Fila de Faturamento (o item que marcava em **Pedidos**, em NOVO ou AGUARDANDO, saiu no mesmo dia, substituído pela **Nota antecipada**); com a marca, **Emitir NF-e (produto)** e **Gerar outra nota de venda** recusam o pedido com "Este pedido já tem nota emitida no sistema antigo."

> **Mudança desta revisão:** 29/10/2026 — **Abrir para corrigir**, na janela **A nota não pode ser aberta ainda**: pendência de cadastro abre a edição do cadastro (do pagador, ou do dono do endereço) com o campo destacado, em vez da ficha só de leitura; depois de salvar, **Voltar à Notas fiscais e reconferir #N** volta e reconfere o pedido. Quem pode editar o cadastro não mudou.

> **Mudança desta revisão:** 27/10/2026 — cancelar NF-e: a nota só vira Cancelada quando a SEFAZ confirma (status "cancelado", código 135 ou 155 e XML do evento); recusa mantém a nota Autorizada, mostra o motivo e registra a falha; prazo de 24 h da autorização, com **Cancelar NF-e (fora do prazo)** orientando a contabilidade.

> **Mudança desta revisão:** 27/10/2026 — carta de correção: quando a integração fiscal devolve uma resposta que não é JSON, o aviso passa a dizer o código HTTP e se a carta saiu ou não, no lugar de "não é um JSON válido".

> **Mudança desta revisão:** 27/10/2026 — telefone do destinatário na NF-e de venda: o campo FONE/FAX da DANFE passou a sair preenchido com o telefone de quem paga (ordem WhatsApp 1, Telefone fixo comercial, WhatsApp 2; só com DDD e 10 ou 11 dígitos), aplicado no banco em 20/10/2026. Sem telefone válido, e na nota de remessa, a nota sai como antes.
