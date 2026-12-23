# Proposta: aba Pagamentos

> **Última revisão:** 23/12/2026 (frete cotado para um CEP diferente do CEP da entrega também trava o **Gerar cobrança** e o link da área do cliente; casos 26918 e 26919). 19/12/2026 (o link da área do cliente confere o frete como esta aba: com o peso diferente do cotado ou o frete marcado como desatualizado, o cliente não paga e lê "O frete deste pedido precisa ser atualizado. Fale com o seu atendente.", e o vendedor recebe a mensagem no chat do pedido; o aviso **O frete precisa ser atualizado** também aparece com o frete marcado como desatualizado; caso 26717). 16/12/2026 (cobrança faturada em aberto pode ser trocada por E-Crédito ou E-Permuta pelo **Trocar forma de recebimento**, no detalhe da cobrança na Conferência, mantendo a nota; caso 26187). 09/12/2026 (o **Utilizado** do crédito passa a ser só o faturamento em aberto: faturamento pago sai e o limite volta; a janela de faturado não mostra mais o limite inteiro como utilizado enquanto as cobranças carregam; caso Zaffari). 04/12/2026 (a janela **Confirmar Liberação Operacional** lista todas as partes de um pagamento composto; caso 26304; antes, no mesmo dia: a marca **Pedido do sistema antigo** é gravada no pedido junto com a cobrança, também no uso de crédito, no combinado e no faturado com entrada; desmarcar a caixa não tira a marca de um pedido já marcado; caso 26144). 02/12/2026 (o aviso **Não é possível confirmar esta cobrança** diz qual cobrança do pedido conferir primeiro quando, com ela conferida, a soma fecha; caso 25427-J). 26/11/2026 (quadro **Diferença de frete da troca de transportadora**: a cobrança à parte da troca cobrando, com PIX, boleto ou cartão, cobrar de novo e abono; fora do saldo, do total e da venda; o **Trocar forma de pagamento** recusa essa cobrança e a do frete do reenvio). 23/11/2026 (**Trocar forma de pagamento** aceita também boleto à vista não pago, de título único, emitido no C6; caso 25255). 23/11/2026 (pedido ENTREGUE sem nota, sem título e sem valor recebido pode ter o valor ajustado pela edição do pedido pago, com motivo; caso 24830). 23/11/2026 (pagamento combinado com o restante em **Cartão de Crédito** só pede a permissão de usar crédito, como o PIX; caso 25648). 23/11/2026 (cartão C6 nas três empresas: o celular mandado ao banco é o da conversa principal do pedido, depois o do cadastro; sem celular, a página do cartão e a área do cliente avisam o cliente com uma frase simples). 20/11/2026 (boleto novo da Ideal Birô, à vista e faturado, sai pelo C6; o gerado antes no Banco Inter segue no Inter até o fim; a combinada da Birô aceita boleto). 19/11/2026 (boleto à vista do C6 da Ideal Gráfica e da E3 Brindes só é cancelado com a confirmação do banco, como já era na Ideal Birô; a recusa mostra o motivo do banco). 19/11/2026 (depois de pagar o cartão, o cliente volta para a página da própria cobrança nas três empresas). 19/11/2026 (cartão de crédito C6 para a Ideal Birô, com as parcelas da Ideal; Asaas só da Ideal Gráfica). 19/11/2026 (PIX novo da Ideal Birô sai pelo C6 e o código vem na hora; PIX da Birô gerado antes pelo Banco Inter segue no Inter até ser pago ou cancelado). 18/11/2026 (quadro do frete do reenvio diz o modo — **Diferença de frete do reenvio**, **Frete do reenvio (valor cheio)** ou **Reenvio sem cobrança** —, o PIX sai pelo valor a cobrar e o administrador troca o modo). 18/11/2026 (quadro **Diferença de frete do reenvio**: PIX da diferença ou abono). 17/11/2026 (Trocar forma de pagamento para Chave Pix; e2eId e comprovante opcionais). 16/11/2026 (número de fora do Brasil nunca vai no PIX nem no boleto à vista). 14/11/2026 (e-mail do boleto à vista pelo cadastro do pagador; telefone do PIX e do boleto pela conversa principal do ChatGuru, com o 9 no celular). 13/11/2026 (Registrar devolução e cancelar pedido)
> **Caminho no menu:** Pedidos → abrir um pedido → aba Pagamentos
> **Endereço:** `/orcamentos/<número>/editar?tab=pagamentos`

## Para que serve

É onde a cobrança da proposta nasce e é acompanhada: você gera PIX, boleto, cartão, faturado ou usa o crédito do cliente, envia o link ou o código ao cliente e vê o que já foi pago. Também é aqui que se resolve o saldo que sobra quando a proposta muda de valor depois de paga, e que se cancela uma cobrança errada para gerar outra.

## Quem acessa

- Quem abre a proposta vê a aba e pode gerar cobrança. A proposta precisa estar salva e ter cliente cadastrado.
- A forma **E-Crédito** só aparece para administrador ou perfil com a permissão **Usar Crédito Acumulado**, e só quando o cliente tem saldo. No pagamento combinado (crédito mais outra forma), com o restante em **PIX** ou **Cartão de Crédito** basta a permissão de usar crédito (o cartão desde 23/11/2026: o vendedor faz E-Crédito + cartão, como já fazia o cartão sozinho); com o restante em **Boleto** ou **E-Faturado**, exige também a permissão **Emitir Boleto**.
- **Registrar devolução e cancelar pedido** aparece só para super administrador, e o servidor confere de novo.
- O botão **Excluir** (cancelar cobrança) fica apagado para quem não é administrador e não tem a permissão **Cancelar / Estornar Cobranças** nem **Cancelar Cobrança Não Paga**. Com a segunda, só dá para cancelar cobrança emitida e ainda não paga, de proposta que o usuário enxerga, e que não esteja ligada à Conta Corrente.
- **Abonar diferença** só aparece para administrador e super administrador.
- **Analisar condição** (aprovar, alterar ou reprovar o faturamento) aparece para administrador ou perfil com a permissão **Liberar OS / Confirmar**.
- **Confirmar Conferência** e **Voltar para lista principal** aparecem para administrador ou perfil com a permissão **Confirmar Pagamento**.
- Cobrança já paga não é cancelada pela tela. Para quem não é super administrador, o botão **Cancelar cobrança** do detalhe fica apagado, com a dica "Cobrança já paga: cancelamento restrito a super administradores." Para o super administrador a janela abre, mas responde **Não é possível cancelar agora**: o caso é tratado como devolução.
- Alterar uma proposta que já tem pagamento exige a permissão **Editar Proposta Paga**. No aviso de diferença financeira, **Devolver ao cliente** exige **Solicitar Devolução**, **Bonificar** exige **Bonificar Comercial** e **Registrar como débito futuro** exige **Registrar Débito Futuro**.

## Botões e ações da tela

