# EXPEDICAO.md

Versão: 1.7
Status: Oficial — Correios em produção (prepostagens reais emitidas em 16/08/2026)
Última atualização: 12/10/2026
Projeto: Vibe

---

# Expedição e Logística

Este documento descreve o que está implementado no módulo de Expedição do Vibe em 19/08/2026 — não o planejado nem etapas futuras de um roadmap.

O painel `/expedicao` (`src/features/expedicao/ExpedicaoPage.tsx`, rota `src/app/(erp)/expedicao/page.tsx`) cobre o funil logístico de uma proposta já liberada para produção, do `APROVADO` até `ENTREGUE`. Quem opera as transições e o despacho é o expedidor — na prática, qualquer usuário com a permissão `expedicao.processar` (seção 8).

O status oficial do pedido continua em `public.propostas.status_interno`, conforme `FLUXO-OFICIAL-STATUS-PROPOSTAS.md` §6.13–6.15. A Expedição não substitui essa fonte: ela acrescenta uma tabela de execução (`public.expedicoes`) e uma tela para operar as transições que já existiam no fluxo oficial.

---

# 1. O Que É

- Rota: `/expedicao` → `src/app/(erp)/expedicao/page.tsx` → componente `ExpedicaoPage`.
- Navegação cruzada com a Fila Geral de produção: link "Voltar para Fila Geral (OS)" para `/pedidos`.
- Universo do painel: propostas com `is_prd_aprovado = true` e `status_interno` num dos status do funil (`STATUS_FUNIL_EXPEDICAO`, em `expedicao.service.ts`) — desde `APROVADO`/`LIBERADO`, passando pelas etapas de produção e acabamento, até `EXPEDICAO`, `A RETIRAR`, `EM TRANSITO` e `ENTREGUE`.
- Cada `status_interno` é agrupado numa `EtapaExpedicao` (tipo em `src/features/expedicao/types.ts`) para exibição: `PRODUCAO`, `ACABAMENTO`, `PRONTO` (o status real por trás é `EXPEDICAO`), `A_RETIRAR`, `EM_TRANSITO`, `ENTREGUE`.
- 6 cards de resumo (`SummaryCard`), um por etapa — clicar num card filtra a lista por aquela etapa (`toggleEtapa`).
- **Estado em 12/10/2026 (o código vence os dois itens ao redor):** os cartões do topo são seis — Expedição do dia, Pronto p/ expedir, Próximos Dias, A retirar, Em trânsito e Entregues — e a tela abre em **Expedição do dia** (`ETAPA_INICIAL = "DIA"` em `ExpedicaoPage.tsx`). O cartão **Próximos Dias** (11/10/2026, commit `bd89b71`) usa a mesma regra do cartão do dia, com a previsão de envio (`propostas_os.data_termino`) depois de hoje no fuso de São Paulo (`lib/promessa-do-card.ts`). Pedido marcado como entregue pela lista de Pedidos (commit `c818220`) entra aqui como `ENTREGUE`, sem dados de despacho, e segue a regra de saída dos entregues. A descrição de uso está em `docs/manual/expedicao.md`.
- **Trava de saldo do despacho (21/10/2026):** trigger `trg_exp_trava_despacho_saldo` (BEFORE INSERT OR UPDATE OF data_despacho em `expedicoes`) recusa a primeira gravação de `data_despacho` quando `round(propostas.valor_total, 2) - cc__valor_pago(id_int)` é maior que zero em centavos. Veredito em `exp_saldo_despacho(id_int)`, que a tela consulta; erro `EXP_DESPACHO_TRAVA_SALDO`. Sem liberação de ADM (a saída é cobrar ou abonar a diferença). Migration `20261021_exp_trava_saldo_despacho.sql`.
- 4 chips de alerta — Atrasados, Prometidos hoje, Sem NF, Frete a definir — cada um filtra a lista (`toggleAlerta`).
- Filtros (busca, etapa, alerta, tipo de frete, empresa) e a visão da lista vivem na URL (`q`, `etapa`, `alerta`, `frete`, `emp`, `visao`), no padrão de `PADRAO-FILTROS-URL-NAVEGACAO.md`. Não existe seletor global de empresa: o filtro `emp` segue o mesmo padrão da Fila Geral — opções derivadas dos próprios dados carregados, não de um cadastro à parte.
- Padrão da lista: `etapa=ATIVOS` (oculta `ENTREGUE`); pedidos entregues somem do painel depois de 30 dias (seção 3).
- Pedido de **teste encerrado** (`propostas.encerrado_teste_em` preenchida) não entra no painel: `.is("encerrado_teste_em", null)` no mesmo `select` do universo. Corte independente do auto-ocultar de `ENTREGUE` acima — um trata de pedido que nunca foi real, o outro de pedido real que já terminou. O item **"Encerrar teste"** está no menu de ações da linha (permissão `propostas.encerrar_teste`, só Super Administrador); **reabrir só em Orçamentos**, onde o pedido continua visível com badge. Regra completa: `PEDIDOS-PRODUCAO.md` §8-A.
- Botão "Transportadoras" abre um modal (`TransportadorasModal`) de consulta/atalho de cadastro sobre `public.clientes` com `categoria = 'TRANSPORTADORA'` (24 cadastros em 15/08/2026, via `getTransportadoras()`) — não é uma tabela própria da Expedição, reaproveita o cadastro de clientes.

## 1.1 Menu de ações da linha

O menu de cada pedido (`construirAcoes`, em `ExpedicaoPage.tsx`) monta os itens por etapa e por estado, nunca fixo:

| Item | Quando aparece |
|---|---|
| Rastrear objeto | há `codigo_rastreamento` |
| Editar dados de expedição | `canOperar` e etapa `A_RETIRAR`, `EM_TRANSITO` ou `ENTREGUE` (nas demais é redundante com o botão primário) |
| Imprimir etiqueta 10x15 | fora de `PRODUCAO`/`ACABAMENTO` |
| Declaração de conteúdo | fora de `PRODUCAO`/`ACABAMENTO` **e** NF diferente de `AUTORIZADA` (seção 6.3) |
| Etiqueta Correios (oficial) | existe `expedicoes.correios_id_prepostagem` |
| Boletim da produção | sempre — abre `/pedidos/boletim?id_int=…&modo=edicao` |
| Voltar status | `canOperar` e fora de `PRODUCAO`/`ACABAMENTO` (o service não define retorno a partir dessas etapas) |

"Boletim da produção" substituiu "Detalhes da proposta" em 16/08/2026: na bancada da expedição o que se consulta é o que foi produzido, não a negociação.

## 1.2 Confirmação de ação

"Marcar pronto" e "Marcar entregue" mudam o `status_interno` sem modal de dados, mas não usam mais `window.confirm` — pedem confirmação em `ConfirmarAcaoModal` (`src/features/expedicao/components/ConfirmarAcaoModal.tsx`), no mesmo padrão visual dos demais modais da tela. O diálogo nativo do navegador não é aceitável para transição de status: não segue o tema, não identifica o pedido e é indistinguível de um pop-up de site.

## 1.3 Visão "Por transportadora" (17/08/2026)

Chip ao lado dos 4 de alerta (`visao=transportadoras` na URL) troca a tabela por
colunas estilo kanban (`KanbanTransportadoras.tsx`), sem arrastar — trocar a
transportadora continua no modal Despachar/Editar. A visão consome a MESMA lista
filtrada da tabela (busca, cards, alertas, frete, empresa continuam valendo).

- O Kanban MOSTRA O QUE O RECORTE ENTREGAR (01/09/2026). Até virar a visão
  inicial ele descartava `EM_TRANSITO` e `ENTREGUE` por conta própria, e clicar
  nesses cards do topo abria um Kanban vazio sem explicar por quê. Quem recorta
  agora são os cards e os filtros, e só eles. Pedido dos Correios com etiqueta
  gerada continua na bancada até o expedidor confirmar o despacho, que é quando
  o status vira `EM TRANSITO` — imprimir a etiqueta não move o pedido de lugar
  nenhum, e desde 03/09/2026 também não muda nada na tela (ver 1.3).
- Colunas de **344 px SEM moldura** (02/09/2026), só as não-vazias:
  `Retira balcão` · `Motoboy` · `Correios` · uma por transportadora (nome
  resolvido, ordem alfabética) · `Outros / A definir` (sem custo, frete
  incluso, sem nome) por último. A caixa branca com borda e sombra saiu: ela
  desenhava duas bordas em volta de cada pedido. A coluna virou largura +
  rótulo (título e contagem), os cards ficam soltos sobre o fundo da página com
  `shadow-sm`, e a separação vem do `gap-6` entre colunas e do `space-y-4`
  (16 px) entre cards.
  - **Correios sob FOB é resíduo de cotação, não transporte** (02/09/2026).
    `colunaDoPedido` decidia só por `tipoFrete` e fechava em `Correios` antes de
    olhar `transportadoraNome`. Sob **FOB** os Correios não são transporte
    possível (`TRANSPORTES_POR_MODALIDADE.FOB` = `TRANSPORTADORA`/`MOTOBOY`),
    mas o pedido guarda uma `cotacao_frete` "SEDEX" de valor **zero**, nunca
    contratada, que `normalizarTipoFrete` classifica como `CORREIOS`. Eram 5
    pedidos na coluna errada — 21557, 21503, 21499 (SVT TRANSPORTES), 21174
    (EXPRESSO SÃO MIGUEL) e 21074 (BRASPRESS) — enquanto a coluna FRETE da
    lista, corrigida em 31/08, já mostrava a transportadora certa.
    `correiosResiduoDeCotacaoFob` desvia esses pedidos para a coluna da
    transportadora. **Não alcança CIF**, onde os Correios são transporte
    legítimo (21413, 21411, 21111, com `CORREIOS SEDE` cadastrada), e desliga
    com `despachoConfirmado`, porque aí `tipoFrete` é a declaração do expedidor
    e é soberana. `normalizarTipoFrete` e seu vocabulário ficaram intocados.
    O predicado **mora em `lib/tipo-frete.ts`** desde 02/09/2026, quando o
    alerta do `DespacharModal` passou a precisar do mesmo critério — ver
    "O alerta de troca dos Correios" na seção 4.
    `transportadoraNome` é apenas **lido**: a busca textual
    ([ExpedicaoPage.tsx:476](../../src/features/expedicao/ExpedicaoPage.tsx))
    e o pré-preenchimento do `DespacharModal` seguem com o mesmo valor.
- Card, de cima para baixo: linha de identidade (nº · `cli <id_cliente>` · menu
  `⋯`), nome do cliente em até duas linhas, cidade e pagador, linha de selos com
  a data prevista à direita e, separado por fio, o rodapé de números — peso ·
  volumes à esquerda, frete à direita.
  - **Nome = fantasia** (02/09/2026). O card usa `clienteExibicao`
    (`clientes.fantasia` > razão), com a razão no `title`. A **lista continua na
    razão** (`propostas.cliente`), e as duas convivem de propósito: razão é o
    nome do documento, fantasia é o nome pelo qual a bancada conhece o cliente.
    Sem consulta nova — `fantasia` já vinha no `in` de `clientes`. Em 02/09,
    5 dos 24 clientes do painel não têm fantasia e caem na razão.
  - **Data prevista** curta (`03/09`), à direita da linha de selos. Vem de
    `dataPromessa` (= `propostas_os.data_termino`), a MESMA leitura que decide
    `atrasadoDias` e `prometidoHoje` — nunca `expedicoes.data_entrega`, que é a
    entrega efetiva. Formatada por `slice(0, 10)` da string, nunca por `Date`:
    `data_termino` é `timestamp` sem timezone e converter fuso erraria o dia.
    Sem promessa, nada é exibido (16 dos 44 cards em 02/09).
  - O menu usa `ActionsMenu variant="icone"`: só o `⋯`, 36 px. O gatilho com
    rótulo (~112 px) ocupava metade da largura útil do card e quebrava a linha
    do número. Os rótulos das ações continuam por extenso DENTRO do menu, e a
    ação primária segue como primeiro item.
  - O **selo de status some quando só repete o recorte** (`p.etapa === filters.etapa`):
    com "Em trânsito" ativo, todo card dizia "Em Trânsito". Nos recortes que
    atravessam etapas (`DIA`, `ATIVOS`, `TODAS`) ele volta sozinho. Os chips
    `ATRASADO Xd` / `HOJE` continuam sempre. Desde 03/09/2026 essa é a ÚNICA
    condição do selo: o sub-estado "Aguardando transportadora", que o forçava a
    ficar sempre visível, foi removido (ver 1.3), e o badge exibe
    `p.statusInterno` — o mesmo campo que a lista sempre imprimiu.
  - Frete **sempre** ocupa o canto direito do rodapé, com `—` quando não há
    valor, para as linhas alinharem entre cards. Regra do valor inalterada:
    nulo e zero não viram `R$ 0,00`.
- **Legenda das cores** (02/09/2026), na mesma linha do alternador de visão e à
  direita dele, só quando `visao=transportadoras` — na lista os fundos não
  existem. Vocabulário final (03/09/2026, `983e477`), um estado por cor e sem
  termos que se confundam: **"ainda na fábrica"** (branco) · **"na bancada, a
  despachar"** (azul) · **"despachado, aguardando coleta"** (laranja) · **"já
  saiu"** (verde). Azul e laranja passaram a nomear a ação e o fato que os
  separam — os dois estão fisicamente na bancada, e antes o operador tinha de
  adivinhar qual já fora despachado. "Rotulado" saiu do verde porque nomeava a
  etiqueta, que não decide mais cor nenhuma. Os mesmos rótulos servem de
  `title` no ponto de estado da lista, que lê `fase.rotulo`. Os marcadores recebem LITERALMENTE a mesma string de classe que
  pinta o card (`FASES_CARD_KANBAN` em `KanbanTransportadoras.tsx` é fonte
  única: cada tom aparece uma vez só no arquivo), então legenda e card não têm
  como divergir. Em largura reduzida a legenda desce inteira para a linha
  seguinte (`flex-wrap` no container) e cada item é `whitespace-nowrap`, então
  nenhum rótulo se parte no meio.
