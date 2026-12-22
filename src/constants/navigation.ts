import {
  BarChart3,
  Banknote,
  Blocks,
  Bot,
  Boxes,
  Building2,
  CalendarOff,
  ClipboardCheck,
  ClipboardList,
  Cpu,
  CreditCard,
  FileText,
  Gauge,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListTodo,
  MessageSquareWarning,
  Package,
  Receipt,
  ReceiptText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
  Landmark
} from "lucide-react";
import type { NavigationItem, NavigationSection } from "@/lib/types";
import { areasComRelatorio, relatoriosDaArea } from "@/features/relatorios/registro";
import type { AreaRelatorio } from "@/features/relatorios/types";

export const navigationItems: NavigationItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: Gauge },
  { label: "Cadastros", href: "/cadastros", icon: Users },
  { label: "Verificação CPF/CNPJ", href: "/verificacao", icon: ShieldCheck },
  { label: "Produtos", href: "/produtos", icon: Package },
  { label: "Orcamentos", href: "/orcamentos", icon: ClipboardList },
  { label: "Tarefas", href: "/tarefas", icon: ListTodo },
  { label: "Conta Corrente", href: "/conta-corrente", icon: Wallet },
  { label: "Maestro", href: "/maestro", icon: Bot },
  { label: "Conferência", href: "/cobrancas", icon: CreditCard },
  {
    label: "Contas a receber",
    href: "/contas-a-receber",
    icon: ReceiptText,
    children: [
      { label: "Carteira", href: "/contas-a-receber" },
      { label: "Registro de recebíveis", href: "/contas-a-receber/registro" }
    ]
  },
  { label: "Notas fiscais", href: "/notas-fiscais", icon: FileText },
  { 
    label: "Pedidos", 
    href: "/pedidos", 
    icon: Boxes,
    children: [
      { label: "Painel geral", href: "/pedidos" },
      { label: "Fila de impressão", href: "/pedidos/impressao" }
    ]
  },
  { label: "Expedicao", href: "/expedicao", icon: Truck },
  { label: "Relatorios", href: "/relatorios", icon: BarChart3, disabled: true },
  {
    label: "Configuracoes",
    href: "/configuracoes",
    icon: Settings,
    children: [
      { label: "Usuários e Perfis", href: "/configuracoes/usuarios" },
      { label: "Perfis e Permissões", href: "/configuracoes/perfis" },
      { label: "Empresas", href: "/configuracoes/empresas" },
      { label: "Integrações", href: "/configuracoes/integracoes", disabled: true },
      { label: "Faturamento e Cobranças", href: "/configuracoes/faturamento", disabled: true },
      { label: "Parâmetros Fiscais", href: "/configuracoes/fiscal", disabled: true }
    ]
  }
];

// --- Menu reorganizado por seções (modelo "Acordeão por seção") ---
// Reutiliza os mesmos hrefs/ícones de navigationItems; labels com acentuação corrigida.
// navigationItems (acima) é mantido intacto como fallback do menu antigo.

/**
 * Acesso rapido esvaziado em 21/08/2026.
 *
 * Eram atalhos para Orcamentos e Conferencia, as duas telas que agora abrem a
 * lista do menu (itens 1 e 2) — o atalho repetia o que estava logo abaixo.
 * A constante continua existindo, e os dois menus continuam mapeando-a, para
 * que voltar a ter atalhos seja so repopular esta lista.
 */
export const quickAccessItems: NavigationItem[] = [];

/**
 * Ordem do menu definida em 21/08/2026.
 *
 * A sequencia segue o caminho do pedido dentro da casa — conferir, vender,
 * cadastrar cliente, expedir; depois producao e financeiro; depois as telas de
 * apoio. Os separadores (`separatorAfter`) marcam as tres quebras desse
 * caminho, sem criar nivel novo de hierarquia.
 *
 * ROTULO NAO E ROTA. Tres itens mudaram de NOME e nenhum mudou de ENDERECO:
 *   - "PEDIDOS"   aponta para /orcamentos  (modulo src/features/orcamentos)
 *   - "CLIENTES"  aponta para /cadastros
 *   - "PRODUCAO"  aponta para /pedidos     (o antigo "Painel geral")
 * Rotas, pastas, chaves de permissao e filtros por URL ficam como estao, entao
 * link salvo e favorito continuam abrindo a mesma tela.
 *
 * Cuidado ao ler: as chaves de permissao `pedidos.*` governam a tela que agora
 * se chama PRODUCAO, e a tela que agora se chama PEDIDOS e governada por
 * `propostas.*`. O nome da chave nao acompanhou o rotulo de proposito.
 */
