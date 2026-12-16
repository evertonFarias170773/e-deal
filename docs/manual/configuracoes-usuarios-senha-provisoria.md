# Usuários: definir senha provisória

> **Última revisão:** 16/12/2026
> **Caminho no menu:** Configurações → Usuários
> **Endereço:** `/configuracoes/usuarios`
> **Acesso:** somente administradores

## Para que serve

O Super Administrador cria uma senha para outra pessoa e entrega pronta, sem depender do e-mail de recuperação. Serve para quem está começando (um expedidor novo, por exemplo) ou para quem não recebe o e-mail.

## Quem acessa

- Só o **Super Administrador** vê o botão **Definir senha provisória** e consegue usar. O sistema confere de novo no servidor: para qualquer outro perfil, o pedido é recusado.
- **Administrador** e os demais perfis abrem a tela de usuários como antes, mas sem esse botão.
- Ninguém define senha provisória para a própria conta: o botão não aparece na sua linha.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Definir senha provisória** | Coluna Ações da lista de usuários (no celular, embaixo de cada usuário) | Abre a janela para criar a senha do usuário. |
| **Gerar senha pelo Vibe** | Janela Definir senha provisória | O Vibe sorteia uma senha de 10 letras e números, sem os que se confundem (0, O, 1, l, I). |
| **Digitar a senha** | Janela Definir senha provisória | Você escreve a senha, com no mínimo 6 caracteres. |
| **Definir senha** | Janela Definir senha provisória | Grava a senha e mostra o resultado. |
| **Copiar** | Depois de definir | Copia a senha para você enviar ao usuário. |

## Passo a passo

### Entregar uma senha provisória

1. Em **Configurações → Usuários**, ache o usuário na lista.
2. Clique em **Definir senha provisória**.
3. Escolha **Gerar senha pelo Vibe** ou **Digitar a senha**.
4. Clique em **Definir senha**.
5. Clique em **Copiar** e entregue a senha ao usuário. Ela aparece **só uma vez**: depois de fechar a janela, não dá para ver de novo.
6. No primeiro login com essa senha, o Vibe leva o usuário à tela **Criar sua senha**, e ele só usa o sistema depois de criar a própria senha.

## Regras e bloqueios

- A senha antiga do usuário deixa de valer na hora, e quem estava logado com ela sai do sistema em todos os aparelhos.
- A senha provisória serve para um login só: no primeiro login, o usuário cria a própria senha, que não pode ser igual à provisória.
- O Vibe não guarda a senha em lugar nenhum. Se você perdeu antes de entregar, defina outra.
- Fica registrado quem definiu, para qual usuário e quando, mas nunca a senha.

## O que não confundir

- **Definir senha provisória** x **Esqueci minha senha**: na primeira, o Super Admin cria a senha e entrega; na segunda, o próprio usuário recebe um link por e-mail.
- **Definir senha provisória** x **Alterar Perfil**: a senha não muda o perfil, e o perfil não muda a senha.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| Só o Super Administrador define senha provisória. | Quem pediu não é Super Administrador. | Pedir a um Super Administrador. |
| A senha deve ter pelo menos 6 caracteres. | Senha digitada curta. | Digitar uma maior ou usar **Gerar senha pelo Vibe**. |
| O login do Vibe recusou a senha por ser fraca. | A senha não passou nas regras de segurança do login. | Usar **Gerar senha pelo Vibe**. |
| Não foi possível registrar a auditoria; a senha não foi alterada. | O registro de quem fez não gravou; sem ele, a senha não muda. | Tentar de novo; se repetir, avisar o suporte. |

## Veja também

- [Esqueci minha senha: recuperar o acesso](recuperar-senha.md) (inclui a tela Criar sua senha do primeiro login)

## Arquivos de origem

- `src/features/usuarios-perfis/components/UsuariosPerfisList.tsx`
- `src/features/usuarios-perfis/components/DefinirSenhaProvisoriaModal.tsx`
- `src/features/usuarios-perfis/services/usuarios-perfis.service.ts`
- `src/app/api/admin/usuarios/senha-provisoria/route.ts`
- `src/features/auth/senha-provisoria.ts`
