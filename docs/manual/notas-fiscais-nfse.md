# Notas fiscais: NFS-e (nota de serviço)

> **Última revisão:** 17/12/2026 (na Fila, o botão **NFS-e** passou a se chamar **Emitir NFS-e (serviço)**, roxo, logo abaixo de **Emitir NF-e (produto)**; o **Nota emitida no sistema antigo** saiu da tela). 09/12/2026 (o botão **NFS-e** passa a aparecer também em pedido da **IDEAL GRÁFICA**, que emite em **produção**: a nota vale, como a da Birô; no menu lateral, **Configurações** → **Empresas** abre a tela do percentual; antes o item aparecia apagado, com "em breve"). 30/11/2026 (a **Descrição do serviço** usa o **Nome na nota fiscal** do produto, quando o item tem). 16/11/2026 (no **Histórico**, o menu da NFS-e autorizada ganhou **Copiar chave de acesso**, que copia a chave de 50 dígitos). 12/11/2026 (a descrição do serviço fecha com "Total: R$ X", igual ao **Valor da nota** e acompanhando quando ele é alterado; o rascunho é recusado se não bater). 11/11/2026 (as informações complementares abrem com a **Observação para a nota fiscal** do pedido; selos **Obs. para a NF** e **Obs. interna** no cabeçalho da janela). 10/11/2026 (item com valor fixo: o valor unitário da tabela e da descrição é o subtotal dividido pela quantidade, como na NF-e, e cada linha da descrição termina com "- Subtotal R$ …"). 05/11/2026 (percentual do Simples da Lei 12.741 por empresa e mês, em Configurações → Empresas; sem o mês cadastrado a NFS-e não sai. A descrição do serviço termina nos itens e no frete: saíram a condição de pagamento e a natureza da operação). 04/11/2026: frete na nota integral; endereço do tomador fixo, sem lista; tomador é o pagador do pedido; histórico da NFS-e em aba própria
> **Caminho no menu:** Financeiro → Notas fiscais → aba **Fila Faturamento** → **NFS-e**
> **Endereço:** `/notas-fiscais`

## Para que serve

É a emissão da **nota de serviço** (NFS-e) de um pedido, pela janela **Gerar NFS-e**. Vale para pedido da **BIRÔ IDEAL** e da **IDEAL GRÁFICA** (no filtro de empresa da fila, **INGRESSO IDEAL**): nas outras empresas (E3) o botão não aparece.

A nota de produtos (NF-e), a fila, o histórico e tudo o que vem depois da nota estão em [Notas fiscais](notas-fiscais.md). Aqui ficam a janela da NFS-e, as regras dela e os avisos que ela dá.

## Quem acessa

- Emite quem tem a permissão **Emitir NFS-e (Serviço)** no perfil, além de Administrador e Super Administrador.
- O campo **NBS** do rascunho e o botão de salvá-lo aparecem só para administrador e super administrador.
- Quem vê a tela de Notas fiscais vê o histórico das notas de serviço, mesmo sem poder emitir.
- O percentual do Simples (Configurações → **Empresas**) é lançado por quem tem a permissão **Emitir NFS-e (Serviço)**, além de Administrador e Super Administrador. Para essas pessoas o menu lateral mostra **Configurações** → **Empresas**; quem tem só a permissão **Emitir NFS-e** vê nessa seção apenas o item **Empresas**.

## Botões e ações da tela

