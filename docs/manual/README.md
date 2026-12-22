# Manual do Vibe

Manual de uso do Vibe, escrito para quem opera o sistema. O Maestro também consulta estas fichas para responder dúvidas de uso.

Cada ficha cobre uma tela ou um fluxo e segue sempre o mesmo formato ([_MODELO.md](_MODELO.md)):

1. última revisão, caminho no menu e endereço;
2. para que serve;
3. quem acessa;
4. botões e ações da tela, com os nomes exatos;
5. passo a passo;
6. regras e bloqueios;
7. o que não confundir;
8. erros comuns;
9. veja também;
10. arquivos de origem (os arquivos de código de onde a ficha saiu).

## Fichas

### Geral

- [Menu lateral e menu do usuário](menu-lateral.md) (chave Testar menu novo, menu colorido por setor)
- [Esqueci minha senha: recuperar o acesso](recuperar-senha.md) (link por e-mail, abre em qualquer navegador ou celular)

### Painéis

- [Dashboard (painel executivo e período de análise)](dashboard.md)
- [Meu desempenho (painel do vendedor)](meu-desempenho.md)

### Pedidos e proposta

- [Pedidos (lista)](pedidos.md)
- [Proposta: visão geral e abas](proposta.md)
- [Proposta: aba Geral](proposta-geral.md)
- [Proposta: aba Orçamento (produtos)](proposta-produtos.md)
- [Proposta: aba Fretes](proposta-fretes.md)
- [Proposta: aba Pagamentos](proposta-pagamentos.md)
- [Proposta: aba Artes](proposta-artes.md)
- [Proposta: aba Pedido (Boletim Técnico & Lotes)](proposta-pedido.md)
- [Proposta: abas Produção / Expedição / Notas e Histórico, e o boletim](proposta-producao-boletim-historico.md)
- [Retrabalho: refazer um pedido](retrabalho.md)

### Clientes

- [Clientes: lista de cadastros](cadastros-lista-de-clientes.md)
- [Cadastros: Recebidos pelo link](cadastros-recebidos-pelo-link.md)
- [Fornecedor: dados de pagamento, dados bancários e PIX](cadastros-fornecedor-dados-de-pagamento.md)

### Produtos

- [Produtos: catálogo e cadastro de produto](produtos-catalogo.md)
- [Produtos: categorias](produtos-categorias-site.md)

### Financeiro

- [Conferência](conferencia.md)
- [Cobrança: Trocar forma de recebimento](cobranca-trocar-forma-recebimento.md) (faturado em aberto para E-Crédito ou E-Permuta, mantendo a nota, mesmo com o pedido entregue)
- [Carteira (contas a receber)](carteira.md)
- [Registro de recebíveis](registro-de-recebiveis.md)
- [Contas a Pagar: lançar título e parcelas](contas-a-pagar.md)
- [Contas a Pagar: notas de fornecedor recebidas pela Focus](contas-a-pagar-notas-recebidas.md) (automação de hora em hora por empresa, ciência da operação, título automático, quadro Notas recebidas)
- [Contas a Pagar: registrar pagamento (baixa), estorno e diferença de valor](contas-a-pagar-pagamentos.md) (comprovante obrigatório, várias parcelas num pagamento, pendência de diferença de valor)
- [Notas fiscais](notas-fiscais.md)
- [Notas fiscais: NFS-e (nota de serviço)](notas-fiscais-nfse.md)
- [Notas fiscais: nota de devolução de venda](notas-fiscais-devolucao.md) (NF-e de entrada 1201/2201 que referencia a venda, itens e quantidades com trava do saldo, sem frete e sem pagamento)

### Relatórios

- [Relatório: Vendas](relatorio-vendas-pagas.md)
- [Relatório: Curva ABC de clientes](relatorio-curva-abc-clientes.md)
- [Relatório: Vendas por cidade](relatorio-vendas-por-cidade.md)
- [Relatório: Pagamento de comissão](relatorio-pagamento-comissao.md)
- [Relatório: Retrabalhos](relatorio-retrabalhos.md)
- [Relatório: Conta Corrente e créditos](relatorio-conta-corrente-creditos.md)
- [Relatório: Conferência de pagamentos](relatorio-conferencia-pagamentos.md)
- [Relatório: Contas a receber](relatorio-contas-a-receber.md)
- [Relatório: Notas fiscais (NF-e e NFS-e)](relatorio-notas-fiscais.md)
- [Relatório: Frete cobrado por transportadora](relatorio-frete-por-transportadora.md)
- [Relatório: Fretes despachados (lista)](relatorio-fretes-despachados-lista.md)
- [Relatório: Produtos por categoria](relatorio-produtos-por-categoria.md)
- [Relatório: Fretes manuais](relatorio-fretes-manuais.md)

