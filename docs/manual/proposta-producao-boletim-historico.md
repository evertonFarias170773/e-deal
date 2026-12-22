# Proposta: abas Produção / Expedição / Notas, Boletim e Histórico

> **Última revisão:** 22/12/2026 (os dias de [Configurações → Dias sem expediente](configuracoes-dias-sem-expediente.md) também não contam na **Data Limite de Entrega** das próximas OS; antes, no mesmo dia: o Boletim de Entrada aceita pedido em **LIBERADO**; abrir a OS não libera para a produção). 20/12/2026 (a **Hora do Prazo** que o boletim e a OS preenchem sozinhos, pela categoria de frete do pedido, vem da hora de corte de [Configurações → Fretes](configuracoes-fretes.md); os valores iniciais são os de antes). 08/12/2026 (o pedido só avança e só é liberado para a produção quando as cobranças conferidas cobrem o total, ao centavo, com uma cobrança ou várias; caso 26226). 25/11/2026 (escaninho liberado quando o último setor fica pronto). 19/11/2026 (tarja do escaninho verde com o nome, vermelha sem escaninho livre). 17/11/2026 (escaninho de encontro do pedido composto no PDF da OS). 14/11/2026 (Liberar para Produção recusa pedido sem contato do ChatGuru). 11/11/2026 (a aba passou a se chamar **Produção / Expedição / Notas** e ganhou o quadro **Notas fiscais**, com a **Observação para a nota fiscal**). 10/11/2026 (Liberar e enviar manda o aviso para a conversa do cliente; fim do "em ajuste" e da homologação)
> **Caminho no menu:** Pedidos → abrir um pedido → Editar proposta → aba Produção / Expedição / Notas ou aba Histórico. Não existe aba Boletim na barra de abas: a OS (boletim) abre pelo menu Produção → clicar no pedido.
> **Endereço:** `/orcamentos/[número]/editar?tab=producao` e `/orcamentos/[número]/editar?tab=historico`. A aba se chamava **Produção** até 09/10/2026 e **Produção / Expedição** até 11/11/2026; só o nome mudou, o endereço `?tab=producao` é o mesmo. A OS fica em `/pedidos/boletim?id_int=[número]&modo=edicao`.

## Para que serve

A aba **Produção / Expedição / Notas** guarda três textos do pedido: a orientação técnica (o que a bancada precisa saber para fabricar), as instruções de entrega (para a Expedição) e a **Observação para a nota fiscal** (o que sai impresso na NF-e e na NFS-e). A aba **Histórico** mostra tudo o que aconteceu com o pedido (mensagens da equipe, registros automáticos do sistema e os movimentos de crédito).

Esta página explica também como o pedido sai do atendimento e entra na fábrica: a liberação para a produção, a passagem de REVISAO ATENDENTE para REVISAO PRODUCAO e a OS (boletim), onde ficam a data e a hora de entrega e a impressão.

## Quem acessa

- Quem abre a edição do pedido vê as abas **Produção / Expedição / Notas** e **Histórico**. A aba Produção / Expedição / Notas aparece também em proposta avulsa e em pedido só de prateleira.
- **Liberar para Produção** fica na lista de Pedidos e aparece só para Administrador, Super Administrador ou quem tem a permissão **Liberar para Produção** no perfil, quando o pedido está em REVISAO ATENDENTE. O servidor confere a mesma permissão e, depois, pagamento, arte e modelos. A liberação automática de pedido só de prateleira, que acontece quando o pagamento é confirmado, não depende dessa permissão.
- **Retirar da Produção** aparece só para Administrador, Super Administrador ou quem tem a permissão **Liberar para Produção** no perfil, e só em pedido em REVISAO PRODUCAO. O servidor confere a mesma permissão antes de retirar e recusa o pedido que já é da produção.
- **Voltar para Revisão Atendente** (tela Produção) aparece só para Administrador, Super Administrador ou quem tem a permissão **Ações Administrativas de OS**. O servidor confere a mesma permissão.
- **Retirar da Produção** e **Voltar para Revisão Atendente** ficam desligados em pedido com nota fiscal emitida, até a nota ser cancelada.
- A OS (boletim) abre para quem tem a permissão **Visualizar Pedidos e OS**.
- **Data Limite de Entrega** e **Hora do Prazo**, em OS que já existe, só são alteradas por Administrador, Super Administrador ou quem tem a permissão **Editar Datas de Entrega**.
- **Imprimir OS** aparece para Administrador, Super Administrador ou quem tem a permissão **Imprimir OS (PDF de produção)**, e só em pedido já liberado para a produção.

## Botões e ações da tela