- **Cor de fundo do card** — precedência INVERTIDA em 02/09/2026, avaliada de
  cima para baixo em `faseDoCard`:
  1. **laranja** (`amber-300/50`) aguardando coleta — PREVISTO, sem ocupante
     possível ainda (ver abaixo);
  2. **azul** (`sky-300/50`) etapa `PRONTO` (status `EXPEDICAO`), **com ou sem
     etiqueta**;
  3. **verde** (`emerald-300/50`) etapa em `A_RETIRAR`, `EM_TRANSITO` ou
     `ENTREGUE` — **sem depender de etiqueta**, desde 03/09/2026 (ver abaixo);
  4. **branco** (`bg-white`, borda `slate-300`) o resto — era `slate-50/50` até
     02/09/2026. Sobre o fundo da página (`#e8edf2`) o cinza translúcido
     resolvia em `#f0f4f7`, praticamente o próprio fundo, e o card sumia desde
     que a coluna perdeu a moldura branca. A borda subiu de `slate-200`
     (mais claro que o fundo, sem contorno visível) para `slate-300`, alinhando
     com o `300` que as outras três fases já usam. O rótulo da legenda não
     mudou: "ainda na fábrica" continua descrevendo o estado.

  **Por que inverteu.** Até 02/09 o verde vencia sempre e, como quase todo
  pedido ganha etiqueta em algum momento, o painel virou monocromático: **33
  verdes, 1 azul e 10 cinzas em 44**. O azul, que deveria marcar o que pede
  ação, aparecia por uma janela de segundos — no 21487 durou **25 segundos**,
  entre imprimir a etiqueta (09:31:44) e confirmar o despacho (09:32:09). A cor
  tinha deixado de ajudar a achar trabalho.

  **A leitura nova**: azul é o que ainda está na bancada e precisa de ação;
  verde é o que já saiu. Por isso o azul ignora a etiqueta — imprimir etiqueta
  não tira o pedido da bancada, só o despacho tira — e o verde exige ter saído,
  senão voltaria a roubar o azul. Efeito colateral aceito: pedido ainda em
  produção com rastreio deixa de ser verde e vira branco (zero casos no painel
  de 02/09) — ele não saiu de lugar nenhum.

  **O VERDE PAROU DE EXIGIR ETIQUETA em 03/09/2026** (`983e477`). A inversão de
  02/09 tirou a etiqueta do azul mas a deixou no verde, e sobrou um buraco:
  pedido que já tinha saído SEM etiqueta impressa caía na quarta linha e ficava
  **branco**, que quer dizer "ainda na fábrica" — a cor afirmava o contrário do
  fato. Eram 3 no painel de 03/09: 20961 (`EM TRANSITO`), 21244 e 21557
  (`ENTREGUE`), os três sem etiqueta, sem prepostagem e sem rastreio. Passaram
  a verde; nenhum pedido mudou de cor em qualquer outra direção (branco 19→16,
  verde 42→45, azul 7 e laranja 1 inalterados). A constante `FASE_ROTULADO`
  virou `FASE_SAIU` na mesma mudança — o nome guardava a etiqueta.

  **O laranja está no ar** desde a migration de `613961c`, que criou
  `expedicoes.coletado_em`. O estado é derivado (Desenho A da Etapa 7): despacho
  confirmado + `coletado_em` nula + etapa `PRONTO` + transporte
  `TRANSPORTADORA`/`MOTOBOY`. A flag `COLETA_TEM_FONTE_NO_BANCO` saiu junto com
  a migration, e a condição também saiu do card: ela é derivada UMA VEZ no
  pipeline, em `PedidoExpedicao.aguardandoColeta`. O card só lê o campo — a cor
  e a ação primária ("Confirmar coleta") bebem da mesma fonte e não podem
  discordar.

  Nesta visão a urgência fica SÓ nos chips — o fundo vermelho/âmbar da tabela
  não se aplica aos cards.
- **O DESPACHO É O ÚNICO DIVISOR DE ESTADO** (03/09/2026, `983e477`). A etiqueta
  não muda estado algum: gerá-la carimba `expedicoes.etiqueta_impressa_em` e
  nada mais — o pedido continua exatamente onde estava, e nenhum sinal visual do
  painel muda por causa dela. O fluxo oficial segue
  `EXPEDICAO → A RETIRAR | EM TRANSITO → ENTREGUE`, e o "Em trânsito" continua
  sendo marcado manualmente pelo expedidor no Despachar.

- **O sub-estado "Aguardando transportadora" FOI REMOVIDO** (03/09/2026,
  `983e477`) — **não recrie**. Era `PRONTO` + etiqueta gerada + não-balcão, e
  trocava o badge "Na Expedição" por "Aguardando transportadora". Três motivos:

  1. **Prometia uma mudança de estado que não existe.** O nome sugere que o
     pedido avançou; ele não avançou. Só o despacho avança.
  2. **Card e lista discordavam no mesmo pedido.** A lista sempre imprimiu
     `p.statusInterno` cru e dizia "Na Expedição"; o card dizia outra coisa.
  3. **Confundia com o laranja.** "Aguardando transportadora" e "aguardando
     coleta" são passos CONSECUTIVOS — o selo era antes do despacho, o laranja é
     depois — e os nomes quase idênticos os faziam parecer o mesmo estado.

  Saíram junto as duas entradas que só existiam para ele: o rótulo em
  `src/lib/formatters/status.ts` e o tom em `src/components/common/StatusBadge.tsx`,
  ambos para uma chave com **0 linhas** em `propostas.status_interno`. Nada mais
  lia o selo: `acaoPrimaria` sempre decidiu por `etapa` e `aguardandoColeta`, e
  segue oferecendo "Despachar" no topo do `⋯` do card azul. `etiqueta_impressa_em`
  e `etiquetaGerada` continuam existindo e sendo gravados — o menu usa
  `etiquetaGerada` para oferecer reimpressão.

---

# 2. Fontes de Dados

`listarPainelExpedicao()` (`src/features/expedicao/services/expedicao.service.ts`) monta cada linha do painel (tipo `PedidoExpedicao`) buscando em paralelo 7 tabelas:

| # | Tabela | O que fornece | Chave |
|---|---|---|---|
| 1 | `public.propostas` | cliente, empresa, `status_interno`, `libera_nf`, `volume` e, desde 18/08/2026, a modalidade declarada no orçamento (`modalidade_frete`, `id_transportadora_cliente` — leitura apenas, seção 5.2); filtro `is_prd_aprovado = true` | `id_int` |
| 2 | `public.propostas_os` | `data_termino` (promessa exibida), `codigo_rastreamento` (legado), `obs` | `id_int` |
| 3 | `public.cotacao_frete` | `servico`, `valor`, `peso` da cotação com `escolhido = true` | `id_int` |
| 4 | `public.notas_fiscais` | `status`, `numero_nf` | `id_int` |
| 5 | `public.expedicoes` | dados de execução gravados pelo expedidor (modalidade do frete, peso aferido, volumes, transportadora, rastreio, prepostagem, datas) e, desde 16/08/2026, o peso bruto vindo da Revisão do boletim (`peso_bruto_kg`, `pesos_volumes`) | `id_int` (única) |
| 6 | `public.clientes` | nome, fantasia, `cidade_uf` do destinatário | `id_cliente` |
| 7 | `public.produtos_proposta` | `peso_total` por item (somado = peso teórico do pedido) | `id_int` |

Erro ao buscar qualquer uma das tabelas 2, 4, 5, 6 ou 7 é tolerado (loga aviso, segue com o que faltar vazio); erro em `cotacao_frete` é logado com destaque (`console.error`) porque a tela antiga tinha um bug nesse ponto.

> ### ⚠️ `cotacao_frete` é SOMENTE LEITURA para a Expedição
>
> Escrever em `public.cotacao_frete` — INSERT, UPDATE ou DELETE, de qualquer
> lugar — **altera o valor e o status da proposta**, por efeito de triggers do
> banco. Verificado no banco vivo em 18/08/2026:
>
> | Trigger | Eventos | Função | O que executa de fato |
> |---|---|---|---|
> | `trg_recalc_after_frete` | `AFTER INSERT OR UPDATE`, por linha | `recalcular_proposta_v3_trigger` → `recalcular_proposta_v3` (`void`) | **`UPDATE propostas SET valor, volume, valor_total`** (`valor_total` = produtos − desconto + frete) |
> | `trg_frete_sync_financeiro` | `AFTER INSERT OR DELETE OR UPDATE`, por linha | `tg_recalc_financeiro_por_frete` → `atualizar_status_financeiro_proposta` (`void`) | **`UPDATE propostas SET status_interno`** para `NOVO`, `AGUARDANDO`, `APROVADO` ou `CANCELADO`, conforme as linhas de `pagamentos_v2` |
> | `tg_recalc_frete_v4` | `AFTER INSERT OR DELETE OR UPDATE`, por linha | `recalcular_proposta_v4_trigger` → `recalcular_proposta_v4` (`RETURNS TABLE`) | **No-op**: o trigger faz `PERFORM` e descarta o resultado, sem `UPDATE` |
>
> **A documentação do repositório diverge do banco neste ponto.** A migration
> `supabase/migrations/20260804_recalc_valor_total_propostas.sql` descreve os
> triggers de recálculo como no-op — isso vale apenas para o `v4`. Os outros
> dois existem no banco de produção, não estão nessa migration e têm efeito
> real.
>
> Consequência prática para a Expedição: um pedido em `EXPEDICAO`, `A RETIRAR`
> ou `EM TRANSITO` cujo `cotacao_frete` fosse tocado seria **jogado para fora do
> funil logístico** no ato, porque `status_interno` é reescrito pelos
> pagamentos. Por isso os dados de execução moram em `public.expedicoes`
> (seção 12) e nenhum caminho da Expedição escreve em `cotacao_frete` —
> nem o despacho, nem a Revisão do boletim, nem as rotas dos Correios.

Duas tabelas adicionais entram fora do painel, em pontos específicos: `public.enderecos` (endereço de entrega — escolhido no despacho > mesmo CEP da cotação > mais recente do cliente) e `public.empresas` (dados do remetente — casada por nome com `propostas.empresa` via `ilike`, com fallback para a primeira empresa cadastrada).

`propostas.libera_nf` é lido e vira `PedidoExpedicao.liberaNf`, mas hoje esse campo não é exibido nem usado em nenhuma condição da tela — está calculado e disponível, sem consumidor ainda.

## 2.1 Precedências

- **Peso** (corrigido em 18/08/2026 — ver 2.2): aferido no despacho (`expedicoes.peso_kg`, kg) > **bruto da Revisão (`expedicoes.peso_bruto_kg`, kg)** > cotado (`cotacao_frete.peso`, em gramas, convertido para kg) > teórico (soma de `produtos_proposta.peso_total`, em gramas, convertido para kg). Zero, negativo ou valor não numérico não conta como peso informado e cai para o próximo da fila.
- **Rastreio**: `expedicoes.codigo_rastreamento` > `propostas_os.codigo_rastreamento` (campo legado, mantido para telas antigas).
- **Tipo de frete**: `expedicoes.tipo_frete` (definido no despacho) > normalização de `cotacao_frete.servico` (seção 5).
- **Modalidade do frete** (quem paga, seções 5.1 e 5.2): `expedicoes.modalidade_frete` (declarada no despacho) > `propostas.modalidade_frete` (declarada no orçamento) > nula. Não há inferência a partir da cotação. Mesma precedência para a transportadora (`expedicoes.id_transportadora_cliente` > `propostas.id_transportadora_cliente`).
- **Transportadora exibida**: `expedicoes.transportadora_nome` > `cotacao_frete.servico` (texto cru da cotação).
- **NF**: `AUTORIZADA` vence qualquer outra; senão, qualquer nota não `CANCELADA` conta como `PENDENTE`; sem registro nenhum = `SEM_NF`.

## 2.2 Peso: helper único (18/08/2026)

A precedência de peso vivia copiada em quatro lugares e divergiu: nenhum deles
lia `expedicoes.peso_bruto_kg`, gravado pela Revisão do boletim. Um pedido
revisado com 32,7 kg (caso real: proposta 20678) aparecia como 31,20 kg no modal
de despacho — o peso da cotação — e o mesmo número ia para a etiqueta, para a
declaração de conteúdo e para o payload dos Correios.

A regra passou a viver em **`src/features/expedicao/lib/peso.ts`**
(`resolverPesoExpedicao`), consumida pelos quatro caminhos:

| Consumidor | Arquivo |
|---|---|
| Painel e modal de despacho | `src/features/expedicao/services/expedicao.service.ts` |
| Etiqueta interna 10×15 | `src/features/expedicao/services/etiqueta-viewmodel.service.ts` |
| Declaração de conteúdo | `src/features/expedicao/services/declaracao-viewmodel.service.ts` |
| Prepostagem dos Correios | `src/app/api/expedicao/correios/prepostagem/route.ts` |

- `PedidoExpedicao.pesoOrigem` ganhou o valor **`"bruto"`**, que identifica o peso
  bruto vindo da Revisão — ao lado de `"aferido"` (pesado no despacho),
  `"cotado"` e `"teorico"`.
- Unidades ficam como estão no banco (`expedicoes` em kg, `cotacao_frete` e
  `produtos_proposta` em gramas); a conversão acontece só dentro do helper.
- O **fallback de 300 g da prepostagem continua valendo**: quando nenhuma fonte
  tem peso utilizável, a rota dos Correios envia 300 g, porque a API recusa
  peso ausente.
- Peso digitado pelo expedidor no despacho continua tendo prioridade sobre o
  bruto da Revisão.

O peso bruto na **NF-e** segue pendente e é tarefa do módulo fiscal: a nota usa
hoje a soma teórica dos itens (`nfe.service.ts`), não `peso_bruto_kg` — ver
`PEDIDOS-PRODUCAO.md` §19.


### Aguardando coleta — Etapa 7 (02/09/2026)

`expedicoes.coletado_em timestamptz NULL` **aplicada** (migration de `613961c`,
asserções de entrada e saída passaram: coluna nulável sem default, 0 triggers,
48 linhas todas nulas, 0 retroativos). **Sem status novo, sem card novo, sem
backfill.**

**"Aguardando coleta" é DERIVADO**, nunca declarado: `data_despacho` preenchida
+ `coletado_em` nula + etapa `PRONTO` (status `EXPEDICAO`) + transporte
`TRANSPORTADORA`/`MOTOBOY`. Derivado **uma vez** no pipeline, em
`PedidoExpedicao.aguardandoColeta`; cor do card e ação primária só leem.

**`despachar` passou a ter três saídas:**

| Transporte | Destino |
|---|---|
| RETIRADA | `A RETIRAR` — byte a byte como antes |
| TRANSPORTADORA · MOTOBOY | **não transiciona** — segue em `EXPEDICAO` |
| CORREIOS e o resto | `EM TRANSITO` — a postagem **é** a coleta |

`confirmarColeta(idInt, ator)` fecha o passo: grava `coletado_em` e chama o
**mesmo** `transicionar` de `marcarPronto`, com a mesma guarda de concorrência e
a mesma trilha em `os_status_log`. Exige `canOperar`. `voltarStatus` zera
`coletado_em` junto com `data_despacho` — sem isso o pedido voltaria a
`EXPEDICAO` já marcado como coletado e sumiria da bancada.

Esses pedidos ficam **dentro do card "Pronto p/ expedir"** (continuam em
`EXPEDICAO`), pintam de **laranja** — que vence azul e verde — e a ação primária
vira **"Confirmar coleta"**, na lista e no Kanban.

**O atraso passou a congelar na SAÍDA da etapa de EXPEDICAO**, não mais em
`data_despacho`. Os dois eventos deixaram de coincidir: aguardando coleta tem
`data_despacho` e ainda está na casa, ainda é responsabilidade da bancada.
Medido em 02/09: as duas regras dão o mesmo resultado em todos os pedidos, zero
trocam de estado.

### O alerta de troca dos Correios (02/09/2026)

