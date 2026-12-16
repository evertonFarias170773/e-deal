# Esqueci minha senha: recuperar o acesso

> **Última revisão:** 16/12/2026
> **Caminho no menu:** tela de login → **Esqueci minha senha** (fora do menu, antes de entrar)
> **Endereço:** `/esqueci-minha-senha` e `/atualizar-senha`

## Para que serve

Criar uma senha nova quando a pessoa esqueceu a dela. O Vibe manda um link por e-mail; o link abre a tela **Criar nova senha**.

## Quem acessa

- Qualquer pessoa com e-mail cadastrado no Vibe, sem estar logada.
- O link vale para quem recebeu o e-mail: não precisa de perfil nem de permissão.

## Botões e ações da tela

| Nome na tela | Onde fica | O que faz |
|---|---|---|
| **Enviar link de recuperação** | Tela Esqueci minha senha | Manda o e-mail com o link para criar a senha nova. |
| **Voltar ao login** | Topo da tela Esqueci minha senha | Volta para a tela de login. |
| **Salvar nova senha** | Tela Criar nova senha | Grava a senha nova e leva ao login em alguns segundos. |
| **Pedir novo link** | Aviso de link usado ou vencido | Volta para Esqueci minha senha, para pedir outro e-mail. |
| **Salvar minha senha** | Tela Criar sua senha (primeiro login com senha provisória) | Grava a sua senha e abre o sistema. |
| **Sair** | Tela Criar sua senha | Sai da conta sem trocar a senha; a provisória continua valendo para o próximo login. |

## Passo a passo

### Criar uma senha nova

1. Na tela de login, clique em **Esqueci minha senha**.
2. Digite o e-mail cadastrado e clique em **Enviar link de recuperação**.
3. Abra o e-mail (olhe também o spam) e clique no link. Pode abrir em outro navegador, em outro computador ou no celular: não precisa ser no mesmo em que pediu.
4. Na tela **Criar nova senha**, preencha **Nova Senha** e **Confirmar Nova Senha** (mínimo de 6 caracteres) e clique em **Salvar nova senha**.
5. Entre de novo pela tela de login com a senha nova.

### Entrar com uma senha provisória

1. O Super Administrador entrega uma senha provisória (sem e-mail).
2. Entre na tela de login com o seu e-mail e essa senha.
3. O Vibe abre a tela **Criar sua senha**: preencha **Nova Senha** e **Confirmar Nova Senha** (mínimo de 6 caracteres, diferente da provisória) e clique em **Salvar minha senha**.
4. O sistema abre em seguida. Nos próximos logins, use a senha que você criou.

### O link não abriu

1. Clique em **Pedir novo link** no aviso.
2. Peça o e-mail de novo e use o link mais recente.

## Regras e bloqueios

- Cada link vale **uma vez só** e por tempo limitado. Depois de aberto, o mesmo link não abre de novo.
- Pedir um link novo invalida o anterior: use sempre o e-mail mais recente.
- O link abre em qualquer navegador ou aparelho (desde 16/12/2026). Os links pedidos antes disso só abriam no navegador em que foram pedidos.
- O sistema manda poucos e-mails de acesso por hora, somando todos os usuários. Se aparecer **Muitos pedidos seguidos. Aguarde um minuto e tente de novo.**, espere e tente mais tarde, sem pedir várias vezes.
- O aviso "E-mail enviado!" aparece mesmo quando o e-mail não está cadastrado; nesse caso nenhum e-mail chega.

## O que não confundir

- **Esqueci minha senha** x **login**: o login entra com a senha que você já tem; a recuperação cria uma senha nova pelo e-mail.
- **Link usado** x **link vencido**: o aviso é o mesmo nos dois casos, e a saída também: pedir um novo link.

## Erros comuns

| O que aparece | Por que acontece | O que fazer |
|---|---|---|
| Este link já foi usado ou venceu. Cada link vale uma vez só e por tempo limitado. Peça um novo link abaixo. | O link já foi aberto (às vezes pelo antivírus do e-mail), passou do prazo ou foi trocado por um pedido mais novo. | Clicar em **Pedir novo link** e usar o e-mail mais recente. |
| Este link foi pedido antes da correção de 16/12 e só abre no navegador em que foi pedido. | Link antigo, aberto em outro navegador ou aparelho. | Clicar em **Pedir novo link**: o novo abre em qualquer navegador. |
| Muitos pedidos seguidos. Aguarde um minuto e tente de novo. | Limite de e-mails de acesso por hora do sistema. | Esperar e pedir de novo uma vez só. |
| A senha nova precisa ser diferente da provisória. | Na tela Criar sua senha, foi digitada a mesma senha provisória. | Escolher outra senha. |
| Sessão de redefinição de senha ausente ou expirada. | A tela Criar nova senha foi aberta direto, sem passar pelo link do e-mail. | Abrir o link do e-mail ou pedir um novo. |

## Veja também

- [Menu lateral e menu do usuário](menu-lateral.md)

## Arquivos de origem

- `src/app/(auth)/esqueci-minha-senha/page.tsx`
- `src/app/(auth)/atualizar-senha/page.tsx`
- `src/app/api/auth/recuperar-senha/route.ts`
- `src/app/auth/callback/route.ts`
- `src/app/(auth)/trocar-senha/page.tsx`
- `src/app/api/auth/trocar-senha-provisoria/route.ts`
- `src/features/auth/AuthGuard.tsx`