Nomes exatamente como aparecem na tela.

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Produção / Expedição / Notas** | Barra de abas do pedido, entre **Artes** e **Pagamentos** | Abre a aba com os campos **Orientação técnica de produção**, **Instruções de entrega** e, no quadro **Notas fiscais**, **Observação para a nota fiscal**. |
| **Histórico** | Barra de abas do pedido, última aba | Abre a **Timeline da proposta** e os movimentos de crédito. |
| **Salvar alterações** | Barra fixa no rodapé do pedido | Grava a orientação técnica junto com o resto do pedido. |
| Ícone de clipe (dica "Anexar arquivo (até 10MB)") | Aba Histórico, rodapé da timeline | Escolhe arquivos para enviar com a mensagem. |
| Ícone de enviar (dica "Enviar mensagem") | Aba Histórico, rodapé da timeline | Envia a mensagem e os anexos. |
| **Ver chat interno** | Menu de ações do cabeçalho do pedido | Abre o mesmo chat da timeline em um painel lateral. |
| **Retirar da Produção** | Menu de ações do cabeçalho do pedido e fim do menu **Ações** da lista de Pedidos, em pedido em REVISAO PRODUCAO | Abre uma confirmação e devolve o pedido ao atendente: sai da fila da produção e o status volta para REVISAO ATENDENTE. |
| **Liberar para Produção** | Lista de Pedidos, menu **Ações** da linha, em pedido em REVISAO ATENDENTE (e o mesmo item no menu **Acoes** da edição) | Abre a janela **Liberar proposta para Produção?**, que pergunta se manda ao cliente o aviso "Pedido em Produção" e mostra o contato responsável e a conversa do cliente no ChatGuru que vai receber (ou a lista para escolher). |
| **Liberar e enviar** | Janela **Liberar proposta para Produção?** | Faz as conferências e libera; só se liberar, manda o aviso pelo WhatsApp da Ideal (ChatGuru) e mostra o resultado. Manda também quando o pedido já recebeu o aviso (a janela avisa antes, com a data). Apagado quando o envio seria recusado ("Pedido sem link de aprovação", cliente sem conversa no ChatGuru) ou quando falta escolher a conversa. Desde 10/11/2026 a mensagem vai para a conversa do cliente: o modo teste foi desligado e acabaram o "Envio de aviso de produção em ajuste" e o modo homologação. Regra completa em [Pedidos](pedidos.md). |
| **Liberar sem enviar** | Janela **Liberar proposta para Produção?** | Faz as conferências e libera, sem mensagem. |
| **Cancelar** | Janela **Liberar proposta para Produção?** | Fecha a janela sem liberar e sem enviar. |
| **Aviso: pedido em produção** | Menu **Ações**, em pedido já liberado | Mostra a última tentativa de aviso e permite enviar ou reenviar (com confirmação). |
| **✓ Liberada para produção** | Lista de Pedidos, menu **Ações**, em pedido já liberado | Não é clicável. Só mostra que a liberação já foi feita. |
| **Editar OS / Boletim** / **Criar OS / Boletim** | Tela Produção, menu **Ações** da linha | Abre a OS do pedido. Clicar na linha faz o mesmo. |
| **Imprimir OS (PDF)** | Tela Produção, menu **Ações** da linha | Gera o PDF da OS, com todos os setores. |
| **Voltar para Revisão Atendente** | Tela Produção, menu **Ações** da linha | Abre a janela **Devolver proposta para Revisão?**. |
| **Confirmar devolução** | Janela **Devolver proposta para Revisão?** | Devolve o pedido para REVISAO ATENDENTE e o tira da produção. |
| Abas de setor (PVC, LASER, FLEXO, TEXTIL...) | OS, dentro do **BLOCO 1 — Identificação Comercial** | Abre o boletim daquele setor. A etiqueta **a abrir** marca setor ainda sem boletim. |
| **Imprimir OS · [setor]** | Cabeçalho da OS | Abre o PDF da OS do setor aberto em nova aba. |
| **Baixar todos (N)** | Cabeçalho da OS, quando o pedido tem mais de um boletim | Baixa um PDF por setor. |
| **Salvar Alterações** / **Salvar Boletim** | Cabeçalho da OS e botão verde flutuante | Grava a OS. O nome é **Salvar Boletim** quando a OS ainda está sendo aberta. |
| **Voltar** | Cabeçalho da OS | Volta para a tela Produção. |
| **Abrir para imprimir** / **Abrir os N setores** | Janela **Abrir para imprimir?** (ou **Reimprimir o boletim?**), depois de salvar a OS | Abre o documento pronto para imprimir, um setor por página. |
| **Abrir só [setor]** | Janela **Reimprimir o boletim?** | Abre só o setor que acabou de ser editado. |
| **Agora não** | Mesma janela | Fecha sem imprimir e volta para a tela Produção. O boletim já está salvo. |

## Passo a passo

### Escrever a orientação técnica (aba Produção / Expedição / Notas)

1. Abra o pedido e clique na aba **Produção / Expedição / Notas**.
2. No campo **Orientação técnica de produção**, escreva o que a bancada precisa saber. Exemplo da própria tela: "pulseira de pino sem o pino; entregar em bobina de 100; conferir a cor contra a amostra aprovada...".
3. Clique em **Salvar alterações**.

