# Proposta: aba Fretes

> **Última revisão:** 23/12/2026 (o **SEDEX** passa a ser cotado direto nos Correios pelo Vibe, sem o n8n, com o mesmo preço e prazo; quando os Correios recusam a cotação, o aviso diz "Correios (SEDEX/PAC): falha na cotação"). 23/12/2026 (o frete cotado para um CEP e a entrega em outro CEP travam a cobrança e a liberação para produção, até recotar para o CEP da entrega; casos 26918 e 26919). 23/12/2026 (**SEDEX** e **PAC** passam a ser cotados como um volume só, com o peso total, e só até 30 kg; antes, de 14,5 a 25 kg, o frete saía em dobro). 23/12/2026 (o **ECOMM** da Azul só é cotado para carga de até 30 kg; acima disso aparecem só os outros serviços, e a carga não é mais dividida em envios). 23/12/2026 (a Azul Cargo passa a ser cotada pela loja que despacha: o **AZUL EXPRESSO** novo sai cerca de 10% mais caro, o **AZUL STANDARD** pode mudar e o **ECOMM** fica igual). 20/12/2026 (margem da Azul e da VEPPO, fontes ligadas e desligadas, cidades da VEPPO e unidades da Azul passam a ser ajustadas pela diretoria em [Configurações → Fretes](configuracoes-fretes.md); a linha "Original" mostra a margem aplicada no card; pedido já cotado recota com a margem gravada na cotação dele; serviço desligado some da aba). 20/12/2026 (**Frete manual** em CIF vira um formulário próprio, pelo botão **Frete manual**: transportadora do cadastro, serviço, valor, prazo, peso considerado, com quem falou na transportadora e número da cotação, que são obrigatórios, ou "Sem número" com o motivo; anexo e observação opcionais. O Vibe grava quem lançou e quando, e o card ganha a etiqueta **MANUAL**. Com card automático escolhido, a caixa da modalidade não mostra mais **Transportadora**, **Serviço** nem **Valor cobrado (R$)**; o valor continua editável no **MOTOBOY INTERNO** e para cliente com **Pode editar valor do frete**. A trava de frete desatualizado vale também para o manual, pelo peso considerado. Relatório **Fretes manuais** em Relatórios → Vendas). 19/12/2026 (frete **Desatualizado**: quando o pedido muda de peso e a recotação não traz de volta o serviço escolhido, o frete fica marcado como desatualizado, aparece uma faixa vermelha na proposta e não sai cobrança, nem pelo link do cliente, nem liberação para produção, até escolher um frete novo; a liberação também recusa quando o peso dos itens está acima do cotado; caso 26717). 11/12/2026 (quando a cotação da Azul é recusada, o quadro **Transportadora que não cotou** diz "Azul Cargo: falha na cotação"; antes a Azul sumia da lista sem aviso, como de 09/12 a 11/12). 10/12/2026 (card de cotação da Azul reaberto do banco aparece como **AZUL CARGO** e o serviço, com a marca **· COTAÇÃO**; antes aparecia como **MANUAL / TRANSP.**, caso 26262; frete manual de verdade continua **MANUAL / TRANSP.**). 09/12/2026 (a transportadora da Azul passa a ser o cadastro 70362, AZUL LINHAS AEREAS BRASILEIRAS S.A., no lugar do 808, SVT; pedido antigo com o 808 e frete da Azul continua sendo Azul e sai na nota com o 70362). 26/11/2026 (**Trocar cobrando**: ao lado do abono, a diferença do frete vira cobrança à parte do pedido, por PIX, boleto ou cartão, sem nota complementar, fora do total e da venda; o despacho espera o pagamento). 26/11/2026 (quadro **Trocar a transportadora abonando a diferença (admin)**: troca pela opção que encarece sem mudar o frete do cliente nem o total, com motivo; com NF-e autorizada, emitir CC-e). 19/11/2026 (pedido reenviado: o card do frete da venda vira **Envio original**, o do reenvio vira **Envio atual** e aparece em destaque no alto; com reenvio ou NF autorizada não há **Escolher**). 18/11/2026 (quadro **Pedido reenviado**: o envio e a cobrança de cada reenvio de pedido devolvido; a aba continua com o frete do primeiro envio). 16/11/2026 (frete CIF não pode ficar em R$ 0,00 no Salvar nem na primeira cobrança; SEDEX trocado por transportadora não deixa a categoria Correios gravada; cotação sem valor não vira card, aviso "Transportadora que não cotou"; Transportadora mostra a do frete escolhido; Corrigir a transportadora só com algo a corrigir; card padrão do SEDEX relido como Correios; rua com erro no cadastro)
> **Caminho no menu:** Pedidos → abrir um pedido → aba Fretes
> **Endereço:** `/orcamentos/<número>/editar?tab=fretes`

## Para que serve

É onde você diz quem paga o transporte (a modalidade), quem leva a mercadoria e quanto de frete entra no total da proposta. Em CIF a tela cota o frete com os parceiros e você escolhe uma opção; em FOB você só informa a transportadora do cliente; em retirada não há nada a cotar. A escolha feita aqui segue para a ordem de serviço e chega preenchida na Expedição.

## Quem acessa

- Quem abre a proposta para editar vê a aba Fretes (bloco **7. Fretes e Entrega**).
- Na fase de orçamento (proposta em NOVO ou AGUARDANDO, com ou sem arte), quem edita a proposta escolhe a modalidade e o frete livremente.
- Depois que o pedido é liberado, trocar a modalidade, a transportadora ou o frete escolhido exige a permissão **Editar Proposta Paga**. Sem ela, os campos ficam apagados e a tela mostra o motivo.
- Os blocos **Corrigir a transportadora (admin)** e **Valor negociado do frete (admin)** só aparecem para quem tem a permissão **Configurar Expedição**. O primeiro aparece só quando a transportadora gravada não é a do frete escolhido.
- Cotar e aplicar o frete complementar exige a permissão **Criar Complemento** (o mesmo botão que cria o complemento, antes chamado **Criar pedido complementar**). **O Complemento está em reformulação.** Está sendo revisto para aceitar mais de um complemento por pedido e para valer também antes da produção. Ainda não há mudança publicada, e não há data definida. Enquanto isso, vale o que esta ficha descreve: só em pedido pago, entre LIBERADO e EXPEDICAO, e com um complemento aberto por pedido. Quando a regra mudar, esta ficha muda junto.
- Proposta com cobrança gerada fica com a aba inteira travada para quem não tem a permissão de editar proposta paga (nem a de editar proposta com faturado a vencer, quando é esse o caso). Também trava enquanto houver revisão financeira pendente e em proposta avulsa já paga.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Fretes** | Barra de abas da proposta | Abre esta aba. |
| **Retira no balcão** | Caixa **Modalidade do frete — quem paga** | Marca retirada: o cliente busca a mercadoria e a proposta sai sem frete. |
| **FOB — por conta do cliente** | Caixa **Modalidade do frete — quem paga** | Marca FOB: o cliente contrata e paga o transporte; a proposta sai sem frete. |
| **CIF — por conta da empresa** | Caixa **Modalidade do frete — quem paga** | Marca CIF: a empresa contrata o transporte e o frete entra no total. Abre a cotação e os cards. |
| **Transportadora definida \*** (lista, começa em "— escolha a transportadora —") | Caixa da modalidade, em FOB | Escolhe a transportadora do cliente que vai retirar a mercadoria. |
| **Motoboy** | Ao lado da lista de transportadora, em FOB | Informa que um motoboy leva; dispensa a transportadora. Clicar de novo desmarca. |
| **Frete manual** | Caixa da modalidade, em CIF | Abre o formulário **Frete manual**, para o frete que não vem de card. Fica apagado quando o frete não pode mais ser trocado, pela mesma barreira do **Escolher** (por exemplo, nota fiscal autorizada ou pedido já despachado). Desde 20/12/2026, é o único caminho do frete manual: a lista **Transportadora** e a lista **Serviço** saíram da caixa do CIF. |
| **Valor cobrado (R$)** | Caixa da modalidade, em CIF, só em três casos | Aparece só com o card **MOTOBOY INTERNO** escolhido, em pedido de cliente com **Pode editar valor do frete** e em frete manual antigo (lançado antes de 20/12/2026). Define quanto o cliente paga de frete; grava ao sair do campo ou no Enter; Esc desfaz. Com outro card automático escolhido (SEDEX, PAC, VEPPO, São Miguel, Azul) o campo não aparece: o valor é o do card. No frete manual novo o valor vem do formulário. |
| Campos do formulário **Frete manual** | Janela aberta pelo botão **Frete manual** | **Transportadora \*** (do cadastro), **Serviço ou descrição \***, **Valor cobrado (R$) \***, **Prazo \***, **Peso considerado na cotação (gramas) \*** (vem com o peso atual do pedido), **Com quem falou na transportadora \***, **Número da cotação \*** ou o checkbox **Sem número (a transportadora não deu número)** com **Por que a cotação não tem número? \***, **Anexo da cotação (opcional)** (botão **Anexar print, PDF ou e-mail**, até 10 MB) e **Observação (opcional)**. **Usar este frete** confere os campos e põe o frete na lista como **Escolhido**. |
| Etiqueta **MANUAL** | No card do frete manual | Mostra **Contato**, **Cotação** (o número, ou "Sem número: motivo"), **Peso considerado**, **Lançado por** (nome e data; antes do Salvar, "gravado ao salvar a proposta"), **Observação** e o anexo, que abre ao clicar. Frete manual antigo mostra "Lançado antes do formulário de frete manual: sem contato nem número de cotação registrados." |
| **Rodoviário** / **Aéreo** | Pergunta **Como vai o transporte?**, na caixa da modalidade | Diz à Expedição em qual coluna o pedido entra, quando o sistema não reconhece a transportadora sozinho. Clicar de novo desmarca. |
| **Atualizar fretes** (vira **Atualizando...**) | Acima dos cards, em CIF | Refaz a cotação com o CEP do endereço e o peso atual da proposta. |
| **Escolher** | Em cada card de frete, menos no escolhido. Não aparece em pedido com NF autorizada nem em pedido reenviado | Torna aquele card o frete da proposta. |
| **Escolhido** | Selo no card | Indica o frete que está valendo. Não é clicável. Em pedido reenviado vira **Envio original** (ou **Envio original (devolvido)**, quando o motivo do reenvio fala em devolução). |
| **Envio atual** | Selo roxo no card, em pedido reenviado | Marca o card da opção usada no último reenvio, quando ele está na lista. Não é clicável. |
| **Remover** | Só no card **MANUAL / TRANSP.** | Tira o frete manual da lista. Se ele era o escolhido, nenhum card fica escolhido, o frete do resumo volta a zero, até você escolher outro card ou lançar outro frete manual. Só aparece na fase de orçamento, sem pagamento confirmado. Cards calculados não têm o botão. |
| **Corrigir a transportadora (admin)** (lista, com a opção "— Sem transportadora —") | Caixa da modalidade, depois da liberação, só quando a transportadora gravada não é a do frete escolhido | Troca só a transportadora, na hora, sem passar pelo **Salvar alterações**. Mostra a transportadora do frete escolhido. |
| Campo **Frete R$** (dica: "Valor negociado do frete, em reais") | Bloco **Valor negociado do frete (admin)**, depois da liberação | Grava o valor negociado do frete e o novo total da proposta, ao sair do campo ou no Enter. |
| **Cotar frete complementar** (ou **Salve os itens antes de cotar**, **Salve as alterações antes de cotar**, **Cotando...**) | Card **Frete complementar do pedido #...**, em pedido complementar | Cota o frete do peso somado do pedido principal com este pedido. |
| **Aplicar** (vira **Aplicando...**) | Em cada opção da cotação complementar | Grava a diferença de frete neste pedido. |
| **Serviço / Transportadora \*** | Proposta avulsa | Campo de texto com o nome do transporte. |
| **Valor do frete (R$) \*** | Proposta avulsa | Campo com o valor do frete da proposta avulsa. |
| **Endereço de entrega** (escolher outro endereço, copiar, editar e **Salvar endereço**) | Bloco **5. Endereço de entrega**, na lateral da aba Fretes | É o mesmo bloco da aba Geral, com o mesmo cartão para o endereço selecionado e para as outras opções, e com tudo o que ele faz: escolher, editar ou salvar o endereço aqui vale também lá, e o contrário. |
| **Copiar resumo para WhatsApp** | Bloco **9. Envio do orçamento**; **não aparece na aba Fretes** | A lateral de Fretes traz só o endereço de entrega e as observações. Para copiar o resumo, use as abas Geral, Orçamento, Pedido ou Histórico; o botão fica apagado, com a dica "Escolha um frete primeiro", enquanto não há frete escolhido. |
| **Salvar alterações** (em proposta nova: **Salvar proposta**) | Barra fixa no rodapé | Grava a proposta, com a modalidade, a transportadora e o frete escolhido. |
| **Cancelar** | Barra fixa no rodapé | Sai da edição. |
| **Recalcular frete** | Aviso **O frete precisa ser atualizado**, que aparece ao gerar cobrança | Traz você para esta aba para refazer o frete. |
| Destaque **Envio atual** (só leitura) | Alto da aba, em pedido que voltou devolvido e foi reenviado pela Expedição | "Envio atual: reenvio N, transportadora, R$ X; cobrança: modo R$ Y". Reenvios anteriores aparecem embaixo, em letra menor, começando por "Antes:". Não tem botão. |
| Frase **O frete da venda está na nota fiscal e não muda.** | Acima dos cards, no lugar dos botões **Escolher**, em pedido com NF autorizada ou reenviado | Explica por que não há **Escolher**. Em pedido reenviado continua com "O envio atual é o do reenvio." |

