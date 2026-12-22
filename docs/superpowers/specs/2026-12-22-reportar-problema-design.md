# Reportar problema: design e plano

Aprovado pelo Everton em 22/12/2026. Construído sem commit; a publicação espera a chave, a migration e o teste dele.

## Para que serve

A diretoria e o Financeiro escrevem o problema do jeito deles. A IA lê o banco, pergunta o que falta e entrega ao Everton um relato. Ele leva o relato ao FalaTom, que escreve o bloco para a sessão (até 22/12/2026 a IA montava o bloco; ver "O relato").

**Não é:** correção automática. A IA não altera nada do negócio e não publica nada.

## Decisões do dono

- Primeira versão só para o Everton; em 22/12 entrou a Edina, para testar, como USUARIO. Os Super Admins são 5, então a trava é Super Admin **e** estar em `chamados_acesso`.
- USUARIO vê só o que é dele, sem **Copiar texto**, sem texto pronto, sem custo e sem mudar status: a tela nem pede esses dados ao banco.
- Modelo trocável por variável (`CHAMADOS_IA_MODEL`); padrão `claude-opus-5-6`.
- Chave própria em `ANTHROPIC_API_KEY_VIBE`, só no servidor.
- Uma pergunta por vez; um chamado por problema; status novo, em andamento e resolvido.
- Chamado só com pedido identificado, ou por ordem expressa da pessoa (ajuste de 22/12, depois do primeiro teste).
- Problema de nota sem pedido: a IA lista as NF-e dos últimos dias com entrada e sugere os pedidos.
- Consultas por lista fechada de funções. Nada de SQL gerado pela IA.

## Abordagens consideradas

1. **Reaproveitar o Maestro (OpenAI).** Menos código, mas mistura chave, custo e regras; o dono pediu separado.
2. **Aba Melhorias das Tarefas com IA.** Aproveita a tela, mas Melhorias é visível a todo administrador.
3. **Módulo próprio, reaproveitando a consulta de pedido e o manual do Maestro.** Escolhida.

## Como funciona

| Peça | Arquivo | Responsabilidade |
|---|---|---|
| Banco | `supabase/migrations/20261222c_chamados_reportar_problema.sql` | tabelas, RLS, bucket e as funções de acesso, trava e gravação do turno |
| Trava de leitura | `src/features/chamados/lib/cliente-leitura.server.ts` | conexão que só deixa passar GET em tabelas da lista |
| Consultas | `src/features/chamados/lib/consultas.server.ts` | a lista fechada de funções que a IA pode chamar |
| Laço da IA | `src/features/chamados/lib/ia.server.ts` | chama a Anthropic, executa consultas, soma tokens, respeita prazo e tetos |
| Resposta | `src/features/chamados/lib/resposta.ts` | formato obrigatório da resposta e a validação dela |
| Relato | `src/features/chamados/lib/relato.ts` | monta o texto no servidor e junta o que é novo a um relato aberto |
| Conferência | `src/features/chamados/lib/conferencia.ts` | recusa relato sem pedido, sem confirmação ou juntado onde não pode |
| Segredos | `src/features/chamados/lib/segredos.ts` | tira senha, chave e token do relato |
| Rotas | `src/app/api/chamados/` | mensagens, anexos e status |
| Tela | `src/features/chamados/ReportarProblemaPage.tsx` | abas Conversa e Chamados |

### Travas

- **Leitura:** GET no PostgREST roda em transação somente leitura. POST, PATCH, DELETE, RPC, Storage e tabela fora da lista são recusados antes de sair do servidor.
- **Gravação:** as rotas e a IA só gravam em `chamados*`, pelo servidor, com a sessão da pessoa (a RLS vale). A tarefa de cada chamado nasce de um gatilho do banco. A service role toca só o bucket de prints.
- **Conferência:** número citado no chamado que nenhuma consulta confirmou sai marcado como "não conferido no banco".
- **Pedido identificado** (`lib/conferencia.ts`): o servidor recusa chamado sem pedido consultado no banco. A IA tem uma chance de refazer; se insiste, vale uma resposta fixa que pergunta o pedido. A ordem "registrar assim mesmo" só vale se as palavras estão numa mensagem da pessoa.
- **Relato da pessoa:** entra no relato como citação, linha a linha com ">".

### Histórico da conversa

A API liga cada bloco de raciocínio ao prompt, às ferramentas e às mensagens anteriores, e recusa a conversa se algo mudar. Por isso:

- prompt, ferramentas e modelo ficam congelados na conversa (`chamados_conversas.congelado`). Trocar a variável do modelo vale para conversas novas;
- o histórico é gravado como texto, nunca `jsonb`, que reordena chaves;
- a data vai em cada mensagem da pessoa, não no prompt.