Nomes exatamente como aparecem na tela, inclusive maiúsculas, acentos e erros de grafia.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Pagamentos** | Barra de abas da proposta | Abre esta aba. Com alteração não salva, pede para salvar antes. |
| **Salvar e continuar** | Aviso **Salvar alterações**, ao clicar na aba | Salva a proposta e abre a aba Pagamentos. |
| **Salvar proposta agora** | Aba Pagamentos de proposta ainda não salva | Salva a proposta para liberar a geração de cobrança. |
| **Gerar cobrança** | Painel **Cobranças já geradas**, ao lado de **Saldo restante a cobrar** | Salva a proposta e abre a janela **Criar cobrança**. Só aparece quando há saldo a cobrar. |
| **Abonar diferença (R$ ...)** | Ao lado de **Gerar cobrança** | Registra um desconto no valor exato do saldo pendente de proposta já paga. |
| **Gerar PIX da diferença (R$ ...)** / **Gerar PIX do frete do reenvio (R$ ...)** | Quadro do frete do reenvio, no alto da aba, quando um reenvio de pedido devolvido tem valor a cobrar | Cria a cobrança PIX pelo valor a cobrar do reenvio (a diferença ou o frete cheio, conforme o modo) e gera o QR. Só para quem cria cobrança. |
| **Abonar** / **Confirmar abono de R$ ...** | Mesmo quadro, só para administrador | Abona o valor a cobrar do reenvio, com motivo, que vai para o chat do pedido. |
| **Trocar modo de cobrança** → **Trocar para ...** | Mesmo quadro, só para administrador, enquanto não há PIX do reenvio nem abono | Troca o modo (diferença, frete cheio ou sem cobrança), com motivo, que vai para o chat do pedido. |
| **Gerar o QR do PIX** / **Gerar o boleto** / **Gerar o link do cartão** | Quadro **Diferença de frete da troca de transportadora**, no alto da aba, quando a transportadora foi trocada cobrando a diferença | Emite a cobrança da diferença, já criada na troca, pela forma escolhida. Só para quem cria cobrança. |
| **Cobrar R$ ...** | Mesmo quadro, quando a cobrança da diferença foi cancelada | Cria a próxima cobrança da diferença pela forma escolhida (PIX, Boleto ou Cartão) e a emite. |
| **Abonar** / **Confirmar abono de R$ ...** (troca) | Mesmo quadro, só para administrador, sem cobrança viva | Abona a diferença de frete da troca, com motivo, que vai para o chat do pedido, e libera o despacho. |
| **Gerar o QR do PIX** | Mesmo quadro, quando o PIX da diferença foi criado sem o QR | Tenta gerar o QR de novo para a mesma cobrança. |
| **Recarregar cobranças** | Aviso "Não foi possível carregar as cobranças desta proposta." | Lê de novo as cobranças da proposta. |
| **Demorando? Tentar novamente** | Enquanto as cobranças carregam | Lê de novo as cobranças da proposta. |
| **Baixar boleto** (ou **Indisponível**) | Linha de cobrança de boleto | Baixa o PDF do boleto com o nome "<n° do pedido> - <cliente>.pdf" (no parcelado, "<cobrança> P<n> de <total> - <cliente>.pdf"), pronto para mandar ao cliente. Se o PDF ainda não existe, abre o link do boleto em outra aba, como antes. |
| **Pix Copia e cola** | Linha de cobrança PIX | Copia o código PIX. |
| Selo **PIX em preparação no banco** | Linha de cobrança PIX da Ideal Birô gerada pelo Banco Inter (antes de 19/11/2026) | Aparece no lugar de **Pix Copia e cola** enquanto o Banco Inter não termina de emitir a cobrança. O PIX novo da Birô sai pelo C6 e não passa por esse estado. O código PIX aparece sozinho quando o banco conclui (a tela confere a cada 15 segundos). O link da cobrança continua copiável. |
| **Abrir checkout** (no celular: **Abrir checkout cartão** ou **Escolher parcelas**) | Linha de cobrança de cartão | Abre a página de pagamento do cartão. |
| **Copiar** | Linha de cobrança com link | Copia o link, o código PIX ou a linha digitável da cobrança. |
| **Ver cobrança** (no celular: **Ver**) | Linha de cobrança | Abre o detalhe da cobrança dentro da aba. |
| **Excluir** | Linha de cobrança | Abre a janela **Cancelar Cobrança**. |
| **Registrar devolução** | Linha de cobrança paga por PIX, boleto ou cartão, ao lado de **Excluir** | Abre a janela **Registrar devolução e cancelar pedido**. Só super administrador. |
| **Empresa recebedora** | Janela **Criar cobrança** | Escolhe a empresa que recebe: IDEAL GRÁFICA EXPRESSA EIRELI, IDEAL BIRÔ SERV. GRAFICOS ou E3 BRINDES LTDA. |
| **Pedido do sistema antigo** | Janela **Criar cobrança** | Marque quando o pedido veio do sistema antigo. Vem desmarcado; numa proposta já marcada antes, vem marcado. |
| **OS Ideal \*** | Janela **Criar cobrança** | Número da OS no sistema antigo, só dígitos, até 6. Fica na mesma linha do valor; só aparece, e só é obrigatório, com **Pedido do sistema antigo** marcado. |
| **Valor da cobrança \*** | Janela **Criar cobrança** | Valor desta cobrança. Vem preenchido com o saldo restante. |
| **Observações (opcional)** | Janela **Criar cobrança** | Texto livre gravado na cobrança. |
| **PIX**, **Boleto**, **Cartão de crédito**, **Cartão Asaas**, **Faturado**, **Faturado com entrada**, **E-Permuta**, **E-Amostra**, **E-Retrabalho**, **E-Crédito** | Quadro **Forma de pagamento** da janela | Escolhe a forma. Forma que a empresa recebedora não aceita aparece como **Indisponível**. Em pedido de retrabalho só aparece **E-Retrabalho** (já selecionada); nos demais, **E-Retrabalho** não aparece, salvo no pedido antigo que já teve uma. |
| **Condição de pagamento \*** | Quadro **Campos mínimos do faturado** | Escolhe a condição (parcelas e prazos) do Faturado e do E-Permuta. |
| **Forma da entrada \*** (**PIX** ou **Boleto**) e **Valor da entrada \*** | Quadro **Entrada**, dentro de **Campos mínimos do faturado**, com **Faturado com entrada** escolhido | Definem a entrada. O quadro mostra o **Total da proposta**, a **Entrada** e o **Restante faturado**. |
| **Forma de Pagamento Secundária \*** e **Condição Secundária \*** | Quadro **Campos do E-Crédito** | Definem como cobrar o que o crédito não cobre. |
| **Gerar cobrança** (vira **Gerando cobrança...**) e **Cancelar** | Rodapé da janela **Criar cobrança** | Cria a cobrança, ou fecha a janela sem criar. |
| **Enviar para avaliação** e **Voltar** | **Aviso de Pendência** | Envia o faturado ao financeiro mesmo com faturamento vencido, ou volta. |
| **Incluir no valor**, **Não incluir** e **Cancelar** | Aviso **Cliente com débito em aberto** | Soma (ou não) o débito do cliente a esta cobrança. |
| **Recalcular frete** e **Voltar** | Aviso **O frete precisa ser atualizado** | Leva à aba Fretes, ou fecha o aviso. |
| **Voltar para pagamentos** | Detalhe da cobrança | Volta para a lista de cobranças. |
| **Acoes** | Detalhe da cobrança, ao lado do selo | Abre o menu com: **Ver cobrança**, **Abrir proposta**, **Ver cliente**, **Abrir chat da proposta**, **Analisar condição**, **Confirmar Conferência**, **Voltar para lista principal**, **Analisar crédito**, **Copiar PIX**, **Copiar linha digitável**, **Nova tarefa** e **Cancelar cobrança**. |
| **Atualizar Status** | Detalhe, quadro **Ações Administrativas** | Lê de novo a situação da cobrança. |
| **Abrir**, **Copiar**, **Copiar PIX**, **Copiar Código**, **Baixar PDF** | Detalhe, quadro **Links e Códigos de Pagamento** | Abrem ou copiam o link, o código PIX e a linha digitável. **Baixar PDF** baixa o PDF do boleto com o mesmo nome do **Baixar boleto** ("<n° do pedido> - <cliente>.pdf"). |
| **Visualizar Checkout** | Detalhe, quadro **Ações Administrativas** | Abre a página pública da cobrança. Não aparece em boleto, PIX e cartão. |
| **Liberar para pedido** (ou **Pedido já liberado**) | Detalhe, quadro **Ações Administrativas** | No ambiente real responde "Liberação de pedido automática desativada nesta etapa de testes." |
| **Cancelar cobrança** | Detalhe, quadro **Ações Administrativas**, e menu **Acoes** | Abre a janela **Cancelar Cobrança**. |
| **Confirmar Cancelamento** e **Voltar** | Janela **Cancelar Cobrança** | Cancela a cobrança, ou fecha sem cancelar. |
| **Ir para Notas Fiscais**, **Ir para Pedidos**, **Ir para Contas a Receber** | Janela **Cancelar Cobrança**, quando o cancelamento é recusado | Levam à tela onde a pendência se resolve. |
| **Trocar forma de pagamento** | Detalhe, quadro **Ações Administrativas**; e janela **Cancelar Cobrança**, quando a recusa é por nota fiscal autorizada | Abre a janela **Trocar forma de pagamento**. Só aparece para quem pode cancelar cobrança, em PIX não pago da Ideal Gráfica e da E3 Brindes (não na Ideal Birô) e, desde 23/11/2026, em boleto à vista não pago emitido no C6 (Ideal Gráfica, E3 Brindes e boleto da Ideal Birô no C6). |
| **Nova forma de pagamento \*** (**Faturado**, **Chave Pix**, **E-Permuta**, **E-Amostra**, **E-Retrabalho**, **E-Crédito**), **Condição de pagamento \***, **Data do pagamento \***, **e2eId do PIX recebido**, **Identificação do comprovante**, **Motivo da troca \***, **Confirmar troca** e **Voltar** | Janela **Trocar forma de pagamento** | Escolhem a forma nova, a condição (só Faturado e E-Permuta), os dados do PIX recebido (só Chave Pix) e o motivo, e confirmam a troca ou fecham sem trocar. A lista mostra só as formas que o pedido aceita; quando **E-Crédito** fica de fora, a janela diz por quê (por exemplo, o saldo do cliente). |
| **Aprovar**, **Alterar**, **Reprovar** | Abas da janela **Análise de Faturamento** | Escolhem o que fazer com a condição pedida pelo vendedor. |
| **Confirmar Autorização**, **Alterar Condição**, **Reprovar e cancelar cobrança** | Rodapé da janela **Análise de Faturamento** | Executam a ação da aba escolhida. |
| **Atualizar Limite**, **Ver Contas a Receber do Cliente**, **Fechar** | Janela **Análise de Crédito** | Gravam o novo limite de crédito, abrem a carteira do cliente, ou fecham. |
| **Confirmar Liberação** e **Cancelar** | Janela **Confirmar Liberação Operacional** | Confirmam a conferência da cobrança, ou desistem. |
| **Entendi, voltar** | Aviso **Não é possível confirmar esta cobrança** | Fecha o aviso. |
| **Resolver agora** (ou **Consolidar Total Oficial**) | Faixa **Revisão financeira pendente**, acima das abas | Abre a janela da diferença financeira. |
| **Confirmar** | Janela **Diferença Financeira** | Grava o destino escolhido para a diferença. |
| **Link pgto. externo** | Menu **Acoes** do topo da proposta e menu de cada linha da lista de Pedidos | Copia o link da área do cliente daquele pedido. |

## Passo a passo

### Gerar uma cobrança por PIX, boleto ou cartão

1. Abra a aba **Pagamentos**. Se houver alteração não salva, clique em **Salvar e continuar**.
2. Clique em **Gerar cobrança**.
3. Na janela **Criar cobrança**, confira o cabeçalho: empresa, total, já cobrado, saldo e situação. O nome no título é o de quem paga, definido na aba Geral.
4. Confira a **Empresa recebedora**. Ela vem da empresa da proposta; se a proposta não tem, do padrão do cliente.
5. Se o pedido veio do sistema antigo, marque **Pedido do sistema antigo** e preencha **OS Ideal \***. Pedido feito no Vibe não tem OS: deixe desmarcado.
6. Confira o **Valor da cobrança \***. Ele vem com o saldo restante; para cobrar só uma parte, digite um valor menor.
7. Escolha a forma em **Forma de pagamento**: **PIX**, **Boleto**, **Cartão de crédito** ou **Cartão Asaas**. A forma padrão do cadastro de quem paga já vem marcada.
8. Clique em **Gerar cobrança**.
9. A cobrança aparece em **Cobranças já geradas**, com os botões para abrir ou copiar o link, o código PIX ou o boleto. Num PIX da Ideal Birô ainda do Banco Inter (gerado antes de 19/11/2026), se o banco ainda estiver emitindo a cobrança, aparece o selo **PIX em preparação no banco** no lugar do código; ele vira o código sozinho quando o banco conclui.

No cartão, o cliente escolhe as parcelas na página de pagamento; depois disso a linha mostra a quantidade de parcelas abaixo do valor.

### Gerar uma cobrança faturada

1. Na janela **Criar cobrança**, escolha **Faturado**.
2. Em **Campos mínimos do faturado**, escolha a **Condição de pagamento \***. A condição do cadastro de quem paga já vem marcada. Ela define a quantidade de parcelas, os dias até a primeira e o intervalo.
3. Leia os quadros de crédito: **Limite de crédito**, **Utilizado**, **Disponível**, **Valor solicitado**, **Faturamentos vencidos** e **Risco de crédito**. **Faturamentos vencidos** conta os títulos do cliente que estão **Vencido** e em aberto na Carteira; pagamento feito com atraso no passado não entra. **Utilizado** é o que o cliente ainda deve em faturado: cada faturamento que não foi pago nem cancelado, autorizado ou ainda esperando autorização, pelo título em aberto (ou pelo valor da cobrança, se o título ainda não foi gerado). Faturamento pago sai do **Utilizado** e o limite volta a ficar disponível; o limite cadastrado não muda sozinho. Enquanto a consulta roda aparece "Consultando análise de crédito real..."; se ela falhar, aparece um aviso no lugar dos quadros.
4. Clique em **Gerar cobrança**.
5. Se o cliente tem faturamento vencido, aparece o **Aviso de Pendência**. Clique em **Enviar para avaliação** para seguir, ou em **Voltar**.
6. O sistema responde **Faturamento liberado** (crédito disponível e sem vencidos; a cobrança segue para a Conferência) ou **Faturamento em análise** (o financeiro precisa avaliar).

**E-Permuta** segue o mesmo caminho e também pede condição. **E-Amostra** e **E-Retrabalho** são cortesia: não pedem condição. Os três dependem sempre de liberação manual do financeiro.

**E-Retrabalho** é só para pedido criado como **Retrabalho** (menu **Acoes** > **Duplicar proposta** > **Retrabalho**). Edite e salve o retrabalho antes (as quantidades podem ser diferentes das do original): o valor da cobrança nasce com o total da proposta naquele momento.

Os boletos das parcelas não nascem aqui: depois que a Conferência confirma o faturado, a cobrança aparece no **Registro de recebíveis**, onde o financeiro clica em **Gerar títulos** e lança as parcelas com os vencimentos.

#### Faturado com entrada (entrada por PIX ou boleto + restante faturado)

Use quando o cliente paga uma parte agora e o resto faturado. As duas cobranças nascem juntas.

