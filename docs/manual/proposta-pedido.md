# Proposta: aba Pedido (Boletim Técnico & Lotes)

> **Última revisão:** 21/12/2026 (produto sem modelo gravado abre com uma linha que já traz a quantidade do produto, e abrir a aba não muda a quantidade nem o total; com cobrança enviada e não paga, ajustar o modelo sem mudar a quantidade grava sem pedir para cancelar a cobrança, também em cliente com bônus de tabela especial). 24/11/2026 (arrastar para mudar a ordem dos modelos). 09/11/2026
> **Caminho no menu:** Pedidos → abrir um pedido → Editar proposta → aba Pedido
> **Endereço:** `/orcamentos/[número]/editar?tab=pedido`

## Para que serve

É onde a quantidade vendida de cada produto é dividida em modelos (também chamados de lotes): quantos de cada cor, com qual numeração, verso e numerador. O que você monta aqui é o que a arte recebe e o que a fábrica produz.

A aba tem uma lista rápida por produto: uma linha por modelo, que pode ser digitada ou colada direto da planilha do cliente. Nesta lista, a soma dos modelos manda na quantidade do produto.

## Quem acessa

- Quem abre a edição do pedido vê a aba Pedido. Não há permissão separada para ela.
- A aba **não aparece** em proposta avulsa.
- Em pedido que já tem cobrança, só altera os modelos quem tem a permissão **Editar Proposta Paga** (ou **Editar Proposta com Faturado a Vencer**, quando a cobrança é faturada e ainda não foi recebida). Para os demais, a lista abre só para ver.
- Em pedido sem cobrança, quem abre a aba grava os modelos.

## Botões e ações da tela

Nomes exatamente como aparecem na tela.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Pedido** | Barra de abas do pedido, entre **Fretes** e **Artes** | Abre a aba, com o título **Boletim Técnico & Lotes**. |
| Botão com a seta | À esquerda do nome de cada produto | Recolhe ou abre a lista daquele produto. O que foi digitado não se perde ao recolher. |
| **Amostras** | Cabeçalho de cada produto | Mostra ou esconde a amostra da arte abaixo de cada modelo. Começa desligado. |
| Campo numérico (dica "Quantas linhas criar de uma vez") | Barra da lista, antes do botão de linha | Diz quantas linhas o botão ao lado cria. Vai de 1 a 200. |
| **Linha** / **N linhas** | Barra da lista | Acrescenta uma linha em branco no fim (ou N, conforme o campo ao lado). |
| **Mapa Teatro** | Barra da lista, ao lado de **Gravar lote** | Abre a lista dos Mapas de Teatro cadastrados e cria um modelo para cada setor do mapa escolhido. Fica apagado em pedido com cobrança. Não aparece em produto de prateleira. |
| **Buscar mapa pelo nome** (janela **Mapa Teatro**) | Topo da janela | Filtra a lista pelo nome do mapa. Não diferencia maiúscula nem acento. |
| Ícone **Baixar PDF do mapa** (janela **Mapa Teatro**) | Canto direito de cada mapa | Baixa o PDF do mapa completo, para enviar ao cliente. Não escolhe o mapa. Funciona também no mapa apagado. |
| **Cancelar** (janela **Mapa Teatro**) | Rodapé da janela | Fecha a janela sem criar nada. |
| Selo **Mapa: <nome do mapa>** | Cabeçalho do produto, junto ao nome | Mostra o Mapa de Teatro que o produto usa. Não é clicável. |
| **Gravar lote** | Barra da lista, em pedido sem cobrança | Grava todos os modelos daquele produto e acerta a quantidade do produto pela soma. Enquanto grava, mostra "Gravando...". |
| **Cada modelo começa do 1** | Faixa **Numeração** | Caixa de marcar. Todo modelo recebe Nº Inicial 1 (exemplo da tela: "1–300, 1–150, 1–80"). |
| **Sequencial entre os modelos** | Faixa **Numeração** | Caixa de marcar. Cada modelo continua de onde o anterior parou ("1–300, 301–450, 451–530"). |
| Alça de seis pontos (dica "Arraste para mudar a ordem dos modelos") | Início de cada linha já gravada | Arraste a linha para cima ou para baixo e solte: a ordem nova é gravada na hora. Não aparece quando a lista está só para ver. |
| Ícone de copiar (dica "Duplicar modelo (com a quantidade)") | Fim de cada linha | Cria uma cópia da linha logo abaixo, com a mesma quantidade. |
| Ícone de lixeira (dica "Remover lote") | Fim de cada linha | Tira a linha da lista. A exclusão vale depois de gravar. |
| **X** (dica "Voltar para opções fixas") | Campo **Bloco**, depois de escolher **Outro** | Volta o campo Bloco para a lista de opções. |
| Imagem da amostra (dica "Clique para ampliar") | Abaixo do modelo, com **Amostras** ligado | Abre a arte ampliada, frente e verso. |
| **X** (dica "Fechar (Esc)") | Canto da arte ampliada | Fecha a arte ampliada. A tecla Esc faz o mesmo. |
| **Salvar alterações** | Barra fixa no rodapé do pedido | Salva o pedido e, junto, os modelos pendentes da lista de todos os produtos. |

