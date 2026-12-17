import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingSkeleton } from "@/components/common/LoadingSkeleton";

export type Column<T> = {
  header: string;
  align?: "left" | "center" | "right";
  cell: (item: T) => ReactNode;
  /**
   * Clique PROPRIO da celula (desktop), no lugar do `onRowClick` da linha: a
   * celula inteira responde e o clique nao chega a linha. Controles dentro da
   * celula (botao, link, menu...) continuam sendo deles.
   */
  onCellClick?: (item: T) => void;
};

type ResponsiveListProps<T> = {
  items: T[];
  columns: Column<T>[];
  renderCard: (item: T) => ReactNode;
  getKey: (item: T) => string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (item: T) => void;
  /**
   * Destaque de fundo por linha (desktop). Precisa vir por prop, e não por
   * classe: o hover da linha é aplicado em `style` inline, que venceria
   * qualquer classe e apagaria o destaque assim que o mouse saísse.
   * Retorne `null` para deixar a linha com o fundo padrão.
   */
  getRowHighlight?: (item: T) => { base: string; hover: string } | null;
  /**
   * Contorno da linha (desktop), por cima do destaque de fundo: devolve a COR (um
   * token, ex. `var(--retrabalho)`) ou `null`. Usado pelo retrabalho na lista de
   * Pedidos (17/10/2026). Quem nao passa, nao muda nada.
   */
  getRowOutline?: (item: T) => string | null;
  /**
   * Classe e estilo extras da linha (desktop), aplicados por último. Usados
   * pelo pagamento composto da Conferência (04/12/2026): parte esmaecida e
   * borda do grupo. Quem não passa, não muda nada.
   */
  getRowClassName?: (item: T) => string | null;
  getRowStyle?: (item: T) => CSSProperties | null;
};

const alignClass = {
  left: "text-left",
  center: "text-center",
  right: "text-right"
};

/**
 * Controles que "consomem" o evento: a linha clicável não deve navegar quando o
 * usuário interage com eles. `.prevent-row-click` permite marcar um bloco
 * inteiro (um menu aberto em portal, por exemplo).
 */
function isElementoInterativo(target: HTMLElement | null) {
  return Boolean(
    target?.closest(
      "button, a, input, select, textarea, label, [role='button'], [role='menu'], [role='menuitem'], [role='checkbox'], .prevent-row-click"
    )
  );
}

export function ResponsiveList<T>({
  items,
  columns,
  renderCard,
  getKey,
  isLoading,
  emptyTitle,
  emptyDescription,
  onRowClick,
  getRowHighlight,
  getRowOutline,
  getRowClassName,
  getRowStyle
}: ResponsiveListProps<T>) {
  if (isLoading) {
    return (
      <>
        <div className="hidden lg:block">
          <LoadingSkeleton variant="table" />
        </div>
        <div className="lg:hidden">
          <LoadingSkeleton variant="cards" />
        </div>
      </>
    );
  }

  if (!items.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      {/* Tabela — desktop. Rola para o lado quando a tabela passa da caixa (17/12/2026):
          antes cortava a última coluna, onde ficam as ações. */}
      <div
        className="hidden overflow-x-auto rounded-2xl shadow-sm lg:block"
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)"
        }}
      >
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr style={{ background: "var(--background)" }}>
              {columns.map((column) => (
                <th
                  key={column.header}
                  className={`px-5 py-4 text-xs font-semibold uppercase tracking-wide ${alignClass[column.align ?? "left"]}`}
                  style={{ color: "var(--muted)", borderBottom: "1px solid var(--border)" }}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={getKey(item)}
                className={`transition ${onRowClick ? "cursor-pointer" : ""} ${getRowClassName?.(item) ?? ""}`}
                style={{
                  borderBottom: "1px solid var(--border)",
                  background: getRowHighlight?.(item)?.base,
                  ...(getRowOutline?.(item) ? { outline: `2px solid ${getRowOutline(item)}`, outlineOffset: "-2px" } : {}),
                  ...(getRowStyle?.(item) ?? {})
                }}
                // Acessibilidade: linha clicável é focável e responde a Enter/Espaço.
                {...(onRowClick
                  ? {
                      // tabIndex sem role: a linha continua sendo `row` para
                      // leitores de tela, mas fica alcançável pelo teclado.
                      tabIndex: 0,
                      onKeyDown: (e: KeyboardEvent<HTMLTableRowElement>) => {
                        if (e.key !== "Enter" && e.key !== " ") return;
                        // Tecla disparada dentro de um controle pertence a ele.
                        if (isElementoInterativo(e.target as HTMLElement)) return;
                        e.preventDefault();
                        onRowClick(item);
                      }
                    }
                  : {})}
                onClick={(e) => {
                  // Clique em controle (botão, link, checkbox, select, menu…) é do
                  // controle, não da linha — não navega.
                  if (isElementoInterativo(e.target as HTMLElement)) return;
                  if (onRowClick) onRowClick(item);
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLTableRowElement).style.background =
                    getRowHighlight?.(item)?.hover ?? "var(--row-hover)";
                }}
                onMouseLeave={(e) => {
                  // Volta ao destaque da linha, não ao transparente: sem isso o
                  // hover apagaria a marcação ao tirar o mouse. Sem destaque, limpa o
                  // inline: a linha volta à cor zebrada do globals.css.
                  (e.currentTarget as HTMLTableRowElement).style.background =
                    getRowHighlight?.(item)?.base ?? "";
                }}
              >
                {columns.map((column) => (
                  <td
                    key={column.header}
                    className={`px-5 py-4 align-middle ${alignClass[column.align ?? "left"]} ${column.onCellClick ? "cursor-pointer" : ""}`}
                    style={{ color: "var(--foreground)" }}
                    onClick={
                      column.onCellClick
                        ? (e) => {
                            if (isElementoInterativo(e.target as HTMLElement)) return;
                            e.stopPropagation();
                            column.onCellClick?.(item);
                          }
                        : undefined
                    }
                  >
                    {column.cell(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards — mobile */}
      <div className="grid gap-4 lg:hidden">
        {items.map((item) => renderCard(item))}
      </div>
    </>
  );
}
