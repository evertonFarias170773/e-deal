"use client";

/**
 * MENU LATERAL NOVO, POR SETOR (13/12/2026) — OPCAO PERMANENTE, por usuario,
 * pela chave "Testar menu novo" (menu do usuario, canto superior direito).
 * Cada um usa o menu que preferir; os dois menus convivem (decisao de 13/12).
 *
 * Pedido da Edina: o menu antigo e apagado (tudo cinza, grupos separados so
 * por uma linha). Este e o MESMO menu — mesma ordem, mesmos nomes, mesmas
 * regras de visibilidade e o mesmo acordeao do `SidebarNav` — com:
 *   - uma cor por grupo (os grupos que os `separatorAfter` ja marcavam), titulo
 *     visivel em cada grupo, icone na cor e faixa fina na cor a esquerda;
 *   - itens em caixa alta (~15 px, com espaco entre letras);
 *   - passar o mouse: fundo na cor, texto e icone na cor forte, faixa mais
 *     grossa, sombra leve e item um pouco maior (`transform`, nao empurra);
 *   - tela aberta: fundo cheio na cor e texto branco.
 * O visual mora no bloco `.menu-novo` do globals.css.
 *
 * As regras de visibilidade abaixo sao copia literal das do `SidebarNav`:
 * mudou la, muda aqui.
 */

import React, { Fragment, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronDown, UserRound } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { navigationHrefs, navigationSections } from "@/constants/navigation";
import type { NavigationItem, NavigationSection } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ThemedLogo } from "@/components/app-shell/ThemedLogo";
import { APP_ICON_SRC, APP_NAME } from "@/constants/brand";
import { hasPermissao } from "@/features/auth/usuarios.service";
import { useAcessoChamados } from "@/features/chamados/hooks/useAcessoChamados";
import { ContadorMenu, useContadorSecao } from "@/components/app-shell/ContadorMenu";

type SidebarNavSetoresProps = {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
};

/** Um setor por grupo do menu, na ordem dos `separatorAfter` de navigation.ts. */
const SETORES = [
  { id: "vendas", titulo: "Vendas e entrega" },
  { id: "producao", titulo: "Produção e financeiro" },
  { id: "equipe", titulo: "Equipe" },
  { id: "gestao", titulo: "Gestão" }
] as const;

/** Grupo de cada secao, pela posicao fixa em navigationSections (nao muda com o que o usuario ve). */
const SETOR_DA_SECAO: Record<string, (typeof SETORES)[number]> = (() => {
  const mapa: Record<string, (typeof SETORES)[number]> = {};
  let grupo = 0;
  for (const section of navigationSections) {
    mapa[section.id] = SETORES[Math.min(grupo, SETORES.length - 1)];
    if (section.separatorAfter) grupo += 1;
  }
  return mapa;
})();