## Passo a passo

### Entender a tela

1. Cada produto do pedido tem o seu quadro, com o nome, as variações, **Qtd:** (a quantidade do produto no pedido) e o saldo: **Restam: N** enquanto a soma dos modelos é menor que a quantidade, ou **Saldo distribuído 100%**.
2. A barra da lista mostra "N lote(s) · N un" (quantas linhas e a soma das quantidades). Quando a soma é diferente da quantidade do produto, aparece em laranja "quantidade do item: X → Y": é o que vai acontecer com a quantidade ao gravar.
3. Ao lado fica a situação: **Não gravado**, **Salvando...**, **Salvo** ou **Erro ao salvar**.
4. Cada linha é um modelo. Na coluna **Arte** aparece a situação da arte daquele modelo (PENDENTE quando ainda não há).
5. Produto que acabou de ser incluído e ainda não foi salvo mostra "Salve a proposta uma vez antes de montar os lotes deste produto.". Clique em **Salvar alterações** e volte.

### Preencher os campos de um modelo

As colunas dependem do produto: campo que o produto não usa não aparece.

1. **Modelo**: o nome do modelo (exemplo da tela: "Talão"). Dentro do campo aparece o número do modelo ("#1001304") ou "novo", quando a linha ainda não foi gravada.
2. **Qtd \***: a quantidade daquele modelo. Apertar Enter neste campo cria a próxima linha.
3. **Nº Inicial** e **Nº Final**: a faixa de numeração. O Nº Final é sempre calculado. O Nº Inicial só pode ser digitado quando nenhuma das duas caixas da faixa **Numeração** está marcada.
4. **Cor papel \***: escolha na lista. Só aparecem as cores do formato do produto. Em produto de prateleira, somem também as cores que os outros modelos do produto já usam. Em produto sem formato, ou com formato sem cores, o campo aparece como **Cor papel**, sem asterisco, fica apagado e não precisa ser preenchido.
5. **Bloco**: Nenhum, 10, 15, 20, 25, 40, 50, 75, 100 ou **Outro** (que abre um campo para digitar, exemplo "50x2").
6. **Verso**: SÓ FRENTE, FRENTE E VERSO, VERSO FIXO ou VERSO VARIÁVEL. O valor escolhido é gravado como está e pode ser trocado depois, com ou sem numeração ligada ao modelo.
7. **Numerador**: escolha na lista. Numerador exclusivo de um cliente só aparece em pedido daquele cliente.

Os campos com asterisco são obrigatórios: **Modelo**, **Qtd** e, quando o produto usa cor e tem cor para escolher, **Cor papel**.

Linha nova já nasce com cor, numerador, verso e bloco (50) preenchidos: ela copia a linha anterior e, quando não há anterior, usa o cadastro do produto. A **Qtd** nasce em branco, para ninguém gravar por engano o número da linha anterior. A exceção é a primeira linha de um produto que ainda não tem modelo gravado: ela já vem com a quantidade do produto. Abrir a aba não muda a quantidade nem o total do pedido. Dê o nome e a cor e grave. Mude a **Qtd** só se o modelo for ter outra quantidade.

O **Verso** do modelo novo vem do campo **Frente e Verso** do cadastro do produto (**Produtos → Catálogo → editar o produto → Dados principais**). Produto sem valor nesse campo: o modelo nasce **SÓ FRENTE**. Isso vale só na criação do modelo:

- modelo que já existe não muda quando o cadastro do produto é alterado;
- modelo duplicado leva o verso do modelo de origem, sem consultar o cadastro;
- modelo criado pelo **Mapa Teatro** não usa esse campo.

### Montar os modelos digitando

1. Preencha a primeira linha.
2. No campo **Qtd**, aperte Enter para abrir a próxima linha. Ou use o botão **Linha**; para abrir várias de uma vez, digite o número no campo ao lado e clique em **N linhas**.
3. Repita até a lista estar completa.
4. Clique em **Gravar lote**. O aviso **Salvo** confirma.

### Colar a lista do cliente

