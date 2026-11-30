import { PermissionGuard } from "@/components/common/PermissionGuard";
import { SiteCategoriasPage } from "@/features/produtos/SiteCategoriasPage";

export default function CategoriasDoSiteRoute() {
  return (
    <PermissionGuard permission="produtos.edit">
      <SiteCategoriasPage />
    </PermissionGuard>
  );
}