É um campo só por pedido. O mesmo texto aparece na OS, em **BLOCO 2 — Orientação Técnica de Produção**, onde o campo se chama **Instruções de fabricação · sai na OS impressa** e a produção pode revisá-lo, e sai por inteiro nos dois PDFs da OS.

Na OS e nos dois PDFs esse texto sai em **vermelho, negrito e letra grande** (18 px na tela, 16 pt no PDF), para a bancada não passar por cima dele. É só aparência: o texto é gravado normal, e a aba Produção / Expedição / Notas continua mostrando o campo com a letra de sempre. Sem instrução nenhuma, a OS mostra só o traço, como antes.

### Escrever as instruções de entrega (aba Produção / Expedição / Notas)

1. Abra o pedido e clique na aba **Produção / Expedição / Notas**.
2. No campo **Instruções de entrega**, logo abaixo da orientação técnica, escreva o que a Expedição precisa saber para entregar. Exemplo da própria tela: "entregar na quinta pela manhã; ligar antes de sair; deixar na portaria com o porteiro...".
3. Clique em **Salvar alterações**.

É um campo só por pedido, separado da orientação técnica, sem limite de tamanho e com as quebras de linha preservadas. Onde o texto aparece:

- na OS, dentro do **BLOCO 2**, no campo **Instruções de entrega**, onde a produção pode revisá-lo (é o mesmo texto, não uma cópia);
- no PDF da OS (inclusive no lote e na 2ª via), no bloco **Instruções de entrega**, logo abaixo da orientação técnica. Sem texto, o bloco não sai;
- na Expedição: ícone de aviso no card e no cartão do celular, e o texto inteiro na lista e na janela **Despachar pedido**.

As instruções de entrega não são copiadas quando o pedido é duplicado nem quando se cria um complemento: escreva de novo no pedido novo, se valerem para ele.

### Escrever o que sai impresso na nota (quadro Notas fiscais)

1. Abra o pedido e clique na aba **Produção / Expedição / Notas**.
2. No quadro **Notas fiscais**, o último da aba, escreva em **Observação para a nota fiscal** o texto que a nota precisa levar. Exemplo: nome do projeto e número de captação da Lei Rouanet ("Projeto Festival de Inverno - PRONAC 123456").
3. Clique em **Salvar alterações**. Grava também com cobrança ativa (salvamento parcial).

É o mesmo campo do fim do bloco **4. Dados para nota fiscal**, na aba Geral: editar num lugar muda o outro. Embaixo do campo, a tela mostra o tamanho em cada nota (NF-e até 5.000 caracteres contando o "Pedido N"; NFS-e até 2.000) e fica vermelha se passar.

O texto vai para as **Informações Complementares** da NF-e (rascunho criado pelo **Emitir NF-e (produto)**, na linha de baixo do "Pedido N") e da NFS-e (a janela **NFS-e · Pedido** abre com ele), sem apagar o que já sai. Quem fatura revisa antes de emitir e vê o selo **Obs. para a NF** na Fila de faturamento. Nota já emitida não muda. As **Observações e Condições** da aba Geral (bloco 10) continuam internas e não vão para a nota. Detalhes em [Notas Fiscais](notas-fiscais.md) e [Notas Fiscais: NFS-e](notas-fiscais-nfse.md).

### Saber quando o pedido chega em REVISAO ATENDENTE

O pedido passa sozinho para **REVISAO ATENDENTE** quando duas coisas estão resolvidas:

1. As cobranças conferidas cobrem o valor total do pedido, **ao centavo**, com uma cobrança só ou várias. Contam a cobrança paga e a faturada já conferida; cancelada não conta. Conferir uma cobrança que paga só parte do pedido continua permitido, mas o pedido não anda com ela: um pedido de R$ 1.040,00 com R$ 1,00 conferido fica onde está.
2. A arte de todos os modelos está aprovada. Em pedido só com produtos de prateleira a arte é dispensada, e basta o pagamento.

REVISAO ATENDENTE é a conferência final de quem atende: cliente, produtos, quantidades, modelos, numeração, orientação técnica e frete.

### Liberar o pedido para a produção

1. Vá para a lista de Pedidos (menu **Pedidos**).
2. Na linha do pedido, abra o menu **Ações** e clique em **Liberar para Produção**. O item só aparece em pedido em REVISAO ATENDENTE, que não seja avulso e ainda não tenha sido liberado.
3. Leia a janela **Liberar proposta para Produção?**, confira para quem vai o aviso e clique em **Liberar e enviar** ou **Liberar sem enviar**. O aviso só sai depois de a liberação dar certo; se ele falhar, a liberação continua valendo e a janela mostra o motivo e o **Reenviar**. As regras do aviso estão na [lista de Pedidos](pedidos.md).
4. O sistema confere, nesta ordem: o status (REVISAO ATENDENTE), os pagamentos (todos conferidos e, desde 08/12/2026, cobrindo o total ao centavo), o contato do ChatGuru, a arte e a soma dos modelos de cada produto.
5. Se tudo passar, aparece "Proposta liberada" e o pedido muda para **REVISAO PRODUCAO**. Ele entra na tela Produção, em destaque no topo da lista, e fica habilitado para a fila de faturamento.
6. Se algo barrar, aparece "Erro de Validação" com o motivo. Veja "Erros comuns".