1. Copie da planilha as linhas com a cor e a quantidade (uma linha por modelo).
2. Clique no campo **Modelo** ou **Qtd** de uma linha e cole.
3. O sistema cria uma linha para cada linha colada e avisa "N lote(s) lidos da lista".
4. Confira as linhas com borda vermelha: são cores que não existem no cadastro do produto ("cor da lista não reconhecida: “...” — escolha na Cor papel"). Escolha a cor certa na lista.
5. Clique em **Gravar lote**.

Como a colagem é lida: a quantidade é o último número da linha e a cor é tudo o que vem antes. Vale separar por tabulação (como sai da planilha), ponto e vírgula ou vírgula. Linha sem número, como o cabeçalho da planilha, é ignorada. Colar sempre acrescenta linhas, nunca substitui as que já estão na tela. O nome do modelo das linhas coladas é o da linha onde você colou ou, se ela estiver sem nome, o nome do produto.

### Duplicar ou remover um modelo

1. Para duplicar, clique no ícone de copiar da linha. A cópia entra logo abaixo, com todos os campos e a mesma quantidade.
2. Para remover, clique na lixeira da linha.
3. Clique em **Gravar lote**. Só então a cópia passa a existir e o modelo removido é apagado.

Ao gravar, o sistema primeiro remove os modelos, depois acerta a quantidade do produto e por fim grava os modelos alterados e os novos. Se a remoção for recusada, nada é gravado: a quantidade e o valor do pedido ficam como estavam.

Modelo de ingresso com **QR de controle de acesso reservado** não pode ser removido por aqui. A mensagem diz qual é o modelo. Peça a liberação ao parceiro do controle de acesso e só depois remova e grave de novo.

### Mudar a ordem dos modelos

1. Grave antes o que estiver pendente na lista do produto. Com alteração não gravada, o sistema recusa e avisa "Grave antes de mudar a ordem".
2. Segure a alça de seis pontos no começo da linha e arraste até a posição desejada. A linha de destino fica com a borda verde.
3. Solte. A ordem nova é gravada na hora, sem **Gravar lote**, e vale para todos os usuários. Ela continua depois de recarregar a página.
4. Arrastar não renumera: o Nº Inicial e o Nº Final de cada modelo ficam como estavam. Se **Cada modelo começa do 1** ou **Sequencial entre os modelos** estava marcado, a caixa é desmarcada ao soltar. Para renumerar na ordem nova, marque a caixa de novo e clique em **Gravar lote**.

A ordem vale dentro de cada produto: um modelo não passa de um produto para outro. Linha ainda não gravada não tem alça. Ela entra no fim da lista ao ser gravada.

A mesma ordem aparece:

- no PDF da OS (boletim de produção);
- na tela da OS;
- nas telas do controle de acesso e no e-mail de artes do Imposition, que já liam essa ordem.

### Trocar a quantidade

1. Altere a **Qtd** dos modelos, acrescente ou remova linhas. A barra mostra "quantidade do item: X → Y".
2. Clique em **Gravar lote**.
3. Se a soma ficou **menor** que a quantidade atual do produto, o sistema pergunta antes: "A soma dos lotes (X) é menor que a quantidade atual do item (Y). Confirme para reduzir." e avisa que o subtotal e o peso acompanham. Confirme para reduzir, ou cancele para manter.
4. Depois de gravar, a quantidade do produto, o subtotal e o total do pedido mudam na hora.
5. Se o peso mudou em relação ao frete cotado, aparece o aviso "O frete precisa ser atualizado". Ele não impede nada agora: recote o frete na aba **Fretes** antes de gerar a cobrança.

### Definir a numeração (Nº Inicial, Nº Final, Camarote e Ticket)

1. A faixa **Numeração** aparece em produto que usa numeração.
2. Produto sem nenhum modelo abre com **Cada modelo começa do 1** já marcado. Produto que já tem modelos abre sem nenhuma caixa marcada, para não renumerar o que está gravado.
3. Marque **Sequencial entre os modelos** se a numeração deve continuar de um modelo para o outro, na ordem da lista.
4. Para digitar o Nº Inicial à mão, desmarque as duas caixas. Sem marcar, cada modelo mantém o Nº Inicial que já tem.
5. Clique em **Gravar lote**.

Em numerador do tipo Camarote, aparecem os campos **Q CAM \***, **L CAM \*** e **C INI**, e a **Qtd** deixa de ser digitada: ela é Q CAM × L CAM. Em numerador do tipo Ticket, cada unidade consome mais de um número e o Nº Final leva isso em conta; a regra aparece escrita abaixo da linha.

### Quando o Nº final gravado não bate com o calculado

O **Nº Final** é calculado pela tela e gravado junto com o modelo. Se o cadastro do numerador mudar depois (por exemplo, um numerador de ticket que passa de 2 para 4 numerações por unidade), o número gravado fica velho: a lista mostra o valor novo, mas o pedido e a OS continuam com o antigo.