## Passo a passo

### Escolher a modalidade

1. Abra a aba **Fretes**.
2. Na caixa **Modalidade do frete — quem paga**, clique em **Retira no balcão**, **FOB — por conta do cliente** ou **CIF — por conta da empresa**.
3. O bloco **8. Resumo do orçamento** (visível nas abas Geral, Orçamento e Pagamentos, não na aba Fretes) muda na hora: em retirada e em FOB o frete zera; em CIF entra o valor do frete escolhido.
4. Clique em **Salvar alterações**. Enquanto não salvar, a tela mostra o aviso "Modalidade ainda não gravada: salve o orçamento para ela valer na OS e na Expedição."

### Cotar e escolher um frete (CIF)

1. Confira na aba **Geral** o endereço de entrega e na aba **Orçamento** os produtos: a cotação usa o CEP do endereço e o peso total da proposta, mostrado abaixo do botão **Atualizar fretes**.
2. Marque **CIF — por conta da empresa**.
3. A tela cota sozinha quando o endereço ou o peso mudam. Para cotar de novo, clique em **Atualizar fretes**.
4. Aparecem os cards das opções: **SEDEX EXPRESS** e **PAC ECONÔMICO** (Correios), **AZUL CARGO**, **TRANSP. SÃO MIGUEL**, **ENTREGA MOTOBOY** e **VEPPO**, conforme o que cada parceiro devolver para aquele destino. Cada card mostra a transportadora, o prazo, o valor e o peso usado. O card que veio de uma cotação traz a marca **· COTAÇÃO** ao lado do título, também quando o pedido é reaberto. O card da Azul aparece como **AZUL CARGO** e o serviço (ECOMM, EXPRESSO, STANDARD ou PREMIUM), reconhecido pelo cadastro (70362, ou o 808 nos pedidos antigos) ou pelo nome do serviço; só o frete criado à mão aparece como **MANUAL / TRANSP.**. O card **VEPPO** só aparece no Rio Grande do Sul, fora de Porto Alegre, e só para as cidades que a VEPPO atende; nas outras cidades ele não aparece e as demais opções seguem normais.
   Só vira card a opção que volta com valor maior que zero. Se um parceiro falhar ou responder sem valor (SEDEX ou PAC dos Correios, Azul Cargo, São Miguel e Motoboy, VEPPO), o card dele não aparece, e o quadro amarelo **Transportadora que não cotou** diz qual foi, por exemplo "Correios (SEDEX/PAC): respondeu sem valor" ou "Azul Cargo: falha na cotação" (a Azul recusou a cotação). Clique em **Atualizar fretes** para cotar de novo. Parceiro que não atende o destino (Azul no RS ou sem unidade na cidade, VEPPO fora das cidades atendidas, São Miguel ou Motoboy sem tarifa) continua sem card e sem aviso.
5. Clique em **Escolher** no card desejado. Ele ganha o selo **Escolhido**. A transportadora, o serviço e o valor são os do card: a caixa da modalidade não mostra campos para eles, só a ajuda "Frete calculado: transportadora, serviço e valor são os do card escolhido. Para mudar, escolha outro card, use "Atualizar fretes" ou lance um frete manual." (No **MOTOBOY INTERNO** e em cliente com **Pode editar valor do frete**, aparece o **Valor cobrado (R$)**; veja abaixo.)
6. Clique em **Salvar alterações**.

Em cotação nova, sem escolha anterior, a tela já deixa o SEDEX escolhido; sem SEDEX, a primeira opção. Confira antes de salvar.

### Usar uma transportadora que não tem cotação (frete manual em CIF)

1. Cote o frete com a transportadora por fora (telefone, e-mail, site) e anote com quem falou e o número da cotação. Se puder, guarde o print, o PDF ou o e-mail da cotação.
2. Em CIF, clique em **Frete manual**.
3. Preencha **Transportadora \*** (a lista do cadastro), **Serviço ou descrição \***, **Valor cobrado (R$) \***, **Prazo \*** e **Peso considerado na cotação (gramas) \***. O peso já vem com o peso atual do pedido: troque pelo peso que a transportadora cotou. Se ele ficar abaixo do peso do pedido, o formulário avisa em vermelho que a cobrança e a liberação para produção ficam travadas até o frete ser atualizado.
4. Preencha **Com quem falou na transportadora \*** e **Número da cotação \***. Se a transportadora não deu número, marque **Sem número (a transportadora não deu número)** e escreva o motivo em **Por que a cotação não tem número? \***.
5. Se quiser, clique em **Anexar print, PDF ou e-mail** (PDF, PNG, JPG, WEBP, EML ou MSG, até 10 MB) e escreva uma **Observação (opcional)**.
6. Clique em **Usar este frete**. Falta de campo obrigatório aparece em vermelho no alto do formulário, e o frete não entra. Com tudo certo, a tela cria o card com a etiqueta **MANUAL**, já como **Escolhido**, mostrando contato, cotação, peso considerado e "Lançado por: gravado ao salvar a proposta".
7. Clique em **Salvar alterações**. O Vibe grava o lançamento com quem lançou e quando (o servidor carimba o usuário e a hora; ninguém digita isso), e o card passa a mostrar "Lançado por: nome em data". O lançamento não se apaga nem se edita depois: fica no relatório **Fretes manuais**.

A proposta tem um frete manual por vez: lançar outro substitui o anterior na lista (o anterior continua no relatório **Fretes manuais**, com **Em uso** "Não"). Para mudar valor, prazo, peso ou transportadora de um frete manual, clique de novo em **Frete manual**: o formulário abre com os dados atuais, e o que você confirmar vira um lançamento novo. Salvar a proposta de novo sem mexer no frete manual não cria lançamento repetido.

Lança frete manual quem tem **Editar Propostas** no perfil (hoje Vendedor, Administrador e Super Admin), no pedido que pode editar: o vendedor com **Ver Apenas Próprias Propostas** só lança nos pedidos dele. Não há permissão nova. Quem não tem a permissão recebe "Não foi possível gravar o frete manual: ..." no **Salvar alterações**, e o botão **Anexar print, PDF ou e-mail** responde "Sem permissão para anexar cotação de frete."

Para desfazer o frete manual, clique em **Remover** no card. Ele sai da lista; se era o escolhido, nenhum card fica escolhido e o frete volta a zero até você escolher outro card (**Escolher**) ou lançar outro frete manual. O valor digitado nele é descartado, como numa troca de card. Nada é gravado até o **Salvar alterações**, e em CIF o salvar pede um frete escolhido. O botão só aparece na fase de orçamento (NOVO ou AGUARDANDO), sem pagamento confirmado; depois disso o frete muda pelo valor negociado ou pela correção do administrador. Se a proposta cotar de novo sozinha com nada escolhido (endereço ou peso mudou), a tela volta a pré-escolher o SEDEX, como em qualquer cotação nova.