O bloco âmbar *"Este pedido está definido para ir pelos Correios… Confirmar
troca o transporte para transportadora"* aparecia em pedido **FOB com
transportadora definida**, onde o único sinal de Correios é um `SEDEX` de
cotação **zerada** que ninguém contratou — a mesma causa já corrigida no
agrupamento do Kanban em `e1855ed`. Eram **5** pedidos (21557, 21503, 21499,
21174, 21074); passaram a **0**.

O critério é **o mesmo predicado**, `correiosResiduoDeCotacaoFob`, que subiu de
`KanbanTransportadoras.tsx` para **`lib/tipo-frete.ts`** — a regra mora num
lugar só e os dois chamadores leem de lá. A lógica não mudou na mudança de casa.

**O alerta cobria DOIS casos, e só um era indevido.** Quando existe
`correios_id_prepostagem` ou `correios_codigo_objeto`, o envio **existe** nos
Correios: é o pedido legado da seção 5.2, e rebaixar o transporte sem
confirmação perderia o rastro. Por isso o modal acrescenta duas guardas próprias
antes de silenciar:

- **há prepostagem ou código de objeto** → o aviso continua (0 pedidos hoje; a
  guarda é preventiva);
- **`expedicoes.tipo_frete` já declarado em rascunho** → vale a declaração do
  expedidor, não a classificação do texto.

O aviso segue igual nos casos legítimos, e o de **NF-e não autorizada** não foi
tocado.

**Terceiro ponto da mesma raiz: o transporte com que o formulário abre.**
`tipoInicial` (`exp?.tipoFrete ?? pedido.tipoFrete`) trazia `CORREIOS` do
resíduo, e o `<select>` do "Como vai" só lista
`TRANSPORTES_POR_MODALIDADE[modalidade]` — sob FOB, `["TRANSPORTADORA","MOTOBOY"]`.
Um `select` cujo `value` não está entre as `option` **exibe a primeira**: a tela
dizia "Transportadora" e o estado era `CORREIOS`, e o botão de etiqueta, que lê
o estado, oferecia **"Etiqueta Correios — gere a prepostagem"** (bloqueada) num
envio de transportadora. `transporteInicial` ganhou dois degraus:

1. o mesmo predicado — resíduo abre em `TRANSPORTADORA`;
2. uma **guarda estrutural**: o transporte inicial é sempre uma das opções que a
   modalidade oferece; não sendo, vence a primeira, que é o que a tela mostra e
   o que seria submetido sem ninguém tocar em nada. Em CIF nada muda, porque
   `CORREIOS` está na lista de lá.

**Mesmo risco em outros `select` do modal**, hoje sem nenhum caso: o de
transportadora (`value` é um `id_cliente` que sai da lista se o cadastro for
desativado ou perder a categoria) e o de tipo de volume (`TIPOS_VOLUME` tem 4
itens fixos e `expedicoes.tipo_volume` é texto livre). Medidos em 02/09/2026:
**0 e 0**. Não foram alterados.

### Endereço de entrega: exibição, não escolha (02/09/2026)

O campo **ENDEREÇO DE ENTREGA** do modal Despachar era um `select` com **todos**
os endereços do cliente **e do pagador** — incluindo os de outras cidades — para
um endereço que a proposta já tinha definido. Virou **texto**. Trocar endereço é
operação da proposta, não da expedição.

**Precedência**, resolvida no pipeline da lista e exposta em
`PedidoExpedicao.enderecoEntrega`:

1. **despacho confirmado** (`data_despacho` preenchida) →
   `expedicoes.id_endereco_entrega`. O que já saiu não se reescreve: é o
   endereço que foi para a etiqueta e para a prepostagem. Rascunho **não** vence
   — mesma lógica de `expConfirmado` que o transporte já segue;
2. senão → **`propostas.id_endereco_ent`**, o endereço definido na proposta;
3. nenhum dos dois → o modal mostra aviso vermelho pedindo para definir o
   endereço na proposta, e `camposMinimosDespacho` bloqueia o despacho — ele já
   exigia `idEnderecoEntrega`. Em 02/09 são **0 de 45** nessa situação.

A opção **"— não informar —"** saiu: ela gravava `null` e o próprio
`camposMinimosDespacho` recusava o despacho em seguida.

**Sem consulta nova por linha.** `id_endereco_ent` entrou na mesma linha do
`select` de `propostas` que já rodava, e os endereços são resolvidos numa
segunda onda com **um** `in` por ids explícitos — a união de
`propostas.id_endereco_ent` com `expedicoes.id_endereco_entrega`, porque nos
pedidos já despachados os dois podem divergir (é o caso de **21229** e
**21000**). Filtrar por `id_cliente` não serviria: `enderecos` não tem FK para
`clientes`. O modal, em troca, **deixou de fazer** a sua consulta de endereços
por abertura.

**O que corrigiu na prática.** O default anterior (`escolherEnderecoDefault`) só
olhava endereços **do cliente**, enquanto `id_endereco_ent` aponta para o
**pagador** em 17 dos 45 pedidos do painel. Cinco pedidos sem despacho —
**21557, 21503, 21499, 21174 e 21074** — exibiam todos o mesmo endereço do
cliente 8469 em Garanhuns/PE e passam a exibir o endereço real de cada
destinatário (Barra do Garças/MT, Santarém/PA ×2, Passo Fundo/RS, Goiânia/GO).

**A regra vale para os documentos também** (02/09/2026, corrigido logo depois).
`aafc0a6` mudou o modal e deixou etiqueta 10×15, Declaração de Conteúdo e
prepostagem lendo só `expedicoes.id_endereco_entrega` — sem ele, os três caíam
num palpite (CEP cotado, senão **o mais recente do cliente**). No 21503 a tela
dizia *Santarém/PA* e o papel saía com *Garanhuns/PE*: o volume sairia rotulado
para o lugar errado. A precedência virou função única,
**`lib/endereco-entrega.ts` → `idEnderecoEntregaVigente`**, chamada pelos quatro
(pipeline da lista, etiqueta, Declaração, prepostagem). O palpite continua, mas
só como último recurso, depois do endereço da proposta. Cinco pedidos passaram a
imprimir outro endereço — 21557, 21503, 21499, 21174 e 21074 — **todos sem
despacho confirmado**; nenhum documento de pedido já despachado muda.

**O NOME do destinatário tinha o mesmo defeito** (02/09/2026). O modal exibia o
**PAGADOR** quando havia pagador distinto e nada gravado — default de
24/08/2026, decisão do dono — e etiqueta, Declaração e prepostagem imprimiam o
**CLIENTE**, porque `resolverIdDestinatarioEtiqueta` só valida um id já
escolhido e devolve o cliente quando não há. No 21503 a tela dizia
`PAGADOR #70004` e o papel saía com LISITON DOCUMENTOS SEGUROS. **O valor
exibido nunca foi gravado — era default calculado na abertura do modal.**

`idDestinatarioEtiquetaVigente` (em `lib/destinatario-etiqueta.ts`) passou a ser
a regra única dos quatro: escolha gravada vence sempre › sem escolha **com
despacho confirmado**, o cliente (é o que aquele documento já imprimiu) › sem
escolha e sem despacho, o pagador. O degrau do meio protege o **1** pedido do
painel nessa situação; o de baixo faz tela e papel convergirem nos **5** que
divergiam. **Nome e endereço seguem independentes**: são funções irmãs e nenhuma
consulta a outra.

Fora dessa regra ficou a **etiqueta de retirada**, que segue em
`resolverIdDestinatarioEtiqueta` — 0 pedidos de retirada hoje têm pagador
distinto sem escolha gravada. E vale o aviso que o próprio modal dá: na etiqueta
oficial dos Correios o nome **congela do lado deles** depois da prepostagem;
trocar a escolha depois não altera objeto já emitido.

**A etiqueta também deixou de carimbar "SEDEX"** em envio de transportadora. O
campo caía em `cotacao_frete.servico` quando não havia despacho confirmado, e o
resíduo FOB ia para o papel. Passou a usar `nomeTransporteEfetivo` — a mesma
função da coluna FRETE da lista e do Kanban.

`listarEnderecosCliente` (em `enderecos.service.ts`) e `escolherEnderecoDefault`
(no modal) **ficaram no código, sem chamadores**, caso a escolha manual precise
voltar. `id_cliente_destinatario_etiqueta` é escolha **separada** e não mudou:
a caixa pode ir para o endereço de um em nome do outro.

### Trava do despacho pela recotação: limite de R$ 4,00 e liberação de ADM (24/09/2026, tarde)

Substitui a regra da manhã (seção seguinte). Em pedido **CIF** com **CEP de entrega ou transporte diferentes do cotado**, a diferença de frete é medida pela **recotação**, em centavos, contra o frete da proposta:

| Situação | Despacho e prepostagem dos Correios |
|---|---|
| Sem recotação feita para o CEP de agora | **trava** — pede para recotar |
| Recotação mais barata, ou até **R$ 4,00** acima | **só avisa** |
| Mais de R$ 4,00 acima | **trava**, até um ADM liberar |

**CEP diferente exige recotar (23/12/2026, casos 26918, 26638 e 26646).** Com o CEP de entrega diferente do cotado e sem recotação para ele, `exp_trava_frete_despacho` bloqueia mesmo com liberação de ADM ativa e devolve `exige_recotacao`. A liberação só vale se `liberado_em` for posterior à primeira recotação para esse CEP. Recotado sem preço para o transporte escolhido, o ADM pode liberar. CEP igual com transporte diferente e retirada no balcão de pedido CIF seguem como antes. Migration `20261223c_trava_despacho_cep_exige_recotar.sql`; na tela, `lib/trava-despacho-cep.ts`.

- **Qual opção conta:** a do transporte escolhido no despacho; havendo mais de uma (SEDEX e PAC), a do mesmo serviço da cotação, senão a mais barata daquele transporte. Vale a **última** recotação feita para o CEP de entrega atual.
- **Onde a regra mora:** no banco. `exp_trava_frete_despacho(id_int, cep, tipo_frete, modalidade)` dá o veredito; a trigger `trg_exp_trava_frete_despacho` em `expedicoes` recusa marcar `data_despacho` quando ele trava (código `EXP_DESPACHO_TRAVA_FRETE`). A tela e a rota de prepostagem consultam a mesma função — a prepostagem **antes** de chamar os Correios, e só enquanto o pedido não foi despachado. Complemento que sai junto com o principal não é avaliado. Migrations `20260924_despacho_trava_frete_recotacao.sql` e `20260924_despacho_trava_frete_trigger.sql`.
- **Recotação registrada:** a rota `cotar` grava cada resultado em `expedicao_recotacao_consultas`, com **service role** — `authenticated` não insere, então ninguém forja uma recotação barata.
- **Liberação de ADM:** `expedicao.admin`, conferida dentro de `exp_liberar_despacho` (SECURITY DEFINER). Grava quem liberou (`auth.uid`), nome, quando e motivo obrigatório em `expedicao_despacho_liberacoes`; é de **uso único**, consumida pelo despacho, e pode ser cancelada antes (`exp_revogar_despacho`). É **outra** liberação que não a de recotação.
- **Recotar é livre (24/09/2026, mais tarde):** o expedidor recota sozinho, sem liberação prévia — a rota `cotar` deixou de exigir a liberação. **Aplicar** a recotação na proposta continua exigindo a liberação do admin (`expedicao_recotacao_liberacoes`, menu Ações → "Liberar aplicação da recotação"), conferida na rota `aplicar` e consumida por `exp_aplicar_recotacao`, sem mudança no banco. No modal, o ADM vê o campo de motivo e "Liberar despacho (ADM)" no painel da trava.
- **O que não muda:** frete e total da proposta. Peso divergente continua só avisando (paliativo de 26/08/2026).

### A recotação é opcional: divergência de frete só avisa (24/09/2026, manhã — substituída acima)

Até 24/09/2026, em CIF, **CEP de entrega ou transporte diferentes do cotado travavam o despacho** (tela e `despachar()` no serviço) até alguém aplicar uma recotação — o peso já só avisava desde 26/08/2026. Decisão do dono: **a recotação é opcional**. Despachar com o frete já gravado na proposta não depende de recotar, e as três dimensões (transporte, peso, destino) continuam calculadas e exibidas na faixa amarela, sem travar o "Confirmar despacho" nem a prepostagem. A regra mora em `lib/divergencia-frete-despacho.ts` (`bloqueia` sempre falso), usada pela tela e pelo serviço.

Caso que motivou: **22251** (CIF, motoboy, NF 41014, pago). O endereço escolhido no portal (CEP 91020-001) não era o cotado (90430-000); a recotação para ele saiu R$ 0,02 mais cara, e a recotação só aplica o que barateia (`exp_recot_dif_etapa2_ck`) — o "Aplicar" ficava desabilitado e o pedido parado sem saída. O frete e o total da proposta não mudaram.

### `peso_kg` pode vir de rascunho (20/08/2026)

Desde 20/08/2026 o modal Despachar tem **"Salvar sem despachar"**: o expedidor altera peso, endereço ou transporte, grava, e fecha o modal para pedir liberação de recotação a um admin — sem perder o que preencheu. A gravação usa `salvarDadosExpedicao`, o mesmo caminho do modo edição, e **não toca `data_despacho`**.

**O marcador que separa rascunho de despacho confirmado é `expedicoes.data_despacho IS NULL`.** Não há coluna própria: só `despachar()` escreve essa data, e ela já é a fonte da `etapa` (seção 3). Uma coluna nova seria uma segunda verdade sobre o mesmo fato, livre para divergir da primeira.

Consequência direta para esta seção: **`expedicoes.peso_kg`, o primeiro degrau da precedência, pode vir de um despacho ainda não confirmado.** Isso é deliberado — é o peso real que alguém mediu na balança, e é o número certo para cotar, conferir divergência e imprimir. A ordem da precedência não muda.

Quem **ignora** rascunho, lendo só o estado confirmado:

| Consumidor | Comportamento |
|---|---|
| Lista e visão por transportadora | `transportadoraNome` e `tipoFrete` derivam de `expedicoes` **apenas** quando há `data_despacho`; sem ela vale a normalização da cotação. Um rascunho não move o pedido de coluna no kanban |
| Etiqueta 10×15 | destino, transportadora, rastreio e observação saem do estado confirmado. Etiqueta impressa vira caixa despachada |
| Declaração de conteúdo | mesmo critério para o destino |
| Referência de transporte da divergência | rascunho **não** vira sua própria referência — senão o bloqueio se limparia sozinho ao trocar o "COMO VAI" |

Duas exceções na etiqueta, e as duas são dado legítimo de **antes** do despacho: o **peso**, pela precedência acima, e **volumes / tipo de volume**, que a Revisão do boletim (`revisao-expedicao.service.ts`, seção 3.4) grava muito antes de existir despacho — gateá-los apagaria da etiqueta o que a Revisão registrou.

Quem **consome** rascunho, de propósito: a **divergência de frete** (o expedidor precisa pedir liberação com os dados já persistidos), a **recotação** (`cotar` e `aplicar` leem peso e endereço de `expedicoes`) e a **prepostagem** — que já salvava o formulário antes de gerar exatamente por ler o persistido, e agora tem esse salvamento como redundância em vez de necessidade.

