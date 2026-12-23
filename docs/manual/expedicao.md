# Expedição

> **Última revisão:** 23/12/2026 (CEP de entrega diferente do cotado exige recotar para o CEP certo antes de despachar; a liberação de ADM só vale para o valor a mais, depois da recotação; caso 26918). 22/12/2026 (o aviso de pedido pronto da Azul leva o número da AWB; pedido da Azul sem AWB não envia aviso; ao salvar a AWB ou o **Conhecimento**, a tela oferece avisar o cliente). 21/12/2026 (AWB Azul cancelada com motivo registrado libera uma nova AWB pelo **Despachar**; caso 26869). 21/12/2026 (a Expedição escolhe a base de retirada da Azul antes de emitir a AWB; a base aparece na etiqueta e na **Minuta Azul**; caso 26869). 21/12/2026 (**Etiqueta Azul** e **Minuta Azul** abrem e baixam com o nome "Etiqueta Azul - AWB 577-<número> - Pedido <número>.pdf" e "Minuta Azul - AWB 577-<número> - Pedido <número>.pdf", e não mais com nome aleatório; na minuta, rua e número na mesma linha e o bairro embaixo, sem o "SN" solto; caso 26790). 21/12/2026 (**Minuta Azul** no layout da minuta do portal da Azul, com a declaração, as assinaturas EXPEDIDOR e RECEBEDOR e o código de barras da AWB). 21/12/2026 (o serviço da AWB Azul vem do frete escolhido na proposta, só como informação; ECOMM, STANDARD e EXPRESSO saem pela API, e outro serviço ou proposta sem frete da Azul bloqueiam a emissão com aviso). 21/12/2026 (**Minuta Azul** no menu de ações do card e no **Despachar**, com a AWB emitida: minuta da AWB em PDF A4 para entregar a carga na base; a AWB entra no conhecimento como "AWB: <número> AZUL LOGÍSTICA <serviço>" e não some mais ao confirmar o despacho com o campo vazio). 20/12/2026 (**Recotar frete** segue [Configurações → Fretes](configuracoes-fretes.md): serviço desligado não aparece, e o pedido recota com a margem gravada na cotação dele, não com a margem nova). 17/12/2026 (AWB e **Etiqueta Azul** também para a Ideal Birô e a E3 Brindes, cada uma pela própria conta corrente na Azul). 15/12/2026 (a **Etiqueta Azul** abre em PDF 10x15, uma página por volume, com a AWB, as bases de origem e destino, o destinatário, o código de barras e o QR de cada volume; a Azul manda os dados e o Vibe monta a etiqueta; antes aparecia "formato que o Vibe não reconhece", AWB 02916351). 14/12/2026 (pedido sem NF-e de venda e com nota de remessa autorizada: a Expedição, a etiqueta e a AWB da Azul usam a remessa). 10/12/2026 (o telefone da **Etiqueta de retirada** segue a mesma escolha da 10x15: o primeiro campo do cadastro que é telefone; campo com texto é ignorado e, se nenhum servir, a etiqueta sai sem telefone; caso 21055). 10/12/2026 (pedido da Integração Lisiton: a **Etiqueta de retirada** sai com o nome e o telefone do cliente final, como a 10x15; sem telefone dele, vai o da Lisiton; caso 26577). 09/12/2026 (a transportadora da Azul passa a ser o cadastro 70362, AZUL LINHAS AEREAS BRASILEIRAS S.A., no lugar do 808, SVT; pedido antigo com o 808 e frete da Azul continua sendo Azul e sai na nota com o 70362). 09/12/2026 (**Qtd. volumes** aceita até 999; antes recusava acima de 50, e o 26304 tem 67). 09/12/2026 (a AWB e a **Etiqueta Azul** saíram do menu do card e foram para dentro do **Despachar**, no lugar da prepostagem dos Correios, quando a transportadora é a do cadastro 808; a cidade do endereço de entrega é conferida na lista oficial de municípios). 09/12/2026 (AWB Azul sem coleta e sem entrega: a janela mostra a base de retirada e exige as três medidas por volume, que ficam gravadas; a AWB vira o conhecimento quando o campo está vazio; item **Etiqueta Azul** no menu do card). 03/12/2026 (a busca com 3 caracteres ou mais acha pedido entregue em qualquer data; a lista sem busca não muda). 23/11/2026 (pedido entregue sem nota, sem título e sem valor recebido pode ter o valor ajustado na proposta sem voltar o status). 19/11/2026 (reenvio aberto: o card e o **Despachar** mostram o envio do reenvio — tipo, transportadora, frete —, sem o rastreio do envio que voltou, sem **Recotar frete** nem trava de frete; prepostagem dos Correios recusada quando o reenvio sai por outro tipo). 18/11/2026 (reenvio: escolher como cobrar o frete do reenvio — **diferença**, **frete cheio** ou **sem cobrança**, só administrador; o valor a cobrar é o que trava o redespacho e vira o PIX; quadro **Pedido reenviado** na aba Fretes da proposta). 18/11/2026 (reenvio de pedido devolvido com diferença de frete: cotar o frete na janela **Reenviar**, PIX da diferença ou abono, nota nova quando o tipo de envio muda e trava do redespacho). 16/11/2026 (conversa do ChatGuru com número de fora do Brasil, por exemplo +598 95038797, recebe o aviso quando é a escolhida; antes o aviso recusava). 14/11/2026 (aviso vai para a conversa principal dos Contatos do pedido da aba Geral; com principal, o pedido não precisa de contato do cadastro). 13/11/2026 (diálogo Transportadora com o campo Transportadora, nome curto da transportadora do despacho; antes, 12/11/2026: pedido CIF por transportadora não fica na coluna Correios por causa de um SEDEX anterior, caso 24974)
> **Caminho no menu:** Expedição (item direto do menu lateral, sem subitens; é o quarto, depois de Conferência, Pedidos e Clientes). Também se chega pela aba **Expedição** no topo do Kanban e da Fila de impressão da Produção.
> **Endereço:** `/expedicao`

## Para que serve

É a bancada de saída dos pedidos: do acabamento até a entrega. Aqui o expedidor confere peso e volumes, imprime a etiqueta, gera a prepostagem dos Correios, despacha, confirma a coleta, a retirada no balcão e a entrega.

A tela também avisa o que está atrasado ou prometido para hoje e segura o despacho quando o frete cobrado na proposta não corresponde mais ao envio.

## Quem acessa