### Operação

- [Produção (ordens de serviço)](producao.md)
- [Expedição](expedicao.md)
- [Expedição: despachar e entregar](expedicao-despacho.md)
- [Tarefas](tarefas.md)

### Assistente

- [Maestro: perguntar ao assistente](maestro.md)
- [Reportar problema: contar um erro e gerar o chamado](reportar-problema.md) (chat com prints, chamado pronto para colar no VS Code; só para quem está na lista de acesso)

### Administração

- [Saúde da infraestrutura](saude-da-infraestrutura.md) (só administradores)
- [Integração Lisiton](configuracoes-integracao-lisiton.md) (empresa dos pedidos que a Lisiton cria pela API)
- [Usuários: definir senha provisória](configuracoes-usuarios-senha-provisoria.md) (só Super Administrador; o usuário cria a própria senha no primeiro login)
- [Usuários: desconectar todos](configuracoes-usuarios-desconectar-todos.md) (só Super Administrador; todos entram de novo, quem clicou continua)
- [Contas a Pagar: contas bancárias e categorias](configuracoes-contas-a-pagar.md) (contas de onde as empresas pagam, saldo inicial e plano de categorias)
- [Fretes](configuracoes-fretes.md) (margem da Azul e da VEPPO, fontes ligadas, cidades da VEPPO, unidades da Azul, hora de corte e histórico; permissão **Configurar Fretes**)
- [Dias sem expediente](configuracoes-dias-sem-expediente.md) (dias em que a empresa não trabalha e que não contam no prazo de entrega, como véspera de Natal e férias coletivas; só Super Administrador)

## Como manter

- Toda mudança que o usuário percebe (tela, botão, aviso, fluxo ou regra visível) atualiza a ficha correspondente **no mesmo commit**, com a data nova em "Última revisão". A regra completa está no [AGENTS.md](../../AGENTS.md).
- Mudança só interna (refatoração, desempenho, banco sem efeito na tela) não precisa mexer no manual.
- A seção "Arquivos de origem" de cada ficha diz de quais arquivos de código ela saiu. `node scripts/checar-manual.mjs` lê essas listas e avisa quando um arquivo de origem mudou sem a ficha mudar, e quando há tela alterada que não pertence a nenhuma ficha. Ele só avisa; não bloqueia o commit.
- `node scripts/checar-manual.mjs --origens` confere se as listas ainda apontam para arquivos que existem, e avisa qual ficha passou de 14 títulos `###` ou chegou a 14.
- **Teto de 14 títulos `###` por ficha.** O índice que o Maestro recebe mostra, de cada ficha, o H1, o caminho no menu, o endereço e só os 14 primeiros títulos `###`. Título que passa disso não é visto na escolha da página: o assunto fica escondido, e o Maestro responde que não tem o passo a passo. Mantenha nos `###` o que o usuário procuraria como tarefa ("como faço para…"); subtítulo de referência (blocos de "Botões e ações da tela", por exemplo) vai como `####`. Ficha que não cabe em 14 tarefas é ficha para dividir.
- Tela nova ganha ficha nova, copiada do [_MODELO.md](_MODELO.md) e listada aqui.

## Como escrever

- Língua de usuário: nomes de botões, campos e avisos exatamente como aparecem na tela. Sem nome de tabela, função ou arquivo no texto de uso (os arquivos ficam só na última seção).
- Regras reais, do jeito que o usuário as sente: "Cancelar só uma parcela não deixa relançar."
- Só o que o sistema faz hoje. Na dúvida, confira no código antes de escrever.
- Ficha que só administradores podem ver leva, no cabeçalho, a linha `> **Acesso:** somente administradores`. O Maestro entrega a ficha inteira só a administradores; aos demais, só o aviso de que é restrita.
- Em "O que não confundir", registre os pares que geram dúvida: duas telas, dois botões, dois status ou dois números de nome parecido.
