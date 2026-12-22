# Proposta: aba Orçamento (produtos)

> **Última revisão:** 22/12/2026 (em LIBERADO, como já era em AGUARDANDO, a lixeira do item só funciona para quem tem a permissão de editar proposta paga). 21/12/2026 (com cobrança enviada e não paga, cliente com bônus de tabela especial salva arte, observação e modelos sem o falso aviso de subtotal alterado). 07/12/2026 (valor unitário com até 4 casas decimais; antes era gravado com 3 e 0,2229 virava 0,223). 04/12/2026 (ao adicionar um produto, as opções marcadas como Trazer selecionado no cadastro já vêm escolhidas). 02/12/2026 (cada grupo de variação mostra só as opções ativas no produto; item gravado continua com a opção que tinha). 01/12/2026 (etiquetas de ingressos, pulseiras e cordões mostram o nome atual da categoria e trazem só os produtos dela). 15/11/2026 (proposta com desconto da gerência trava itens, quantidades, preços e frete para quem não tem a permissão de desconto). 10/11/2026 (motivo real quando a exclusão é recusada)
> **Caminho no menu:** Pedidos → abrir um pedido → aba **Orçamento**
> **Endereço:** `/orcamentos/<número>/editar?tab=produtos` (em proposta nova, `/orcamentos/novo`)

## Para que serve

É onde você monta o que está sendo vendido: escolhe os produtos do catálogo, informa a quantidade, as variações e a descrição, e vê o subtotal de cada item. Também é aqui que a proposta vira avulsa, quando o valor é digitado à mão, sem produto do catálogo.

Na tela, esta aba aparece com o nome **Orçamento** e o bloco se chama **6. Produtos**.

## Quem acessa

- Quem abre a proposta inclui produtos, quantidades, variações e descrição.
- **Valor Unitário (R$)** e **Fixo (R$)** só são editáveis para administrador. Para os demais, o preço é sempre o do produto ou o da tabela do cliente.
- O **Desconto geral** (bloco **8. Resumo do orçamento**) só é editável para administrador, gerente ou perfil com a permissão de desconto geral. Em proposta com desconto, os demais não mudam itens, quantidades, preços, variações nem frete: o desconto em **%** se recalcula sobre o subtotal e o em **R$** fica fixo, então qualquer mudança mexeria no acordo da gerência.
- Em proposta com cobrança, só mexe nos produtos quem tem a permissão **Editar Proposta Paga**. Quem tem a permissão **Editar Proposta com Faturado a Vencer** mexe apenas quando a cobrança é faturada e ainda não foi recebida.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia. Cabeçalho, barra de abas e rodapé estão em [Proposta: visão geral e abas](proposta.md).

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Orçamento** | Barra de abas | Abre esta aba. |
| **Proposta avulsa (orçamento sem produtos cadastrados)** | Caixa de marcar no topo do bloco **6. Produtos** | Troca a lista de produtos por um valor digitado à mão. |
| **Sim, remover os produtos** | Janela **Marcar como proposta avulsa?** | Confirma a avulsa e remove os produtos e os modelos. |
| **Valor total dos produtos (R$) \*** | Bloco **6. Produtos**, só em proposta avulsa | Campo do valor dos produtos da avulsa. |
| **Ingressos**, **Pulseiras de Identificação**, **Cordões e Tirantes**, **Cartão PVC**, **Credencial** | Etiquetas acima da pesquisa de produtos | As três primeiras trazem os produtos ativos da categoria e mostram o nome dela em **Produtos** → **Categorias**. As outras duas buscam pelo texto ou pelo começo do nome. |
| **Dseg** | Primeira etiqueta, só em pedido de um cliente específico | Filtra os produtos cujo nome começa com "Dseg". |
| **Limpar Filtro** | Ao lado das etiquetas, quando há filtro ou pesquisa | Desfaz o filtro e a pesquisa. |
| Campo "Pesquisar produto por nome, código ou apelido..." | Abaixo das etiquetas | Procura no catálogo; clicar numa linha do resultado adiciona o produto. |
| Botão **X** (sem dica) | Dentro do campo de pesquisa, com texto digitado | Limpa a pesquisa. |
| **Atualizar quantidade** | Janela "Este produto já foi adicionado nesta proposta." | Abre o item que já existe, sem criar outro. |
| **Adicionar novo item** | Mesma janela | Cria outra linha do mesmo produto. |
| **Editar** | Cartão fechado do item | Abre o item para edição. |
| **Duplicar** (dica: "Duplicar item (mesma configuração em uma nova linha)") | Cartão fechado do item | Cria uma linha igual logo abaixo. |
| Botão de lixeira (dica: "Remover item"; travado: "Item não pode ser removido neste status") | Cartão do item, aberto ou fechado | Pede a exclusão ou a inativação do item. |
| **Salvar item** | Cartão aberto do item | Salva a proposta inteira e fecha o cartão. Enquanto grava, mostra **Salvando...** Em proposta com pagamento confirmado, só fecha o cartão e mostra a diferença atual, sem gravar: a proposta grava no **Salvar alterações** |
| Lista ou caixas de cada grupo de variação | **Configuração de Variações**, no cartão aberto | Escolhem as variações do item. |
| **Remover** (dica: "Remove do item. Só vale ao salvar.") | Quadro amarelo "grupo não vinculado ao produto", no cartão aberto | Tira do item uma variação de grupo que não pertence mais ao produto. |
| **Sim, excluir** | Janela **Excluir produto?** | Apaga o item, e os modelos dele, de forma definitiva. |
| **Sim, inativar** | Janela **Inativar produto?** | Marca o item como removido, com possibilidade de restaurar. |
| **Mostrar removidos (N)** / **Ocultar removidos** | Abaixo da lista de itens, quando há item removido | Mostra ou esconde os itens removidos. |
| **Restaurar** | Linha do item removido | Reativa o item. |
| **Cancelar** | Janelas de produto repetido, de exclusão e de proposta avulsa | Fecha a janela sem fazer nada. |
| **Tipo** (**%** ou **R$**) e **Desconto geral** | Bloco **8. Resumo do orçamento**, coluna da direita | Aplicam desconto sobre o subtotal dos produtos. |