### Escolher o serviço da transportadora (CIF)

Desde 20/12/2026 não há lista **Serviço** na caixa do CIF. Os serviços cotados vêm cada um no seu card (na Azul, **AZUL ECOMM**, **AZUL STANDARD** e **AZUL EXPRESSO**): clique em **Escolher** no card do serviço. Serviço que não tem card (por exemplo, **AZUL PREMIUM**) entra pelo **Frete manual**, escrito em **Serviço ou descrição \***.

O serviço do card ou do frete manual é o nome que aparece na coluna **Envio** da lista de Pedidos e na coluna de frete da Expedição.

### Cobrar um valor diferente do cotado (CIF)

Card calculado (SEDEX, PAC, VEPPO, São Miguel, Azul) é cobrado pelo valor do card: com ele escolhido, **Valor cobrado (R$)** não aparece. Para cobrar outro valor, lance um **Frete manual**.

Exceção do **MOTOBOY INTERNO**: com o card de motoboy escolhido, **Valor cobrado (R$)** fica editável para qualquer usuário, sem trocar por frete manual. Digite o valor, pressione Enter e clique em **Salvar alterações**: o valor digitado é o frete do pedido, e a transportadora continua o motoboy. A ajuda sob o campo diz "Motoboy interno: o valor cobrado pode ser editado aqui por qualquer usuário".

O valor digitado no motoboy interno fica mesmo depois de salvar e reabrir o orçamento, e também quando se muda item, quantidade ou peso: a cotação automática atualiza só o valor de referência do motoboy, não o valor cobrado. O valor digitado deixa de valer quando:

- você clica em **Atualizar fretes**: o valor cobrado volta ao cotado;
- você escolhe outro card ou lança um frete manual;
- o motoboy deixa de aparecer na cotação (peso ou cidade fora da faixa): o card fica, com o último valor cotado;
- o endereço de entrega muda de CEP, cidade ou UF: a cotação recomeça do zero.

### Cliente com frete subsidiado ("Pode editar valor do frete")

No cadastro do cliente, só o Super Administrador pode ligar ou desligar o checkbox **Pode editar valor do frete**, ao lado de **Usa Preço Fixo** (decisão da diretoria, 09/12/2026). Ele vem desligado. Para os demais, os dois checkboxes aparecem desabilitados, com o aviso "só o Super Administrador altera", e o banco também recusa a mudança.

Com ele ligado, nos pedidos desse cliente o **Valor cobrado (R$)** fica editável em qualquer card calculado (SEDEX, VEPPO, São Miguel, Azul, motoboy), inclusive com **R$ 0,00**. A ajuda sob o campo diz "Cliente com frete editável". Para esse cliente o valor digitado é do pedido, não do card: ele fica ao salvar, reabrir e mudar item ou peso, e também com **Atualizar fretes**, troca de card, de serviço ou de transportadora, card que sai da cotação e troca de endereço. Nessas ações só o valor de referência da cotação se atualiza, e o valor digitado passa para o card que ficou escolhido. Frete manual escolhido conta como valor digitado e também passa para o card seguinte. Depois da liberação, o valor gravado é o que vai para a nota fiscal; ele só muda por ação explícita (valor negociado, **Corrigir frete** ou aplicar uma recotação na Expedição).

O **Salvar alterações** confere o checkbox no cadastro gravado no banco, não na tela: se o checkbox foi desligado enquanto o pedido estava aberto, o valor diferente do card é recusado.

Para cobrar outro valor, o frete precisa ser manual:

1. Clique em **Frete manual**, mesmo com um card calculado escolhido.
2. Preencha o formulário, com o valor a cobrar, o contato e o número da cotação (veja **Usar uma transportadora que não tem cotação**), e clique em **Usar este frete**. O card calculado deixa de ser o escolhido.
3. Clique em **Salvar alterações**.

Pedido salvo antes de 21/10/2026 continua editável como sempre, até a próxima troca de frete.

Clicar em **Atualizar fretes** depois disso devolve o valor cotado ao card da parceira. No frete manual o valor digitado fica.

### Informar a transportadora do cliente (FOB)

1. Marque **FOB — por conta do cliente**.
2. Em **Transportadora definida \***, escolha a transportadora que o cliente contratou. Se quem leva é um motoboy, clique em **Motoboy** no lugar.
3. Se aparecer a pergunta **Como vai o transporte?**, marque **Rodoviário** ou **Aéreo**. Deixar em branco também vale: o pedido entra em Extras na Expedição.
4. Clique em **Salvar alterações**.

Em FOB não há cards de cotação. A tela mostra: "Em FOB o cliente contrata e paga o transporte — não há cotação a escolher. Defina acima quem leva: a transportadora ou o motoboy."

### Marcar retirada no balcão

1. Clique em **Retira no balcão**.
2. Clique em **Salvar alterações**.

Não há transportadora nem cotação: "Na retirada em balcão o cliente busca a mercadoria — não há transporte a cotar nem transportadora a definir."

### Informar o frete de uma proposta avulsa

1. Escolha a modalidade.
2. Preencha **Serviço / Transportadora \*** (por exemplo, "Transportadora Própria / PAC") e **Valor do frete (R$) \***.
3. Clique em **Salvar alterações**.

A proposta avulsa não tem cotação nem cards.

### Trocar o frete depois que o pedido foi liberado

1. Abra a aba **Fretes**. Abaixo da modalidade aparece um quadro com o aviso do que a troca faz, ou, se a troca estiver bloqueada, com o motivo.
2. Se os campos estão livres, troque a modalidade, a transportadora ou clique em **Escolher** em outro card.
3. Clique em **Salvar alterações**. O frete e o total são recalculados.
4. Se a proposta já tem pagamento e o total subiu, a diferença aparece na aba **Pagamentos** para cobrança, e a proposta fica aguardando essa cobrança. Pedido em produção continua na produção.

Depois da liberação o campo **Valor cobrado (R$)** fica só para leitura: o valor muda pelo valor negociado (tarefa seguinte).

### Corrigir só a transportadora ou o valor negociado (administrador da Expedição)

1. Em proposta já liberada, localize **Corrigir a transportadora (admin)** na caixa da modalidade. Ele só aparece quando há algo a corrigir: card de parceira com outra transportadora gravada, frete manual sem transportadora ou com os Correios, retirada com transportadora, FOB sem transportadora e sem Motoboy.
2. Para trocar quem leva, escolha a transportadora na lista. A troca é gravada na hora, sem o **Salvar alterações**, e não mexe na modalidade nem no valor do frete. A Expedição vê a troca no próximo carregamento da tela.
3. Para mudar o valor que o cliente paga, digite no campo **Frete R$** do bloco **Valor negociado do frete (admin)**, que aparece sempre depois da liberação, e pressione Enter ou saia do campo. O frete e o total da proposta são gravados juntos.
4. Leia o aviso que aparece: ele mostra o total anterior e o novo, o saldo a cobrar na aba **Pagamentos** quando houver, e a mudança de status quando houver.
5. **Cobrança faturada a vencer ainda sem boleto.** Quando a única cobrança da proposta é E-Faturado a vencer, sem pagamento e sem nenhum título no Contas a Receber, o campo também grava para quem tem a permissão **Editar Proposta Paga** ou **Editar Proposta com Faturado a Vencer**. A cobrança passa a valer o total novo e continua em **Registro de recebíveis**; o aviso mostra "Cobrança faturada: R$ … → R$ …", e o chat do pedido registra o valor anterior, o novo e o responsável. Gravar o mesmo valor de novo não muda nada. Se a cobrança não puder ser ajustada, o frete volta ao valor anterior e nada fica alterado. Um rascunho de nota fiscal que já existia não é refeito: confira-o antes de emitir.

#### Trocar a transportadora abonando ou cobrando a diferença (administrador)

Trocar de card nesta aba muda o frete e o total, e é cobrado do cliente. Quando a transportadora nova sai mais cara e o pedido já está pronto para sair, use este quadro: a transportadora muda, mas o frete da proposta e o total do pedido **não mudam**, e a nota fiscal fica como está. A diferença tem dois destinos, lado a lado:

- **Trocar abonando**: a empresa absorve a diferença.
- **Trocar cobrando** (desde 26/11/2026): a diferença vira uma **cobrança à parte** do pedido, "Diferença de frete — troca para …", por PIX, boleto ou cartão. Não há nota complementar. Essa cobrança não entra no total do pedido nem conta como venda, e o pedido só é despachado depois que ela for paga (ou abonada).

A liberação de recotação dada no **Despachar** da Expedição não aparece aqui: são dois caminhos, e este não precisa dela.

1. Em pedido Na Expedição, CIF e ainda não despachado, localize **Trocar a transportadora abonando a diferença (admin)** na caixa da modalidade. Só aparece para quem tem a permissão **Trocar Transportadora Abonando a Diferença**.
2. Clique em **Recotar para trocar a transportadora**.
3. Na opção que sai mais cara, clique em **Trocar abonando R$ …** ou em **Trocar cobrando R$ …**.
4. Na janela:
   - para abonar, escreva o **Motivo do abono** e clique em **Trocar e abonar R$ …**;
   - para cobrar, escolha a **Forma da cobrança** (PIX, Boleto ou Cartão), escreva o **Motivo da troca** e clique em **Trocar e cobrar R$ …**.
5. A tela recarrega com a transportadora nova. O frete da proposta e o total continuam os mesmos. O abono ou a cobrança fica no histórico da recotação (valor, quem, quando, motivo e, na troca cobrando, a cobrança criada) e na timeline.
6. Na troca cobrando, vá à aba **Pagamentos** e gere o PIX, o boleto ou o link do cartão no quadro **Diferença de frete da troca de transportadora** (veja [Pagamentos](proposta-pagamentos.md)).
7. Com NF-e autorizada, as duas trocas são permitidas e a tela avisa: emita uma **Carta de Correção (CC-e)** com a transportadora nova.

Depois da troca, o card escolhido continua sendo o frete vendido (por exemplo, SEDEX), e **Salvar alterações** não devolve a transportadora antiga.

