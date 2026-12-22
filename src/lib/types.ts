import type { LucideIcon } from "lucide-react";

export type UserSector = "COMERCIAL" | "FINANCEIRO" | "FISCAL" | "PRODUCAO" | "ADMIN";

/**
 * Slugs válidos dos perfis cadastrados em public.perfis.
 * Espelha os slugs do seed do banco.
 * V2.1: adicionados gerente_comercial e atendente para suporte a escopo de dados.
 */
export type PerfilSlug =
  | "super_admin"
  | "admin"
  | "financeiro"
  | "vendedor"
  | "atendente"          // V2.1 — vendedor com escopo view_own
  | "gerente_comercial"  // V2.1 — gerente com escopo view_all
  | "producao"
  | "fiscal"
  | "expedidor"          // 21/08/2026 — expedicao; ver PERMISSOES_EXPEDIDOR
  | "operador";

/**
 * Dados de um perfil lidos de public.perfis.
 */
export type PerfilData = {
  id: number;
  slug: PerfilSlug | string;
  nome: string;
  descricao?: string | null;
  permissoes: string[]; // ex: ["cobrancas.view", "cobrancas.aprovar"]
  ativo: boolean;
};

export type MockUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  sector: UserSector;
  companyId: number;
  isAdmin: boolean;
  isGerente?: boolean;
  isSuperAdmin: boolean;
  /**
   * app_metadata.senha_provisoria da sessão (16/12/2026): o Super Admin definiu a
   * senha e o usuário ainda não criou a própria. O AuthGuard leva para /trocar-senha.
   */
  senhaProvisoria?: boolean;
  isSeller: boolean;
  /**
   * `usuarios.is_vendedor`: a pessoa VENDE (aparece na lista de vendedores, tem
   * link de cadastro, pode ser atendente). NAO restringe nada: o que cada um ve
   * vem do perfil. Vale tambem para diretor e Super Admin que vendem. Nao
   * confundir com `isSeller`, que sai da permissao `propostas.create`.
   */
  isVendedorMarcado?: boolean;
  /**
   * `usuarios.is_admin` OU `usuarios.is_super_adm`, direto das colunas, sem o perfil.
   * E o MESMO teste de ADM que o servidor faz em "Marcar como entregue" (15/10/2026).
   * `isAdmin`/`isSuperAdmin` continuam saindo do perfil e valem para o resto.
   */
  isAdmNoCadastro?: boolean;
  /** Slug do perfil atribuído via public.perfis. Opcional — fallback via flags legadas. */
  perfilSlug?: PerfilSlug | string;
  /** Permissões resolvidas do perfil ou fallback legado. */
  permissoes?: string[];
  /** ID do perfil atribuído via public.perfis. Opcional. */
  id_perfil?: number | null;
  /**
   * V2.1 — Nome completo do usuário conforme public.usuarios.nome_usuario.
   * Usado para match de escopo de dados `view_own` em Orçamentos enquanto
   * a coluna `id_vendedor` não existe na tabela public.propostas.
   * Fase transitória: propostas.vendedor === user.nomeUsuario
   */
  nomeUsuario?: string;
};

export type Company = {
  id: number;
  name: string;
  shortName: string;
  document: string;
  isConsolidated?: boolean;
};

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  disabled?: boolean;
  /**
   * Some do menu para quem nao tem esta permissao (08/09/2026).
   *
   * Ate aqui a visibilidade era so por SECAO (`requiresConfigPerm`,
   * `sellerOnly`, `hiddenForSeller`); item nenhum era filtrado. Admin e
   * super admin passam sempre, como em `PermissionGuard`.
   *
   * Isto e so a entrada do menu. Quem trancar a tela continua sendo o
   * `PermissionGuard` da rota — esconder o link nao protege nada sozinho.
   */
  requiresPermissao?: string;
  /**
   * Visivel para quem tem QUALQUER uma destas permissoes (24/10/2026). Usado
   * pelas areas de Relatorios: a area aparece se o usuario abre ao menos um
   * relatorio dela. Admin e super admin passam sempre.
   */
  requiresAlgumaDe?: string[];
  /**
   * Em secao `requiresConfigPerm` (08/12/2026): quem nao tem a permissao da
   * secao, mas passa em `requiresPermissao` deste item, ve a secao com SO os
   * itens marcados assim (Configuracoes > Empresas para quem emite NFS-e).
   */
  abreSecaoConfig?: boolean;
  children?: {
    label: string;
    href: string;
    disabled?: boolean;
  }[];
};

export type NavigationSection = {
  id: string;
  label: string;
  icon: LucideIcon;
  requiresConfigPerm?: boolean;
  /** Visível apenas para o perfil vendedor (user.perfilSlug === "vendedor"). */
  sellerOnly?: boolean;
  /** Oculta do perfil vendedor (ex.: Dashboard executivo da gestão). */
  hiddenForSeller?: boolean;
  /** Quando definido, a seção é um link direto (sem acordeão) e `items` fica vazio. */
  href?: string;
  /**
   * Desenha uma linha divisória logo abaixo desta seção. Agrupa visualmente o
   * menu sem criar nível de hierarquia novo — o que exigiria um cabeçalho de
   * grupo e mais um clique para chegar às páginas.
   */
  separatorAfter?: boolean;
  /** Mostra um contador ao lado do rotulo. "tarefas" = minhas tarefas em aberto. */
  contador?: "tarefas";
  /** Lista propria de acesso, que vale ate para administrador. "chamados" = chamados_meu_acesso(). */
  acessoEspecial?: "chamados";
  items: NavigationItem[];
};


export type StatusTone = "success" | "info" | "warning" | "danger" | "neutral" | "special";

export type DashboardMetric = {
  title: string;
  value: string;
  description: string;
  tone: StatusTone;
  trend?: string;
};

export type GlobalSearchResult = {
  id: string;
  type: "Cliente" | "Proposta" | "Pedido" | "OS" | "Boleto" | "NF-e" | "Documento" | "Produto";
  title: string;
  description: string;
  href: string;
};