---

# 3. Estados e Transições

O status oficial continua em `propostas.status_interno` (`FLUXO-OFICIAL-STATUS-PROPOSTAS.md` §6.13–6.15). As funções abaixo (`src/features/expedicao/services/expedicao-acoes.service.ts`) operam essa transição e, na sequência, gravam os dados de execução em `public.expedicoes`:

| Função | Transição | Tipo | Efeito em `expedicoes` |
|---|---|---|---|
| `marcarPronto` | (produção/acabamento) → `EXPEDICAO` | NATURAL | `data_pronto` |
| `confirmarRevisao` | idem — delega a `marcarPronto` | NATURAL | grava antes volume, tipo e peso bruto (seção 3.4) |
| `despachar` | `EXPEDICAO` → `EM TRANSITO` (transporte) ou `A RETIRAR` (retirada) | NATURAL | modalidade, tipo de frete, transportadora, peso, volumes, endereço, rastreio, `data_despacho`, `despachado_por` |
| `confirmarRetirada` | `A RETIRAR` → `ENTREGUE` | NATURAL | `data_entrega`, `retirado_por` |
| `marcarEntregue` | `EM TRANSITO` → `ENTREGUE` | NATURAL | `data_entrega` |
| `voltarStatus` | desfaz 1 passo (abaixo) | RETORNO | limpa a data do passo desfeito |

`marcarPronto` recusa se o status atual já estiver em `STATUS_FLUXO_LOGISTICO` (`EXPEDICAO`, `A RETIRAR`, `EM TRANSITO`, `ENTREGUE`) — não dá para "marcar pronto" duas vezes.

`despachar` confirma a transição de status ANTES de gravar os dados em `expedicoes`: se a gravação falhar depois de o status já ter mudado, a mensagem de erro orienta explicitamente a usar "Editar dados de expedição" para regravar — o pedido não fica travado, mas os dados ficam pendentes de uma nova tentativa. `despachar` também espelha `codigo_rastreamento` em `propostas_os` (best-effort — falha aqui só gera aviso em console).

`voltarStatus` desfaz exatamente 1 passo:

```text
ENTREGUE      -> EM TRANSITO (ou A RETIRAR, se foi retirada balcão)
EM TRANSITO   -> EXPEDICAO
A RETIRAR     -> EXPEDICAO
EXPEDICAO     -> EM ACABAMENTO
```

Não há retorno definido a partir de nenhum outro status (produção, acabamento antes de "EM ACABAMENTO" etc.) — a UI já esconde a opção "Voltar status" nesses casos.

## 3.1 Guarda de concorrência

Toda transição roda como `UPDATE propostas SET status_interno = novo WHERE id_int = X AND status_interno = statusEsperado`. Se a cláusula `WHERE` não achar nenhuma linha (porque outra aba já mudou o status), a operação falha com uma mensagem de conflito pedindo para recarregar a lista, em vez de sobrescrever silenciosamente um status mais novo.

## 3.2 Corrida documentada em "Voltar status"

Ao voltar de `ENTREGUE`, a escolha entre `A RETIRAR` e `EM TRANSITO` depende de um `SELECT` solto (sem lock) em `expedicoes.tipo_frete`/`retirado_por`, feito antes do `UPDATE` em `propostas`. Uma edição concorrente entre esse `SELECT` e o `UPDATE` pode, em teoria, escolher o braço errado. Isso é aceito conscientemente no código como operação de baixo volume/baixa concorrência (balcão) e reversível — um novo "Voltar status" corrige. A correção completa exigiria uma RPC transacional (`SELECT ... FOR UPDATE` + `UPDATE` na mesma transação), não implementada nesta fase.

## 3.3 Trilha de auditoria (`os_status_log`)

Toda transição bem-sucedida grava uma linha em `public.os_status_log` com `origem = 'EXPEDICAO_UI'`, `resultado = 'sucesso'`, `tipo_transicao` (`NATURAL` ou `RETORNO`), `ator_tipo = 'USUARIO'`, `ator_uid`/`ator_nome` do usuário logado, e o motivo (preenchido em "Voltar status"; nulo nas demais). Falha ao gravar essa linha não desfaz a transição — é só observabilidade: loga aviso em console e segue.

A tabela já existia (criada para o QR de produção) com RLS ligado e zero policies — só as RPCs `SECURITY DEFINER` do QR público conseguiam escrever. A migration `20260815_expedicoes.sql` deu à Expedição do ERP uma policy de `INSERT` para `authenticated`, sem `SELECT`/`UPDATE`/`DELETE`: escrita e esquecida do lado do client.

## 3.4 Entrada pela Revisão do boletim (16/08/2026)

O pedido também chega a `EXPEDICAO` pelo botão **"Confirmar revisão e liberar para Expedição"** da aba Revisão do boletim (`confirmarRevisao`, em `src/features/pedidos/services/revisao-expedicao.service.ts`). Regras que valem ali:

- a função **não escreve status por conta própria**: grava volume, tipo e peso bruto em `expedicoes` e delega a transição a `marcarPronto` — mesma guarda de concorrência, mesma trilha em `os_status_log`. Não existe um segundo caminho para o mesmo estado;
- o status comparado é relido do banco no momento do clique, não o que a tela viu ao abrir: um boletim fica aberto muito tempo;
- a liberação exige todos os setores conferidos (peso real + responsável) e, do pedido, quantidade de volumes, tipo e peso bruto. Sem peso, o pedido chegaria à Expedição sem como emitir etiqueta nem prepostagem;
- as pendências são listadas por setor antes do botão, que fica desabilitado até a lista esvaziar.

O critério e os campos estão descritos em `PEDIDOS-PRODUCAO.md` §19.

## 3.5 Ordem de escrita do despacho, e a janela que sobra (20/08/2026)

**`despachar()` grava `expedicoes` ANTES de transicionar.** Até 20/08/2026 era o contrário: o status ia primeiro, e uma falha na gravação dos dados deixava o pedido **fora do funil logístico com os dados pela metade** — o próprio código admitia isso na mensagem de erro, que mandava usar "Editar dados de expedição" para regravar. Invertida, uma falha de escrita deixa o pedido exatamente onde estava, e o expedidor tenta de novo.

**A inversão afrouxou a proteção anterior.** A ordem antiga existia por um motivo: *ganhar a transição primeiro* impedia que uma aba obsoleta sobrescrevesse os dados de um despacho já feito por outra aba. Gravando primeiro, essa garantia se perde. A mitigação é dupla:

1. uma **leitura prévia** de `propostas.status_interno` antes de escrever, que pega a aba obsoleta no caso comum e recusa com a mensagem de conflito;
2. a **guarda de concorrência da transição**, `.eq("status_interno", statusEsperado)`, preservada intacta (§3.1) — ela continua sendo quem garante que só uma chamada transiciona.

**A janela que sobra.** Entre a leitura prévia e o `upsert` existe um intervalo estreito em que uma aba obsoleta ainda regravaria `expedicoes`. Nesse caso a **transição falha** (a guarda pega), e a mensagem devolvida diz que os dados do despacho foram gravados e que o pedido segue em `EXPEDICAO`. Ou seja: o estado é consistente e recuperável — o pedido não sai do funil —, mas os dados na linha de `expedicoes` podem ser os da aba errada. É a mesma classe de corrida aceita conscientemente em §3.2, pelo mesmo motivo: balcão, volume baixo, e reversível pela tela de edição.

**Fechar a janela de vez exige mover o despacho para uma RPC** `SECURITY DEFINER`, com `SELECT ... FOR UPDATE` na proposta e as duas escritas na mesma transação — igual ao que já foi feito em `exp_aplicar_recotacao`. Não implementado nesta fase.

### A pendência de fundo: não existe rota de API para despachar

O despacho inteiro é **PostgREST direto do browser**. `expedicao-acoes.service.ts` usa `getSupabaseClient()`, não há rota em `src/app/api/expedicao/` para despachar, e a RLS de `propostas` é permissiva (há uma policy `update_all_propostas` com `USING (true) WITH CHECK (true)` e uma `acesso geral completo` para `ALL`).

Consequência prática: **`camposMinimosDespacho` é a única trava que existe**. Ela roda nos dois lados — no `disabled` do botão e dentro do `despachar()` — precisamente porque não há servidor para revalidar. Quem chamar o PostgREST por fora contorna tudo.

A mesma RPC que fecharia a janela de concorrência resolveria isto junto, movendo a validação para o banco. As duas coisas são o mesmo trabalho, e é por isso que estão registradas no mesmo lugar.

### A mesma dívida no Orçamento: `editar-paga` (26/08/2026)

Desde 26/08/2026 esta pendência tem uma **terceira** ocorrência, fora da Expedição, e pelo mesmo motivo — vale registrar aqui porque o conserto é o mesmo trabalho.

`POST /api/orcamentos/editar-paga` recusa edição de proposta com cobrança ativa não confirmada quando a edição **muda o valor**: o link de pagamento já está com o cliente, tem valor fixo no provedor e não pode ser ajustado, só cancelado e reemitido. A checagem compara **campo a campo** o `formState` contra o banco (`src/features/orcamentos/lib/edicao-financeira.ts`), e não pelo total — o `novoTotal` que chega na requisição é o cálculo do client, e a própria rota registra que ele "serviu só para escolher o caminho": quem decide o valor gravado é o banco, depois dos triggers de `produtos_proposta` e `cotacao_frete` e da consolidação final do `saveProposta`.

A comparação campo a campo **reduz** a janela, mas não a fecha: entre a validação e a gravação o estado ainda pode mudar, e `saveProposta` roda várias escritas por PostgREST, sem transação que as una. Se a divergência aparecer depois, a proposta já foi gravada e não há `ROLLBACK` — sobra proposta e cobrança com valores diferentes.

Fechar de vez é o mesmo desenho das duas pendências acima: **RPC `SECURITY DEFINER` com `SELECT ... FOR UPDATE` na proposta, validação e escrita na mesma transação**. Não implementado.

## 3.6 Pedido complementar (14/09/2026)

Regra completa em `PEDIDO-COMPLEMENTAR.md` (§9 e §10). O que ela muda na Expedição:

- **Painel.** O principal mostra o selo **"+ compl. #Y"** (verde com o complemento em `EXPEDICAO`, âmbar fora dela) e o complemento mostra **"Compl. de #X"**. Complemento em `NOVO` ou `AGUARDANDO` aparece no card do principal mesmo fora do funil. Há filtro por vínculo (todos, só complementos, só principais), e a busca acha o par pelo número do outro.
- **Recusas no despacho do principal**, lidas do banco antes de qualquer gravação:
  - `COMPLEMENTO_FORA_EXPEDICAO` — há complemento aberto que ainda não chegou à Expedição;
  - `COMPLEMENTO_NAO_PAGO` — o complemento está em `EXPEDICAO` sem pagamento integral (`cc__valor_pago(Y) >= round(valor_total, 2)` e total maior que zero, comparados em centavos).

  A saída nos dois casos é o override **"Desvincular e despachar separado"**, com motivo obrigatório. Ele chama `desvincular_pedido_complementar` (permissão `expedicao.processar`) antes do upsert; falhando o desvínculo, nada do despacho é gravado.
- **Despacho conjunto.** Despachar o principal leva junto o complemento em `EXPEDICAO` e pago. A linha de `expedicoes` do complemento recebe a **mesma `data_despacho`**, o mesmo transporte, endereço e tipo de volume, e `obs` *"Despachado junto com #X"*. **Não** recebe peso, volumes, código de rastreio nem código de objeto: o webhook dos Correios casa o evento por código com `maybeSingle`, e duas linhas com o mesmo código quebrariam o recebimento. O rastreio do complemento vai para `propostas_os.codigo_rastreamento`. A transição do complemento é a mesma do principal e fica em `os_status_log` com o motivo *"Despacho conjunto com #X"*. Falha no complemento não desfaz o principal: o modal avisa, e o despacho no próprio complemento repete o passo.
- **Despachar o complemento sozinho.** Com o principal ainda sem `data_despacho`, recusa com `COMPLEMENTO_SEGUE_PRINCIPAL`. Com o principal já despachado, é o **caminho de repetição**: copia os campos do `expedicoes` do principal e aplica a mesma guarda de pagamento. Sem pagamento integral, recusa com `COMPLEMENTO_NAO_PAGO`; com o override e motivo, o complemento é desvinculado e segue como despacho próprio, com os dados do modal.
- **Coleta e entrega.** `confirmarColeta`, `marcarEntregue` e `confirmarRetirada` do principal propagam para o complemento que está no mesmo status. **"Voltar status" não propaga** (limitação registrada no doc da regra).
- **Documentos.** A etiqueta 10×15 do principal imprime **"#X + #Y"**; a declaração de conteúdo lista os itens dos dois pedidos; a prepostagem continua sendo **um objeto só**, do principal.
- **Destino do despacho.** A regra das três saídas (`A RETIRAR`, `EM TRANSITO` ou aguardando coleta) saiu de dentro de `despachar()` para `src/features/expedicao/lib/destino-despacho.ts`, a mesma para os dois pedidos da caixa.
- **Pendente:** uma caixa com duas NF-e — decisão com a contabilidade. A etiqueta imprime a nota do principal.

## 3.7 Reenvio de pedido devolvido — fase 1 (22/10/2026)

Pedido `EM TRANSITO` devolvido pela transportadora volta a `EXPEDICAO` para sair de novo, sem Arte nem Produção, com endereço e/ou tipo de envio novos, **desde que o frete não mude**. Diferença de frete no reenvio (cobrança, abono, devolução) é a fase 2.