### Acompanhar Pedido (pedidos que saem juntos)

Use quando pedidos do mesmo cliente (ou do mesmo pagador) devem sair da Expedição todos ao mesmo tempo, cada um com o seu próprio despacho, a sua etiqueta e a sua cobrança. Não existe divisão de frete nem vínculo financeiro entre eles.

1. Na aba **Fretes**, logo abaixo da caixa **7. Fretes e Entrega**, marque **Acompanhar Pedido**. A tela mostra: "Os pedidos marcados só saem da Expedição juntos; cada um segue com o seu próprio despacho, a sua etiqueta e a sua cobrança".
2. Escolha os pedidos na lista. Ela mostra os 10 pedidos mais recentes do mesmo cliente ou pagador que ainda estão em aberto, com número, cliente, status e data. "Em aberto" vale desde o status NOVO: o vínculo pode ser feito antes de o pedido chegar à Expedição. Não entram pedidos cancelados, já despachados (A RETIRAR, EM TRANSITO, ENTREGUE, RECEBIDO), avulsos ou de teste encerrado. Para achar outro, digite o número em **Buscar pedido por número**: a busca procura entre todos os pedidos elegíveis, não só os 10 da lista. Pedido que já está em outro grupo Acompanhar aparece apagado, com o motivo.
3. A escolha é gravada na hora, sem o **Salvar alterações**, e vale mesmo com a edição bloqueada por cobrança. Não há limite de 10 pedidos por grupo: a lista mostra os 10 mais recentes, mas a busca por número alcança qualquer pedido elegível. O limite de segurança é de 50 pedidos por grupo; passando disso a tela avisa. Acima de 10 pedidos aparece o aviso "Grupo grande: se um pedido ficar parado, todos esperam. Um administrador da Expedição pode soltá-lo." Um pedido fica em no máximo um grupo Acompanhar; para ampliar o grupo, marque outros pedidos a partir de qualquer membro dele.
4. Nos outros pedidos do grupo a aba mostra o mesmo grupo marcado; marcar mais um pedido a partir de qualquer um deles entra no mesmo grupo.
5. Para tirar um pedido do grupo, desmarque-o na lista. Desmarcar **Acompanhar Pedido** tira só este pedido. O grupo se desfaz quando sobra um pedido. Se a ligação foi criada por outra pessoa, só quem a criou ou o administrador da Expedição consegue soltar; fora disso a tela explica a recusa.
6. Em pedido cancelado, já despachado ou avulso, a caixa fica só para leitura e a tela diz o motivo (por exemplo "Pedido já despachado."). Pedido sem status definido também fica só para leitura: "Pedido sem status definido: avise o suporte.". Na visualização do pedido aparece a linha **Acompanha: #A, #B**.
   Se o pedido ainda não chegou à Expedição (por exemplo, está em NOVO), a tela avisa: "Este pedido ainda não chegou à Expedição: o grupo só despacha quando todos chegarem. Para soltar: peça a um administrador da Expedição." Pedido cancelado deixa de segurar o grupo.
7. Na Expedição, os pedidos do grupo mostram o selo rosa **Vinculados**; nenhum deles é despachado nem tem etiqueta gerada até todos estarem prontos. Depois disso, cada um sai e imprime a sua etiqueta separadamente.

### Aplicar o frete complementar (pedido complementar)

1. Abra o pedido complementar e inclua os produtos na aba **Orçamento**. Salve.
2. Na aba **Fretes**, no card **Frete complementar do pedido #...**, clique em **Cotar frete complementar**.
3. A tela mostra o peso do pedido principal, o peso deste pedido, o peso somado, o frete já cobrado no principal e as opções cotadas. A opção do mesmo serviço do principal vem com o selo **Mesmo serviço do #...**.
4. Em cada opção, confira **A cobrar aqui** e clique em **Aplicar** na escolhida.
5. A tela confirma com "Frete complementar aplicado" e o valor a cobrar neste pedido. O total do pedido complementar passa a incluir essa diferença.

### Quando a cobrança do complementar fica presa no frete

**O sintoma.** Ao gerar a cobrança do complementar aparece a janela "O frete precisa ser atualizado", com os botões **Voltar** e **Recalcular frete**. Na aba **Fretes**, ao clicar em **Aplicar** no frete complementar, aparece em vermelho que a opção escolhida não apareceu na cotação de agora. Um botão leva ao outro, e a cobrança não sai.

**A causa.** As opções de **Motoboy**, **Transportadora São Miguel** e **VEPPO** tinham um identificador que mudava a cada cotação, então a aplicação não encontrava a opção escolhida. Corrigido em 08/10/2026. Correios e Azul Cargo nunca foram afetados.

**O que fazer:**

1. Abra a aba **Fretes** do pedido complementar e clique em **Cotar frete complementar**.
2. Confira **A cobrar aqui**: é a diferença, ou seja, o frete do peso somado dos dois pedidos menos o que o pedido principal já cobra.
3. Clique em **Aplicar** na opção escolhida e espere a confirmação.
4. Só então vá à aba **Pagamentos** e gere a cobrança.

Repetir **Aplicar** não duplica: a segunda tentativa devolve o mesmo frete complementar que já está aplicado.

**O frete complementar é devido.** O crédito do cliente na Conta Corrente pode ser usado para quitar a cobrança, pelo fluxo oficial e com autoria registrada, mas não dispensa o frete nem autoriza editar o valor da cobrança.

**Casos parecidos, e como diferenciar:**

- Complementar em **RETIRA** ou **FOB**: não há frete a cobrar, e o card diz isso. Ainda assim a cobrança fica bloqueada pela janela "O frete precisa ser atualizado". É problema conhecido e **sem solução publicada**: não existe caminho na tela para liberar. Registre e peça ajuda.
- Complementar que vai por **Correios** ou **Azul Cargo**: segue o caminho normal, cotar e aplicar.

**O que não fazer:** não insistir em **Aplicar** e em **Recalcular frete** em laço; não gerar a cobrança por outro caminho para driblar o bloqueio, porque ela sai sem o frete; não editar o valor da cobrança; não salvar o pedido para "consertar".

| Pergunta do usuário | O que verificar | O que fazer | Quando chamar o suporte |
|---|---|---|---|
| "Não consigo gerar a cobrança deste pedido" | É pedido complementar em CIF? Tem frete complementar aplicado na aba **Fretes**? (Em RETIRA ou FOB não há frete a aplicar e a cobrança não fica presa nele.) | Cotar, aplicar e só então gerar a cobrança | Se a aplicação recusar de novo depois de cotar outra vez |
| "Aparece em vermelho que a opção não está na cotação" | Qual transporte, e a página está atualizada | Recarregar a página, cotar de novo e aplicar | Se repetir com a página recarregada |
| "É retirada ou FOB e a cobrança não sai" | O card diz "sem frete a cobrar" | Não há frete a aplicar | Sempre: é problema conhecido, sem solução publicada |
| "Apliquei duas vezes, cobrou em dobro?" | O frete no total do pedido complementar | Nada: repetir não duplica | Se o total mostrar o frete duas vezes |

## Regras e bloqueios