Pedido marcado como teste (**Encerrar teste**) pode ser liberado, mas não entra no trabalho da produção: não aparece no painel de Produção, no Kanban, na fila de impressão nem no seletor do Boletim de Entrada, e o Boletim recusa abrir OS para ele ("Pedido de teste: não entra no Boletim de Entrada."), desde 07/11/2026.

Pedido só com produtos de prateleira pode ser liberado pelo próprio sistema, no momento em que é confirmado o pagamento que o cobre por inteiro. As conferências são as mesmas. Se as cobranças conferidas não cobrem o total, a liberação automática é recusada e o chat do pedido diz quanto falta conferir.

### Passar de REVISAO PRODUCAO para EM PRODUCAO

Só vale para pedido que já foi liberado para a produção. Salvar a OS de um pedido em APROVADO, LIBERADO ou REVISAO ATENDENTE não muda o status nem o coloca na tela Produção: a liberação continua sendo feita em **Liberar para Produção**.

1. Na tela Produção (menu **Produção**), clique na linha do pedido para abrir a OS.
2. Confira a **Data Limite de Entrega**, a **Hora do Prazo**, a orientação técnica e os produtos de cada aba de setor.
3. Clique em **Salvar Alterações** (ou **Salvar Boletim**, na primeira abertura).
4. Ao salvar, o pedido que estava em REVISAO PRODUCAO passa sozinho para **EM PRODUCAO**. A mudança fica registrada no Histórico.

### Conferir ou mudar a data e a hora de entrega (OS)

1. Abra a OS pela tela Produção.
2. Os campos **Data Limite de Entrega \*** e **Hora do Prazo** ficam no quadro azul do **BLOCO 1 — Identificação Comercial**, logo abaixo das abas de setor.
3. Na abertura da OS a data vem calculada: conta a partir do dia em que o pedido foi liberado para a produção, somando o maior prazo em dias úteis entre os produtos do pedido (sábado, domingo, feriado e dia sem expediente não contam). Se nenhum produto tem prazo cadastrado, o campo vem vazio e precisa ser preenchido.
4. Cada setor tem o seu boletim, com o seu prazo e a sua hora. Em boletim novo, a hora já vem com a hora de corte do tipo de transporte do pedido, definida em Configurações → Fretes; sem categoria de frete, o campo fica vazio. Clicar em outra aba de setor mostra o prazo daquele setor.
5. Para alterar, mude a data ou a hora e clique em **Salvar Alterações**. Sem a permissão de editar data, os dois campos aparecem travados, com o aviso do motivo.

### Imprimir a OS

1. Depois de salvar a OS, o sistema pergunta **Abrir para imprimir?**. Clique em **Abrir para imprimir** (ou **Abrir os N setores**, quando há mais de um setor). O documento abre em nova aba.
2. Se o pedido já foi impresso antes, a pergunta vira **Reimprimir o boletim?** e ganha a opção **Abrir só [setor]**.
3. **Agora não** fecha a janela. O boletim já está salvo.
4. A qualquer momento, use **Imprimir OS · [setor]** no cabeçalho da OS, ou **Imprimir OS (PDF)** no menu **Ações** da tela Produção. O aviso "Gerando o PDF na nova aba" indica que o arquivo está sendo montado.
5. Não existe mais PDF reduzido da OS: saiu do sistema em 28/10/2026, porque a produção não o usava.

### Escaninho de encontro (pedido composto)

A produção tem 28 escaninhos para juntar as partes de um **pedido composto**, que é o pedido com itens em dois ou mais setores. O setor que termina primeiro deixa a sua parte no escaninho, e a Expedição só recebe o pedido completo.

1. Na primeira vez que o PDF da OS de um pedido composto é gerado, o sistema escolhe o **primeiro escaninho livre**, nesta ordem: ÁGUIA AMERICANA, ALCE, ANTA, ARRAIA, BALEIA AZUL, BISÃO, CAMELO, CROCODILO DO NILO, DRAGÃO DE KOMODO, ELEFANTE AFRICANO, GIRAFA, GORILA, HARPIA, HIPOPÓTAMO, LEÃO, LOBO, LONTRA, LULA COLOSSAL, MORSA, ONÇA PINTADA, ORCA, PANDA, RINOCERONTE BRANCO, SUCURI, TARTARUGA, TIGRE, URSO PARDO e URSO POLAR.
2. O nome sai numa tarja verde logo depois do bloco CLIENTE / EVENTO / VENDEDOR e antes do primeiro produto. Embaixo dela vêm as caixas do que os outros setores produzem (**O restante do pedido - nao produzir aqui**). Na tarja:
   - à esquerda, em letra menor, o texto fixo **Escaninho de encontro das OS.**;
   - à direita, em caixa alta e negrito, o nome do escaninho (por exemplo, **ÁGUIA AMERICANA**).