1. Na janela **Criar cobrança**, escolha **Faturado com entrada**. A opção só aparece quando a proposta não tem cobrança ativa.
2. Em **Campos mínimos do faturado**, escolha a **Condição de pagamento \*** do restante.
3. No quadro **Entrada**, escolha a **Forma da entrada \*** (**PIX** ou **Boleto**) e digite o **Valor da entrada \***. O quadro mostra o **Restante faturado**: total da proposta menos a entrada.
4. Clique em **Gerar cobrança**.
5. O sistema cria as duas de uma vez: a entrada (PIX ou boleto, com link de pagamento) e o restante como Faturado. Se uma não puder ser criada, nenhuma é. Depois, a entrada é emitida no banco como um PIX ou boleto normal, e o Faturado segue o caminho de sempre: liberação automática ou análise do financeiro, Conferência e títulos no **Registro de recebíveis**.
6. Se as duas forem criadas mas a entrada não sair no banco, o aviso diz isso. A entrada fica pendente; não gere outra cobrança. No PIX, o sistema tenta de novo sozinho uma vez.

### Dividir o pagamento em mais de uma cobrança

1. Na janela **Criar cobrança**, digite em **Valor da cobrança \*** um valor menor que o saldo e gere a primeira cobrança.
2. Clique de novo em **Gerar cobrança**. A janela abre com o saldo que sobrou e o aviso "Cobrança complementar. Saldo restante: R$ ...".
3. Escolha a forma da segunda cobrança e gere.

### Usar o crédito do cliente (E-Crédito)

1. Quando o cliente tem saldo, a faixa **Saldo na Conta Corrente** aparece no topo da proposta e a forma **E-Crédito** aparece na janela **Criar cobrança**.
2. Escolha **E-Crédito**. O quadro **Campos do E-Crédito** mostra **Saldo de Crédito** e **Saldo Restante OS**.
3. Em **Valor da cobrança \***, informe quanto do crédito usar. Não pode passar do saldo de crédito nem do saldo da proposta.
4. Se o crédito cobre tudo, a tela mostra **Pagamento integral com E-Crédito**. Clique em **Gerar cobrança**. O botão fica habilitado sempre que o **Saldo de Crédito** é maior ou igual ao valor da cobrança, conferido ao centavo (R$ 791,99 cobre R$ 790,99), e o valor não passa do **Saldo Restante OS**.
5. Se o crédito cobre só uma parte, a tela mostra **Cobrança Parcial (Pagamento Combinado)**. Escolha a **Forma de Pagamento Secundária \*** (PIX, Boleto, Cartão de Crédito ou E-Faturado). Em E-Faturado, escolha também a **Condição Secundária \***. Se o seu perfil não pode gerar o restante na forma escolhida, um aviso em vermelho aparece embaixo dela e a cobrança não é gerada: escolha PIX ou peça ao financeiro. Clique em **Gerar cobrança**: as duas cobranças nascem juntas. A cobrança do restante em PIX tem link de pagamento próprio, igual ao de um PIX comum, com QR e código para copiar.

O crédito é debitado do saldo do cliente na hora. A cobrança de E-Crédito nasce paga, mas ainda passa pela Conferência para ser confirmada.

### Incluir um débito antigo do cliente na cobrança

1. Se o cliente tem débito na Conta Corrente, ao clicar em **Gerar cobrança** aparece o aviso **Cliente com débito em aberto**.
2. Para cobrar junto, ajuste **Valor do débito a incluir (R$)** e clique em **Incluir no valor**. O máximo é o saldo da pendência mais antiga.
3. Para seguir só com o valor da proposta, clique em **Não incluir**.

O débito fica reservado nesta cobrança e só é baixado na Conta Corrente quando o pagamento for confirmado. O aviso não aparece no E-Crédito.

### Gerar a cobrança de um pedido complementar

Em **RETIRA** ou **FOB**, o complementar herda a modalidade do pedido principal e não tem frete a cobrar: gere a cobrança direto, sem os passos abaixo. Os passos valem para o complementar em **CIF**.

1. Antes de tudo, vá à aba **Fretes** do complementar e clique em **Cotar frete complementar**.
2. Confira **A cobrar aqui**, que é a diferença: o frete do peso somado dos dois pedidos menos o que o pedido principal já cobra.
3. Clique em **Aplicar** na opção escolhida. Repetir **Aplicar** não duplica.
4. Volte à aba **Pagamentos** e gere a cobrança normalmente.

Sem esse passo, o clique em **Gerar cobrança** abre a janela "O frete precisa ser atualizado", com **Recalcular frete**, que leva de volta à aba Fretes.

O frete complementar é devido. O crédito do cliente na Conta Corrente pode ser usado para quitar a cobrança, pelo fluxo oficial e com autoria registrada, mas não dispensa o frete nem autoriza editar o valor da cobrança. Não gere a cobrança por outro caminho para driblar o bloqueio: ela sairia sem o frete.

Complementar em **RETIRA** ou **FOB** não passa por essa janela: não tem frete a cobrar.

### Enviar o pagamento ao cliente

1. Na linha da cobrança, use **Pix Copia e cola**, **Baixar boleto**, **Abrir checkout** ou **Copiar**.
2. Para mandar um link único do pedido, abra o menu **Acoes** no topo da proposta e clique em **Link pgto. externo**. O aviso "Link de pagamento externo copiado." confirma.
3. O cliente abre o link sem login. A página mostra o total do pedido, o que já foi pago, o que falta, os itens e os pagamentos recebidos, e oferece PIX ou cartão para o valor exato que falta.
4. A cobrança que o cliente gera por ali aparece nesta aba como qualquer outra e passa pela Conferência do mesmo jeito.

### Acompanhar a situação

1. No topo do painel, o selo mostra a situação da proposta: **Aguardando pagamento**, **Parcialmente paga**, **Aguardando análise de crédito**, **Pronta para liberar** ou **Liberada para pedido**.
2. Em cada linha, o selo mostra a situação da cobrança: **Não confirmado** (emitida, ainda não paga), **Pago / A liberar** (paga, aguardando a Conferência), **Confirmado**, **A vencer** (faturado) ou **Aguardando análise de crédito**.
3. Para ver detalhes, clique em **Ver cobrança**. Para voltar, clique em **Voltar para pagamentos**.

Cobrança cancelada sai da lista.

### Analisar a condição de um faturado (financeiro)

1. Clique em **Ver cobrança** na cobrança faturada pendente e abra o menu **Acoes**.
2. Clique em **Analisar condição**. A janela **Análise de Faturamento** mostra cliente, proposta, valor e a **Condição Solicitada**. No restante de um **Faturado com entrada**, mostra também o pagamento inteiro do pedido: total, entrada (forma, valor e se já foi paga) e o restante com a previsão das parcelas (desde 24/11/2026; detalhes na ficha da Conferência).
3. Na aba **Aprovar**, clique em **Confirmar Autorização**. A autorização vale só para esta cobrança; não muda o limite de crédito do cliente. A cobrança segue para a Conferência.
4. Na aba **Alterar**, escolha a **Nova Condição de Pagamento** e clique em **Alterar Condição**. A cobrança continua aguardando análise.
5. Na aba **Reprovar**, preencha o motivo e clique em **Reprovar e cancelar cobrança**. A cobrança é cancelada, a proposta volta para NOVO e o vendedor é avisado no chat da proposta.

### Analisar o crédito e ajustar o limite (financeiro)

1. No detalhe da cobrança, abra **Acoes** e clique em **Analisar crédito**. O item só fica ativo em cobrança com crédito pendente.
2. A janela **Análise de Crédito** mostra **Limite de Crédito**, **Utilizado**, **Disponível**, **Saldo de Carteira**, **Faturamentos Vencidos** e **Risco de Crédito**. **Faturamentos Vencidos** conta os títulos do cliente que estão **Vencido** e em aberto na Carteira; pagamento feito com atraso no passado não entra. **Utilizado** é o que o cliente ainda deve em faturado: cada faturamento que não foi pago nem cancelado, autorizado ou ainda esperando autorização, pelo título em aberto (ou pelo valor da cobrança, se o título ainda não foi gerado). Faturamento pago sai do **Utilizado** e o limite volta a ficar disponível; o limite cadastrado não muda sozinho.
3. Para mudar o limite, digite o valor em **Atualizar Limite de Crédito** e clique em **Atualizar Limite**.
4. Se com o novo limite o cliente fica aprovado, o faturamento é liberado sozinho. Se ainda houver impedimento, a tela avisa: "Limite atualizado, mas a cobrança permanece pendente por impedimento financeiro."

### Confirmar o pagamento (conferência)

1. No detalhe da cobrança paga ou a vencer, abra **Acoes** e clique em **Confirmar Conferência**.
2. Na janela **Confirmar Liberação Operacional**, confira cliente, proposta e valor e clique em **Confirmar Liberação**. Se o pedido tem mais de uma cobrança (pagamento composto), a janela lista todas as partes, com o status, o valor e quem conferiu cada uma, e o total do pedido, o conferido e o que falta. O pedido só anda com todas as partes conferidas.
3. A cobrança sai da fila de conferência e fica disponível para boletos, fiscal, expedição e produção.
4. Para desfazer, use **Voltar para lista principal** no mesmo menu.

### Cancelar uma cobrança, trocar a forma de pagamento de um PIX ou boleto ou registrar devolução

1. Na linha da cobrança, clique em **Excluir** (ou, no detalhe, em **Cancelar cobrança**).
2. A janela **Cancelar Cobrança** confere com o servidor se a cobrança pode ser cancelada.
3. Se pode, leia o quadro **Ao confirmar**, preencha **Motivo do Cancelamento \*** e clique em **Confirmar Cancelamento**.
4. Se não pode, a janela mostra **Não é possível cancelar agora**, o motivo e, quando existe, um botão que leva à tela onde resolver.
5. Depois do cancelamento, a cobrança sai da lista, o saldo da proposta reabre e **Gerar cobrança** volta a aparecer.

#### Trocar a forma de pagamento de um PIX ou de um boleto à vista

Use quando geraram PIX ou boleto à vista, mas o pedido vai ser pago de outro jeito: faturado, em permuta, ou é cortesia (amostra ou retrabalho). Vale inclusive com nota fiscal já autorizada (nota antecipada). A nota continua como está; se precisar, o financeiro faz a carta de correção.

As formas que a troca oferece são as internas, que não passam por banco: **Faturado**, **E-Permuta**, **E-Amostra**, **E-Retrabalho** e **E-Crédito**. **E-Retrabalho** só aparece em pedido de retrabalho, e pedido de retrabalho só oferece **E-Retrabalho**. **E-Crédito** só aparece para quem pode usar crédito e quando o saldo de crédito do cliente cobre o valor inteiro da cobrança. Boleto, PIX novo e cartão não estão entre as formas novas.

**Boleto à vista de origem (desde 23/11/2026).** A troca também parte de um boleto à vista não pago, de título único (parcela 1 de 1 na Carteira), emitido no C6: Ideal Gráfica, E3 Brindes e boleto da Ideal Birô no C6. São as empresas em que o cancelamento do boleto só vale com a confirmação do banco. Boleto da Ideal Birô ainda no Banco Inter, boleto parcelado e faturado não entram. Caso típico: o cliente pagou por PIX direto na chave da empresa e não vai pagar o boleto (use **Chave Pix**).