## Passo a passo

### Adicionar um produto

1. Escolha o cliente na aba Geral antes. O preço e a tabela especial dependem dele.
2. Na aba **Orçamento**, clique numa das etiquetas de categoria (**Ingressos**, **Pulseiras de Identificação**, **Cordões e Tirantes**, **Cartão PVC**, **Credencial**) ou digite em **Pesquisar produto por nome, código ou apelido...**.
3. Clique no produto na lista. Cada linha mostra o nome, o código, os apelidos e o **Valor Unit.** Produto que já está na proposta aparece com a marca **Já adicionado**.
4. O item entra aberto, com a quantidade mínima de venda do produto já preenchida e o cursor no campo **Quantidade**.
5. Ajuste a quantidade, escolha as variações e clique em **Salvar item**.

**Limpar Filtro** desfaz a etiqueta ou a pesquisa.

### Preencher o item

1. **Quantidade**: digite a quantidade vendida. Ela não pode ficar abaixo da mínima do produto.
2. **Valor Unitário (R$)** e **Fixo (R$)**: vêm do cadastro do produto. Só administrador altera. O unitário aceita até 4 casas decimais (por exemplo 0,2229), para fechar com a ordem de compra do cliente.
3. **Subtotal final**: é calculado pela tela. A conta é quantidade × (valor unitário + extras das variações) + valor fixo, arredondada no centavo, menos o abatimento da tabela especial do cliente. Exemplo: 5.000 × 0,2229 = R$ 1.114,50. A nota fiscal sai com o mesmo subtotal e o mesmo unitário.
4. **Descrição do produto**: detalhes, modelo, acabamento ou condições daquele item.
5. **Configuração de Variações**: escolha uma opção em cada grupo. Grupo com asterisco é obrigatório. Cada opção mostra quanto soma ao preço unitário e ao peso.
6. Grupo com a nota "pode escolher mais de uma" usa caixas de marcação. Valor e peso somam todas as marcadas.
7. Clique em **Salvar item** ou aperte Enter. O sistema salva a proposta inteira e fecha o cartão do item.

O topo do cartão mostra o **Peso parcial** do item. O peso entra na cotação do frete: mudar produto ou quantidade refaz a cotação.

### Deixar o item gravar sozinho