const ICONE_DA_AREA: Record<AreaRelatorio, NavigationItem["icon"]> = {
  vendas: TrendingUp,
  financeiro: Banknote,
  producao: LayoutDashboard,
  expedicao: Truck,
  produtos: Package,
  infraestrutura: Gauge
};

export const navigationSections: NavigationSection[] = [
  // 1
  {
    id: "conferencia",
    label: "Conferência",
    icon: CreditCard,
    href: "/cobrancas",
    items: []
  },
  // 2 — era "Orçamentos"; a rota /orcamentos nao muda.
  {
    id: "pedidos-comercial",
    label: "Pedidos",
    icon: ClipboardList,
    href: "/orcamentos",
    items: []
  },
  // 3 — era submenu de "Cadastros".
  {
    id: "clientes",
    label: "Clientes",
    icon: Users,
    href: "/cadastros",
    items: []
  },
  // 4 — era submenu de "Pedidos".
  {
    id: "expedicao",
    label: "Expedição",
    icon: Truck,
    href: "/expedicao",
    separatorAfter: true,
    items: []
  },
  // 5 — era "Painel geral", dentro de "Pedidos".
  {
    id: "producao",
    label: "Produção",
    icon: LayoutDashboard,
    href: "/pedidos",
    items: []
  },
  // 6 — "Notas fiscais" deixa de ser menu proprio e vira o primeiro submenu.
  {
    id: "financeiro",
    label: "Financeiro",
    icon: Banknote,
    separatorAfter: true,
    items: [
      { label: "Notas fiscais", href: "/notas-fiscais", icon: FileText },
      { label: "Carteira", href: "/contas-a-receber", icon: ReceiptText },
      { label: "Registro de recebíveis", href: "/contas-a-receber/registro", icon: ClipboardCheck },
      // Contas a Pagar, P3 (10/12/2026): titulos e parcelas. So "Visualizar Contas a Pagar" (hoje so o Super Administrador).
      { label: "Contas a Pagar", href: "/contas-a-pagar", icon: Landmark, requiresPermissao: "contas_pagar.view" },
      { label: "Conta Corrente", href: "/conta-corrente", icon: Wallet },
      // "Pendências" (/pendencias) saiu do menu em 01/10/2026: a central unica e
      // o menu Tarefas. A tela antiga segue acessivel pelo endereco, so leitura.
      { label: "Verificação de CPF/CNPJ", href: "/verificacao", icon: ShieldCheck }
      // O item "Relatórios" (desabilitado) saiu daqui em 24/10/2026: virou a seção RELATÓRIOS.
    ]
  },
  // 6b — Tarefas da equipe e melhorias (30/09/2026). Menu proprio, fora do
  // Financeiro, com o contador das minhas tarefas em aberto (spec
  // 2026-09-30-tarefas-equipe-design.md).
  {
    id: "tarefas",
    label: "Tarefas",
    icon: ListTodo,
    href: "/tarefas",
    contador: "tarefas",
    items: []
  },
  // 6c - Reportar problema (22/12/2026). So quem esta em chamados_acesso.
  {
    id: "reportar-problema",
    label: "Reportar problema",
    icon: MessageSquareWarning,
    href: "/reportar-problema",
    acessoEspecial: "chamados",
    items: []
  },
  // 7
  {
    id: "maestro",
    label: "Maestro",
    icon: Bot,
    href: "/maestro",
    separatorAfter: true,
    items: []
  },
  // 8
  {
    id: "dashboard",
    label: "Dashboard",
    icon: Gauge,
    href: "/dashboard",
    hiddenForSeller: true,
    items: []
  },
  // 9
  {
    id: "meu-desempenho",
    label: "Meu desempenho",
    icon: TrendingUp,
    href: "/meu-desempenho",
    sellerOnly: true,
    items: []
  },
  // 10 — era submenu de "Cadastros".
  //
  // Virou acordeao em 08/09/2026. Era secao-link direta para /produtos; as
  // telas de variacao global (/produtos/variacoes) existiam e funcionavam, mas
  // so eram alcancaveis pelo menu Acoes de um produto — quem nao sabia do
  // caminho nao as encontrava. O destino antigo continua sendo a primeira
  // entrada, entao nenhum link salvo muda de endereco; o que muda e que agora
  // exige um clique para abrir a secao.
  {
    id: "produtos",
    label: "Produtos",
    icon: Package,
    items: [
      { label: "Catálogo", href: "/produtos", icon: Package },
      {
        label: "Variações",
        href: "/produtos/variacoes",
        icon: Layers,
        requiresPermissao: "variacoes.view"
      },
      {
        label: "Categorias",
        href: "/produtos/categorias-site",
        icon: Blocks,
        requiresPermissao: "produtos.edit"
      }
    ]
  },
  // 10b — Relatorios (24/10/2026). Um submenu por AREA, so as que ja tem relatorio
  // pronto; os itens saem da lista de features/relatorios/registro.ts, entao
  // relatorio novo aparece aqui sem mexer neste arquivo.
  {
    id: "relatorios",
    label: "Relatórios",
    icon: BarChart3,
    items: areasComRelatorio().map((area) => ({
      label: area.rotulo,
      href: `/relatorios/${area.id}`,
      icon: ICONE_DA_AREA[area.id],
      requiresAlgumaDe: relatoriosDaArea(area.id).map((r) => r.permissao)
    }))
  },
  // 11
  {
    id: "config",
    label: "Configurações",
    icon: Settings,
    requiresConfigPerm: true,
    items: [
      { label: "Usuários e Perfis", href: "/configuracoes/usuarios", icon: UserCog },
      { label: "Perfis e Permissões", href: "/configuracoes/perfis", icon: KeyRound },
      // No ar desde 05/11/2026 (percentual do Simples da NFS-e, Lei 12.741). Mesma
      // regra da tela: ADM ou "Emitir NFS-e" — quem tem so essa permissao ve a secao
      // Configuracoes com este item apenas (abreSecaoConfig). 08/12/2026.
      { label: "Empresas", href: "/configuracoes/empresas", icon: Building2, requiresPermissao: "fiscal.emit_nfse", abreSecaoConfig: true },
      // Mesma permissão da tela (30/11/2026): ADM ou "Configurar Integrações".
      { label: "Integração Lisiton", href: "/configuracoes/integracao-lisiton", icon: Cpu, requiresPermissao: "config.integracoes" },
      // Contas a Pagar, P2 (10/12/2026): contas bancarias de pagamento e categorias. Mesma regra da
      // tela e do banco: so "Administrar Contas a Pagar" (hoje so o Super Administrador).
      { label: "Contas a Pagar", href: "/configuracoes/contas-a-pagar", icon: Landmark, requiresPermissao: "contas_pagar.admin", abreSecaoConfig: true },
      // Configuração de frete pela diretoria (20/12/2026): só "Configurar Fretes".
      { label: "Fretes", href: "/configuracoes/fretes", icon: Truck, requiresPermissao: "fretes.configurar", abreSecaoConfig: true },
      // Datas que o prazo de entrega pula (22/12/2026): só o Super Administrador (o próprio '*').
      { label: "Dias sem expediente", href: "/configuracoes/dias-sem-expediente", icon: CalendarOff, requiresPermissao: "*", abreSecaoConfig: true },
      { label: "Integrações", href: "/configuracoes/integracoes", icon: Blocks, disabled: true },
      { label: "Faturamento e Cobranças", href: "/configuracoes/faturamento", icon: Receipt, disabled: true },
      { label: "Parâmetros Fiscais", href: "/configuracoes/fiscal", icon: SlidersHorizontal, disabled: true }
    ]
  }
];

/**
 * Todos os hrefs navegáveis do menu. Usado para resolver a rota ativa pelo href
 * mais específico (ex.: /contas-a-receber/registro não acende "Carteira").
 */
export const navigationHrefs: string[] = navigationSections.flatMap((section) => [
  ...(section.href ? [section.href] : []),
  ...section.items.flatMap((item) => [
    item.href,
    ...(item.children?.map((child) => child.href) ?? [])
  ])
]);