- Retirada e FOB não cobram frete: o total da proposta sai sem frete, qualquer que seja a cotação. Só CIF cobra.
- Card calculado escolhido: o valor cobrado é o do card, menos no card do **MOTOBOY INTERNO** e nos pedidos de cliente com **Pode editar valor do frete**, que aceitam o valor digitado (R$ 0,00 incluído). O **Salvar alterações** recusa outro valor ou outra transportadora nesse caso. Para outro valor ou outra transportadora, lance um **Frete manual**.
- **Frete manual tem rastreio (desde 20/12/2026).** O frete manual novo só entra com transportadora do cadastro, serviço, valor, prazo, peso considerado, contato na transportadora e número da cotação (ou "Sem número" com o motivo). O formulário recusa o que falta, o **Salvar alterações** confere de novo e o banco também recusa o lançamento incompleto. Quem lançou e quando são gravados pelo servidor, com o usuário logado. O lançamento não pode ser editado nem apagado: trocar o frete manual cria um lançamento novo, e o antigo fica no relatório **Fretes manuais** com **Em uso** "Não". O anexo é guardado em pasta privada e só abre para quem está logado no Vibe, por um link que vale 60 segundos.
- **Trava do frete desatualizado no frete manual.** O peso considerado é o peso cotado do frete manual: se os itens do pedido passarem dele (tolerância de 1 g), a cobrança e a liberação para produção ficam travadas como no card automático, com as mesmas mensagens. Para destravar, lance um frete manual novo com o peso cotado de novo, ou escolha um card.
- **Frete manual antigo continua abrindo.** Pedido com frete manual de antes de 20/12/2026 abre como sempre, com a etiqueta **MANUAL** e a frase "Lançado antes do formulário de frete manual: sem contato nem número de cotação registrados." O **Valor cobrado (R$)** dele continua editável na fase de orçamento. Ele não entra no relatório **Fretes manuais**.
- **Quem lança e quem vê o frete manual (revisão de 20/12/2026).** Só usuário da equipe, com cadastro de usuário no Vibe: conta do cliente na área do cliente ou no site e usuário de parceiro não leem nem gravam. Lançar pede **Editar Propostas** e o pedido no alcance do usuário (**Ver Todas as Propostas**, ou o pedido do próprio vendedor com **Ver Apenas Próprias Propostas**); o perfil **Consulta** não lança. Ver o contato, o número e o anexo pede **Visualizar Propostas** ou **Ver Todas as Propostas** (todos os pedidos), ou **Ver Apenas Próprias Propostas** (só os do vendedor). Quem não tem a leitura vê o card **MANUAL** com a frase de frete antigo, e o Salvar dele mantém o lançamento ligado ao pedido. O anexo não tem acesso direto: só abre pelo Vibe, por um link de 60 segundos.
- Trocar um frete dos Correios (SEDEX, PAC) por uma transportadora e salvar tira a categoria Correios do pedido. A categoria passa a vir da transportadora, de **Rodoviário** ou **Aéreo** marcados em **Como vai o transporte?**, ou fica em branco (Extras na Expedição). Só Rodoviário e Aéreo contam como escolha do usuário; as outras categorias sempre vêm do frete escolhido.
- Em CIF não dá para salvar sem um frete escolhido. Em FOB não dá para salvar sem a transportadora ou o **Motoboy**. Em retirada não é preciso escolher nada.
- **Frete CIF nunca é R$ 0,00** (desde 16/11/2026). Em CIF, o **Salvar alterações** recusa frete zero, venha ele de um **Valor cobrado (R$)** digitado como 0 no motoboy, de um card sem valor ou da cópia de uma proposta com frete zero. A geração de cobrança também recusa: a primeira cobrança de um pedido CIF com frete zero não é criada, pela tela, pela área do cliente ou por qualquer outro caminho. Não existe frete grátis: desconto é abono do gerente, no desconto da proposta. Ficam fora da regra: retirada e FOB; a proposta avulsa (**Frete Incluso**); o pedido complementar cuja diferença de frete dá zero ou menos; o pedido sem produto ativo; e os pedidos de cliente com **Pode editar valor do frete**, até a diretoria decidir. Pedido que já tinha frete zero antes dessa data não é corrigido: ele só é recusado quando o frete for salvo de novo na fase de orçamento, ou quando não tiver nenhuma cobrança viva e alguém gerar a primeira. O **Valor negociado do frete (admin)** não muda.
- Sem modalidade marcada, a tela não mostra cards e pede: "Escolha a modalidade do frete acima para continuar."
- Trocar de modalidade limpa a transportadora (fora de FOB) e desfaz a escolha de retirada. Confira a caixa da modalidade depois de trocar.
- A modalidade e a transportadora só valem depois do **Salvar alterações**.
- O peso de um item conta cada variação uma vez só. Ao reabrir uma proposta e mexer num item, o frete é recotado se o peso atual ficou diferente do peso que a cotação gravada usou (tolerância de 1 g); só abrir a proposta não recota.
- A cotação usa o CEP do endereço de entrega e o peso total da proposta. Para a Azul Cargo, desde 27/10/2026, as medidas e a quantidade de volumes enviadas à Azul seguem o peso do pedido: pedido leve vai numa caixa baixa e deixou de pagar a cubagem da caixa cheia.
- Desde 23/12/2026 o **SEDEX** e o **PAC** são cotados como um volume só, com o peso total do pedido, do mesmo jeito que a etiqueta sai na Expedição. Antes, de 14,5 a 25 kg, o valor vinha em dobro. Acima de 30 kg somando o pedido inteiro, SEDEX e PAC não aparecem, nem nos cards padrão: escolha outra transportadora. Vale também para o site, o Maestro, o portal de parceiros, a recotação da Expedição e o frete do complemento. Fretes já gravados não mudam; ao clicar em **Atualizar fretes**, ou quando o peso ou o endereço muda, vale a conta nova. Se o pedido com SEDEX ou PAC escolhido passar de 30 kg, o frete fica **Desatualizado** até escolher outro.
- Desde 23/12/2026 o **SEDEX** é cotado direto nos Correios, no contrato da Ideal Birô para as três empresas. O preço e o prazo são os mesmos de antes, e a etiqueta continua saindo no contrato da empresa do pedido. Se os Correios informarem o preço e não o prazo, o card mostra "Sob consulta" no prazo.
- O botão **Atualizar fretes** fica apagado sem CEP válido de 8 dígitos, sem produto com peso ou sem endereço de entrega escolhido.
- A Azul Cargo não é cotada para entrega no Rio Grande do Sul.
- Desde 23/12/2026 a Azul Cargo é cotada pela loja que despacha os pedidos, a mesma da emissão da AWB. Antes a cotação usava outra base, e o **AZUL EXPRESSO** saía mais barato do que a Azul cobrava. Na cotação nova o **AZUL EXPRESSO** vem cerca de 10% mais caro, o **AZUL STANDARD** pode vir igual ou mais barato e o **ECOMM** não muda. Vale também para o site, o Maestro, o portal de parceiros, a recotação da Expedição e o frete do complemento. Fretes já gravados não mudam. Pedido com **AZUL EXPRESSO** cotado antes dessa data, se for recotado, pode vir mais caro do que o valor gravado.
- O peso vai para a Azul arredondado para cima, como ela cobra: quilo inteiro e, no **ECOMM** de até 1 kg, de 250 em 250 g. O card continua mostrando o peso real do pedido.
- Todos os serviços da Azul Cargo são cotados como **retirada na unidade da Azul** da cidade de entrega, não como entrega no endereço do cliente. Por isso não há taxa de entrega nos cards. O prazo maior do **AZUL STANDARD** (cerca de 5 dias úteis) é do próprio serviço e vale também na retirada.
- A Azul Cargo só é cotada onde o cliente consegue retirar (desde 02/11/2026). O sistema guarda a lista de unidades da Azul por cidade, extraída da própria Azul, e só oferece os serviços que as unidades da cidade de entrega atendem: cidade sem unidade da Azul não ganha card da Azul; cidade cujas unidades só atendem EXPRESSO e PREMIUM ganha só esses cards. Vale para a cotação do orçamento e do Maestro. Pontos de venda e unidades de transportadoras parceiras da Azul não contam como unidade, por enquanto. A recotação da Expedição e o frete do pedido complementar não aplicam essa verificação: recotam com o peso aferido na Expedição e seguem como antes. Se a lista estiver indisponível ou a cidade do endereço não estiver preenchida, a cotação sai como antes.
- A cotação automática da Azul Cargo traz um card por serviço habilitado no contrato: desde 27/10/2026, **ECOMM**, **AZUL STANDARD** e **AZUL EXPRESSO**. **AZUL PREMIUM** ainda não está habilitado no contrato com a Azul e não é cotado: entra pelo **Frete manual**. Quando a Azul liberar o PREMIUM, o card dele passa a aparecer sozinho, sem mudança no sistema. Quando a Azul não devolve nenhum serviço, simplesmente não aparece card da Azul. Desde 23/12/2026 o **ECOMM** só aparece para carga de até 30 kg, somando o pedido inteiro e arredondando para cima: 30 kg pode, 30,1 kg não. Acima disso, escolha **AZUL STANDARD** ou **AZUL EXPRESSO**, que não têm esse limite, ou outra transportadora. Antes o sistema dividia a carga em vários envios ECOMM. Frete **ECOMM** já gravado acima de 30 kg não muda, mas a Expedição não consegue emitir a AWB: recote e escolha outro serviço. O ECOMM e os demais serviços são cotados em paralelo: se uma das duas cotações falhar, os cards da outra aparecem normalmente.
- Proposta gravada com o frete "ECOMM" continua mostrando "ECOMM" no card, na coluna **Envio** e na Expedição.
- Depois do despacho, a Expedição mostra o nome da transportadora, e não mais o serviço.
- **Desde 20/12/2026 a margem e as fontes são de [Configurações → Fretes](configuracoes-fretes.md).** Os percentuais abaixo são os iniciais e podem ter mudado lá. A linha "Original: R$ ... (+N%)" mostra a margem aplicada naquele card. Cotação nova usa a margem da configuração. O pedido que já tem o mesmo serviço escolhido recota com a margem gravada na cotação dele. Serviço desligado na configuração não aparece na aba.
- O card da Azul Cargo mostra o peso em kg com a quantidade de volumes. Desde 28/10/2026 a margem de 15% sobre o valor da Azul vale só no **ECOMM**, e só esse card mostra a linha "Original: R$ ... (+15%)". **AZUL STANDARD**, **AZUL EXPRESSO** e **AZUL PREMIUM** vêm pelo valor da Azul, sem acréscimo e sem essa linha. Fretes já gravados não mudam: valem pelo valor que foi gravado.
- Desde 03/11/2026 o card **VEPPO** cobra 20% a mais sobre o valor que a VEPPO devolve, arredondado ao centavo (por exemplo, R$ 42,45 da VEPPO vira R$ 50,94). O card mostra a linha "Original: R$ ... (+20%)". O acréscimo vale para toda cotação nova da VEPPO: a da proposta, a do Maestro, a recotação da Expedição e o frete do complemento. Fretes da VEPPO já gravados não mudam e, ao reabrir a proposta, o card gravado aparece sem a linha "Original". Se a VEPPO devolver zero ou um valor inválido, o card não aparece.
- **Pedido que já tinha a VEPPO antes de 03/11/2026 segue sem os 20%.** Vale para a proposta criada antes das 09:38 de 03/11/2026 que tem a VEPPO como frete escolhido. Quando ela é cotada de novo, o card VEPPO vem pelo valor da VEPPO, sem acréscimo e sem a linha "Original". Isso vale na tela (Atualizar fretes, troca de item, peso ou endereço), na recotação da Expedição, no **Aplicar** e no frete do complemento desse pedido. Proposta nova, orçamento do Maestro e proposta antiga que ainda não tinha a VEPPO escolhida recebem os 20%. Se não for possível conferir a proposta, o card VEPPO não aparece.
- **CEP cotado diferente do CEP da entrega (desde 23/12/2026, casos 26918 e 26919).** O sistema guarda o CEP para o qual o frete foi cotado. Se a entrega está em outro CEP, a proposta mostra a faixa vermelha **Frete desatualizado** com os dois CEPs, não sai cobrança (nem pelo link do cliente) e o pedido não pode ser liberado para produção, mesmo que o frete novo fique mais barato. Clique em **Atualizar fretes**, escolha o frete e salve. Salvar sem recotar não destrava. Frete manual precisa ser lançado de novo para o CEP certo. Retirada, FOB, frete de valor zero e cotação antiga sem CEP gravado não entram. Depois da liberação a faixa não aparece por causa do CEP: quem recota é a Expedição, no despacho.
- Mudar o endereço de entrega para outro CEP, cidade ou UF desfaz o frete escolhido: é preciso escolher de novo. Trocar só o recebedor, ou outro endereço no mesmo CEP, mantém o frete. Mudar só o peso mantém a escolha quando a mesma opção volta na cotação nova.
- Se o frete escolhido não volta na cotação nova, ele fica preservado e a tela avisa **Cotação Defasada**. Quando a recotação foi por mudança de peso, o frete preservado continua com o peso e o valor antigos e fica marcado como **Desatualizado** (desde 19/12/2026, caso 26717): o card ganha a linha vermelha "Desatualizado: cotado para ...", a proposta mostra a faixa **Frete desatualizado** em todas as abas e o **Salvar alterações** grava a marca na cotação, com os pesos e a hora. Enquanto a marca estiver lá, não sai cobrança, nem pela aba **Pagamentos** nem pelo link de pagamento do cliente, e o pedido não pode ser liberado para produção. A marca só sai quando alguém escolhe um frete novo (outro card, ou o mesmo serviço trazido por **Atualizar fretes**) e salva. Escolher de novo o card marcado não tira a marca. Retirada, FOB e frete sem custo nunca ficam marcados.
- Ao reabrir uma proposta em CIF, a tela mostra o frete gravado e busca sozinha as outras opções, sem mudar o valor do escolhido.
- Se o peso da proposta mudar depois da cotação, não dá para gerar cobrança enquanto o frete não for refeito aqui. Frete de valor zero, retirada e FOB não bloqueiam.
- **Link de pagamento do cliente (área do cliente), desde 19/12/2026.** A página do link confere o frete do mesmo jeito que a aba **Pagamentos** (mesma regra, mesma tolerância de 1 g). Com o peso diferente do cotado, ou com o frete marcado como desatualizado, o cliente não gera PIX nem cartão e lê "O frete deste pedido precisa ser atualizado. Fale com o seu atendente."; a cobrança que já estava aberta também some da página. O vendedor recebe no chat do pedido uma mensagem do Sistema com os pesos, uma vez por situação. Depois de salvar o frete novo, o cliente paga pelo mesmo link.
- **Liberação para produção, desde 19/12/2026.** Com o peso dos itens acima do cotado (tolerância de 1 g) ou com o frete marcado como desatualizado, a liberação é recusada com "O frete foi cotado para X kg e o pedido tem Y kg. Atualize o frete antes de liberar." Não há confirmação para passar por cima. Vale para **Liberar e enviar**, **Liberar sem enviar** e para a liberação automática de prateleira, que deixa o pedido em REVISAO ATENDENTE e avisa no chat. Peso abaixo do cotado não trava a liberação (a cobrança continua conferindo). Retirada, FOB, frete sem custo e pedido complementar ficam fora.
- O despacho e a recotação da Expedição não mudaram: o peso aferido acima do cotado continua só avisando na Expedição.
- Depois da liberação, salvar a proposta sem mexer na modalidade, na transportadora ou no card não altera o frete gravado. É assim que o valor negociado e a recotação feita na Expedição não se perdem.
- Depois da liberação, a troca de frete é bloqueada em três casos, e a tela diz qual: quem está logado não tem a permissão de editar proposta paga; o pedido tem NF-e autorizada (cancele a nota antes); o pedido já foi despachado (volte um passo no painel da Expedição).
- A lista **Corrigir a transportadora (admin)** troca a transportadora mesmo com o pedido já despachado. Ela mexe só em quem transporta.
- O campo **Frete R$** não aceita valor em FOB nem em retirada, porque nessas modalidades o cliente não paga frete à empresa.
- O valor negociado é recusado em pedido entregue ("Pedido entregue não pode ser alterado…"; o caminho para alterar está na ficha da [Proposta](proposta.md)).
- O valor negociado é recusado quando o pedido tem NF-e autorizada (a mesma regra da troca de frete: cancele a nota antes; nota cancelada ou denegada não impede). Nesse caso o campo **Frete R$** fica desabilitado e a mensagem aparece abaixo dele. Também é recusado quando a proposta tem cobrança faturada a vencer com título no Contas a Receber ou junto de outras cobranças, ou quando quem grava não tem uma das duas permissões acima (nesses casos, abra a proposta, altere o frete e clique em **Salvar alterações**, com a permissão **Editar Proposta com Faturado a Vencer** ou **Editar Proposta Paga**), quando tem cobrança enviada ao cliente e ainda não paga (cancele a cobrança antes, na aba **Pagamentos**), quando é avulsa já paga, quando é pedido complementar, e quando o valor novo deixaria crédito a favor do cliente em proposta que não estava integralmente paga (o destino do crédito se decide editando a proposta e clicando em **Salvar alterações**, com a permissão **Editar Proposta Paga**).
- O card escolhido vincula a transportadora ao pedido no **Salvar alterações** (na fase de orçamento, ou depois dela quando o frete é trocado), tenha ele sido escolhido com o clique em **Escolher**, pela cotação automática, por **Atualizar fretes** ou pelo Maestro (desde 09/11/2026; antes, só o clique vinculava). Vale em CIF e em proposta sem modalidade, para os cards de Correios, Azul, Motoboy, VEPPO e São Miguel. Em FOB vale a **Transportadora definida \***; card que não é de parceira (frete manual) mantém a transportadora que já estava, menos os Correios: frete manual com os Correios que sobraram de um SEDEX anterior grava sem transportadora (11/11/2026).
- O card padrão do SEDEX ("Correios SEDEX", serviço "Entrega Expressa", R$ 80,00) e o do PAC ("Entrega Econômica"), que aparecem quando a proposta não tem cotação e pesa até 30 kg, voltam como Correios quando a proposta é reaberta (11/11/2026). Antes voltavam como "Entrega Expressa", com cara de frete manual, e o **Salvar alterações** seguinte gravava esse nome no frete do pedido (caso 25052).
- Na nota fiscal, os Correios entram pelo card escolhido: com card escolhido, só é Correios se o card for dos Correios; a categoria de transporte gravada vale só quando não há card (11/11/2026).
- O cadastro dos Correios vinculado é o da **Superintendência Estadual RS** (desde 08/10/2026; o anterior era o da sede em Brasília). É esse cadastro que vai para a nota fiscal como transportador, também nos pedidos antigos com o cadastro de Brasília: a nota troca sozinha (09/11/2026). Os dois seguem valendo como Correios na Expedição e na prepostagem.
- **Corrigir a transportadora (admin)** com o cadastro de Brasília grava o da Superintendência Estadual RS.
- Na tela, os dois cadastros dos Correios aparecem como **Correios** nas listas **Transportadora** (do formulário **Frete manual**), **Transportadora definida *** e **Corrigir a transportadora (admin)**, e não como "SUPERINTENDENCIA ESTADUAL RS" ou "EMPRESA BRASILEIRA DE CORREIOS E TELEGRAFOS". Na nota fiscal fica o nome do cadastro. As outras transportadoras aparecem pela fantasia (ou pelo nome, sem fantasia).
- Endereço com a rua gravada como "[object Object]" aparece como **Rua com erro no cadastro (corrija pelo lápis)**, e o lápis abre a edição com a rua em branco para ser digitada (11/11/2026).
- Em pedido complementar, a modalidade e a transportadora vêm do pedido principal e ficam travadas. Não há cards nem **Atualizar fretes**.
- **Reenvio não muda o frete da venda (18/11/2026; tela de 19/11/2026).** O reenvio de pedido devolvido (janela **Reenviar** da Expedição) não troca o frete da proposta, o total nem a nota: esse frete continua sendo o da venda. Na tela, o card dele perde o **Escolhido** e vira **Envio original** (com "(devolvido)" quando o motivo do reenvio fala em devolução); o envio do último reenvio aparece no destaque **Envio atual** no alto da aba e, se o card daquela opção está na lista, ele ganha o selo **Envio atual**. A cobrança do reenvio fica na aba **Pagamentos**.
- **Sem Escolher com NF autorizada ou reenvio (19/11/2026).** Nesses pedidos os cards não têm o botão **Escolher**: no lugar, a frase "O frete da venda está na nota fiscal e não muda." (e, com reenvio, "O envio atual é o do reenvio."). Antes o botão aparecia e só dava "Troca de frete bloqueada". Pedido sem reenvio e sem NF fica como sempre.
- Pedido complementar fora de CIF não cobra frete: a tela mostra "... herdado do pedido #... — sem frete a cobrar neste pedido."
- O frete complementar é só a diferença entre a cotação do peso somado e o frete que o pedido principal já cobra. Se o somado sair mais barato, este pedido cobra R$ 0,00 e nada é creditado. O pedido principal não é alterado.
- O frete complementar só pode ser aplicado com o pedido complementar em NOVO ou AGUARDANDO, com o pedido principal entre LIBERADO e EXPEDICAO e ainda sem despacho, e com os dois pedidos no mesmo endereço de entrega.
- Não dá para gerar cobrança de um pedido complementar em CIF antes de aplicar o frete complementar. O complementar em RETIRA ou FOB herda a modalidade do pedido principal e não tem frete a aplicar: a cobrança sai sem cotar nada (a aba **Fretes** mostra "Herdado do pedido #...: RETIRA" ou "FOB").
- Clicar em **Aplicar** de novo no frete complementar não duplica: a segunda tentativa devolve o frete que já está aplicado.

