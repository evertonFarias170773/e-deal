# Usuários: desconectar todos

> **Última revisão:** 17/12/2026
> **Caminho no menu:** Configurações → Usuários
> **Endereço:** `/configuracoes/usuarios`
> **Acesso:** somente administradores

## Para que serve

O Super Administrador encerra a sessão de todos os usuários de uma vez, e todos precisam entrar de novo. Serve para quando uma senha vazou, quando um computador compartilhado ficou logado ou depois de uma mudança que exige um login novo de todo mundo.

## Quem acessa

- Só o **Super Administrador** vê o botão **Desconectar todos** e consegue usar. O sistema confere de novo no servidor: para qualquer outro perfil, o pedido é recusado.
- **Administrador** e os demais perfis abrem a tela de usuários como antes, mas sem esse botão.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Desconectar todos** | No alto da tela, ao lado do botão de recarregar | Abre a confirmação. |
| **Desconectar todos** | Janela de confirmação | Encerra as sessões e mostra quantas foram encerradas. |
| **Cancelar** | Janela de confirmação | Fecha sem desconectar ninguém. |

## Passo a passo

### Desconectar todos os usuários

1. Em **Configurações → Usuários**, clique em **Desconectar todos**.
2. Leia o aviso: "Todos os usuários vão sair agora e precisar entrar de novo."
3. Clique em **Desconectar todos** na janela.
4. O Vibe mostra quantas sessões foram encerradas e de quantos usuários.

## Regras e bloqueios

- Quem está com o Vibe aberto volta para a tela de login na hora, sem precisar recarregar.
- Quem estava com a aba escondida ou com o computador suspenso sai assim que volta para a aba.
- Você continua conectado no navegador em que clicou. Nos seus outros aparelhos, também sai.
- O Imposition usa o mesmo login do Vibe: quem estiver logado nele também precisa entrar de novo.
- Agentes de impressão, automações e integrações continuam funcionando, porque não usam login de usuário.
- Ninguém perde senha nem perfil: basta entrar de novo com a mesma senha.
- Fica registrado quem desconectou, quando e quantas sessões foram encerradas.

## O que não confundir

- **Desconectar todos** x **Definir senha provisória**: o primeiro só obriga todos a entrar de novo, com a mesma senha; o segundo troca a senha de um usuário.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| Só o Super Administrador desconecta todos os usuários. | Quem pediu não é Super Administrador. | Pedir a um Super Administrador. |
| Não foi possível identificar a sua sessão; nada foi alterado. | O login de quem clicou é antigo demais para ser reconhecido. | Sair, entrar de novo e repetir. |
| Não foi possível desconectar os usuários. | Falha ao gravar; nada foi alterado. | Tentar de novo; se repetir, avisar o suporte. |

## Veja também

- [Usuários: definir senha provisória](configuracoes-usuarios-senha-provisoria.md)

## Arquivos de origem

- `src/features/usuarios-perfis/components/UsuariosPerfisList.tsx`
- `src/features/usuarios-perfis/components/DesconectarTodosModal.tsx`
- `src/features/usuarios-perfis/services/usuarios-perfis.service.ts`
- `src/app/api/admin/usuarios/desconectar-todos/route.ts`
- `src/features/auth/corte-sessoes.ts`
- `src/features/auth/AuthProvider.tsx`
