# Menu lateral e menu do usuário (Testar menu novo, menu colorido por setor)

> **Última revisão:** 22/12/2026 (item **Dias sem expediente** em Configurações, só para o Super Administrador; antes, no mesmo dia: item **Reportar problema**, no grupo Equipe, só para quem está na lista de acesso dele). 20/12/2026 (item **Fretes** em Configurações, só para quem tem **Configurar Fretes**; abre a seção Configurações mesmo sem as outras permissões dela). 16/12/2026 (saiu de Configurações o item **Usuários** marcado "em breve", que repetia **Usuários e Perfis**: a senha provisória e o cadastro de usuários ficam em **Usuários e Perfis**; no menu novo, nome longo quebra em duas linhas em vez de ser cortado, e o "em breve" fica embaixo do nome). 13/12/2026
> **Caminho no menu:** menu do usuário (canto superior direito, no seu nome) → Testar menu novo
> **Endereço:** em todas as telas

## Para que serve

O menu lateral, à esquerda, leva a todas as telas do Vibe. O menu do usuário, no canto superior direito, tem **Diagnóstico de Acesso**, **Testar menu novo** e **Sair**.

**Testar menu novo** liga, só para você, o menu lateral colorido por setor: o mesmo menu, com os mesmos itens na mesma ordem, mas com uma cor para cada grupo, título em cada grupo e letras maiores. Desligado, o menu fica como sempre foi. As duas opções ficam disponíveis de forma permanente: cada um usa o menu que preferir.

## Quem acessa

- Todos os usuários veem a chave **Testar menu novo** e podem ligar e desligar quando quiserem.
- A chave começa desligada para todos.
- O menu novo mostra exatamente os mesmos itens que o menu de sempre mostraria para você: as permissões não mudam.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Testar menu novo** | Menu do usuário, no canto superior direito | Liga ou desliga o menu lateral colorido, só para você |
| **Diagnóstico de Acesso** | Menu do usuário | Abre a tela Minha Conta |
| **Sair** | Menu do usuário | Encerra a sessão |
| Seta para a esquerda, no topo do menu | Ao lado do logotipo | Recolhe o menu, deixando só os ícones |
| Seta para a direita | Menu recolhido, abaixo do ícone | Abre o menu de novo |

## Passo a passo

### Como ligar o menu novo (menu colorido)

1. Clique no seu nome, no canto superior direito.
2. Clique em **Testar menu novo**. A chave fica roxa e o menu lateral muda na hora.
3. A escolha fica guardada no seu usuário: continua ligada depois de recarregar a página, de sair e entrar de novo, e vale também em outro computador depois que você entrar nele.

### Como voltar ao menu de sempre

1. Clique no seu nome, no canto superior direito.
2. Clique em **Testar menu novo** de novo. A chave fica cinza e o menu antigo volta na hora.

### Como ler o menu novo

- Os itens ficam em quatro grupos, cada um com seu título (em caixa alta, na cor do grupo): **Vendas e entrega** (azul: Conferência, Pedidos, Clientes, Expedição), **Produção e financeiro** (verde: Produção, Financeiro), **Equipe** (roxo: Tarefas, Reportar problema, para quem tem acesso, e Maestro) e **Gestão** (laranja: Dashboard, Meu desempenho, Produtos, Relatórios, Configurações).
- Cada item tem o ícone e uma faixa fina à esquerda na cor do grupo.
- Os nomes dos itens aparecem em caixa alta, em letra maior que a do menu de sempre. Nome longo (por exemplo **Perfis e Permissões**, **Faturamento e Cobranças**) quebra em duas linhas, sem reticências; item ainda não disponível mostra "em breve" numa linha própria, embaixo do nome.
- Ao passar o mouse, o item ganha fundo na cor do grupo, o texto e o ícone ficam na cor forte do grupo, a faixa da esquerda engrossa, aparece uma sombra leve e o item cresce um pouco, sem empurrar os outros.
- A tela que está aberta fica com fundo cheio na cor do grupo e texto branco.
- Os submenus (Financeiro, Produtos, Relatórios, Configurações) abrem recuados, na mesma cor do grupo.
- Recolhido, o menu mostra os ícones na cor do grupo, com um traço colorido entre os grupos; o ícone sob o mouse ganha fundo na cor e cresce um pouco; passar o mouse num ícone com submenu abre a lista ao lado.

## Regras e bloqueios

- A chave muda só o seu menu; os colegas continuam vendo o menu que cada um escolheu.
- O menu novo é só aparência: não muda a ordem, os nomes nem quem vê cada item.
- No celular (menu aberto pelo botão de três linhas), o menu continua o de sempre, com a chave ligada ou desligada.
- O tema escuro também funciona no menu novo.

## O que não confundir

- **Testar menu novo** x tema escuro: a chave troca só o desenho do menu lateral; o tema claro ou escuro continua como você deixou.
- Menu recolhido x menu antigo: recolher o menu (seta ao lado do logotipo) só esconde os nomes; não desliga o menu novo.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| A chave volta sozinha para a posição anterior | Não foi possível gravar a escolha (conexão caiu ou a sessão expirou) | Recarregue a página e clique de novo; se persistir, saia e entre de novo |

## Veja também

- [Tarefas](tarefas.md)

## Arquivos de origem

- `src/components/app-shell/UserMenu.tsx`
- `src/components/app-shell/menuNovoPreferencia.ts`
- `src/components/app-shell/SidebarNavSetores.tsx`
- `src/components/app-shell/AppLayout.tsx`
- `src/components/app-shell/SidebarNav.tsx`
- `src/constants/navigation.ts`