1. Em proposta que já tem número e não tem cobrança, altere **Quantidade**, **Valor Unitário (R$)** ou **Fixo (R$)**.
2. Saia do campo (Tab ou clique fora). Se o valor mudou e é válido, a proposta é gravada e aparece **Item salvo.**
3. O cartão continua aberto para você seguir para o próximo campo.

Valor inválido (quantidade zero ou abaixo da mínima) não grava e não avisa ao sair do campo. O motivo aparece quando você clica em **Salvar item**.

Variações e descrição não gravam sozinhas: use **Salvar item**.

### Editar, duplicar ou repetir um produto

1. No cartão fechado do item, clique em **Editar** para abri-lo de novo.
2. Clique em **Duplicar** para criar uma linha igual logo abaixo, com a mesma quantidade, preço, descrição e variações. A cópia não leva os modelos da aba Pedido, com uma exceção: produto que usa um Mapa de Teatro leva os modelos do mapa, para você montar outro combo de setores. Eles são gravados quando você salva, e nascem com a arte pendente.
3. Ao adicionar um produto que já está na proposta, a tela pergunta o que fazer:
   - **Atualizar quantidade** abre o item que já existe.
   - **Adicionar novo item** cria outra linha do mesmo produto, para outra configuração ou variação.
   - **Cancelar** não faz nada.

### Remover um produto

1. Clique na lixeira do item.
2. Em proposta sem cobrança, a tela pergunta **Excluir produto?** Clique em **Sim, excluir**.
3. Se o item já tinha sido salvo, ele é apagado na hora, junto com os modelos dele na aba Pedido. Não tem como restaurar.
4. Em proposta com cobrança, para quem tem a permissão de editar proposta paga, a pergunta é **Inativar produto?** Clique em **Sim, inativar**.
5. O item inativado sai da lista e do total, mas fica guardado como removido. Salve a proposta para a inativação valer. Se o total mudar, a diferença financeira é tratada no salvamento.

### Ver e restaurar itens removidos

1. Abaixo da lista, clique em **Mostrar removidos (N)**. O link só aparece quando há item removido.
2. Os removidos aparecem riscados, com a marca **Removido (Inativo)**.
3. Clique em **Restaurar** para o item voltar a valer, e salve a proposta.
4. **Ocultar removidos** esconde a lista de novo.

Item removido não entra no total, no peso, na aba Pedido nem na conferência de modelos da aba Artes.

### Entender preço, tabela especial e desconto

1. **Preço do produto**: o valor unitário e o valor fixo vêm do cadastro do produto.
2. **Cliente com preço fixo**: quando o cliente tem preço fixo cadastrado para aquele produto, vale esse preço, e o campo **Fixo (R$)** fica zerado e travado. Desde 09/12/2026, só o Super Administrador liga **Usa Preço Fixo** e inclui ou remove preço na **Tabela de Preços Fixos** do cadastro; para os demais a tabela aparece somente leitura e o banco também recusa a gravação. Cada inclusão, alteração ou remoção de preço fixo fica no histórico com o autor.
3. **Tabela especial (bônus)**: quando o cliente tem tabela especial, cada item mostra a faixa **Tabela especial do cliente aplicada** com o percentual, e o subtotal já sai com o abatimento. O Resumo mostra a mesma linha. Cliente com preço fixo não recebe o percentual. O total é calculado em centavos exatos, com a mesma conta da trava de despacho da Expedição e da Conta Corrente: cada item é arredondado ao centavo, o desconto da tabela especial sai da soma dos itens, e o total é arredondado ao centavo (meio centavo para cima). O desconto da tabela especial mostrado é o subtotal bruto menos o total, então o resumo sempre fecha. Exemplo: subtotal bruto R$ 1.006,95 com 10% dá total R$ 906,26 e desconto R$ 100,69.
4. **Tabela especial congelada**: depois do primeiro pagamento confirmado, o percentual da proposta fica como estava. Mudar a tabela no cadastro do cliente não altera a proposta já paga.
5. **Desconto geral**: fica no bloco **8. Resumo do orçamento**, na coluna da direita. Escolha **%** ou **R$** e digite o valor. Ele incide sobre o subtotal dos produtos e nunca passa dele.
6. O item não tem campo de desconto próprio. Desconto é o geral, ou ajuste de valor unitário feito por administrador.

Para quem não é administrador, o preço é reaplicado pelo produto ou pela tabela do cliente a cada alteração do item.