3. Todos os boletins do pedido, um por setor, mostram o mesmo escaninho. Reimprimir não troca o escaninho.
4. O escaninho é liberado quando o **último setor** do pedido marca a fase **Pronto** (CONCLUIDO) no painel da produção: as partes já se juntaram e o escaninho pode ser esvaziado, sem esperar a Expedição. O **despacho na Expedição** e o **cancelamento** continuam liberando, como reserva (por exemplo, pedido despachado sem a fase marcada). Se um setor for reaberto depois, o pedido não volta para o escaninho sozinho; uma nova impressão da OS escolhe de novo o primeiro escaninho livre. Liberado, o escaninho volta a ser o primeiro candidato pela ordem: o próximo pedido composto o recebe, sem esperar a lista chegar ao fim.
5. Com os 28 ocupados, a tarja fica **vermelha**, como alerta, e mostra **SEM ESCANINHO LIVRE** à direita, no lugar do nome, e nada é bloqueado. A próxima impressão do mesmo pedido tenta de novo.
6. Pedido de um setor só não tem tarja.

### Tirar um pedido da produção

1. **Retirar da Produção** (menu de ações do pedido ou da lista de Pedidos): Retirar da Produção **devolve o pedido ao atendente**: ele sai da fila de Produção e o status volta para REVISAO ATENDENTE, juntos. Só vale em pedido em REVISAO PRODUCAO que ainda não tem OS; de EM PRODUCAO em diante, ou com OS, quem devolve o pedido é a produção e o sistema recusa com essa mensagem. Antes de retirar, uma janela explica o que acontece (o foco fica em **Cancelar**), e o nome de quem retirou e a data ficam registrados. Retirar de novo um pedido que já voltou ao atendente não grava nada.
2. **Voltar para Revisão Atendente** (tela Produção, menu **Ações**): tira o pedido da produção e volta o status para REVISAO ATENDENTE. Depois é preciso liberar de novo. O nome de quem devolveu fica registrado.
3. Pedido com **nota fiscal emitida** (NF-e ou NFS-e autorizada, de produção, inclusive nota de remessa) não volta ao atendente: o item aparece desligado, com "(nota emitida)", e ao passar o mouse mostra qual nota trava. Cancele a nota em Fiscal › Notas Fiscais e a ação volta a funcionar. Nota cancelada, com erro, pendente ou de homologação não trava. Vale para as duas ações acima.

### Ler o histórico (aba Histórico)

1. Abra o pedido e clique na aba **Histórico**.
2. O primeiro quadro é a **Timeline da proposta**. Ela mistura, em ordem de data:
   - mensagens escritas pela equipe, com o nome de quem escreveu, o setor e a data e hora;
   - registros automáticos, em uma faixa centralizada com o rótulo **Sistema**, **Financeiro** ou **Produção**, a data e a hora, e a origem (quem fez e em que frente).
3. Abaixo fica **Auditoria e Movimentos de Crédito**, com as colunas **Data**, **Tipo do Fluxo**, **Valor**, **Origem**, **Observação / Justificativa** e **Status / Auditoria**. Sem movimentos, aparece "Nenhum movimento financeiro registrado".

O que a timeline registra: as cobranças criadas para o pedido (com o usuário que criou), as mudanças automáticas de status (por exemplo, de REVISAO PRODUCAO para EM PRODUCAO ao salvar a OS), a troca do cliente do pedido e as mensagens e anexos enviados pela equipe.

O que a tabela de movimentos mostra em **Tipo do Fluxo**: **Pendência Aberta**, **Crédito Utilizado**, **Débito Recebido**, **Devolução**, **Bonificação**, **Baixa de Débito**, **Pendência Cancelada**, **Estorno** e **Crédito Gerado**. Movimento cancelado aparece riscado, com o selo **CANCELADO**, quem cancelou e quando; os demais mostram **ATIVO**.

### Escrever no histórico

1. No rodapé da timeline, escreva no campo "Escreva uma mensagem interna (Shift + Enter para pular linha)...".
2. Para avisar alguém, digite @ e escolha a pessoa na lista.
3. Para anexar, clique no clipe. Entram imagens, PDF, Word, Excel, ZIP, RAR e texto, com até 10 MB cada.
4. Clique no botão de enviar.

As mensagens são internas: o cliente não vê.

## Regras e bloqueios

