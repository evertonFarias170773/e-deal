# Reportar problema: contar um erro e gerar o relato

> **Última revisão:** 23/12/2026 (a IA passa a ler o Histórico do pedido e a Conta Corrente do cliente; caso 26796). 22/12/2026 (o chamado passa a trazer um relato)
> **Caminho no menu:** Reportar problema (item direto do menu lateral, entre Tarefas e Maestro)
> **Endereço:** `/reportar-problema`
> **Acesso:** somente administradores

## Para que serve

Você conta, em uma conversa, o que está errado no Vibe, do jeito que falaria, e pode colar prints. Uma inteligência artificial (IA) consulta os pedidos, as cobranças e as notas que você citou, pergunta o que faltar, mostra um resumo para você confirmar e registra o chamado com um **relato**: o que você fez, o que aconteceu, o que esperava e o que o banco mostra. O Everton leva o relato para quem vai investigar.

A IA só consulta e relata. Ela não muda pedido, cobrança, nota nem cadastro, não propõe solução e não promete prazo.

Cada chamado registrado vira, sozinho, uma tarefa no painel [Tarefas](tarefas.md) de quem cuida dos chamados. Quem cria a tarefa é o Vibe, não a IA.

## Quem acessa

- Nesta primeira versão, o Everton (cuida dos chamados) e a Edina (só conversa). Ser Administrador ou Super Administrador não basta: é preciso estar na lista de acesso da aba.
- Quem não está na lista não vê o item no menu e, se abrir o endereço, encontra "Acesso Negado".
- A lista de acesso não tem tela: incluir alguém é feito no banco, com autorização do Everton.
- Há dois níveis:
  - quem só conversa vê as próprias conversas e os próprios chamados, com o que aconteceu, o que esperava e o status. Não tem **Copiar relato**, custo nem troca de status;
  - quem cuida dos chamados vê todos, na aba **Chamados**, copia e baixa o relato, vê o custo e muda o status.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Conversa** | Abas no topo | Mostra o chat |
| **Chamados** | Abas no topo, só para quem cuida dos chamados | Mostra a lista de chamados |
| **Nova conversa** | À esquerda do chat (no celular, acima) | Começa um assunto do zero |
| Título da conversa | Lista abaixo de **Nova conversa** | Reabre uma das suas 30 conversas mais recentes |
| Ícone de imagem (texto: "Anexar print") | Ao lado do campo de escrever | Escolhe um print no computador |
| Ícone de microfone (texto: "Falar") | Ao lado do ícone de imagem, nos navegadores que têm ditado | Escreve no campo o que você fala. Enquanto ouve, fica vermelho (texto: "Parar de ouvir") |
| **Descreva o problema** | Campo de escrever | Onde você conta o problema. Enter envia; Shift + Enter pula linha; Ctrl+V cola o print |
| Ícone X (texto: "Tirar print") | Sobre a miniatura do print | Tira o print antes de enviar |
| **Enviar** | À direita do campo | Manda a mensagem |
| **Tentar de novo** | Faixa amarela, quando a resposta falhou | Continua de onde parou, sem escrever outra vez |
| **Copiar relato** | No chamado, só para quem cuida dos chamados | Copia o relato inteiro, em texto puro, com número, data e hora |
| **Ver relato** / **Fechar relato** | No chamado, só para quem cuida dos chamados | Mostra ou esconde o relato |
| **Baixar relato e prints (N)** | No chamado, só para quem cuida dos chamados | Baixa o relato em um arquivo de texto e os N prints dele. Sem print, o botão é **Baixar relato** |
| **Copiar texto** / **Ver texto** | Nos chamados do formato anterior | Copia ou mostra o texto como foi registrado |
| **Abrir conversa** | No chamado, na aba **Chamados** | Abre a conversa que gerou o chamado |
| Lista de status | No chamado, na aba **Chamados** | Muda para **Novo**, **Em andamento** ou **Resolvido** |
| **Novo** / **Em andamento** / **Resolvido** | Topo da aba **Chamados** | Filtra a lista pelo status |
| **Ver todos os chamados** | Topo da aba **Chamados**, quando você chegou por uma tarefa | Sai do chamado aberto e volta para a lista |

## Passo a passo

### Reportar um problema

1. Abra **Reportar problema** no menu.
2. Escreva o que está errado. Se souber, diga o número do pedido, da cobrança (como 26400-D) ou da nota.
3. Se tiver print, cole com Ctrl+V ou use o ícone de imagem.
4. Clique em **Enviar** e espere. A resposta pode levar até um minuto.
5. Se a IA fizer uma pergunta, responda na mesma conversa. Ela pergunta uma coisa por vez. Se não souber, diga que não sabe.
6. Se você não disse o pedido, a IA procura e mostra os pedidos que podem ser. Responda qual é. Sem pedido, o chamado não é registrado (veja abaixo).
7. Antes de registrar, a IA mostra um resumo e pergunta se está certo. Responda "sim" ou corrija. Sem a sua confirmação, nada é registrado.
8. O chamado aparece embaixo, em **Chamados desta conversa**.

