# Configurações: Fretes

> **Última revisão:** 23/12/2026 (o SEDEX passa a ser cotado direto nos Correios pelo Vibe; novo quadro **Caminho da cotação do SEDEX**, com a chave para voltar ao n8n). 23/12/2026 (a Azul passa a ser cotada direto pelo Vibe, pela loja que despacha; novo quadro **Caminho da cotação da Azul**, com a chave para voltar ao n8n)
> **Caminho no menu:** Configurações → Fretes
> **Endereço:** `/configuracoes/fretes`

## Para que serve

A diretoria ajusta aqui as regras de frete que antes ficavam no código: a margem sobre a Azul e a VEPPO, quais fontes e serviços aparecem, as cidades da VEPPO, as unidades da Azul e a hora de corte de cada transporte. A tela também mostra os clientes com **Pode editar valor do frete** e o histórico de toda mudança.

## Quem acessa

- Só quem tem a permissão **Configurar Fretes** no perfil. O Super Administrador já a tem; o Everton distribui aos outros perfis em **Perfis e Permissões**.
- Ser Administrador não basta. Sem a permissão, o item não aparece no menu e o endereço mostra acesso negado.
- O banco confere a permissão de novo a cada gravação e na leitura do histórico.
- **Pode editar valor do frete** continua sendo trocado só pelo Super Administrador, no cadastro do cliente.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| Interruptor da coluna **Ligado** | **Fontes, serviços e margem** | Liga ou desliga o serviço: Correios SEDEX e PAC, Azul Cargo ECOMM, Standard, Expresso e Premium, VEPPO, Transportadora São Miguel, Motoboy e Transportadora Unesul. |
| Campo **Margem** + **Salvar** | **Fontes, serviços e margem** | Grava a margem em % (de 0 a 100). Só a Azul e a VEPPO têm margem. |
| Interruptor **Cotar a Azul pelo n8n (reserva)** | **Caminho da cotação da Azul** | Desligado, que é o normal, o Vibe cota direto na Azul. Ligado, a cotação volta a passar pelo n8n, como era antes de 23/12/2026. |
| Interruptor **Cotar o SEDEX pelo n8n (reserva)** | **Caminho da cotação do SEDEX** | Desligado, que é o normal, o Vibe cota direto nos Correios. Ligado, a cotação volta a passar pelo n8n, como era antes de 23/12/2026. |
| Campo de hora + **Salvar** | **Hora de corte por tipo de transporte** | Grava a hora de corte do tipo de transporte. |
| **Buscar cidade** e interruptor | **Cidades atendidas pela VEPPO** | Tira a cidade da VEPPO ou a devolve. |
| **Buscar base, nome, cidade ou UF** e interruptor **Elegível** | **Unidades elegíveis da Azul** | Liga ou desliga a unidade de retirada da Azul. |
| **Abrir cadastro** | **Clientes com "Pode editar valor do frete"** | Abre o cadastro do cliente, onde a marca é trocada. |

## Passo a passo

### Mudar a margem de um serviço

1. Em **Fontes, serviços e margem**, digite o novo valor no campo **Margem** do serviço (por exemplo, 18).
2. Clique em **Salvar** na mesma linha.
3. Aparece "Gravado: margem de ... em ...%". A cotação nova usa a margem nova em até 1 minuto.

### Desligar um serviço

1. Em **Fontes, serviços e margem**, clique no interruptor **Ligado** do serviço.
2. Aparece "Gravado: ... desligado". Em até 1 minuto o card some de todas as cotações.

### Voltar a cotar a Azul pelo n8n

Use só se a cotação direta da Azul parar.

1. Em **Caminho da cotação da Azul**, ligue **Cotar a Azul pelo n8n (reserva)**.
2. Aparece "Gravado: Azul cotada pelo n8n (reserva)". Vale para a próxima cotação em até 1 minuto.
3. Para voltar ao normal, desligue o mesmo interruptor.

### Voltar a cotar o SEDEX pelo n8n

Use só se a cotação direta do SEDEX parar.

1. Em **Caminho da cotação do SEDEX**, ligue **Cotar o SEDEX pelo n8n (reserva)**.
2. Aparece "Gravado: SEDEX cotado pelo n8n (reserva)". Vale para a próxima cotação em até 1 minuto.
3. Para voltar ao normal, desligue o mesmo interruptor.

### Mudar a hora de corte

1. Em **Hora de corte por tipo de transporte**, escolha a hora nova.
2. Clique em **Salvar**.