- Não dá para liberar para a produção um pedido que não esteja em REVISAO ATENDENTE. Proposta avulsa não vai para a produção.
- Não dá para liberar enquanto houver pagamento ativo não confirmado, nem sem nenhum pagamento confirmado. Pagamento cancelado não conta.
- Não dá para liberar enquanto o status da arte do pedido não for APROVADO.
- Não dá para liberar enquanto a quantidade de algum produto for diferente da soma dos modelos dele. Produto sem nenhum modelo também barra, inclusive produto de prateleira. Produto removido do pedido não é conferido.
- As conferências da liberação rodam no servidor. Não há como pular nenhuma pela tela.
- A liberação automática de pedido de prateleira passa pelas mesmas conferências. Se for recusada, o pedido fica em REVISAO ATENDENTE e a liberação é feita pelo botão, depois de acertar o que faltou.
- Liberar de novo um pedido que voltou atualiza a data de liberação. O prazo de entrega calculado na OS conta a partir dessa data.
- Não dá para salvar a OS sem a **Data Limite de Entrega**.
- Em OS que já existe, a data e a hora de entrega só mudam com a permissão **Editar Datas de Entrega**. Elas são a promessa feita ao cliente. A trava vale também fora da tela: o sistema recusa a alteração de quem não tem a permissão.
- Na OS que já existe, cliente, quantidades e especificações dos modelos ficam travados. O que se altera lá é a orientação técnica, as observações e, para quem pode, a data e a hora.
- **Imprimir OS** só aparece em pedido liberado para a produção.
- O escaninho de encontro é escolhido e guardado pelo sistema, não pela tela. Dois boletins gerados ao mesmo tempo nunca recebem o mesmo escaninho. Pedido já despachado, cancelado ou com todos os setores prontos não recebe escaninho, e o PDF dele sai sem a tarja. A liberação pela produção pronta é feita pelo banco, na hora em que o último setor é gravado como pronto; se ela falhar, a fase do setor é gravada do mesmo jeito.
- Não dá para ver o histórico de pedido que ainda não foi salvo: a aba mostra "Salve a proposta para visualizar o histórico.".
- O status do pedido que já está na produção não é mais alterado por pagamento ou por arte. De REVISAO ATENDENTE em diante, ele só anda pelas ações da produção e da expedição.

## O que não confundir