- **Banco** (migration `20261022_exp_reenvio_fase1.sql`): tabela `expedicao_reenvios` (uma linha por ciclo; RLS só leitura) e RPC `exp_reenviar_pedido(p_id_int, p_ciclo, p_id_endereco_entrega, p_tipo_frete, p_motivo, p_modalidade)`, SECURITY DEFINER, permissão `expedicao.reenvio` (catálogo, seção Expedição; nenhum perfil nasce com ela; Administrador passa pelo fallback de `cc__assert_permissao`), `FOR UPDATE` em `propostas` e `expedicoes`, chave idempotente `REENVIO:<id_int>:<ciclo>` (a mesma chave devolve o registro sem gravar de novo; ciclo fora de ordem é recusado).
- **O que grava:** o registro (motivo, autor da sessão, endereço/CEP/tipo anterior e novo, quem paga, veredito do frete e `envio_anterior` = cópia inteira da linha de `expedicoes`); em `expedicoes`, só `id_endereco_entrega` e `tipo_frete` (se o tipo muda, transportadora, vínculo e categoria voltam a nulo); `propostas.status_interno` `EM TRANSITO → EXPEDICAO` com guarda de status; `os_status_log` com motivo e autor (`origem = 'EXPEDICAO_REENVIO'`, `tipo_transicao = 'RETORNO'`). Não toca `cotacao_frete`, `valor_total`, NF, Conta Corrente, `pagamentos_v2`, arte, produção nem a engine de status.
- **`data_despacho` fica.** Depois do despacho vale o endereço gravado (`lib/endereco-entrega.ts`); é isso que faz o endereço novo valer na etiqueta, na prepostagem, na declaração, no modal e no Vibe Entregas. O reenvio está **aberto** enquanto `expedicoes.data_despacho = expedicao_reenvios.data_despacho_anterior` do último ciclo (`lib/reenvio.ts`); o próximo Despachar grava data nova e o fecha. Sem coluna nem trigger novos em `expedicoes`. Como `expedicoes` tem uma linha por pedido, o histórico do primeiro envio vive na cópia do registro (e em `audit.logs_v2`).
- **Frete:** em CIF, com CEP ou tipo diferentes do envio anterior, a RPC lê `exp_trava_frete_despacho` (sem consumir liberação) e só aceita `SEM_DIVERGENCIA` ou `DENTRO_DO_LIMITE` com diferença zero. Recotar, valor diferente, liberação de ADM ou sem cotação: recusa (`EXP_REENVIO_FRETE`). Troca de quem paga: `EXP_REENVIO_QUEM_PAGA`. FOB passa (frete do cliente). Mesmo CEP e mesmo tipo passam sempre.
- **Saldo a definir** (migration `20261022_exp_reenvio_trava_saldo.sql`, mesmo dia): antes de gravar, a RPC consulta `exp_saldo_despacho` — o mesmo critério da trava de saldo do despacho, sem outro — e, com `bloqueia`, recusa com `EXP_REENVIO_SALDO` + a mensagem dela + "o saldo precisa ser resolvido (cobrança paga ou abono) antes do reenvio" (DETAIL = o veredito). Necessário porque a trigger `trg_exp_trava_despacho_saldo` só age no primeiro `data_despacho` e o reenvio mantém a data anterior. A janela de Reenviar consulta a mesma função ao abrir, mostra o saldo e trava o botão.
- **Também recusa:** complemento (`EXP_REENVIO_COMPLEMENTO`), principal com complemento não cancelado (`EXP_REENVIO_COM_COMPLEMENTO`), sem despacho, com `data_entrega`, endereço que não é do cliente nem do pagador, CEP inválido.
- **As travas continuam como estão.** A de saldo e a de frete (triggers) só agem no primeiro `data_despacho`, e o redespacho não passa por elas no banco; o `despachar()` da tela continua consultando `exp_trava_frete_despacho` antes de gravar, e o modal passa a avaliar a trava e os campos mínimos de DESPACHO quando há reenvio aberto. Nada foi afrouxado.
- **Painel:** item **Reenviar (pedido devolvido)** no menu (EM TRANSITO, `expedicao.reenvio`), selo **Reenvio N**, faixa no modal Despachar. Pedido com reenvio aberto não é "aguardando coleta" (`aguardandoColeta` ganhou `!reenvio.aberto`).
- **Avisos, sem resolver:** o objeto antigo dos Correios segue cobrando até ser cancelado no portal (a etiqueta nova sai pela regeração da prepostagem, que já pede confirmação; até lá o webhook ainda casa eventos do código antigo); a Azul emite uma AWB por pedido.

---

# 4. Regra de Nota Fiscal

A falta de NF-e autorizada nunca bloqueia uma transição de status ou o despacho — é alerta, não trava:

- No modal Despachar, se o pedido não está com NF `AUTORIZADA` e é o primeiro despacho (não uma edição posterior), aparece um aviso vermelho com uma caixa de confirmação ("Despachar mesmo assim..."); o botão de confirmar só funciona depois de marcá-la.
- Reabrir o modal em modo edição (já despachado) não repete esse aviso.
- O chip de alerta "Sem NF" (contagem no topo da tela) e o badge "SEM NF" na coluna NF da lista só existem para pedidos nas etapas `PRONTO`, `A_RETIRAR` ou `EM_TRANSITO`. Em produção ou acabamento, não ter NF ainda é normal e não gera alerta; em `ENTREGUE`, o alerta também deixa de aparecer.

---

# 5. Normalizador de Tipo de Frete

`normalizarTipoFrete()` (`src/features/expedicao/lib/tipo-frete.ts`) reduz o texto livre de `cotacao_frete.servico` a 6 categorias canônicas (`TipoFreteNormalizado`):

| Categoria | Regra de match | Exemplos reais e nº de ocorrências (levantamento de 15/08/2026) |
|---|---|---|
| `CORREIOS` | "SEDEX" ou "PAC" como palavra isolada | SEDEX (490) |
| `MOTOBOY` | contém "MOTOBOY" | MOTOBOY (69) |
| `TRANSPORTADORA` | contém SÃO MIGUEL, UNESUL, BRASPRESS/BRASPESS, AZUL, ECOMM, VEPPO, TROCA ou a palavra "TRANSPORTADORA" | SÃO MIGUEL (28), AZUL ECOMM/ECOMM/AZUL (34), VEPPO/VEPPO-RS (23), UNESUL (5), BRASPRESS/BRASPESS (3), TROCA (2), TRANSPORTADORA PARCEIRA (5) |
| `RETIRA_BALCAO` | contém "RETIRA" ou "BALCAO" | RETIRA* (25) |
| `SEM_CUSTO` | contém "SEM CUSTO" | SEM CUSTO (97) |
| `INDEFINIDO` | não casa com nada acima | FRETE INCLUSO (1077 — nome enganoso, mas cai aqui), e lixo textual ("12", "AS", "DD", "NÃO", "FRETE"...) |

Duas decisões importantes do normalizador:

- **"SEM CUSTO" é frete grátis, não é retirada.** Corrige a heurística antiga da tela, que classificava "SEM CUSTO" como retirada local — são conceitos diferentes (envio sem cobrança vs. o cliente vem buscar no balcão).
- A checagem de "RETIRA" acontece antes da de "TRANSPORTADORA" (para não classificar errado um serviço que combine as duas palavras); acentos são removidos do texto antes de qualquer comparação.

Essa normalização só se aplica enquanto não há uma escolha explícita do expedidor: assim que o despacho grava `expedicoes.tipo_frete`, esse valor passa a valer para o pedido (precedência da seção 2.1).

**A Unesul saiu da cotação em 19/08/2026, mas continua no normalizador — de propósito.** O sistema parou de oferecer cotação nova dela: o bloco que lia o `un` da RPC `calcular_frete_transportadora` foi removido de `solicitarCotacaoTransportadoras` (`src/features/orcamentos/services/frete.service.ts`). A RPC segue devolvendo as três colunas (`sm`, `un`, `mb`) e a tabela `transportadoras` não foi alterada — quem decide é o código, e São Miguel e Motoboy continuam cotando normalmente pela mesma chamada.

O que motivou: as tarifas UN estavam degradadas a ponto de virar ficção — `1kg_UN` zerado em **todas** as 919 linhas da tabela e `extra_UN` sobrando em torno de **R$ 1,00/kg sem piso** (40 das 87 linhas ativas com exatamente 1,00). Na prática a Unesul aparecia sempre como a opção mais barata da lista: numa cotação real para Santa Cruz do Sul/RS com 500 g, ela saía a **R$ 0,50** contra R$ 59,50 da São Miguel. A última cotação Unesul gerada foi em 26/07/2026.

**`UNESUL` permanece em `normalizarTipoFrete`** (categoria `TRANSPORTADORA`) porque parar de oferecer não apaga o passado: são **35 cotações gravadas, 5 delas escolhidas** (propostas 19713, 18874, 18866, 18044 e 15463, todas em `NOVO`), que precisam seguir legíveis no painel, no PDF e nos relatórios. Tirar a palavra do normalizador jogaria essas cotações em `INDEFINIDO` — o histórico ficaria sem ícone e sem rótulo. **Não há cadastro de Unesul em `clientes`**, então nada a desativar ali: ela nunca foi selecionável como transportadora FOB.

## 5.1 Modalidade do frete: quem paga (18/08/2026)

O tipo de frete responde **por onde vai**. A modalidade responde **quem paga** — são dimensões ortogonais, e o sistema só tinha a primeira. Por isso o modal de despacho chegou a oferecer "Sem custo" como se fosse um tipo de transporte.

A modalidade é declarada pelo expedidor e gravada em **`expedicoes.modalidade_frete`** (`text`, nullable, CHECK `RETIRA | FOB | CIF`, migration `20260818_expedicoes_modalidade_frete.sql`). Tipo e constantes em `src/features/expedicao/types.ts`.

| Modalidade | Significado | Transportes oferecidos no passo 2 |
|---|---|---|
| `RETIRA` | o cliente busca no balcão | nenhum — o submit força `tipo_frete = RETIRA_BALCAO`, `transportadora_nome = "Retira balcão"`, `id_transportadora_cliente = null`, destino `A RETIRAR` |
| `FOB` | transporte por conta do cliente | Transportadora, Motoboy |
| `CIF` | transporte por conta da empresa | **Correios**, Transportadora, Motoboy |

> ### CIF recota, mas ainda não grava (19/08/2026)
>
> `CIF` grava quem paga, libera os Correios no passo 2 e, desde 19/08/2026,
> **habilita a recotação do frete no despacho** — Parte C, Etapa 1: rota
> `POST /api/expedicao/recotacao/cotar` e botão no modal Despachar, visíveis
> só quando o pedido está em `EXPEDICAO` **e** a modalidade efetiva é `CIF`.
>
> A recotação é **estritamente somente leitura**. Ela cota de novo a partir do
> endereço de entrega, do peso resolvido (mesma precedência da seção 2) e do
> subtotal dos itens, e mostra a diferença de cada opção contra o que a
> proposta cobra hoje. Ela **não altera `valor_frete`/`valor_total`, não
> escreve em `cotacao_frete`, não toca `expedicoes` e não lança nada na Conta
> Corrente** — o painel de resultado diz isso em rodapé, para o expedidor não
> supor que escolher ali mudou alguma coisa.
>
> **Seguem pendentes as etapas de escrita**: o ledger `expedicao_recotacoes`
> com a gravação do frete recotado em `propostas.valor_frete`/`valor_total`, o
> lançamento da diferença na Conta Corrente, a alçada do expedidor e a
> aprovação do Financeiro — ver seção 10.
>
> ### Recotar depende de liberação de um admin (20/08/2026)
>
> O expedidor **não tem autonomia** para recotar. O botão "Recotar frete" no
> modal Despachar **nasce bloqueado**, com cadeado e o motivo escrito — ele
> não some, porque o expedidor precisa saber que a função existe e de quem
> depende. Um admin libera **caso a caso**, pelo menu **Ações** da lista de
> Expedição.
>
> A liberação é registrada em `public.expedicao_recotacao_liberacoes`, uma
> linha por autorização, e tem quatro propriedades:
>
> - **cobre o fluxo inteiro** — ver as opções (rota `cotar`) e aplicar uma
>   delas (rota `aplicar`). Uma liberação habilita as duas coisas;
> - **é de uso único** — consumida quando uma aplicação acontece, e o botão
>   volta a bloquear. **Recotar sem aplicar não consome**: ela vale até ser
>   usada;
> - **é por pedido**, nunca permissão geral de perfil;
> - **não expira por tempo.** Só por consumo ou por revogação. Não há job para
>   varrer, e expiração preguiçosa espalharia a mesma regra de prazo por três
>   lugares (UI, `cotar`, `aplicar`) — três chances de divergirem.
>
> **Uma liberação ativa por pedido**, garantida pelo índice único parcial
> `exp_lib_uma_ativa_por_pedido` (`WHERE consumida_em IS NULL AND revogada_em
> IS NULL`) — mesma técnica de `ux_ccp_uma_aberta_por_proposta` na Conta
> Corrente. Liberar um pedido já liberado é **idempotente**: devolve a
> existente, não cria segunda linha e não é erro na tela. Consumir ou revogar
> abre o slot para uma nova, o que preserva o histórico em vez de sobrescrever.
>
> **O consumo é atômico e acontece dentro da transação da aplicação.** Em
> `exp_aplicar_recotacao`, um `UPDATE ... WHERE consumida_em IS NULL RETURNING`
> reivindica a liberação depois dos gates e antes das escritas: duas aplicações
> simultâneas não passam com uma liberação só, porque a segunda transação
> bloqueia na trava de linha e depois casa zero linhas. E a checagem de
> idempotência por `chave` vem **antes** do consumo — um retry de rede devolve
> o registro anterior e não queima uma segunda autorização do admin.
>
> **Revogação**: liberação dada por engano se desfaz pelo item "Cancelar
> liberação", no mesmo menu, com a mesma permissão. Só alcança liberação
> **ativa e não consumida** — o que já foi usado não se desfaz por ali.
>
> **Permissão: `expedicao.admin`**, que já existia no catálogo de perfis e não
> era usada em lugar nenhum do código. Vale o fallback padrão do projeto:
> super admin passa sempre, a chave no perfil passa, e `is_admin` passa por
> fallback. Ou seja, **a chave não restringe quem já é admin** — ela existe
> para poder delegar a liberação a um supervisor sem dar admin geral do ERP.
>
> **Trilha em três camadas**: a própria tabela (quem liberou, quando, quando
> consumiu, por qual aplicação, quem revogou e por quê); o trigger
> `audit.log_row_changes_v2()`, que ela carrega porque **sofre UPDATE** —
> diferente do ledger `expedicao_recotacoes`, que é append-only e por isso é a
> própria trilha; e linhas em `propostas_chat` na liberação e na revogação,
> gravadas pelas rotas em best-effort, fora da transação.
>
> **O pedido 20960 não recebeu liberação retroativa.** Ele teve a aplicação #1
> do ledger em 20/08/2026, antes desta regra existir. Liberação é autorização
> *prévia*: fabricar uma depois inventaria um ato administrativo que não houve
> e o assinaria em nome de alguém. O ledger já guarda autor, data e valores
> daquela aplicação. Na prática ele volta a ficar bloqueado como todos os
> outros — que é exatamente o comportamento desejado.

**Por que Correios só em CIF.** A prepostagem sai pelo cartão de postagem da empresa, que é quem paga. Em FOB quem posta é o cliente, com contrato próprio — não há serviço dos Correios a cobrar dele. Daí a trava não ser só de UI: os botões de prepostagem exigem `modalidade === "CIF"` além de `tipo_frete === "CORREIOS"` (seção 6.2).

**Ordem no modal** (`DespacharModal.tsx`), inclusive em modo edição — a modalidade é informação nova, e pedido despachado antes de 18/08/2026 precisa poder ganhar uma:

1. **Modalidade** — sempre; sem ela o botão de confirmar recusa com aviso.
2. **Como vai** — só em FOB/CIF, com a lista da tabela acima.
3. **Transportadora** — cadastrada (`clientes` com `categoria = TRANSPORTADORA`) ou nome livre.
4. **Endereço, rastreio e prepostagem** — como antes.

**Sem chute e sem backfill.** O modal só pré-seleciona a modalidade quando ela já foi declarada — no despacho ou no orçamento (seção 5.2) — ou quando a cotação diz `RETIRA_BALCAO` sem ambiguidade. Pedido cotado como "Sem custo" ou indefinido abre **sem modalidade**, obrigando a escolha — o texto da cotação é ambíguo o bastante para o banco (`osqr__forma_entrega`, que o lê como indefinido) e o TypeScript (`normalizarTipoFrete`, que o lê como envio) divergirem entre si. Pelo mesmo motivo nenhuma das migrations fez backfill: a modalidade nasce quando alguém a declara.