### Fazer uma proposta avulsa

1. Marque **Proposta avulsa (orçamento sem produtos cadastrados)**.
2. Se a proposta já tem produtos, a tela pergunta **Marcar como proposta avulsa?** e avisa que os produtos e os modelos serão removidos. Confirme em **Sim, remover os produtos**.
3. Preencha **Valor total dos produtos (R$) \***. Ao marcar a caixa, o campo já vem com o total que a proposta tinha.
4. Na aba Fretes, informe o serviço e o valor do frete. Ele nasce como "Frete Incluso", com valor zero.
5. Salve.

Proposta avulsa não tem as abas **Pedido** e **Artes** e não vai para a produção.

### Vender produto de prateleira

1. Produto de prateleira é o vendido pronto, marcado assim no cadastro do produto. Na proposta ele é adicionado como qualquer outro.
2. Quando **todos** os produtos ativos da proposta são de prateleira, a aba **Artes** não aparece.
3. Nesse caso, quando o pagamento cobre o total, a proposta passa direto para **REVISAO ATENDENTE**, sem etapa de arte.
4. Basta um produto que não seja de prateleira para a proposta passar por arte normalmente.

A marcação de prateleira é guardada no item no momento em que ele entra na proposta.

## Regras e bloqueios

- Não dá para salvar proposta sem nenhum produto, a não ser que ela seja avulsa.
- Não dá para salvar item com quantidade zero ou abaixo da quantidade mínima de venda do produto.
- Não dá para salvar item sem escolher as variações obrigatórias.
- Cada grupo de variação mostra só as opções ativas neste produto (cadastro do produto, **Ver opções**, caixa **Ativa neste produto**). Item já gravado com uma opção que depois foi desligada continua mostrando e cobrando essa opção, e ela só sai se alguém trocar.
- Ao adicionar um produto, as opções marcadas como **Trazer selecionado** no cadastro do produto já vêm escolhidas no item. Dá para trocar antes de salvar. Item já gravado não muda.
- Não dá para salvar item com subtotal zerado.
- **Salvar item** fica desabilitado enquanto a cotação de frete está rodando, porque salvar o item é salvar a proposta, e a proposta precisa de frete definido.
- Com cobrança ativa e sem a permissão de editar proposta paga, a aba inteira fica travada: produtos, quantidades, valores, variações e a caixa de proposta avulsa. O botão **Duplicar** some.
- Com revisão financeira pendente, a aba também fica travada, mesmo para quem tem permissão. Resolva a diferença antes.
- Com a proposta em AGUARDANDO ou LIBERADO, a lixeira fica desabilitada para quem não tem a permissão de editar proposta paga: "Item não pode ser removido neste status".
- Com cobrança ativa, não dá para remover produto sem a permissão. Cancele a cobrança pendente antes.
- Produto cujo modelo já está marcado como impresso não pode ser excluído: o registro de impressão é permanente. Item de prateleira entra nesse caso logo depois de ir para a aba Pedido, porque a aprovação automática da prateleira aprova a arte e marca o modelo como impresso na mesma hora.
- Mesmo com permissão, não dá para inativar produto que já tem pedido, arte ou produção vinculada. Cancele ou conclua a produção (e a nota, se houver) antes.
- Com cobrança enviada ao cliente e ainda não paga, não dá para mudar quantidade, preço, produto ou desconto: o link de pagamento tem valor fixo. Cancele a cobrança, altere e gere outra. O que conta é o valor: o preço unitário é comparado já com o acréscimo das variações escolhidas, então salvar só arte, observação ou modelos não aciona o bloqueio, mesmo em item com variação paga ou em cliente com bônus de tabela especial. Se o bônus do cliente mudou desde a cobrança, o salvar mudaria o valor e o bloqueio aciona. Trocar a variação por outra de acréscimo diferente muda o valor e aciona.
- Em proposta paga, quem tem permissão altera os produtos, e a diferença de valor é tratada ao salvar. Veja [Proposta: visão geral e abas](proposta.md).
- Proposta avulsa já paga não pode ser alterada por ninguém.
- Com cobrança ativa, os campos do item não gravam sozinhos ao sair do campo. A gravação é pelo **Salvar item**, que mostra os avisos financeiros.
- Com pagamento confirmado, **Salvar item** não grava nada: fecha o cartão e mostra "Item atualizado na tela (ainda não gravado)" com a diferença atual. A pergunta sobre a diferença (manter crédito, devolver, bonificar, abater) aparece uma vez, no **Salvar alterações**. Total acima do pago não pergunta: vira saldo a cobrar na aba Pagamentos. Sair da tela sem salvar mostra o aviso de alterações não salvas, e **Salvar alterações** sem nenhuma mudança não grava de novo ("Nada para salvar").
- Trocar a quantidade de um produto que já tem lotes na aba Pedido é permitido. A conferência entre a quantidade do item e a soma dos lotes acontece na liberação para a produção.
- Variação de um grupo que deixou de pertencer ao produto aparece em destaque, com a nota "grupo não vinculado ao produto". Ela continua somando no subtotal até alguém clicar em **Remover** e salvar.