Use **Chave Pix** quando o cliente já pagou por PIX direto na chave da empresa, fora do Vibe. A opção só aparece para quem confirma pagamento na Conferência (permissão **Confirmar Pagamento**, ou administrador). Use **E-Crédito** quando o valor pago por fora já entrou como crédito na Conta Corrente.

1. No detalhe da cobrança PIX ou boleto, clique em **Trocar forma de pagamento**. Se você tentou cancelar e a janela recusou por nota autorizada, o mesmo botão aparece no aviso **Não é possível cancelar agora**, ao lado de **Ir para Notas Fiscais**.
2. A janela **Trocar forma de pagamento** confere com o servidor se a troca pode ser feita.
3. Escolha a **Nova forma de pagamento \***. Para **Faturado** e **E-Permuta**, escolha também a **Condição de pagamento \***; **Chave Pix**, **E-Amostra**, **E-Retrabalho** e **E-Crédito** não pedem condição. Na **Chave Pix**, informe a **Data do pagamento \*** (hoje ou antes). O **e2eId do PIX recebido** (32 letras e números, do extrato do banco) e a **Identificação do comprovante** são opcionais: preencha quando tiver. O quadro **Ao confirmar** muda conforme a forma escolhida; no **E-Crédito** ele mostra o saldo do cliente.
4. Preencha o **Motivo da troca \*** e clique em **Confirmar troca**.
5. O sistema cria a cobrança nova com o mesmo valor, a mesma proposta e o mesmo pagador. Só depois cancela o PIX ou o boleto no banco. Se o banco confirmar, a cobrança antiga passa a CANCELADO (no boleto, o título na Carteira também). Se o banco não confirmar, o PIX ou o boleto continua ativo e a cobrança nova é cancelada, com o motivo. No boleto, a recusa do C6 aparece com a mensagem do banco; se o banco não responder, confira no C6 antes de tentar de novo.
   - Na **Chave Pix**, quando informados, o mesmo e2eId ou comprovante não vale para duas cobranças: o sistema recusa dizendo em qual cobrança ele já foi registrado. Se o banco não confirmar e a cobrança nova for cancelada, o e2eId fica livre para uma nova tentativa.
   - No **E-Crédito**, o crédito sai do saldo do cliente assim que a cobrança nova nasce, antes de o PIX ir ao banco. Se o banco não confirmar, o crédito volta inteiro ao saldo, e o **Histórico** registra a devolução.
6. O Faturado segue o caminho de sempre: o sistema tenta a liberação automática; se não der, ele espera a análise do financeiro. Depois vêm a Conferência e os títulos no **Registro de recebíveis**. E-Permuta, E-Amostra e E-Retrabalho esperam a liberação do financeiro e seguem para a Conferência, sem títulos. O E-Crédito nasce paga e segue para a Conferência, sem títulos. A Chave Pix nasce paga (uma cobrança PIX com a forma "CHAVE PIX") e, depois que o banco confirma o cancelamento do PIX do Vibe, é conferida em nome de quem trocou: o pedido é liberado na hora e o valor entra no faturamento, nas vendas e na comissão, como um PIX pago. Se a conferência não passar (por exemplo, o valor quitado é menor que o total), a troca vale e a cobrança fica na Fila de Conferência, com o motivo no **Histórico**.
7. O **Histórico** registra a troca com as duas cobranças, a forma nova, quem fez e o motivo.

**Registrar a devolução e cancelar o pedido**

Use quando o cliente já pagou por PIX, boleto ou cartão e o dinheiro foi devolvido pelo aplicativo do banco. O Vibe **não devolve dinheiro**: ele só registra a devolução e cancela o pedido.

1. Faça a devolução no aplicativo do banco e guarde o e2eId da devolução ou o comprovante.
2. Na linha da cobrança paga, clique em **Registrar devolução** (ao lado de **Excluir**).
3. Na janela **Registrar devolução e cancelar pedido**, confira a **Cobrança devolvida** e o **Valor devolvido**, que é sempre o valor total da cobrança (não há devolução parcial).
4. Informe a **Data da devolução** (hoje ou antes, nunca antes do pagamento), o **e2eId da devolução** (32 letras e números) e/ou a **Identificação do comprovante**, e o **Motivo \***. É preciso preencher o e2eId, o comprovante ou os dois.
5. Se o pagamento foi confirmado em mês já fechado, marque a confirmação de que o faturamento daquele mês vai mudar.
6. Clique em **Registrar devolução e cancelar pedido**.

A cobrança e o pedido ficam cancelados, e o valor sai do faturamento, do Relatório de vendas pagas, da comissão, da Curva ABC, do ranking e do Dashboard. O **Histórico** do pedido registra quem registrou, a data da devolução, o valor, o e2eId ou o comprovante e o motivo. Registrar de novo a mesma cobrança não grava nada: a janela avisa que a devolução já estava registrada.

O sistema recusa, sem gravar nada e dizendo o motivo, quando o pedido tem nota fiscal autorizada (cancele a nota antes), já foi para a produção ou além, ou tem despacho; tem outra cobrança ativa; é pedido complementar ou tem complemento aberto; usou E-Crédito; ou quando a cobrança é de forma sem dinheiro recebido (E-Faturado, E-Crédito, E-Amostra, E-Retrabalho, E-Permuta), ou o e2eId já foi usado em outra devolução.

### Resolver a diferença quando o cliente ficou devendo

1. Quando uma proposta já paga é alterada e o total sobe, a alteração é salva direto e a diferença vira saldo da própria proposta.
2. Abra a aba **Pagamentos**: o valor aparece em **Saldo restante a cobrar**.
3. Clique em **Gerar cobrança** para emitir a cobrança complementar, ou use **E-Crédito** se o cliente tem saldo.
4. Se a empresa vai absorver a diferença, o administrador clica em **Abonar diferença (R$ ...)** e confirma.

**Frete do reenvio (desde 18/11/2026).** Quando um pedido devolvido é reenviado (janela **Reenviar** da Expedição), escolhe-se como cobrar o frete novo, e o valor a cobrar não entra no total do pedido nem no **Saldo restante a cobrar**. Ele aparece no alto da aba, num quadro que diz o modo:

- **Diferença de frete do reenvio**: frete novo menos o anterior.
- **Frete do reenvio (valor cheio)**: o frete novo inteiro, sem desconto do anterior.
- **Reenvio sem cobrança**: decisão de administrador, com o motivo. Não tem PIX.

1. Clique em **Gerar PIX da diferença (R$ ...)** (no valor cheio, **Gerar PIX do frete do reenvio (R$ ...)**). A cobrança PIX sai pelo valor a cobrar, no nome do mesmo pagador das outras cobranças do pedido, e aparece na lista com a descrição "Diferença de frete do reenvio ..." ou "Frete do reenvio ... (valor cheio ...)". Se o QR não sair, use **Gerar o QR do PIX**.
2. Ou, se a empresa vai absorver, o administrador clica em **Abonar**, escreve o motivo e clica em **Confirmar abono de R$ ...**. Com PIX do reenvio já criado, o abono é recusado: cancele o PIX antes.
3. Para mudar o modo, o administrador clica em **Trocar modo de cobrança**, escolhe o novo, escreve o motivo e confirma. Vale só para o último reenvio, antes de ele ser despachado de novo, sem PIX do reenvio vivo ou pago e sem abono.
4. O pedido só é despachado de novo depois do PIX confirmado ou do abono (no modo sem cobrança, sem esperar nada).

**Diferença de frete da troca de transportadora (desde 26/11/2026).** Quando o administrador troca a transportadora **cobrando a diferença** (no **Despachar** da Expedição ou na aba **Fretes**), o frete da proposta, o total e a nota fiscal não mudam. A diferença vira uma cobrança à parte do mesmo pedido, já criada, no nome do mesmo pagador das outras cobranças:

- descrição "Diferença de frete — troca para …";
- na lista, a etiqueta **Diferença de frete da troca** ao lado do tipo;
- fica fora do **Saldo restante a cobrar**, do total do pedido e dos relatórios de venda, de comissão e dos painéis;
- não tem nota complementar.

Ela aparece no alto da aba, no quadro **Diferença de frete da troca de transportadora**, com a transportadora nova, o valor e o motivo.

1. Clique em **Gerar o QR do PIX**, **Gerar o boleto** ou **Gerar o link do cartão**, conforme a forma escolhida na troca. O boleto pede o e-mail do pagador no cadastro, como o boleto de sempre.
2. O pedido só é despachado depois do pagamento confirmado. Até lá, o **Despachar** mostra "Despacho bloqueado: falta receber R$ … da diferença de frete da troca para …".
3. Para mudar a forma (por exemplo, de PIX para boleto), cancele a cobrança e, no quadro, escolha a forma e clique em **Cobrar R$ …**. O **Trocar forma de pagamento** não vale para esta cobrança.
4. Se a empresa vai absorver, o administrador cancela a cobrança, clica em **Abonar** no quadro, escreve o motivo e clica em **Confirmar abono de R$ …**. O abono vai para o chat do pedido e libera o despacho.

### Resolver a diferença quando o cliente ficou com crédito

1. Quando uma proposta já paga é alterada e o total cai abaixo do que foi pago, abre a janela **Diferença Financeira — Crédito ao Cliente**, com **Valor pago**, **Novo total** e **Diferença**.
2. Escolha o destino: **Manter crédito para uso futuro**, **Devolver ao cliente (solicitar ao Financeiro)** ou **Abater débito existente**. Em abatimento, escolha a pendência de débito e o valor.
3. Se quiser, escreva uma observação; ela fica no histórico da proposta.
4. Clique em **Confirmar**.

Se a janela for fechada sem escolher, a proposta fica com a faixa **Revisão financeira pendente**. Clique em **Resolver agora** para voltar à escolha.

## Regras e bloqueios