Conte também o que já se resolveu: a IA guarda em "Outros pontos citados", e nada se perde.

### Acrescentar algo a um problema já registrado

1. Escreva o que há de novo, na mesma conversa ou em uma **Nova conversa**, com o número do pedido ou do chamado.
2. Se houver relato aberto do mesmo caso, a IA mostra o resumo atualizado. Confirme.
3. O chamado continua com o mesmo número e passa a mostrar "Atualizado em".

Só recebe acréscimo o relato que ainda não está **Resolvido**, e só de quem o abriu ou de quem cuida dos chamados. Fora disso, nasce um chamado novo.

### Falar em vez de digitar

1. Clique no ícone de microfone. Na primeira vez, o navegador pergunta se o site pode usar o microfone: permita.
2. Fale. Aparece "Ouvindo..." e o texto entra no campo, depois do que já estava escrito.
3. Clique no botão vermelho para parar. Depois de um tempo em silêncio, o navegador também pode parar sozinho; o texto fica.
4. Revise, principalmente os números de pedido, cobrança e nota, e clique em **Enviar**.

O ditado nunca envia sozinho: enquanto ele ouve, o campo e o **Enviar** ficam travados.

### Quando você não sabe o número do pedido

1. Conte o que souber: o cliente, o valor, o dia, se teve entrada.
2. A IA procura pelo cliente. Se o problema for de nota, ela também olha as notas de produto (NF-e) dos últimos 3 dias e pode ficar só com as que têm entrada. Para olhar mais longe, diga quantos dias, até 10.
3. Ela mostra os pedidos que podem ser. Responda qual é.
4. Se não der para achar, ou se o problema não for de um pedido (uma tela, um relatório), responda "registrar assim mesmo". O relato avisa que o pedido não foi identificado.

### Perguntar por que os valores não batem

1. Diga o número do pedido e o que está diferente. Exemplo: "a cobrança do 26796 está maior que o pedido, por quê?".
2. A IA compara o pedido, as cobranças e as notas, e lê também o Histórico do pedido e as pendências abertas da Conta Corrente do cliente.
3. Ela conta o motivo com o valor e a data. Se não achar, diz onde procurou.
4. Se quiser registrar, peça: vira relato como qualquer outro.

Ela só explica a diferença. Não orienta mudar preço, frete, cobrança ou nota.

### Mandar vários problemas de uma vez

1. Escreva todos na mesma mensagem.
2. A IA separa e faz um relato para cada um. Ela cuida de um por vez, e cada um tem a sua confirmação.

### Levar o relato ao FalaTom

Só para quem cuida dos chamados.

1. No chamado, clique em **Copiar relato**.
2. Cole no FalaTom, que escreve o bloco para a sessão.
3. Se houver prints, clique em **Baixar relato e prints** e anexe os arquivos. O navegador pode pedir permissão para baixar vários.

O relato traz, nesta ordem: número, data e hora; quem pediu; resumo; tipo (erro ou melhoria); impacto; envolvidos; o que a pessoa fez, o que aconteceu e o que ela esperava; dados lidos do banco, com a hora e a consulta usada; suspeita, não provada; regra dita pela pessoa; o que o agente já orientou; outros pontos citados; o que ficou sem resposta; texto original; e prints.

O relato não diz o que fazer nem como corrigir.

### Acompanhar os chamados

Quem só conversa vê o status no próprio chamado, reabrindo a conversa. A lista abaixo é de quem cuida dos chamados.

1. Abra a aba **Chamados**. Ela começa em **Novo**.
2. Ao começar a resolver, mude o status para **Em andamento**. Ao terminar, para **Resolvido**.

O chamado troca de lista assim que o status muda, e a tarefa dele acompanha:

| Status do chamado | Situação da tarefa |
|---|---|
| **Novo** | Aberta |
| **Em andamento** | Em andamento, com quem mudou o status |
| **Resolvido** | Concluída |

Vale também ao contrário: assumir a tarefa põe o chamado em **Em andamento**, e concluir a tarefa marca o chamado como **Resolvido**.

### Ver quanto custou

Só para quem cuida dos chamados.

1. No chamado, leia a linha com os tokens e o valor em dólar.

O gasto é da conversa. Se ela gerou mais de um chamado, o valor é dividido por igual entre eles.

## Regras e bloqueios