## Regras e bloqueios

- Os valores iniciais são os de antes da tela: ECOMM 15%, VEPPO 20%, Standard, Expresso e Premium 0%, Unesul desligada, o resto ligado. A hora de corte começa assim: Correios 15h00, VEPPO 16h00, Motoboy 15h30, Aéreo 15h00, Rodoviário 14h00, Retira 16h00, Extras 15h00.
- A margem nova vale só para cotação nova. O pedido já cotado recota com a margem da época, isto é, a margem gravada na cotação dele. Isso vale para a recotação da Expedição, o **Aplicar**, o frete do complemento e a aba **Fretes**, quando o serviço é o mesmo que já estava escolhido.
- Cotação gravada antes de 20/12/2026 não tem margem gravada. Ela recota com a regra antiga: ECOMM 15%, os outros serviços da Azul 0%, VEPPO 20%. Pedido com a VEPPO escolhida antes de 03/11/2026 continua sem acréscimo.
- Um serviço desligado some da aba **Fretes**, do site, do Maestro, do portal de parceiros, da recotação da Expedição e do frete do complemento. Fretes já gravados não mudam.
- A Transportadora Unesul volta a cotar se for ligada, com o valor que a tabela de transportadoras tiver. Confira as tarifas dela antes de ligar.
- Cidade da VEPPO desligada não cota. Continua valendo a regra de sempre: só RS, fora de Porto Alegre.
- A unidade da Azul pode levar até 10 minutos para valer nas telas abertas.
- A Azul é cotada pela loja que despacha (POA04) desde 23/12/2026. Pelo n8n ela é cotada pela base antiga (QNS02): o **EXPRESSO** sai cerca de 10% mais barato do que a Azul cobra, o **STANDARD** pode mudar e o **ECOMM** é igual. A chave não muda margem, serviço ligado nem frete já gravado.
- O SEDEX é cotado direto nos Correios desde 23/12/2026, no contrato da Ideal Birô para as três empresas. O preço e o prazo são os mesmos do n8n. A etiqueta continua no contrato da empresa do pedido. A chave não muda frete já gravado.
- Os quadros **Caminho da cotação da Azul** e **Caminho da cotação do SEDEX** só aparecem depois que a chave de cada um é criada no banco. Sem ela, a cotação sai direto pelo Vibe.
- Se a configuração não puder ser lida, a cotação usa os valores iniciais e não para.
- A hora de corte vale para o boletim e para a OS que nascem depois da mudança. Boletim já preenchido não muda.
- Ficam fora da tela, e não mudam: a tolerância de 1 g, o CIF nunca zero, a recotação que só barateia, a trava de R$ 4,00 do despacho, as tarifas da São Miguel e do Motoboy e os limites físicos das transportadoras.

## O que não confundir

- **Margem** e **Pode editar valor do frete**: a margem é o acréscimo do sistema sobre a cotação. **Pode editar valor do frete** deixa o vendedor digitar o valor, só naquele cliente.
- **Desligar um serviço** e **desligar uma cidade da VEPPO**: desligar o serviço VEPPO tira a VEPPO de todo lugar. Desligar uma cidade tira a VEPPO só daquela cidade.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Não gravou (...): PERM: sem permissão fretes.configurar" | O perfil não tem **Configurar Fretes**. | Peça a permissão ao Everton. |
| "A margem vai de 0% a 100%." | O valor digitado está fora da faixa. | Digite um número entre 0 e 100. |
| O card ainda aparece logo depois de desligar | A cotação guarda a configuração por até 1 minuto. | Espere 1 minuto e cote de novo. |

## Veja também

- [Proposta: aba Fretes](proposta-fretes.md)
- [Expedição](expedicao.md)
- [Menu lateral](menu-lateral.md)
- [Boletim e OS](proposta-producao-boletim-historico.md)

## Arquivos de origem

- `src/features/configuracoes/fretes/ConfigFretesPage.tsx`
- `src/app/(erp)/configuracoes/fretes/page.tsx`
- `src/features/orcamentos/lib/config-frete.ts`
- `src/features/orcamentos/services/config-frete.service.ts`
- `src/features/pedidos/hora-corte.service.ts`
- `src/features/pedidos/hora-entrega.ts`
- `supabase/migrations/20261220b_fretes_configuracao.sql`
- `supabase/migrations/20261223a_azul_cotacao_via_n8n.sql`
- `supabase/migrations/20261223b_sedex_cotacao_via_n8n.sql`
