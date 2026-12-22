"use client";

import React, { Fragment, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronDown, UserRound } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { navigationHrefs, navigationSections, quickAccessItems } from "@/constants/navigation";
import type { NavigationItem, NavigationSection } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ThemedLogo } from "@/components/app-shell/ThemedLogo";
import { APP_ICON_SRC, APP_NAME } from "@/constants/brand";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { useAcessoChamados } from "@/features/chamados/hooks/useAcessoChamados";
import { ContadorMenu, useContadorSecao } from "@/components/app-shell/ContadorMenu";

type SidebarNavProps = {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
};

function isPathActive(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Rota ativa = href mais específico (mais longo) que casa com o pathname. */
function resolveActiveHref(pathname: string): string | null {
  let best: string | null = null;
  for (const href of navigationHrefs) {
    if (isPathActive(href, pathname) && (best === null || href.length > best.length)) {
      best = href;
    }
  }
  return best;
}

function isItemActive(item: NavigationItem, activeHref: string | null) {
  return item.href === activeHref || !!item.children?.some((child) => child.href === activeHref);
}

/** Seção em acordeão que contém a rota atual (seção-link não abre acordeão). */
function findActiveSectionId(activeHref: string | null): string | null {
  const section = navigationSections.find(
    (sec) => sec.items.length > 0 && sec.items.some((item) => isItemActive(item, activeHref))
  );
  return section?.id ?? null;
}

function findActiveParentHref(activeHref: string | null): string | null {
  for (const section of navigationSections) {
    for (const item of section.items) {
      if (item.children && item.children.length > 0 && isItemActive(item, activeHref)) {
        return item.href;
      }
    }
  }
  return null;
}

/**
 * Linha divisoria entre grupos do menu (21/08/2026). Marcada por
 * `separatorAfter` na secao que a antecede — ver constants/navigation.ts.
 */
function SidebarSeparator() {
  return (
    <div
      className="my-2 h-px w-full shrink-0"
      style={{ background: "var(--sidebar-border)" }}
      role="separator"
    />
  );
}

const DEFAULT_SECTION_ID = navigationSections.find((sec) => sec.items.length > 0)?.id ?? "";

/**
 * FINANCEIRO NASCE FECHADO (16/09/2026).
 *
 * `DEFAULT_SECTION_ID` e a primeira secao COM ITENS, e ela e justamente
 * Financeiro — entao toda pagina fora das demais secoes abria com o acordeao
 * dele escancarado, inclusive depois de um F5. Fechar so no estado INICIAL:
 * clicar no titulo abre como sempre, e navegar para uma tela do Financeiro
 * continua reabrindo a secao (o ramo de troca de rota, logo abaixo, nao muda).
 * As demais secoes, Configuracoes inclusive, seguem exatamente como estavam.
 */
const SECAO_FECHADA_AO_ABRIR = "financeiro";

export function SidebarNav({ isCollapsed, onToggleCollapse }: SidebarNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const contadorTarefas = useContadorSecao("tarefas");
  const contadorDe = (section: NavigationSection) =>
    section.contador ? contadorTarefas : { valor: 0, piscando: false };

  const activeHref = resolveActiveHref(pathname);

  const [openSection, setOpenSection] = useState<string>(() => {
    const inicial = findActiveSectionId(activeHref) ?? DEFAULT_SECTION_ID;
    return inicial === SECAO_FECHADA_AO_ABRIR ? "" : inicial;
  });
  const [openItem, setOpenItem] = useState<string | null>(() => findActiveParentHref(activeHref));
  const [hoverSection, setHoverSection] = useState<string | null>(null);
  const [prevPathname, setPrevPathname] = useState(pathname);

  // Ao navegar (mudança de rota), reabre a seção/itens da rota atual.
  // Ajuste de estado durante a renderização (padrão React), não em efeito.
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    const nextSection = findActiveSectionId(activeHref);
    // Seção-link (Dashboard, Notas fiscais, Maestro) não fecha o acordeão aberto.
    if (nextSection) {
      setOpenSection(nextSection);
    }
    setOpenItem(findActiveParentHref(activeHref));
  }

  const canViewConfig =
    user?.isSuperAdmin ||
    user?.isAdmin ||
    hasPermissao(user, "admin.usuarios.view") ||
    hasPermissao(user, "admin.usuarios.edit");

  const isVendedor = user?.perfilSlug === "vendedor";
  const acessoChamados = useAcessoChamados();
  // Admins também veem as seções de vendedor (modo consulta do Meu desempenho).
  const podeVerSecaoVendedor = isVendedor || Boolean(user?.isAdmin || user?.isSuperAdmin);

  /**
   * Visibilidade por ITEM (08/09/2026). Antes so a secao era filtrada.
   * Mesma regra de `PermissionGuard`: admin e super admin passam sempre.
   * `requiresAlgumaDe` (24/10/2026): basta ter UMA das chaves (area de Relatorios).
   */
  const canSeeItem = (item: NavigationItem) =>
    Boolean(user?.isSuperAdmin) ||
    Boolean(user?.isAdmin) ||
    ((!item.requiresPermissao || hasPermissao(user, item.requiresPermissao)) &&
      (!item.requiresAlgumaDe || item.requiresAlgumaDe.some((chave) => hasPermissao(user, chave))));

  // Secao com itens, mas nenhum visivel para o usuario, some do menu (Relatorios).
  // Secao de Configuracoes sem a permissao dela: so os itens `abreSecaoConfig`
  // que o usuario pode ver (Empresas para quem emite NFS-e, 08/12/2026).
  const visibleItems = (section: NavigationSection) =>
    section.items.filter(
      (item) => canSeeItem(item) && (!section.requiresConfigPerm || canViewConfig || Boolean(item.abreSecaoConfig))
    );

  const visibleSections = navigationSections.filter(
    (section) =>
      !(section.sellerOnly && !podeVerSecaoVendedor) &&
      !(section.acessoEspecial === "chamados" && !acessoChamados) &&
      !(section.hiddenForSeller && isVendedor) &&
      !(section.items.length > 0 && visibleItems(section).length === 0)
  );

  const renderItem = (item: NavigationItem) => {
    const Icon = item.icon;
    const active = isItemActive(item, activeHref);
    const hasChildren = !!item.children && item.children.length > 0;
    const isItemOpen = openItem === item.href;

    const baseClass = cn(
      "group relative flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-all duration-150",
      item.disabled && "opacity-40 pointer-events-none"
    );

    const activeStyle = active
      ? {
          background: "var(--sidebar-active-bg)",
          color: "var(--sidebar-active-text)",
          borderLeft: "3px solid var(--sidebar-active-border)"
        }
      : { color: "var(--sidebar-text)", borderLeft: "3px solid transparent" };

    if (item.disabled) {
      return (
        <span key={item.href} className={baseClass} style={activeStyle}>
          <Icon className="h-4 w-4 shrink-0" style={{ color: "var(--sidebar-icon)" }} />
          <span className="truncate">{item.label}</span>
          <span
            className="ml-auto text-[10px] uppercase"
            style={{ color: "var(--sidebar-text-muted)" }}
          >
            em breve
          </span>
        </span>
      );
    }

    return (
      <Fragment key={item.href}>
        <Link
          href={item.href}
          onClick={(e) => {
            if (hasChildren) {
              e.preventDefault();
              setOpenItem((current) => (current === item.href ? null : item.href));
            }
          }}
          className={baseClass}
          style={activeStyle}
          onMouseEnter={(e) => {
            if (!active) {
              (e.currentTarget as HTMLAnchorElement).style.background = "var(--sidebar-hover-bg)";
              (e.currentTarget as HTMLAnchorElement).style.color = "var(--sidebar-hover-text)";
            }
          }}
          onMouseLeave={(e) => {
            if (!active) {
              (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
              (e.currentTarget as HTMLAnchorElement).style.color = "var(--sidebar-text)";
            }
          }}
        >
          <Icon
            className="h-4 w-4 shrink-0"
            style={{ color: active ? "var(--sidebar-icon-active)" : "var(--sidebar-icon)" }}
          />
          <span className="truncate">{item.label}</span>
          {hasChildren && (
            <ChevronDown
              className={cn(
                "ml-auto h-3.5 w-3.5 transition-transform duration-200 text-neutral-400",
                isItemOpen && "rotate-180"
              )}
            />
          )}
        </Link>

        {hasChildren && isItemOpen && (
          <div
            className="ml-3 mt-1 mb-1.5 flex flex-col space-y-1 border-l pl-3"
            style={{ borderColor: "var(--sidebar-border)" }}
          >
            {item.children!.map((child) => {
              const childActive = child.href === activeHref;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-all duration-150",
                    child.disabled && "opacity-40 pointer-events-none"
                  )}
                  style={{
                    color: childActive ? "var(--sidebar-active-text)" : "var(--sidebar-text-muted)",
                    background: childActive ? "var(--sidebar-active-bg)" : "transparent"
                  }}
                >
                  <span className="truncate">{child.label}</span>
                  {child.disabled && (
                    <span className="scale-90 text-[8px] uppercase tracking-wider opacity-60">
                      breve
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </Fragment>
    );
  };

  const renderQuickAccess = (item: NavigationItem) => {
    const Icon = item.icon;
    const active = isPathActive(item.href, pathname);
    return (
      <Link
        key={item.href}
        href={item.href}
        className="flex flex-1 items-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-medium transition-all duration-150"
        style={{
          borderColor: "var(--sidebar-border)",
          background: active ? "var(--sidebar-active-bg)" : "var(--sidebar-hover-bg)",
          color: active ? "var(--sidebar-active-text)" : "var(--sidebar-text)"
        }}
      >
        <Icon
          className="h-4 w-4 shrink-0"
          style={{ color: active ? "var(--sidebar-icon-active)" : "var(--sidebar-icon)" }}
        />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const renderRailIcon = (
    key: string,
    Icon: NavigationItem["icon"],
    label: string,
    active: boolean,
    onClick: () => void,
    onMouseEnter?: () => void,
    contador: { valor: number; piscando: boolean } = { valor: 0, piscando: false }
  ) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      title={label}
      aria-label={label}
      className="relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150"
      style={{
        background: active ? "var(--sidebar-active-bg)" : "transparent",
        color: active ? "var(--sidebar-active-text)" : "var(--sidebar-text)"
      }}
      onMouseOver={(e) => {
        if (!active) (e.currentTarget as HTMLButtonElement).style.background = "var(--sidebar-hover-bg)";
      }}
      onMouseOut={(e) => {
        if (!active) (e.currentTarget as HTMLButtonElement).style.background = "transparent";
      }}
    >
      <Icon
        className="h-5 w-5"
        style={{ color: active ? "var(--sidebar-icon-active)" : "var(--sidebar-icon)" }}
      />
      <ContadorMenu {...contador} flutuante />
    </button>
  );

  const renderFlyout = (section: NavigationSection) => (
    <div
      className="absolute left-full top-0 z-40 ml-2 w-56 rounded-xl border p-2 shadow-xl"
      style={{
        background: "var(--sidebar-bg)",
        borderColor: "var(--sidebar-border)"
      }}
    >
      <p
        className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider"
        style={{ color: "var(--sidebar-text-muted)" }}
      >
        {section.label}
      </p>
      <div className="flex flex-col space-y-0.5">
        {visibleItems(section).map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item, activeHref);
          if (item.disabled) {
            return (
              <span
                key={item.href}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium opacity-40"
                style={{ color: "var(--sidebar-text)" }}
              >
                <Icon className="h-4 w-4 shrink-0" style={{ color: "var(--sidebar-icon)" }} />
                <span className="truncate">{item.label}</span>
                <span className="ml-auto text-[8px] uppercase tracking-wider">breve</span>
              </span>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setHoverSection(null)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150"
              style={{
                color: active ? "var(--sidebar-active-text)" : "var(--sidebar-text)",
                background: active ? "var(--sidebar-active-bg)" : "transparent"
              }}
              onMouseEnter={(e) => {
                if (!active) (e.currentTarget as HTMLAnchorElement).style.background = "var(--sidebar-hover-bg)";
              }}
              onMouseLeave={(e) => {
                if (!active) (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
              }}
            >
              <Icon
                className="h-4 w-4 shrink-0"
                style={{ color: active ? "var(--sidebar-icon-active)" : "var(--sidebar-icon)" }}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <aside
      className={cn(
        "hidden h-screen shrink-0 p-3 shadow-xl transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:flex-col",
        isCollapsed ? "lg:w-[76px]" : "lg:w-72"
      )}
      style={{
        background: "var(--sidebar-bg)",
        borderRight: "1px solid var(--sidebar-border)"
      }}
    >
      {/* Cabeçalho / Logo */}
      <div
        className={cn(
          "mb-3 flex items-start gap-2 px-1 py-1",
          isCollapsed && "flex-col items-center"
        )}
      >
        {!isCollapsed ? (
          <>
            <div className="min-w-0 flex-1">
              <ThemedLogo className="h-14 w-full object-contain object-left" />
              <p className="mt-2 text-xs font-medium" style={{ color: "var(--sidebar-text-muted)" }}>
                Painel operacional
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleCollapse}
              className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition"
              style={{ color: "var(--sidebar-text-muted)" }}
              aria-label="Recolher menu lateral"
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = "var(--sidebar-hover-bg)";
                (e.currentTarget as HTMLButtonElement).style.color = "var(--sidebar-hover-text)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                (e.currentTarget as HTMLButtonElement).style.color = "var(--sidebar-text-muted)";
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        ) : (
          <>
            <Image
              src={APP_ICON_SRC}
              alt={APP_NAME}
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-2xl object-contain"
            />
            <button
              type="button"
              onClick={onToggleCollapse}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition"
              style={{ color: "var(--sidebar-text-muted)" }}
              aria-label="Expandir menu lateral"
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = "var(--sidebar-hover-bg)";
                (e.currentTarget as HTMLButtonElement).style.color = "var(--sidebar-hover-text)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                (e.currentTarget as HTMLButtonElement).style.color = "var(--sidebar-text-muted)";
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Navegação */}
      {!isCollapsed ? (
        <nav className="mt-1 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
          {/* Acesso rápido — vazio desde 21/08/2026; some junto com o título. */}
          {quickAccessItems.length > 0 ? (
            <div className="px-1 pb-2">
              <p
                className="px-1 pb-1.5 text-[11px] font-bold uppercase tracking-[0.12em]"
                style={{ color: "var(--sidebar-text-muted)" }}
              >
                Acesso rápido
              </p>
              <div className="flex gap-1.5">{quickAccessItems.map(renderQuickAccess)}</div>
            </div>
          ) : null}

          {/* Seções em acordeão */}
          {visibleSections.map((section) => {
            const SectionIcon = section.icon;

            // Seção-link: item principal sem acordeão (Dashboard, Notas fiscais, Maestro).
            if (section.href) {
              const active = section.href === activeHref;
              const link = (
                <Link
                  href={section.href}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 transition-all duration-150"
                  style={
                    active
                      ? {
                          background: "var(--sidebar-active-bg)",
                          color: "var(--sidebar-active-text)"
                        }
                      : { color: "var(--sidebar-text-muted)" }
                  }
                  onMouseEnter={(e) => {
                    if (!active) {
                      (e.currentTarget as HTMLAnchorElement).style.background =
                        "var(--sidebar-hover-bg)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!active) {
                      (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
                    }
                  }}
                >
                  <SectionIcon
                    className="h-4 w-4 shrink-0"
                    style={{ color: active ? "var(--sidebar-icon-active)" : "var(--sidebar-icon)" }}
                  />
                  <span className="flex-1 text-sm font-semibold uppercase tracking-wide">
                    {section.label}
                  </span>
                  <ContadorMenu {...contadorDe(section)} />
                </Link>
              );
              return (
                <Fragment key={section.id}>
                  {link}
                  {section.separatorAfter ? <SidebarSeparator /> : null}
                </Fragment>
              );
            }

            const open = openSection === section.id;
            const acordeao = (
              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection((current) => (current === section.id ? "" : section.id))}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all duration-150"
                  style={{
                    // Seção aberta fica com fundo e texto mais fortes. Antes o
                    // único sinal de "aberto" era a seta girada, fácil de não ver.
                    color: open ? "var(--sidebar-text)" : "var(--sidebar-text-muted)",
                    background: open ? "var(--sidebar-hover-bg)" : "transparent"
                  }}
                  aria-expanded={open}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLButtonElement).style.background = "var(--sidebar-hover-bg)";
                  }}
                  onMouseLeave={(e) => {
                    // Volta ao fundo de seção aberta, não ao transparente.
                    (e.currentTarget as HTMLButtonElement).style.background = open
                      ? "var(--sidebar-hover-bg)"
                      : "transparent";
                  }}
                >
                  <SectionIcon className="h-4 w-4 shrink-0" style={{ color: "var(--sidebar-icon)" }} />
                  <span className="flex-1 text-sm font-semibold uppercase tracking-wide">
                    {section.label}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 transition-transform duration-200",
                      open && "rotate-180"
                    )}
                    style={{ color: "var(--sidebar-icon)" }}
                  />
                </button>
                {open && (
                  // Deslocamento + fio à esquerda separam o submenu do nível
                  // principal — mesma linguagem que o terceiro nível já usava.
                  <div
                    className="ml-4 mt-1 mb-1.5 flex flex-col space-y-1 border-l pl-2"
                    style={{ borderColor: "var(--sidebar-border)" }}
                  >
                    {visibleItems(section).map(renderItem)}
                  </div>
                )}
              </div>
            );
            return (
              <Fragment key={section.id}>
                {acordeao}
                {section.separatorAfter ? <SidebarSeparator /> : null}
              </Fragment>
            );
          })}
        </nav>
      ) : (
        <nav className="flex min-h-0 flex-1 flex-col items-center gap-1.5">
          {quickAccessItems.map((item) =>
            renderRailIcon(
              `fav-${item.href}`,
              item.icon,
              item.label,
              isPathActive(item.href, pathname),
              () => router.push(item.href)
            )
          )}
          {quickAccessItems.length > 0 ? (
            <div className="my-1 h-px w-9" style={{ background: "var(--sidebar-border)" }} />
          ) : null}
          {visibleSections.map((section) => {
            // Seção-link: navega direto, sem flyout.
            if (section.href) {
              const href = section.href;
              return (
                <Fragment key={section.id}>
                  {renderRailIcon(
                    `rail-${section.id}`,
                    section.icon,
                    section.label,
                    href === activeHref,
                    () => router.push(href),
                    undefined,
                    contadorDe(section)
                  )}
                  {section.separatorAfter ? (
                    <div className="my-1 h-px w-9 shrink-0" style={{ background: "var(--sidebar-border)" }} />
                  ) : null}
                </Fragment>
              );
            }

            const bloco = (
            <div
              className="relative"
              onMouseEnter={() => setHoverSection(section.id)}
              onMouseLeave={() => setHoverSection(null)}
            >
              {renderRailIcon(
                `rail-${section.id}`,
                section.icon,
                section.label,
                section.items.some((item) => isItemActive(item, activeHref)),
                () => {
                  // Fallback sem hover: abre a seção e expande a sidebar.
                  setOpenSection(section.id);
                  setHoverSection(null);
                  onToggleCollapse();
                }
              )}
              {hoverSection === section.id && renderFlyout(section)}
            </div>
            );
            return (
              <Fragment key={section.id}>
                {bloco}
                {section.separatorAfter ? (
                  <div className="my-1 h-px w-9 shrink-0" style={{ background: "var(--sidebar-border)" }} />
                ) : null}
              </Fragment>
            );
          })}
        </nav>
      )}

      {/* Rodapé — usuário */}
      <div
        className={cn("mt-4 border-t pt-4", isCollapsed && "flex justify-center")}
        style={{ borderColor: "var(--sidebar-border)" }}
      >
        <Link
          href="/minha-conta"
          className={cn(
            "flex items-center rounded-2xl p-3 transition hover:opacity-90",
            isCollapsed ? "justify-center" : "gap-3"
          )}
          style={{ background: "var(--sidebar-hover-bg)", cursor: "pointer" }}
          title={isCollapsed ? user?.name : "Minha Conta"}
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--sidebar-active-bg)", color: "var(--sidebar-active-text)" }}
          >
            <UserRound className="h-5 w-5" />
          </span>
          {!isCollapsed && user ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" style={{ color: "var(--sidebar-text)" }}>
                {user.name}
              </p>
              <p className="truncate text-xs" style={{ color: "var(--sidebar-text-muted)" }}>
                {user.sector}
              </p>
            </div>
          ) : null}
        </Link>
      </div>
    </aside>
  );
}