- **E-mail e telefone da cobrança (desde 14/11/2026).** O e-mail do boleto à vista (e a checagem antes de gerar o boleto, inclusive no **Emitir boleto**) é o do cadastro de quem paga (o pagador do bloco 4 da aba Geral, senão o cliente): primeiro o **E-mail financeiro**, depois o e-mail, depois o e-mail de contato, na mesma ordem da NF-e. O e-mail dos contatos do cadastro não entra mais.
- O telefone mandado no PIX e no boleto à vista é o da conversa **principal** do ChatGuru (bloco **3. Contatos do pedido** da aba Geral). Celular gravado sem o 9 (8 dígitos começando de 6 a 9) vai com o 9 depois do DDD; telefone fixo vai como está. Pedido antigo sem conversa escolhida usa o telefone de antes (o do contato da proposta ou o do cliente), com a mesma regra do 9. O cartão continua com o celular do cadastro do pagador. Desde 16/11/2026 número de fora do Brasil (por exemplo o uruguaio 598...) ou com DDD que não existe nunca vai para o banco: com a conversa principal estrangeira vale o telefone do cadastro; se ele também não for do Brasil, o PIX e o boleto saem sem telefone.
- **PIX do frete do reenvio (diferença ou valor cheio) fica fora do saldo da proposta.** Ele não conta no pago nem no **Saldo restante a cobrar**, não libera nem segura a proposta, e só existe um vivo por reenvio. Quem decide se o pedido pode ser despachado de novo é a trava do despacho da Expedição.
- **Pedido entregue não recebe cobrança nova.** Em status ENTREGUE, **Gerar cobrança** fica desabilitado com a mensagem "Pedido entregue não pode ser alterado. Para alterar, volte o status na Expedição até a Revisão Atendente (só é possível antes da NF)." Vale para todos, administrador incluído, e o servidor recusa também o uso de crédito, o pagamento combinado e a emissão de boleto à vista, PIX e cartão. A página de pagamento do cliente já não aceitava pagar pedido entregue. O registro do boleto de uma cobrança faturada que já existia segue normal. O caminho para alterar está na ficha da [Proposta](proposta.md).
- **Pedido entregue com o valor ajustado (desde 23/11/2026).** A exceção à trava acima é a edição do pedido pago: um pedido ENTREGUE pode ter o valor alterado (por exemplo, o preço do produto reduzido antes da nota de venda) quando valem todas as condições: nenhuma nota fiscal do pedido (NF-e de venda ou de remessa, NFS-e) que não esteja cancelada, incluindo nota autorizada, em processamento, em rascunho ou com erro; nenhum título ativo do pedido na Carteira (boleto ou depósito, só o cancelado não conta); nenhum valor recebido, ou seja, toda cobrança ativa a vencer ou a receber e não paga (o E-Faturado confirmado e ainda não pago é o caso); e o usuário com **Editar Proposta Paga** ou **Editar Faturado**. Nota de homologação não conta. Nesse caso o formulário destrava, o rodapé avisa "Pedido entregue sem nota, sem título e sem valor recebido: o valor pode ser ajustado, com motivo" e o **Salvar alterações** abre a janela **Alterar pedido entregue**, que pede o motivo (mínimo de 10 caracteres). A gravação segue o caminho de sempre do faturado a vencer: o valor da cobrança E-Faturado passa a ser o novo total, a cobrança volta ao [Registro de recebíveis](registro-de-recebiveis.md) e nenhum crédito nem pendência de Conta Corrente é criado. O motivo vai para o chat do pedido, com o nome de quem alterou e o total antes e depois. O status continua ENTREGUE e as datas de envio não mudam. **Gerar cobrança** continua travado. Depois, emita a nota de venda pela Fila de Faturamento e gere os títulos no Registro de recebíveis com o valor novo. Cobrança confirmada que não é E-Faturado (E-Retrabalho, E-Permuta, E-Amostra) não entra: a diferença iria para a Conta Corrente, e o servidor recusa. Fora dessas condições, a trava do pedido entregue continua igual.
- Não dá para entrar na aba com alteração não salva: a tela pede **Salvar e continuar**.
- Não dá para entrar na aba enquanto houver diferença financeira pendente: "Resolva a diferença financeira pendente antes de acessar Pagamentos."
- Não dá para gerar cobrança de orçamento rápido, sem cliente cadastrado.
- **E-Retrabalho** só em pedido criado como Retrabalho, ou em pedido antigo que já teve uma E-Retrabalho. Pedido criado como Retrabalho só aceita **E-Retrabalho** (nem PIX, boleto, cartão, faturado nem crédito). A regra vale também na área do cliente e no uso de crédito.
- **Gerar cobrança** só aparece enquanto há saldo. O saldo é o total da proposta menos a soma das cobranças ativas, pagas ou não. O valor de uma cobrança não pode passar do saldo.
- Com **Pedido do sistema antigo** marcado, não dá para gerar cobrança sem **OS Ideal**. A marca fica gravada no pedido e volta na próxima cobrança.
- A marca é gravada no pedido quando a cobrança é criada. Desmarcada, o pedido sem marca passa a ser do Vibe; marcada, passa a ser do sistema antigo. Desmarcar não tira a marca de um pedido já marcado como do sistema antigo. Só pedido do Vibe tem a cobrança paga conferida sozinha pela conferência automática.
- Não dá para gerar cobrança com o frete desatualizado (peso da proposta diferente do peso cotado) nem, em pedido complementar em CIF, sem o frete complementar aplicado. O complementar em RETIRA ou FOB não tem frete a aplicar e gera a cobrança normalmente.
- Cobrança real exige nome e CPF/CNPJ do cliente e endereço de entrega com logradouro, cidade, UF e CEP. Boleto exige também e-mail do cliente.
- Boleto e cartão exigem telefone válido no cadastro de quem paga; o cartão exige celular. Sem isso abre a janela **Telefone do cliente impede a cobrança**, onde o telefone é corrigido na hora.
- **Celular do cartão C6 (desde 23/11/2026, nas três empresas):** quando o cliente abre o pagamento com cartão, o celular mandado ao banco é o da conversa **principal** do ChatGuru (bloco **3. Contatos do pedido** da aba Geral), com o 9 colocado no celular do Brasil gravado sem ele. Sem conversa principal, ou se o número dela não for um celular do Brasil, vale o WhatsApp do cadastro de quem paga, como antes. Telefone fixo e número de fora do Brasil não servem para o cartão. Sem nenhum celular, a página do cartão mostra ao cliente "Não encontramos um celular válido para o pagamento com cartão. Fale com o seu vendedor." no lugar do antigo "Erro ao criar checkout no C6".
- **Cartão de crédito** (C6) existe para as três empresas: a Ideal Birô passou a ter em 19/11/2026, com as mesmas parcelas e taxas da Ideal Gráfica e da E3 Brindes (1x sem juros; de 2x a 6x com a taxa embutida). **Cartão Asaas** é só da IDEAL GRÁFICA EXPRESSA EIRELI; nas outras empresas a opção não aparece e o sistema recusa. PIX, boleto e a família do faturado valem para as três empresas.
- Depois de pagar o cartão, nas três empresas, o cliente volta para a página de pagamento da própria cobrança, que mostra **Pagamento confirmado** quando o banco avisa. Até 19/11/2026 a Ideal Gráfica e a E3 Brindes levavam para a página de login do sistema antigo.
- No pagamento combinado, a Ideal Birô aceita cartão e, desde 20/11/2026, boleto como forma secundária.
- **PIX da Ideal Birô:** desde 19/11/2026 o PIX novo da Ideal Birô sai pelo **C6**, como o da Ideal Gráfica e da E3 Brindes: o código PIX vem na hora e o pagamento baixa sozinho. O recebedor que aparece no aplicativo do banco é a IDEAL BIRO SERVICOS GRAFICOS.
- **PIX da Ideal Birô gerado antes de 19/11/2026 (Banco Inter):** continua no Inter até ser pago ou cancelado; o pagamento dele baixa como antes. Enquanto o Inter não termina de emitir a cobrança (situação "a receber"), ela fica **em preparação**: o painel mostra o selo, o link de pagamento mostra "Seu PIX está sendo preparado pelo banco. Esta página atualiza sozinha." e a área do cliente mostra a mesma frase. Nunca se gera outra cobrança para o mesmo título: gerar de novo devolve o mesmo estado.
- **Cancelar PIX da Ideal Birô:** o sistema cancela no banco em que o PIX foi gerado (C6 ou Inter). O PIX do C6 só fica cancelado no sistema quando o banco confirma, igual ao da Ideal Gráfica e da E3 Brindes.
- **Boleto da Ideal Birô:** desde 20/11/2026 o boleto novo da Ideal Birô, à vista ou o do faturado, sai pelo **C6**, como o da Ideal Gráfica e da E3 Brindes: a linha digitável e o PDF vêm na hora e o pagamento baixa sozinho. O boleto da Birô gerado antes no Banco Inter continua no Inter até ser pago ou cancelado. Cancelar o boleto à vista da Birô vai ao banco em que ele foi gerado; no C6, só fica cancelado no sistema quando o banco confirma.
- PIX, boleto e cartão nascem com vencimento em 3 dias. No faturado, o primeiro vencimento segue a condição de pagamento escolhida.
- **Faturado com entrada**: a entrada tem de ser maior que zero e menor que o total, e entrada + restante = total da proposta, ao centavo. Só vale para proposta sem cobrança ativa e não inclui débito antigo do cliente. Enquanto a entrada não for paga, o pedido não é liberado: a Conferência só confirma quando a soma paga cobre o total, como acontece quando as duas cobranças são criadas uma a uma.
- A liberação automática do faturado só vale para **Faturado**, e só quando o limite cobre o valor somado aos faturamentos ainda pendentes do cliente, não há faturamento vencido e o cliente não tem restrição. Fora disso a cobrança espera o financeiro.
- Não dá para confirmar a conferência enquanto as cobranças da proposta somarem menos que o total: aparece **Não é possível confirmar esta cobrança**. O faturamento (E-Faturado) só entra na soma depois de conferido: com entrada paga + faturado autorizado, confirme primeiro o faturado. Nesse caso o aviso diz qual (por exemplo, "Confirme primeiro o 25427-I, E-Faturado, R$ 10.675,96").
- Depois de confirmado, o faturado continua **A vencer**: quem o quita são os títulos do Contas a receber. E-Permuta, E-Amostra e E-Retrabalho ficam quitados na própria confirmação.
- Cancelar é irreversível e exige motivo. O cancelamento é feito primeiro no banco ou no provedor do cartão; se ele recusar, nada muda no sistema.
- Não dá para cancelar cobrança já recebida pelo **Excluir**: o caso é devolução, não cancelamento.
- E-Amostra, E-Retrabalho e E-Permuta ficam como pagas na liberação, mas não movimentam dinheiro e não impedem o cancelamento da proposta: se todas as cobranças ativas do pedido são desses tipos, **Cancelar proposta** cancela o pedido e elas saem canceladas junto (administrador em qualquer status; os demais, com o pedido em AGUARDANDO). Com qualquer cobrança com dinheiro junto, a recusa continua.
- Não dá para cancelar cobrança de proposta com nota fiscal autorizada: cancele a nota antes. Se o objetivo é só mudar a forma de pagamento de um PIX (para Faturado, Chave Pix, E-Permuta, E-Amostra, E-Retrabalho ou E-Crédito), use **Trocar forma de pagamento**, que mantém a nota.
- **Trocar forma de pagamento** vale para PIX não pago da Ideal Gráfica e da E3 Brindes e, desde 23/11/2026, para boleto à vista não pago, de título único, emitido no C6 (Ideal Gráfica, E3 Brindes e Ideal Birô no C6), e só para as formas internas: Faturado, Chave Pix (exige a permissão de confirmar pagamento; não vale em pedido de retrabalho), E-Permuta, E-Amostra, E-Retrabalho (esta só em pedido de retrabalho) e E-Crédito (exige a permissão de usar crédito e saldo que cubra o valor inteiro). Boleto, PIX novo e cartão não estão entre as formas novas. No PIX da Ideal Birô e no boleto da Birô no Banco Inter a ação não aparece. Exige a mesma permissão do cancelamento de cobrança. As outras travas do cancelamento continuam valendo: produção ativa, cobrança paga, pedido entregue, Conta Corrente. O valor, a proposta e o pagador não mudam.
- Não dá para cancelar cobrança de proposta que já está em produção: o gerente precisa devolver a proposta para REVISAO ATENDENTE ou retirá-la da produção.
- Não dá para cancelar uma cobrança faturada enquanto ela tiver título em aberto: cancele o título primeiro na Carteira (**Cancelar recebível**). Cancelar o título não cancela a cobrança; são dois passos separados.
- Cancelar só uma parcela de um faturado parcelado não deixa relançar. A cobrança continua ativa pelo valor inteiro, então **Gerar cobrança** não reaparece; e ela só volta ao Registro de recebíveis quando ela não tem mais nenhum título ativo (títulos de outra cobrança do pedido, como o boleto da entrada, não contam). Para lançar de novo é preciso cancelar todas as parcelas em aberto. Para só corrigir um dado do boleto (número da NF, descrição, vencimento), use **Refazer boleto** na Carteira, que troca o boleto e mantém a parcela; ele não vale para a Ideal Birô.
- Se alguma parcela do faturado já foi paga, a cobrança inteira não pode mais ser cancelada: vira caso de devolução.
- Cobrança de E-Crédito não se desfaz pelo cancelamento: o crédito consumido não volta sozinho. O caminho é o estorno de crédito.
- A janela **Cancelar Cobrança** informa que, se não restar nenhuma cobrança ativa, a proposta volta para NOVO.
- O total é calculado em centavos exatos, com a mesma conta da trava de despacho da Expedição e da Conta Corrente: cada item é arredondado ao centavo, o desconto da tabela especial sai da soma dos itens, e o total é arredondado ao centavo (meio centavo para cima). O desconto da tabela especial mostrado é o subtotal bruto menos o total, então o resumo sempre fecha. Exemplo: subtotal bruto R$ 1.006,95 com 10% dá total R$ 906,26 e desconto R$ 100,69. O saldo desta aba, a Conferência, a página de pagamento do cliente e o **Abonar diferença** usam esse total. Antes de 06/11/2026, num total de meio centavo exato com tabela especial, a tela podia mostrar um centavo a menos que a Expedição (pedido 24606: a tela mostrava R$ 906,25, e a Expedição bloqueava por falta de R$ 0,01). Agora a tela mostra R$ 906,26 e R$ 0,01 em aberto, e o administrador resolve com **Abonar diferença**.
- **Abonar diferença** só aparece quando a proposta tem pagamento confirmado e ainda há saldo. O valor é sempre o saldo inteiro, calculado pelo sistema; vira desconto, o total é recalculado e a ação fica no Histórico. Não vale para proposta avulsa.
- Proposta avulsa ou sem produto ativo, depois de paga, não pode ser alterada por nenhum perfil. Histórico e Pagamentos continuam disponíveis.
- O link da área do cliente só deixa pagar enquanto o pedido espera pagamento (NOVO, AGUARDANDO, APROVADO ou LIBERADO). Ele não oferece boleto, faturado nem Cartão Asaas, e não vale para proposta avulsa. O link de um pedido é sempre o mesmo.
- Na área do cliente, se já existe uma cobrança aberta de PIX ou cartão com o valor exato que falta e ainda não vencida, a página reaproveita essa cobrança em vez de criar outra.
- **Frete no link da área do cliente (desde 19/12/2026, caso 26717).** O link confere o frete pela mesma regra do **Gerar cobrança** desta aba: peso dos itens diferente do peso cotado (tolerância de 1 g) ou frete marcado como **Desatualizado** na aba Fretes. Nesse caso o cliente não gera PIX nem cartão, a cobrança aberta não aparece, e a página diz "O frete deste pedido precisa ser atualizado. Fale com o seu atendente." O chat do pedido recebe, do Sistema, a mensagem "Área do cliente: o cliente abriu o link de pagamento e não conseguiu pagar porque o frete precisa ser atualizado." com os pesos, uma vez por situação. Se a conferência do frete falhar, a página pede para tentar de novo em instantes. Retirada, FOB e frete sem custo não entram. Depois de salvar o frete novo, o cliente paga pelo mesmo link.
- **CEP diferente (desde 23/12/2026).** O **Gerar cobrança** e o link da área do cliente também recusam quando o frete foi cotado para um CEP e a entrega é em outro: "O frete de R$ ... foi cotado para o CEP ... e a entrega é no CEP ... Atualize o frete na aba Fretes e salve antes de gerar a cobrança." Se o cliente trocar a entrega pelo link, o pagamento espera o vendedor atualizar o frete. Retirada, FOB e frete de valor zero não entram.
- O aviso **O frete precisa ser atualizado** do **Gerar cobrança** também aparece quando o frete está marcado como **Desatualizado** (recotação que não trouxe o serviço escolhido), mesmo que o peso tenha voltado ao cotado: escolha um frete novo na aba Fretes e salve.
- Na área do cliente, o cartão só abre a escolha das parcelas quando há um celular para o banco (o da conversa principal do pedido ou o WhatsApp do cadastro de quem paga). Sem celular, a página avisa antes, com "Não encontramos um celular válido para o pagamento com cartão. Fale com o seu vendedor.", e nenhuma cobrança é criada. O PIX continua disponível.