## O que não confundir

- **Frete da proposta** e **frete do reenvio**: o da proposta é o do primeiro envio e é o da nota; o do reenvio aparece no destaque **Envio atual** e é cobrado à parte, na aba **Pagamentos**.
- **Escolhido** e **Envio atual**: **Escolhido** é o frete da proposta em pedido sem reenvio; em pedido reenviado esse mesmo card vira **Envio original**, e **Envio atual** é o do reenvio, que é o que sai de novo.
- **Modalidade** e **transportadora**: a modalidade diz quem paga o transporte; a transportadora diz quem leva. SEDEX, por exemplo, pode levar tanto em CIF quanto em FOB.
- **Retira no balcão** e **FOB — por conta do cliente**: nas duas a proposta sai sem frete, mas em retirada o cliente busca e não há transportadora; em FOB há uma transportadora (ou motoboy) do cliente, obrigatória.
- Botão **Motoboy** (FOB) e card **ENTREGA MOTOBOY** (CIF): o botão só informa que um motoboy do cliente leva, sem valor; o card é uma opção cotada que a empresa contrata e cobra.
- **Valor cobrado (R$)** e campo **Frete R$**: o primeiro vale na fase de orçamento e grava com o **Salvar alterações**; o segundo é o valor negociado, só para administrador da Expedição, depois da liberação, e grava na hora.
- Valor do card e **Valor cobrado (R$)**: o card nasce com o valor cotado pelo parceiro; o valor cobrado só substitui o cotado no motoboy interno e em cliente com **Pode editar valor do frete**.
- **Card automático** e **frete manual**: o card vem da cotação do parceiro e traz transportadora, serviço, valor e peso; o frete manual é o que o vendedor cotou por fora, lançado pelo formulário com contato e número da cotação, e aparece com a etiqueta **MANUAL**.
- **Peso considerado** e **peso atual**: o considerado é o que a transportadora cotou no frete manual; o atual é a soma dos itens do pedido agora. Atual acima do considerado trava cobrança e liberação.
- **Transportadora definida \*** (FOB), **Transportadora** (formulário **Frete manual**, CIF) e **Corrigir a transportadora (admin)**: as duas primeiras gravam com o **Salvar alterações**; a terceira grava sozinha e só existe depois da liberação.
- **Cotação desatualizada**, **Cotação Defasada**, **Frete desatualizado** e **O frete precisa ser atualizado**: o primeiro avisa que o CEP ou o peso mudaram e a cotação precisa ser refeita; o segundo avisa que o frete escolhido não voltou na cotação nova; o terceiro (faixa vermelha) diz que o frete escolhido ficou com o peso antigo ou foi cotado para outro CEP, e trava cobrança e liberação até escolher um frete novo; o quarto é o bloqueio ao gerar cobrança com peso diferente do cotado.
- Transportadora e serviço (CIF): a transportadora é quem leva (a Azul, cadastro 70362, AZUL LINHAS AEREAS BRASILEIRAS S.A.); o serviço é o que foi contratado com ela (AZUL ECOMM, AZUL STANDARD, AZUL EXPRESSO ou AZUL PREMIUM). O nome que segue para a lista de Pedidos e para a Expedição é o do serviço.
- **Atualizar fretes** e **Cotar frete complementar**: o primeiro cota o frete inteiro de uma proposta comum em CIF; o segundo cota só a diferença de um pedido complementar.
- O aviso **Cotação desatualizada** manda clicar em "Atualizar frete", no singular; o botão na tela se chama **Atualizar fretes**.
- Recotação de frete no despacho: é feita na Expedição, no despacho do pedido, e não nesta aba.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "O valor cobrado de um frete calculado é o valor do card. Para mudar, escolha outro card ou use "Atualizar fretes"." (ou o mesmo aviso sobre a transportadora) | O frete escolhido é um card calculado, e o valor ou a transportadora divergem do card. | Escolha outro card, use **Atualizar fretes**, ou lance um **Frete manual**. |
| "Informe com quem você falou na transportadora." | Formulário **Frete manual** sem **Com quem falou na transportadora \***. Aparece também ao salvar, como "Frete manual: ...". | Escreva o nome do contato e clique em **Usar este frete**. |
| "Informe o número da cotação. Se a transportadora não deu número, marque "Sem número" e escreva o motivo." | Formulário **Frete manual** sem número da cotação e sem **Sem número** marcado. | Escreva o número ou marque **Sem número (a transportadora não deu número)**. |
| "Escreva por que a cotação não tem número." | **Sem número** marcado e o motivo em branco. | Escreva o motivo em **Por que a cotação não tem número? \***. |
| "Escolha a transportadora do cadastro.", "Informe o serviço ou a descrição do frete.", "Informe o valor cobrado (pode ser R$ 0,00).", "Informe o prazo." ou "Informe o peso considerado na cotação, em gramas, maior que zero." | Campo obrigatório do formulário **Frete manual** em branco. | Preencha o campo. O frete CIF a R$ 0,00 continua recusado no **Salvar alterações**, fora dos clientes com **Pode editar valor do frete**. |
| "Não foi possível gravar o frete manual: ..." | O banco recusou o lançamento no **Salvar alterações**. A proposta não é gravada e o frete anterior continua. | Confira o formulário, salve de novo e, se continuar, avise o suporte com a mensagem. |
| "CEP não encontrado" — "Selecione um endereço de entrega válido com CEP para cotar." | A proposta está sem endereço de entrega, ou o endereço está sem CEP. | Escolha o endereço na aba **Geral** e volte para cotar. No orçamento rápido, preencha o CEP de entrega. |
| "Peso inválido" — "Adicione pelo menos um produto com peso maior que zero para cotar." | A proposta não tem produto com peso. | Inclua os produtos na aba **Orçamento**. |
| "Falha na cotação de todos os fretes" | Nenhum parceiro respondeu à cotação. | Tente **Atualizar fretes** de novo em instantes. |
| "Cotação parcial realizada" — "Alguns serviços falharam: ..." ou "Não cotaram: ..." | Um ou mais parceiros não responderam ou responderam sem valor; os outros vieram. | Escolha entre as opções que vieram, ou atualize de novo. |
| "Frete CIF não pode ser R$ 0,00. Cote ou informe o valor do frete." | O pedido está em CIF com frete zero: motoboy com valor 0, card sem valor ou cópia que trouxe frete zero. Aparece no **Salvar alterações** e ao gerar a primeira cobrança. | Clique em **Atualizar fretes** e escolha um card com valor, ou digite o valor do motoboy. Se o cliente vai buscar ou contratou o transporte, marque **Retirada** ou **FOB**. |
| "Transportadora que não cotou" — "Correios (SEDEX/PAC): respondeu sem valor" (ou "não respondeu", "não cotou", "PAC sem valor", "falha na cotação") | O parceiro falhou ou voltou sem valor, e a opção dele não virou card de R$ 0,00. Era assim que o 25058 ficou com SEDEX a R$ 0,00. Se o frete escolhido antes era desse parceiro, ele fica preservado com o valor anterior e aparece **Cotação Defasada**. | Clique em **Atualizar fretes** em instantes. Se continuar, escolha outra opção ou avise o suporte. |
| "Nenhum frete cotado para esta proposta." | Em CIF, ainda não há cotação. | Confira endereço e produtos e clique em **Atualizar fretes**. |
| "Frete não selecionado" — "Selecione ou informe o frete antes de salvar o orçamento." | Em CIF, nenhum card está como **Escolhido**. | Clique em **Escolher** em um card ou lance um **Frete manual**. |
| "Transportadora obrigatória em FOB" — "Escolha a transportadora que vai retirar, ou marque Motoboy, antes de salvar o orçamento." | FOB sem transportadora e sem **Motoboy**. | Preencha **Transportadora definida \*** ou clique em **Motoboy**. |
| "Frete obrigatório" ou "Transportadora obrigatória" | Proposta avulsa sem o valor do frete ou sem o nome do serviço. | Preencha **Valor do frete (R$) \*** e **Serviço / Transportadora \***. |
| "Modalidade ainda não gravada: salve o orçamento para ela valer na OS e na Expedição." | A modalidade ou a transportadora foi trocada e ainda não foi salva. | Clique em **Salvar alterações**. |
| "Cotação desatualizada" | O CEP, o peso ou os volumes mudaram depois da última cotação. | Clique em **Atualizar fretes**. |
| "Cotação Defasada" — "Frete escolhido anteriormente não retornou na nova cotação. Revise antes de salvar." | A opção escolhida não veio na cotação nova. | Escolha outra opção ou confirme que o frete preservado ainda vale. |
| "Troca de frete bloqueada" — "Voce nao tem permissao para corrigir o frete de um pedido ja liberado." | Pedido já liberado e o seu perfil não tem a permissão de editar proposta paga. | Peça a troca a quem tem a permissão. |
| "Troca de frete bloqueada" — "Pedido #... tem a NF-e ... autorizada. ... Cancele a nota antes de corrigir o frete." | A nota já foi transmitida com o valor atual. | Cancele a nota em Notas fiscais e refaça a troca. |
| "Troca de frete bloqueada" — "Pedido #... ja foi despachado. Para corrigir o frete, volte um passo pelo menu Acoes do painel da Expedicao e tente de novo." | O despacho já foi confirmado. | Volte um passo na Expedição. Para trocar só a transportadora, o administrador usa **Corrigir a transportadora (admin)**. |
| "O frete precisa ser atualizado" (ao gerar cobrança) | O peso da proposta mudou depois da cotação, o frete está marcado como desatualizado, ou o pedido complementar em CIF está sem o frete complementar aplicado. | Clique em **Recalcular frete**, escolha um frete novo nesta aba, salve e gere a cobrança de novo. |
| Faixa vermelha **Frete desatualizado** — "O frete escolhido (...) foi cotado para o CEP ... e a entrega é no CEP ..." | O endereço de entrega mudou depois da cotação. | Clique em **Atualizar fretes**, escolha o frete e clique em **Salvar alterações**. |
| Faixa vermelha **Frete desatualizado** — "O frete escolhido (...) foi cotado para ... e o pedido tem ..." | O peso mudou e a recotação não trouxe o serviço escolhido de volta, ou o frete ainda não foi refeito para o peso atual. | Clique em **Ir para Fretes**, escolha um frete (ou **Atualizar fretes**) e clique em **Salvar alterações**. |
| "O frete foi cotado para X kg e o pedido tem Y kg. Atualize o frete antes de liberar." ou "O frete deste pedido está desatualizado. Atualize o frete antes de liberar." (ao liberar para produção) | O pedido ficou mais pesado que o frete cotado, ou o frete está marcado como desatualizado. | Escolha um frete novo nesta aba e salve. Se a cobrança já foi paga com o frete antigo, a diferença é tratada com o financeiro antes de liberar. |
| "O frete deste pedido precisa ser atualizado. Fale com o seu atendente." (no link de pagamento do cliente) | Mesmo motivo da linha acima, visto pelo cliente. O vendedor recebe a mensagem no chat do pedido. | Refaça o frete e salve; o cliente paga pelo mesmo link. |
| "Frete não gravado" | O valor negociado foi recusado; a descrição diz o motivo (NF-e autorizada, faturado a vencer, cobrança enviada e não paga, modalidade sem frete, entre outros). | Siga a orientação da mensagem. Nada foi alterado. |
| "Frete gravado, mas com pendência" | O valor foi gravado, mas a diferença financeira não foi tratada. | Avise o financeiro e confira a aba **Pagamentos**. |
| "O preço mudou desde a consulta: R$ ... agora, R$ ... na sua tela. Cote de novo para confirmar." | O frete complementar mudou de preço entre a cotação e o **Aplicar**. | Clique em **Cotar frete complementar** de novo e aplique. |
| "A opção escolhida não apareceu na cotação de agora — cote e escolha de novo." | A opção não veio na recotação feita ao aplicar. Até 08/10/2026 isso acontecia sempre com Motoboy, Transportadora São Miguel e VEPPO, por causa do identificador que mudava a cada cotação (corrigido no commit `2387164`). Agora só acontece quando a opção de fato sumiu, ou quando a página ficou aberta desde antes da correção. | Recarregue a página, clique em **Cotar frete complementar** e aplique de novo. |
| "Nenhuma transportadora devolveu cotação agora — tente de novo em instantes." | A cotação complementar voltou sem opções. | Tente de novo em instantes. |
| "O frete complementar só entra em NOVO ou AGUARDANDO; o pedido #... está em ..." | O pedido complementar já avançou de status. | O frete complementar não pode mais ser aplicado nesse status. |
| "O pedido #... já tem despacho registrado" | O pedido principal já saiu. | Não há mais frete somado a cotar; o pedido complementar precisa de frete próprio. |
| "Frete complementar invalidado" | O pedido foi desvinculado do principal. | Refaça o frete do pedido antes de gerar a cobrança. |