**Pedido legado com envio pelos Correios.** Marcar `FOB` num pedido cujo transporte gravado é `CORREIOS` **nunca** troca o transporte sozinho: aparece um aviso com o código do objeto/prepostagem e uma confirmação explícita ("este pedido deixa de ir pelos Correios"), e o passo 2 fica fechado até o expedidor decidir. Confirmando, só o rótulo do transporte muda para `TRANSPORTADORA` — **prepostagem, código de objeto, rastreio e etiqueta oficial continuam gravados** e a etiqueta oficial segue emitível, porque ela depende da prepostagem, não do tipo. Desmarcar, ou trocar de modalidade, devolve o transporte a `CORREIOS`.

**`SEM_CUSTO` saiu do despacho, não do sistema.** A categoria continua na union, no `LABELS`, no `ICONE_TIPO_FRETE`, no `normalizarTipoFrete`, no filtro do painel e nas colunas do kanban — são 98 cotações vivas, geradas continuamente pelo Orçamento ("Retirada Local" para UF = RS), e o painel precisa seguir exibindo e filtrando esses pedidos. O que mudou é que o expedidor não pode mais *escolher* "Sem custo" como transporte: chegando um pedido assim, ele declara a modalidade.

## 5.2 A modalidade nasce no Orçamento (18/08/2026)

A modalidade estreou no despacho, mas esse é o lugar errado: quem sabe se o cliente assume o frete é **o vendedor**, no momento da venda. Desde 18/08/2026 ela é declarada na **aba Fretes do Orçamento** e atravessa o fluxo até a Expedição.

**Campos**, aditivos em `public.propostas` (migration `20260818_propostas_modalidade_frete.sql`):

| Coluna | Tipo | Papel |
|---|---|---|
| `modalidade_frete` | `text`, nullable, CHECK `RETIRA \| FOB \| CIF` | quem paga, no mesmo vocabulário de `expedicoes.modalidade_frete` |
| `id_transportadora_cliente` | `integer`, nullable, FK → `clientes(id_cliente)` | transportadora definida em FOB — **FK, não texto livre** |

**Na tela** (`OrcamentoFormPage.tsx`, aba "7. Fretes e Entrega", vale também para proposta avulsa):

- as três modalidades, com os rótulos da Expedição;
- em **FOB**, seletor de transportadora alimentado por `getTransportadoras()` — `clientes` com `categoria = TRANSPORTADORA` **e** `ativo = true`, a mesma fonte do despacho;
- **FOB sem transportadora não salva**: o botão recusa com toast e reabre a aba Fretes. É justamente o dado que a Expedição vai usar.

**FOB e RETIRA valem zero.** Em FOB o cliente contrata e paga o transporte; em RETIRA não há transporte nenhum — a mercadoria é buscada no balcão. Nos dois não há frete a cobrar, qualquer que seja a cotação em tela. (RETIRA entrou em 04/09/2026, com a proposta 21699: cotada em CIF/SEDEX e trocada para RETIRA, ela seguiu cobrando os R$ 17,43 da cotação anterior, porque a aba Fretes esconde os cards mas não desmarca o que já estava escolhido. O predicado único é `modalidadeCobraFrete`.) A regra vive num ponto único — `src/features/orcamentos/lib/modalidade-frete.ts` — e é aplicada na **fronteira de consumo**, os três lugares que precisam concordar: o resumo da tela, o resumo do salvamento e o valor gravado em `propostas.valor_frete` e `cotacao_frete.valor`. Os valores cotados continuam visíveis na lista como referência; só a opção **escolhida** é zerada.

Consequência: **nenhuma escrita nova em `cotacao_frete`**. O zero desce pelo `DELETE` + `INSERT` que o salvamento já fazia — ver o aviso da seção 2 sobre os triggers dessa tabela.

### CIF é o padrão desde 19/08/2026, e o passado fica como está

CIF responde por cerca de **95% dos pedidos**. Nascendo nula, a modalidade dependia de alguém lembrar de declarar — e ninguém lembrava: em 19/08/2026 havia **8.238 propostas sem modalidade e zero pedidos CIF** no banco, um mês depois de a coluna existir. Sem um único pedido CIF, a recotação da Parte C não tinha como sequer ser exercitada.

Desde 19/08/2026 **proposta nova nasce `CIF`**, pelos dois caminhos que criam proposta: a aba Fretes (`createInitialState`) e o Maestro (`maestro-save-proposta.server.ts`). RETIRA e FOB continuam como escolha explícita, e CIF **não exige transportadora** — só FOB exige.

O default é seguro porque **CIF e "sem modalidade" produzem exatamente o mesmo dinheiro e o mesmo rótulo**: `valorFreteEfetivo` e `aplicarModalidadeNosFretes` só agem em FOB e em RETIRA, e `nomeTransporteEfetivo` devolve o serviço cotado para tudo que não é FOB. Quem zera o frete é FOB e RETIRA, nunca CIF. Seis asserções em `scripts/testes/modalidade-frete-rotulo.test.mts` fixam essa equivalência, para o dia em que CIF ganhar regra própria a quebra aparecer no teste e não na tela.

**Propostas anteriores a 19/08/2026 permanecem com `modalidade_frete` nula, por decisão.** O backfill foi levantado e **recusado** em 19/08/2026. O critério seguro chegou a ser montado — proposta normal, não cancelada, `valor_frete > 0`, cotação escolhida que não fosse retirada nem "sem custo", o que selecionava **635 linhas**. O que barrou não foi o critério, foi um efeito colateral irreversível:

- os dois triggers `BEFORE UPDATE` de `propostas` (`propostas_set_timestamp` e `trg_set_updated_at`) fazem `NEW.updated_at = now()` **incondicionalmente**;
- a lista de Orçamentos ordena no servidor por `updated_at DESC, id_int DESC`, e a coluna "Data / Hora" exibe `updatedAt || createdAt`;
- o backfill recarimbaria as 635 (algumas de junho), jogando-as à frente de **4.783 propostas** e exibindo todas com a data de hoje — ocupando as primeiras páginas da lista;
- **o rollback não desfaz isso**: devolveria `modalidade_frete` a null, nunca o `updated_at` original. Evitar exigiria desligar os triggers, o que não se faz por um dado retroativo.

E não é necessário: **só o fluxo novo consome a modalidade** — a pré-seleção do despacho, a divergência entre orçamento e bancada, e a recotação da Parte C. Nada retroativo depende dela. O conjunto sem modalidade também encolhe sozinho conforme as propostas são tocadas: caiu de 636 para 635 em meia hora, no dia em que o default entrou.

Registrado para não ser reaberto sem motivo novo: se um dia a modalidade retroativa passar a ser necessária, o custo a discutir é a ordenação da lista, não o critério de seleção.

> ### Por que a edição para em LIBERADO
>
> Os dois campos ficam **somente leitura quando `status_interno` não é `NOVO` nem
> `AGUARDANDO`** (as formas compostas `NOVO / EM ARTE` e `AGUARDANDO / EM ARTE`
> contam como editáveis — a barra separa o estado de arte, não o estágio do
> pedido). A tela mostra um aviso âmbar com o motivo.
>
> O motivo é do banco, não de processo: salvar o orçamento faz `DELETE` +
> `INSERT` em `cotacao_frete`, e o trigger `trg_frete_sync_financeiro` reescreve
> `status_interno` a partir de `pagamentos_v2` — **com zero pagamentos ele força
> `NOVO` incondicionalmente**, sem guarda por status atual. Editar o frete de um
> pedido já liberado o rebaixaria e o tiraria do fluxo de produção. Em
> 18/08/2026 havia 5 propostas `EM PRODUCAO` e 3 `CANCELADO` sem nenhum
> pagamento — exatamente as que seriam rebaixadas.
>
> **Travado significa "não altera", nunca "apaga".** Fora da fase de orçamento os
> dois campos não entram no `UPDATE`, e o que o vendedor declarou permanece.

**Na Expedição, precedência em três níveis** (`DespacharModal.tsx`):

1. `expedicoes.modalidade_frete` — o que o expedidor declarou. **Soberana**: é o que aconteceu na bancada;
2. `propostas.modalidade_frete` — o que o vendedor declarou. Chega como pré-seleção;
3. nada — o modal abre sem modalidade e exige escolha.

A mesma precedência vale para a transportadora. Quando a transportadora vem pré-selecionada do orçamento e o despacho ainda não tem nome próprio gravado, o nome é resolvido pelo cadastro, não pelo texto da cotação.

**Divergência aparece, não bloqueia.** Se o expedidor escolher modalidade ou transportadora diferente da que veio do orçamento, um aviso azul nomeia as duas versões lado a lado. Vale o que o despacho declarar; **a Expedição nunca escreve em `propostas`**, e a diferença fica registrada nas duas pontas.

### Pendências conhecidas desta fase

1. **NF-e emite o código errado em FOB.** `nfe.service.ts` deriva a modalidade fiscal de `valorFrete > 0 ? 0 : 9`. Como FOB grava zero, a nota sai com **`9` (sem ocorrência de transporte)** quando o correto seria **`1` (por conta do destinatário)**. Nenhuma das 43 notas usa `1` hoje. O campo é editável na tela da NF-e, então há saída manual. Corrigir é decisão fiscal — fora desta tarefa.
2. **O avaliador de cobrança mostra o motivo errado.** `frete-desatualizado.ts` devolve `FRETE_SEM_CUSTO` para qualquer `valor === 0`, sem olhar modalidade. O comportamento acerta por acaso (FOB não deve bloquear cobrança por peso divergente, porque o cliente não paga frete à empresa), mas o motivo exibido mente. Falta um `FRETE_FOB` próprio.
3. ~~**Duplicar proposta perde a modalidade em silêncio.**~~ **Resolvida em 02/10/2026** para `copiar_proposta_v2`, a única que o app chama (`20261002_copiar_proposta_v2_fase1_cabecalho_frete.sql`): a cópia leva `modalidade_frete` e `id_transportadora_cliente`; `transporte_categoria` e `categoria_frete` vão só em FOB e RETIRA, onde saem da declaração — em CIF saem da cotação escolhida, que continua fora da cópia. `frete_escolhido` segue "À definir" e `valor_frete` zero. A função antiga `duplicar_proposta` não foi alterada e não tem chamador no app.

---

# 6. Etiquetas

## 6.1 Etiqueta interna (10×15 cm)

- Rota: `GET /api/expedicao/etiqueta?id_int=...&volumes=...` (`src/app/api/expedicao/etiqueta/route.ts`), exige permissão `expedicao.view`.
- Monta um "view model" (`montarEtiquetaViewModel`, `src/features/expedicao/services/etiqueta-viewmodel.service.ts`): remetente = `public.empresas` casada por nome com `propostas.empresa` (fallback: primeira empresa cadastrada); destinatário = cliente + endereço de entrega (mesma precedência da seção 2); número da NF só quando existe nota `AUTORIZADA` em `notas_fiscais`.
- PDF gerado com `@react-pdf/renderer` (`EtiquetaPdfDocument`, `src/features/expedicao/pdf/EtiquetaPdfDocument.tsx`): página de 100×150mm (10×15cm), **1 página por volume** (`vm.volumes`, ajustável por query param `volumes` na própria rota).
- No front, `abrirEtiqueta()` (`src/features/expedicao/services/etiqueta.client.ts`) abre a aba de forma síncrona no clique para não cair no bloqueio de pop-up do navegador; se for bloqueada mesmo assim, baixa o PDF por `fetch` autenticado com Bearer token.
- A rota registra a geração em `expedicoes.etiqueta_impressa_em` (migration
  `20260817_expedicoes_etiqueta_impressa.sql`) após render bem-sucedido —
  best-effort, falha no registro não bloqueia o PDF. É esse carimbo que
  alimenta o `etiquetaGerada`, hoje lido apenas pelo menu de ações (oferecer
  reimpressão). Ele NÃO pinta nem rotula nada no painel: o sub-estado
  "Aguardando transportadora" que ele alimentava foi removido em 03/09/2026 e a
  cor do card não depende mais de etiqueta (seção 1.3).

**Layout (redesenhado em 16/08/2026).** A versão anterior era uma lista de linhas de texto do mesmo tamanho, que deixava metade da etiqueta vazia e obrigava a ler tudo para achar a cidade. O desenho atual divide a página em blocos com moldura, hierarquizados pelo que o conferente e o transportador precisam ver de longe:

| Bloco | Conteúdo |
|---|---|
| Cabeçalho | título `DESTINATÁRIO` |
| Identificação | `NF-E` e `PEDIDO` lado a lado, em número grande (NF-E vira "—" sem nota autorizada) |
| Destinatário | nome em destaque, A/C quando houver, endereço, `BAIRRO`, **cidade/UF em corpo grande**, CEP ancorado no rodapé do bloco, e uma linha final com CNPJ/CPF e telefone |
| Transportadora | nome (ou `A DEFINIR`) e três colunas — Volumes (`n de N`), Embalagem, Peso bruto — mais o código de rastreio quando existir |
| Observação | `OBSERVAÇÃO DE TRANSPORTE`, só quando há `obs` |
| Rodapé | remetente em uma linha + QR pequeno |

O QR aponta para `{APP_URL}/orcamentos/:id_int` — **é conferência interna, não rastreio**: quem escaneia cai no pedido dentro do ERP. Se `APP_URL` não estiver definida, a rota usa o origin da própria requisição. Falha ao gerar o QR não derruba a etiqueta: sai sem ele.

> A tabela de layout de 16/08/2026 acima descreve a versão anterior. O desenho
> vigente é o de 02/09/2026 — réguas horizontais em vez de caixas, PEDIDO em
> corpo grande, destinatário (nome, A/C, endereço, bairro, Fone), CEP,
> CIDADE/UF, FORMA DE ENVIO, OBSERVAÇÕES, REMETENTE completo e rodapé com QR
> do site, DATA DE ENVIO e VOLUME — documentado no cabeçalho de
> `EtiquetaPdfDocument.tsx`. O QR codifica o site da empresa, não mais o
> pedido no ERP.

### O modal Despachar como resumo de conferência (04/09/2026)

O modal deixou de imitar a etiqueta. No lugar da prévia em formato de papel
entrou **um box de leitura** (`components/ConferenciaDespacho.tsx`) com os
dados do envio na ordem destinatário, endereço, bairro, Fone, CEP e cidade/UF,
forma de envio e observações. Vale para os **três** fluxos — 10×15, Correios e
Retira —, porque o que se confere é o despacho, não o documento que vai sair.
Os campos editáveis que sobraram (NF, peso, volumes, tipo e observações)
refletem no box na hora.

**A lógica não mudou, só o desenho.** Os dados continuam vindo do mesmo
`montarEtiquetaViewModel` do PDF, servido por
`GET /api/expedicao/etiqueta/previa` (JSON, sem carimbar
`etiqueta_impressa_em`), e as linhas derivadas continuam em
`lib/etiqueta-apresentacao.ts`. **Gerar a etiqueta segue salvando o formulário
antes de abrir o PDF**, e o layout vale também em "Editar dados de expedição".