Nomes exatamente como aparecem na tela. Os botões da fila, do histórico e da NF-e estão em [Notas fiscais](notas-fiscais.md).

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Emitir NFS-e (serviço)** | Aba Fila, coluna **Ação**, botão roxo, logo abaixo de **Emitir NF-e (produto)**; só em pedido da **BIRÔ IDEAL** e da **IDEAL GRÁFICA** | Abre a janela **Gerar NFS-e**. O texto muda com a nota de serviço do pedido: **Emitir NFS-e (serviço)** (sem nota ou com rascunho, roxo cheio), **NFS-e (reenviar)** (o envio falhou, roxo cheio), **NFS-e nº N** (autorizada) e **NFS-e em análise** (roxo de contorno). |
| **Endereço que vai na nota** | Janela **Gerar NFS-e**, seção **Endereço do tomador** | Só mostra, não se escolhe: é o endereço **principal** do tomador (o pagador do pedido, quando há), o mesmo que a NF-e usa para o destinatário comercial. Para mudar, corrija o endereço principal no cadastro do cliente. |
| **Serviço fiscal** (lista) | Janela **Gerar NFS-e**, seção **Serviço e itens** | Escolhe o serviço da nota entre os serviços ativos do cadastro. Abaixo aparecem o código de tributação e o NBS do escolhido. Hoje há um serviço só (13.05.01). |
| Caixa de marcar de cada item | Janela **Gerar NFS-e**, tabela de itens | Diz se o item do pedido entra na nota. Todos vêm marcados, e pelo menos um tem de ficar. |
| **Usar a soma** | Janela **Gerar NFS-e**, abaixo do **Valor da nota** | Volta o valor para a soma dos itens marcados, mais o frete quando a nota é integral. Aparece quando o valor foi alterado. |
| **Refazer a partir dos itens** | Janela **Gerar NFS-e**, abaixo da **Descrição do serviço** | Refaz a descrição com os itens marcados, na nota integral a linha do frete, e a linha "Total: R$ X" com o **Valor da nota** que está no campo. Aparece quando a descrição foi alterada. |
| **Informações complementares (saem na nota)** (campo) | Janela **Gerar NFS-e**, seção **Pagamento do pedido**, abaixo da tabela | Texto livre que sai escrito na NFS-e. Vem com a **Observação para a nota fiscal** do pedido, quando há; sem ela, vem vazio. O contador mostra quantos caracteres já foram usados, de 2000. |
| Selos **Obs. para a NF** (roxo) e **Obs. interna** (âmbar) | Cabeçalho da janela, abaixo da referência, e linha do pedido na Fila | Passe o mouse ou clique para ler. **Obs. para a NF** é a observação que já veio nas informações complementares; **Obs. interna** é o bloco 10 da proposta, que não vai para a nota. |
| **Avisos informativos (N)** | Janela **Gerar NFS-e**, seção **Validação** | Abre e fecha a lista dos avisos que só informam. |
| **Mais ações** | Janela **Gerar NFS-e**, rodapé, com o rascunho aberto | Abre o menu com **Criar outro rascunho**. |
| **Criar rascunho** | Janela **Gerar NFS-e** | Grava o rascunho da nota de serviço com o serviço, o endereço, o valor, a descrição e as informações complementares da janela. Não transmite nada. |
| **Emitir NFS-e** / **Reenviar NFS-e** | Janela **Gerar NFS-e**, com o rascunho aberto | Em homologação, envia a nota na hora, sem pedir confirmação. Em produção, abre a confirmação com o resumo da nota. |
| **Emitir em PRODUÇÃO** / **Voltar** | Janela **Gerar NFS-e**, na confirmação de produção | **Emitir em PRODUÇÃO** envia a nota com valor fiscal; **Voltar** fecha a confirmação sem enviar. |
| **Copiar detalhes** | Janela **Gerar NFS-e**, no quadro vermelho de erro | Copia o pedido, a referência da nota, a etapa, a hora e o código do erro, para mandar a quem vai investigar. |
| **Dispensar** | Janela **Gerar NFS-e**, no quadro vermelho de erro | Tira o erro da janela. Sem isso ele continua aparecendo, mesmo fechando e abrindo a janela. |
| **Ler de novo** | Janela **Gerar NFS-e**, quando os dados do pedido não carregam | Tenta ler os dados do pedido outra vez. |
| **Criar outro rascunho** | Janela **Gerar NFS-e**, menu **Mais ações** | Abre a composição de novo para criar um rascunho novo. O anterior fica sem uso. |
| **Voltar ao rascunho atual** | Janela **Gerar NFS-e**, no formulário aberto por **Criar outro rascunho** | Desiste do rascunho novo e volta ao que já existe. |
| **Consultar agora** | Janela **Gerar NFS-e**, com a nota em análise | Pergunta o status da nota na hora, sem esperar a consulta automática. |
| **Abrir PDF** / **Abrir XML** | Janela **Gerar NFS-e**, com a nota autorizada | Abre o PDF ou o XML da nota de serviço. |
| **Baixar PDF** / **Baixar XML** | Janela **Gerar NFS-e**, com a nota autorizada | Salva o arquivo no computador, com o nome "NFS-e-N-Pedido-P" (N é o número da NFS-e e P o do pedido). |
| **Copiar chave de acesso** | **Histórico**, aba **NFS-e (Serviços)**, menu da nota Autorizada ou Cancelada | Copia a chave de acesso da NFS-e Nacional (50 dígitos, só números). Aparece **Chave copiada**. Nota sem chave na resposta da Focus não mostra o item. |
| **Fechar** | Janela **Gerar NFS-e** | Fecha a janela. O que já foi criado ou enviado continua valendo. |
| **Tributos (Lei 12.741)** (linha) | Janela **Gerar NFS-e**, cartão **Informações gerais** | Mostra o percentual do Simples que vai na nota, com o mês, por exemplo "15,20% do Simples (11/2026)", ou "não cadastrado para 11/2026". |
| **Abrir Configurações → Empresas** | Janela **Gerar NFS-e**, no aviso vermelho de percentual não cadastrado | Abre a tela onde se lança o percentual do mês. |
| **Gravar percentual** / **Corrigir percentual** | **Configurações** → **Empresas** | Grava o percentual do mês escolhido para a empresa escolhida. Se o mês já tem percentual, o botão vira **Corrigir percentual** e o valor anterior fica registrado. |