## O que não confundir

- Aba **Orçamento** x menu **Pedidos** x título **Orcamentos**: a aba **Orçamento** guarda os produtos de uma proposta; o menu lateral **Pedidos** abre a lista de propostas, cuja página tem o título **Orcamentos** (sem cedilha).
- Aba **Orçamento** x aba **Pedido**: na **Orçamento** ficam produto, quantidade, preço e variações; na **Pedido** ficam os modelos e lotes de cada produto.
- **Salvar item** x **Salvar alterações** x sair do campo: os dois botões salvam a proposta inteira (em proposta paga, só o **Salvar alterações**), e **Salvar item** ainda fecha o cartão; sair do campo grava sozinho só Quantidade, Valor Unitário e Fixo, e só em proposta com número e sem cobrança.
- **Excluir produto?** x **Inativar produto?**: excluir apaga o item de vez, na hora; inativar deixa o item guardado como removido, pode ser desfeito em **Restaurar** e só vale depois de salvar.
- **Removido (Inativo)** x **CANCELADO**: o primeiro é a marca de um item removido dentro da proposta; o segundo é o status da proposta inteira cancelada.
- **Duplicar** x **Adicionar novo item** x **Duplicar proposta**: **Duplicar** copia o item com a mesma configuração; **Adicionar novo item** cria outra linha do produto do zero, com a quantidade mínima e sem variações escolhidas; **Duplicar proposta**, no menu **Acoes**, copia a proposta inteira.
- **Valor Unitário (R$)** x **Fixo (R$)**: o unitário é multiplicado pela quantidade; o fixo entra uma vez só no subtotal do item.
- **Fixo (R$)** x preço fixo do cliente: **Fixo (R$)** é o valor fixo do produto; o preço fixo do cliente é um preço unitário combinado no cadastro dele, que substitui o do produto e zera o campo **Fixo (R$)**.
- Tabela especial x **Desconto geral**: a tabela especial vem do cadastro do cliente e abate sozinha cada item; o desconto geral é digitado na proposta, incide sobre o subtotal dos produtos e exige permissão.
- **Proposta avulsa** x orçamento rápido: a avulsa não tem produtos do catálogo; o orçamento rápido (aba Geral) não tem cliente no cadastro. Uma proposta pode ser uma coisa, a outra, as duas ou nenhuma.
- **Proposta avulsa** x produto de prateleira: a avulsa não tem produto nenhum e não vai para a produção; a de prateleira tem produto do catálogo e só dispensa a etapa de arte.
- **Subtotal final** x **Subtotal produtos** x **Total final**: o primeiro é de um item; o segundo é a soma dos itens ativos; o terceiro é o subtotal dos produtos menos o desconto geral mais o frete.
- **Valor Unit.** da lista de pesquisa x **Valor Unitário (R$)** do item: o da lista é o preço do cadastro do produto; o do item já pode ser o preço fixo do cliente.
- **Peso parcial** x **Peso total**: o parcial é o peso de um item; o total, no Resumo, é o da proposta e é o que o frete usa.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| **Produtos obrigatórios** — "Adicione pelo menos um produto ao orçamento." | Proposta sem produto e não avulsa. | Adicione um produto ou marque a proposta como avulsa. |
| **Quantidade inválida** — "A quantidade do item deve ser maior que zero." | Item com quantidade zero. | Informe a quantidade. |
| **Quantidade mínima exigida** / **Quantidade mínima não atendida** | Quantidade abaixo da mínima de venda do produto. | Aumente a quantidade até a mínima informada no aviso. |
| **Variação obrigatória** | Falta escolher um grupo obrigatório. | Escolha a opção nos grupos marcados com asterisco. |
| **Subtotal inválido** | Algum produto está com subtotal zerado. | Confira quantidade e preço do item. |
| **Valor inválido** | O subtotal ou o total da proposta está zerado. | Confira os itens ou o valor dos produtos da avulsa. |
| **Valor dos produtos inválido** | Proposta avulsa sem valor dos produtos. | Preencha **Valor total dos produtos (R$)**. |
| **Frete não selecionado** | O item foi salvo sem frete escolhido. | Escolha o frete na aba Fretes e salve de novo. |
| **Remoção bloqueada** — "Não é possível remover produtos pois existe uma cobrança ativa..." | A proposta tem cobrança e seu perfil não pode editá-la. | Cancele a cobrança pendente ou peça a quem tem a permissão. |
| **Inativação bloqueada** — "Este produto já possui pedido/arte/produção vinculada..." | O item já tem modelo, arte ou produção. | Cancele ou conclua a produção (e a nota, se houver) antes. |
| "Item não pode ser removido neste status" | Proposta em AGUARDANDO ou LIBERADO e perfil sem permissão. | Peça a quem tem a permissão de editar proposta paga. |
| **Erro ao excluir produto** — "O produto não pode ser excluído: o modelo dele já está marcado como impresso, e o registro de impressão é permanente." | O modelo do item na aba Pedido já está como impresso. Acontece com item de prateleira. | Tentar de novo não resolve. Fale com o administrador do sistema. |
| **Erro ao excluir produto** — outra mensagem do banco | O banco recusou a exclusão e a mensagem diz o motivo. | Siga o que a mensagem diz. Se não estiver claro, fale com o administrador. |
| **Erro ao excluir produto** — "O produto não foi encontrado no banco ou a exclusão foi bloqueada. Recarregue a página." | O item já não existe ou a exclusão foi barrada. | Recarregue a página e confira a lista. |
| "Aguarde a cotação do frete terminar" | O **Salvar item** está travado durante a cotação. | Espere alguns segundos e clique de novo. |
| "Esta proposta tem uma cobrança enviada ao cliente no valor de ..." | A alteração muda o valor e a cobrança ainda não foi paga. | Cancele a cobrança na aba Pagamentos, altere e gere uma nova. |
| **Desconto geral não autorizado** | Proposta nova com desconto geral digitado e seu perfil não pode aplicá-lo. | Zere o desconto ou peça a um gerente ou administrador. |
| **Desconto da gerência** — "Esta proposta tem desconto concedido pela gerência. Para alterar itens, quantidades, preços ou frete, peça ao gerente." | A proposta tem desconto, você não tem a permissão de desconto e mudou item, quantidade, preço, variação ou frete (também ao sair do campo **Quantidade**). | Volte o valor de antes ou saia sem salvar; para mudar, peça ao gerente. |
| "Nenhum produto correspondente encontrado." | A pesquisa não achou produto ativo. | Tente outro nome, o código ou um apelido. |
| **O frete precisa ser atualizado** | A quantidade mudou pela aba Pedido e o peso ficou diferente do cotado. | Atualize o frete na aba Fretes antes de gerar a cobrança. |

## Veja também

- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Geral](proposta-geral.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: aba Artes](proposta-artes.md)
- [Proposta: aba Pedido (Boletim Técnico & Lotes)](proposta-pedido.md)
- [Pedidos (lista)](pedidos.md)
- [Produção (ordens de serviço)](producao.md)

## Arquivos de origem

- `src/features/orcamentos/OrcamentoFormPage.tsx`
- `src/features/orcamentos/components/ProductSearchSelector.tsx`
- `src/features/orcamentos/orcamento-utils.ts`
- `src/features/orcamentos/lib/salvar-item-paga.ts`
- `src/features/orcamentos/services/orcamentos.service.ts`
- `src/features/orcamentos/services/status-engine.service.ts`
- `src/features/orcamentos/OrcamentosListPageReal.tsx`
- `src/app/api/orcamentos/editar-paga/route.ts`
- `src/features/orcamentos/lib/edicao-financeira.ts`