1. Ao abrir a aba, o modelo nessa situação mostra um aviso vermelho: **Nº final gravado (X) difere do calculado (Y). Salve para corrigir antes de imprimir.**
2. Confira se o numerador do modelo é o certo.
3. Clique em **Salvar alterações**. Em pedido que ainda não saiu, o número calculado é gravado e o aviso some, sem precisar mexer na Qtd nem em outro campo do modelo. Vale também para pedido com cobrança e pedido pago.
4. Se a OS já foi impressa com o número antigo, imprima de novo.

Nada é gravado só de abrir a aba. O aviso não aparece em modelo sem numerador, sem numeração ou criado por Mapa de Teatro.

O **Salvar alterações** só corrige sozinho o modelo de pedido que ainda não saiu: NOVO, AGUARDANDO, REVISAO ATENDENTE, REVISAO PRODUCAO, APROVADO, LIBERADO, EM PRODUCAO, EM IMPRESSAO ou EM ACABAMENTO, conforme o status gravado no momento do Salvar. Em qualquer outro status (ENTREGUE, EM TRANSITO, CANCELADO, EXPEDICAO, A RETIRAR e os demais), o modelo em que ninguém mexeu sai como está gravado, e o aviso continua. Modelo alterado por você é conferido em qualquer status. Modelo cujo numerador não está mais na lista não é corrigido; o Nº Final dele fica como está.

### Criar os modelos a partir de um Mapa de Teatro

1. No produto, clique em **Mapa Teatro**, ao lado de **Gravar lote**.
2. A janela **Mapa Teatro** lista os mapas cadastrados, cada um com os setores e a quantidade de lugares. Para achar um mapa, digite parte do nome em **Buscar mapa pelo nome**.
3. Clique no mapa. A tela cria um modelo para cada setor que tem cadeiras: o nome do modelo é o nome do setor e a **Qtd** é o total de lugares do setor, sem contar as cadeiras apagadas.
4. Os modelos são gravados na hora, sem o **Gravar lote**. O aviso confirma quantos foram criados, e o cabeçalho do produto passa a mostrar o selo **Mapa: <nome do mapa>**.
5. Setor sem cadeiras não vira modelo. O aviso diz quais ficaram de fora.
6. Complete o que faltar em cada modelo, como a **Cor papel**, e clique em **Gravar lote**.

Para montar outro combo de setores do mesmo mapa, vá à aba **Orçamento**, clique em **Duplicar** no produto e salve: a cópia vem com os mesmos modelos do mapa. Depois, na aba **Pedido**, remova da cópia os setores que não entram.

Clicar em **Mapa Teatro** de novo, no mesmo mapa, traz de volta só os setores que não estão mais no produto.

### Baixar o PDF do mapa para enviar ao cliente

1. No produto, clique em **Mapa Teatro**.
2. Ache o mapa na lista. Se precisar, use **Buscar mapa pelo nome**.
3. Clique no ícone **Baixar PDF do mapa**, no canto direito do mapa. O ícone gira enquanto o arquivo é buscado.
4. O PDF é salvo com o nome do mapa. A janela continua aberta e nenhum modelo é criado.

O PDF é sempre o do mapa como está hoje no sistema de mapas. Quem publica o PDF é o sistema de mapas: o Vibe só baixa.

### Gravar em pedido com cobrança

1. Em pedido que já tem cobrança, o botão **Gravar lote** dá lugar ao aviso "Proposta com cobrança: grava pelo Salvar da proposta".
2. Faça as alterações na lista. O aviso muda para "Alterações pendentes: use Salvar alterações da proposta".
3. Clique em **Salvar alterações**, na barra do rodapé. Os modelos, as exclusões e a nova quantidade do produto são gravados junto com o pedido, e a diferença de valor segue o fluxo de pedido pago.
4. Se a cobrança foi enviada e ainda não foi paga, só a mudança de valor é recusada. Ajustar nome do modelo, cor do papel, cor de fundo, numeração, bloco, numerador ou a divisão entre os modelos, sem mudar a quantidade total do produto, grava normalmente, inclusive em cliente com bônus de tabela especial. Mudar a quantidade total continua pedindo para cancelar a cobrança antes.

### Ver a amostra da arte

1. Clique em **Amostras** no cabeçalho do produto.
2. Abaixo de cada modelo aparece a imagem da arte (frente e, quando existe, verso), ou "Sem amostra de arte.".
3. Clique na imagem para ampliar.

### Conferir antes de liberar para a produção

