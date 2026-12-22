# Configurações: Dias sem expediente

> **Última revisão:** 22/12/2026
> **Caminho no menu:** Configurações → Dias sem expediente
> **Endereço:** `/configuracoes/dias-sem-expediente`

## Para que serve

A diretoria cadastra aqui os dias em que a empresa não trabalha, como véspera de feriado, ponte ou férias coletivas. Esses dias deixam de contar como dia útil na **Data Limite de Entrega** das próximas OS, do mesmo jeito que sábado, domingo e feriado nacional.

## Quem acessa

- Só o Super Administrador. Para os outros, inclusive Administrador, o item não aparece no menu e o endereço mostra acesso restrito.
- O banco confere de novo a cada gravação e na leitura do histórico.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **De**, **Até (opcional)**, **Motivo** e **Incluir** | **Incluir dia ou período** | Cadastra um dia ou todos os dias de um período, com o mesmo motivo. |
| **Ano** | Lista de dias | Escolhe o ano mostrado. |
| **Editar** | Coluna **Ações** | Muda a data ou o motivo do dia. Confirme em **Salvar** ou desista em **Cancelar**. |
| **Remover** | Coluna **Ações** | Tira o dia da lista, depois de **Confirmar remoção**. O dia volta a contar como útil. |
| **Histórico** | Fim da tela | Mostra quem mudou, quando, e como era antes e depois. |

A lista mostra a data, o dia da semana, o motivo e o tipo: **Feriado nacional** ou **Sem expediente**.

## Passo a passo

### Incluir um dia sem expediente

1. Em **Incluir dia ou período**, preencha **De** com a data. Deixe **Até** em branco.
2. Escreva o **Motivo**. Ele é obrigatório.
3. Clique em **Incluir**.

### Incluir um período (férias coletivas)

1. Preencha **De** com o primeiro dia e **Até** com o último.
2. Escreva o **Motivo** e clique em **Incluir**.
3. O aviso mostra os dias gravados e quantos ficaram de fora por já não contarem (fim de semana, feriado ou dia já na lista).

### Editar ou remover um dia

1. Escolha o **Ano** e ache o dia na lista.
2. Clique em **Editar**, mude a data ou o motivo e clique em **Salvar**. Ou clique em **Remover** e em **Confirmar remoção**.

## Regras e bloqueios

- **Vale para as próximas OS. As já abertas não mudam de data.** Incluir, editar ou remover um dia não recalcula nenhuma OS.
- Só dá para incluir, editar e remover data futura. O dia de hoje e os que já passaram ficam travados.
- O motivo tem de 3 a 120 caracteres. O período vai até 60 dias por vez.
- Feriado nacional aparece só para consulta: não tem **Editar** nem **Remover**.
- O cadastro vale só para aquela data. Ele não se repete no ano seguinte.
- Já estão cadastrados 24/12/2026 (Véspera de Natal) e 31/12/2026 (Véspera de Ano-Novo). O dia 30/12/2026 é dia útil. Exemplo: 1 dia útil a partir de 23/12/2026 dá 28/12/2026.
- A conferência automática de cobranças continua rodando no dia sem expediente. Ela só para no fim de semana e no feriado nacional.
- O prazo de transporte informado pela transportadora, a hora de corte e o prazo de produção do produto não mudam.

## O que não confundir

- **Dia sem expediente** e **feriado nacional**: os dois ficam fora do prazo de entrega. Só o feriado nacional para a conferência automática de cobranças.
- **Dias sem expediente** e **Hora de corte**: a hora de corte fica em **Configurações → Fretes** e trata da hora, não do dia.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| "Não gravou" ao incluir um dia | A data já passou, é hoje, é fim de semana, é feriado ou já está na lista. | Confira a data na lista do ano. |
| A OS continua com a data antiga | A OS foi aberta antes do cadastro. | Se precisar, mude a data na própria OS, com a permissão de editar data. |
| O dia não tem **Editar** nem **Remover** | É feriado nacional, é hoje ou já passou. | Nada a fazer: esses dias não mudam por esta tela. |

## Veja também

- [Boletim e OS](proposta-producao-boletim-historico.md)
- [Produção](producao.md)
- [Conferência](conferencia.md)
- [Configurações: Fretes](configuracoes-fretes.md)
- [Menu lateral](menu-lateral.md)

## Arquivos de origem

- `src/features/configuracoes/dias-sem-expediente/DiasSemExpedientePage.tsx`
- `src/app/(erp)/configuracoes/dias-sem-expediente/page.tsx`
- `src/features/pedidos/prazo-producao.ts`
- `supabase/migrations/20261222e_dias_sem_atividade.sql`