- Vê a tela quem tem a permissão **Visualizar Expedição** no perfil, além de Administrador e Super Administrador. Quem não tem recebe "Acesso Negado — Você não tem permissão para visualizar a Expedição." Só com essa permissão já dá para gerar etiquetas, a declaração de conteúdo e consultar o rastreio.
- Para agir (marcar pronto, despachar, confirmar coleta, retirada e entrega, voltar status, editar dados de expedição, gerar prepostagem, recotar frete) é preciso a permissão **Processar Envio / Retirada**. O perfil Expedidor já nasce com as duas.
- Só o administrador da Expedição (permissão **Configurar Expedição**, ou Administrador) libera a aplicação de uma recotação, libera um despacho travado pela diferença de frete e marca uma prepostagem como cancelada.
- **Corrigir frete** aparece para quem tem a permissão **Editar Proposta Paga** (ou Administrador).
- **Reenviar (pedido devolvido)** aparece para quem tem a permissão **Reenviar Pedido Devolvido** (ou Administrador). Nenhum perfil nasce com ela: quem administra os perfis concede.
- **Encerrar teste** é exclusivo do Super Administrador.
- A caixa **Avisar o cliente pelo WhatsApp** do despacho e, na janela **Avisar cliente** do menu, os botões **Avisar cliente: pedido pronto**, **Reenviar** e **Atualizar status** pedem a permissão **Processar Envio / Retirada** (ou Administrador). Quem só tem **Visualizar Expedição** abre a janela **Avisar cliente** e vê o aviso já enviado, sem os botões.
- **Liberar número** (no aviso por diálogo em resultado desconhecido) e o diagnóstico do ChatGuru aparecem só para o Administrador.
- **Testar modelo** aparece só com o modo teste ligado, só em pedido do cliente de teste (#14) e só para quem tem **Processar Envio / Retirada** (ou Administrador).
- **Ver conversas do cliente** (abaixo do aviso) aparece para quem tem **Processar Envio / Retirada** (ou Administrador). Não grava nada no cadastro.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

#### Topo da tela e filtros

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Voltar para Fila Geral (OS)** | Faixa no alto da tela, ao lado de "Expedição e Logística" | Abre o painel de Produção (`/pedidos`) |
| **Transportadoras** | Cabeçalho, à direita do título | Abre a lista de transportadoras cadastradas |
| **Expedição do dia** | Cartão do topo ("Atrasados e prometidos hoje") | Filtra atrasados e prometidos para hoje, em qualquer etapa. É o filtro com que a tela abre |
| **Pronto p/ expedir** | Cartão do topo ("A despachar e aguardando coleta") | Filtra os pedidos com status Na Expedição |
| **Próximos Dias** | Cartão do topo ("Previsão de envio futura"), entre Pronto p/ expedir e A retirar | Filtra os pedidos em aberto, ainda não despachados, com previsão de envio depois de hoje |
| **A retirar** | Cartão do topo ("Cliente busca no balcão") | Filtra os pedidos com status A Retirar |
| **Em trânsito** | Cartão do topo ("Com a transportadora") | Filtra os pedidos com status Em Trânsito |
| **Entregues** | Cartão do topo ("Últimos 7 dias") | Filtra os pedidos entregues nos últimos 7 dias, do mais recente para o mais antigo |
| **Ver em lista** / **Ver por transportadora** | Abaixo dos cartões, à esquerda da legenda de cores | Alterna entre o Kanban e a tabela. O texto diz para onde o botão leva |
| Campo **Buscar por nº do pedido, cadastro, cliente, rastreio ou transportadora...** | Caixa de filtros | Busca nas duas visões |
| **Todos os fretes** | Caixa de filtros | Filtra por categoria de transporte: Correios, Motoboy, Retira balcão, Rodoviário, Aéreo, Veppo, Extras |
| **Todas Empresas** | Caixa de filtros | Filtra pela empresa do pedido |
| **Todos os pedidos** / **Só complementos** / **Só com complemento** | Caixa de filtros | Filtra pelo vínculo de pedido complementar |
| **Limpar filtros** | Caixa de filtros | Volta ao estado inicial: Expedição do dia, Kanban, sem busca e sem filtros |

#### Kanban e lista

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| Nome da coluna com a contagem (**Correios**, **Motoboy**, **Retira balcão**, **Rodoviário**, **Aéreo**, **Veppo**, **Extras**) | Barra fixa no topo do Kanban | Rola o Kanban até a coluna |
| Setas (ícones; texto "Ver colunas à esquerda" / "Ver colunas à direita") | Pontas da barra do Kanban | Rolam uma coluna por vez |
| Ícone de arquivo com seta (texto "Baixar DANFE - …" ou "Baixar DANFE (N notas)") | Canto do card, ao lado do menu; só com nota autorizada | Abre a DANFE. Com mais de uma nota, abre a lista **Baixar DANFE** para escolher |
| Ícone **⋯** (texto "Ações") | Canto do card no Kanban | Abre o menu de ações do pedido. A ação principal da etapa é o primeiro item |
| **⋯ Acoes** (escrito assim, sem acento) | Coluna **Ações** da lista | Abre o menu de ações do pedido. Em tela estreita o menu abre de baixo para cima, com o título "Menu de acoes" e o botão **Fechar** |
| Código de rastreio (texto "Copiar código") | Coluna **Rastreio** da lista | Copia o código |
| **Marcar pronto** | Botão na lista; primeiro item do menu no Kanban. Pedido ainda na fábrica | Pede confirmação e leva o pedido para a bancada |
| **Despachar** | Idem. Pedido Na Expedição ainda não despachado | Abre a janela **Despachar pedido** |
| **Confirmar coleta** | Idem. Pedido despachado aguardando coleta | Pede confirmação e leva o pedido para Em Trânsito |
| **Confirmar retirada** | Idem. Pedido A Retirar | Abre a janela **Confirmar retirada** |
| **Marcar entregue** | Idem. Pedido Em Trânsito | Pede confirmação e conclui o pedido como Entregue |
| **Avisar cliente: pedido pronto ({diálogo})** | Janela **Avisar cliente** do menu de ações (desde 10/11/2026 não fica mais na frente do card, na lista, no celular nem no Kanban); só em pedido sem aviso | Executa no ChatGuru o diálogo da forma de envio do pedido (Sedex, Motoboy, Retira, Veppo, Azul ou Transportadora) na conversa do cliente no ChatGuru (ver "Para qual conversa vai o aviso"); quando a regra não decide sozinha, abre antes a escolha da conversa. Fica apagado, com o motivo embaixo, quando a forma de envio não tem diálogo, quando é SEDEX sem etiqueta ou quando é Azul sem AWB |
| "Aviso enviado em … por …" (ou "Tentativa de aviso em … por …") | Janela **Avisar cliente**, no lugar do botão, depois do envio | Mostra quando, quem e o estado do aviso |
| **Atualizar status** | Só nos avisos antigos por texto (até 06/11/2026), enquanto não estão entregues ao WhatsApp | Consulta o ChatGuru. Não envia nada. Aviso por diálogo não tem status para consultar |
| **Reenviar** | Abaixo do aviso; some quando a forma de envio não tem diálogo, quando falta a etiqueta do SEDEX e quando o WhatsApp está travado | Pede confirmação e executa o diálogo de novo |
| **Liberar número** | Só para o Administrador, abaixo do aviso por diálogo em **resultado desconhecido** | Abre a janela **Liberar número**: "Conferi no ChatGuru: a mensagem foi enviada" deixa o aviso como executado, sem reenviar; "não foi enviada" deixa como falhou, e o **Reenviar** volta. Registra quem liberou, quando e o que respondeu |
| **Testar modelo** | Só com o modo teste ligado e em pedido do cliente #14, num quadro tracejado abaixo do aviso, com a lista dos seis diálogos | Pede confirmação e manda o diálogo escolhido ao contato do pedido, sem olhar a forma de envio. Não conta como aviso do pedido |
| **Ver conversas do cliente** | Abaixo do aviso (em vermelho quando o ChatGuru recusou pelo número) | Abre a lista das conversas do cliente no ChatGuru (remetente 3478), com nome e número, e permite reenviar para uma, várias ou todas, com confirmação. Não grava no cadastro |
| **Para qual conversa enviar?** | Janela que abre no **Avisar cliente**, no **Reenviar** ou no **Testar modelo** quando a proposta não tem conversa escolhida na aba Artes e o WhatsApp do contato casa com várias conversas do cliente, ou com nenhuma (o **Testar modelo** não usa a conversa da aba Artes) | **Enviar para esta**, **Enviar para as marcadas** e **Enviar para todas**, cada um com confirmação; **Fechar** não envia |

#### Menu de ações do pedido

Os itens aparecem nesta ordem, cada um só quando se aplica.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Rastrear objeto** | Menu de ações; só em envio pelos Correios com código de rastreio | Abre a janela **Rastreamento** |
| **Ver conhecimento** | Menu de ações; só em envio por transportadora ou motoboy com o conhecimento preenchido | Mostra o número do conhecimento e o botão **Copiar**. Só leitura: não consulta os Correios; para corrigir, use **Editar dados de expedição** |
| **Marcar prepostagem como cancelada** | Menu de ações; só administrador da Expedição, com prepostagem ainda não marcada | Registra que a prepostagem foi cancelada no portal dos Correios |
| **Editar dados de expedição** | Menu de ações; pedido com etiqueta gerada ou já despachado | Abre a mesma janela do despacho em modo de edição |
| **Declaração de conteúdo** | Menu de ações; pedido que já chegou à Expedição e não tem nota autorizada | Abre o PDF da declaração |
| **Documentos** | Menu de ações do card; só em pedido da Integração Lisiton que veio com o link | Abre em nova aba a página da Lisiton com a nota e a etiqueta/minuta do pedido |
| **Boletim da produção** | Menu de ações; sempre | Abre o boletim do pedido |
| **Avisar cliente** | Menu de ações; pedido Na Expedição, A Retirar ou Em Trânsito | Abre a janela **Avisar cliente**, com o último aviso de pedido pronto e os botões **Avisar cliente: pedido pronto**, **Reenviar**, **Ver conversas do cliente** e, para o Administrador, **Liberar número**. É o caminho do reenvio e do aviso que não saiu no despacho |
| **Liberar aplicação da recotação** | Menu de ações; só administrador da Expedição, pedido Na Expedição | Autoriza uma aplicação de recotação na proposta |
| **Recotação já liberada** | No lugar do item acima, apagado | Só informa que já há liberação ativa |
| **Cancelar liberação** | Menu de ações, abaixo de "Recotação já liberada" | Desfaz a liberação ainda não usada |
| **Corrigir frete** | Menu de ações; quem pode editar proposta paga, sem nota autorizada, sem despacho confirmado | Abre a janela **Corrigir frete** |
| **Reenviar (pedido devolvido)** | Menu de ações; pedido Em Trânsito já despachado, sem entrega registrada, que não é complemento nem tem complemento; só com a permissão **Reenviar Pedido Devolvido** | Abre a janela **Reenviar** |
| **Voltar status** | Menu de ações; pedido que já chegou à Expedição | Abre a janela **Voltar status** |
| **Encerrar teste** | Menu de ações; só Super Administrador | Tira o pedido de teste das listas operacionais, depois de uma confirmação do navegador |

#### Janela Despachar pedido / Editar dados de expedição

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Retira no balcão** / **FOB — por conta do cliente** / **CIF — por conta da empresa** | Topo da janela, só em pedido sem modalidade definida | Escolhe quem paga o transporte |
| **Confirmo: este pedido deixa de ir pelos Correios.** | Caixa de marcar no aviso amarelo, em pedido FOB que estava definido para os Correios | Troca o transporte para transportadora |
| **Recotar frete** | Bloco "Recotar frete", em pedido CIF Na Expedição | Cota de novo e registra o resultado. Não altera a proposta. Só os serviços ligados em Configurações → Fretes; a margem é a da época do pedido |
| **Aplicar** | Ao lado de cada opção recotada | Grava o frete novo na proposta. Fica apagado sem liberação ou quando a opção encarece |
| **Gerar prepostagem SEDEX** | Abaixo do rastreio, em envio CIF pelos Correios. Não aparece quando o pedido tem transportadora escolhida que não é os Correios. Os dois cadastros dos Correios (o atual, da Superintendência Estadual RS, e o anterior, da sede) contam como Correios e mantêm o botão | Cria a prepostagem SEDEX e preenche o rastreio |
| **PAC** | Ao lado do botão acima | Cria a prepostagem PAC |
| **Gerar SEDEX** / **Gerar PAC** | Confirmação "Gerar outra prepostagem?" | Gera outra prepostagem em pedido que já tinha uma, inclusive uma gerada há poucos segundos na mesma janela. O servidor só aceita se a confirmação trouxer o código que você viu |
| **Gerar etiqueta 10x15** | Botão azul largo, abaixo das observações | Salva o formulário e abre a etiqueta de envio |
| **Etiqueta de retirada** | Mesmo botão, em retirada no balcão | Salva e abre a etiqueta de balcão |
| **Etiqueta Correios (oficial)** | Mesmo botão, em Correios com prepostagem | Salva e abre o rótulo oficial dos Correios |
| **Etiqueta Correios — gere a prepostagem** | Mesmo botão, apagado, em Correios sem prepostagem válida | Não abre nada: avisa que falta a prepostagem |
| **Despachar mesmo assim (há justificativa: remessa sem NF, retirada, etc.)** | Caixa de marcar no aviso vermelho de pedido sem nota | Libera o botão de confirmar |
| **Desvincular e despachar separado** | Caixa de marcar no quadro do pedido complementar | Separa o complemento, com motivo obrigatório |
| **Liberar despacho (ADM)** | Quadro vermelho da trava de frete; só administrador da Expedição | Libera um despacho, com motivo obrigatório |
| **Cliente vai retirar no balcão** | Caixa de marcar no topo do **Despachar**; só ADM pelo cadastro, em pedido CIF | Despacha o pedido CIF como retirada (A Retirar), sem mudar frete, total, modalidade da proposta nem nota. Exige **Liberar despacho (ADM)** |
| **Cancelar liberação** | Quadro verde "Despacho liberado"; só administrador da Expedição | Desfaz a liberação do despacho |
| **Fone** (telefone do destinatário) | Quadro de conferência, ao lado do bairro | Quando o cadastro tem mais de um telefone, um seletor acima do campo lista os preenchidos (WhatsApp 1, Telefone fixo comercial, WhatsApp 2), com "sem DDD" nos que têm menos de 10 dígitos; escolher um preenche o campo. Editável para quem tem a permissão de editar cadastros. Ao confirmar, se o número final for diferente do WhatsApp 1 do cadastro, ele é gravado no WhatsApp 1 do cadastro do destinatário (o pagador, quando é diferente do cliente) e vale na etiqueta e na prepostagem; os outros telefones nunca mudam. Sem a permissão, só mostra o número e o seletor fica bloqueado |
| **Avisar o cliente pelo WhatsApp** | Caixa de marcar acima dos botões do rodapé, só no despacho | Já vem marcada, com o modelo (Sedex, Motoboy, Retira, Veppo, Azul ou Transportadora) e a conversa do ChatGuru que vai receber. Marcada, o aviso de pedido pronto sai logo depois do despacho, no mesmo clique. Desmarcada, despacha sem enviar. Vem desmarcada quando o pedido já recebeu o aviso (com a data do anterior) e apagada quando o aviso não pode sair (o motivo aparece embaixo) |
| Lista das conversas do cliente | Dentro da caixa acima, quando a proposta não tem conversa escolhida na aba Artes e o WhatsApp do contato casa com várias conversas do cliente, ou com nenhuma | Marque para qual conversa (uma, várias ou **Todas**) antes de confirmar |
| **Cancelar** | Rodapé | Fecha sem gravar |
| **Salvar sem despachar** | Rodapé, só no despacho | Guarda o que foi preenchido; o pedido segue Na Expedição. Não envia aviso |
| **Confirmar despacho** | Rodapé, no despacho por transporte | Despacha o pedido e, com a caixa marcada, envia o aviso logo depois |
| **Confirmar: aguardando retirada** | Rodapé, no despacho de retirada | Leva o pedido para A Retirar e, com a caixa marcada, envia o aviso Retira logo depois |
| **Fechar** | Rodapé, depois do despacho, quando o aviso não saiu | Fecha a janela. O despacho já está gravado |
| **Salvar dados** | Rodapé, no modo de edição | Grava as correções sem mudar o status |

#### Outras janelas

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Marcar pronto** / **Confirmar coleta** / **Confirmar entrega** | Janelas de confirmação "Marcar como pronto", "Confirmar coleta" e "Confirmar entrega" | Executa a mudança de status. **Cancelar** desiste |
| **Confirmar entrega** | Janela **Confirmar retirada**, botão verde | Conclui a retirada no balcão |
| **Voltar 1 passo** | Janela **Voltar status** | Desfaz um passo, com motivo |
| **Endereço de entrega do reenvio** / **Tipo de envio** / **Motivo** | Janela **Reenviar** | Escolhe o endereço (do cliente ou do pagador), o envio (os mesmos da modalidade do pedido) e o motivo, que fica na trilha |
| **Cotar frete** / **Cotar de novo** | Quadro **Frete do reenvio**, na janela **Reenviar** (CIF, com endereço ou tipo de envio novos) | Cota o frete e lista as opções do tipo de envio; a escolhida define o frete novo |
| **Diferença** / **Frete cheio** / **Sem cobrança** | Quadro **Cobrança do frete do reenvio**, na janela **Reenviar** (CIF) | Escolhe como cobrar o frete do reenvio; cada opção mostra o valor a cobrar e a frase laranja abaixo repete o modo e o valor. **Sem cobrança** só para administrador, com motivo |
| Campo do frete (só administrador da Expedição) | Quadro **Frete do reenvio**, quando a cotação não trouxe o tipo de envio | O administrador digita o frete combinado, registrado em nome dele |
| **Voltar para a Expedição** | Rodapé da janela **Reenviar** | Registra o reenvio e põe o pedido Na Expedição. Fica apagado sem motivo |
| Selo **Reenvio N** | Coluna Pedido da lista e cabeçalho do card | Pedido que voltou devolvido e ainda não foi despachado de novo. Passe o mouse para ver o motivo |
| Ícone de setas em círculo (texto "Atualizar") | Topo da janela **Rastreamento** | Refaz a consulta do rastreio |
| **Correios confirmam a entrega — marcar ENTREGUE no sistema** | Rodapé da janela **Rastreamento**, quando os Correios acusam a entrega de um pedido Em Trânsito | Abre a confirmação de entrega |
| **Nova transportadora** | Topo da janela **Transportadoras** | Abre o cadastro de uma transportadora nova |
| **Editar** | Em cada linha da janela **Transportadoras** | Abre o cadastro daquela transportadora |
| **Rodoviário** / **Aéreo** | Janela **Corrigir frete**, pergunta "Como vai o transporte?" | Define a coluna do Kanban quando o sistema não reconhece a transportadora |
| **Confirmar correção** | Rodapé da janela **Corrigir frete** | Grava a correção. Vira **Nada a corrigir** (apagado) quando nada mudou |
| **Revisar o crédito** → **Gravar e escolher o destino** | Mesmo botão, quando sobra valor a favor do cliente | Mostra o crédito e, no segundo clique, grava a correção |
| **Preparar AWB Azul** / **Emitir AWB Azul** | Janela **Despachar pedido** (ou **Editar dados de expedição**), no lugar dos botões de prepostagem, quando o frete é CIF por transportadora e a transportadora é a Azul (cadastro 70362; nos pedidos antigos, o 808) | Abre a seção da AWB e cria a AWB na Azul, salvando a janela antes. A seção mostra a escolha da base de retirada (bases da Azul do estado do destino, com a sugerida pela Azul em primeiro e busca por cidade), o serviço, a natureza e as medidas de cada volume (comprimento, largura e altura obrigatórios). O serviço da AWB é o do frete escolhido na proposta (ECOMM, AZUL STANDARD ou AZUL EXPRESSO) e aparece só como informação: quem define é o comercial, a Expedição não troca. Passo a passo em [Expedição — despacho](expedicao-despacho.md). Desde 09/12/2026 não há mais item da Azul no menu ⋯ do card |
| **Etiqueta Azul** | Botão grande de etiqueta da janela **Despachar pedido**, depois da AWB emitida | Abre a etiqueta da Azul em PDF 10x15 para imprimir, uma página por volume, com o código de barras e o QR que a Azul bipa. A Azul manda os dados da etiqueta e o Vibe monta o PDF. Se a Azul mandar a etiqueta em ZPL, formato de impressora térmica, o arquivo .zpl é baixado com o mesmo nome. O arquivo se chama "Etiqueta Azul - AWB 577-<número> - Pedido <número>.pdf", ao abrir e ao baixar. Se a Azul recusar, a mensagem aparece na própria aba. Sem AWB, o botão continua sendo **Gerar etiqueta 10x15** |
| **Minuta Azul** | Menu de ações do card e botão logo abaixo de **Etiqueta Azul** na janela **Despachar pedido**, com a AWB emitida | Abre em PDF A4 a minuta da AWB no mesmo layout da minuta do portal da Azul, para acompanhar a carga na entrega na base: remetente, orientação "Após imprimir", declaração de segurança, assinaturas EXPEDIDOR e RECEBEDOR, as marcas "(Dobre aqui)", a base de retirada escolhida, destinatário, código de barras da AWB, data, pesos, volumes, Nota Fiscal, REF (manuseio), DESC (natureza), CUSTOMER SIGN, Service Taker (empresa do pedido, forma de pagamento PX, valor da mercadoria da NF-e, seguro próprio), TRK NUMBER, Service Type e CTe Type Code. No lugar do logotipo da Azul sai o texto AZUL CARGO. A Azul não imprime minuta pela integração: o Vibe monta o PDF com os dados que a Azul devolve (etiqueta e rastreio) e com a NF-e do pedido. O arquivo se chama "Minuta Azul - AWB 577-<número> - Pedido <número>.pdf", ao abrir e ao baixar. O endereço sai como na NF-e: rua e número na mesma linha (com o complemento, se houver) e o bairro embaixo; "SN" só quando o endereço não tem número. Se a Azul recusar, a mensagem aparece na própria aba. Só lê, não grava nada. AWB cancelada não abre |
| **Manter crédito para uso futuro** / **Devolver ao cliente (solicitar ao Financeiro)** / **Abater débito existente** | Janela "Diferença Financeira — Crédito ao Cliente", depois da correção | Escolhe o destino do crédito. **Confirmar** registra |

## Passo a passo

### Entender a tela

1. No topo ficam seis cartões, e cada um é um filtro. A tela abre em **Expedição do dia**.
   - **Expedição do dia** — atrasados e prometidos para hoje, em qualquer etapa, inclusive os que ainda estão na fábrica.
   - **Pronto p/ expedir** — pedidos com status Na Expedição: os que ainda vão ser despachados e os já despachados que aguardam a coleta.
   - **Próximos Dias** — pedidos com previsão de envio depois de hoje (data de hoje no horário de Brasília), que ainda não saíram. É a mesma regra do cartão Expedição do dia, só que com a data futura em vez da de hoje; a contagem e a lista são as mesmas. Um pedido pronto com previsão futura aparece neste cartão e também em Pronto p/ expedir.
   - **A retirar** — pedidos com status A Retirar: estão no balcão esperando o cliente buscar.
   - **Em trânsito** — pedidos com status Em Trânsito: já saíram com Correios, transportadora ou motoboy.
   - **Entregues** — pedidos com status Entregue nos últimos 7 dias. Sem busca, o pedido entregue continua no painel por 30 dias.
2. Clicar num cartão troca o filtro. Clicar de novo no mesmo cartão não desfaz; para voltar ao início use **Expedição do dia** ou **Limpar filtros**.
3. Abaixo dos cartões, a busca aceita número do pedido, número do cadastro, nome do cliente (razão ou fantasia), rastreio ou transportadora. O número de um pedido complementar também acha o principal, e vice-versa.
   - Com 3 caracteres ou mais, a busca procura pedidos entregues em qualquer data, como na Conferência de pagamentos, e aparece o aviso **Busca em todas as datas**. Os entregues achados ficam no cartão **Entregues**. Se outro cartão estiver aberto, o aviso mostra o botão **Ver N entregues**.
   - Fora do período do painel, um pedido entregue é achado pelo número do pedido (completo), pelo número do cadastro (completo), pelo nome do cliente ou pelo rastreio. Pelo nome da transportadora, não. Aparecem no máximo os 200 mais recentes; acima disso, o aviso pede para refinar a busca.
   - Apagando a busca, a lista volta a ser a de sempre.
4. Os filtros ao lado são **Todos os fretes** (por categoria), **Todas Empresas** e **Todos os pedidos** / **Só complementos** / **Só com complemento**.
5. O botão **Transportadoras**, no cabeçalho, abre a lista de transportadoras cadastradas, com **Nova transportadora** e **Editar**.

### Usar o Kanban e a lista

1. A tela abre no Kanban. As colunas são as categorias de transporte, nesta ordem: **Correios**, **Motoboy**, **Retira balcão**, **Rodoviário**, **Aéreo**, **Veppo** e **Extras**. Coluna vazia não aparece. Pedido ainda sem categoria definida fica em **Extras**. Pedido CIF com transportadora escolhida que não é os Correios não fica na coluna **Correios** antes do despacho, mesmo que um SEDEX anterior tenha deixado a categoria Correios gravada, e qualquer que seja o texto do frete. A exceção é a prepostagem dos Correios já gerada e não cancelada: o pedido segue em **Correios** até alguém cancelá-la. Depois do despacho, vale a categoria registrada no despacho.
2. A barra no topo do Kanban lista as colunas com a quantidade de cada uma. Clique no nome para ir até a coluna; as setas rolam uma coluna por vez.
3. Dentro de cada coluna, os pedidos prontos para despachar aparecem primeiro.
4. Cada card mostra o número do pedido, o cadastro (`cli 8469`), o nome do cliente, a cidade de entrega, o pagador (quando é outra pessoa), quem leva, o último acontecimento com data e hora ("Pronto", "No balcão", "Despachado", "Coletado", "Entregue"), a data prevista (`prev`), peso, volumes e o frete cobrado. Nas entregas por motoboy (coluna **Motoboy**), o bairro aparece em negrito ao lado da cidade, para montar a rota do dia.
5. Quando o pedido tem nota autorizada, o card traz o ícone de baixar a DANFE.
6. As ações ficam no ícone **⋯** do card (ao passar o mouse aparece "Ações"). A ação principal da etapa é sempre a primeira da lista.
7. Clique em **Ver em lista** para trocar para a tabela, e em **Ver por transportadora** para voltar ao Kanban. Na lista a ação principal vira um botão na coluna **Ações**, ao lado do botão **⋯ Acoes** que abre o mesmo menu, e o rastreio pode ser copiado com um clique.
8. O selo de status mostra **Na Expedição**, **A Retirar**, **Em Trânsito** e **Entregue**. No Kanban, o selo some quando repete o cartão do topo que está ativo.

### Ler as cores e os avisos de prazo

1. A legenda ao lado do botão de visão vale para o fundo do card no Kanban e para o ponto ao lado do status na lista:
   - branco — **ainda na fábrica**;
   - azul — **na bancada, a despachar**;
   - laranja — **despachado, aguardando coleta**;
   - verde — **já saiu**.
2. O selo vermelho **ATRASADO Nd** aparece quando a data prometida já passou e o pedido ainda não saiu da bancada. Na lista, a linha inteira fica avermelhada.
3. O selo âmbar **HOJE** aparece quando a promessa é para hoje e o pedido ainda não saiu. Na lista, a linha fica amarelada.
4. Na lista, **SEM NF** aparece em vermelho para pedidos com status Na Expedição, A Retirar ou Em Trânsito sem nota autorizada.
5. Os selos **Compl. de #X** e **+ compl. #Y** marcam pedido complementar. O **+ compl.** fica verde quando o complemento já está na Expedição e âmbar quando ainda não chegou.
6. Pedidos de um mesmo grupo de complemento mostram o selo roxo **Vinculados: #A · #B** e uma faixa roxa na lateral do cartão. Cada número tem uma bolinha: verde quando aquele pedido já está pronto para expedir (ou já saiu), âmbar quando ainda não; passe o mouse no número para ver o status. A faixa e o selo só informam: não mudam o que o botão **Despachar** faz.
7. **Acompanhar** (selo e faixa rosa): pedidos ligados na aba **Fretes** da proposta, que só saem quando todos do grupo estão prontos para expedir (na Expedição, status Na Expedição ou já despachado). O administrador da Expedição vê no selo o botão **Soltar do grupo**: escolha o pedido a tirar e escreva o **Motivo** (obrigatório). Quando todos do grupo saem, o grupo se encerra sozinho. O grupo pode ter até 50 pedidos (acima de 10, o cartão do pedido avisa que um pedido parado segura todos). O vínculo pode ser feito desde o status NOVO; enquanto um pedido do grupo não chega à Expedição, os outros não despacham e o aviso mostra quem falta (por exemplo, "Faltam: #23457 (NOVO)"). Se esse pedido for cancelado, ele deixa de segurar o grupo; se for preciso liberar sem cancelar, o administrador usa **Soltar do grupo**.

### Ler as instruções de entrega

1. Pedido com **Instruções de entrega** escritas (na aba **Produção / Expedição / Notas** do pedido ou no boletim) mostra um ícone de aviso âmbar no card do Kanban, ao lado do menu de ações, e no cartão do celular, ao lado do número. Passe o mouse (ou toque e segure) para ler o texto.
2. Na lista, o texto aparece inteiro na coluna **Pedido**, em um quadro âmbar **Instruções de entrega**.
3. Na janela **Despachar pedido** (e em **Editar dados de expedição**), o mesmo quadro aparece no topo, antes dos campos.
4. Pedido sem instruções não mostra nada: nem ícone, nem quadro.
5. A Expedição só lê. Para mudar o texto, edite o pedido (aba **Produção / Expedição / Notas**) ou a OS (**BLOCO 2**).

### Marcar o pedido como pronto

1. No pedido que ainda está em produção ou acabamento, clique em **Marcar pronto**.
2. Confirme em **Marcar pronto**. O pedido passa para o status Na Expedição e vai para a bancada.

O pedido também chega à Expedição pela Revisão do boletim da produção.

### Avisar o cliente que o pedido está pronto

Desde 07/11/2026 o aviso não é mais um texto livre: é um **diálogo** do ChatGuru, com modelo aprovado, um para cada forma de envio. Pela conta oficial do WhatsApp, texto livre só chega a quem falou com a Ideal nas últimas 24 horas.

Desde 10/11/2026 o aviso sai no **Confirmar despacho** (ou **Confirmar: aguardando retirada**), no mesmo clique. O botão **Avisar cliente: pedido pronto** saiu da frente do card (lista, celular e Kanban) e foi para a janela **Avisar cliente** do menu de ações, que serve para o reenvio.

1. Em **Despachar**, acima dos botões, a caixa **Avisar o cliente pelo WhatsApp** já vem marcada. Ela mostra o modelo ("Modelo: Sedex") e a conversa que vai receber ("vai para {nome no ChatGuru} ({número})"). O modelo acompanha o que está na janela: trocar o transporte, gerar a prepostagem ou digitar o rastreio muda o que a caixa mostra.
2. Se a proposta não tem conversa escolhida na aba Artes e o WhatsApp do contato casa com várias conversas do cliente, ou com nenhuma, a lista das conversas aparece dentro da caixa. Marque uma, várias ou **Todas** antes de confirmar. Sem marcar, o **Confirmar despacho** avisa "Escolha a conversa do aviso ou desmarque a caixa."
3. Clique em **Confirmar despacho**. O despacho é gravado primeiro; o aviso sai logo depois. O Vibe grava na conversa os campos do diálogo e executa o diálogo, no mesmo WhatsApp da Ideal. O botão mostra "Enviando aviso..." enquanto isso.
4. Saiu: a janela fecha e aparece "Aviso enviado ao cliente", com o diálogo e o estado (**diálogo executado no ChatGuru**). "Executado" quer dizer que o ChatGuru aceitou executar o diálogo. O ChatGuru não devolve confirmação de entrega para diálogo.
5. Não saiu (sem conversa no ChatGuru, sem modelo para a forma de envio, rastreio faltando, AWB da Azul faltando, regra dos 2 minutos do ChatGuru, recusa do ChatGuru, resultado desconhecido): **o despacho continua valendo**. A janela fica aberta com "Despacho confirmado." e o motivo, e o botão **Fechar**. O reenvio fica no menu de ações do card, em **Avisar cliente**.
6. Para despachar sem enviar, desmarque a caixa. **Salvar sem despachar** nunca envia nada.
7. Pedido que já recebeu o aviso: a caixa vem desmarcada, com "Este pedido já recebeu o aviso em {data e hora} por {usuário}". Marcar de novo manda outra mensagem (é um reenvio). Com um aviso em andamento ou em **resultado desconhecido**, a caixa fica apagada: confira no ChatGuru e use o menu.
8. Quando o aviso não pode sair, a caixa fica apagada com "O aviso não vai sair: {motivo}". O despacho pode ser confirmado normalmente.
9. Para mandar de novo depois, no menu de ações do card clique em **Avisar cliente** e, na janela, em **Reenviar**; confirme em **Reenviar aviso de pedido pronto?**. A janela vale para pedido Na Expedição, A Retirar ou Em Trânsito.

**Correios SEDEX e o rastreio no Confirmar despacho.** O diálogo Sedex precisa do código de rastreio. Ele já existe no Confirmar despacho quando a prepostagem foi gerada antes (na própria janela, por **Gerar prepostagem SEDEX**, que preenche o rastreio) ou quando o código foi digitado em **Código de rastreio (manual)**. É o caso comum: dos 617 despachos pelos Correios desde 01/10/2026, 613 têm rastreio hoje. Sem o código, o despacho segue (o rastreio não é obrigatório para despachar), mas a caixa fica apagada com "O aviso não vai sair: Gere a etiqueta dos Correios antes." Gerada a prepostagem ou digitado o código na mesma janela, a caixa volta marcada. Se o pedido já foi despachado sem rastreio, preencha o código em **Editar dados de expedição** e use **Avisar cliente** no menu.
5. Em **resultado desconhecido**, o WhatsApp do contato fica travado para novos avisos de pedido pronto, deste e de qualquer outro pedido, até alguém conferir no ChatGuru se o diálogo foi executado. O aviso mostra "Este WhatsApp fica travado para novos avisos até alguém conferir no ChatGuru (avise o ADM)". O Vibe não reenvia sozinho.
6. O Administrador confere no ChatGuru e clica em **Liberar número**. Na janela, escolhe **Conferi no ChatGuru: a mensagem foi enviada** (o aviso passa a **diálogo executado no ChatGuru**, sem reenviar) ou **Conferi no ChatGuru: a mensagem não foi enviada** (o aviso passa a **falhou** e o **Reenviar** volta). O aviso passa a mostrar "Liberado por {usuário} em {data e hora}: conferido no ChatGuru, a mensagem foi / não foi enviada".

Para o Administrador, depois de **Avisar cliente** ou **Reenviar** na janela **Avisar cliente**, ela mostra também o que o ChatGuru respondeu em cada etapa: "ChatGuru · campos · HTTP {código}: {texto}" e "ChatGuru · diálogo · HTTP {código}: {texto}". O texto sai sem a chave da integração e sem os dados do contato. Não é gravado: some ao recarregar a tela.

Qual diálogo vai, pela forma de envio do pedido (a do despacho, se o expedidor já declarou, vence a do orçamento):

| Forma de envio | Diálogo | Campos gravados na conversa |
|---|---|---|
| Retirada no balcão | Retira | Pedido_Atual, Nota_Fiscal |
| Motoboy | Motoboy | Pedido_Atual, Nota_Fiscal |
| Correios SEDEX | Sedex | Sedex_Conhecimento, Pedido_Atual, Nota_Fiscal |
| Transportadora Veppo | Veppo | Cidade_Destino, Pedido_Atual, Nota_Fiscal |
| Azul Cargo (cadastro 70362, AZUL LINHAS AEREAS; o 808, SVT, dos pedidos antigos; ou nome com AZUL) | Azul | Pedido_Atual, Nota_Fiscal, Cidade_Destino, AWB_AZUL (desde 22/12/2026) |
| Qualquer outra transportadora | Transportadora | Cidade_Destino, Pedido_Atual, Nota_Fiscal, Transportadora (desde 13/11/2026) |

- **Pedido_Atual:** o número do pedido.
- **Nota_Fiscal:** o número da NF-e de venda (ou da NFS-e) autorizada do pedido. Pedido marcado como faturado fora do Vibe usa o número digitado na expedição (NF manual), só os dígitos: "41.030" vira "41030". Sem nota, vai "—".
- **Cidade_Destino:** cidade/UF do endereço de entrega.
- **Sedex_Conhecimento:** o código de rastreio dos Correios.
- **AWB_AZUL** (só no diálogo Azul, desde 22/12/2026): só o número da AWB, com o 577 da Azul na frente e mais 8 dígitos, por exemplo 57754281850. Vale a AWB emitida pelo Vibe; sem ela, a que foi digitada no **Conhecimento**. Se já foi digitada com o 577, ele não se repete. Mais de uma AWB no **Conhecimento** vai separada por vírgula. AWB cancelada nunca vai. O Vibe confere o último dígito da AWB: número digitado errado conta como sem AWB.
- **Transportadora** (só no diálogo Transportadora, desde 13/11/2026): o nome curto da transportadora. Vale a do despacho; sem despacho declarado, a do orçamento. Como o cadastro de várias só tem a razão social, o nome vem de uma lista fixa por cadastro: 120026 e 120027 São Miguel, 796 Troca, 70010 Melhor Envio, 120009 e 120011 Braspress, 925 Jamef, 120005 Atual Cargas, 70009 TW Transportes, 120006 Avi Azul. Fora da lista, sai o nome gravado no despacho (a fantasia do cadastro). Sem nenhum nome, o aviso não sai: "O pedido não tem transportadora no despacho. Confira a transportadora antes de avisar." Transportadora nova que só tenha a razão social precisa entrar na lista (`NOMES_CURTOS_TRANSPORTADORA` em `supabase/edge-no-ar/expedicao-pedido-pronto/logica.ts`) e subir a função.

O Vibe só grava esses campos. O ChatGuru guarda na conversa o último valor de cada campo: se o modelo de um diálogo usar um campo que o Vibe não grava (por exemplo, o link de aprovação, Link_do_Cliente, que o envio de arte do Imposition grava), a mensagem sai com o valor de outro envio. Foi o que aconteceu com o aviso Pedido em Produção em 09/11/2026. Mudança de modelo no ChatGuru precisa ser combinada antes. A lista completa, com o envio de arte do Imposition, está em `docs/technical/CHATGURU-TRAVA-COMPARTILHADA-PROPOSTA.md`.

A Azul é reconhecida pelo cadastro da transportadora, no despacho e no orçamento, como a Veppo. Desde 09/12/2026 o cadastro da Azul é o 70362 (AZUL LINHAS AEREAS BRASILEIRAS S.A.); o 808 ("SVT PROVEDOR LOGISTICO LTDA", no despacho "SVT TRANSPORTES"), que era a Azul até ali, continua reconhecido nos pedidos antigos. Até 11/11/2026 ela só era reconhecida pelo nome, e o nome do cadastro não tem "AZUL": seis avisos de pedidos da 808 saíram com o diálogo Transportadora (24881 e 25023 no modo teste, em 10/11; 25011, 24655 e 24838 para o cliente, em 11/11 — o 24881 duas vezes). Não foram reenviados.

Correios PAC, Correios sem o serviço dito e frete sem forma definida ("Frete Incluso", "Sem custo", "a definir") não têm diálogo. A caixa do despacho e o botão da janela **Avisar cliente** ficam apagados com "Sem modelo de mensagem para esta forma de envio." Nenhum outro diálogo é usado no lugar. SEDEX sem código de rastreio fica apagado com "Gere a etiqueta dos Correios antes." Azul sem AWB fica apagada com "Preencha a AWB antes de avisar o cliente."

**Azul e a AWB (desde 22/12/2026).** Pedido da Azul sem AWB não envia o aviso, mas o despacho segue normal. Se a AWB só sair depois:

1. No menu de ações do card, abra **Editar dados de expedição**.
2. Emita a AWB, ou digite o número no **Conhecimento**, e clique em **Salvar dados**.
3. Se o cliente ainda não recebeu o aviso, abre a janela **Avisar cliente** com "A AWB foi salva e o cliente ainda não recebeu o aviso. Quer avisar agora? Nada é enviado sem o seu clique."
4. Clique em **Avisar cliente: pedido pronto (Azul)** para enviar, ou em **Fechar** para não enviar agora. O aviso continua disponível em **Avisar cliente**, no menu.

A janela não abre quando o pedido já teve aviso, quando não é da Azul ou quando o número digitado não é uma AWB válida.

#### Para qual conversa vai o aviso (desde 09/11/2026)

O aviso vai para a conversa do cliente no WhatsApp da Ideal (ChatGuru, remetente 3478), não mais para o WhatsApp gravado no cadastro do contato. Decisão da diretoria: nenhum contato do Vibe é editado para isso. O Vibe procura as conversas do 3478 cujo código é o número do cliente do pedido.

Desde 14/11/2026 os contatos do pedido são as conversas marcadas no bloco **3. Contatos do pedido** da aba Geral; a principal é o **Comprador** da aba Artes, e o despacho mostra todas no quadro **Contatos do pedido** (ficha Expedição: despachar e entregar). Desde 11/11/2026, se a proposta tem uma conversa escolhida na aba Artes (o **Comprador** que recebe a arte, a principal), o aviso vai direto para ela, sem comparar telefone, enquanto ela continuar sendo do cliente no ChatGuru. A janela mostra essa conversa como a que vai receber, e o **Ver conversas do cliente** a mostra como a escolhida. Se ela saiu do cliente no ChatGuru (renomeada sem o código, por exemplo), vale a regra abaixo. Desde 14/11/2026, pedido com conversa principal não precisa de contato do cadastro: sem contato, com contato inativo ou de outro cliente, os dois avisos (pedido pronto e Colocando em Produção) vão para a principal; se a principal saiu do cliente e o pedido não tem contato, o aviso é recusado, sem lista de conversas. Uma escolha feita na hora do envio (lista da caixa do despacho ou janela **Para qual conversa enviar?**) vence a da aba Artes.

Sem conversa escolhida na aba Artes, o Vibe compara as conversas do cliente com o WhatsApp do contato responsável, pelo DDD e pelos 8 últimos dígitos (assim tanto faz ter ou não o nono dígito):

- casou com exatamente uma conversa: o aviso vai para ela, sem perguntar;
- casou com mais de uma, ou com nenhuma, mas o cliente tem conversas no 3478: no despacho, a lista aparece dentro da caixa **Avisar o cliente pelo WhatsApp**, para marcar antes de confirmar; na janela **Avisar cliente** do menu, abre a janela **Para qual conversa enviar?** com a lista das conversas do cliente (nome no ChatGuru e número). Dá para usar **Enviar para esta** numa linha, marcar várias e usar **Enviar para as marcadas**, ou **Enviar para todas**. Cada escolha pede confirmação. Nada sai antes disso;
- o cliente não tem nenhuma conversa no 3478: nada é enviado e aparece "Cliente sem conversa no ChatGuru (remetente 3478)".

Cada conversa que recebe o aviso fica registrada no aviso, com a conversa usada. Com várias conversas, sai um aviso para cada uma, uma depois da outra, e o resumo mostra o resultado de cada. A trava por WhatsApp vale por conversa: uma conversa travada não impede as outras.

**Ver conversas do cliente** (na janela **Avisar cliente**, abaixo do aviso, para quem pode avisar) abre a mesma lista, com a conversa que a regra escolheria. Dali dá para reenviar para uma, várias ou todas, sempre com confirmação. Ele substitui o antigo **Corrigir número**, que gravava o número no cadastro do contato e saiu.

Se o ChatGuru recusar pelo número, o aviso mostra "Número não encontrado no ChatGuru: {número usado}" e o **Ver conversas do cliente** em vermelho, para escolher outra conversa. O Vibe não tenta outro número sozinho.

Até 08/11/2026 o aviso ia para o WhatsApp do cadastro do contato, e o ChatGuru só aceitava o número de teste sem o nono dígito (prova de 06/11/2026). Por isso a conversa agora sai do próprio ChatGuru, com o número como ele guarda.

#### Testar modelo (só no modo teste, pedido do cliente #14)

Serve para ver cada um dos seis diálogos chegar ao WhatsApp, sem mudar a forma de envio, o status nem o contato do pedido de teste.

1. No pedido do cliente #14 Na Expedição, no quadro tracejado abaixo do aviso, escolha o diálogo na lista (**Sedex**, **Motoboy**, **Retira**, **Veppo**, **Azul** ou **Transportadora**) e clique em **Testar modelo**.
2. Confirme na janela **Enviar teste do diálogo {diálogo}?**.
3. O campo que o pedido não tem vai com valor de teste: **Sedex_Conhecimento** "TESTE000000BR", **Cidade_Destino** "Porto Alegre/RS", **Nota_Fiscal** "—", **AWB_AZUL** "57712345675". O que o pedido tem (rastreio, cidade de entrega, nota, AWB) vai como está.
4. O quadro mostra "Teste {diálogo} em {data e hora} por {usuário}: {estado}" e os campos enviados, com "(valor de teste)" nos que não vieram do pedido. O Administrador vê também a resposta do ChatGuru.

Cada clique é um envio novo e fica registrado como teste, com o diálogo usado. O teste não conta como aviso do pedido: não troca o "Aviso enviado em…", não aciona a regra de "já enviado" e não impede o **Avisar cliente**. A trava por WhatsApp vale igual: com um aviso ou teste em andamento ou em resultado desconhecido para o mesmo número, o teste é recusado, e o Administrador libera pelo **Liberar número** do próprio quadro. Fora do modo teste ou fora do cliente #14 o quadro não aparece, e o servidor recusa a chamada.

#### Modo teste e homologação (desligados desde 10/11/2026, 15:30)

Desde 10/11/2026 o aviso de pedido pronto vai para a conversa do cliente no ChatGuru (ver "Para qual conversa vai o aviso"), sem "modo teste" no botão nem no aviso. O **Testar modelo** e o **Enviar homologação** não aparecem.

O modo teste só se liga pela variável do servidor, nunca pela tela. Ligado, só o pedido do cliente de teste (#14) é avisado, na conversa do cliente #14 ("Edison Junior - 14"). Pedido de outro cliente vai em homologação para essa mesma conversa de teste, com os dados reais do pedido, e nunca para o cliente. As homologações feitas em 10/11/2026 ficaram registradas como teste e não contam como aviso: o pedido recebe o aviso de verdade normalmente.

O Vibe e o envio de arte do Imposition ainda não usam a mesma trava por conversa (decisão da diretoria, risco aceito). Se os dois mandarem para a mesma conversa quase ao mesmo tempo, a mensagem pode sair com um campo gravado pelo outro envio, por exemplo o link de outro pedido.

Prova de 07/11/2026 no 24880: o SEDEX, sem etiqueta, apareceu apagado com "Gere a etiqueta dos Correios antes.", e o servidor recusou a chamada direta sem reservar nada. Com a forma trocada para retirada, o diálogo Retira foi tentado para o contato que estava no pedido naquela hora (64814, 5551991107694). O ChatGuru recusou já na gravação dos campos com "Chat não encontrado.", e nada saiu. Na segunda tentativa, às 13:05 de Brasília, com o contato 65040 (555184608848), o ChatGuru aceitou os campos, mas a resposta da execução do diálogo não foi nem "Diálogo executado" nem uma recusa. O aviso ficou em **resultado desconhecido**, e o número ficou travado até a conferência no ChatGuru. A mensagem tinha chegado.

Causa, achada no Testar modelo de 07/11/2026: o ChatGuru responde a execução do diálogo com {"code":200,"dialog_execution_return":"Diálogo Executado","result":"success"}. O texto vem em dialog_execution_return, e o Vibe só olhava a description. Desde então os dois são aceitos como sucesso; o que não for sucesso nem recusa explícita continua em **resultado desconhecido**.

Prova do Testar modelo no 24880 (contato 65040, cliente #14), 07/11/2026, em sequência, horário de Brasília. A gravação dos campos respondeu "Campos personalizados foram salvos." em todos:

| Diálogo | Horário | Resultado | Campos de teste |
|---|---|---|---|
| Sedex | 17:07:46 | Executado pelo ChatGuru; o Vibe marcou resultado desconhecido (ainda com o critério antigo) e o número foi liberado como enviada | Nota_Fiscal "—" (o rastreio AE121461805BR é do pedido) |
| Motoboy | 17:11:51 | Diálogo executado | Nota_Fiscal "—" |
| Retira | 17:11:54 | Diálogo executado | Nota_Fiscal "—" |
| Veppo | 17:11:58 | Diálogo executado | Nota_Fiscal "—" (cidade Santa Cruz do Sul/RS é do pedido) |
| Azul | 17:12:01 | Diálogo executado | Nota_Fiscal "—" |
| Transportadora | 17:12:03 | Diálogo executado | Nota_Fiscal "—" |

"Executado" quer dizer que o ChatGuru aceitou executar o diálogo; a chegada no WhatsApp é conferida por quem recebe.

### Conferir o pedido (peso e volumes)

1. No pedido com status Na Expedição, clique em **Despachar**.
2. Confira o quadro do topo: **Destinatário**, **Endereço**, **Bairro**, **Fone**, **CEP**, **Cidade/UF**, **Forma de envio** e **Observações**. Endereço e transportadora vêm da proposta e não são trocados aqui. Em pedido CIF com transportadora escolhida, **Forma de envio** mostra "TRANSPORTADORA" e o nome dela, mesmo que o frete tenha sido cotado como SEDEX ou PAC.
3. Preencha **Peso aferido (kg)**. O campo já vem com a soma do peso medido nos setores, quando existe. Abaixo dele aparecem o peso previsto e, se algum setor ficou sem pesar, o aviso para conferir na balança.
4. Preencha **Qtd. volumes** (de 1 a 999) e **Tipo de volume** (Pacote, Caixa, Envelope ou Outro).
5. Se não há nota autorizada, digite o número em **Nº da nota fiscal** quando houver. Com nota autorizada o campo vem preenchido e não é editável.
6. Em **Observações (vão na etiqueta)**, escreva o que deve sair impresso no volume.
7. Se o pedido não tem modalidade de frete definida, escolha uma: **Retira no balcão**, **FOB — por conta do cliente** ou **CIF — por conta da empresa**. Quando a modalidade já está definida, ela aparece só para leitura no cabeçalho.
8. Para guardar o que preencheu e continuar depois, clique em **Salvar sem despachar**. O pedido segue na Expedição.

### Gerar a etiqueta

1. Dentro de **Despachar** (ou de **Editar dados de expedição**), preencha os dados do envio.
2. Clique no botão azul grande. O nome dele muda conforme o envio:
   - **Gerar etiqueta 10x15** — transportadora e motoboy;
   - **Etiqueta de retirada** — retirada no balcão. Em pedido da Integração Lisiton, sai com o nome e o telefone do cliente final, como a 10x15 (sem telefone dele, o da Lisiton); nos outros pedidos, com o cliente do pedido ou o escolhido no despacho. O telefone é escolhido como na 10x15: o primeiro campo do cadastro que é telefone (WhatsApp, depois fixo); campo com texto é ignorado e, sem nenhum, a etiqueta sai sem telefone;
   - **Etiqueta Correios (oficial)** — Correios com prepostagem gerada.
3. O sistema salva o que está na tela e abre o PDF.
4. Para reimprimir depois, use **Editar dados de expedição** no menu do pedido e clique no mesmo botão.
5. A etiqueta interna, a prepostagem e a **Etiqueta Correios (oficial)** também esperam o grupo **Acompanhar** (pedidos que só saem juntos): o sistema avisa quais pedidos do grupo faltam. O botão **Despachar** também recusa até todos estarem prontos. Depois disso, cada pedido despacha e imprime a sua etiqueta separadamente.

### Como a transportadora aparece

Pedido com frete dos Correios mostra **Correios** na lista, no card da visão por transportadora, no modal **Despachar pedido** e na etiqueta — nunca a fantasia do cadastro. Vale para os dois cadastros dos Correios: o atual, da Superintendência Estadual RS, e o anterior, da sede. As demais transportadoras continuam aparecendo pelo nome do cadastro.

Em CIF com transportadora escolhida que **não** é os Correios, o envio continua virando **Transportadora: nome**, sem prepostagem, como antes.

### Gerar a prepostagem dos Correios

1. O envio precisa ser CIF e pelos Correios. Em **Despachar**, preencha peso, volumes e confira o endereço.
2. Clique em **Gerar prepostagem SEDEX** ou em **PAC**.
3. O rastreio é preenchido sozinho e aparece o aviso "Prepostagem criada". A partir daí o botão da etiqueta vira **Etiqueta Correios (oficial)**.
4. Se o pedido já tem prepostagem, o sistema pergunta "Gerar outra prepostagem?" e mostra os códigos. Vale também para a prepostagem que você acabou de gerar: o segundo clique em **Gerar prepostagem SEDEX** ou em **PAC** na mesma janela abre a pergunta com o código atual, e nada é gerado sem a confirmação. Copie o código que vai sair do registro se ainda precisar cancelá-lo no portal, e confirme em **Gerar SEDEX** ou **Gerar PAC**. Se outra pessoa ou outra aba gerou a prepostagem no meio do caminho, o servidor recusa, a janela mostra o código que está gravado agora e pede a confirmação de novo. Enquanto a prepostagem é gerada, os botões SEDEX e PAC ficam apagados ("Gerando...").
5. Cada prepostagem gerada fica registrada no histórico do pedido, com quem gerou, o código novo e, na substituição, o código que saiu.

Também é possível digitar o código em **Código de rastreio (manual)**, que aparece em envio pelos Correios. Em envio por transportadora ou motoboy o mesmo espaço se chama **Conhecimento** (veja "Informar o rastreio e rastrear", em [Expedição: despachar e entregar](expedicao-despacho.md)).

### Despachar e entregar

O fim do fluxo tem ficha própria: despachar, recotar e corrigir frete, confirmar a coleta, o rastreio, a retirada no balcão e a entrega, voltar um passo, reenviar pedido devolvido, editar um pedido já despachado, despachar pedido com complemento, cancelar a prepostagem e imprimir a declaração de conteúdo estão em [Expedição: despachar e entregar](expedicao-despacho.md).

Em resumo: no pedido Na Expedição, clique em **Despachar**, confira peso, volumes e endereço, resolva o quadro do frete se ele aparecer, confira a caixa **Avisar o cliente pelo WhatsApp** e clique em **Confirmar despacho** (em retirada, **Confirmar: aguardando retirada**). Daí o pedido vai para Em Trânsito, fica aguardando a coleta da transportadora ou vai para A Retirar, e termina como Entregue por **Confirmar coleta**, **Confirmar retirada** ou **Marcar entregue**.

### Abrir o boletim da produção

1. No menu do pedido, clique em **Boletim da produção**.

### Encerrar pedido de teste

1. No menu do pedido, clique em **Encerrar teste** (só Super Administrador).
2. Confirme. O pedido sai deste painel, do painel de Produção, do Kanban e da fila de impressão.
3. Para reabrir, use o menu de ações do pedido na tela **Pedidos** do menu lateral (o aviso a chama de "Orçamentos").

## Regras e bloqueios

- **Aviso de pedido pronto (desde 06/11/2026).** Só sai com o pedido Na Expedição. O destinatário é o contato da proposta, que precisa estar ativo, ter WhatsApp com DDD e pertencer ao cliente ou ao faturado do pedido. Pedido, contato, forma de envio, nota e cidade são lidos de novo na hora do envio. Clicar outra vez em **Avisar cliente: pedido pronto** não manda segunda mensagem: só **Reenviar**, com confirmação, manda outra. Desde 07/11/2026 o aviso é um diálogo escolhido pela forma de envio. Forma sem diálogo, SEDEX sem rastreio ou Azul sem AWB (desde 22/12/2026) é recusada também no servidor. Dois avisos para o mesmo WhatsApp nunca correm juntos: enquanto um está sendo enviado, ou ficou em resultado desconhecido, o outro é recusado. Desde 07/11/2026 a trava vale também para o aviso "Pedido em Produção", mandado na liberação para a produção (lista de Pedidos), que usa a mesma função e o mesmo registro, separado pelo evento.
- **Pedido entregue não pode ser alterado** na proposta (produtos, salvar, cobrança nova, valor negociado). Exceção desde 23/11/2026: sem nota fiscal, sem título e sem valor recebido, quem edita pedido pago ajusta o valor na própria proposta, com motivo, e o pedido continua Entregue com as datas de envio (ficha [Proposta: Pagamentos](proposta-pagamentos.md)). Fora disso, para alterar, use **Voltar status** passo a passo até Em Acabamento; a produção devolve o pedido ao atendente com **Voltar para Revisão Atendente**, o que só é possível sem nota fiscal emitida.
- **Cadastros dos Correios (09/11/2026).** As listas de transportadoras passam a mostrar também o cadastro da Superintendência Estadual RS (EMPRESA BRASILEIRA DE CORREIOS E TELEGRAFOS, Porto Alegre), além do anterior, da sede em Brasília. Os dois continuam contando como Correios para a prepostagem e o aviso. Na nota fiscal sai sempre o de Porto Alegre, e **Corrigir a transportadora (admin)** na proposta grava o de Porto Alegre quando se escolhe o de Brasília.
- Não dá para despachar sem a modalidade do frete, a transportadora, o endereço de entrega, o peso aferido e a quantidade de volumes. Em retirada, basta a modalidade. O rastreio é opcional.
- A etiqueta e a prepostagem exigem os mesmos dados do despacho enquanto o pedido ainda não saiu. Imprimir etiqueta de um envio que ninguém terminou de declarar não é permitido.
- **Salvar sem despachar** e **Salvar dados** não exigem os campos mínimos: servem para guardar ou corrigir.
- Pedido CIF só sai como retirada por **Cliente vai retirar no balcão**, com ADM pelo cadastro e **Liberar despacho (ADM)**. Sem a liberação: "Despacho como retirada no balcão precisa da liberação de um ADM: use "Liberar despacho (ADM)" neste despacho."
- Não dá para trocar o endereço de entrega nem a transportadora na Expedição. Os dois vêm da proposta. A exceção é o pedido devolvido: **Reenviar (pedido devolvido)** escolhe o endereço e o tipo de envio do reenvio. A modalidade também, quando já está definida; ela se corrige na aba Fretes da proposta ou em **Corrigir frete**.
- Pedido CIF com transportadora escolhida (no orçamento ou em **Corrigir frete**) vai por transportadora, mesmo com frete cotado como SEDEX ou PAC: a **Forma de envio** mostra a transportadora, os botões de prepostagem dos Correios não aparecem e o sistema recusa gerar prepostagem. Isso não vale quando a transportadora escolhida é o próprio cadastro dos Correios, nem quando o frete foi cotado como motoboy. Tirar a transportadora em **Corrigir frete** volta o pedido ao serviço cotado. Na visualização do pedido (**Ver proposta**), esse frete aparece como **Transportadora: nome**.
- Se o pedido já tem prepostagem dos Correios gerada e não cancelada, ele continua como Correios e a janela avisa: "Já há prepostagem dos Correios gerada; cancele-a para despachar por transportadora". Cancele a prepostagem e marque-a como cancelada para o pedido passar a ir pela transportadora.
- Falta de nota autorizada não bloqueia o despacho, mas exige marcar a confirmação.
- **Nota de remessa antes da venda (desde 14/12/2026).** Enquanto o pedido não tem NF-e de venda autorizada, a **nota de remessa** autorizada conta como a nota do pedido na Expedição: o número na lista e no card, o aviso de despacho sem NF (não aparece), a **Declaração de conteúdo** (não aparece), o **Corrigir frete** (travado, como com venda), a etiqueta e a **AWB da Azul** usam a remessa. Quando a venda é autorizada, tudo volta a usar a venda. A pré-postagem dos Correios continua exigindo a nota de venda.
- **Saldo a receber trava o despacho.** Se o total do pedido é maior que o pago confirmado (pago, ou faturado a vencer já confirmado), o despacho é recusado, mesmo que a diferença seja de R$ 0,01. Vale para qualquer modalidade, inclusive retirada no balcão, e para o complemento que sai junto. A janela **Despachar** mostra o quadro vermelho **Saldo a receber neste pedido**, com o valor que falta, e o botão de confirmar fica travado. Para destravar, gere a cobrança da diferença na aba Pagamentos da proposta e despache depois que ela for confirmada, ou peça ao administrador para abonar a diferença. Não há liberação de ADM na Expedição para o saldo. A trava só age no primeiro despacho: pedido já despachado, prepostagem, etiqueta, eventos dos Correios, entregas registradas e **Marcar como entregue** não passam por ela.
- A trava de frete só vale em CIF. Quando o CEP de entrega ou o transporte são diferentes dos cotados, vale a última recotação feita para o CEP atual: até R$ 4,00 acima do frete da proposta só avisa; acima disso, ou sem recotação, o despacho e a prepostagem ficam bloqueados até a liberação de um administrador da Expedição. **CEP de entrega diferente do cotado (desde 23/12/2026):** a recotação para o CEP certo é obrigatória e ninguém dispensa, nem administrador. O administrador libera só o valor a mais, e depois da recotação. Retirada no balcão de pedido CIF não precisa recotar.
- Peso acima do cotado (além de 200 g ou 5%, o que for maior) gera o aviso "O frete cobrado pode não refletir este envio", mas não bloqueia.
- Recotar é livre para o expedidor. **Aplicar** depende de liberação do administrador e só aceita opção que barateia ou empata o frete. Com NF-e autorizada não se aplica nenhuma opção, nem a que barateia: a tela recusa antes de pedir confirmação, com a mesma mensagem do **Corrigir frete** (cancele a nota antes). Nota cancelada ou denegada não impede. Não se aplica em pedido sem pagamento confirmado, em proposta avulsa, em pedido já entregue nem em pedido despachado com rastreio ou prepostagem emitidos.
- Recotação só existe em CIF e com o pedido Na Expedição.
- Desde 03/11/2026 a opção VEPPO da recotação vem com 20% a mais sobre o valor da VEPPO, como na proposta. Pedido criado antes disso com a VEPPO escolhida recota sem os 20%, como antes. Detalhes em [Expedição: despachar e entregar](expedicao-despacho.md).
- Prepostagem só existe em CIF. Em FOB não há envio pelos Correios pelo cartão da empresa: se o pedido estava definido para os Correios, é preciso marcar **Confirmo: este pedido deixa de ir pelos Correios.**
- Depois de gerada a prepostagem, nome, endereço e telefone do destinatário ficam congelados nos Correios. Para corrigir, gere outra prepostagem e cancele a anterior no portal.
- Gerar outra prepostagem não cancela a anterior. O sistema guarda só a última anterior.
- Cada empresa posta no próprio contrato dos Correios. Sem credencial da empresa do pedido, a prepostagem é recusada.
- **Corrigir frete** só vale para pedido Na Expedição ou A Retirar. Não aparece com nota autorizada, com despacho confirmado ou com pedido entregue. Com despacho confirmado, volte um passo antes; com nota autorizada, cancele a nota antes. Na prática, o pedido A Retirar já tem o despacho confirmado, então precisa voltar um passo para ser corrigido.
- **Corrigir frete** é recusado quando o total muda e o pedido tem título ativo no Contas a Receber. Se o total não muda, a correção passa.
- **Corrigir frete** muda o total do pedido conforme a modalidade nova. A etiqueta já impressa continua válida.
- Cliente com **Pode editar valor do frete**: **Aplicar** (recotação) e **Corrigir frete** pedem confirmação na janela **Frete subsidiado** antes de regravar o frete. O cadastro é conferido no banco na hora do clique; se a conferência falhar, nada é gravado e aparece "Não foi possível conferir o cadastro do cliente antes de regravar o frete. Tente de novo.". Cliente sem o checkbox não vê aviso.
- Pedido complementar não é despachado sozinho enquanto o principal não foi despachado.
- **Voltar status** no principal não volta o complemento.
- Toda mudança de status confere se o pedido ainda está no status que a tela mostrava. Se outra pessoa mexeu antes, a ação é recusada e a lista recarrega.
- Marcar a prepostagem como cancelada não apaga o código: ele só deixa de aparecer na tela.
- Pedido de teste encerrado continua acessível por busca e por endereço direto, e segue contando no faturamento.
- **Reenvio com frete novo (desde 18/11/2026).** Em CIF, com endereço ou tipo de envio novos, o frete é cotado na janela **Reenviar** (ou digitado pelo administrador da Expedição quando a cotação não traz o tipo de envio).
- **Como cobrar o frete do reenvio (desde 18/11/2026).** Em CIF, o quadro **Cobrança do frete do reenvio** escolhe o modo: **diferença** (frete novo menos o do envio anterior; frete menor é recusado só neste modo), **frete cheio** (o frete novo inteiro, sem desconto do anterior; aceita qualquer valor) ou **sem cobrança** (só administrador, com motivo; aceita qualquer valor). O valor a cobrar sai do modo: é ele que trava o redespacho e vira o PIX próprio na aba **Pagamentos** (ou o abono do administrador). Ele não muda o total do pedido, o frete da proposta nem a nota. Sem mudança de CEP nem de tipo de envio, o frete do reenvio é o mesmo do envio anterior: a diferença é zero e o frete cheio cobra esse valor de novo. Troca de quem paga continua recusada. Em FOB o frete é do cliente: o reenvio não cobra frete.
- **Trocar o modo depois do reenvio.** Enquanto o reenvio não foi despachado de novo, um administrador troca o modo na aba **Pagamentos** da proposta (**Trocar modo de cobrança**, com motivo). Com PIX do reenvio vivo ou pago, ou com abono, a troca é recusada.
- **Nota nova quando o tipo de envio muda.** Reenvio que troca o tipo de envio (por exemplo, Correios para Transportadora) só é despachado de novo depois de uma nota de produção emitida após o reenvio, de qualquer tipo: NF-e de venda, de remessa ou NFS-e. A nota do primeiro envio não vale.
- **Saldo a receber trava o reenvio.** Com o mesmo critério da trava de saldo do despacho (total maior que o pago confirmado, R$ 0,01 já conta), o reenvio é recusado. A janela **Reenviar** mostra o quadro vermelho **Saldo a receber neste pedido** com o valor e trava o botão. Resolva o saldo (cobrança paga ou abono) antes de reenviar.
- O reenvio não mexe no total, no frete da proposta, na nota, nas cobranças, na arte nem na produção.
- **O envio de um reenvio aberto é o do reenvio (desde 19/11/2026).** Enquanto o pedido não é despachado de novo, o card mostra a transportadora e o frete do reenvio ("frete do reenvio"), na coluna dela, e não mostra o rastreio antigo, nem o do espelho da OS. O frete da proposta continua sendo o da venda (total e nota).
- No reenvio, o objeto antigo dos Correios continua gerando cobrança até ser cancelado no portal dos Correios. A janela avisa. A prepostagem antiga continua registrada; uma prepostagem nova só sai quando o reenvio é pelos Correios: com reenvio aberto por transportadora ou motoboy, o servidor recusa.
- A Azul emite uma AWB por pedido. Se o pedido já tem AWB, o sistema não emite uma segunda: combine o reenvio direto com a Azul. A janela avisa.
- Pedido em reenvio não aparece como "aguardando coleta": o que falta nele é despachar de novo. O redespacho só sai com o frete a cobrar do reenvio pago ou abonado (nada, no modo **sem cobrança**), com o endereço e o tipo de envio do reenvio (quando o reenvio cotou o frete) e com a nota nova, quando o tipo de envio mudou. Detalhes em [Expedição — despacho](expedicao-despacho.md).

- **AWB da Azul:** só em frete CIF com NF-e autorizada, com pagamento na conta corrente da Ideal junto à Azul (forma PX), e uma AWB por pedido. Quando a seção da AWB no **Despachar** mostra o aviso de ambiente de teste, a AWB não vale como contrato real. Fora dele, a emissão cria contrato e cobrança reais na Azul e não pode ser repetida. Em FOB o cliente contrata a Azul. A Azul recebe da NF-e só a chave, a data de emissão e o valor. A seção não deixa emitir sem comprimento, largura e altura em todo volume, com a soma das três medidas abaixo de 45 cm, nem com natureza genérica ("peças", "amostras", "brindes"). Se o cadastro do cliente não tem inscrição estadual, digite-a ou marque **Isento**. Se a Azul recusar, o texto dela aparece e o pedido fica livre para tentar de novo. Se a Azul não responder, o pedido fica **travado como incerto** até alguém conferir no portal da Azul se a AWB foi criada.
- **Ideal Gráfica, Ideal Birô e E3 Brindes (desde 17/12/2026; de 09/12 a 17/12, só a Ideal Gráfica).** A AWB sai pela conta corrente da empresa do pedido na Azul, e a NF-e tem de ser da mesma empresa. Outras empresas veem o aviso e ficam na etiqueta 10x15.
- **Sem coleta e sem entrega (desde 09/12/2026).** A Ideal leva a carga à base da Azul de origem e o cliente retira na base da Azul da cidade de destino. Desde 21/12/2026 a Expedição escolhe essa base na seção da AWB do **Despachar**, antes de emitir; a base vai na AWB e aparece no quadro da AWB emitida, na **Etiqueta Azul** e na **Minuta Azul**. Depois da AWB emitida, a base só muda cancelando a AWB. AWB cancelada na Azul e registrada no pedido com o motivo libera a emissão de outra pelo **Despachar** (desde 21/12/2026); a trava de AWB em dobro continua para AWB ativa.
- **Medidas e conhecimento.** Com a AWB emitida, as medidas e os pesos de cada volume ficam gravados no pedido. A AWB entra como conhecimento do pedido, no mesmo lugar onde a Expedição digita o conhecimento da transportadora, no formato "AWB: <número> AZUL LOGÍSTICA <serviço>", e aparece em **Ver conhecimento**. Com a AWB emitida, salvar ou confirmar o despacho com o campo vazio não apaga a AWB (desde 21/12/2026; no 26790 ela tinha sumido). Se o pedido já tinha um conhecimento digitado, ele é mantido e o aviso da emissão diz isso. O Vibe ainda não consulta o andamento da entrega na Azul: o rastreio automático continua só dos Correios.
- **Etiqueta Azul x etiqueta 10x15.** A etiqueta Azul sai com os dados da Azul (AWB, bases, código de barras e QR de cada volume) e vai no volume despachado pela Azul. Com a AWB emitida, o botão de etiqueta do **Despachar** abre a etiqueta da Azul; sem AWB, abre a 10x15 do Vibe. A AWB não é obrigatória para despachar, como a prepostagem dos Correios.

## O que não confundir

- **Colunas do Kanban x cartões do topo.** As colunas dizem por onde o pedido vai (Correios, Motoboy, Retira balcão, Rodoviário, Aéreo, Veppo, Extras). Os cartões dizem em que etapa ele está. Despachar muda o cartão e a cor do pedido; a coluna continua sendo o transporte.
- **Coluna Retira balcão x cartão A retirar.** A coluna reúne todo pedido de retirada, em qualquer etapa. O cartão mostra só os que já estão no balcão esperando o cliente (status A Retirar).
- **Retrabalho x cor do card.** Pedido de retrabalho (criado como Retrabalho pelo Duplicar proposta, ou com cobrança E-Retrabalho não cancelada) ganha contorno vermelho, o número do pedido em vermelho e o selo **Retrabalho de #<original>** (o pedido de onde ele nasceu; só **Retrabalho** quando não há original gravado), no Kanban, na lista e no cartão do celular. A cor da fase continua no fundo do card: o contorno não muda o estado. E-Amostra e E-Permuta não ganham o destaque.
- **Cartão Pronto p/ expedir x cor do card.** O cartão junta dois momentos do mesmo status Na Expedição: o azul ainda vai ser despachado; o laranja já foi despachado e espera a coleta.
- **Despachar x Confirmar coleta.** Com transportadora ou motoboy, despachar só registra que o volume está pronto e rotulado; o pedido só vai para Em Trânsito em **Confirmar coleta**. Com Correios, despachar já leva para Em Trânsito.
- **Despachar x Editar dados de expedição.** É a mesma janela. **Despachar** confirma a saída e muda o status; **Editar dados de expedição** só corrige dados e reimprime a etiqueta.
- **Salvar sem despachar x Confirmar despacho.** O primeiro guarda um rascunho e o pedido não sai da bancada. O segundo é o despacho de fato.
- **Recotar frete x Aplicar.** Recotar só consulta o preço e registra o resultado; a proposta não muda. Aplicar grava o frete novo e o total na proposta e depende de liberação do administrador.
- **Liberar aplicação da recotação x Liberar despacho (ADM).** A primeira fica no menu de ações e autoriza gravar o frete recotado na proposta. A segunda fica dentro da janela de despacho e deixa o pedido sair apesar da diferença acima de R$ 4,00, sem mudar a proposta. Cada uma tem o seu **Cancelar liberação**.
- **Recotação x Corrigir frete.** A recotação mexe no preço do frete de um pedido CIF. **Corrigir frete** troca quem paga (Retira, FOB ou CIF) e a transportadora; o valor muda só como consequência da modalidade.
- **Limite de R$ 4,00 x "acima da alçada".** O limite de R$ 4,00 é a diferença entre a recotação e o frete da proposta, e é ele que trava o despacho. O selo "acima da alçada" aparece em opção de frete acima de R$ 150,00 e é só informativo.
- **Voltar status x Corrigir frete.** **Voltar status** desfaz um passo do andamento, com motivo. Não muda frete nem valor. É o caminho para reabrir **Corrigir frete** num pedido já despachado.
- **Marcar prepostagem como cancelada x cancelar nos Correios.** O item do menu só avisa o Vibe. O cancelamento de verdade é feito no portal dos Correios.
- **Gerar etiqueta 10x15 x Etiqueta Correios (oficial).** A 10x15 é a etiqueta do Vibe para transportadora e motoboy. O rótulo oficial vem dos Correios e só existe depois da prepostagem. Um não substitui o outro.
- **Nome, A/C e endereço muito longos na etiqueta 10x15.** A letra desce sozinha, em degraus, até 7 pt para o texto caber no bloco do destinatário; só se ainda não couber o fim do A/C (e, por último, do endereço) é cortado com "…". Nenhum texto fica por cima de outro, e CEP, cidade, QR, NF, data e volume continuam onde estavam. O mesmo vale para as observações. Texto curto sai igual a antes.
- **QR "SITE:" da etiqueta 10x15.** Aponta para o site da Ideal; nos pedidos do cliente Lisiton (o cliente do pedido, não o pagador nem o destinatário impresso) aponta para https://www.dsegbrasil.com.br. O texto e a posição do QR não mudam.
- **Declaração de conteúdo x etiqueta.** A declaração é o papel que acompanha o volume quando não há nota. A etiqueta é o endereçamento colado no volume.
- **Peso aferido x Previsto.** O aferido é o que foi para a balança e é o que o despacho grava. O previsto, mostrado abaixo do campo e marcado como "(cotado)" ou "(previsto)" nos cards, é estimativa.
- **Cidade do card x cidade do cadastro.** O card e a lista mostram a cidade do endereço de entrega, que pode ser diferente da cidade do cadastro do cliente.
- **Segunda linha colorida abaixo do nome do cliente.** É o pagador, quando quem paga não é o cliente do pedido.
- **Confirmar entrega nas duas janelas.** Na janela **Confirmar retirada** o botão conclui a retirada no balcão; na janela **Confirmar entrega** conclui a entrega de um pedido Em Trânsito. As duas levam ao status Entregue.
- **Entregues (7 dias) x permanência no painel (30 dias).** O cartão conta só a última semana. Sem busca, o pedido entregue fica no painel por 30 dias. Com busca de 3 caracteres ou mais, ele é achado em qualquer data (desde 03/12/2026).
- **Pedido em aberto antigo.** Todo pedido aprovado e ainda não entregue aparece no painel e na busca, qualquer que seja o número ou a data. Até 03/11/2026 os mais antigos podiam sumir quando o painel juntava mais de mil pedidos; hoje o volume de entregues não esconde mais nenhum pedido em aberto.
- **Pedido marcado como entregue pela lista de Pedidos.** O administrador pode marcar como entregue, pela lista de Pedidos ([Pedidos](pedidos.md)), um pedido LIBERADO que terminou no sistema antigo. Ele ganha a data de entrega do dia da marcação e segue a regra de cima: conta no cartão **Entregues** por 7 dias e sai do painel depois de 30. Não passou por despacho nem por retirada, então não tem dados de frete nem de despacho aqui.
- **Status na tela x status nos avisos.** O selo mostra "Na Expedição", "A Retirar", "Em Trânsito" e "Entregue". Vários avisos escrevem os mesmos status em maiúsculas e sem acento: EXPEDICAO, A RETIRAR, EM TRANSITO, ENTREGUE.
- **Expedição x Produção x Pedidos.** O link **Voltar para Fila Geral (OS)** abre a tela que o menu lateral chama de **Produção**. Quando um aviso fala em "Orçamentos", é a tela que o menu chama de **Pedidos**.
- **"menu Ações" nos avisos.** É o menu **⋯** do pedido nesta tela, que na lista aparece escrito **Acoes**.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "O pedido não tem contato. Escolha o contato na proposta." ou "O contato do pedido não pertence ao cliente nem ao faturado." | O pedido não tem conversa principal nem um contato válido: o aviso não tem para quem ir. Com conversa principal, essa recusa não acontece (desde 14/11/2026) | Marcar a conversa no bloco **3. Contatos do pedido** da aba Geral (ou corrigir o contato na proposta) e clicar de novo em **Avisar cliente: pedido pronto** |
| "A conversa principal do pedido não está mais entre as conversas do cliente no ChatGuru e o pedido não tem contato." | A principal foi renomeada ou saiu do cliente no ChatGuru, e o pedido não tem contato do cadastro | Escolher a principal de novo em **Contatos do pedido** da aba Geral e reenviar |
| "Cliente sem conversa no ChatGuru (remetente 3478)" | O cliente do pedido não tem nenhuma conversa no WhatsApp da Ideal com o código dele no nome | Nada é enviado. A conversa precisa existir no ChatGuru com o código do cliente no nome ("Nome - {código}"); o Vibe não cria conversa |
| Janela **Para qual conversa enviar?** | A proposta não tem conversa escolhida na aba Artes e o WhatsApp do contato responsável casa com mais de uma conversa do cliente, ou com nenhuma | Escolha a conversa (ou várias, ou todas) e confirme. Para não perguntar nos próximos avisos, escolha a conversa do Comprador na aba Artes da proposta |
| "Número não encontrado no ChatGuru: {número}" | O ChatGuru recusou a conversa usada | **Ver conversas do cliente** e escolha outra conversa |
| "O ChatGuru exige 2 minutos entre mensagens para a mesma conversa. Tente de novo em instantes." | Saiu outra mensagem por diálogo para a mesma conversa há menos de 2 minutos (deste aviso, de outro pedido ou do envio de arte do Imposition). O ChatGuru recusa e nada sai | Espere 2 minutos e use **Reenviar**. O aviso fica como **falhou** e o WhatsApp não fica travado |
| "Este pedido já tinha aviso" | Já houve aviso para o pedido | Nada foi enviado de novo. Para mandar outra mensagem, use **Reenviar** |
| Aviso em **resultado desconhecido** | O ChatGuru não respondeu a tempo ou respondeu algo inesperado | Conferir no ChatGuru se a mensagem saiu. Aviso por diálogo deixa o WhatsApp travado: o Administrador confere e usa **Liberar número** |
| "Testar modelo só existe com o modo teste ligado." / "Testar modelo: só pedidos do cliente #14." | Chamada de teste fora do modo teste ou em pedido de outro cliente | Nada a fazer: o teste só existe para o pedido de teste |
| "Este aviso não está mais travado (ou não é de diálogo). Atualize a tela." | Outra pessoa já liberou o número, ou o aviso não é de diálogo em resultado desconhecido | Atualizar a tela; nada mudou |
| "Sem modelo de mensagem para esta forma de envio." | A forma de envio do pedido não tem diálogo (Correios PAC, Correios sem serviço, frete sem forma definida) | Nada a fazer pelo aviso. Se a forma estiver errada, corrigir no orçamento ou no despacho |
| "Gere a etiqueta dos Correios antes." | Pedido SEDEX sem código de rastreio | Gerar a etiqueta (prepostagem) dos Correios; o botão acende depois |
| "Preencha a AWB antes de avisar o cliente." | Pedido da Azul sem AWB, com a AWB cancelada ou com um número que não é AWB válida no **Conhecimento** | Emitir a AWB ou conferir o número no **Conhecimento**, em **Editar dados de expedição**, e salvar. A tela oferece o aviso na hora |
| "Há um aviso de pedido pronto sem confirmação para o WhatsApp {número}." | Outro aviso para o mesmo WhatsApp está em andamento ou em resultado desconhecido | Esperar terminar ou, se ficou desconhecido, conferir no ChatGuru com o ADM |
| "O pedido não tem cidade de entrega." | O diálogo pede Cidade_Destino e o endereço de entrega não tem cidade | Corrigir o endereço de entrega na proposta |
| Falta informar o peso aferido (ou a transportadora, o endereço de entrega, a quantidade de volumes, a modalidade do frete) | Falta dado mínimo do despacho | Preencher o campo indicado. Endereço e transportadora se corrigem na proposta |
| Esta proposta não tem endereço de entrega definido. Defina o endereço na proposta para poder despachar. | A proposta está sem endereço de entrega | Definir o endereço na proposta |
| Confirme o despacho sem NF | O pedido não tem nota autorizada e a caixa não foi marcada | Marcar **Despachar mesmo assim** |
| "Despacho bloqueado: falta receber R$ ... deste pedido. O total do pedido é R$ ... e o pago confirmado é R$ ..." | O total do pedido mudou depois do pagamento (por exemplo, frete ou modalidade) e ficou maior que o pago confirmado | Gerar a cobrança da diferença na aba Pagamentos da proposta e despachar depois da confirmação, ou pedir ao administrador para abonar a diferença |
| Recote o frete para o CEP de entrega antes de despachar. | Pedido CIF com transporte diferente do cotado, sem recotação | Clicar em **Recotar frete** |
| O CEP de entrega não é o CEP cotado: recote o frete para o CEP de entrega antes de despachar. A liberação de ADM não dispensa a recotação. | Pedido CIF com CEP de entrega diferente do cotado, sem recotação para ele | Clicar em **Recotar frete** com o endereço certo escolhido |
| A recotação para o CEP de entrega não trouxe preço para este transporte: escolha outro transporte ou peça a liberação de um ADM. | Recotado para o CEP certo, mas sem opção do transporte escolhido | Trocar o transporte, ou pedir ao administrador o **Liberar despacho (ADM)** |
| A liberação dada antes da recotação não vale para este CEP. | O despacho foi liberado antes de recotar para o CEP de entrega | O administrador clica em **Cancelar liberação** e, se o valor a mais estiver certo, libera de novo |
| A recotação (R$ …) passa R$ … do frete da proposta (R$ …): acima de R$ 4,00 só com liberação de ADM. | A diferença passou do limite | Pedir ao administrador da Expedição o **Liberar despacho (ADM)** |
| Só um ADM da Expedição pode liberar o despacho com essa diferença. | Quem está na tela não é administrador da Expedição | Chamar o administrador |
| Recotação bloqueada: peça a um administrador para liberar este pedido no menu Ações da Expedição. | Tentou aplicar sem liberação | Pedir **Liberar aplicação da recotação** |
| Esta opção encarece o frete em R$ … Nesta fase só é possível aplicar o que barateia ou empata. | A opção é mais cara que o frete atual | Escolher outra opção, ou seguir pelo limite de R$ 4,00 ou pela liberação do despacho |
| O preço mudou desde a consulta … Recote para confirmar. | O valor da opção mudou entre recotar e aplicar | Recotar de novo |
| Pedido sem pagamento confirmado — a recotação só se aplica depois de pago. | Tentou aplicar em pedido sem pagamento | Aguardar o pagamento |
| Recotação só em CIF; este pedido está em FOB (ou RETIRA) | A modalidade não permite recotar | Corrigir a modalidade, se for o caso |
| Correios recusaram a prepostagem | Os Correios rejeitaram os dados, ou a empresa não tem credencial | Ler o motivo exibido, corrigir e gerar de novo |
| O rótulo oficial dos Correios só existe depois da prepostagem — gere-a acima. | Envio pelos Correios sem prepostagem válida | Gerar a prepostagem |
| Este pedido é complemento do #…: o despacho é feito pelo pedido principal, e os dois saem juntos. | Tentou despachar o complemento antes do principal | Despachar o principal |
| Complemento ainda não chegou | O complemento está fora da Expedição | Esperar ou usar **Desvincular e despachar separado** com motivo |
| Complemento sem pagamento integral | O complemento está na Expedição sem estar pago por inteiro | Esperar o pagamento ou desvincular com motivo |
| Complemento não saiu junto | O principal foi despachado, mas o complemento falhou | Abrir **Despachar** no complemento |
| O pedido mudou de status em outra tela. A lista será recarregada. | Outra pessoa alterou o pedido antes | Conferir o pedido na lista recarregada |
| Pedido #… ja foi despachado. Para corrigir o frete, volte um passo… | Corrigir frete com despacho confirmado | **Voltar status** e tentar de novo |
| Pedido #… tem a NF-e … autorizada… Cancele a nota antes de corrigir o frete. | Corrigir frete ou **Aplicar** recotação com nota autorizada | Cancelar a nota antes |
| Pedido #… ainda tem … titulo(s) ativo(s) no Contas a Receber. | A correção muda o total e há título ativo | Tratar os títulos com o financeiro antes |
| "…" não tem o formato de um objeto dos Correios… | O código não é dos Correios | Consultar no site da transportadora |
| Objeto … não foi encontrado em nenhum dos contratos… | Etiqueta recém-gerada ou código errado | Aguardar alguns minutos e atualizar |
| O reenvio N deste pedido sai por … não pelos Correios. Nenhuma prepostagem foi criada. | Tentou gerar prepostagem dos Correios com reenvio aberto por transportadora ou motoboy | Nada a fazer nos Correios: despache pelo envio do reenvio |
| Peso inválido / Volumes inválidos | Peso zerado ou negativo; volumes fora de 1 a 999 | Corrigir o valor |
| A AWB exige NF-e autorizada | O pedido não tem NF-e de produção autorizada | Emitir a NF-e e tentar de novo |
| Emissão incerta: a Azul não respondeu | A Azul não devolveu a AWB a tempo e pode ter criado a AWB | Conferir no portal da Azul; o pedido segue travado até essa conferência |
| A base … fica em …, não em … O cliente vai retirar em outra cidade | A base sugerida pela Azul para o CEP é de outra cidade | Escolher outra base na lista ou confirmar com o cliente antes de emitir |
| O frete pode mudar com esta base | A base escolhida fica em outra cidade; a cotação da proposta foi para a cidade do destino | Não trava. Confirmar com o cliente; na mesma cidade o preço não muda |
| A base … não é uma base de retirada da Azul em … / não atende o serviço … | A base enviada não está na lista do estado ou não atende o serviço da AWB | Escolher outra base na lista |
| A Azul devolveu a etiqueta … em ZPL | A Azul mandou a etiqueta no formato de impressora térmica | Imprimir o arquivo .zpl baixado numa impressora térmica, ou baixar pelo portal da Azul |
| A Azul devolveu a etiqueta … num formato que o Vibe não reconhece | Formato de etiqueta novo | Baixar a etiqueta pelo portal da Azul e avisar o suporte |
| este endereco ou tipo de envio exige cotar o frete do reenvio… Cote o frete na janela do reenvio | Endereço ou tipo de envio novos em CIF, sem frete cotado | Clicar em **Cotar frete** e escolher uma opção |
| o frete novo (R$ …) e menor que o do envio anterior (R$ …). No modo diferenca nao ha devolucao… | O frete cotado ficou menor e o modo é **diferença** | Escolher **frete cheio** ou **sem cobrança** (administrador), ou outra opção de frete |
| somente administrador registra reenvio sem cobranca de frete | **Sem cobrança** escolhido por quem não é administrador | Pedir a um administrador, ou escolher outro modo |
| informe o motivo de nao cobrar o frete do reenvio | **Sem cobrança** sem motivo | Escrever o motivo (mínimo 5 caracteres) |
| em FOB o cliente paga o frete direto a transportadora… | Modo diferente de **diferença** em pedido FOB | Em FOB o reenvio não cobra frete |
| a cotacao escolhida nao e a mais recente deste pedido para o CEP … | Alguém cotou de novo depois | Clicar em **Cotar de novo** e escolher a opção |
| so um administrador da Expedicao (expedicao.admin) digita o frete do reenvio | A cotação não trouxe o tipo de envio e quem registra não é administrador | Pedir ao administrador da Expedição |
| "Despacho bloqueado: falta receber R$ ... deste pedido. ... O saldo precisa ser resolvido (cobranca paga ou abono) antes do reenvio" | O total do pedido ficou maior que o pago confirmado depois do primeiro envio | Gerar e receber a cobrança da diferença, ou pedir ao administrador para abonar; depois reenviar |
| o reenvio nao troca quem paga o frete | Tentou mudar CIF/FOB no reenvio | Manter quem paga; corrigir a modalidade é outro caminho |
| Você não tem a permissão de reenviar pedido (expedicao.reenvio). | O perfil não tem **Reenviar Pedido Devolvido** | Pedir a permissão a quem administra os perfis |
| a tela esta desatualizada (reenvio … pedido…) | Outra pessoa registrou um reenvio antes | Recarregar a lista |
| Cadastro da empresa emitente incompleto / Endereço de entrega incompleto | Falta CEP, número, bairro, telefone ou outro dado de cadastro | Completar o cadastro indicado e abrir a janela de novo |

## Veja também

- [Expedição: despachar e entregar](expedicao-despacho.md)
- [Pedidos (lista)](pedidos.md)
- [Produção (ordens de serviço)](producao.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: abas Produção / Expedição / Notas, Boletim e Histórico](proposta-producao-boletim-historico.md)
- [Notas fiscais](notas-fiscais.md)
- [Carteira (contas a receber)](carteira.md)
- [Conferência](conferencia.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa.

- `src/features/expedicao/ExpedicaoPage.tsx`
- `src/features/expedicao/types.ts`
- `src/features/expedicao/components/KanbanTransportadoras.tsx`
- `src/features/expedicao/components/DespacharModal.tsx`
- `src/features/expedicao/lib/retirada-adm.ts`
- `src/features/expedicao/components/ConferenciaDespacho.tsx`
- `src/features/expedicao/components/ConfirmarAcaoModal.tsx`
- `src/features/expedicao/components/CorrigirFreteModal.tsx`
- `src/features/expedicao/lib/frete-subsidiado.ts`
- `src/features/expedicao/components/AzulSecaoDespacho.tsx`
- `src/features/expedicao/components/RastreioModal.tsx`
- `src/features/expedicao/components/RetiradaModal.tsx`
- `src/features/expedicao/components/VoltarStatusModal.tsx`
- `src/features/expedicao/components/ReenvioModal.tsx`
- `src/features/expedicao/lib/reenvio.ts`
- `src/features/expedicao/services/reenvio.client.ts`
- `supabase/migrations/20261022_exp_reenvio_fase1.sql`
- `supabase/migrations/20261118c_exp_reenvio_modo_cobranca.sql`
- `src/features/expedicao/components/TransportadorasModal.tsx`
- `src/features/expedicao/services/expedicao.service.ts`
- `src/features/expedicao/services/expedicao-acoes.service.ts`
- `src/features/expedicao/services/recotacao.client.ts`
- `src/features/expedicao/services/azul.client.ts`
- `src/features/expedicao/services/azul-awb.server.ts`
- `src/features/expedicao/services/corrigir-frete-simulacao.ts`
- `src/features/expedicao/services/corrigir-frete-gravacao.ts`
- `src/features/expedicao/services/rastro.service.ts`
- `src/features/expedicao/lib/azul-awb.ts`
- `src/features/expedicao/lib/campos-minimos-despacho.ts`
- `src/features/expedicao/lib/carimbo-etapa.ts`
- `src/features/expedicao/lib/destino-despacho.ts`
- `src/features/expedicao/lib/divergencia-frete-despacho.ts`
- `src/features/expedicao/lib/entrega-cedo.ts`
- `src/features/expedicao/lib/etiqueta-do-pedido.ts`
- `src/features/expedicao/lib/filtro-categoria.ts`
- `src/features/expedicao/lib/pedido-em-aberto.ts`
- `src/app/(erp)/expedicao/page.tsx`
- `src/app/api/expedicao/`
- `src/features/expedicao/components/AvisoPedidoPronto.tsx`
- `src/features/expedicao/components/ConversasDoCliente.tsx`
- `src/features/expedicao/components/LiberarNumeroModal.tsx`
- `src/features/expedicao/components/TestarModeloAviso.tsx`
- `src/features/expedicao/hooks/useAvisosPedidoPronto.ts`
- `src/features/expedicao/services/aviso-pronto.client.ts`
- `src/features/expedicao/components/AvisarClienteModal.tsx`
- `supabase/functions/expedicao-pedido-pronto/index.ts`
- `supabase/migrations/20261109_expedicao_aviso_pronto_chat_id.sql`
- `supabase/functions/expedicao-pedido-pronto/logica.ts`
- `supabase/migrations/20261106_expedicao_aviso_pronto.sql`
- `supabase/migrations/20261107_expedicao_aviso_pronto_dialogo.sql`
- `supabase/migrations/20261107b_expedicao_aviso_pronto_liberacao.sql`
- `supabase/migrations/20261107c_expedicao_aviso_pronto_teste.sql`
- `src/features/orcamentos/lib/transportadoras-parceiras.ts` (reconhecimento da transportadora, usado também pela função)
- `src/app/api/pedidos/encerrar-teste/route.ts`
- `src/features/orcamentos/lib/categoria-frete.ts`
- `src/features/orcamentos/lib/modalidade-frete.ts`
- `src/features/orcamentos/components/DiferencaFinanceiraModal.tsx`
- `src/components/common/ActionsMenu.tsx`
- `src/components/common/BotaoDanfe.tsx`
- `src/components/common/StatusBadge.tsx`
- `src/lib/formatters/status.ts`
- `src/constants/navigation.ts`
- `src/features/auth/usuarios.service.ts`
- `src/features/usuarios-perfis/catalogo-permissoes.ts`
- `src/features/expedicao/components/ChipVinculados.tsx`
- `src/features/expedicao/hooks/useVinculosDoPainel.ts`
- `src/features/expedicao/hooks/useInstrucoesDeEntrega.ts`
- `src/features/expedicao/components/AvisoInstrucaoEntrega.tsx`
- `src/features/pedidos/lib/instrucoes-entrega.ts`
- `src/features/expedicao/lib/vinculos-do-painel.ts`
- `src/features/expedicao/components/SoltarDoGrupoModal.tsx`
- `src/features/expedicao/lib/promessa-do-card.ts`
- `src/features/expedicao/lib/conhecimento.ts`
- `src/features/expedicao/components/VerConhecimentoModal.tsx`
- `src/features/expedicao/lib/telefone-edicao.ts`
- `src/features/expedicao/components/CampoTelefoneDestinatario.tsx`
- `src/features/expedicao/services/conhecimento-autoria.ts`

> **Mudanças de 08/10/2026:**
>
> - acrescentado como o frete CIF com transportadora aparece na visualização do pedido (commit `4d7d52e`); a regra da Expedição é a de 07/10/2026 (commit `88eb4b0`);
> - o pedido novo com frete dos Correios aponta para o cadastro da Superintendência Estadual RS dos Correios, os dois cadastros dos Correios mantêm a prepostagem, e a transportadora aparece como **Correios** em vez da fantasia do cadastro.
>
> - pedidos de um mesmo grupo de complemento mostram o selo roxo **Vinculados: #A · #B**, com bolinha verde ou âmbar em cada número, e uma faixa roxa no cartão (commit `c62ef62`). O tipo **Acompanhar** ainda está em implantação.
>
> - a etiqueta oficial dos Correios também espera o grupo **Acompanhar**, que ainda está em implantação.
>
> - o tipo **Acompanhar** passa a estar disponível: criado na aba Fretes da proposta, trava o despacho e as etiquetas até todos do grupo estarem prontos, e o administrador pode usar **Soltar do grupo**.
>
> - **09/10/2026:** o Acompanhar Pedido vale para qualquer pedido em aberto, inclusive em NOVO e AGUARDANDO (antes só de APROVADO até EXPEDICAO); a busca por número procura entre todos os pedidos elegíveis; a mensagem de só leitura diz o motivo real.
>
> - **09/10/2026 (adendo):** o grupo Acompanhar deixa de ter limite de 10 pedidos (limite de segurança de 50, com aviso acima de 10); pedido com status vazio fica só para leitura.
>
> - **11/10/2026:** novo cartão **Próximos Dias** (previsão de envio depois de hoje), entre Pronto p/ expedir e A retirar.
>
> - **15/10/2026:** campo **Conhecimento** para envios por transportadora e motoboy (salvar e corrigir também depois do despacho, com registro de quem alterou); **Rastrear objeto** só em envio pelos Correios.
>
> - **15/10/2026:** novo item **Ver conhecimento** no menu de ações (Expedição e lista de Pedidos), só leitura, para despacho por transportadora ou motoboy.
>
> - **28/10/2026:** cliente com **Pode editar valor do frete**: **Aplicar** (recotação) e **Corrigir frete** pedem confirmação com o frete atual e o novo antes de regravar.
>
> - **20/10/2026:** despachar de novo um pedido de transportadora ou motoboy que está em Na Expedição descarta a coleta anterior e o pedido volta a ficar aguardando coleta.
>
> - **21/10/2026:** o telefone do destinatário passou a ser editável no modal Despachar e em Editar dados de expedição (quem tem permissão de editar cadastros); o número corrigido é gravado no cadastro do destinatário.
>
> - **22/10/2026:** o campo Fone ganhou um seletor com os telefones do cadastro do destinatário (WhatsApp 1, Telefone fixo comercial, WhatsApp 2); o escolhido é gravado no WhatsApp 1 ao confirmar, só se for diferente do atual.
>
> - **21/10/2026:** saldo a receber trava o despacho (regra no banco, migration `20261021_exp_trava_saldo_despacho`): total do pedido maior que o pago confirmado recusa o primeiro despacho, com o valor que falta.
>
> - **22/10/2026:** gerar outra prepostagem passa a exigir confirmação também na mesma janela e no servidor: sem a confirmação (com o código que você viu), a geração é recusada e nada é criado nos Correios. Cada geração é registrada no histórico do pedido.
>
> - **22/10/2026:** a etiqueta de despacho 10x15 ajusta a letra de nome, A/C, endereço, bairro, fone e observações para que nenhum texto sobreponha outro (caso do pedido 23095).
>
> - **22/10/2026:** o QR da etiqueta de despacho dos pedidos do cliente Lisiton aponta para o site da Dseg.