1. Para cada produto, a quantidade do produto tem de ser **igual** à soma dos modelos. Soma maior, soma menor e produto sem nenhum modelo barram a liberação.
2. Confira se o quadro de cada produto mostra **Saldo distribuído 100%** e se não há **Não gravado** em nenhuma lista.
3. Confira os campos que a aba **Artes** cobra de cada modelo: Modelo, Qtd, Cor Papel, Numerador, Nº Inicial, Nº Final e Verso (só os que o produto usa). A Cor Papel não é cobrada de produto que não tem cor para escolher.

## Regras e bloqueios

- Nesta lista a soma dos modelos manda: ao gravar, a quantidade do produto no pedido passa a ser a soma das quantidades dos modelos. Não há limite de saldo no campo Qtd.
- Nada é gravado sozinho. O que está na lista só vai para o sistema em **Gravar lote** ou em **Salvar alterações**. As exceções são o **Mapa Teatro**, que grava os modelos dos setores na hora, e a mudança de ordem pela alça, que grava ao soltar.
- Mudar a ordem tem a mesma trava da edição dos modelos. Onde a lista está só para ver, a alça não aparece e o sistema recusa a mudança. Isso acontece, por exemplo, em pedido com cobrança quando o perfil não tem **Editar Proposta Paga** nem **Editar Faturado**.
- Um produto usa um Mapa de Teatro só. Com um mapa já escolhido, os outros aparecem apagados na janela, com o aviso "Este produto já usa outro mapa. Para este, use outro produto.".
- Cada setor do mapa entra uma vez no produto.
- O **Mapa Teatro** cria só os modelos e a ligação com o mapa. Não gera arte, PDF nem numeração: os modelos nascem com a arte pendente e sem Nº Inicial e Nº Final, e ficam fora dos modos **Cada modelo começa do 1** e **Sequencial entre os modelos**.
- A quantidade do produto acompanha a soma dos lugares, como em qualquer gravação da lista. O valor do pedido muda junto.
- O modelo guarda uma cópia do setor como estava no mapa no momento em que foi criado. Mudar o mapa depois não altera os modelos já criados.
- Mapa em formato antigo, ou com setor sem identificador, aparece apagado na janela com o motivo e não pode ser escolhido.
- Em pedido com cobrança o botão **Mapa Teatro** fica apagado: o mapa só entra antes da cobrança.
- Duplicar uma linha de modelo de mapa (ícone de copiar) cria um modelo comum, sem ligação com o mapa.
- **Duplicar proposta** leva os modelos de mapa com a ligação: a cópia fica com o mesmo mapa, os mesmos setores e a mesma cópia do setor guardada na original, mesmo que o mapa tenha mudado depois.
- Não dá para sair da aba com modelo não gravado sem responder à pergunta "Há modelos não gravados na lista rápida da aba Pedido. Sair e descartar as alterações? Para manter, cancele e use Salvar alterações.". Se você confirmar, o que não foi gravado se perde.
- Linha nova sem os obrigatórios não é gravada. A tela avisa: "N lote(s) ainda sem os obrigatórios — não são gravados até ficarem completos.". As demais linhas são gravadas normalmente.
- Modelo que já existe e ficou sem um campo obrigatório segura a gravação inteira do produto, até ser completado.
- **Salvar alterações** não salva nada se houver linha em que você mexeu e que ficou incompleta: ele avisa qual produto e o que falta, e mantém na tela o que foi digitado. Linha em branco em que ninguém mexeu não segura o salvamento.
- Reduzir a quantidade do produto pela lista sempre pede confirmação, porque o subtotal e o peso caem junto.
- Na troca de quantidade vale a última gravação. Se duas pessoas gravarem os modelos do mesmo produto, fica o que foi gravado por último, sem aviso.
- Em pedido com cobrança a lista não grava direto. Quem tem permissão grava pelo **Salvar alterações**; quem não tem vê a lista travada.
- Campo que o produto não usa não aparece e não recebe valor em modelo novo. Em modelo que já existe, o valor guardado nesse campo fica como está.
- Produto de prateleira mostra só **Qtd** e **Cor papel**. O nome do modelo é o nome do produto, e não há coluna **Arte** nem amostra.
- A **Cor papel** só é obrigatória quando há cor para escolher: o produto tem formato e esse formato tem cores. Produto sem formato, ou com formato sem cores (os serviços, por exemplo), grava o modelo só com a quantidade, e a cor fica vazia.
- Só em produto de prateleira a cor não se repete: a lista **Cor papel** de cada modelo esconde as cores que os outros modelos do mesmo produto já usam. Ao trocar ou apagar a cor de um modelo, ela volta a aparecer nos outros. Vale na lista rápida e no card de cada modelo.
- Nos demais produtos a lista mostra todas as cores do formato. Dois modelos podem levar a mesma cor, inclusive com o mesmo nome.
- Pedido gravado que já tem cor repetida abre e grava como antes: a cor de cada modelo continua na lista dele.
- O Nº Final nunca é digitado. Ele é refeito sempre que a quantidade, o Nº Inicial ou o numerador mudam.
- Ao gravar, o sistema refaz a conta do Nº Final pelo cadastro do numerador (Nº Inicial + Qtd × números por unidade − 1) e recusa a gravação inteira se o número for outro. Só confere o modelo novo ou aquele em que a Qtd, o Nº Inicial ou o numerador mudaram; modelo antigo em que ninguém mexeu grava como está.
- Enquanto a lista de numeradores carrega, ou quando o numerador do modelo não está nela, a linha nova ou alterada fica sem Nº Final e não é gravada. **Gravar lote** e **Salvar alterações** avisam o motivo. Quando a lista chega, o Nº Final é calculado.
- Modelo sem quantidade não recebe numeração e não entra na sequência.
- O botão de linhas cria no máximo 200 de uma vez.
- Produto removido do pedido não aparece nesta aba.
- A liberação para a produção recusa o pedido em que a quantidade de algum produto não bate com a soma dos modelos, e lista cada caso: "Produto X: vendido N, lotes somam M". Vale também para produto de prateleira.
- Depois que o pedido entra na produção, os modelos aparecem na OS (tela Produção) só para leitura. Lá não se altera quantidade, cor nem numeração.