## Passo a passo

### Emitir a NFS-e (nota de serviço) de um pedido

Só para pedido da **BIRÔ IDEAL** e da **IDEAL GRÁFICA** e para quem tem a permissão **Emitir NFS-e (Serviço)**.

1. Na aba **Fila Faturamento**, ache o pedido e clique em **Emitir NFS-e (serviço)**, o botão roxo logo abaixo de **Emitir NF-e (produto)**.
2. A janela abre com o título **NFS-e · Pedido #N**, o selo do status (Novo enquanto o rascunho não foi criado; depois Rascunho, Em análise, Autorizada ou Erro) e a faixa do ambiente. Em homologação a faixa é amarela e diz "HOMOLOGAÇÃO: NOTA DE TESTE, sem valor fiscal"; em produção é vermelha.
3. Confira os três quadros do resumo: **Informações gerais** (empresa emissora, ambiente e serviço fiscal), **Valores** (serviços e total da nota) e **Tomador** (nome, CPF ou CNPJ, e-mail e telefone de quem paga o pedido). Quando o pedido tem pagador, o tomador é o pagador e o quadro mostra "Pagador do pedido. Cliente: …" com o nome do cliente do cadastro.
4. Confira o **Endereço do tomador**. Ele vem pronto: é o endereço principal do tomador, o mesmo da NF-e. Sem endereço utilizável, a janela avisa em vermelho e o **Criar rascunho** fica apagado.
5. Em **Serviço e itens**, confira o **Serviço fiscal** e a tabela dos itens do pedido (produto, quantidade, valor unitário e subtotal). O valor unitário é o da nota: o subtotal dividido pela quantidade, como na NF-e (veja a regra do valor fixo). Desmarque o item que não entra nesta nota.
6. Confira o **Valor da nota**. Ele é a soma dos itens marcados, já com o desconto do pedido, mais o frete do pedido quando todos os itens estão marcados. Pode ser alterado; se ficar diferente, a janela avisa.
7. Confira a **Descrição do serviço**. Ela é gerada com os itens marcados, uma linha por item com quantidade, nome, valor unitário e subtotal, por exemplo "1.100 x Tirante 120cm - R$ 3,5181818182 un. - Subtotal R$ 3.870,00", depois a linha do frete (por exemplo "Frete - R$ 25,00") quando a nota é integral e o pedido tem frete. A última linha é o total da nota, igual ao **Valor da nota**, por exemplo "Total: R$ 108,50" no 25173. A descrição não leva a condição de pagamento nem a natureza da operação. Pode ser alterada. O nome é o **Nome na nota fiscal** do produto, como foi digitado no catálogo, quando o item foi vendido já com ele; sem ele, é o nome do produto. A lista de itens da janela continua com o nome do produto. O "Valor Unit R$ …" que vem no nome de alguns produtos do cadastro não entra. Com desconto no pedido, a linha do desconto vem antes do frete e do total, por exemplo "Desconto tabela especial (10%): - R$ 10,00"; o desconto é calculado pela diferença entre o bruto dos itens e o total do pedido. Quando o **Valor da nota** é alterado, a linha "Total:" muda junto, mesmo que a descrição tenha sido editada. O contador mostra quantos caracteres já foram usados, de 1000.
8. Em **Pagamento do pedido**, o campo **Informações complementares (saem na nota)** vem com a **Observação para a nota fiscal** do pedido (escrita pelo vendedor no bloco 4 da aba Geral ou na aba Produção / Expedição / Notas), ou vazio quando o pedido não tem. Revise o texto, complete se a nota precisar de mais alguma coisa e confira os selos do cabeçalho: o **Obs. interna** mostra o bloco 10, que não vai para a nota. Depois clique em **Criar rascunho**: a janela passa a mostrar o rascunho, com a referência (por exemplo NFS-22760-001) e a seção **Validação**.
9. Clique em **Emitir NFS-e**. Em homologação a nota é enviada na hora, sem confirmação. Em produção aparece uma confirmação com a faixa **PRODUÇÃO**, a empresa, o tomador e o valor: confira e clique em **Emitir em PRODUÇÃO**.
10. A janela acompanha a nota sozinha: consulta a cada 15 segundos, por até 5 minutos. Quando a prefeitura responde, aparece a seção **Documentos**, com o número da NFS-e, a data de emissão, a chave de acesso e os botões **Abrir PDF**, **Baixar PDF**, **Abrir XML** e **Baixar XML**.
11. Se passar dos 5 minutos, a janela mostra "A nota continua em análise. Consulte depois.". Clique em **Consultar agora**, ou feche e volte mais tarde pelo botão **NFS-e em análise** da fila.

Depois da NFS-e autorizada o pedido sai da fila. Para vê-lo de novo, marque **Mostrar também pedidos com NFS-e emitida**: ele volta com o botão **NFS-e nº N**. Clicar nele abre a nota só para leitura, com os mesmos botões de abrir e de baixar o PDF e o XML. A nota também fica no **Histórico NF-e / NFS-e**, aba **NFS-e (Serviços)**.