**Três controles saíram da tela:**

| Controle | O que alimentava | Quem preenche agora |
|---|---|---|
| "Como vai" | `expedicoes.tipo_frete` | `transporteInicial`: resíduo FOB vira transportadora, senão o gravado, senão a normalização da cotação, com a guarda por modalidade |
| Box do endereço | nada — já era leitura | `id_endereco_entrega` continua vindo de `pedido.enderecoEntrega.id` |
| "Em nome de quem sai a etiqueta" | `id_cliente_destinatario_etiqueta` | ninguém: a coluna **não é mais gravada** |

O "Como vai" **nunca tocou `propostas.transporte_categoria`** — essa coluna é
do Orçamento. Medido antes de remover: nos **7** pedidos que aguardavam
despacho o automático acerta os 7; no histórico, **5 de 58** despachos tinham
transporte diferente do que ele escolheria (21330 CIF indefinido, 21244
cotação motoboy, e três legados sem modalidade).

**Por isso os campos de transportadora passaram a aparecer sempre**, em
qualquer transporte. Antes só existiam em `TRANSPORTADORA`: sem o select, um
pedido resolvido como Correios ou Motoboy sem nome gravado ficaria **travado**
— `camposMinimosDespacho` exige transportadora em todo despacho de transporte
e não haveria onde informá-la. Em Retira eles seguem ocultos, porque ali a
validação não exige transportadora e o submit força "Retira balcão".

**Quem sai na etiqueta virou regra fixa.** `idDestinatarioEtiquetaVigente`
perdeu o degrau do meio ("pedido já despachado imprime o cliente"): agora é
escolha **gravada** vence › senão o **pagador** quando existir › senão o
cliente. A base sustenta a regra: das **21** escolhas gravadas, as 21
escolheram o pagador. **Quatro** pedidos já despachados e sem escolha mudam o
nome impresso — 20974, 20464, 20382 e 18360; o 20464 passa de LISITON para
TICMAIS SOLUCOES. Medido e autorizado pelo dono. O nome do pagador na lista
passou a `nome || fantasia`, a mesma ordem do documento.

> **SUPERADO EM 18/09/2026 — o NOME deixou de sair do cadastro.** A regra acima
> continua valendo para o **id** (qual cadastro é lido: telefone, documento,
> cidade), mas o **texto do nome** passou a ser `enderecos.recebedor` do
> endereço de entrega vigente. A precedência do nome está em
> `nomeDestinatarioVigente`, no mesmo `lib/destinatario-etiqueta.ts`: escolha
> **gravada** no despacho › **recebedor** do endereço › o nome de hoje (o do
> cadastro), como fallback — nenhum volume sai sem nome. Vale nos quatro
> documentos: modal Despachar, etiqueta 10x15, prepostagem dos Correios e
> Declaração de Conteúdo. Motivo: no 22406 a caixa ia para uma pessoa e a
> etiqueta saía com o nome da igreja que paga. Medido em 18/09/2026 sobre 4.329
> pedidos em aberto: **47** mudam de nome, **2.340** não têm recebedor e seguem
> no nome de hoje, e nenhum pedido com escolha gravada muda. A linha **"A/C:"
> fica como está** — decisão do dono, a repetição é aceita.

**O telefone voltou a ser só do cadastro.** O campo editável e
`expedicoes.telefone_etiqueta` saíram do código — a coluna **fica no banco**,
sem leitura nem escrita, com todas as linhas nulas; não há migration de
reversão. A correção da regra **permanece**: vale o primeiro campo que *é*
telefone, não o primeiro preenchido, na 10×15 e na prepostagem dos Correios.

**Textos de apoio removidos** a pedido da direção: o da prévia, o do "Correios
não entra em FOB" (sem o select, FOB nunca ofereceu Correios — era explicação,
não trava), o do frete cotado e os das observações e da modalidade. Ficaram os
alertas operacionais: NF-e não autorizada com o checkbox, as mensagens de erro
e validação, o aviso de endereço ausente e o de congelamento nos Correios.

**Ajustes de layout, no mesmo dia.** O box ganhou tipografia de conferência: os
**valores** cresceram e os rótulos ficaram pequenos, com o **nome do
destinatário** como maior texto (24 px), seguido de endereço, bairro, CEP e
cidade/UF; forma de envio e observações em corpo intermediário. Conferido sem
estouro horizontal em 1500, 900 e 420 px. No cabeçalho, o **número do pedido**
passou a 24 px e peso extra, maior que o título.

**A transportadora deixou de ser editável.** Vale a que a proposta define: o
select do cadastro e o campo livre saíram, e ela aparece como leitura na linha
FORMA DE ENVIO do box. **A validação não foi afrouxada** e nenhum fallback novo
foi criado — `idTransportadoraCliente` e `transportadoraNome` continuam nascendo
do vínculo do orçamento e do nome derivado, que é o que já ia para `expedicoes`.

Medido antes de remover: dos **8** pedidos aguardando despacho, **nenhum** fica
sem transportadora — 3 são Retira (não exige), 3 têm vínculo do orçamento e 2
são CIF com o nome vindo do serviço cotado. Em **60** despachos confirmados,
**um** trocou a transportadora à mão: o **21174**, orçamento EXPRESSO SÃO
MIGUEL, despachado por TW TRANSPORTES. Esse tipo de caso — coleta trocada —
**deixa de ter onde ser registrado na Expedição**: "Editar dados de expedição"
abre o mesmo modal, e o único caminho restante é corrigir a proposta pela
correção de frete, que muda o registro comercial. Risco aceito pela direção em
04/09/2026.

Fica de pé um fallback **que já existia** no pipeline: em FOB sem vínculo,
`nomeTransporteEfetivo` devolve `"Transportadora a definir"`, string não vazia
que **passa** em `camposMinimosDespacho`. Antes o expedidor corrigia no campo;
agora isso seria gravado. Hoje são **0** pedidos ativos nessa situação e **0**
despachos históricos com esse texto gravado.

`limparRecotacao` saiu junto: seu único chamador era o select da transportadora,
e não há mais gesto na tela que torne uma recotação obsoleta.

**No PDF**, a nota fiscal saiu do topo e foi para o rodapé, ao lado do VOLUME,
em corpo menor e com rótulo "NF:" (o rótulo inteiro não cabia na coluna). O
número do pedido voltou a 38 pt e ao centro. O volume caiu de 26 para 22 pt com
a coluna mais larga: em 26 pt um "18/18" quebrava em duas linhas, defeito real
no PDF de 18 volumes do 21074.

## 6.2 Etiqueta oficial dos Correios (prepostagem)

Fluxo em duas etapas: gerar a prepostagem (grava o objeto no sistema dos Correios) e depois baixar o rótulo oficial em PDF.

- Geração: `POST /api/expedicao/correios/prepostagem` (`src/app/api/expedicao/correios/prepostagem/route.ts`), exige permissão `expedicao.processar`. Chama `criarPrepostagem()` (`src/lib/correios/cws.ts`), grava `expedicoes.correios_id_prepostagem`, `correios_codigo_objeto` e usa o código do objeto também como `codigo_rastreamento`; espelha em `propostas_os` (best-effort).
- Rótulo: `GET /api/expedicao/correios/etiqueta?id_int=...` (`src/app/api/expedicao/correios/etiqueta/route.ts`), exige permissão `expedicao.view`. Baixa o PDF assíncrono (`baixarRotuloPdf`, `tipoRotulo: "P"`, `formatoRotulo: "ET"`) com até 6 tentativas de poll.
- Status: `GET /api/expedicao/correios/status` informa se as credenciais estão configuradas (`configurado`) e qual ambiente (`ambiente`: `producao` ou `homologacao`).
- No modal Despachar, os botões "Gerar prepostagem SEDEX/PAC" só aparecem quando a **modalidade é `CIF`** (seção 5.1), o tipo de frete é `CORREIOS` e `correiosStatus()` confirma `configurado: true`.
- O formulário do modal é **salvo antes** de chamar a prepostagem: a rota lê peso e endereço já persistidos em `expedicoes`, então qualquer alteração ainda não salva na tela seria ignorada. Por isso `handleGerarPrepostagem` chama `salvarDadosExpedicao()` primeiro e só segue para os Correios se esse salvamento confirmar sucesso.

### Credenciais por empresa (16/08/2026)

Cartão de postagem e contrato são **por CNPJ**, e as empresas do grupo têm contratos distintos. A configuração é lida por empresa:

```text
CORREIOS_AMBIENTE=producao|homologacao          (global)
CORREIOS_<empresas.id>_USUARIO
CORREIOS_<empresas.id>_CODIGO_ACESSO            (aceita também um token cws-… pronto)
CORREIOS_<empresas.id>_CARTAO_POSTAGEM
CORREIOS_<empresas.id>_CONTRATO
CORREIOS_SERVICO_SEDEX / CORREIOS_SERVICO_PAC   (opcionais: 03220 / 03298)
```

- `lerConfigCorreios(idEmpresa)` procura primeiro a variável com sufixo da empresa e cai nas variáveis sem sufixo como padrão — ambiente já configurado no formato antigo continua funcionando.
- O segredo é reconhecido pelo prefixo: valor começando com `cws-` é tratado como **token pronto** (dura horas, precisa ser trocado à mão); qualquer outro valor é tratado como **código de acesso**, e aí o token é renovado a cada operação, sem manutenção.
- `correiosConfigurado()` sem empresa responde se **alguma** está configurada — é o que a tela usa para decidir se mostra os botões.
- A empresa remetente é resolvida por `resolverEmpresaRemetente()` (`src/lib/correios/empresa-remetente.ts`), casando `propostas.empresa` com `public.empresas` por `ilike`, com fallback para a primeira linha. **As duas rotas (prepostagem e rótulo) resolvem a empresa da mesma forma**, e isso é obrigatório: o rótulo só pode ser baixado com o mesmo cartão que criou a pré-postagem — resolver diferente devolveria 403/404 dos Correios.

Ver seção 9 para as limitações conhecidas dessa integração.

## 6.3 Declaração de conteúdo (sem NF)

- Rota: `GET /api/expedicao/declaracao-conteudo?id_int=...` (`src/app/api/expedicao/declaracao-conteudo/route.ts`), exige `expedicao.view`, mesmo esquema de autenticação da etiqueta (Bearer ou cookie).
- PDF A4 (`DeclaracaoConteudoPdfDocument`) montado por `montarDeclaracaoViewModel`: remetente e destinatário completos, itens reais do pedido (descrição, quantidade, valor), totais, os textos legais exigidos e linha de assinatura. A tabela sai com no mínimo 8 linhas — uma declaração com espaço em branco é preenchível à mão na bancada.
- Aparece no menu de ações **apenas quando o pedido não tem NF-e autorizada**. É o papel que acompanha o volume nesse caso: o rótulo dos Correios traz só a etiqueta de endereçamento, não a declaração.
- Não confundir com `itensDeclaracaoConteudo` do payload da prepostagem (seção 9): aquilo é campo de API, isto é documento impresso.

---

# 7. Rastreio (consulta sob demanda)

`rastrearObjeto()` (`src/features/expedicao/services/rastro.service.ts`) consulta **duas fontes, nesta ordem**, e só mostra erro depois que as duas falham:

| Ordem | Fonte | Cobre |
|---|---|---|
| 1ª | `GET /api/expedicao/correios/rastro` → API `srorastro` dos Correios | objetos dos contratos das empresas do grupo |
| 2ª | webhook n8n do dono (`.../webhook/rastro-e-deal-todos`, `POST { rastro }`) | o que a primeira não reconhece — código de transportadora, contrato de terceiro |

## 7.1 Um objeto só aparece para o contrato que o postou (19/08/2026)

A API do SRO devolve `200` com `SRO-009: Objeto não pertence ao contrato` quando a chave usada não é a do contrato dono do objeto. Comprovado em 19/08/2026 consultando o mesmo objeto com as três credenciais: a matriz é complementar — cada objeto responde para uma empresa e falha para as outras.

Foi o que quebrou o rastreio da Birô: o fluxo n8n tem **uma credencial só** (Ideal Gráfica), então devolvia corpo vazio para objetos de Birô e E3 — e a tela mostrava "Resposta inesperada do rastreador", que não distingue "objeto de outro contrato" de "rastreador fora do ar". Duas sessões de investigação foram para o lugar errado por causa dessa mensagem.

Por isso a rota **varre os contratos**: começa pela empresa da proposta (acerta de primeira no caso normal) e só então tenta as demais, via `empresasComRastro()`. Detalhes que custaram tempo e ficam registrados:

- o idioma vai no header **`Accept-Language: pt-BR`**; como query param a API recusa com `SRO-018`, mesmo recebendo o valor certo;
- `SRO-009` **não é erro de credencial** — tem situação própria (`outro_contrato`) e não interrompe a varredura;
- um erro real (chave sem permissão, Correios fora do ar) é preservado e vira a mensagem final, em vez de virar "não encontrado".

**Entrega é decidida pelo código do evento**, não por texto: `EVENTOS_ENTREGUE` em `src/lib/correios/eventos.ts` (famílias BDE/BDI/BDR, variantes 1/67/68/70) — a mesma lista que o receiver do webhook usa para marcar `ENTREGUE` sozinho, agora em ponto único. O SRO manda o tipo com zero à esquerda (`"01"`) e o webhook sem (`"1"`); `chaveEvento()` normaliza os dois. Testes em `scripts/testes/correios-eventos.test.mts`.

## 7.2 Webhook oficial dos Correios (17/08/2026)

O contrato tem a API Webhook (78) com o serviço `wh-rastro`: os Correios fazem
POST na nossa URL a cada evento do objeto — sem polling. Explorado via OpenAPI
v1.5.16 (leitura autenticada) em 17/08/2026.

- **Receiver**: `POST /api/correios/webhook`
  (`src/app/api/correios/webhook/route.ts`). Sem sessão de usuário — quem chama
  são os Correios; a autenticidade vem do HMAC `x-correios-signature` validado
  contra `CORREIOS_WEBHOOK_SECRET` (aceita SHA-256 hex/base64, com/sem prefixo
  `sha256=`; o formato exato se confirma no primeiro teste real). Escrita via
  service-role, mesmo padrão do QR público.
- **Efeitos** (trilha em `os_status_log`, `origem='CORREIOS_WEBHOOK'`,
  `ator_tipo='SISTEMA'`): postagem/coleta (`PO-1/2/9`, `CO-1/15/16`, `CMT-0`)
  move `EXPEDICAO` → `EM TRANSITO`; entrega ao destinatário
  (`BDE|BDI|BDR-1|67|68|70`) move para `ENTREGUE` (+`data_entrega`), inclusive
  direto de `EXPEDICAO` se o evento de postagem tiver se perdido. Qualquer
  evento assinado atualiza `expedicoes.correios_ultimo_evento(_em)` (migration
  `20260817_expedicoes_webhook_correios.sql`).