## O que não confundir

- **Modelo** e **lote** são a mesma coisa nesta aba: uma linha da lista. A tela usa as duas palavras.
- **Gravar lote** não é **Salvar alterações**. O primeiro grava só os modelos de um produto e fica na aba; o segundo salva o pedido inteiro (e leva junto os modelos pendentes de todos os produtos).
- **Qtd:** no cabeçalho do produto é a quantidade vendida; **Qtd \*** na linha é a quantidade daquele modelo; "N un" na barra é a soma dos modelos.
- A aba **Pedido** não é o menu **Pedidos**. O menu é a lista de todos os pedidos; a aba é a divisão em modelos de um pedido só.
- A aba chama-se **Pedido**, mas o título dentro dela é **Boletim Técnico & Lotes**. Não é o boletim da OS, que fica na tela **Produção**.
- A aba dos produtos chama-se **Orçamento** na barra de abas. O aviso "Nenhum produto encontrado" desta aba fala em aba "Produtos": é a mesma aba Orçamento.
- **Cada modelo começa do 1** e **Sequencial entre os modelos** são caixas da tela, que valem para todos os modelos do produto. Não são o campo **Numerador**, que é escolhido linha a linha.
- **Numerador** não é numeração. O numerador é o tipo de numeração cadastrado para o formato; a numeração é a faixa (**Nº Inicial** a **Nº Final**).
- A coluna **Arte** de cada linha é a situação da arte daquele modelo. O selo do cabeçalho do pedido é o status da arte do pedido inteiro.
- **Não gravado** (laranja, na barra) quer dizer que há alteração só na tela. **Erro ao salvar** quer dizer que a gravação foi tentada e recusada; o motivo aparece em vermelho logo abaixo.
- **Cor papel** com borda vermelha na linha não é erro de gravação: é cor colada da planilha que não existe no cadastro do produto.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Nenhum produto encontrado" | O pedido não tem produto. | Inclua os produtos na aba **Orçamento** e salve. |
| "Nenhum Mapa de Teatro cadastrado." | Não há mapa cadastrado. | Cadastre o mapa no sistema de mapas e abra a janela de novo. |
| "Nenhum mapa encontrado" | Nenhum mapa tem o texto digitado na busca. | Apague a busca ou digite outra parte do nome. |
| "PDF ainda não publicado para este mapa" | O sistema de mapas ainda não publicou o PDF da versão atual do mapa. | Peça a publicação do PDF no sistema de mapas e clique no ícone de novo. |
| "Sem permissão para este mapa" | O seu usuário não tem acesso ao PDF deste mapa. | Peça o acesso a um administrador. |
| "PDF do mapa indisponível no momento. Tente de novo em instantes." | O sistema de mapas não respondeu, ou o mapa não foi encontrado lá. | Tente de novo em alguns minutos. Se continuar, avise o administrador. |
| "O PDF do mapa chegou incompleto. Tente de novo." | O arquivo recebido não tem o tamanho informado pelo sistema de mapas. Nada é salvo. | Clique no ícone de novo. |
| "Sua sessão expirou. Entre novamente para baixar o PDF." | A sessão acabou e não pôde ser renovada. | Entre de novo no sistema. |
| "Este produto já usa outro mapa" | O produto já tem modelos de outro Mapa de Teatro. | Use outro produto para o outro mapa. |
| "Nenhum setor novo" | Todos os setores do mapa já estão no produto. | Não há o que criar. Para outro combo, duplique o produto na aba **Orçamento**. |
| "Mapa sem cadeiras" | Nenhum setor do mapa tem cadeiras. | Confira o mapa no sistema de mapas. |
| "Mapa Teatro não gravado", com o motivo | A gravação foi recusada. Os setores ficam na lista, sem gravar. | Corrija o que a mensagem aponta e clique em **Gravar lote**. |
| "O setor informado nao pertence ao mapa ..." | O mapa mudou entre abrir a janela e gravar. | Abra **Mapa Teatro** de novo e escolha o mapa. |
| "Este modelo tem QR de controle de acesso reservado e não pode ser excluído por aqui. Peça a liberação ao parceiro e depois exclua o lote.", com o número e o nome do modelo. O mesmo erro pode aparecer pelo texto técnico: "violates foreign key constraint producao_acesso_qr_contratos_modelo_fkey" | O modelo tem QR de ingresso reservado no controle de acesso. Nada foi gravado. | Peça a liberação do modelo ao parceiro e, depois dela, remova o modelo e clique em **Gravar lote**. |
| "Não foi possível remover os lotes. Nada foi gravado." | A remoção falhou por outro motivo. Quantidade e valor não mudaram. | Clique em **Gravar lote** de novo. Se continuar, avise o administrador. |
| "... A quantidade do item voltou para N e o valor da proposta voltou a R$ ..." | Um modelo não pôde ser alterado ou incluído depois de a quantidade ser gravada. O sistema devolveu a quantidade. A mensagem diz o que já tinha sido gravado. | Confira a lista e clique em **Gravar lote** de novo. |
| "... a quantidade do item ficou em N e não pôde ser devolvida ..." ou "... o valor da proposta ficou em R$ ... : confira." | A gravação falhou no meio e o sistema não conseguiu desfazer tudo. | Confira a quantidade do produto e o valor do pedido, e avise o administrador. |
| "N lote(s) foram removidos, mas a quantidade do item não foi gravada" | Os modelos saíram, mas a quantidade do produto ficou a antiga. | Clique em **Gravar lote** de novo. |
| "Nº final gravado (X) difere do calculado (Y). Salve para corrigir antes de imprimir." | O numerador do modelo mudou depois de o modelo ser gravado, ou o Nº Final foi gravado errado. | Confira o numerador e clique em **Salvar alterações**: em pedido que ainda não saiu, o Nº Final é corrigido sem mexer no modelo. Em pedido entregue, em trânsito ou cancelado, o número gravado fica como está. Reimprima a OS se ela já saiu. |
| "Nada foi gravado: o Nº final de N modelo(s) não confere com o cadastro do numerador. ..." | O Nº Final enviado não é o da conta do cadastro, ou o numerador do modelo não existe mais no cadastro. A mensagem traz o modelo, o numerador e o número certo. | Reabra o modelo, escolha o numerador de novo e grave. |
| "...: a lista de numeradores ainda está carregando. Aguarde um instante e grave de novo." | A tela ainda não recebeu a lista de numeradores. | Espere alguns segundos e grave de novo. |
| "...: o numerador "X" não está na lista de numeradores. Escolha o numerador de novo para calcular o Nº final." | O numerador do modelo não está na lista deste pedido: foi apagado, renomeado ou é exclusivo de outro cliente. | Escolha um numerador da lista e grave. |
| "Salve a proposta uma vez antes de montar os lotes deste produto." | O produto foi incluído e o pedido ainda não foi salvo. | Clique em **Salvar alterações** e volte à aba. |
| "N lote(s) ainda sem os obrigatórios — não são gravados até ficarem completos." | Há linha nova sem Modelo, Qtd ou Cor papel (a cor só conta quando o campo tem asterisco). | Complete a linha ou remova-a. |
| "Complete os campos obrigatórios do modelo #... para voltar a gravar." | Um modelo que já existia ficou sem campo obrigatório. | Preencha o campo naquele modelo e grave de novo. |
| "Informe a quantidade de pelo menos um lote." | Nenhuma linha tem quantidade. | Preencha a **Qtd**. |
| "Redução não confirmada: a quantidade do item não foi alterada." | Você cancelou a pergunta de redução. | Nada foi gravado. Ajuste as quantidades ou grave de novo e confirme. |
| "Esta proposta já tem cobrança gerada. Alterar as quantidades aqui está bloqueado — use a edição da proposta, que sabe acertar a diferença do que já foi cobrado." | A cobrança foi gerada depois que a aba foi aberta. | Atualize a página e grave pelo **Salvar alterações**. |
| "Este item nao existe mais nesta proposta. Recarregue a pagina." | O produto foi removido do pedido por outra pessoa ou em outra aba. | Atualize a página. |
| "Modelos incompletos na aba Pedido" — "[produto]: N modelo(s) sem ... Complete ou remova a linha para salvar. Nada foi gravado e o que você digitou continua na tela." | Você clicou em **Salvar alterações** com linha mexida e incompleta. | Complete ou remova a linha e salve de novo. |
| "Modelos não gravados" — "... A proposta não foi salva e o que você digitou continua na tela." | A gravação dos modelos foi recusada durante o **Salvar alterações** (por exemplo, redução não confirmada). | Leia o motivo no começo do aviso, acerte e salve de novo. |
| "Nada reconhecido na lista" — "Esperado uma linha por lote, com a cor e a quantidade — como sai da planilha." | O texto colado não tem linha com número no fim. | Copie de novo, com a cor e a quantidade em cada linha. |
| "cor da lista não reconhecida: “...” — escolha na Cor papel" | A cor colada não existe no cadastro do produto. | Escolha a cor certa no campo **Cor papel** da linha. |
| "O frete precisa ser atualizado" | A quantidade mudou e o peso não bate mais com o frete cotado. | Recote o frete na aba **Fretes** antes de gerar a cobrança. |
| Campo **Cor papel** ou **Numerador** mostrando "Sem formato" | O produto não tem formato configurado no cadastro. | Não impede a gravação: a cor não é exigida nesse caso. Se o produto deveria ter cor ou numerador, peça para acertar o cadastro do produto. |
| "Com um modo de numeração marcado acima, o Nº Inicial é calculado. Desmarque para editar." | Há uma caixa marcada na faixa **Numeração**. | Desmarque a caixa para digitar o Nº Inicial. |
| A liberação recusa com "A quantidade vendida não bate com a soma dos lotes. Acerte os lotes antes de liberar para produção:" | Algum produto tem quantidade diferente da soma dos modelos, ou não tem modelo. | Acerte os modelos do produto listado e grave. |