O rascunho não é editado depois de criado. Se o endereço, o valor, a descrição ou as informações complementares ficaram errados, abra **Mais ações** e clique em **Criar outro rascunho**: o anterior fica sem uso e a nota sai pelo novo.

A seção **Pagamento do pedido** mostra a forma, as parcelas, os vencimentos e os valores das cobranças ativas do pedido. A tabela é só para conferência: a NFS-e nacional não leva parcelas, e o pagamento não vai escrito na nota.

Até 03/11/2026 a frase do pagamento ia nas informações complementares, e em 04/11/2026 ela e a linha da natureza da operação foram no fim da descrição. As notas criadas nesses dias guardam o texto como foi gravado. Com o rascunho criado ou a nota autorizada, a janela mostra o texto gravado, só para leitura; se a nota não tem texto, aparece "Sem informações complementares".

Na seção **Validação**, o quadro verde "Rascunho validado, sem erros bloqueantes." diz que a nota pode ser enviada. Aviso em vermelho impede o envio; aviso em amarelo pede uma conferida e não impede; os que só informam ficam recolhidos em **Avisos informativos (N)**.

Enquanto a janela trabalha (lendo o pedido, criando o rascunho, emitindo ou consultando), os botões ficam apagados e aparece "Aguarde, não clique de novo". Depois de 15 segundos o aviso muda para "Ainda processando. Não feche nem clique de novo". A emissão pode levar vários segundos: espere.

Se a resposta não chegar (demora ou queda de conexão), a janela não conclui que deu errado: ela relê a nota e mostra o que existe, por exemplo "A resposta não chegou, mas o envio saiu: a nota está em análise". Leia o quadro vermelho antes de clicar de novo.

### Lançar o percentual do Simples do mês (Lei 12.741)

A NFS-e leva o total aproximado dos tributos como o percentual do Simples Nacional da empresa emissora. O número muda por empresa e por mês e vem do contador. Lance o mês antes da primeira nota dele.

1. No menu lateral, abra **Configurações** e clique em **Empresas**. (Na página **Configurações**, o cartão **Empresas** leva à mesma tela.)
2. Em **Lançar ou corrigir um mês**, escolha a **Empresa**, confira o **Mês (MM/AAAA)** (vem o mês atual) e digite o **Percentual (%)**, por exemplo 15,20. A **Observação** é opcional.
3. Clique em **Gravar percentual**. Se o mês já tinha valor, aparece "Este mês já tem 15,20%. Gravar corrige o valor; o anterior fica registrado." e o botão é **Corrigir percentual**.
4. Embaixo, cada empresa mostra o histórico dos meses, do mais novo para o mais antigo, com quem alterou por último, e diz se o mês atual está cadastrado.

Cadastro inicial: **BIRÔ IDEAL**, outubro/2026 e novembro/2026 com 15,20%. O de novembro é provisório: corrija quando o contador mandar o número.

#### Saber se a NFS-e emitida pelo Vibe vale (homologação ou produção)

1. Abra a janela **Gerar NFS-e** do pedido e olhe a faixa do ambiente no topo. No **Histórico NF-e / NFS-e**, aba **NFS-e (Serviços)**, olhe a coluna **Ambiente**.
2. **PRODUÇÃO** é a nota que vale. **HOMOLOGAÇÃO** quer dizer nota de teste, sem valor fiscal.
3. Hoje a **BIRÔ IDEAL** e a **IDEAL GRÁFICA** emitem em produção: a nota das duas pelo Vibe vale.
4. Antes de emitir, confira que a faixa mostra **PRODUÇÃO** e a empresa certa. O cancelamento de NFS-e é pelo portal nacional (www.nfse.gov.br).

## Regras e bloqueios

- NFS-e (nota de serviço): sai pelo botão **NFS-e** da fila, só para pedido da **BIRÔ IDEAL** e da **IDEAL GRÁFICA**. Para as outras empresas (E3) o botão não aparece e o servidor recusa.
- O ambiente é o da empresa emissora: hoje a **BIRÔ IDEAL** e a **IDEAL GRÁFICA** emitem em **PRODUÇÃO**. Nota em **HOMOLOGAÇÃO** é teste, sem valor fiscal (o DANFSe traz o aviso "sem validade jurídica"). A faixa da janela sempre mostra qual é.
- A **IDEAL GRÁFICA** usa o mesmo serviço (13.05.01), o mesmo regime e a mesma regra de ISS da **BIRÔ IDEAL**, e precisa do percentual do Simples dela cadastrado para o mês.
- Pedido com NFS-e **autorizada** sai da fila e não aceita outra NFS-e, seja qual for o ambiente. Na **IDEAL GRÁFICA**, use o botão só quando o pedido for mesmo de serviço.
- **Percentual do Simples (Lei 12.741):** a nota usa o percentual da empresa emissora cadastrado para o **mês da emissão**, no horário de Brasília (uma nota emitida em 01/12 usa dezembro). Sem o mês cadastrado, a janela mostra o aviso vermelho, o **Emitir NFS-e** fica apagado e o servidor também recusa. O mês anterior não vale para o mês seguinte. Regime, ISSQN, retenção e IBS/CBS não mudam com isso.
- Um pedido tem uma NFS-e viva por vez:
  - com nota autorizada, a janela só mostra a nota e não cria outra;
  - com nota em análise, é preciso esperar o desfecho;
  - com rascunho, a janela reabre o mesmo, ou cria outro se você pedir;
  - com erro de envio, reenvia a mesma nota;
  - com nota recusada pela prefeitura ou cancelada, permite um rascunho novo.
