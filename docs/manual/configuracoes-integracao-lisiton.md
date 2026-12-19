# Integração Lisiton

> **Última revisão:** 19/12/2026
> **Caminho no menu:** Configurações → Integração Lisiton
> **Endereço:** `/configuracoes/integracao-lisiton`

## Para que serve

O sistema da Lisiton (cliente 8469) cria pedidos direto no Vibe, pela API, e manda ao cliente final o link de pagamento PIX. Esta tela define em qual empresa esses pedidos nascem: Ideal Gráfica, Ideal Birô ou E3 Brindes. Hoje é a E3 Brindes. Ela também guarda os domínios de onde a Lisiton pode mandar o link dos documentos do pedido.

## Quem acessa

- Administrador e Super Administrador.
- Quem tem a permissão **Configurar Integrações** no perfil.
- Os demais não veem o item **Integração Lisiton** no menu Configurações nem o cartão na página e, se abrirem o endereço, recebem acesso negado.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Empresa dos próximos pedidos** | Centro da tela | Lista as três empresas; marque uma. |
| **Salvar empresa** | Abaixo da lista | Grava a empresa escolhida. Só fica ativo quando a escolha é diferente da atual. |
| **Domínios permitidos para os documentos** | Segundo quadro | Lista dos domínios aceitos no link com a nota e a etiqueta/minuta do pedido. Um por linha, sem https e sem barra. |
| **Salvar domínios** | Abaixo da lista de domínios | Grava a lista. Só fica ativo quando ela mudou. |

## Passo a passo

### Trocar a empresa dos pedidos da Lisiton

1. Abra **Configurações** e clique em **Integração Lisiton**.
2. Confira a **Empresa atual** e quem a definiu.
3. Em **Empresa dos próximos pedidos**, marque a empresa nova.
4. Clique em **Salvar empresa**. Aparece "Empresa da integração trocada".

### Liberar um domínio para os documentos

1. Em **Domínios permitidos para os documentos**, escreva o domínio numa linha (exemplo: `documentos.exemplo.com.br`).
2. Clique em **Salvar domínios**. Aparece "Domínios salvos".
3. Para tirar um domínio, apague a linha e clique em **Salvar domínios**. Os pedidos já criados continuam com o link.

## Regras e bloqueios

- Link dos documentos: só https e só de domínio da lista, comparado por inteiro (o subdomínio conta como outro domínio). Com a lista vazia, o pedido que traz o link é recusado; o pedido sem link é criado normalmente.
- O link aceito vira o botão **Documentos** na [Expedição](expedicao-despacho.md). Ele não se troca depois de criado o pedido.
- A troca vale para os pedidos criados **depois** dela. Os pedidos já criados continuam na empresa em que nasceram.
- O pedido criado pela API é sempre:
  - do cliente Lisiton, que também é a pagadora: a cobrança PIX sai para ela;
  - sem nota fiscal: o despacho sai sem nota;
  - com o cliente final só para a entrega: o endereço é dele, e a etiqueta, a Declaração de Conteúdo e a pré-postagem dos Correios saem com o nome, o documento e o telefone dele (sem telefone, vai o da Lisiton);
  - com o cadastro do cliente final completado só no que está vazio: se ele já existe, a API grava o telefone enviado quando ele não tem nenhum telefone e o e-mail quando não tem e-mail. Nada já preenchido é trocado, e nome, documento e endereços ficam como estão;
  - sem vínculo comercial do cliente final com a Lisiton: ele não aparece como opção de pagador. Os vínculos criados antes de 27/11/2026 continuam;
  - da vendedora Lisiane Colbeich;
  - FOB ou retirada no balcão, com frete zero e preço do cadastro de cada produto;
  - com as conversas da Lisiton no ChatGuru, a da Lisiane como principal.
- Os produtos aceitos são só os de prateleira da Lisiton (9000, 9002, 9003, 9004, 201 e 202). Por isso, depois do PIX pago e conferido, o pedido vai sozinho para REVISAO PRODUCAO, sem passar pela revisão do atendente.
- Na proposta, o pedido criado pela API aparece com "Pedido criado pela Integração Lisiton" na observação e no chat.
- Os textos que a Lisiton manda chegam em três lugares diferentes da proposta:

| O que a Lisiton manda | Onde a Ideal vê |
|---|---|
| Observação | Aba Geral, bloco **Observações e Condições**, depois de "Observação da Lisiton:". Fica numa linha só e não chega à produção. |
| Orientação de produção (cor, numeração, corte, acabamento) | Aba Produção, **Orientação técnica de produção**. Sai também no Bloco 2 do boletim e nos dois PDFs da OS. |
| Instruções de entrega (horário, contato, ponto de referência) | Aba Produção, **Instruções de entrega**. Sai também nos cards da Expedição, na janela **Despachar**, no boletim e nos PDFs da OS. Não sai na etiqueta. |

  A orientação e as instruções chegam com as quebras de linha que a Lisiton mandou e vão até 1.000 caracteres cada uma; acima disso, a API recusa o pedido inteiro. Depois de criado o pedido, os dois textos se corrigem na aba Produção ou no boletim, como em qualquer pedido.

- A API não cancela pedidos. Para cancelar um pedido da Lisiton, cancele pelo Vibe, como qualquer pedido.

## O que não confundir

- **Integração Lisiton** é esta tela. **Integrações**, logo abaixo no menu e marcada "em breve", é outra tela, que ainda não existe.
- **Esta tela** escolhe a empresa dos pedidos novos da API. **A empresa de um pedido já criado** se troca na própria proposta, como em qualquer pedido.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Você não tem a permissão Configurar Integrações." | O perfil não tem a permissão. | Peça a um administrador. |
| "Domínios não salvos" | Um dos domínios foi escrito com https, barra ou outro caractere inválido, ou a lista passa de 20. | Deixe só o domínio em cada linha. |
| "Não foi possível ler a configuração da integração." | Falha de leitura no banco. | Recarregue a página. |

## Veja também

- [Despacho na Expedição](expedicao-despacho.md) (o aviso de pedido pronto da Lisiton vai para as duas conversas)
- Contrato da API para o sistema da Lisiton: `docs/api/lisiton-criar-pedido.md`

## Arquivos de origem

- `src/app/(erp)/configuracoes/integracao-lisiton/page.tsx`
- `src/app/(erp)/configuracoes/page.tsx`
- `src/constants/navigation.ts`
- `src/features/integracoes/lisiton/`
- `src/app/api/v1/lisiton/pedidos/route.ts`
- `supabase/migrations/20261127_lisiton_api_criar_pedido.sql`
- `supabase/migrations/20261127c_lisiton_sem_vinculo_cliente_final.sql`
- `supabase/migrations/20261127d_lisiton_completa_contato_cliente_final.sql`
- `supabase/migrations/20261130i_lisiton_url_documentos.sql`
- `supabase/migrations/20261219a_lisiton_orientacao_producao.sql`
- `src/features/expedicao/lib/cliente-final-integracao.server.ts`
- `src/app/api/expedicao/documentos-lisiton/route.ts`