- Menu **Produção** e aba **Produção / Expedição / Notas** são coisas diferentes. O menu é a tela da fábrica, com as OS; a aba, dentro do pedido, tem os textos do pedido: orientação técnica, instruções de entrega e observação para a nota fiscal.
- Não existe aba **Boletim** no pedido. O endereço com `tab=boletim` mostra só "Boletim — Aguarde orientações.". O boletim de verdade é a OS, que abre pela tela Produção.
- **Boletim Técnico & Lotes** é o título da aba **Pedido** (a divisão em modelos). Não é o boletim da OS.
- **Orientação técnica de produção** e **Instruções de entrega** são dois campos da mesma aba: o primeiro é para quem fabrica, o segundo é para quem entrega. Os dois saem na OS, em blocos separados.
- **Orientação técnica de produção** (aba Produção / Expedição / Notas) não é **Observações e Condições** (aba Geral). A primeira vai para a OS impressa; a segunda é comercial e não chega à produção.
- **REVISAO ATENDENTE** e **REVISAO PRODUCAO** são etapas seguidas, de pessoas diferentes. Na primeira, o atendente confere e libera; na segunda, a produção confere a OS e, ao salvá-la, o pedido vira EM PRODUCAO.
- **Liberar para Produção** não é **LIBERADO**. LIBERADO é o status de pedido pago, ainda no atendimento; a liberação para a produção é a ação que leva o pedido de REVISAO ATENDENTE para REVISAO PRODUCAO.
- **Retirar da Produção** e **Voltar para Revisão Atendente** fazem a mesma gravação (tiram da fila e devolvem o status para REVISAO ATENDENTE). A diferença é onde valem: retirar é para o pedido em REVISAO PRODUCAO e sem OS; **Voltar para Revisão Atendente**, na tela Produção, é como a produção devolve o pedido que já está em produção.
- **Retirar da Produção** não desfaz um engano de liberação recém-feita: é a ação oposta. Depois de liberar, o menu mostra **✓ Liberada para produção**.
- **Data Limite de Entrega** (OS) não é **Data do Evento** (briefing da aba Artes). A primeira é o prazo da fábrica; a segunda é o dia da festa.
- **Salvar alterações** (pedido) e **Salvar Alterações** (OS) são botões de telas diferentes. O da OS é o que move o pedido para EM PRODUCAO.
- **Timeline da proposta** (aba Histórico) e **Ver chat interno** mostram as mesmas mensagens. Não são dois históricos.
- A tabela **Auditoria e Movimentos de Crédito** não é a lista de cobranças do pedido. Ela mostra só os movimentos de crédito e débito do cliente gerados por este pedido; as cobranças ficam na aba **Pagamentos**.
- **Escaninho de encontro** não é o **setor** do boletim. O setor diz quem fabrica aquela página; o escaninho diz onde as partes de todos os setores se juntam antes da Expedição.
- A aba **Revisão** da OS não está disponível na tela. A saída do pedido para a expedição é feita pela tela Expedição.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Escolha o contato do pedido na aba Geral (Conversas do WhatsApp). Cliente sem conversa: cadastre a conversa no ChatGuru." | Desde 14/11/2026 a liberação exige um contato do ChatGuru no pedido, e ele não tem. Com uma única conversa do cliente no ChatGuru a liberação a grava sozinha (16/11/2026); a recusa fica para cliente com duas ou mais conversas, ou nenhuma. | Marque a conversa no bloco **3. Contatos do pedido** da aba Geral. Sem conversa no ChatGuru, peça ao atendimento para abrir a conversa com o código do cliente no nome. |
| "Status precisa ser REVISAO ATENDENTE." | O pedido mudou de status antes de você confirmar a liberação. | Atualize a lista e confira o status. |
| "Pendências financeiras. Todos os pagamentos ativos precisam estar confirmados (Paid/A Vencer) e deve haver pelo menos um." | Há cobrança ativa ainda não confirmada, ou nenhuma cobrança confirmada. | Confirme o pagamento na Conferência ou cancele a cobrança que sobrou, e libere de novo. |
| "Falta conferir R$ X de R$ Y (conferido R$ Z). O pedido só vai para a produção quando as cobranças conferidas cobrem o total." | Desde 08/12/2026 as cobranças conferidas precisam somar o total do pedido, ao centavo. Todas estarem conferidas não basta (caso 26226: R$ 1,00 conferido num pedido de R$ 1.040,00). | Gere e confira a cobrança do que falta, ou acerte o total do pedido, e libere de novo. |
| "Pendências de arte. Todas as artes devem estar com status APROVADO." | O status da arte do pedido não é APROVADO. | Aguarde a aprovação da arte. Veja a aba **Artes**. |
| "A quantidade vendida não bate com a soma dos lotes. Acerte os lotes antes de liberar para produção:" seguido de "Produto X: vendido N, lotes somam M" | A quantidade de um produto é diferente da soma dos modelos, ou o produto não tem modelo. | Acerte os modelos na aba **Pedido** e grave. |
| "Proposta já está liberada para produção." | Outra pessoa (ou o sistema) já liberou. | Nada a fazer. O pedido já está na produção. |
| "Propostas avulsas não vão para produção." | O pedido é avulso. | Nada a fazer. |
| **Liberar para Produção** não aparece no menu | O pedido não está em REVISAO ATENDENTE, é avulso ou já foi liberado, ou o seu perfil não tem a permissão **Liberar para Produção**. | Confira o status. Se faltar pagamento ou arte, resolva antes. Se for permissão, peça a quem tem. |
| "Sem permissão para liberar para produção (propostas.release_producao)." | Seu perfil não tem a permissão **Liberar para Produção**. | Peça a liberação a quem tem a permissão. |
| "Data e hora de entrega só podem ser alteradas por um administrador. ..." | A OS já existe e o seu perfil não tem a permissão de editar data. | Peça a um administrador para ajustar, ou para incluir a permissão **Editar Datas de Entrega** no seu perfil. |
| "Formulário Incompleto" — "A data de entrega prevista é obrigatória." | A OS foi salva sem a **Data Limite de Entrega**. | Preencha a data e salve. |
| "Erro ao gerar PDF da OS" | O PDF não pôde ser gerado; o motivo vem no aviso. | Leia o motivo. Confira se o pedido está liberado para a produção e tente de novo. |
| "O navegador bloqueou a aba" | O navegador barrou a abertura do PDF. | Clique em **Abrir o documento em nova aba**, na própria janela, ou libere os pop-ups para o sistema. |
| O botão **Imprimir OS** não aparece | O pedido não está liberado para a produção, ou falta a permissão de imprimir. | Confira a liberação e a permissão **Imprimir OS (PDF de produção)**. |
| "Salve a proposta para visualizar o histórico." | O pedido ainda não foi salvo. | Salve o pedido. |
| "Arquivo muito grande" — "O arquivo "..." excede o limite de 10MB." | O anexo do chat passa de 10 MB. | Reduza o arquivo. |
| "Tipo não suportado" — "O tipo de "..." não é permitido no chat." | O tipo do arquivo não é aceito no chat. | Envie em PDF, imagem, Word, Excel, ZIP, RAR ou texto. |
| "Boletim — Aguarde orientações." | O endereço foi aberto com `tab=boletim`, que não tem conteúdo. | Abra a OS pela tela Produção. |
| "This page couldn't load" | Erro de carregamento da página. | Recarregue uma vez. Se repetir, avise o suporte com o número do pedido, o endereço da página e a hora. Veja a seção abaixo. |

### A página do boletim mostra "This page couldn't load"

É um erro de carregamento da página: a tela não chegou a abrir. Não é bloqueio de permissão nem depende do status do pedido.

Causa já vista: uma data inválida no pedido, por exemplo ano com 5 dígitos na data do evento da aba **Artes**. Hoje o sistema trata esse caso e a tela abre. Outras causas não estão mapeadas.

O que fazer:

1. Recarregue a página uma vez.
2. Se repetir, avise o suporte com o número do pedido, o endereço da página e a hora em que aconteceu.
3. Não tente outras abas nem limpe o cache do navegador: isso não resolve e atrasa o diagnóstico.