function isPathActive(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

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

const DEFAULT_SECTION_ID = navigationSections.find((sec) => sec.items.length > 0)?.id ?? "";
/** Mesmo comportamento do menu antigo: Financeiro nasce fechado. */
const SECAO_FECHADA_AO_ABRIR = "financeiro";

export function SidebarNavSetores({ isCollapsed, onToggleCollapse }: SidebarNavSetoresProps) {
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

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    const nextSection = findActiveSectionId(activeHref);
    if (nextSection) {
      setOpenSection(nextSection);
    }
    setOpenItem(findActiveParentHref(activeHref));
  }

  // ---- Visibilidade: copia literal do SidebarNav (nao mudar so aqui) ----
  const canViewConfig =
    user?.isSuperAdmin ||
    user?.isAdmin ||
    hasPermissao(user, "admin.usuarios.view") ||
    hasPermissao(user, "admin.usuarios.edit");

  const isVendedor = user?.perfilSlug === "vendedor";
  const acessoChamados = useAcessoChamados();
  const podeVerSecaoVendedor = isVendedor || Boolean(user?.isAdmin || user?.isSuperAdmin);

  const canSeeItem = (item: NavigationItem) =>
    Boolean(user?.isSuperAdmin) ||
    Boolean(user?.isAdmin) ||
    ((!item.requiresPermissao || hasPermissao(user, item.requiresPermissao)) &&
      (!item.requiresAlgumaDe || item.requiresAlgumaDe.some((chave) => hasPermissao(user, chave))));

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
  // ---- fim da copia ----

  /** Secoes visiveis agrupadas por setor, na ordem do menu. */
  const grupos: { setor: (typeof SETORES)[number]; secoes: NavigationSection[] }[] = [];
  for (const section of visibleSections) {
    const setor = SETOR_DA_SECAO[section.id];
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.setor.id === setor.id) ultimo.secoes.push(section);
    else grupos.push({ setor, secoes: [section] });
  }

  const conteudo = (Icon: NavigationItem["icon"], label: string, extra?: React.ReactNode) => (
    <span className="menu-novo-conteudo">
      <Icon className="menu-novo-icone h-[18px] w-[18px] shrink-0" />
      {/* Nome longo quebra em duas linhas, nao corta (16/12/2026). */}
      <span className="menu-novo-rotulo">{label}</span>
      {extra}
    </span>
  );

  const renderSubItem = (item: NavigationItem) => {
    const active = isItemActive(item, activeHref);
    const hasChildren = !!item.children && item.children.length > 0;
    const isItemOpen = openItem === item.href;

    if (item.disabled) {
      return (
        <span key={item.href} className="menu-novo-item menu-novo-subitem" data-desabilitado="true">
          {/* "em breve" em linha propria, embaixo do nome (16/12/2026). */}
          <span className="menu-novo-conteudo">
            <item.icon className="menu-novo-icone h-[18px] w-[18px] shrink-0" />
            <span className="flex min-w-0 flex-col">
              <span className="menu-novo-rotulo">{item.label}</span>
              <span className="text-[11px]" style={{ color: "var(--sidebar-text-muted)" }}>
                em breve
              </span>
            </span>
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
          className="menu-novo-item menu-novo-subitem"
          data-ativo={active && !hasChildren ? "true" : undefined}
          aria-current={active && !hasChildren ? "page" : undefined}
        >
          {conteudo(item.icon, item.label)}
          {hasChildren && (
            <ChevronDown
              className={cn("ml-auto h-4 w-4 shrink-0 transition-transform duration-200", isItemOpen && "rotate-180")}
            />
          )}
        </Link>
        {hasChildren && isItemOpen && (
          <div className="menu-novo-sub">
            {item.children!.map((child) => {
              const childActive = child.href === activeHref;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className="menu-novo-item menu-novo-subitem"
                  data-ativo={childActive ? "true" : undefined}
                  data-desabilitado={child.disabled ? "true" : undefined}
                  aria-current={childActive ? "page" : undefined}
                >
                  <span className="menu-novo-conteudo">
                    <span className="menu-novo-rotulo">{child.label}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </Fragment>
    );
  };

  const renderSecao = (section: NavigationSection) => {
    if (section.href) {
      const active = section.href === activeHref;
      return (
        <Link
          key={section.id}
          href={section.href}
          className="menu-novo-item"
          data-ativo={active ? "true" : undefined}
          aria-current={active ? "page" : undefined}
        >
          {conteudo(section.icon, section.label)}
          <ContadorMenu {...contadorDe(section)} />
        </Link>
      );
    }

    const open = openSection === section.id;
    const temAtivo = section.items.some((item) => isItemActive(item, activeHref));
    return (
      <div key={section.id}>
        <button
          type="button"
          onClick={() => setOpenSection((current) => (current === section.id ? "" : section.id))}
          className="menu-novo-item w-full text-left"
          data-aberto={open ? "true" : undefined}
          data-contem-ativo={temAtivo ? "true" : undefined}
          aria-expanded={open}
        >
          {conteudo(section.icon, section.label)}
          <ChevronDown
            className={cn("menu-novo-icone h-4 w-4 shrink-0 transition-transform duration-200", open && "rotate-180")}
          />
        </button>
        {open && <div className="menu-novo-sub">{visibleItems(section).map(renderSubItem)}</div>}
      </div>
    );
  };

  const renderRailIcon = (
    key: string,
    Icon: NavigationItem["icon"],
    label: string,
    active: boolean,
    onClick: () => void,
    contador: { valor: number; piscando: boolean } = { valor: 0, piscando: false }
  ) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="menu-novo-rail"
      data-ativo={active ? "true" : undefined}
    >
      <Icon className="menu-novo-icone h-5 w-5" />
      <ContadorMenu {...contador} flutuante />
    </button>
  );

  const renderFlyout = (section: NavigationSection) => (
    <div
      className="absolute left-full top-0 z-40 ml-2 w-80 rounded-xl border p-2 shadow-xl"
      style={{ background: "var(--sidebar-bg)", borderColor: "var(--sidebar-border)" }}
    >
      <p className="menu-novo-grupo px-2 pb-1.5 pt-1">{section.label}</p>
      <div className="flex flex-col gap-0.5">
        {visibleItems(section).map((item) => {
          const active = isItemActive(item, activeHref);
          if (item.disabled) {
            return (
              <span key={item.href} className="menu-novo-item menu-novo-subitem" data-desabilitado="true">
                {conteudo(item.icon, item.label)}
              </span>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setHoverSection(null)}
              className="menu-novo-item menu-novo-subitem"
              data-ativo={active ? "true" : undefined}
            >
              {conteudo(item.icon, item.label)}
            </Link>
          );
        })}
      </div>
    </div>
  );

  const botaoRecolher = (recolhido: boolean) => (
    <button
      type="button"
      onClick={onToggleCollapse}
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--sidebar-hover-bg)]",
        !recolhido && "mt-1"
      )}
      style={{ color: "var(--sidebar-text-muted)" }}
      aria-label={recolhido ? "Expandir menu lateral" : "Recolher menu lateral"}
    >
      {recolhido ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
    </button>
  );

  return (
    <aside
      className={cn(
        "menu-novo hidden h-screen shrink-0 p-3 shadow-xl transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:flex-col",
        isCollapsed ? "lg:w-[76px]" : "lg:w-72"
      )}
      style={{ background: "var(--sidebar-bg)", borderRight: "1px solid var(--sidebar-border)" }}
    >
      {/* Cabecalho / Logo */}
      <div className={cn("mb-2 flex items-start gap-2 px-1 py-1", isCollapsed && "flex-col items-center")}>
        {!isCollapsed ? (
          <>
            <div className="min-w-0 flex-1">
              <ThemedLogo className="h-14 w-full object-contain object-left" />
              <p className="mt-2 text-xs font-medium" style={{ color: "var(--sidebar-text-muted)" }}>
                Painel operacional
              </p>
            </div>
            {botaoRecolher(false)}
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
            {botaoRecolher(true)}
          </>
        )}
      </div>

      {!isCollapsed ? (
        <nav className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden px-1.5 py-1">
          {grupos.map(({ setor, secoes }) => (
            <div key={setor.id} className="menu-setor flex flex-col gap-0.5" data-setor={setor.id}>
              <p className="menu-novo-grupo">{setor.titulo}</p>
              {secoes.map(renderSecao)}
            </div>
          ))}
        </nav>
      ) : (
        <nav className="flex min-h-0 flex-1 flex-col items-center gap-1 pt-1">
          {grupos.map(({ setor, secoes }, indice) => (
            <div key={setor.id} className="menu-setor flex flex-col items-center gap-1" data-setor={setor.id}>
              {indice > 0 ? <div className="menu-novo-rail-divisor" title={setor.titulo} /> : null}
              {secoes.map((section) => {
                if (section.href) {
                  const href = section.href;
                  return renderRailIcon(
                    `rail-${section.id}`,
                    section.icon,
                    section.label,
                    href === activeHref,
                    () => router.push(href),
                    contadorDe(section)
                  );
                }
                return (
                  <div
                    key={section.id}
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
                        setOpenSection(section.id);
                        setHoverSection(null);
                        onToggleCollapse();
                      }
                    )}
                    {hoverSection === section.id && renderFlyout(section)}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>
      )}

      {/* Rodape — usuario (igual ao menu antigo) */}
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