- O cliente precisa ter CPF (11 dígitos) ou CNPJ (14 dígitos) no cadastro. Sem isso o rascunho não é criado.
- O valor sugerido para a nota é a soma dos itens marcados, com o desconto do pedido na mesma proporção.
- **Frete:** entra na nota só quando ela é **integral**, com todos os itens do pedido marcados. Aí aparece a linha "Frete - R$ x,xx" na descrição, depois dos itens, e o valor do frete soma no **Valor da nota**, sem desconto. Exemplo: no 23991, R$ 353,00 de itens mais R$ 25,00 de frete dá R$ 378,00. Desmarcar um item tira o frete da descrição e do valor, e a janela explica que a nota é parcial; remarcar traz de volta. Pedido sem frete (retirada) não ganha a linha.
- Se o pedido já tem NF-e de venda (pendente, em processamento ou autorizada) com frete, a janela mostra em amarelo "A NF-e de venda deste pedido já inclui o frete; confira para não cobrá-lo duas vezes". É só aviso: não bloqueia. Nota de remessa não conta.
- O subtotal de cada item é o que está gravado no pedido e inclui o valor fixo do item, quando há.
- **Item com valor fixo (10/11/2026):** a NFS-e segue a regra da NF-e. O valor fixo fica embutido no valor unitário, sem linha separada: o unitário é o subtotal dividido pela quantidade, com até 10 casas decimais. Assim cada linha fecha a conta (quantidade × unitário = subtotal) e a soma das linhas bate com o Valor da nota. Exemplo: no 24847, o Tirante 120cm tem 1.100 × R$ 3,50 mais R$ 20,00 de valor fixo, R$ 3.870,00. A linha sai "1.100 x Tirante 120cm - R$ 3,5181818182 un. - Subtotal R$ 3.870,00". Item sem valor fixo mantém o unitário do pedido ("20 x Provas Digitais Extras - R$ 50,00 un. - Subtotal R$ 1.000,00"). Antes saía o unitário do pedido ("R$ 3,50 un."), que não fechava com a nota.
- Item cancelado no pedido não aparece na tabela. Pelo menos um item tem de ficar marcado.
- **Endereço do tomador:** é sempre o endereço **principal** do tomador, pela mesma regra do destinatário da NF-e: se houver mais de um marcado como principal, vale o escrito em CAIXA ALTA (o da Receita Federal) e, depois, o mais recente. Não há lista para escolher. Exemplo: no pedido 23991 vai o endereço da Maxion (Rua Furriel Luiz Antonio de Vargas, 239); no 24623, o principal da Zaffari, entre os cinco endereços dela.
- **Sem endereço utilizável não há rascunho:** tomador sem endereço, sem endereço principal, ou com o principal incompleto (texto inválido como "NULL", "[object Object]" ou "<RUA>", ou sem rua, cidade ou UF). A janela diz qual é o caso. Corrija o cadastro do cliente.
- Na seção **Pagamento do pedido**, a tabela é só leitura e não é enviada na nota. O pagamento não vai na **Descrição do serviço**, e as **Informações complementares** vêm só com a **Observação para a nota fiscal** do pedido (vazias quando não há). O bloco **10. Observações e Condições** da proposta nunca entra na nota.
- As informações complementares são opcionais e têm até 2000 caracteres. Acima disso o **Criar rascunho** fica apagado. Quebra de linha é mantida. A proposta já avisa em vermelho quando a **Observação para a nota fiscal** passa de 2000.
- A observação do pedido entra na janela quando ela é aberta. Rascunho e nota que já existiam não mudam; para levar a observação a um rascunho criado antes, use **Criar outro rascunho**.
- O serviço escolhido precisa estar ativo e ter código de tributação e NBS de 9 dígitos no cadastro. Sem isso o **Criar rascunho** fica apagado.
- Só entra na nota serviço com o NBS 121011000. Serviço com outro NBS é recusado até o banco ser ajustado para gravar o NBS do serviço.
- **NBS do rascunho:** super administrador e administrador veem o campo **NBS** e o botão **Salvar NBS** no rascunho (ou na nota com erro de envio), antes de emitir. O NBS precisa ter exatamente 9 dígitos, sem pontos. Nota autorizada, em análise, recusada ou cancelada não muda. Para os outros usuários o NBS aparece só para leitura. A alteração fica registrada com o nome de quem mudou.
- Os serviços da lista vêm do cadastro de serviços da NFS-e. A janela não cadastra nem altera serviço.
- A natureza da operação não vai escrita na **Descrição do serviço**. O aviso de natureza da operação não selecionada continua aparecendo; ele não bloqueia a nota.
- **Quem é o tomador:** o pagador escolhido no pedido, quando ele é diferente do cliente; sem pagador, o cliente do pedido. É a mesma regra do destinatário da NF-e de produto. Nome, documento, e-mail, telefone e o endereço principal saem do cadastro do tomador. Exemplo: no pedido 23991 o cliente é a Companhia Zaffari e o pagador é a Maxion, então a NFS-e sai contra a Maxion, com o endereço da Maxion.
- Trocar o pagador do pedido depois de criar o rascunho não muda o tomador já gravado. Para atualizar, crie outro rascunho.
- A descrição do serviço tem de 1 a 1000 caracteres. Acima disso o **Criar rascunho** fica apagado.
- **Total na descrição** (12/11/2026): a linha "Total: R$ X" é sempre o **Valor da nota**, nunca uma conta à parte. Se a descrição tiver uma linha "Total:" com outro valor, o rascunho não é criado (a janela e o servidor recusam). Quem apaga a linha "Total:" cria a nota sem ela. Rascunhos e notas criados antes não mudam.
- Os vencimentos do faturado não vão na descrição: quando a NFS-e é criada, os títulos ainda não existem e a data prevista no pedido costuma mudar quando eles são preparados.
- Quando o município do endereço principal não é reconhecido, a nota sai sem o endereço do tomador. A janela avisa e não bloqueia.
- Homologação não pede confirmação para emitir. Produção pede uma, com o resumo da nota.
- A janela nunca tenta de novo sozinha. Depois de um erro, quem decide repetir é você, com o que o quadro vermelho informar.
- O erro fica na janela até você clicar em **Dispensar**, ou até a nota ser autorizada. Fechar a janela não o apaga.
- Os alertas mostrados antes de emitir são informativos. Os marcados em vermelho apontam dado que a integração recusa: corrija o cadastro antes de enviar.
- O número que identifica a nota de serviço é o **número da NFS-e**. A referência (NFS-pedido-sequência) é interna do Vibe.
- Pedido com NFS-e **autorizada** sai da fila. A caixa **Mostrar também pedidos com NFS-e emitida** traz esses pedidos de volta. NFS-e em rascunho, em análise ou com erro mantém o pedido na fila. A nota de venda (NF-e) continua tirando o pedido da fila como antes, assim que sai do rascunho.
- Na aba **NFS-e (Serviços)** do **Histórico NF-e / NFS-e** ficam a busca (número da nota, referência, pedido, nome ou ID do cliente), os filtros por empresa, por status e por ambiente (começa em **Produção**), **Abrir PDF**, **Abrir XML**, **Copiar Link** e **Copiar chave de acesso**. Comprovante de cancelamento não há para a NFS-e: ela não se cancela pelo Vibe, e a Focus responde ao cancelamento só com o status, sem arquivo.
- Cada nota de serviço do histórico mostra o selo do ambiente: **HOMOLOGAÇÃO** ou **PRODUÇÃO**. Nota sem ambiente gravado aparece como HOMOLOGAÇÃO.
- A NFS-e não se cancela pelo Vibe. O item **Cancelar NFS-e** aparece apagado na nota autorizada; o cancelamento é pelo portal nacional (www.nfse.gov.br), avisando o fiscal.
- Nota de serviço com status que a tela não conhece (por exemplo, recusada pela prefeitura ou com retorno não reconhecido) aparece como **Em análise**. Parando o mouse sobre o status, a dica mostra o status real. Ela continua na lista e entra no filtro **Em análise**.