- **Tolerância**: corpo interpretado por campos comuns + regex de código de
  objeto (`AA123456789BR`) e de tipo de evento; evento sem objeto/pedido
  correspondente responde `200` e é ignorado (4xx faria os Correios reenviarem
  para sempre).
- **Assinatura**: gerida por `scripts/correios-webhook.mjs`
  (`--acao listar|assinar|testar|eventos`), usando `CORREIOS_<empresa>_WEBHOOK`
  como Bearer; vincula o contrato (`CORREIOS_<empresa>_CONTRATO`) à assinatura.
  Ordem de ativação: publicar o app (receiver no ar) → `assinar` → `testar`.
- **Pré-requisitos**: código de acesso CWS com APIs 78 (Webhook) e 534 (SRO
  Rastro); URL pública HTTPS com certificado de CA (Vercel atende);
  `CORREIOS_WEBHOOK_SECRET` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente.
- A consulta manual via n8n (acima) continua existindo — é o botão "Rastrear
  objeto"; o webhook é o caminho automático.
- Resposta esperada: `{ sucesso: boolean, mensagem: string }`. `mensagem` é texto formatado estilo WhatsApp (`*negrito*`, blocos `╭...╰` para eventos, emojis como marcadores de campo).
- `parseMensagemRastro()` interpreta esse texto num resumo (campo → valor, ex. "Status", "Situação atual", "Previsão de entrega") e numa lista de eventos (título, data, local, detalhe). Se o formato mudar no n8n e nada for reconhecido, o modal (`RastreioModal`) cai no texto bruto (`mensagemBruta`) — nunca quebra a tela.
- **Detecção de entrega**: considera entregue quando o texto (status + situação atual + título do 1º evento, em minúsculas) contém "entregue" **e não** contém "não entregue"/"nao entregue". Uma negação explícita nunca conta como entrega — distinção necessária porque mensagens como "Objeto não entregue — destinatário ausente" também contêm a palavra "entregue".
- O atalho **"Marcar entregue"** dentro do modal de rastreio só aparece quando três condições valem ao mesmo tempo: usuário tem permissão de operação (`expedicao.processar` + fallback admin), o rastreio deu `entregue: true`, **e** o pedido está na etapa `EM_TRANSITO` (não aparece para `A_RETIRAR`, nem depois de já `ENTREGUE`).

---

# 8. Permissões

| Permissão | Rótulo no catálogo | Libera no código |
|---|---|---|
| `expedicao.view` | "Visualizar Expedição" | Ver o painel `/expedicao`, gerar as duas etiquetas (interna e Correios) e a declaração de conteúdo |
| `expedicao.processar` | "Processar Envio / Retirada" | Marcar pronto, despachar, confirmar retirada, marcar entregue, voltar status, editar dados de expedição, gerar prepostagem Correios, e o override "Desvincular e despachar separado" do pedido complementar (§3.6) |
| `expedicao.reenvio` | "Reenviar Pedido Devolvido" | Item **Reenviar (pedido devolvido)** e a RPC `exp_reenviar_pedido` (§3.7). Nenhum perfil nasce com ela |

Fallback: `user.isSuperAdmin || user.isAdmin` sempre libera visualização e operação, tanto no client (`ExpedicaoPage.tsx`) quanto no server (`verificarPermissaoServerSide`, em `src/lib/auth/verificar-permissao.ts`, retorna `true` direto se `is_super_adm`; se o perfil do usuário não tiver a permissão específica nem `"*"`, o fallback final da função ainda é `is_admin`).

Duas notas de nomenclatura:

- **Não existe `expedicao.operar`.** Esse era o nome usado no plano original da task; o código implementado usa `expedicao.processar` em todo lugar (telas e rotas).
- O catálogo de perfis (`src/features/usuarios-perfis/components/PerfisPermissoesPanel.tsx`) também define `expedicao.admin` ("Configurar Expedição" — "Permite configurar métodos de envio e integrações logísticas"), mas nenhuma tela ou rota da Expedição checa essa chave hoje. Está reservada, sem uso.

---

# 9. Payload dos Correios: evidência real e limitações

A primeira versão de `src/lib/correios/cws.ts` foi escrita sem acesso ao Swagger oficial (login-gated) e validada por cruzamento de fontes públicas secundárias. **Em 16/08/2026 isso deixou de ser suposição:** duas pré-postagens foram criadas de fato em **produção** pelo fluxo n8n "Correios - Emissão de Etiquetas" do dono — `AD802864385BR` (Ideal Gráfica, cartão …6812) e `AD802865749BR` (E3, cartão …6696). O payload do ERP foi alinhado ao que comprovadamente passou:

| Campo | Antes (inferido) | Agora (exercido contra a API) |
|---|---|---|
| `cienteObjetoNaoProibido` | `"S"` | **`"1"`** |
| `itensDeclaracaoConteudo` | fora do payload (estrutura desconhecida) | **presente** — `{ conteudo, quantidade, valor }`; sem itens, vai um genérico de material gráfico |
| `numeroCartaoPostagem` / `numeroContrato` | ausentes | **presentes** (contrato só quando cadastrado) |
| `solicitarColeta` | ausente | **`"N"`** |
| `modalidadePagamento` | presente | **removido** — não existia no payload aprovado, e campo extra é candidato a 400 |
| `chaveNFe` / `numeroNotaFiscal` | ausentes | **desde 03/11/2026**, só com NF-e de venda autorizada (`escolherNotaAutorizadaDoPedido`): chave sem o prefixo "NFe" (44 dígitos) e número. Sem nota, o corpo é idêntico ao anterior. Nomes de fonte pública não oficial, ainda não exercidos contra a API: a primeira prepostagem com nota é a prova. Regra em `src/lib/correios/nota-da-prepostagem.ts`; montagem em `montarPayloadPrepostagem` (teste `scripts/testes/prepostagem-nfe.test.mts`) |

Limitações que continuam valendo:

1. **Dimensões declaradas fixas: 10×20×25 cm.** `cotacao_frete.altura`, `largura` e `comprimento` estão `NULL` em 100% das cotações reais — nenhum fluxo do sistema grava esses campos hoje. Enquanto isso não mudar, toda prepostagem sai com esse padrão de caixa (`src/app/api/expedicao/correios/prepostagem/route.ts`), independentemente do tamanho real do pacote.
2. **Celular e telefone são campos diferentes, e o par certo depende do número.** A API valida `celular` com 9 dígitos e `telefone` com 8: mandar um celular no campo `telefone` volta como *"Telefone do destinatário inválido"* — foi exatamente o erro da primeira emissão pela tela, e o mesmo que o fluxo n8n já havia resolvido. `contatoParaPayload()` decide pelo tamanho: 9 dígitos → `dddCelular`/`celular`; 8 → `dddTelefone`/`telefone`.
3. **Contato ausente é omitido, nunca vai vazio.** Menos de 10 dígitos após limpeza, ou tamanho fora do padrão brasileiro, e os campos somem do payload em vez de irem como string vazia — string vazia tem boa chance de virar 400.
4. **`codigoFormatoObjetoInformado: "2"`** continua por convenção histórica dos Correios, não por confirmação no Swagger.
5. **Token de curta duração.** Quando o segredo cadastrado é um token `cws-…` pronto, ele expira em horas e precisa ser trocado à mão. Cadastrar o **código de acesso** em vez do token elimina essa manutenção — o ERP renova o token a cada operação.

---

# 10. Pendências do Dono

1. Atribuir `expedicao.processar` aos perfis que efetivamente vão operar a expedição no dia a dia — a chave já existe no catálogo (`PerfisPermissoesPanel.tsx`); hoje, na prática, só admin/super admin conseguem operar (via fallback).
2. **Trocar token por código de acesso** nas empresas cadastradas com `cws-…` em `CODIGO_ACESSO` (seção 9, item 5). Enquanto for token, a emissão para de funcionar quando ele expirar, com erro de autenticação dos Correios.
3. Exercitar o contrato da empresa **2 (Ideal Birô)**: as prepostagens reais de 16/08/2026 cobriram Ideal Gráfica e E3; o cartão da 2 nunca foi usado de verdade.
4. Rodar um roteiro manual de validação visual: painel (cards, chips, filtros), os modais (Despachar, Confirmar retirada, Voltar status, Rastreio, Confirmar ação) e os PDFs — etiqueta interna e rótulo dos Correios impressos em 10×15 real, declaração de conteúdo em A4.
5. Preencher `telefone_nfe` nas empresas cadastradas sem esse campo (3 das 4 empresas, em 15/08/2026) — sem ele, o remetente sai incompleto na etiqueta interna e o contato some do payload da prepostagem (seção 9, item 3).
6. **Aprovar as etapas de escrita da recotação (Parte C).** As quatro decisões de negócio que travavam a Parte C **foram tomadas em 19/08/2026**: o novo valor de frete entra em `propostas.valor_frete`/`valor_total` (nunca em `cotacao_frete`, intocável pelos triggers da seção 2); a diferença vai para a Conta Corrente, com `FRETE` como exceção explícita à regra de 22/07, acumulando em vez de bloquear; a alçada do expedidor é de R$ 150 medidos sobre o **valor do frete novo**, e acima dela a operação é barrada, dependendo de aprovação do Financeiro. Com isso saíram a **Etapa 0** (alinhamento de `cc_abrir_pendencia` ao corpo vivo) e a **Etapa 1** (recotação somente leitura, seção 5.1) — as duas no ar. O que resta como decisão do dono é aprovar o plano das etapas seguintes: ledger `expedicao_recotacoes` e gravação do frete na proposta, lançamento da diferença na Conta Corrente, alçada e aprovação do Financeiro, e o que fazer quando já existe NF-e autorizada ou o pedido já está quitado. O plano da **Etapa 2** (aplicar a recotação e gravar o frete, ainda sem Conta Corrente) está em `docs/superpowers/plans/2026-08-19-recotacao-frete-etapa2.md`. A **Etapa 3** vai encontrar pela frente a falha registrada em `CONTA-CORRENTE-CREDITO.md` §4.2: `cc_abrir_pendencia` recusa proposta de cliente com tabela especial, porque `cc__total_soberano_proposta` ignora esse desconto. A Etapa 2 não depende disso — ela move `valor_total` pelo delta do frete, e não pela fórmula soberana.

**Variáveis de ambiente na Vercel:** as 13 dos Correios (`CORREIOS_AMBIENTE` + `CORREIOS_{1,2,3}_{USUARIO,CODIGO_ACESSO,CARTAO_POSTAGEM,CONTRATO}`) foram aplicadas em 17/08/2026, junto com as três do QR público (`OS_QR_PUBLICO_ENABLED`, `OS_QR_TOKEN_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`) e o redeploy correspondente.

---

# 11. Decisões de 15/08/2026

- A entrada no fluxo logístico parte de uma ação explícita do expedidor ("Marcar pronto"), não de automação por status.
- Dados de execução da expedição ganharam tabela própria, `public.expedicoes` (1 linha por `id_int`) — `propostas.peso` é `smallint` (estoura perto de 32kg) e `cotacao_frete` é histórico de cotação, que não deve ser mutado depois de fechado.
- Etiqueta interna no formato 10×15cm, uma página por volume, com QR de conferência.
- Falta de NF-e nunca bloqueia o despacho — vira alerta com confirmação explícita, não trava a operação.

## 11.1 Decisões de 16–17/08/2026

- **Credencial dos Correios é por empresa, não do sistema.** Cartão e contrato são por CNPJ; a empresa remetente sai da proposta e decide qual credencial usar — e a mesma resolução vale para baixar o rótulo.
- **Payload alinhado ao que passou de verdade**, não ao que a documentação secundária sugeria (seção 9).
- **Sem NF autorizada, o volume viaja com declaração de conteúdo** — documento próprio do ERP, oferecido no mesmo menu da etiqueta.
- **Etiqueta 10×15 hierarquizada por distância de leitura**: cidade/UF e números de NF/pedido em corpo grande; o resto em blocos com moldura.
- **Confirmação de transição usa modal do sistema**, nunca `window.confirm`.
- **Peso bruto entra pela Revisão do boletim**, não pela Expedição: quem embala é quem sabe o peso com embalagem, e a Expedição precisa dele já pronto para a NF-e.

## 11.2 Decisões de 18/08/2026

- **Quem paga e por onde vai são dimensões separadas** (seção 5.1). A modalidade ganhou coluna própria, aditiva, em vez de virar mais um valor de `tipo_frete` — que teria misturado as duas e quebrado filtro, kanban e rótulos.
- **`CIF` entra nesta fase só como rótulo**, sem cotação e sem qualquer efeito financeiro. A alternativa — deixar CIF fora da tela — desligaria a emissão pelos Correios, que é sempre CIF por natureza.
- **Correios fora do FOB**, por regra operacional e não só de UI: a postagem sai pelo cartão da empresa.
- **Nenhum rebaixamento silencioso de transporte.** Trocar um envio dos Correios por transportadora exige confirmação explícita do expedidor, e não apaga prepostagem, rastreio nem etiqueta.
- **`SEM_CUSTO` sai do despacho e permanece na leitura**: o Orçamento continua gerando essas cotações, e os pedidos precisam continuar visíveis e filtráveis.
- **A modalidade passa a nascer no Orçamento** (seção 5.2), onde a decisão de fato acontece — o despacho deixa de redescobri-la no fim do fluxo.
- **A edição da modalidade para em `LIBERADO`**, por causa do trigger de `cotacao_frete`, não por processo. Travado não apaga o que já foi declarado.
- **Divergência entre orçamento e despacho é exibida, nunca silenciada** — e resolvida sempre a favor do despacho, sem reescrever a proposta.
- **Transportadora do orçamento é FK para o cadastro**, não texto livre: é o que permite o despacho reaproveitar o vínculo e emitir etiqueta e rastreio.

---

# 12. Documentação Relacionada

- `./FLUXO-OFICIAL-STATUS-PROPOSTAS.md`
- `./PEDIDOS-PRODUCAO.md`
- `./PEDIDO-COMPLEMENTAR.md` — despacho conjunto do pedido complementar (§3.6)
- `../technical/PERFIS-PERMISSOES.md`
- `../technical/MATRIZ-SEGURANCA-ESCRITA-SUPABASE.md`
- `../technical/PADRAO-FILTROS-URL-NAVEGACAO.md`
- `../BUSINESS_RULES.md`
- `../SECURITY.md`

---

# Fonte da Verdade

Este documento descreve o estado implementado do módulo de Expedição.

O status oficial do pedido continua em `public.propostas.status_interno`; `public.expedicoes` guarda apenas a execução (peso aferido, volumes, transportadora, rastreio, prepostagem e datas).

Fontes principais:

```text
public.propostas
public.propostas_os
public.cotacao_frete
public.notas_fiscais
public.expedicoes
public.clientes
public.produtos_proposta
public.os_status_log
public.empresas
public.enderecos
```

`public.empresas` deixou de ser só a fonte do remetente impresso: é ela que define **qual credencial dos Correios** a operação usa (seção 6.2).

A Matriz de Segurança e o catálogo de permissões definem quem pode ver e quem pode operar.