## Veja também

- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Geral](proposta-geral.md)
- [Proposta: aba Produtos](proposta-produtos.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: aba Pedido (Boletim Técnico & Lotes)](proposta-pedido.md)
- [Expedição](expedicao.md)
- [Notas fiscais](notas-fiscais.md)
- [Relatório: Fretes manuais](relatorio-fretes-manuais.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/orcamentos/OrcamentoFormPage.tsx`
- `src/features/orcamentos/components/CartaoEndereco.tsx`
- `src/features/orcamentos/lib/campos-do-endereco.ts`
- `src/features/orcamentos/lib/boxes-da-lateral.ts`
- `src/features/orcamentos/lib/modalidade-frete.ts`
- `src/features/orcamentos/lib/categoria-frete.ts`
- `src/features/orcamentos/lib/servicos-transportadora.ts`
- `src/features/orcamentos/components/FreteComplementarCard.tsx`
- `src/features/orcamentos/components/AcompanharPedidoCard.tsx`
- `src/features/orcamentos/lib/acompanhar-pedido.ts`
- `src/app/api/orcamentos/acompanhar/route.ts`
- `src/features/orcamentos/services/frete.service.ts`
- `src/features/orcamentos/services/frete-veppo.server.ts`
- `src/features/orcamentos/services/cotacao-azul.server.ts`
- `src/app/api/frete/azul/route.ts`
- `src/features/orcamentos/services/cotacao-sedex.server.ts`
- `src/app/api/frete/sedex/route.ts`
- `src/features/orcamentos/lib/cotacao-veppo.ts`
- `src/features/orcamentos/lib/origem-frete.ts`
- `src/features/orcamentos/services/frete-desatualizado.ts`
- `src/app/api/propostas/frete-status/route.ts`
- `src/features/orcamentos/services/situacao-frete-pedido.ts`
- `src/features/area-cliente/services/area-cliente.server.ts`
- `src/features/cobrancas/services/conferencia-nucleo.server.ts`
- `supabase/migrations/20261219b_cotacao_frete_desatualizado.sql`
- `src/features/orcamentos/components/FreteManualModal.tsx`
- `src/features/orcamentos/lib/frete-manual.ts`
- `src/features/orcamentos/lib/frete-do-texto.ts`
- `src/features/orcamentos/lib/rota-frete-manual.server.ts`
- `src/app/api/fretes-manuais/`
- `supabase/migrations/20261220a_fretes_manuais.sql`
- `src/features/orcamentos/services/valor-frete-negociado.ts`
- `src/lib/auth/permissao-editar-paga.ts`
- `src/features/orcamentos/services/orcamentos.service.ts`
- `src/features/expedicao/services/corrigir-frete-simulacao.ts`
- `src/features/expedicao/types.ts`
- `src/app/api/propostas/valor-frete/route.ts`
- `src/app/api/propostas/transportadora/route.ts`
- `src/app/api/orcamentos/complementar/cotar-frete/route.ts`
- `src/app/api/orcamentos/complementar/aplicar-frete/route.ts`
- `src/features/orcamentos/lib/transportadoras-parceiras.ts`
- `src/features/orcamentos/lib/cotacao-sem-valor.ts`
- `src/features/orcamentos/lib/cotacao-sedex.ts`
- `src/features/orcamentos/lib/cotacao-azul.ts`
- `src/features/orcamentos/lib/frete-cif-zero.ts`
- `supabase/migrations/20261116_pagamentos_v2_frete_cif_zero.sql`
- `src/features/orcamentos/components/ReenviosDoFreteCard.tsx`
- `src/features/orcamentos/hooks/useReenviosDoPedido.ts`
- `src/features/orcamentos/components/TrocarAbonandoPanel.tsx`
- `src/features/expedicao/lib/abono-frete.ts`
- `supabase/migrations/20261126_frete_trocar_abonando.sql`
- `supabase/migrations/20261126b_frete_trocar_cobrando.sql`

> **Mudança desta revisão:** 19/12/2026 — frete **Desatualizado** (caso 26717: cotado para 366,7 g, pedido de 19,7 kg, PIX gerado pelo cliente e pedido liberado com o frete antigo). O frete preservado com o peso antigo fica marcado, aparece em vermelho na proposta e trava a cobrança (aba Pagamentos e link do cliente) e a liberação para produção até escolher um frete novo. O link do cliente passa a conferir o frete como a aba Pagamentos e avisa o vendedor no chat. A liberação para produção recusa peso acima do cotado. Despacho e recotação da Expedição sem mudança.

> **Revisão anterior:** 19/11/2026 — pedido reenviado (caso #24552): o card do frete da venda deixa de dizer **Escolhido** e vira **Envio original** ("(devolvido)" quando o motivo diz), o envio do último reenvio aparece no destaque **Envio atual** no alto da aba (que substitui o quadro **Pedido reenviado**) e o card dessa opção ganha o selo **Envio atual**. Com NF autorizada ou reenvio, os cards não têm **Escolher**; a frase "O frete da venda está na nota fiscal e não muda." fica no lugar. O frete da proposta, o total e a nota não mudam.

> **Revisão anterior:** 18/11/2026 — quadro **Pedido reenviado**, só leitura: em pedido devolvido e reenviado pela Expedição, uma linha por reenvio com a transportadora, o frete e a cobrança (modo e valor), para não parecer que o pedido segue no envio original. A aba continua com o frete do primeiro envio e travada para troca.

> **Revisão anterior:** 16/11/2026 — frete CIF não pode ficar em R$ 0,00: o **Salvar alterações** e a primeira cobrança do pedido recusam, com as exceções da regra (retirada, FOB, avulsa, complementar, pedido sem produto e cliente com **Pode editar valor do frete**).

> **Mudanças de 08/10/2026:**
>
> - o identificador das opções de Motoboy, Transportadora São Miguel e VEPPO deixou de mudar a cada cotação, e por isso o frete complementar desses transportes volta a ser aplicado (commit `2387164`);
> - o pedido novo com frete dos Correios passa a apontar para o cadastro da Superintendência Estadual RS dos Correios, e a transportadora aparece como **Correios** em vez da fantasia do cadastro;
> - a ação **Criar pedido complementar** passou a se chamar **Criar Complemento** (commit `dd9a110`), só no nome.
>
> - nova seção **Acompanhar Pedido** na aba Fretes: pedidos do mesmo cliente ou pagador que só saem da Expedição juntos.
>
> - **09/10/2026:** o Acompanhar Pedido vale para qualquer pedido em aberto, inclusive em NOVO e AGUARDANDO (antes só de APROVADO até EXPEDICAO); a busca por número procura entre todos os pedidos elegíveis; a mensagem de só leitura diz o motivo real.
>
> - **09/10/2026 (adendo):** o grupo Acompanhar deixa de ter limite de 10 pedidos (limite de segurança de 50, com aviso acima de 10); pedido com status vazio fica só para leitura.
>
> - **09/11/2026:** o **Salvar alterações** grava a transportadora do card escolhido mesmo sem o clique em **Escolher** (cotação automática, **Atualizar fretes**, Maestro). Na nota fiscal os Correios são sempre o cadastro de Porto Alegre, também em pedido antigo com o de Brasília.
>
> - **11/11/2026:** pedido complementar em RETIRA ou FOB deixa de ficar preso no frete ao gerar a cobrança: ele herda a modalidade e não tem frete complementar a aplicar. Em CIF nada mudou (caso 25107).
>
> - **28/10/2026:** o card **MANUAL / TRANSP.** ganhou o botão **Remover**, na fase de orçamento sem pagamento.
>
> - **27/10/2026 (cliente, adendo):** para cliente com **Pode editar valor do frete**, o valor digitado não é mais descartado por **Atualizar fretes**, troca de card ou de transportadora, nem troca de endereço.
>
> - **27/10/2026 (cliente):** checkbox **Pode editar valor do frete** no cadastro do cliente libera o valor digitado, R$ 0,00 incluído, em qualquer card dos pedidos dele.
>
> - **27/10/2026 (adendo):** o valor digitado no **MOTOBOY INTERNO** sobrevive a salvar, reabrir e mudar item ou peso; **Atualizar fretes**, troca de card ou de transportadora o descartam.
>
> - **27/10/2026:** com o **MOTOBOY INTERNO** escolhido, o **Valor cobrado (R$)** do card de motoboy fica editável para todos e o **Salvar alterações** grava o valor digitado. As outras transportadoras seguem travadas no valor do card.
>
> - **22/10/2026:** com um card calculado escolhido, a lista **Transportadora** voltou a abrir: desde 21/10 ela ficava travada e não dava para lançar frete manual em CIF.
>
> - **13/10/2026:** o peso de um item com variação deixou de ser contado em dobro ao reabrir a proposta (o frete saía cotado com peso maior), e o frete é recotado ao mexer num item quando o peso difere do da cotação gravada.