## O que não confundir

- **NF-e** e **NFS-e**: a NF-e é a nota dos produtos do pedido; a NFS-e é a nota de serviço, só da **BIRÔ IDEAL** e da **IDEAL GRÁFICA**. Um pedido pode ter as duas, cada uma com a própria numeração.
- Abas **NF-e (Produtos)** e **NFS-e (Serviços)** do Histórico: são listas separadas, cada uma com a própria busca e os próprios filtros. A NFS-e vem da emitida mais nova para a mais antiga.
- **Rascunho** e **nota**: o **Criar rascunho** só grava a composição no Vibe. A nota só existe para a prefeitura depois do **Emitir NFS-e**.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "A emissão de NFS-e pelo Vibe não está liberada para ..." | O pedido não é da **BIRÔ IDEAL** nem da **IDEAL GRÁFICA**. | Não há NFS-e pelo Vibe para essa empresa. |
| "Sem percentual do Simples (Lei 12.741) cadastrado para 11/2026 na ... Cadastre em Configurações → Empresas antes de emitir." | A empresa emissora não tem o percentual do mês da emissão. | Lance o mês em **Configurações** → **Empresas** e abra a janela de novo. Nada foi enviado. |
| "O cliente não tem CPF (11 dígitos) ou CNPJ (14 dígitos) no cadastro." | O documento do cliente está vazio ou incompleto. | Corrija o cadastro do cliente e abra a janela de novo. |
| "O tomador não tem endereço cadastrado." / "O tomador não tem endereço principal no cadastro." / "O endereço principal do tomador está com o cadastro incompleto (rua, cidade ou UF)." | Não há endereço principal utilizável no cadastro do tomador. | Corrija o endereço principal no cadastro do cliente e abra a janela de novo. |
| "O serviço ... está sem código de tributação no cadastro." ou "... sem NBS de 9 dígitos no cadastro." | O cadastro do serviço está incompleto. | Peça ao administrador para acertar o cadastro do serviço. |
| "O serviço ... está inativo." | O serviço foi desativado depois que a janela abriu. | Feche e abra a janela, e escolha outro serviço. |
| "O serviço ... tem NBS ..., mas o banco ainda grava 121011000 em toda nota." | O serviço tem um NBS que o banco ainda não sabe gravar na nota. | Avise o administrador. A emissão com esse serviço depende de ajuste no banco. |
| "Não foi possível ler os serviços da NFS-e. Sem serviço, o rascunho não é criado." | O servidor não conseguiu ler o cadastro de serviços. | Feche e abra a janela. Se continuar, avise o administrador. |
| "Esta nota ainda não tem PDF guardado." (ou XML) | A nota foi autorizada, mas o arquivo ainda não chegou ao armazenamento. | Clique em **Consultar agora** no Histórico ou tente mais tarde. |
| "O PDF desta nota não foi encontrado no armazenamento." (ou XML) | O arquivo não está onde deveria. | Avise o administrador. |
| "O município deste endereço não foi reconhecido. A nota sairá sem o endereço do tomador." | A cidade ou a UF do endereço não confere com a lista oficial de municípios. | Pode seguir. Para a nota sair com endereço, corrija a cidade e a UF no cadastro do cliente antes de criar o rascunho. |
| "O valor difere da soma dos itens marcados (R$ ...)." / "... mais o frete (R$ ...)" | O valor digitado não é o sugerido (itens marcados, mais o frete na nota integral). | Confirme se é isso mesmo, ou clique em **Usar a soma**. Não bloqueia. |
| "Esta janela é de uma versão anterior do Vibe. Atualize a página (F5) e abra a NFS-e de novo." | A página estava aberta desde antes de uma atualização do Vibe e montaria a nota pela regra antiga. | Aperte F5 e abra a NFS-e de novo. Nada foi gravado. |
| "A linha Total da descrição (R$ ...) não bate com o Valor da nota (R$ ...)." | A linha "Total:" da descrição foi escrita à mão com um valor diferente do campo **Valor da nota**. | Corrija um dos dois ou clique em **Refazer a partir dos itens**. Nada foi gravado. |
| "Marque pelo menos um item do pedido." | Nenhum item ficou marcado. | Marque o item que entra na nota. |
| "N de 1000 caracteres: reduza o texto para criar o rascunho." | A descrição passou do limite. | Encurte a descrição. |
| "N de 2000 caracteres: reduza o texto para criar o rascunho." | As informações complementares passaram do limite. | Encurte o texto. |
| "Sem informações complementares" | O rascunho ou a nota foi criado sem texto. | Nada a fazer. Se o texto era necessário e a nota ainda é rascunho, crie outro rascunho. |
| "Este pedido já tem NFS-e autorizada (nº N)." | Alguém já emitiu a nota deste pedido. | Use a nota existente. A janela passa a mostrá-la. |
| "A NFS-e ... deste pedido está em análise. Aguarde o desfecho antes de criar outra." | Há uma nota do pedido sem resposta da prefeitura. | Clique em **Consultar agora** ou volte mais tarde. |
| "A resposta não chegou, mas o rascunho ... foi criado." | A criação do rascunho demorou ou a conexão caiu, e o rascunho existe. | Confira o rascunho mostrado e emita por ele. Não crie outro. |
| "A resposta não chegou e o rascunho NÃO foi criado." | A criação não chegou ao servidor. | Clique em **Criar rascunho** de novo. |
| "A resposta não chegou, mas o envio saiu: a nota está em análise." | A emissão demorou ou a conexão caiu, e a nota foi enviada. | Aguarde. A janela acompanha sozinha; se quiser, clique em **Consultar agora**. |
| "A resposta não chegou, mas a nota foi AUTORIZADA (NFS-e nº N)." | A resposta se perdeu, mas a nota saiu. | Nada a fazer: a nota está emitida. |
| "... o envio foi registrado e pode estar a caminho. NÃO emita de novo" | O envio foi iniciado e ainda não há retorno gravado. | Não clique em emitir. Aguarde e use **Consultar agora**. |
| "A resposta não chegou e o envio NÃO foi registrado. A nota continua como rascunho." | A emissão não chegou ao servidor. | Clique em **Emitir NFS-e** de novo. |
| "A resposta não chegou e não foi possível conferir o estado da nota." | A conexão caiu e a releitura também falhou. | Feche a janela, abra de novo e confira o que aparece antes de repetir. |
| "A leitura dos dados do pedido demorou demais." ou "Sem conexão com o servidor" | Os dados do pedido não carregaram. | Clique em **Ler de novo**. |
| "Outra emissão desta mesma nota já está em andamento." | Duas pessoas clicaram em emitir a mesma nota. | Aguarde e clique em **Consultar agora**. |
| "Sem permissão para emitir NFS-e (fiscal.emit_nfse)." | Seu perfil não tem a permissão **Emitir NFS-e (Serviço)**. | Peça a emissão a quem tem a permissão, ou peça a permissão ao administrador. |
| "A empresa ... está sem o ambiente de NFS-e definido ..." | O cadastro da empresa emitente está sem o ambiente de NFS-e. | Avise a equipe técnica: hoje o ambiente da empresa (homologação ou produção) é definido direto no banco de dados, e não existe tela para isso. Depois que a equipe técnica definir, emita de novo. |
| "Esta nota de serviço já foi emitida (número N). Nova emissão bloqueada." | A nota já tem número de NFS-e. | Não reenvie. Use a nota existente; clique em **Consultar agora** para atualizar o que a janela mostra. |
| "Esta NFS-e não pode ser enviada de novo: ..." | O retorno guardado da integração mostra que a prefeitura já processou esta nota. | Clique em **Consultar agora** para trazer o desfecho. Só crie outra nota se esta não tiver sido autorizada. |
| "Emissão não permitida: a nota está em ..." | A nota já foi enviada ou está em um status que não aceita envio. | Clique em **Consultar agora** e aguarde o desfecho. |
| "Não foi possível contatar a integração fiscal. A nota segue pronta para envio." | O Vibe não conseguiu falar com a integração fiscal. | Clique em **Consultar agora**; se a nota continuar como rascunho, clique em **Emitir NFS-e** de novo. Se repetir, avise o suporte. |
| Faixa vermelha com a mensagem da prefeitura ou do envio | A nota foi recusada ou o envio falhou. | Leia a mensagem. Em erro de envio, corrija e clique em **Reenviar NFS-e**; em nota recusada pela prefeitura, abra a janela de novo e crie outro rascunho. |
| "A integração fiscal não respondeu à consulta. O status mostrado é o último gravado." | A consulta não chegou à integração. | Tente **Consultar agora** em alguns minutos. |
| "A nota continua em análise. Consulte depois." | Passaram 5 minutos sem resposta da prefeitura. | Clique em **Consultar agora** ou feche e volte pelo botão **NFS-e em análise**. |