## O que não confundir

- **Excluir** (na linha) e **Cancelar cobrança** (no detalhe): abrem a mesma janela. A cobrança não é apagada; ela fica cancelada e sai da lista de ativas.
- **Trocar forma de pagamento** e **Trocar forma de recebimento**: a primeira parte de um PIX ou boleto à vista não pago; a segunda (desde 16/12/2026, no detalhe da cobrança na Conferência) parte de um faturado em aberto e vai para E-Crédito ou E-Permuta, mantendo a nota, mesmo com o pedido entregue. Veja [Cobrança: Trocar forma de recebimento](cobranca-trocar-forma-recebimento.md).
- **Cancelar cobrança** e **Trocar forma de pagamento**: cancelar só tira a cobrança; trocar cria a cobrança nova e só então cancela o PIX ou o boleto, sem deixar o pedido sem cobrança. Com nota fiscal autorizada, o cancelamento continua recusado; a troca não.
- **Cancelar cobrança** e **Cancelar recebível**: a cobrança é o que nasce nesta aba; o recebível (título) é cada parcela do faturado na Carteira. Cancelar um não cancela o outro.
- **Cancelar recebível** e **Refazer boleto** (Carteira): o primeiro tira a parcela do Contas a receber; o segundo só troca o boleto e mantém a parcela.
- **Não confirmado** e não pago: **Não confirmado** é cobrança emitida e ainda não paga. Cobrança paga que espera a Conferência aparece como **Pago / A liberar**.
- **A vencer** e **Confirmado**: **A vencer** é faturado ainda não conferido; depois da Conferência a linha mostra **Confirmado**, mesmo com os títulos ainda por vencer.
- **Analisar condição** e **Analisar crédito**: a primeira aprova, altera ou reprova a condição de pagamento de um faturado; a segunda mostra o limite do cliente e permite alterá-lo.
- **Confirmar Autorização** e **Confirmar Liberação**: a autorização aprova o faturamento e manda a cobrança para a Conferência; a liberação é a conferência em si.
- **Faturado** e **E-Faturado**: é a mesma forma. Na escolha principal aparece **Faturado**; na forma secundária do pagamento combinado aparece **E-Faturado**.
- **Cartão de crédito** e **Cartão Asaas**: são dois provedores. O Asaas é a segunda opção e só existe para a Ideal Gráfica.
- **E-Crédito** e **Limite de crédito**: E-Crédito é dinheiro que o cliente já tem a favor na Conta Corrente; limite de crédito é quanto ele pode comprar faturado.
- **Saldo restante a cobrar**, **Saldo na Conta Corrente** e **Cliente com débito em aberto**: o primeiro é o que falta cobrar nesta proposta; o segundo é crédito do cliente; o terceiro é dívida do cliente fora desta proposta.
- **Abonar diferença** e **Bonificar (absorver comercialmente)**: o abono é o botão desta aba, só para administrador, e vira desconto na proposta; a bonificação é uma opção da janela **Diferença Financeira**.
- **Link pgto. externo** e o link de uma cobrança: o primeiro é o link do pedido, onde o cliente escolhe como pagar o que falta; o segundo paga só aquela cobrança.
- **Liberar para pedido** (detalhe da cobrança) não é a liberação para a produção.
- Menu **Acoes** do topo da proposta e menu **Acoes** do detalhe da cobrança: o primeiro tem as ações da proposta (**Link pgto. externo**, entre outras); o segundo, as da cobrança.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "A troca vale só para boleto emitido no C6. Este boleto é do Banco Inter: use o cancelamento da cobrança." | Boleto da Ideal Birô emitido no Banco Inter. | Cancele a cobrança (sem nota autorizada) ou fale com o financeiro. |
| "Esta cobrança tem N títulos ativos. A troca vale só para boleto à vista de título único." (ou "... não tem título ativo no Contas a Receber") | O boleto é parcelado ou o título não está como esperado na Carteira. | Confira a Carteira; a troca não vale para boleto parcelado. |
| "A forma de pagamento não foi trocada. O C6 recusou o cancelamento: ... O boleto continua ativo: nada foi alterado no sistema." | O C6 não confirmou o cancelamento do boleto. A cobrança nova foi desfeita. | Leia o motivo do banco; o boleto segue valendo. |
| "A forma de pagamento não foi trocada: a cobrança ... não é PIX. O boleto continua ativo." | Troca de boleto para **Chave Pix** antes da atualização do banco de dados que aceita boleto de origem. | Aguarde a atualização; as outras formas já funcionam. |
| "Você deve salvar as alterações antes de acessar a aba Pagamentos." | A proposta tem alteração não salva. | Clique em **Salvar e continuar**. |
| "Pedido entregue não pode ser alterado: ele tem nota fiscal (...)" | O pedido entregue tem NF-e ou NFS-e que não está cancelada (autorizada, em processamento, rascunho ou com erro). | Com nota autorizada, o caminho é cancelar a nota antes. Rascunho ou nota com erro: exclua ou resolva em Fiscal. |
| "Pedido entregue não pode ser alterado: ele tem N título(s) ativo(s) no Contas a Receber." | O pedido entregue já tem boleto ou depósito lançado. | Cancele os títulos na Carteira (boleto registrado no banco é cancelado lá antes) e salve de novo. |
| "Pedido entregue não pode ser alterado: ele tem valor recebido (...)" | Alguma cobrança do pedido entregue já foi paga. | Alteração depois do recebimento segue pela Conta Corrente; não há ajuste por aqui. |
| "Informe o motivo da alteração do pedido entregue (mínimo de 10 caracteres). Nada foi alterado." | O Salvar de um pedido entregue chegou sem motivo. | Salve de novo e preencha o motivo na janela **Alterar pedido entregue**. |
| "Pedido entregue não pode ser alterado: a cobrança confirmada dele não é um E-Faturado a vencer, e a diferença iria para a Conta Corrente." | O pedido entregue tem E-Retrabalho, E-Permuta ou E-Amostra confirmada. | Não há ajuste por aqui; fale com o financeiro. |
| "Resolva a diferença financeira pendente antes de acessar Pagamentos." | A proposta paga foi alterada e a diferença não foi tratada. | Clique em **Resolver agora** na faixa **Revisão financeira pendente**. |
| "Para gerar ou gerenciar cobranças, precisamos sincronizar os dados da proposta." | A proposta ainda não foi salva. | Clique em **Salvar proposta agora**. |
| "E-Retrabalho só pode ser usado em pedido criado como Retrabalho" | O pedido não nasceu como Retrabalho e nunca teve E-Retrabalho. | Crie o retrabalho pelo **Duplicar proposta**, opção **Retrabalho**, e gere a cobrança nele. |
| "Pedido de retrabalho só aceita cobrança E-Retrabalho" | Outra forma (PIX, boleto, cartão, faturado, crédito) num pedido criado como Retrabalho. | Use **E-Retrabalho**. |
| "Não foi possível carregar as cobranças desta proposta." | A lista de cobranças não carregou. | Clique em **Recarregar cobranças** antes de gerar qualquer cobrança, para não duplicar. |
| "Cadastre ou vincule um cliente antes de gerar cobrança." | A proposta é orçamento rápido, sem cliente cadastrado. | Vincule um cliente cadastrado na aba Geral. |
| "Esta proposta já foi totalmente cobrada (saldo restante é R$ 0,00)." | As cobranças ativas já somam o total. | Cancele a cobrança errada antes de gerar outra. |
| "Informe a OS Ideal do sistema antigo para gerar a cobrança." | **Pedido do sistema antigo** marcado e **OS Ideal \*** em branco. | Preencha o número da OS, ou desmarque se o pedido é do Vibe. |
| "Selecione uma forma de pagamento." | Nenhuma forma marcada. | Escolha a forma. |
| "Selecione uma condição de pagamento." | Faturado ou E-Permuta sem condição. | Escolha a **Condição de pagamento \***. |
| "A entrada precisa ser menor que o total da proposta. Para cobrar tudo de uma vez, use PIX ou Boleto." | No **Faturado com entrada**, a entrada é igual ou maior que o total. | Diminua a entrada, ou use PIX ou Boleto. |
| "Informe um valor de entrada maior que zero." | **Valor da entrada \*** vazio ou zero. | Digite a entrada. |
| "Faturado com entrada só vale para proposta sem cobrança ativa." | A proposta já tem cobrança ativa. | Cancele as cobranças atuais, ou gere as formas de pagamento uma a uma. |
| **Cobranças criadas, mas a entrada não foi emitida no banco** | As duas cobranças foram criadas, mas o PIX ou o boleto da entrada não saiu no banco. | Não gere outra cobrança. Tente gerar a entrada de novo pela linha dela; se não der, fale com o financeiro. |
| "O valor da cobrança (R$ ...) não pode ser maior que o saldo restante (R$ ...)." | O valor digitado passa do saldo. | Reduza o valor. |
| "O frete precisa ser atualizado" | O peso mudou depois da cotação, ou falta o frete complementar. | Clique em **Recalcular frete**, cote e aplique o frete na aba **Fretes** e volte para gerar a cobrança. Se ao aplicar aparecer em vermelho que a opção não está na cotação, recarregue a página e cote de novo: isso acontecia sempre com Motoboy, São Miguel e VEPPO até a correção de 08/10/2026 (commit `2387164`). |
| "Pagador sem e-mail no cadastro (e-mail financeiro, e-mail ou e-mail de contato). Preencha o cadastro do cliente para gerar o boleto." | O cadastro de quem paga está sem os três e-mails. Desde 14/11/2026 o e-mail do contato não conta mais. | Preencha o **E-mail financeiro** (ou o e-mail) no cadastro do pagador. |
| "Documento (CPF/CNPJ) do cliente é obrigatório para gerar cobrança real." | Cadastro sem documento. | Complete o cadastro do cliente. |
| "CEP do endereço de entrega é obrigatório para gerar cobrança real." (ou logradouro, cidade, UF) | Endereço de entrega incompleto. | Complete o endereço na aba Geral. |
| **Telefone do cliente impede a cobrança** | Boleto ou cartão com telefone inválido no cadastro de quem paga. | Informe o telefone correto na própria janela e gere de novo. |
| "Cartão Asaas indisponível para esta empresa" | A empresa recebedora não é a IDEAL GRÁFICA EXPRESSA EIRELI. | Escolha outra forma de pagamento. |
| "Carregando cobranças da proposta" — "Aguarde alguns instantes e clique em gerar novamente." | As cobranças ainda não terminaram de carregar. | Espere e clique de novo. |
| **Faturamento em análise** | O cliente não tem limite livre, tem faturamento vencido ou restrição. | Aguarde o financeiro analisar a condição. |
| "Falha ao aplicar crédito" — "Saldo insuficiente. Disponível: R$ ... Solicitado: R$ ..." | O saldo de crédito mudou ou é menor que o valor pedido. | Confira o saldo e reduza o valor. |
| "Sua sessão expirou" — "Nada foi cobrado e o crédito do cliente segue intacto. ..." | A sessão caiu antes de aplicar o crédito. | Saia, entre de novo e repita. |
| "Você não tem permissões suficientes para realizar o pagamento combinado (cobrancas.emitir_boleto)." | O restante foi escolhido em Boleto ou E-Faturado, e o seu perfil não tem a permissão **Emitir Boleto**. | Escolha PIX ou Cartão de Crédito para o restante, ou peça ao financeiro para gerar a cobrança. |
| "Você não tem permissões suficientes para realizar o pagamento combinado (credito.usar)." | O seu perfil não tem a permissão **Usar Crédito Acumulado**. Hoje é o caso do perfil **Administrador** (o Super Administrador passa sempre). | Peça a quem administra os perfis para incluir a permissão, ou gere a cobrança por outra pessoa. |
| "Cobrança Parcial" | No pagamento combinado, o crédito foi aplicado, mas a segunda cobrança falhou e ficou pendente. | Não repita o crédito. Leia o aviso, que diz o que falhou, e confira na lista a segunda cobrança, que ficou pendente. |
| "Cobrança criada, mas a lista não recarregou" | A cobrança foi gravada e a releitura falhou. | Atualize a página. |
| "Sem permissão para cancelar cobrança" (dica do botão **Excluir** apagado) | O perfil não pode cancelar cobrança. | Peça a quem tem a permissão. |
| "Esta permissão só cancela cobrança emitida e não paga (A_RECEBER)." | Perfil com cancelamento restrito tentando cancelar cobrança paga ou faturada. | Peça ao financeiro. |
| "Cobrança vinculada à Conta Corrente. Cancelamento restrito ao financeiro." | A cobrança reservou débito do cliente. | Peça ao financeiro. |
| "Acesso negado a esta cobrança." | A proposta está fora do que o seu perfil enxerga. | Peça ao responsável pela proposta ou ao financeiro. |
| "Esta cobrança já foi recebida em ... Cancelar não devolve o dinheiro — o caso é devolução, não cancelamento." | A cobrança está paga. | Trate como devolução com o financeiro. Se for E-Amostra, E-Retrabalho ou E-Permuta, cancele pela **Cancelar proposta**: essas três não impedem o cancelamento do pedido. |
| "Pedido com E-Amostra, E-Retrabalho ou E-Permuta em ...: só o administrador cancela fora de AGUARDANDO." | Quem não é administrador tentou cancelar o pedido fora de AGUARDANDO. | Peça ao administrador. |
| "O título ... desta cobrança ... foi liquidado ... A cobrança inteira vira devolução — não cancele por aqui." | Uma parcela do faturado já foi paga. | Trate como devolução com o financeiro. |
| "A proposta ... tem NF-e nº ... autorizada. Cancele a nota em Fiscal › Notas Fiscais antes de cancelar a cobrança." | Há nota fiscal autorizada na proposta. | Se o cliente vai pagar faturado, clique em **Trocar forma de pagamento** (PIX da Ideal Gráfica e da E3 Brindes). Se é para cancelar de vez, clique em **Ir para Notas Fiscais** e cancele a nota. |
| "A forma de pagamento não foi trocada. ..." | O banco não confirmou o cancelamento do PIX (recusou, consta pago, não respondeu). | O PIX continua ativo e a cobrança nova foi cancelada. Leia o resto do aviso; tente de novo em alguns minutos e não gere outra cobrança. |
| "A troca de forma de pagamento não vale para a Ideal Birô. Use o cancelamento da cobrança." | A cobrança é da Ideal Birô. | Use **Cancelar cobrança**. |
| "Saldo de crédito insuficiente: o cliente tem R$ ... e a cobrança é de R$ ...." | O crédito do cliente não cobre o PIX inteiro. | Escolha outra forma, ou lance o crédito que falta na Conta Corrente antes. |
| "A forma de pagamento não foi trocada: ... O crédito não foi usado e o PIX continua ativo." | O crédito não pôde ser usado (por exemplo, o saldo mudou no meio). O que saiu voltou ao saldo. | Atualize a tela e confira o saldo antes de tentar de novo. |
| "... não vale para este pedido." | A forma escolhida não vale para o pedido (E-Retrabalho fora de retrabalho, ou outra forma em pedido de retrabalho). | Escolha uma das formas que a janela mostra. |
| "A cobrança mudou ou já está em troca. Atualize a tela. Nada foi alterado." | Outra pessoa já está trocando esta cobrança, ou ela mudou. | Atualize a página e confira as cobranças. |
| "Proposta ... está ... Peça ao gerente para devolver a proposta para REVISAO ATENDENTE antes de cancelar a cobrança." | A proposta já entrou na produção. | Peça ao gerente; depois cancele. |
| "Esta cobrança tem o título ... em aberto no banco ... Cancele o título primeiro em Contas a Receber — a cobrança continua ativa e volta para o Registro de Recebíveis." | Faturado com título em aberto. | Clique em **Ir para Contas a Receber**, cancele o título e volte para cancelar a cobrança. |
| "A API bancária recusou o cancelamento do Boleto. Nenhuma alteração local foi feita." | O banco não aceitou cancelar. | Tente de novo mais tarde; a cobrança continua ativa. |
| "O C6 recusou o cancelamento: ... O boleto continua ativo: nada foi alterado no sistema." (ou "O banco não confirmou o cancelamento do boleto...") | Boleto à vista do C6, nas três empresas: o sistema só cancela depois que o banco confirma. O C6 às vezes recusa um boleto recém-emitido ("Título com pendência(s)..."). | Tente de novo mais tarde; a cobrança continua ativa e o boleto segue valendo no banco. |
| "Duplicidade detectada! A parcela ... desta origem já possui um boleto ativo no Contas a Receber ..." | Tentativa de lançar de novo uma parcela que ainda tem título ativo. | Cancele o título atual antes de refaturar a parcela. |
| **Não é possível confirmar esta cobrança** — "A soma das cobranças é inferior ao total da proposta." | Falta cobrança para cobrir o total, o total mudou, ou a outra parte é um faturamento ainda não conferido. | Se o aviso disser "Confirme primeiro o ...", confirme essa cobrança e depois esta. Senão, gere a cobrança do saldo, ou acerte o total, e confirme de novo. |
| "Somente administradores podem abonar diferença." | Usuário sem perfil de administrador. | Peça ao administrador. |
| "Não há saldo pendente a abonar nesta proposta ..." | A diferença já foi coberta por cobrança, abono anterior ou E-Crédito. | Nada a fazer. |
| "Não foi possível gerar o link." | A área do cliente está desligada no ambiente ou a proposta não foi encontrada. | Leia a descrição do aviso e avise o administrador. |
| Na área do cliente: "O valor deste pedido está em revisão. Fale com seu atendente." | O total gravado do pedido não bate com a soma dos itens. | Abra a proposta, confira os itens e o total e salve. |
| Na área do cliente: "Este pedido já está em andamento." | O pedido já passou da fase de pagamento. | Cobre o saldo por esta aba. |
| Na área do cliente ou na página do cartão: "Não encontramos um celular válido para o pagamento com cartão. Fale com o seu vendedor." | Nem a conversa principal do pedido nem o cadastro de quem paga têm um celular do Brasil com o 9 (fixo não serve para o cartão). | Escolha a conversa principal certa no bloco **3. Contatos do pedido** ou informe o celular no WhatsApp do cadastro do cliente, e peça ao cliente para tentar de novo pelo mesmo link. Ou ofereça o PIX. |
| Na área do cliente: "O serviço do banco está indisponível no momento. Tente novamente em alguns minutos." | O serviço que emite o PIX não respondeu em 20 segundos. A cobrança fica aberta, sem código de PIX, e a página não tenta de novo sozinha. | Peça ao cliente para tentar em alguns minutos. Se o aviso se repetir, confira na aba Pagamentos se o PIX não apareceu antes de gerar outro, porque o banco pode ter criado a cobrança depois do corte. |