### Falhas

- Sem chave: a tela avisa e nada é gravado.
- Prazo estourado: a mensagem e as consultas já feitas ficam gravadas, e **Tentar de novo** continua dali.
- Duas mensagens ao mesmo tempo na mesma conversa: a segunda é recusada.

### Custo

Os tokens de cada chamada somam na conversa, inclusive quando falha. O custo por chamado é o da conversa dividido pelos chamados que ela gerou. Modelo sem preço na tabela mostra só os tokens.

## Chamado vira tarefa

Pedido do Everton em 22/12/2026: ele trabalha pelo painel de Tarefas. Migration `20261222d_chamados_viram_tarefa.sql`.

- `chamados.tarefa_id` aponta para a tarefa atual. Só os gatilhos gravam a coluna.
- Gatilhos em `chamados`: criam a tarefa (no registro e ao reabrir) e levam o status para ela. Gatilhos em `tarefas_equipe`: travam a situação e a levam para o chamado; só agem em tarefa ligada a um chamado.
- Decisões dele: o relato não vai para a tarefa (os administradores veem todas); só o GESTOR muda a situação; reabrir cria tarefa nova e chamado com tarefa não volta para Novo; cancelar a tarefa não mexe no chamado.
- Os chamados 1 e 2 são anteriores e nunca ganham tarefa.
- Se a tarefa falhar, o chamado fica salvo com `tarefa_id` nulo e a tela avisa.
- Abordagem descartada: criar a tarefa na rota. Deixaria chamado sem tarefa se a rota caísse no meio, e a volta (concluir a tarefa) precisaria de gatilho de qualquer jeito.
- Administrador que não é gestor ainda vê **Assumir** e **Concluir** nessas tarefas; o banco recusa e a tela explica. Esconder exigiria abrir a ele quais tarefas vieram de chamado.

## O relato

Pedido do Everton em 22/12/2026, a partir do chamado nº 7 (pedido 26355). Migration `20261222g_chamados_relato.sql`, aplicada antes do código.

- **Saíram:** [Faça], [Não], [Pare se], [Autorização], [Retorne] e a sessão. A IA relata; não propõe solução, não orienta mudar valor e não promete prazo.
- **Formato:** as partes ficam em `chamados.relato` e o texto em `texto_pronto`. A primeira linha é feita na tela, porque o número só existe depois de gravar.
- **Confirmação:** a IA copia em `confirmacao` as palavras da pessoa; o servidor confere se estão na última mensagem e se a IA já tinha falado antes. Prova que a pessoa respondeu, não que o resumo foi bem escrito.
- **Juntar:** só em relato aberto, do próprio autor ou pelo gestor. A regra está no banco (`chamados_juntar_relato`), que também recusa se o relato mudou desde a leitura. O servidor soma números, leituras, textos originais e prints; campo que a IA devolve vazio não apaga o anterior, menos suspeita e pendências, que podem deixar de existir.
- **Formato antigo:** `tipo` nulo. Esses chamados não mudam e não recebem acréscimo. As conversas deles têm o prompt congelado e pediriam o bloco, então ficaram só para consulta (409 `FORMATO_ANTIGO`).
- **Segredos:** a troca é por padrão de texto (chave conhecida, JWT, "senha: x"). Reduz o risco; senha solta, sem a palavra perto, passa.
- **Descartado:** guardar o relato como mais um texto livre. Juntar dois textos dependeria da redação da IA, e um ponto citado poderia sumir.

## Fora desta versão

Histórico de quem alterou o quê (`audit.logs_v2` é fechado para usuários), aviso de chamado novo, PDF como anexo e acesso de quem não é Super Admin.

## Plano de execução

- [x] Migration, provada num Postgres local descartável (RLS por papel)
- [x] Trava de leitura e consultas, com teste
- [x] Resposta, texto pronto e custo, com teste
- [x] Laço da IA, com teste usando um modelo falso
- [x] Rotas, com teste de permissão
- [x] Tela, menus e trava da página
- [x] Manual, `tsc`, `eslint`, `build` e prova de tela
- [x] Migration aplicada, RLS provada com rollback e teste do dono com a chave (22/12/2026)
- [x] Publicar (324b829e, 22/12/2026)
- [x] Ditado por microfone (`hooks/useDitado.ts`): ditado do navegador em pt-BR, só preenche o campo, sem envio automático e sem áudio no Vibe. Voz testada pelo dono no Chrome em 22/12/2026; no Edge o navegador responde erro de rede, e o aviso manda usar o Chrome
- [x] Chamado vira tarefa (migration 20261222d, aplicada em 22/12/2026)
- [x] Relato no lugar do bloco (migration 20261222g), com teste e prova pelo chamado nº 7, sem gravar