## Veja também

- [Notas fiscais](notas-fiscais.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Carteira (contas a receber)](carteira.md)
- [Pedidos (lista)](pedidos.md)

## Arquivos de origem

- `src/features/nfse/components/GerarNfseModal.tsx`
- `src/features/nfse/components/PecasNfse.tsx`
- `src/features/nfse/lib/regras-emissao.ts`
- `src/features/fiscal/lib/observacao-nota-fiscal.ts`
- `src/features/fiscal/components/SelosDeObservacao.tsx`
- `src/features/nfe/lib/valor-item-nfe.ts`
- `src/features/nfse/lib/janela-nfse.ts`
- `src/features/nfse/lib/composicao-nfse.ts`
- `src/features/nfse/services/nfse-pedido.server.ts`
- `src/app/api/fiscal/rascunho-nfse/route.ts`
- `src/app/api/fiscal/emitir-nfse/route.ts`
- `src/app/api/fiscal/consultar-nfse/route.ts`
- `src/app/api/fiscal/nfse-arquivo/route.ts`
- `src/features/fiscal/NotasFiscaisPage.tsx`
- `src/features/nfse/services/nfse-financeiro.service.ts`
- `src/lib/fiscal/pagador-do-pedido.ts`
- `src/features/nfse/lib/percentual-simples.ts`
- `src/features/nfse/services/percentual-simples.server.ts`
- `src/features/configuracoes/PercentualSimplesPage.tsx`
- `src/app/(erp)/configuracoes/empresas/page.tsx`
- `src/constants/navigation.ts` (item **Empresas** do menu)
- `src/app/api/configuracoes/percentual-simples/route.ts`
