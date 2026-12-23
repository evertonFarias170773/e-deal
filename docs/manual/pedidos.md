# Pedidos (lista)

> **Última revisão:** 23/12/2026 (a liberação para produção também é recusada quando o frete foi cotado para um CEP diferente do CEP da entrega; casos 26918 e 26919). 23/12/2026 (a marca do pedido com nota emitida fora do Vibe passou a se chamar "faturado fora do Vibe", feita pelo **FATURAR PF** da Fila de Faturamento). 21/12/2026 (pedido cancelado volta a ser achado: filtro Status com **Cancelado** e **Todos, inclusive cancelados**; a busca pelo número exato do pedido ou do cadastro acha o pedido em qualquer data e em qualquer status, inclusive cancelado, com o aviso **Busca em todas as datas**; a lista padrão e os cards não mudam; caso 24516). 19/12/2026 (**Liberar e enviar** e **Liberar sem enviar** recusam o pedido cujo frete foi cotado para um peso menor que o dos itens, ou cujo frete está marcado como desatualizado: "O frete foi cotado para X kg e o pedido tem Y kg. Atualize o frete antes de liberar."; sem confirmação para passar por cima; retirada, FOB e frete sem custo ficam fora; caso 26717). 17/12/2026 (card **Arte Aprovada** volta a contar: a contagem falhava e mostrava 0; falha de contagem ou da lista mostra aviso e não repete sozinha). 14/12/2026 (ação **Gerar nota de remessa (antes da venda)** no menu da linha, para quem emite NF-e). 17/11/2026 (Chave Pix na troca de forma de pagamento; antes, 14/11/2026: Liberar para Produção exige contato do ChatGuru no pedido; antes, 13/11/2026: Registrar devolução e cancelar pedido; link do aviso Pedido em Produção com #arte no final; antes, 12/11/2026: filtro Cobrança com todas as formas de pagamento, sem o corte que escondia parte dos pedidos com PIX e cartão, e respeitando o período com páginas normais)
> **Caminho no menu:** Pedidos (item direto do menu lateral, sem submenu; é o segundo, logo abaixo de Conferência)
> **Endereço:** `/orcamentos`

## Para que serve

É a lista de todas as propostas e pedidos da casa. Daqui você acompanha em que pé cada pedido está (financeiro, arte, produção e envio), encontra um pedido específico e abre a proposta para trabalhar nela.

Os cards do topo mostram as filas que pedem atenção, e a ordem e as cores da lista colocam na frente o que está parado esperando alguém.

No alto da tela o título aparece como "Orcamentos", com a etiqueta "Pedidos". É a mesma tela.

## Quem acessa

- Todo usuário logado vê o item **Pedidos** no menu e abre a tela. É também a página inicial de quem é vendedor e dos perfis que não têm outra página inicial definida.
- Quem tem o perfil configurado para ver apenas as próprias propostas (por exemplo, o perfil Atendente) só enxerga os pedidos em que aparece como atendente. Quem vê todas as propostas (Gerente comercial, Super Administrador e perfis sem restrição de escopo) enxerga a lista inteira.
- **Cancelar proposta**: só o Super Administrador e quem tem a permissão "Cancelar Propostas" (o perfil Gerente comercial já vem com ela).
- **Registrar devolução e cancelar pedido** aparece só para super administrador, e o servidor confere de novo.
- **Criar Complemento**: só quem tem a permissão "Criar Complemento".
- **Duplicar proposta**: só o vendedor da proposta, o administrador ou quem vê todas as propostas. Para os demais a cópia é recusada com o aviso "Você só pode duplicar proposta em que é o vendedor".
- **Liberar para Produção** e **Retirar da Produção**: só administrador, Super Administrador ou quem tem a permissão "Liberar para Produção". Sem ela, os dois itens não aparecem no menu, e o servidor recusa tanto a liberação quanto a retirada. **Retirar da Produção** só aparece em pedido em REVISAO PRODUCAO.
- **Encerrar teste** e **Reabrir (desfazer encerramento de teste)**: só o Super Administrador.
- **Voltar para a Fila de Faturamento (desfazer nota emitida fora do Vibe)**, **Liberar nota antecipada (Fila de Faturamento)** e **Desfazer nota antecipada**: só administrador, Super Administrador ou quem tem a permissão "Liberar para Nota Fiscal". O servidor confere a mesma permissão.
- **Gerar nota de remessa (antes da venda)**: só administrador, Super Administrador ou quem tem a permissão "Emitir NF-e (Produto)".
- **Confirmar Conferência**: só administrador ou Super Administrador, e só em pedido com cobrança na Fila de Conferência. O servidor confere a permissão de novo ao gravar.
- **Marcar como entregue**: só administrador ou Super Administrador, em pedido Liberado (LIBERADO ou o legado APROVADO) ou em pedido que foi só à Fila de Faturamento (REVISAO ATENDENTE, enviado à fila e não liberado para a produção). Administrador aqui é quem tem a marca de administrador no cadastro do usuário (Administrador ou Super Administrador), não o perfil: a tela e o servidor usam o mesmo teste. O servidor confere o administrador; esconder o item na tela não é a proteção.
- **Enviar para Fila de Faturamento**: só administrador ou Super Administrador, em pedido REVISAO ATENDENTE ou Liberado que não está na fila nem na produção. Como em **Marcar como entregue**, vale a marca de administrador no cadastro do usuário, não o perfil, na tela e no servidor.
- As demais ações do menu da linha aparecem para qualquer usuário que vê o pedido. O que cada um consegue alterar dentro da proposta é decidido na própria proposta.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **+ Nova proposta** | Cabeçalho da tela, à direita | Abre a criação de uma proposta nova. |
| **Pedidos** (card) | Cards do topo, 1º | Liga ou desliga o filtro do card. Em **Ativos**, a lista segue só com os ativos; em **Todos status**, ligado ele traz tudo menos cancelados, inclusive entregues. |
| **Em arte** (card) | Cards do topo, 2º | Liga ou desliga a lista dos pedidos com arte em andamento, na ordem por Status Arte. |
| **Arte Aprovada** (card) | Cards do topo, 3º | Liga ou desliga a lista dos pedidos com arte aprovada que ainda não foram para a produção. |
| **Liberadas** (card) | Cards do topo, 4º | Liga ou desliga a lista dos pedidos com status "Liberado". |
| **Revisão atendente** (card) | Cards do topo, 5º | Liga ou desliga a lista dos pedidos em REVISAO ATENDENTE. |
| **Em produção** (card) | Cards do topo, 6º | Liga ou desliga a lista dos pedidos em produção. |
| **Buscar por número, cliente, CPF/CNPJ, ID do cliente, nota fiscal, atendente ou evento** | Barra de filtros, campo de texto | Busca pedidos em todos os períodos. Enquanto procura, a lupa vira um círculo girando e aparece **Buscando...** ao lado. Com o número exato do pedido ou do cadastro, acha o pedido em qualquer status, inclusive cancelado, e aparece o aviso **Busca em todas as datas**. |
| **Ativos** (padrão) / **Todos status** | Barra de filtros | A tela abre em **Ativos**, a visão de trabalho: tira os pedidos ENTREGUE, EM TRANSITO e CANCELADO e os dos modelos Avulso e Encerrados. **Todos status** não recorta por status e é a lista como era antes: mostra também em trânsito e avulsos, e continua escondendo cancelados, entregues e testes encerrados. Escolher um status específico filtra por ele e desliga o card que estiver ligado. |
| **Todos, inclusive cancelados** | Filtro Status, logo abaixo de **Todos status** | O mesmo que **Todos status**, no período escolhido, com os pedidos cancelados junto. |
| **Cancelado** | Filtro Status, última opção | Só os pedidos cancelados, de qualquer data: os 100 alterados mais recentemente, como os outros status escolhidos. Para um cancelado mais antigo, busque pelo número. |
| **Todos modelos** | Barra de filtros | Filtra por AVULSO, PROPOSTA ou ENCERRADOS (teste). |
| **Todos produtos** | Barra de filtros | Abre a lista de produtos, com o campo **Código ou nome**, e filtra os pedidos que têm o produto escolhido. Só produtos ativos aparecem. |
| **Todos vendedores** | Barra de filtros | Filtra por atendente. As opções são os usuários marcados como vendedor no cadastro, sempre os mesmos e em ordem alfabética. |
| **Todas cobranças** | Barra de filtros | Filtra pela forma de pagamento das cobranças do pedido: PIX, Boleto, Cartão de crédito, E-Faturado, E-Crédito, E-Retrabalho, E-Amostra ou E-Permuta. |
| **15 dias** (e os meses, como "Out/26") | Barra de filtros, último seletor | Troca o período da lista e dos cards. |
| **Limpar filtros** | Barra de filtros, à direita | Devolve todos os filtros ao padrão e desliga o card. |
| Coluna **id - Cliente** | Linha da lista | O clique abre o cadastro do cliente; sem cadastro, abre a proposta. |
| Coluna **Tipo cobrança / Valor total** | Linha da lista | O clique abre a proposta na aba Pagamentos. |
| Coluna **Envio** | Linha da lista | O clique abre a proposta na aba Fretes. |
| Ícone de corrente (dica "Abrir o painel do cliente em nova aba") | Coluna Status Arte, ao lado da situação da arte | Abre o painel do cliente em nova aba. Só aparece quando o pedido tem link ativo. |
| Ícone de balão de conversa (dica "Chat interno") | Coluna Ações | Abre o chat interno do pedido. |
| Ícone de arquivo com seta (dica "Baixar DANFE - ..." ou "Baixar DANFE (N notas)") | Coluna Ações | Abre a DANFE; com mais de uma nota, abre a lista **Baixar DANFE** para escolher. Só aparece com nota autorizada. |
| **Ver proposta** | Menu da linha | Abre a proposta para leitura. |
| **Ver chat interno** (ou **Ver chat interno (N não lidas)**) | Menu da linha | Abre o chat interno do pedido. |
| **Editar proposta** | Menu da linha | Abre a proposta em edição. |
| **Duplicar proposta** | Menu da linha | Pergunta se é **Duplicação** ou **Retrabalho**, cria a cópia com os dados da original e abre a cópia em edição. |
| **Criar Complemento** | Menu da linha e botão da janela de confirmação | Cria um pedido novo do mesmo evento, vinculado a este. |
| **Copiar proposta informal** | Menu da linha | Copia o resumo do pedido para colar no WhatsApp. |
| **Link pgto. externo** | Menu da linha | Copia o link de pagamento da área do cliente. |
| **Gerar PDF da proposta** | Menu da linha | Gera o PDF da proposta e abre em nova aba. |
| **Gerar OC** | Menu da linha, logo abaixo de **Gerar PDF da proposta** | Gera a OC (autorização de faturamento que o cliente assina) e abre em nova aba. É o mesmo **Gerar OC** de dentro da proposta. |
| **Abrir DANFE (PDF)** | Menu da linha | Abre a DANFE da nota que representa o pedido. |
| **Baixar XML** | Menu da linha | Baixa o XML da nota. |
| **Gerar cobrança** | Menu da linha | Abre a geração de cobrança da proposta. |
| **Confirmar Conferência** (com mais de uma cobrança na Fila: **Confirmar Conferência — forma valor**, uma opção por cobrança) | Menu da linha, depois de **Gerar cobrança**; só administrador, em pedido com cobrança na Fila de Conferência | Abre a janela **Confirmar Liberação Operacional**, a mesma da tela Conferência. |
| **Registrar devolução e cancelar pedido** | Menu da linha (em vermelho), em pedido não cancelado | Abre a janela que registra a devolução feita no banco e cancela a cobrança paga e o pedido. Só super administrador. |
| **Cancelar proposta** | Menu da linha | Abre a janela **Cancelar Proposta**. |
| **Liberar para Produção** | Menu da linha | Abre a janela "Liberar proposta para Produção?", que pergunta se manda ao cliente o aviso "Pedido em Produção" e mostra para quem vai: **Liberar e enviar**, **Liberar sem enviar** ou **Cancelar**. |
| **Aviso: pedido em produção** | Menu da linha, em pedido já liberado, para quem pode liberar | Abre a mesma janela só com o aviso: mostra a última tentativa, **Enviar aviso** se ainda não houve e **Reenviar** (com confirmação). |
| **Enviar para Fila de Faturamento** | Menu da linha (tabela e cartão), só administrador, em pedido REVISAO ATENDENTE ou Liberado fora da fila e da produção | Abre uma confirmação e, ao confirmar, põe o pedido só na Fila de Faturamento. Ele não passa pela Produção nem pela Expedição e o status não muda. |
| **✓ Liberada para produção** | Menu da linha | Não faz nada: é só o aviso de que o pedido já foi liberado. |
| **Rastrear objeto** | Menu da linha | Abre o rastreio dos Correios do pedido. |
| **Encerrar teste** | Menu da linha | Marca o pedido como teste encerrado e o tira das listas operacionais. |
| **Reabrir (desfazer encerramento de teste)** | Menu da linha | Devolve o pedido de teste às listas operacionais. |
| **Liberar nota antecipada (Fila de Faturamento)** | Menu da linha, só em pedido AGUARDANDO fora da fila e da produção, sem a marca "faturado fora do Vibe" | Para o cliente que só paga mediante a nota: põe o pedido na Fila de Faturamento antes do pagamento, e a NF-e sai pelo **Emitir NF-e (produto)** em Notas fiscais. Não muda status, produção nem cobranças; quem liberou fica na linha do tempo. O servidor recusa se já houver NF-e de venda autorizada ou em processamento. |
| **Desfazer nota antecipada** | Menu da linha, só em pedido AGUARDANDO liberado por nota antecipada | Tira o pedido da Fila de Faturamento. Recusado se já houver NF-e de venda, inclusive rascunho. |
| **Gerar nota de remessa (antes da venda)** | Menu da linha, só para quem emite NF-e, em pedido (não orçamento NOVO nem cancelado) sem NF-e de venda autorizada | Cria (ou reabre) o rascunho da nota de remessa para quem recebe, no endereço de entrega, e abre a nota em Notas fiscais para conferir e emitir. Recusa quando já há remessa autorizada ou em transmissão. A venda continua pelo **Emitir NF-e (produto)**. Detalhes em [Notas fiscais](notas-fiscais.md). |
| **Voltar para a Fila de Faturamento (desfazer nota emitida fora do Vibe)** | Menu da linha | Remove a marca "faturado fora do Vibe". O pedido volta à Fila de Faturamento quando estiver liberado para nota. |
| **Marcar como entregue** | Menu da linha, antes de **Retirar da Produção** | Só administrador (do cadastro), em pedido Liberado (inclusive o APROVADO sem produção, OS nem nota emitida) ou em pedido que foi só à Fila de Faturamento. Abre uma confirmação e, ao confirmar, muda o status para ENTREGUE e grava a data de entrega de hoje. Paliativo para pedido que terminou no sistema antigo. |
| **Retirar da Produção** | Menu da linha, último item, só em pedido em REVISAO PRODUCAO | Abre uma confirmação e, ao confirmar, devolve o pedido ao atendente: sai da fila de Produção e o status volta para REVISAO ATENDENTE. Não vale de EM PRODUCAO em diante nem com OS (aí a devolução é da produção). Em pedido com nota fiscal emitida fica desligado, como **Retirar da Produção (nota emitida)**. |
| **Confirmar liberação** / **Cancelar** | Janela "Liberar proposta para Produção?" | Confirma a liberação, ou fecha sem liberar. |
| **Confirmar Cancelamento** / **Voltar** | Janela "Cancelar Proposta" | Cancela a proposta (exige motivo), ou fecha sem cancelar. |
| **Cancelar só a cobrança** | Janela "Cancelar Proposta", quando há uma única cobrança ativa | Troca para o cancelamento só da cobrança, sem cancelar o pedido. |
| **Trocar forma de pagamento** | Aviso **Não é possível cancelar agora** do cancelamento só da cobrança, quando a recusa é por nota fiscal autorizada | Troca um PIX não pago da Ideal Gráfica ou da E3 Brindes por Faturado, Chave Pix (PIX já recebido na chave da empresa; só para quem confirma pagamento), E-Permuta, E-Amostra, E-Retrabalho ou E-Crédito, com o mesmo valor, mantendo a nota. Não aparece na Ideal Birô. |
| **Ver cobranças na aba Pagamentos** | Janela "Cancelar Proposta", quando há mais de uma cobrança ativa | Fecha a janela e abre a proposta na aba Pagamentos. |
| **Anterior** / **Próxima** | Rodapé da lista | Muda de página. |
| **Ver** | Cartão do pedido, só no celular | Abre a proposta para leitura. |
| **Chat** | Cartão do pedido, só no celular | Abre o chat interno do pedido. |
| **Mais** | Cartão do pedido, só no celular | Abre o mesmo menu da linha, sem o item Ver proposta. |

## Passo a passo

### Entender os cards do topo

Cada card mostra uma quantidade e, embaixo, "Soma em" seguido do período e do valor total. Clicar no card filtra a lista; clicar de novo desliga o filtro. Ligar um card volta o filtro de status para **Todos status**, menos em **Ativos**: com **Ativos** o card continua em **Ativos**, e as quantidades e somas dos cards seguem a mesma exclusão (sem entregues, em trânsito, cancelados, avulsos e encerrados).

1. **Pedidos**: todos os pedidos do período, no recorte da lista (em **Ativos**, só os ativos; em **Todos status**, os que a lista padrão mostra, sem entregues). Ligar este card em **Todos status** traz também os entregues para a lista, que não estão no número do card; em **Ativos**, a lista continua sem entregues.
2. **Em arte**: pedidos cujo Status Arte é Em Arte, Enviar Arte, Em Aprovação, Em Alteração, Apr Parcial (ou Aprovado Parcial), Corrigir Dados ou Pendente Informação. Dados Pendentes não entra: vai para o card **Arte Aprovada**. O card fica laranja quando pelo menos um dos pedidos contados está em Pendente Informação ou Corrigir Dados.
3. **Arte Aprovada**: pedidos com Status Arte APROVADO ou Dados Pendentes que ainda não foram liberados para a produção. Apr Parcial e Aprovado Parcial não entram. Saem do card os que já estão em produção, na expedição, a retirar, em trânsito ou entregues.
4. **Liberadas**: pedidos com status exatamente "Liberado". Os que aparecem como "Liberado / EM ARTE" não entram aqui.
5. **Revisão atendente**: pedidos em REVISAO ATENDENTE, que esperam o atendente conferir e liberar para a produção.
6. **Em produção**: pedidos em REVISAO PRODUCAO, EM PRODUCAO, EM IMPRESSAO ou EM ACABAMENTO (com ou sem "/ PENDENTE").

Os seis cards contam o período inteiro do filtro, e não só as 100 linhas da página: a quantidade e a soma são as mesmas em qualquer página e não mudam com a ordem da lista. Respeitam os filtros de modelo, vendedor e tipo de cobrança e o status **Ativos**. Escolher um status específico no filtro **Status** não muda os cards (é o mesmo que acontece ao clicar num card, que zera o status). Ao abrir a tela ou trocar um filtro, os cards mostram primeiro o número da página carregada e se acertam em alguns segundos, quando a leitura do período inteiro termina. Com texto na busca ou com modelo, vendedor ou produto escolhido, o período deixa de valer e cada leitura traz no máximo 100 pedidos: nesse caso os cards contam no máximo 100. O card **Liberadas** conta também os pedidos que aparecem como "Liberado" por serem do status antigo APROVADO, mas ao clicar nele a lista traz só os que estão gravados como LIBERADO.

Se a contagem do card **Em arte** ou do **Arte Aprovada** falhar, o card mostra **—** e o aviso "Não foi possível contar. Atualize a página para tentar de novo." no lugar do número. Se a própria lista falhar, ela mostra **Não foi possível carregar os pedidos** em vez de "Nenhuma proposta encontrada". Em nenhum dos dois casos a tela tenta de novo sozinha: a nova leitura acontece quando você atualiza a página, muda um filtro ou faz uma ação na lista.

### Procurar um pedido

1. Digite no campo **Buscar por número, cliente, CPF/CNPJ, ID do cliente, nota fiscal, atendente ou evento**. A lista atualiza sozinha depois de uma pequena pausa na digitação. Enquanto a busca está em andamento, o campo mostra **Buscando...** e a lista fica em carregamento; "Nenhuma proposta encontrada" só aparece depois que a resposta chega.
2. A busca procura na base inteira por: número do pedido, código do cliente, nome do cliente (a razão social gravada no pedido e o nome fantasia que a lista mostra), CPF ou CNPJ do cliente, nome do atendente, nome de quem está indicado para a nota fiscal e nome do evento. Não importa maiúscula ou minúscula, acento, espaço sobrando nem digitar só parte do nome: "grafica rapida", "GRÁFICA RÁPIDA" e "afica rap" acham os mesmos pedidos.
3. Para achar pelo CPF ou CNPJ, digite um trecho do número, com ou sem ponto, traço e barra: "123.456" e "123456" acham o mesmo cliente. Sem pontuação, a busca pelo documento começa a partir de 6 dígitos (com menos, o número é tratado como número de pedido); com ponto, traço ou barra, 4 dígitos já bastam. O documento não aparece em nenhuma coluna da lista.
4. Com texto na busca, o período deixa de valer (os cards passam a mostrar "Soma em todos os períodos") e os pedidos entregues e os testes encerrados voltam a aparecer.
5. Para voltar ao normal, clique em **Limpar filtros**.

### Filtrar a lista

Cada filtro da barra tem um título pequeno acima dele, com o nome do que ele filtra: **Status**, **Modelo**, **Produto**, **Vendedor**, **Cobrança** e **Período**. Embaixo do título fica o valor escolhido, como "Todos status" ou "15 dias".

1. **Status**: a tela abre em **Ativos**, que mostra tudo o que está em andamento: ficam de fora ENTREGUE, EM TRANSITO e CANCELADO e os pedidos dos modelos Avulso e Encerrados. Se você escolher um modelo no filtro **Modelo** (inclusive Avulso ou Encerrados), os pedidos daquele modelo aparecem, ainda sem entregues, em trânsito e cancelados. Com texto na busca, **Ativos** não esconde nada: você acha o pedido pelo número ou pelo nome mesmo que esteja entregue ou seja avulso. **Todos status** não recorta por status. **Todos, inclusive cancelados** é o mesmo, com os cancelados junto. Escolha um status para ver só os pedidos nele; **Cancelado** mostra só os cancelados. A opção EM ARTE traz todos os que têm "/ EM ARTE" no status. Escolher um status desliga o card que estiver ligado.
2. **Todos modelos**: AVULSO, PROPOSTA ou ENCERRADOS (teste). Esta última mostra só os pedidos de teste encerrados.
3. **Todos produtos**: abre uma lista com busca por **Código ou nome**. Mostra os pedidos que têm pelo menos um item daquele produto. Só os produtos ativos aparecem, na lista e na pesquisa; produto inativo fica de fora, então os pedidos antigos dele não são achados por este filtro. Um link antigo que traga um produto inativo volta sozinho para **Todos produtos**.
4. **Todos vendedores**: escolha um atendente. As opções são os usuários marcados como vendedor no cadastro de usuários, em ordem alfabética, e não mudam com o status, os outros filtros nem a página. Quem tem o escopo restrito (só vê o que é dele) vê só o próprio nome. Um link antigo com um vendedor que não está no cadastro continua funcionando: o nome aparece como opção. Quem tem pedidos mas não está marcado como vendedor (por exemplo, um diretor) não aparece na lista; para achar os pedidos dele, use a busca.
5. **Todas cobranças**: escolha a forma de pagamento, na ordem **PIX**, **Boleto**, **Cartão de crédito**, **E-Faturado**, **E-Crédito**, **E-Retrabalho**, **E-Amostra** e **E-Permuta**. A lista mostra os pedidos com cobrança daquela forma. **Cartão de crédito** inclui também o cartão antigo, usado até abril de 2026. **E-Faturado** inclui os pedidos gravados com a grafia antiga "E-Faturado". Conta só cobrança não cancelada: o pedido que só tem a cobrança cancelada daquela forma não aparece. O filtro respeita o **Período** escolhido, como a lista sem filtro, com as páginas normais: em **15 dias**, mostra os pedidos alterados nos últimos 15 dias que têm cobrança daquela forma. Para procurar em outro mês, troque o período. A procura considera todos os pedidos do período (até 12/11/2026 o PIX e o Cartão enxergavam só parte deles).
6. **Período**: a tela abre em **15 dias**, que traz os pedidos alterados nos últimos 15 dias (não os criados). As outras opções são os seis últimos meses e trazem os pedidos criados naquele mês.
7. Os filtros se combinam. **Limpar filtros** devolve tudo ao padrão, inclusive o Status em **Ativos**. Um link antigo com `status=TODOS` continua mostrando todos os status; um link sem status abre em **Ativos**.

Os filtros ficam guardados no endereço da página: continuam valendo ao atualizar a tela, ao sair e voltar, e num link copiado para outra pessoa.

### Ler a ordem e as cores da lista

A lista vem em grupos, nesta ordem. Dentro de cada grupo, vem primeiro o pedido cujo status mudou por último.

1. **Revisão atendente**, com fundo azul claro. É a fila que trava o fluxo, por isso fica no topo.
2. **Financeiro liberado** (inclusive os que ainda estão em arte), exceto avulsos, com fundo verde claro e o valor em verde.
3. **Aguardando financeiro**, com fundo amarelo, a mesma cor da linha na Conferência.
4. **Pago / A liberar**, com fundo azul bem claro.
5. Os demais, sem cor.

Com o card **Em arte** ligado, a ordem passa a ser primeiro pelo Status Arte, e dentro de cada um vale a ordem acima:

1. Pendente Informação, com fundo vermelho forte.
2. Enviar Arte, com fundo laranja.
3. Em Alteração.
4. Corrigir Dados.
5. Em Aprovação.
6. Apr Parcial e Aprovado Parcial.
7. Em Arte.
8. Os demais.

Pedido de **retrabalho** (criado como **Retrabalho** pelo **Duplicar proposta**, ou com cobrança E-Retrabalho que não foi cancelada) aparece com contorno vermelho, o número do pedido em vermelho e o selo **Retrabalho de #<original>** (o pedido de onde ele nasceu; só **Retrabalho** quando não há original gravado) logo abaixo do número, na tabela e no cartão do celular, nos temas claro e escuro. E-Amostra e E-Permuta não ganham esse destaque. No filtro **Cobrança**, a opção **E-Retrabalho** continua pela cobrança: lista os pedidos com cobrança E-Retrabalho não cancelada em qualquer fase, inclusive Entregue, Em trânsito e Cancelado: com ela o status **Ativos** e o corte padrão de Entregue e Cancelado não escondem nada. As outras escolhas (modelo, vendedor, produto) continuam valendo e, como toda opção do filtro Cobrança, ela respeita o **Período** escolhido.

No celular a lista vira cartões, e só a revisão atendente ganha fundo azul. O cartão mostra o status do pedido e, quando o pedido tem arte, o selo **Arte** com a situação dela, o mesmo da coluna Status Arte.

### Ler as colunas e saber para onde cada clique leva

1. **N°**: número do pedido.
2. **id - Cliente**: código e nome fantasia do cliente (ou a razão social, quando não há fantasia). Sem cliente cadastrado aparece a marca "Sem cadastro". Abaixo podem aparecer "Nota fiscal:" com o nome de quem vai receber a nota, quando é outra pessoa que não o cliente, e o nome do evento, quando o pedido tem arte. Clicar nesta coluna abre o cadastro do cliente; sem cadastro, abre a proposta.
3. **Status**: o status do pedido, sem o complemento de arte (a situação da arte fica na coluna **Status Arte**), e, abaixo, a data e a hora da última mudança de status (ou a data de criação, se o status nunca mudou). Podem aparecer ainda: o selo **Pago / A liberar** (o cliente pagou e o financeiro ainda não confirmou; quando o status é "Aguardando", ele aparece no lugar do status), o texto "Nota emitida · nº", e as marcas "teste encerrado", "faturado fora do Vibe" e "Compl. de #" (pedido complementar de outro).
4. **Tipo cobrança / Valor total**: o tipo de cobrança ("Não gerada" quando ainda não há cobrança), o valor total e, abaixo, a data e a hora do registro de pagamento mais recente. Clicar abre a proposta na aba Pagamentos.
5. **Atendente**: o atendente e, abaixo, o designer, quando o pedido tem arte.
6. **Status Arte**: a situação da arte e, abaixo, a data e a hora da última mudança dela. Fica vazio em pedido sem arte. O botão ao lado, quando existe, abre o painel do cliente em nova aba.
7. **Envio**: o transporte do pedido (SEDEX, RETIRADA, a transportadora, o motoboy); "—" em pedido antigo sem essa informação. Abaixo, em toda linha que tem, aparece a previsão de envio com data e hora (a do boletim de produção); sem previsão, não aparece nada. Clicar abre a proposta na aba Fretes.
8. **Ações**: o botão do chat interno (muda de cor com mensagem não lida, pendência ou recusa, e mostra a quantidade de não lidas), o botão de baixar a DANFE (quando há nota autorizada; com mais de uma nota ele abre a lista para escolher) e o menu da linha.

Clicar em qualquer outro ponto da linha abre a proposta em edição, na aba Produtos (na aba Pagamentos, se for avulsa).

As datas pequenas aparecem como dia/mês e hora, no horário de Brasília.

### Usar o menu de ações da linha

1. **Ver proposta**: abre a proposta só para leitura.
2. **Ver chat interno**: abre o chat do pedido. Mostra quantas mensagens não lidas há.
3. **Editar proposta**: abre a proposta em edição.
4. **Duplicar proposta**: abre a janela **Duplicação ou Retrabalho?**. Escolha o motivo (não pode ser trocado depois; **Cancelar** não cria nada); a cópia é criada e abre em edição. Em pedido que já é cópia, só aparece **Retrabalho**. A cópia traz da original os produtos, os modelos (com a mesma numeração e a arte pendente), o faturado, o endereço, o contato, as observações e a modalidade de frete; a cotação, a cobrança e a arte não vêm. O passo a passo está na página da Proposta.
5. **Criar Complemento**: abre a confirmação para criar um pedido novo do mesmo evento. Aparece só em proposta que não é avulsa, não é ela mesma um complemento e está entre LIBERADO e EXPEDICAO.
6. **Copiar proposta informal**: copia o resumo do pedido, pronto para colar no WhatsApp.
7. **Link pgto. externo**: copia o link da área do cliente para pagamento.
8. **Gerar PDF da proposta**: gera o PDF e abre em nova aba.
9. **Gerar OC**: gera a OC do pedido e abre em nova aba. Mesmo conteúdo do PDF, com o título "Autorização de faturamento", a entrega, o envio e o campo de assinatura do cliente. As exigências são as mesmas do PDF.
10. **Abrir DANFE (PDF)** e **Baixar XML**: aparecem quando o pedido tem nota autorizada.
11. **Gerar cobrança**: abre a geração de cobrança. Não aparece em pedido sem cliente cadastrado.
12. **Confirmar Conferência**: aparece só para administrador, no pedido que tem cobrança na Fila de Conferência (paga e ainda não conferida, ou faturado a vencer já autorizado). É a mesma ação da tela Conferência: abre a janela **Confirmar Liberação Operacional**, e **Confirmar Liberação** grava a conferência pela rota oficial, que confere a permissão no servidor. Com mais de uma cobrança na Fila, o menu traz uma opção por cobrança, com a forma e o valor. Depois de confirmar, a lista atualiza e a opção some do pedido. Se a cobrança já foi conferida por outra pessoa, o sistema avisa e só atualiza a lista.
13. **Cancelar proposta**: abre a janela de cancelamento, que exige o **Motivo do Cancelamento**.
    **Registrar devolução e cancelar pedido** (logo acima, só super administrador): para o pedido já pago cujo dinheiro foi devolvido pelo banco. Veja "Registrar a devolução e cancelar o pedido".
14. **Liberar para Produção**: aparece para quem tem a permissão "Liberar para Produção", em pedido não avulso que está em REVISAO ATENDENTE e ainda não foi liberado. Depois de liberado, no lugar dela fica o aviso **✓ Liberada para produção**, que não é clicável, e o item **Aviso: pedido em produção**.
15. **Rastrear objeto**: aparece quando o despacho é pelos Correios e já existe código de rastreio.
    **Ver conhecimento**: aparece quando o despacho é por transportadora ou motoboy e o conhecimento já foi preenchido na Expedição. Mostra o número e deixa copiar, sem consultar os Correios.
16. **Encerrar teste** ou **Reabrir (desfazer encerramento de teste)**.
17. **Voltar para a Fila de Faturamento (desfazer nota emitida fora do Vibe)**: aparece só no pedido com a marca "faturado fora do Vibe".
18. **Enviar para Fila de Faturamento**: para pedido que só precisa da nota e depois é marcado como entregue, sem produção. Vale também em pedido **Liberado** (APROVADO ou LIBERADO no banco, o caso da cobrança confirmada que nunca passa por REVISAO ATENDENTE), desde que não esteja na fila nem na produção, não tenha OS, não tenha NF-e ou NFS-e autorizada e não esteja marcado como faturado fora do Vibe; o servidor confere e recusa dizendo o motivo. O status não muda. Aparece só para administrador, em pedido REVISAO ATENDENTE que ainda não está na fila nem na produção. Abre a janela **Enviar para Fila de Faturamento?** (o foco fica em **Cancelar**); ao confirmar, o pedido entra na Fila de Faturamento e **não passa pela Produção nem pela Expedição**: não aparece em nenhum dos dois painéis e o status continua REVISAO ATENDENTE. Nada muda em cobranças nem no boletim. Depois de enviado o item some, e **Marcar como entregue** passa a aparecer. Não existe "tirar da fila"; o nome de quem enviou e a data ficam registrados.
18. **Marcar como entregue**: aparece só para administrador, em pedido com status LIBERADO ou em pedido que foi só à Fila de Faturamento (REVISAO ATENDENTE, enviado à fila, fora da produção); a mesma ação existe na Fila de Faturamento. Vale também no pedido **Liberado** que no banco ainda está como APROVADO (o legado de Liberado), desde que não esteja liberado para a produção, não tenha OS e não tenha NF-e ou NFS-e autorizada; nesses casos o sistema recusa dizendo o motivo. Administrador aqui é quem tem a marca de administrador no cadastro do usuário (Administrador ou Super Administrador), não o perfil: a tela e o servidor usam o mesmo teste. Abre a janela **Marcar como entregue?**; ao confirmar, o status vira ENTREGUE e a **data de entrega** gravada é a de hoje (dia de São Paulo; se o pedido já tinha data de entrega, ela é mantida). O pedido sai de **Ativos** e segue a regra normal de saída da Expedição (aparece lá como entregue por 30 dias). Não mexe em faturamento, cobranças, boletos, Conta Corrente nem Conferência: se o pedido esperava nota, ele continua na Fila de Faturamento, agora com o status Entregue, que lá é só informação. **Não existe desmarcar** por aqui. Seu nome e a data ficam registrados no histórico de status. Apertar de novo num pedido que já está ENTREGUE não grava nada.
19. **Retirar da Produção**: último item do menu, só em pedido em REVISAO PRODUCAO. Retirar da Produção **devolve o pedido ao atendente**: ele sai da fila de Produção e o status volta para REVISAO ATENDENTE, juntos. Só vale em pedido em REVISAO PRODUCAO que ainda não tem OS; de EM PRODUCAO em diante, ou com OS, quem devolve o pedido é a produção e o sistema recusa com essa mensagem. Antes de retirar, uma janela explica o que acontece (o foco fica em **Cancelar**), e o nome de quem retirou e a data ficam registrados. Retirar de novo um pedido que já voltou ao atendente não grava nada.

### Liberar um pedido para a produção

1. Clique no card **Revisão atendente** para ver a fila.
2. No menu da linha, clique em **Liberar para Produção**.
3. A janela **Liberar proposta para Produção?** traz o aviso de sempre e pergunta "Enviar mensagem ao cliente avisando que o pedido entrou em produção?". Logo abaixo aparece o contato responsável do pedido (nome e WhatsApp) e a conversa do ChatGuru que vai receber: "Vai para a conversa do ChatGuru: {nome no ChatGuru} · {número}". Se a proposta tem conversa escolhida na aba Artes (o Comprador), é ela que aparece. Sem ela, quando o WhatsApp do contato casa com várias conversas do cliente, ou com nenhuma, a janela lista as conversas para marcar (uma, várias ou **Todas**) e o **Liberar e enviar** só acende depois de marcar. Se o pedido já recebeu esse aviso (por exemplo, voltou ao atendente e está sendo liberado de novo), aparece "Este pedido já recebeu o aviso de produção em {data}. Liberar e enviar manda a mensagem de novo."
4. Escolha:
   - **Liberar e enviar**: libera exatamente como antes e, só se a liberação der certo, manda pelo WhatsApp da Ideal (ChatGuru) o diálogo "Pedido em Produção", com o link de aprovação do próprio pedido. Manda também quando o pedido já tinha recebido o aviso. A janela continua aberta e mostra o resultado do aviso.
   - **Liberar sem enviar**: só libera, como antes.
   - **Cancelar**: não libera nem envia.
5. Se a liberação tiver pendência, aparece "Erro de Validação" com o motivo, e nada é enviado. Se tudo estiver certo, aparece "Proposta liberada" e o pedido passa para REVISAO PRODUCAO.
   Desde 14/11/2026 o pedido precisa ter um contato do ChatGuru (conversa marcada no bloco **3. Contatos do pedido** da aba Geral). Sem ele, a liberação é recusada com "Escolha o contato do pedido na aba Geral (Conversas do WhatsApp). Cliente sem conversa: cadastre a conversa no ChatGuru." Pedido antigo que já tinha a conversa escolhida na aba Artes passa. Desde 16/11/2026, se nada foi gravado e o cliente tem uma única conversa no ChatGuru (a que a aba Geral mostra como "única conversa"), a liberação grava essa conversa como principal e segue, inclusive com número de fora do Brasil. Com duas ou mais conversas, alguém escolhe na aba Geral. A liberação automática de pedido de prateleira segue a mesma regra: sem contato, o pedido fica em REVISAO ATENDENTE e o chat do pedido diz o motivo.
6. Se o aviso falhar, a liberação continua valendo. A janela mostra o motivo e oferece **Reenviar** (pede confirmação) e **Ver conversas do cliente**, para escolher outra conversa. Para mandar depois, use **Aviso: pedido em produção** no menu da linha do pedido liberado.

Regras do aviso, as mesmas do aviso de pedido pronto da Expedição:

- **Em produção (desde 10/11/2026, 15:30)**: o aviso vai para a conversa do cliente no ChatGuru, como o aviso de pedido pronto da Expedição. O modo teste foi desligado e saíram o "Envio de aviso de produção em ajuste" (de 09/11 a 10/11/2026) e o modo homologação (10/11/2026), que mandava a mensagem para a conversa de teste do Edison. As homologações feitas ficaram registradas como teste e não contam como aviso: o pedido que teve homologação recebe o aviso de verdade normalmente, sem o "já recebeu o aviso".
- **Risco com o envio de arte**: O Vibe e o envio de arte do Imposition ainda não usam a mesma trava por conversa (decisão da diretoria, risco aceito). Se os dois mandarem para a mesma conversa quase ao mesmo tempo, a mensagem pode sair com um campo gravado pelo outro envio, por exemplo o link de outro pedido.
- **Link do pedido**: o modelo da mensagem usa o link de aprovação do cliente. Antes de executar o diálogo, o Vibe grava na conversa o link do próprio pedido (o mesmo link ativo que o Imposition usa). Desde 10/11/2026 grava só o final do link, no formato número do pedido e token (por exemplo, 24880-30b9b9), igual ao envio de arte do Imposition: o começo `https://imposition.ai-ideal.com.br/cliente/` já está fixo no modelo da mensagem. Prova: homologação do 25006 às 15:03:01 de 10/11/2026, na conversa de teste. Pedido sem link ativo não envia: aparece "Pedido sem link de aprovação".
  Desde 13/11/2026 (v26) o final leva a âncora da aba Arte, por exemplo 25220-h42mny#arte. Isso vale só para este aviso: o envio de arte do Imposition grava o link do jeito dele, sem mudança. Quem decide a aba é o portal do cliente (Imposition): com a arte ainda não aprovada, abre na aba Arte; com a arte aprovada, o portal pula para a próxima etapa pendente (Entrega, Nota ou Orçamento) e mostra o botão **Ver minha arte**. Sem a âncora, o portal faz o mesmo, porque a aba inicial dele já é a Arte. Conferido em 13/11/2026 nos pedidos de teste 24880 e 25172 (arte aprovada): os dois abriram em Orçamento.
- Abrir de novo a janela do aviso não manda segunda mensagem; só **Reenviar** (confirmado) ou uma nova liberação com **Liberar e enviar** manda outra.
- Dois avisos para o mesmo WhatsApp nunca correm juntos. Se o ChatGuru não confirmar, o aviso fica em **resultado desconhecido** e o WhatsApp fica travado para novos avisos (deste e da Expedição) até o Administrador conferir no ChatGuru e usar **Liberar número**.
- O aviso vai para a conversa do cliente no ChatGuru (remetente 3478). Desde 11/11/2026, se a proposta tem uma conversa escolhida na aba Artes (o **Comprador** que recebe a arte), o aviso vai direto para ela, sem comparar telefone, enquanto ela continuar sendo do cliente no ChatGuru. Sem ela, a conversa é escolhida pelo DDD e pelos 8 últimos dígitos do WhatsApp do contato responsável. O cadastro do contato não é alterado. Regra completa em [Expedição](expedicao.md), "Para qual conversa vai o aviso". Cliente sem nenhuma conversa: "Cliente sem conversa no ChatGuru (remetente 3478)" e o **Liberar e enviar** fica apagado.
- Se o ChatGuru recusar pelo número, aparece "Número não encontrado no ChatGuru: {número}" e **Ver conversas do cliente**, para escolher outra conversa e reenviar.
- **Modo teste**: desligado desde 10/11/2026. Só se liga pela variável do servidor, nunca pela tela. Ligado, só o pedido do cliente de teste (#14) envia para a própria conversa, e o de qualquer outro cliente vai em homologação para a conversa de teste "Edison Junior - 14".
- O Administrador vê também a resposta do ChatGuru (código e texto, sem a chave nem os dados do contato).

### Liberar a nota antecipada (nota antes do pagamento)

Para o cliente que só paga mediante a nota. Só administrador, Super Administrador ou quem tem a permissão "Liberar para Nota Fiscal"; o servidor confere a mesma permissão.

1. No menu da linha do pedido em AGUARDANDO — fora da fila e da produção, sem a marca "faturado fora do Vibe" —, clique em **Liberar nota antecipada (Fila de Faturamento)**.
2. O pedido entra na Fila de Faturamento antes do pagamento, e a NF-e sai pelo **Emitir NF-e (produto)**, em Notas fiscais. Status, produção e cobranças ficam como estavam; quem liberou fica na linha do tempo.
3. Para tirar da fila, clique em **Desfazer nota antecipada**, no mesmo menu.
4. Quando a nota antecipada já foi emitida fora do Vibe, a marca é feita na **Fila de Faturamento**, pelo botão **FATURAR PF** da linha do pedido, que pede o **Número da nota \*** — não há mais essa ação neste menu. Para marcar um pedido em AGUARDANDO, ele precisa estar na fila antes: é o **Liberar nota antecipada (Fila de Faturamento)** que o põe lá. O passo a passo está em [Notas fiscais](notas-fiscais.md). Para desfazer, volte a este menu e clique em **Voltar para a Fila de Faturamento (desfazer nota emitida fora do Vibe)**.

A liberação é recusada quando já existe NF-e de venda autorizada ou em processamento; o **Desfazer nota antecipada** é recusado quando já existe NF-e de venda, inclusive rascunho.

### Registrar a devolução e cancelar o pedido

Use quando o cliente já pagou por PIX, boleto ou cartão e o dinheiro foi devolvido pelo aplicativo do banco. O Vibe **não devolve dinheiro**: ele só registra a devolução e cancela o pedido.

1. Faça a devolução no aplicativo do banco e guarde o e2eId da devolução ou o comprovante.
2. No menu da linha do pedido, clique em **Registrar devolução e cancelar pedido**. A janela lê as cobranças do pedido; se nenhuma estiver paga por PIX, boleto ou cartão, ela avisa que não há o que devolver.
3. Na janela **Registrar devolução e cancelar pedido**, confira a **Cobrança devolvida** e o **Valor devolvido**, que é sempre o valor total da cobrança (não há devolução parcial).
4. Informe a **Data da devolução** (hoje ou antes, nunca antes do pagamento), o **e2eId da devolução** (32 letras e números) e/ou a **Identificação do comprovante**, e o **Motivo \***. É preciso preencher o e2eId, o comprovante ou os dois.
5. Se o pagamento foi confirmado em mês já fechado, marque a confirmação de que o faturamento daquele mês vai mudar.
6. Clique em **Registrar devolução e cancelar pedido**.

A cobrança e o pedido ficam cancelados, e o valor sai do faturamento, do Relatório de vendas pagas, da comissão, da Curva ABC, do ranking e do Dashboard. O **Histórico** do pedido registra quem registrou, a data da devolução, o valor, o e2eId ou o comprovante e o motivo. Registrar de novo a mesma cobrança não grava nada: a janela avisa que a devolução já estava registrada.

O sistema recusa, sem gravar nada e dizendo o motivo, quando o pedido tem nota fiscal autorizada (cancele a nota antes), já foi para a produção ou além, ou tem despacho; tem outra cobrança ativa; é pedido complementar ou tem complemento aberto; usou E-Crédito; ou quando a cobrança é de forma sem dinheiro recebido (E-Faturado, E-Crédito, E-Amostra, E-Retrabalho, E-Permuta), ou o e2eId já foi usado em outra devolução.

### Achar o que a lista esconde

1. **Entregues**: escolha ENTREGUE no filtro de status, digite algo na busca ou, em **Todos status**, ligue o card **Pedidos**. Em **Ativos**, o card não traz entregues.
2. **Testes encerrados**: escolha **ENCERRADOS (teste)** no filtro de modelos, ou digite algo na busca. Eles aparecem com a marca "teste encerrado".
3. **Pedidos de outro mês**: troque o período, ou use a busca ou um filtro de status, modelo, vendedor ou produto, que passam a procurar em todos os períodos. O filtro **Cobrança** não muda o período.
4. **Cancelados**: não aparecem nesta lista. O filtro de status não tem a opção CANCELADO e a busca não os traz.

### Mudar de página

1. A lista traz 100 pedidos por página. O rodapé mostra "Página X de Y", quantas propostas há na página e o "Total de propostas encontradas".
2. Use **Anterior** e **Próxima**.

## Regras e bloqueios

- O total de cada pedido na lista é calculado em centavos exatos, com a mesma conta da proposta, da aba Pagamentos e da trava de despacho da Expedição: cada item ao centavo, o desconto da tabela especial sobre a soma, e o total arredondado ao centavo (meio centavo para cima). Veja a regra em [Proposta: aba Pagamentos](proposta-pagamentos.md).
- Proposta cancelada nunca aparece em card nenhum, nem na contagem nem na lista do card.
- A lista padrão (**Ativos**) esconde os pedidos cancelados, os entregues, os em trânsito, os avulsos e os testes encerrados. Entregue já saiu do fluxo; teste encerrado não é pedido de verdade. Para ver tudo, escolha **Todos status** (que ainda esconde cancelados, entregues e testes encerrados) ou busque pelo número.
- O pedido cancelado aparece de três jeitos: pelo número exato do pedido ou do cadastro na busca (em qualquer data, com o aviso **Busca em todas as datas**), pelo status **Cancelado** ou por **Todos, inclusive cancelados**. A busca por nome continua sem cancelados, e os cards nunca contam cancelados.
- Os seis cards contam o período inteiro, e não só a página carregada. Ligar ou desligar um card não muda os números dos outros. O único caso em que eles contam menos é o da busca ou de filtro de modelo, produto ou vendedor, em que cada leitura traz no máximo 100 pedidos (veja "Entender os cards do topo").
- Com busca ou com um status específico, modelo, produto ou vendedor escolhido, o período é ignorado e a lista traz no máximo 100 pedidos, sem outras páginas. Se o que você procura não aparecer, refine a busca. O filtro **Cobrança** sozinho não entra nessa regra: segue o período e pagina normalmente.
- O período **15 dias** olha a data da última alteração do pedido; os meses olham a data de criação. Por isso um pedido antigo que foi mexido esta semana aparece em 15 dias e não aparece no mês atual.
- A lista não mostra mais o complemento de arte no status do pedido ("/ EM ARTE" e "/ Arte aprovada"): aparece só "Novo", "Aguardando" ou "Liberado", e a arte fica na coluna Status Arte. O complemento continua existindo no status do pedido, e é por ele que valem o card **Liberadas** e a opção EM ARTE do filtro, citados abaixo; ele segue visível na tela da proposta.
- O card **Em arte** olha o Status Arte, e não o "/ EM ARTE" do status do pedido. Os dois podem divergir: um pedido pode mostrar "/ EM ARTE" no status e estar fora do card, e o contrário.
- O card **Liberadas** não conta os pedidos "Liberado / EM ARTE". Eles aparecem em **Em arte**, se o Status Arte for um dos que entram naquele card.
- O selo **Pago / A liberar** não muda o status do pedido: ele continua "Aguardando" até o financeiro confirmar. O selo existe para ninguém mexer na proposta achando que o dinheiro não entrou. Na lista, o pedido pago a conferir mostra só **Pago / A liberar**, sem o "Aguardando" ao lado.
- Não dá para liberar para a produção um pedido que não está em REVISAO ATENDENTE, que é avulso ou que já foi liberado. A liberação também é recusada se houver pagamento não confirmado, arte que não está APROVADO ou produto cuja quantidade vendida não bate com a soma dos lotes.
- **Retirar da Produção** não é o contrário inofensivo de liberar: o pedido sai da fila de Produção e volta ao atendente, que precisa liberá-lo de novo, mesmo que o cliente já tenha pago. Por isso a ação fica no fim do menu e abre uma janela que explica isso, com o foco em **Cancelar**. Até 13/10/2026 ela só desligava a fila e deixava o status em REVISAO PRODUCAO, e o pedido ficava parado sem saída pela tela.
- **Retirar da Produção (nota emitida)**, desligado: Pedido com **nota fiscal emitida** (NF-e ou NFS-e autorizada, de produção, inclusive nota de remessa) não volta ao atendente: o item aparece desligado, com "(nota emitida)", e ao passar o mouse mostra qual nota trava. Cancele a nota em Fiscal › Notas Fiscais e a ação volta a funcionar. Nota cancelada, com erro, pendente ou de homologação não trava.
- Não dá para cancelar uma proposta sem informar o motivo, nem enquanto ela tiver pedido complementar aberto. Cobrança já paga ou título já liquidado também bloqueiam o cancelamento. A exceção são E-Amostra, E-Retrabalho e E-Permuta, que não movimentam dinheiro e não impedem o cancelamento: quando todas as cobranças ativas são desses tipos, o administrador cancela em qualquer status e os demais só em AGUARDANDO; nota fiscal autorizada, produção e expedição continuam impedindo. As cobranças pendentes (e essas três) são canceladas junto com a proposta.
- Se a intenção é só refazer a cobrança, não cancele a proposta: na janela de cancelamento use **Cancelar só a cobrança** (ou **Ver cobranças na aba Pagamentos**, quando há mais de uma). O pedido continua de pé e o saldo reabre. Se a cobrança é um PIX não pago da Ideal Gráfica ou da E3 Brindes e a janela recusa o cancelamento por nota fiscal autorizada, o aviso **Não é possível cancelar agora** oferece **Trocar forma de pagamento**, ao lado de **Ir para Notas Fiscais**: o PIX vira Faturado (ou E-Permuta, E-Amostra, E-Retrabalho, E-Crédito) com o mesmo valor e a nota continua como está. Passo a passo em [Proposta: aba Pagamentos](proposta-pagamentos.md).
- Pedido complementar só é aceito em proposta paga integralmente, não avulsa, ainda não despachada e sem outro complemento aberto. O sistema confere isso na hora de criar e mostra o motivo da recusa na própria janela.
- Não dá para gerar PDF, OC nem cobrança de pedido sem cliente cadastrado.
- Não dá para gerar cobrança de proposta que já foi totalmente cobrada.
- **Gerar cobrança**, **Confirmar Conferência** e **Cancelar proposta** só abrem depois que a lista completa de cobranças termina de carregar. Ao clicar, aparece por alguns segundos a janela "Carregando as cobranças…", com **Cancelar**; a janela da ação só aparece depois. A lista de Pedidos em si não carrega as cobranças ao abrir (desde 15/10/2026), por isso essa espera acontece no clique.
- Encerrar um teste tira o pedido da Produção, do Kanban, da fila de impressão e da Expedição. Ele continua nesta lista, com a marca, e segue contando no faturamento. Esta é a única tela de onde dá para reabrir.
- A busca por nome de quem recebe a nota fiscal, por nome fantasia do cliente e por nome do evento precisa de pelo menos duas letras e é desligada quando o termo é comum demais (casa com 200 nomes ou mais). A busca pelo CPF ou CNPJ também é desligada quando o trecho casa com 200 clientes ou mais; digite mais dígitos. A busca por número, pela razão social do cliente gravada no pedido e por atendente continua funcionando.

## O que não confundir

- **Pedidos** (menu) e **Produção** (menu): Pedidos é esta lista de propostas, no endereço `/orcamentos`; Produção é o painel das ordens de serviço, no endereço `/pedidos`.
- Título "Orcamentos" e item de menu **Pedidos**: são a mesma tela; o menu mudou de nome e o título do cabeçalho não.
- Card **Pedidos** e o "Total de propostas encontradas" do rodapé: o card conta o período inteiro sem considerar um status específico escolhido; o rodapé dá o total da lista como está filtrada.
- Card **Em arte** e opção EM ARTE do filtro de status: o card olha a coluna Status Arte; o filtro olha o "/ EM ARTE" escrito no status do pedido.
- Card **Arte Aprovada** e status "Novo / Arte aprovada" ou "Aguardando / Arte aprovada": o card olha o Status Arte (APROVADO ou Dados Pendentes) de pedido ainda não liberado para a produção; os outros são status do pedido.
- Card **Liberadas** e linha verde: o card conta só o status exatamente "Liberado"; a linha verde vale para todo pedido não avulso com financeiro liberado, inclusive "Liberado / EM ARTE".
- Card **Liberadas** e **✓ Liberada para produção**: o primeiro é a liberação do financeiro (status "Liberado"); o segundo é o pedido que já entrou na fila da produção.
- **Enviar para Fila de Faturamento** e **Liberar para Produção**: enviar põe o pedido só na Fila de Faturamento, sem produção; liberar põe na produção e na fila. Se um pedido enviado à fila for liberado depois, ele entra na produção normalmente (status REVISAO PRODUCAO) e continua na fila.
- **Liberar para Produção** e **Retirar da Produção**: são ações opostas; retirar devolve o pedido ao atendente (REVISAO ATENDENTE), fora da fila, mesmo pago.
- Card **Revisão atendente** e status REVISAO PRODUCAO: o primeiro espera o atendente liberar; o segundo já foi liberado e está com a produção, e conta no card **Em produção**.
- Selo **Pago / A liberar** e status "Liberado": o selo diz que o cliente pagou e o financeiro ainda não confirmou; "Liberado" é depois da confirmação.
- Linha amarela (Aguardando financeiro) e linha azul bem claro (Pago / A liberar): as duas vêm da situação da cobrança na Conferência; se o pedido tem cobranças nas duas situações, vale Aguardando financeiro.
- Linha azul clara (revisão atendente) e linha azul bem claro (Pago / A liberar): a primeira é pelo status do pedido e fica no topo; a segunda é pela cobrança e fica no quarto grupo.
- Fundo laranja da linha (Enviar Arte) e card **Em arte** laranja: a linha fica laranja por Enviar Arte, e vermelha por Pendente Informação, só com o card ligado; o card fica laranja quando há pedido em Pendente Informação ou Corrigir Dados.
- **Cancelar proposta** e **Registrar devolução e cancelar pedido**: a primeira recusa o pedido com cobrança paga; a segunda é para esse caso, depois que o dinheiro foi devolvido pelo banco.
- **Cancelar proposta** e **Cancelar só a cobrança**: a primeira encerra o pedido e não tem volta; a segunda mantém o pedido e reabre o saldo para uma cobrança nova.
- **Encerrar teste** e **Cancelar proposta**: encerrar teste só esconde o pedido das listas operacionais, sem mudar o status, e pode ser desfeito; cancelar é irreversível.
- **Encerrar teste** e **Retirar da Produção**: encerrar teste não mexe na liberação do pedido; retirar desfaz a entrada na fila da produção e devolve o pedido ao atendente.
- **Ver proposta** e **Editar proposta**: a primeira abre para leitura; a segunda abre em edição, que é também o que o clique na linha faz.
- **Duplicar proposta** e **Criar Complemento**: duplicar cria uma cópia independente; o complementar nasce sem itens, vinculado ao pedido original, e sai junto com ele na Expedição.
- **Abrir DANFE (PDF)** do menu e o ícone de DANFE da linha: o menu abre só a nota que representa o pedido; o ícone lista todas as notas autorizadas, inclusive complementar e remessa.
- Período **15 dias** e os meses: 15 dias olha quando o pedido foi alterado; os meses olham quando foi criado.
- Data abaixo do valor e data abaixo do status: a primeira é do último registro de pagamento; a segunda é da última mudança de status.
- Coluna **Envio** e modalidade do frete: Envio mostra o transporte (SEDEX, RETIRADA, transportadora, motoboy); a modalidade (RETIRA, FOB, CIF) não aparece nesta lista.
- **N°** e o código antes do nome na coluna **id - Cliente**: o primeiro é o número do pedido; o segundo é o código do cliente.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Sem permissão para retirar da produção (propostas.release_producao)." | Seu perfil não tem a permissão "Liberar para Produção". | Peça a quem tem a permissão. |
| "Sem permissão para liberar para produção (propostas.release_producao)." | Seu perfil não tem a permissão "Liberar para Produção". | Peça a liberação a quem tem a permissão, ou peça ao administrador para incluí-la no seu perfil. |
| "O ChatGuru exige 2 minutos entre mensagens para a mesma conversa. Tente de novo em instantes." | Saiu outra mensagem para a mesma conversa há menos de 2 minutos. Nada saiu; a liberação continua valendo. | Espere 2 minutos e use **Reenviar** na janela ou em **Aviso: pedido em produção**. |
| "Pedido sem link de aprovação" | O pedido não tem link ativo de aprovação do cliente (o mesmo do Imposition). | Use **Liberar sem enviar**. O aviso só sai com o link do próprio pedido. |
| "Há um aviso sem confirmação para o WhatsApp {número}." | Outro aviso para o mesmo WhatsApp (de produção ou de pedido pronto) ficou em resultado desconhecido. | Avise o Administrador: ele confere no ChatGuru e usa **Liberar número**. |
| "O pedido {número} ainda não foi liberado para a produção. Nada foi enviado." | Tentativa de aviso antes da liberação. | Libere primeiro; o aviso sai depois. |
| "Cliente sem conversa no ChatGuru (remetente 3478)" | O cliente não tem conversa no WhatsApp da Ideal com o código dele no nome. | Use **Liberar sem enviar**. A conversa precisa existir no ChatGuru como "Nome - {código do cliente}". |
| "Nenhuma proposta encontrada" | Os filtros não trazem nenhum pedido, ou o pedido está escondido (entregue, teste encerrado, cancelado). | Clique em **Limpar filtros** e busque pelo número. Veja "Achar o que a lista esconde". |
| Busquei pelo valor ou pela OS Ideal e o pedido não veio | A busca na base inteira é por número, código e nome do cliente, CPF ou CNPJ do cliente, atendente, nome de quem recebe a nota e nome do evento. Valor e OS Ideal não fazem parte da busca. | Busque pelo número do pedido, pelo nome ou pelo CPF/CNPJ do cliente. |
| O número do card não bate com o total do rodapé | O card ignora o status específico escolhido no filtro Status, ou a leitura do período inteiro ainda não terminou (alguns segundos depois de abrir), ou há busca ou filtro específico ligado (no máximo 100 pedidos). | Espere os cards se acertarem, use **Ativos** ou **Todos status**, ou use o "Total de propostas encontradas" do rodapé. |
| "Geração de PDF bloqueada" | O pedido não tem cliente cadastrado. | Cadastre ou vincule um cliente à proposta e gere o PDF de novo. |
| "Empresa inválida" | A empresa da proposta não é aceita para gerar PDF ou OC. A grafia com ou sem acento não importa ("Gráfica", "Birô"). | Use Ideal Grafica, Ideal Biro ou E3 Brindes na proposta. |
| "Ação bloqueada: Esta proposta já foi totalmente cobrada (saldo restante é R$ 0,00)." | Tentativa de gerar cobrança em proposta sem saldo a cobrar. | Para refazer, cancele a cobrança existente na aba Pagamentos da proposta. |
| "Não foi possível conferir as cobranças" — "As cobranças desta proposta não carregaram." | Ao clicar em **Gerar cobrança**, a leitura das cobranças do pedido falhou. Sem saber o que já foi cobrado, a janela não abre. | Tente de novo em instantes. |
| "Não foi possível carregar as cobranças" | Ao abrir **Gerar cobrança**, **Confirmar Conferência** ou **Cancelar proposta**, a lista completa de cobranças falhou ou veio incompleta. A ação fica indisponível para não decidir com dados parciais. | Clique em **Fechar** e tente de novo em instantes. |
| "Erro de Validação: Pendências financeiras. Todos os pagamentos ativos precisam estar confirmados (Paid/A Vencer) e deve haver pelo menos um." | Liberação para a produção com pagamento ainda não confirmado, ou sem pagamento. | Aguarde a confirmação do financeiro e libere de novo. |
| "Erro de Validação: Pendências de arte. Todas as artes devem estar com status APROVADO." | Liberação para a produção com arte ainda não aprovada. | Conclua a aprovação da arte e libere de novo. |
| "Erro de Validação: O frete foi cotado para o CEP ... e a entrega é no CEP ... Atualize o frete antes de liberar." | O endereço de entrega mudou depois da cotação (desde 23/12/2026). Não há como passar por cima. Retirada, FOB e frete de valor zero não entram. | Na proposta, aba **Fretes**, clique em **Atualizar fretes**, escolha o frete, salve e libere de novo. |
| "Erro de Validação: O frete foi cotado para X kg e o pedido tem Y kg. Atualize o frete antes de liberar." ou "Erro de Validação: O frete deste pedido está desatualizado. Atualize o frete antes de liberar." | O pedido ficou mais pesado do que o peso com que o frete foi cotado, ou o frete está marcado como **Desatualizado** na aba Fretes (desde 19/12/2026, caso 26717). Não há como liberar por cima. Retirada, FOB e frete sem custo não entram. | Abra a proposta, escolha um frete novo na aba **Fretes**, salve e libere de novo. Se o total subiu, gere a cobrança da diferença antes. |
| "Erro de Validação: A quantidade vendida não bate com a soma dos lotes. Acerte os lotes antes de liberar para produção:" seguido dos produtos | A quantidade vendida de algum produto não bate com a soma dos lotes. | Acerte os lotes na aba Pedido da proposta e libere de novo. |
| "Erro de Validação: Status precisa ser REVISAO ATENDENTE." | O status do pedido mudou depois que a lista foi carregada. | Atualize a tela e confira o status do pedido. |
| "Você só pode duplicar proposta em que é o vendedor. Peça a um administrador ou a quem tem visão geral das propostas." | Tentativa de duplicar proposta de outro vendedor com perfil que vê só as próprias. | Peça a cópia ao vendedor da proposta, a um administrador ou a quem vê todas as propostas. |
| "Não é permitido duplicar uma proposta que já é cópia. Ela só pode gerar um retrabalho." | A proposta nasceu de um **Duplicar proposta** e foi pedida uma duplicação comum. | Duplique a proposta original ou escolha **Retrabalho**. |
| "Motivo obrigatório" | Tentativa de cancelar a proposta sem motivo. | Preencha o **Motivo do Cancelamento**. |
| "Esta proposta tem pedido complementar aberto" | A proposta tem um complemento que ainda não foi cancelado. | Cancele ou desvincule o complemento antes de cancelar a proposta. |
| "Não foi possível cancelar a proposta" | Há cobrança paga ou título liquidado, ou falta permissão. O motivo vem na mensagem. | Resolva o que a mensagem aponta, ou procure quem tem permissão para cancelar. |
| "A proposta não está paga integralmente", "A proposta já foi despachada" ou "Já existe um complemento aberto" | O pedido complementar foi recusado porque a proposta não cumpre as condições. | Leia o detalhe na janela e resolva a condição apontada. |
| "Sessão expirada. Entre novamente." | A sessão venceu ao copiar o link de pagamento externo. | Entre de novo no sistema e repita a ação. |
| "Não foi possível carregar os pedidos. Tente novamente." | Falha ao ler a lista. | Atualize a tela. Se continuar, avise o administrador. |

## Veja também

- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Produtos](proposta-produtos.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Proposta: aba Artes](proposta-artes.md)
- [Proposta: aba Pedido (Boletim Técnico & Lotes)](proposta-pedido.md)
- [Conferência](conferencia.md)
- [Produção (ordens de serviço)](producao.md)
- [Expedição](expedicao.md)
- [Notas fiscais](notas-fiscais.md)
- [Retrabalho: refazer um pedido](retrabalho.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/orcamentos/OrcamentosListPageReal.tsx`
- `src/features/cobrancas/tipos-cobranca.ts`
- `src/features/orcamentos/lib/filtro-cobranca-leitura.ts`
- `src/features/cobrancas/CobrancasSobDemanda.tsx`
- `src/features/orcamentos/lib/cobrancas-na-fila.ts`
- `src/features/orcamentos/lib/empresa-pdf.ts`
- `src/features/orcamentos/services/orcamentos.service.ts`
- `src/features/orcamentos/lib/padrao-busca.ts`
- `src/features/orcamentos/hooks/useOrcamentosReadOnlyData.ts`
- `src/features/orcamentos/mappers.ts`
- `src/features/orcamentos/components/FiltroProdutoDrop.tsx`
- `src/features/orcamentos/components/AvisoProducaoModal.tsx`
- `src/features/expedicao/services/aviso-pronto.client.ts`
- `src/features/expedicao/components/ConversasDoCliente.tsx`
- `supabase/functions/expedicao-pedido-pronto/index.ts`
- `supabase/migrations/20261107d_expedicao_aviso_pronto_evento.sql`
- `src/features/orcamentos/components/MarcarEntregueModal.tsx`
- `src/features/orcamentos/components/EnviarFilaFaturamentoModal.tsx`
- `src/features/orcamentos/lib/enviar-fila-faturamento.ts`
- `src/features/orcamentos/services/enviar-fila-faturamento.server.ts`
- `src/app/api/orcamentos/enviar-fila-faturamento/route.ts`
- `src/features/orcamentos/lib/nota-antecipada.ts`
- `src/features/orcamentos/services/nota-antecipada.server.ts`
- `src/features/orcamentos/services/nota-antecipada.client.ts`
- `src/app/api/orcamentos/nota-antecipada/route.ts`
- `src/features/orcamentos/lib/marcar-entregue.ts`
- `src/features/orcamentos/services/marcar-entregue.server.ts`
- `src/features/orcamentos/services/marcar-entregue.service.ts`
- `src/app/api/orcamentos/marcar-entregue/route.ts`
- `src/features/orcamentos/components/CancelPropostaModal.tsx`
- `src/features/cobrancas/RegistrarDevolucaoModal.tsx`
- `src/features/cobrancas/lib/devolucao-pagamento.ts`
- `src/app/api/cobrancas/registrar-devolucao/route.ts`
- `src/features/orcamentos/components/CriarComplementoModal.tsx`
- `src/features/orcamentos/services/prazo-envio-lista.service.ts`
- `src/features/orcamentos/services/rastreio-lista.service.ts`
- `src/features/orcamentos/lib/divergencia-lotes.ts`
- `src/features/area-cliente/lib/copiar-link-pagamento.ts`
- `src/components/common/BotaoDanfe.tsx`
- `src/components/common/ResponsiveList.tsx`
- `src/lib/formatters/status.ts`
- `src/constants/navigation.ts`
- `src/features/auth/usuarios.service.ts`
- `src/features/auth/redirect-utils.ts`
- `src/app/api/orcamentos/liberar-producao/`
- `src/app/api/orcamentos/cancelar-proposta/`
- `src/app/api/orcamentos/retirar-producao/route.ts`
- `src/features/orcamentos/lib/retirar-producao.ts`
- `src/features/orcamentos/services/retirar-producao.server.ts`
- `src/features/orcamentos/components/RetirarProducaoModal.tsx`

> **Mudança desta revisão:** 17/12/2026 — o card **Arte Aprovada** mostrava 0 e cada abertura da lista gerava dezenas de erros no banco: a contagem mandava ao banco os números de mais de 3 mil pedidos com arte aprovada, e o banco recusava. Agora o número sai certo (com o filtro do André Toniazzo, 10 pedidos, conferido no banco). As leituras dos cards rodam uma vez por carga da lista, e não mais a cada vez que a janela volta ao Vibe. Em falha, card e lista mostram o aviso e não tentam de novo sozinhos. A regra de cada card e os filtros não mudaram.

> **Mudança desta revisão:** 05/11/2026 — no **Cancelar só a cobrança**, a recusa por nota fiscal autorizada de um PIX da Ideal Gráfica ou da E3 Brindes oferece **Trocar forma de pagamento** (caso 24692).
>
> **Mudança anterior:** 04/11/2026 — os cards **Em arte** e **Arte Aprovada** passaram a considerar todas as artes cadastradas. O **Arte Aprovada** deixava de fora parte dos pedidos (na visão padrão mostrava 5 em vez de 32); o número, a soma e a lista do card agora trazem todos. A regra de cada card não mudou.
>
> **Mudança desta revisão:** 04/11/2026 — cards de arte (pedido da gerência): Dados Pendentes saiu do card **Em arte** e entrou no **Arte Aprovada**, com as mesmas exclusões; com o card **Em arte** ligado, Pendente Informação vem primeiro, antes de Enviar Arte, com o fundo vermelho mais forte.
>
> **Mudança desta revisão:** 03/11/2026 — E-Amostra, E-Retrabalho e E-Permuta não impedem o cancelamento da proposta (caso 24533): administrador em qualquer status, demais em AGUARDANDO.
>
> **Mudança desta revisão:** 29/10/2026 — novas ações **Liberar nota antecipada (Fila de Faturamento)** e **Desfazer nota antecipada** no menu da linha, em pedido AGUARDANDO.

> **Mudança desta revisão:** 29/10/2026 — saiu do menu da linha a ação **Nota emitida no sistema antigo** (pedido NOVO ou AGUARDANDO), que existiu por poucas horas: a nota antecipada agora sai pelo Vibe, com **Liberar nota antecipada (Fila de Faturamento)**. A marca continua sendo feita na Fila de Faturamento, e o desfazer continua neste menu.

> **Mudança desta revisão:** 08/10/2026 — a ação **Criar pedido complementar** passou a se chamar **Criar Complemento** (commit `dd9a110`), só no nome. **O Complemento está em reformulação.** Está sendo revisto para aceitar mais de um complemento por pedido e para valer também antes da produção. Ainda não há mudança publicada, e não há data definida. Enquanto isso, vale o que esta ficha descreve: só em pedido pago, entre LIBERADO e EXPEDICAO, e com um complemento aberto por pedido. Quando a regra mudar, esta ficha muda junto.

> **Mudança desta revisão:** 12/10/2026 — conferência da ficha contra o que foi publicado de 10 a 12/10 (commits `3c6711f`, `225be82`, `fe920e2`, `a67ff98`, `c818220`): **Confirmar Conferência** entrou na tabela de ações e em quem acessa; saíram os trechos antigos que diziam que quatro cards contavam só a página; o card **Pedidos** e os entregues ficaram descritos conforme **Ativos** e **Todos status**; a busca por CPF/CNPJ entrou na tabela de erros; e o pedido marcado como entregue continua na Fila de Faturamento. Só documentação.
>
> - **15/10/2026:** campo **Conhecimento** para envios por transportadora e motoboy (salvar e corrigir também depois do despacho, com registro de quem alterou); **Rastrear objeto** só em envio pelos Correios.
>
> - **15/10/2026:** novo item **Ver conhecimento** no menu de ações (Expedição e lista de Pedidos), só leitura, para despacho por transportadora ou motoboy.