## Veja também

- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Geral](proposta-geral.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Proposta: abas Produção / Expedição / Notas, Boletim e Histórico](proposta-producao-boletim-historico.md)
- [Conferência](conferencia.md)
- [Carteira (contas a receber)](carteira.md)
- [Registro de recebíveis](registro-de-recebiveis.md)
- [Notas fiscais](notas-fiscais.md)
- [Pedidos (lista)](pedidos.md)

## Arquivos de origem

Arquivos de código de onde esta ficha saiu. O `scripts/checar-manual.mjs` lê esta lista: quando um deles muda e a ficha não, ele avisa. Um caminho por item, entre crases, a partir da raiz do repositório; pasta termina com `/` e vale para tudo dentro dela.

- `src/features/orcamentos/OrcamentoFormPage.tsx`
- `src/features/orcamentos/components/DiferencaFinanceiraModal.tsx`
- `src/features/orcamentos/lib/entregue-ajustavel.ts`
- `src/features/cobrancas/services/cancelamento-boleto-c6.ts`
- `src/features/orcamentos/components/MotivoPedidoEntregueModal.tsx`
- `src/app/api/orcamentos/entregue-ajustavel/route.ts`
- `src/app/api/orcamentos/editar-paga/route.ts`
- `src/features/orcamentos/services/frete-desatualizado.ts`
- `src/features/cobrancas/PropostaCobrancaPanel.tsx`
- `src/features/cobrancas/lib/banco-pix-biro.ts`
- `src/features/cobrancas/services/banco-inter.service.ts`
- `src/features/cobrancas/lib/pix-em-preparacao.ts`
- `src/features/cobrancas/DiferencaFreteReenvioBox.tsx`
- `src/features/cobrancas/DiferencaFreteTrocaBox.tsx`
- `src/features/expedicao/lib/troca-frete.ts`
- `supabase/migrations/20261126b_frete_trocar_cobrando.sql`
- `src/features/cobrancas/CobrancaDetail.tsx`
- `src/features/cobrancas/CobrancaActionsMenu.tsx`
- `src/features/cobrancas/CancelCobrancaModal.tsx`
- `src/features/cobrancas/RegistrarDevolucaoModal.tsx`
- `src/features/cobrancas/lib/devolucao-pagamento.ts`
- `src/app/api/cobrancas/registrar-devolucao/route.ts`
- `src/features/cobrancas/TrocarFormaPagamentoModal.tsx`
- `src/features/cobrancas/troca-forma-pagamento.ts`
- `src/app/api/cobrancas/trocar-forma-pagamento/route.ts`
- `supabase/migrations/20261117_troca_chave_pix.sql`
- `supabase/migrations/20261110_mc_desfazer_credito_da_troca.sql`
- `src/features/cobrancas/cancelamento-elegibilidade.ts`
- `src/features/cobrancas/cancelamento-pago.ts`
- `src/features/cobrancas/AutorizarFaturamentoModal.tsx`
- `src/features/cobrancas/AnaliseCreditoModal.tsx`
- `src/features/cobrancas/ConfirmarLiberacaoModal.tsx`
- `src/features/cobrancas/ConferenciaFinanceiraAlertaModal.tsx`
- `src/features/cobrancas/CorrigirTelefonePagadorModal.tsx`
- `src/features/cobrancas/PrepararBoletosModal.tsx`
- `src/features/cobrancas/CobrancasProvider.tsx`
- `src/features/cobrancas/cobrancas-utils.ts`
- `src/features/cobrancas/lib/tipo-x-retrabalho.ts`
- `src/features/contas-a-receber/registro-recebiveis/RegistroRecebiveisPage.tsx`
- `src/features/contas-a-receber/registro-recebiveis/services/registro-recebiveis.service.ts`
- `src/features/contas-a-receber/ContasReceberPage.tsx`
- `src/features/contas-a-receber/services/refazer-boleto.ts`
- `src/features/area-cliente/lib/copiar-link-pagamento.ts`
- `src/features/area-cliente/services/area-cliente.server.ts`
- `src/app/p/[token]/area-cliente-view.tsx`
- `src/app/api/area-cliente/link/route.ts`
- `src/app/api/cobrancas/pode-cancelar/route.ts`
- `src/app/api/cobrancas/cancelar-externo/route.ts`
- `src/app/api/cobrancas/cancelar-pago/route.ts`
- `src/app/api/cobrancas/cancelar-boleto-faturado/route.ts`
- `src/app/api/cobrancas/confirmar/route.ts`
- `src/app/api/cobrancas/usar-credito/route.ts`
- `src/features/cobrancas/lib/e-credito-botao.ts`
- `src/app/api/cobrancas/pagamento-combinado/route.ts`
- `src/features/cobrancas/lib/permissoes-pagamento-combinado.ts`
- `src/app/api/cobrancas/faturado-com-entrada/route.ts`
- `src/features/cobrancas/lib/faturado-com-entrada.ts`
- `src/features/cobrancas/FaturadoComEntradaCampos.tsx`
- `src/app/api/cobrancas/aprovar-faturado-automatico/route.ts`
- `src/app/api/orcamentos/abonar-diferenca/route.ts`
- `src/features/cobrancas/cancelamento-sem-dinheiro.ts`
- `src/features/cobrancas/lib/sistema-antigo.ts`
- `src/lib/formatters/status.ts`
- `src/lib/mocks/pagamentos.mock.ts`