## Veja também

- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Produtos](proposta-produtos.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Proposta: aba Artes](proposta-artes.md)
- [Proposta: abas Produção / Expedição / Notas, Boletim e Histórico](proposta-producao-boletim-historico.md)
- [Produção (ordens de serviço)](producao.md)

## Arquivos de origem

- `src/features/orcamentos/components/PedidoModelosTab.tsx`
- `src/features/orcamentos/components/LotesGrid.tsx`
- `src/features/orcamentos/components/ModeloCampos.tsx`
- `src/features/orcamentos/components/MapaTeatroSeletor.tsx`
- `src/features/orcamentos/lib/mapa-teatro.ts`
- `src/features/orcamentos/lib/mapa-teatro-pdf.ts`
- `src/app/api/pedidos/mapa-teatro/[mapaId]/pdf/route.ts`
- `src/features/orcamentos/services/lotes-colagem.ts`
- `src/features/orcamentos/services/lotes-numeracao.ts`
- `src/features/orcamentos/numeracao-modelo-utils.ts`
- `src/features/orcamentos/lib/checklist-lote.ts`
- `src/features/orcamentos/lib/divergencia-lotes.ts`
- `src/app/api/pedidos/lotes-em-massa/route.ts`
- `src/app/api/pedidos/modelos-ordem/route.ts`
- `src/features/orcamentos/lib/ordem-dos-modelos.ts`
- `src/features/orcamentos/services/gravar-lotes.server.ts`
- `src/features/orcamentos/OrcamentoFormPage.tsx`
- `src/features/usuarios-perfis/catalogo-permissoes.ts`

> **Mudança desta revisão:** 02/11/2026 — a correção automática do Nº Final no Salvar passa a valer também em APROVADO e LIBERADO. Antes (29/10/2026): ao gravar, o Nº Final é conferido pela conta do cadastro do numerador e a gravação é recusada se divergir (só modelo novo ou com Qtd, Nº Inicial ou numerador alterados). Linha com numerador fora da lista fica sem Nº Final e não é gravada. O **Salvar alterações** passa a corrigir o Nº Final do modelo que difere do calculado, sem precisar mexer no modelo. A correção automática vale só para pedido que ainda não saiu (pelo status gravado).

> **Mudança desta revisão:** 24/11/2026 — alça para arrastar e mudar a ordem dos modelos de cada produto. A ordem é gravada ao soltar, sem renumerar, e vale para o PDF da OS, a tela da OS e as telas do Imposition. Tem a mesma trava da edição dos modelos.
