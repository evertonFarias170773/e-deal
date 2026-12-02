/**
 * Marcar um endereço como Principal no cadastro do cliente (02/12/2026, caso
 * 26094 / cliente 20847).
 *
 * Antes a opção "Principal" só aparecia no endereço que já era principal, e o
 * Salvar recusa cadastro sem principal: cliente que chegava sem nenhum ficava
 * preso, e a NF-e não saía. Agora qualquer endereço pode ser marcado; o que era
 * principal vira Entrega. Sempre fica exatamente um.
 *
 * O banco tem o índice único `enderecos_um_principal_por_cliente` (um
 * `PRINCIPAL` por cliente). Por isso a gravação REBAIXA antes de PROMOVER:
 * `ordemDeGravacao` põe o principal por último. Isso vale também para endereço
 * novo marcado como principal: a rota de inclusão sobrescreveria o principal
 * que ainda estivesse no banco.
 */
type ComTipo = { tipo: string };

export function marcarComoPrincipal<T extends ComTipo>(enderecos: T[], indice: number): T[] {
  if (indice < 0 || indice >= enderecos.length) return enderecos;
  return enderecos.map((endereco, i) => {
    if (i === indice) return { ...endereco, tipo: "principal" };
    if (endereco.tipo === "principal") return { ...endereco, tipo: "entrega" };
    return endereco;
  });
}

/** Os endereços na ordem em que o Salvar grava: o principal por último. */
export function ordemDeGravacao<T extends ComTipo>(enderecos: T[]): T[] {
  return [
    ...enderecos.filter((e) => e.tipo !== "principal"),
    ...enderecos.filter((e) => e.tipo === "principal")
  ];
}