- Até 3 prints por mensagem e 10 por conversa, em PNG, JPEG ou WebP. O print é reduzido antes de ir.
- Até 8.000 caracteres por mensagem e 40 mensagens suas por conversa.
- Uma mensagem por vez: enquanto a IA responde, não dá para mandar outra na mesma conversa.
- O chamado só é registrado com o pedido encontrado no banco, ou quando você manda registrar assim mesmo. Dizer só "não sei" não registra.
- O chamado também só é registrado depois que você confirma o resumo. O Vibe confere se a confirmação está na sua última mensagem.
- Conversa começada antes do relato fica só para consulta. Para continuar o assunto, comece uma **Nova conversa** e diga o número do chamado.
- Chamado registrado antes do relato não muda nem recebe acréscimo: continua com o texto e a sessão que tinha.
- A IA só orienta o uso de tela que está neste manual. Ela não orienta mudar preço, desconto, frete, cobrança ou nota para fechar um valor: isso vira relato.
- "Suspeita, não provada" é palpite da IA. Não trate como causa.
- "Não conferido no banco" quer dizer que o número está no relato ou no print, mas nenhuma consulta o encontrou. Confira antes de agir.
- Do Histórico do pedido, a IA lê as mensagens do sistema e da equipe e os movimentos de crédito. Ela não lê a aprovação de artes. Telefone, e-mail, documento e link escritos ali são retirados antes.
- Cada conversa segue com as consultas que existiam quando começou. Depois de uma novidade da IA, abra uma **Nova conversa** para usá-la.
- Conversa e chamado não podem ser apagados pela tela.
- A tarefa leva o título, o número do chamado, o tipo, a urgência, quem relatou e o pedido. O relato e os prints ficam só no chamado, porque os administradores veem todas as tarefas. Acréscimo ao relato não muda o título da tarefa.
- Chamado de urgência alta vira tarefa de prioridade Alta. Os outros viram Normal.
- Chamado que já tem tarefa não volta para **Novo**.
- Voltar um chamado de **Resolvido** para **Em andamento** cria outra tarefa, porque tarefa concluída não reabre.
- Cancelar a tarefa não muda o chamado: ele continua aberto até alguém mudar o status dele.
- "Sem tarefa no painel" aparece no chamado registrado antes de 22/12/2026 ou quando a tarefa não pôde ser criada. O chamado vale do mesmo jeito; acompanhe por aqui.
- O texto e os prints são enviados à IA da Anthropic para análise. Não mande senha: se for, o Vibe tenta reconhecer senha, chave e token e troca por "[removido: parece senha ou chave]" no relato, mas a mensagem fica na conversa.
- O Vibe não grava áudio: só recebe o texto que você enviar. Para virar texto, a fala é tratada pelo navegador; no Chrome, ela vai para os servidores do Google. Não dite senha.
- Para falar, use o Google Chrome. No Edge o microfone aparece, mas o ditado pode não funcionar. No Firefox não aparece: digite.
- CPF, CNPJ, linha digitável, chave PIX e links de pagamento não são consultados pela IA. O que estiver escrito no print ela consegue ler.

## O que não confundir

- **Reportar problema** x **Maestro**: o Maestro explica como usar o Vibe; aqui você registra o que está errado.
- **Reportar problema** x **Tarefas**: Tarefas é pedido a um colega; aqui o destino é a correção do sistema. O chamado gera uma tarefa, mas criar uma tarefa não gera chamado.
- Conversa x chamado: a conversa é o bate-papo; o chamado é o resultado, um por problema; o relato é o texto do chamado.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "A análise demorou mais que o limite." | O problema exigiu muitas consultas | Clique em **Tentar de novo**: continua do que já foi lido |
| "A resposta anterior ainda está sendo preparada." | A mesma conversa está respondendo, talvez em outra janela | Espere até 2 minutos |
| "Ainda não registrei: ... Falta saber de qual pedido se trata." | O chamado estava sem pedido | Diga o número do pedido ou o cliente, ou responda "registrar assim mesmo" |
| "Antes de registrar, confira se entendi: ..." | Faltou a sua confirmação | Responda "sim" ou corrija o resumo |
| "Esta conversa é do formato antigo e ficou só para consulta." | A conversa começou antes do relato | Abra uma **Nova conversa** e diga o número do chamado |
| "Faltou print" | Um dos prints não baixou | Clique de novo em **Baixar relato e prints** |
| "O navegador bloqueou o microfone." | A permissão foi negada | Clique no ícone ao lado do endereço do site, permita o microfone e tente de novo |
| "Nenhum microfone encontrado." | O computador não tem microfone ligado | Ligue um microfone ou digite |
| "Não ouvi nada." | O navegador não captou fala | Confira o microfone e fale de novo |
| "O ditado funciona melhor no Google Chrome." | Você está no Edge, e ele não conseguiu transcrever a fala | Abra o Vibe no Chrome ou digite |
| "Este chamado já tem tarefa e não volta para Novo." | O chamado já foi para o painel de Tarefas | Use **Em andamento** ou **Resolvido** |
| "A IA ainda não está configurada" | Falta a chave da IA no servidor | Avise o Everton |
| "A IA não aceitou responder a esta mensagem." | A IA recusou o conteúdo | Escreva de outro jeito ou comece outra conversa |
| "A conta da IA está sem crédito." | Acabou o saldo da conta da IA | Avise o Everton |

## Veja também

- [Maestro: perguntar ao assistente](maestro.md)
- [Tarefas](tarefas.md)

## Arquivos de origem

- `src/features/chamados/`
- `src/app/api/chamados/`
- `src/app/(erp)/reportar-problema/page.tsx`
