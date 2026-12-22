---
name: erp-ideal-task
description: Investiga ou executa tarefas do ERP Ideal com escopo mínimo, evidências objetivas e validação obrigatória.
argument-hint: "[problema, erro, tarefa ou relatório]"
disable-model-invocation: true
---

Trabalhe no ERP Ideal sobre esta solicitação:

$ARGUMENTS

## Regra principal

Resolva uma tarefa principal por vez.

Não faça levantamento amplo quando o problema já estiver localizado.
Não apresente várias alternativas quando uma solução segura for suficiente.
Não transforme uma correção pontual em refatoração ou revisão geral do módulo.

## Escolha obrigatória do modo

Escolha somente um modo:

### Correção direta

Use quando:
- a causa já estiver comprovada;
- o comportamento esperado estiver claro;
- a alteração puder ser descrita objetivamente;
- não houver decisão sensível pendente.

Nesse caso:
- leia somente os arquivos diretamente envolvidos;
- confirme a causa no código;
- faça o menor diff possível;
- preserve autenticação, permissões, cálculos e fluxos existentes;
- não crie arquitetura, fallback ou abstração nova sem necessidade;
- valide a correção.

Não produza plano longo antes de editar.

### Diagnóstico

Use somente quando faltar informação indispensável.

Nesse caso:
- não altere arquivos ou dados;
- leia o fluxo existente;
- identifique a causa real;
- informe arquivos e funções envolvidos;
- retorne um plano curto e único;
- pare antes da implementação.

Não misture diagnóstico e execução.

## Fonte oficial

Quando a tarefa depender de arquitetura, permissões, segurança ou regra de negócio:

1. leia `docs/DOCUMENTATION_INDEX.md`;
2. consulte somente o documento vigente do domínio;
3. confirme o comportamento no código real.

Não use `docs/history` ou `docs/_archive` como estado atual.
Não invente arquivos, tabelas, campos, funções ou regras.
Se documentação e código divergirem, informe a divergência.

## Segurança

Não altere schema, migration, trigger, RPC, view, RLS, Edge Function, n8n ou permissões sem necessidade comprovada e autorização explícita.

Para banco:
- prefira SELECT;
- não execute UPDATE ou DELETE sem autorização;
- não faça testes financeiros ou fiscais reais;
- não exponha tokens, chaves ou credenciais.

Não confunda:
- `public.boletos` com `public.pagamentos_v2`;
- proposta com pagamento;
- orçamento com cobrança;
- NF-e com NFS-e.

## Controle de escopo

Ignore melhorias sem relação direta com a tarefa.

Quando encontrar outro problema:
- registre apenas uma linha em “Risco separado”;
- não corrija junto;
- não continue investigando, salvo se ele impedir a tarefa atual.

Use histórico do Git somente quando necessário para confirmar regressão recente.

## Validação obrigatória

Execute a verificação mínima adequada:
- teste específico, lint ou typecheck;
- build somente quando necessário;
- cenário principal;
- cenário de bloqueio ou erro;
- confirmação de ausência de regressão direta.

Não declare sucesso sem informar o comando executado e o resultado.

## Resposta final

Use no máximo estas seções:

**Resultado:** corrigido, diagnóstico concluído ou bloqueado.

**Causa:** até 3 frases.

**Alterações:** arquivos modificados e resumo objetivo.

**Validação:** comandos executados e resultados.

**Risco restante:** somente quando existir.

Não reproduza toda a investigação, logs extensos ou conteúdo completo dos arquivos.