## Veja também

- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Geral](proposta-geral.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: aba Artes](proposta-artes.md)
- [Proposta: aba Pedido (Boletim Técnico & Lotes)](proposta-pedido.md)
- [Pedidos (lista)](pedidos.md)
- [Produção (ordens de serviço)](producao.md)
- [Expedição](expedicao.md)
- [Conferência](conferencia.md)

## Arquivos de origem

- `src/features/orcamentos/OrcamentoFormPage.tsx`
- `src/features/orcamentos/components/CampoObservacaoNotaFiscal.tsx`
- `src/features/orcamentos/OrcamentosListPageReal.tsx`
- `src/features/orcamentos/components/AvisoProducaoModal.tsx`
- `src/features/orcamentos/components/PropostaChatPanel.tsx`
- `src/features/orcamentos/services/orcamentos.service.ts`
- `src/features/pedidos/lib/instrucoes-entrega.ts`
- `src/features/orcamentos/services/status-engine.service.ts`
- `src/features/orcamentos/lib/divergencia-lotes.ts`
- `src/app/api/orcamentos/liberar-producao/route.ts`
- `src/features/pedidos/BoletimFormPage.tsx`
- `src/features/pedidos/PedidosListPage.tsx`
- `src/features/pedidos/prazo-producao.ts`
- `src/features/pedidos/components/GerarPdfBoletimModal.tsx`
- `src/features/pedidos/components/DevolverRevisaoModal.tsx`
- `src/features/pedidos/services/boletim-propostas.service.ts`
- `src/features/usuarios-perfis/catalogo-permissoes.ts`
- `src/app/api/orcamentos/retirar-producao/route.ts`
- `src/features/orcamentos/lib/retirar-producao.ts`
- `src/features/orcamentos/services/retirar-producao.server.ts`
- `src/features/orcamentos/components/RetirarProducaoModal.tsx`
- `src/features/pedidos/lib/escaninho.ts`
- `src/features/pedidos/pdf/OsPdfDocument.tsx`
- `src/app/api/pedidos/imprimir-os/route.ts`
- `supabase/migrations/20261117c_escaninhos_encontro.sql`
- `supabase/migrations/20261125_escaninho_libera_producao_concluida.sql`

> **Mudança desta revisão:** 09/10/2026 — nova seção sobre a página que mostra a mensagem This page could not load: é erro de carregamento, com a causa já vista (data inválida no pedido, tratada no commit `6693958`) e o que fazer.

> **Mudança desta revisão:** 27/10/2026 — no BLOCO 2 da OS o campo aparece como **Instruções de fabricação · sai na OS impressa** e o texto digitado sai em vermelho, negrito e letra grande, na tela e nos dois PDFs da OS. Só exibição: a gravação, o campo da aba Produção / Expedição / Notas e as Instruções de entrega não mudaram.

> **Mudança desta revisão:** 17/11/2026 — pedido composto (dois ou mais setores) ganha o **escaninho de encontro** no PDF da OS: o primeiro dos 28 escaninhos livre, na primeira impressão, liberado no despacho da Expedição ou no cancelamento. A tarja vermelha e as caixas dos outros setores subiram para logo depois do bloco CLIENTE / EVENTO / VENDEDOR. O resto do PDF não mudou. No mesmo dia, a tarja ganhou dois lados: o texto **Escaninho de encontro das OS.** em letra menor à esquerda e o nome (ou **SEM ESCANINHO LIVRE**) em caixa alta e negrito à direita; cor e altura iguais.

> **Mudança desta revisão:** 19/11/2026 — a tarja do escaninho passou a ser **verde** quando mostra o nome do escaninho. Com **SEM ESCANINHO LIVRE** ela continua **vermelha**, como alerta. Texto, tamanhos e posição não mudaram.

> **Mudança desta revisão:** 25/11/2026 — o escaninho de encontro passa a ser liberado quando o **último setor** do pedido fica **Pronto** na produção, sem esperar o despacho (a Expedição atrasava e o escaninho ficava preso vazio). Despacho e cancelamento continuam liberando, como reserva. Na mudança, os pedidos que já estavam com todos os setores prontos soltaram o escaninho: GIRAFA (25243), ANTA (25313), DRAGÃO DE KOMODO (25484) e HARPIA (25609).

> **Mudança desta revisão:** 08/12/2026 — o pedido só passa a REVISAO ATENDENTE (e a APROVADO) e só é liberado para a produção quando as cobranças conferidas cobrem o total, **ao centavo**, com uma cobrança ou várias. Antes, com uma cobrança só, bastava ela estar conferida, qualquer que fosse o valor: o 26226 entrou na produção com R$ 1,00 conferido de R$ 1.040,00, e o 25612 foi liberado sozinho, como prateleira, com R$ 4.500 de R$ 6.500. A liberação recusada diz quanto falta conferir; a automática avisa no chat. Conferir cobrança parcial continua permitido. Pedidos já liberados não mudaram.