> **Mudança desta revisão:** 04/12/2026 — a janela **Confirmar Liberação Operacional** passou a listar todas as partes de um pagamento composto, com o total do pedido, o conferido e o que falta (caso 26304). A confirmação não mudou.

> **Revisão anterior:** 04/12/2026 — a marca **Pedido do sistema antigo** passa a ser gravada no pedido na mesma requisição que cria a cobrança, no uso de crédito, no pagamento combinado e no faturado com entrada (antes, só por um passo da tela depois de criar a cobrança; quando ele falhava, o pedido ficava sem marca e a conferência automática não conferia a cobrança paga — caso 26144). Desmarcar a caixa não tira mais a marca de um pedido já marcado como do sistema antigo.

> **Revisão anterior:** 23/11/2026 — **Trocar forma de pagamento** aceita também boleto à vista não pago, de título único, emitido no C6 (Ideal Gráfica, E3 Brindes e Birô no C6). Mesma ordem do PIX: a cobrança nova nasce, o boleto é cancelado no C6 com confirmação (e o título sai da Carteira) e, sem confirmação, a nova é desfeita e o boleto fica como estava. A nota continua igual e o cancelamento simples continua barrado pela nota (caso 25255, boleto 25255-A de R$ 762,45 pago pelo cliente na chave Pix).
>
> **Revisão anterior:** 23/11/2026 — pedido ENTREGUE pode ter o valor ajustado pela edição do pedido pago quando não tem nota fiscal (que não esteja cancelada), título ativo nem valor recebido, por quem tem **Editar Proposta Paga** ou **Editar Faturado**, com motivo obrigatório no chat. O E-Faturado a vencer vai para o valor novo, sem crédito; status e datas de envio não mudam (caso 24830, E-Faturado 24830-A de R$ 1.210,95 sem título nem nota).
>
> **Revisão anterior:** 23/11/2026 — pagamento combinado com o restante em **Cartão de Crédito** pede só a permissão de usar crédito, como o PIX: o vendedor faz E-Crédito + cartão (caso 25648, E-Crédito R$ 22,00 + cartão). Boleto e E-Faturado no restante continuam exigindo **Emitir Boleto**.
>
> **Revisão anterior:** 18/11/2026 — o quadro do frete do reenvio (pedido devolvido reenviado pela Expedição) diz o modo de cobrança (**Diferença de frete do reenvio**, **Frete do reenvio (valor cheio)** ou **Reenvio sem cobrança**), o PIX sai pelo valor a cobrar e o administrador troca o modo com **Trocar modo de cobrança**. O quadro e o PIX da diferença entraram no mesmo dia.
>
> **Revisão anterior:** 17/11/2026 — **Trocar forma de pagamento** ganhou **Chave Pix**: o PIX já recebido na chave da empresa vira uma cobrança PIX paga, com data, autor e, quando informados, e2eId e comprovante (opcionais); depois que o banco confirma o cancelamento do PIX do Vibe, ela é conferida em nome de quem trocou e o pedido é liberado. Só para quem confirma pagamento.
>
> **Revisão anterior:** 13/11/2026 — nova ação **Registrar devolução e cancelar pedido** (só super administrador): registra a devolução feita pelo aplicativo do banco (valor total, data, e2eId ou comprovante, motivo e autor), cancela a cobrança e o pedido e tira o valor do faturamento (caso 25098).
>
> **Revisão anterior:** 12/11/2026 — pagamento combinado com o restante em PIX não exige mais a permissão **Emitir Boleto**: o vendedor faz E-Crédito + PIX. Boleto, Cartão e E-Faturado no restante continuam exigindo (caso 25197).
>
> **Revisão anterior:** 11/11/2026 — pedido complementar em RETIRA ou FOB gera a cobrança sem frete complementar; em CIF continua exigindo o frete aplicado (caso 25107).
>
> **Revisão anterior:** 10/11/2026 — **Trocar forma de pagamento** oferece também E-Permuta (com condição), E-Amostra e E-Retrabalho (cortesia, sem condição; E-Retrabalho só em retrabalho) e E-Crédito (saldo que cubra tudo; se o banco não confirmar, o crédito volta), com o quadro **Ao confirmar** conforme a forma (caso 24574).
>
> **Revisão anterior:** 28/10/2026 — **Gerar cobrança** com E-Crédito ficava apagado em alguns saldos (caso 20361: crédito R$ 791,99, saldo R$ 790,99) por erro de arredondamento na tela; agora a comparação é feita ao centavo.
>
> **Revisão anterior:** 08/10/2026 — o identificador das opções de Motoboy, Transportadora São Miguel e VEPPO deixou de mudar a cada cotação, e por isso o frete complementar desses transportes volta a ser aplicado (commit `2387164`).
