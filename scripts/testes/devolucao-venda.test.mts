/**
 * NF-e de DEVOLUÇÃO DE VENDA (21/12/2026): as regras e a exclusão dela das
 * leituras de "nota do pedido", de cancelamento e de devolução de dinheiro.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs \
 *        scripts/testes/devolucao-venda.test.mts
 *
 * Só funções puras, com as funções REAIS. Nada é lido nem gravado no banco.
 */
const fetchOriginal = globalThis.fetch;
globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
  const metodo = String(init?.method ?? (entrada instanceof Request ? entrada.method : "GET")).toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(metodo)) throw new Error(`escrita barrada no teste: ${metodo}`);
  return fetchOriginal(entrada, init);
}) as typeof fetch;

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok    " : "FALHOU"}  ${nome}${ok ? "" : `\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`}`);
}

const dev = await import("../../src/lib/fiscal/devolucao-venda.ts");
const tipo = await import("../../src/lib/fiscal/tipo-nota.ts");
const { escolherNotaAutorizadaDoPedido } = await import("../../src/lib/fiscal/nota-do-pedido.ts");
const { danfesDoPedido, danfeDaNota } = await import("../../src/lib/fiscal/danfes-do-pedido.ts");
const { isNotaImpeditiva } = await import("../../src/features/cobrancas/cancelamento-elegibilidade.ts");
const { remessasAntecipadas } = await import("../../src/lib/fiscal/remessa-antecipada.ts");

const CHAVE = "43261212345678000190550010000480001000480001";
const CHAVE_DEV = "43261212345678000190550010000480011000480011";

// ── 1. Tipo de nota ─────────────────────────────────────────────────────────
console.log("\n1. Tipo de nota");
checar("nulo é venda", tipo.ehNotaDeVenda(null), true);
checar("'REMESSA' não é venda", tipo.ehNotaDeVenda("REMESSA"), false);
checar("' devolucao ' não é venda (caixa e espaço)", tipo.ehNotaDeVenda(" devolucao "), false);
checar("rótulo da devolução", tipo.rotuloDoTipoDeNota("DEVOLUCAO"), "Devolução");

// ── 2. CFOP pela UF ─────────────────────────────────────────────────────────
console.log("\n2. CFOP pela UF");
checar("RS → RS = 1201", dev.cfopDaDevolucao("RS", "rs"), "1201");
checar("RS → SP = 2201", dev.cfopDaDevolucao("RS", "SP"), "2201");
checar("sem UF do cliente = null", dev.cfopDaDevolucao("RS", ""), null);

// ── 3. Marca do item ────────────────────────────────────────────────────────
console.log("\n3. Marca do item");
const marca = dev.marcaDoItemDevolvido("NFE-26710-001", 2);
checar("texto", marca, "Devolução do item 2 da NFE-26710-001");
checar("lê de volta", dev.lerMarcaDoItemDevolvido(marca), { refVenda: "NFE-26710-001", numeroItem: 2 });
checar("lê no meio de outro texto", dev.lerMarcaDoItemDevolvido(`x ${marca} y`), { refVenda: "NFE-26710-001", numeroItem: 2 });
checar("observação sem marca = null", dev.lerMarcaDoItemDevolvido("qualquer coisa"), null);

// ── 4. A venda aceita devolução? ────────────────────────────────────────────
console.log("\n4. Venda que aceita devolução");
const venda = { ref: "NFE-26710-001", status: "AUTORIZADA", ambiente: "producao", tipo_nota: null, numero_nf: "48000", chave_nfe: CHAVE };
checar("venda autorizada de produção com chave", dev.motivoParaNaoDevolver(venda), null);
checar("homologação recusa", dev.motivoParaNaoDevolver({ ...venda, ambiente: "homologacao" }) !== null, true);
checar("cancelada recusa", dev.motivoParaNaoDevolver({ ...venda, status: "CANCELADA" }) !== null, true);
checar("sem chave recusa", dev.motivoParaNaoDevolver({ ...venda, chave_nfe: null }) !== null, true);
checar("remessa recusa", dev.motivoParaNaoDevolver({ ...venda, tipo_nota: "REMESSA" }) !== null, true);
checar("devolução de devolução recusa", dev.motivoParaNaoDevolver({ ...venda, tipo_nota: "DEVOLUCAO" }) !== null, true);
checar("nota que não está no Vibe recusa", dev.motivoParaNaoDevolver(null) !== null, true);

// ── 5. Saldo devolvível ─────────────────────────────────────────────────────
console.log("\n5. Saldo devolvível");
const itensVenda = [
  { numero_item: 1, descricao: "Ingresso A", quantidade: 1000, valor_unitario: 0.35 },
  { numero_item: 2, descricao: "Ingresso B", quantidade: 10, valor_unitario: 12.5 }
];
const devolucoes = [
  { ref: "NFE-26710-002", status: "AUTORIZADA", itens: [{ observacao: dev.marcaDoItemDevolvido("NFE-26710-001", 1), quantidade: 300, ativo: true }] },
  { ref: "NFE-26710-003", status: "CANCELADA", itens: [{ observacao: dev.marcaDoItemDevolvido("NFE-26710-001", 1), quantidade: 700, ativo: true }] },
  { ref: "NFE-26710-004", status: "PENDENTE", itens: [
    { observacao: dev.marcaDoItemDevolvido("NFE-26710-001", 2), quantidade: 4, ativo: true },
    { observacao: dev.marcaDoItemDevolvido("NFE-26710-001", 2), quantidade: 99, ativo: false },
    { observacao: dev.marcaDoItemDevolvido("NFE-99999-001", 1), quantidade: 50, ativo: true }
  ] }
];
const saldos = dev.saldoDevolvivel("NFE-26710-001", itensVenda, devolucoes);
checar("item 1: autorizada conta, cancelada não", [saldos[0].devolvido, saldos[0].saldo], [300, 700]);
checar("item 2: rascunho conta, item inativo e outra venda não", [saldos[1].devolvido, saldos[1].saldo], [4, 6]);
const semORascunho = dev.saldoDevolvivel("NFE-26710-001", itensVenda, devolucoes, "NFE-26710-004");
checar("ignorar a própria nota devolve o saldo dela", semORascunho[1].saldo, 10);

// ── 6. Escolha da tela ──────────────────────────────────────────────────────
console.log("\n6. Escolha da tela");
checar("parcial dentro do saldo passa", dev.conferirEscolha(saldos, [{ numero_item: 1, quantidade: 700 }, { numero_item: 2, quantidade: 0 }]), []);
checar("nada escolhido recusa", dev.conferirEscolha(saldos, [{ numero_item: 1, quantidade: 0 }]).length, 1);
checar("acima do saldo recusa", dev.conferirEscolha(saldos, [{ numero_item: 1, quantidade: 701 }]).length, 1);
checar("negativo recusa", dev.conferirEscolha(saldos, [{ numero_item: 2, quantidade: -1 }]).length, 1);
checar("item que não existe recusa", dev.conferirEscolha(saldos, [{ numero_item: 9, quantidade: 1 }]).length, 1);
checar("valor zero recusa", dev.conferirEscolha(saldos, [{ numero_item: 1, quantidade: 0.001 }]).length, 1);
checar("valor do item: 700 x 0,35", dev.valorDoItemDevolvido(700, 0.35), 245);

// ── 7. Conferência do servidor na emissão ───────────────────────────────────
console.log("\n7. Conferência do servidor");
const notaOk = { ref: "NFE-26710-004", tipo_documento: "0", finalidade_emissao: "4", chave_nfe_referenciada: CHAVE, modalidade_frete: "9" };
const itemOk = { numero_item: 1, observacao: dev.marcaDoItemDevolvido("NFE-26710-001", 2), quantidade: 6, cfop: "1201", ativo: true };
const args = { nota: notaOk, itens: [itemOk], venda, itensVenda, outrasDevolucoes: devolucoes };
checar("devolução certa passa (o saldo ignora a própria nota)", dev.conferirDevolucaoParaEmitir(args), []);
checar("até o saldo inteiro (10) passa", dev.conferirDevolucaoParaEmitir({ ...args, itens: [{ ...itemOk, quantidade: 10 }] }), []);
checar("quantidade editada acima do saldo recusa", dev.conferirDevolucaoParaEmitir({ ...args, itens: [{ ...itemOk, quantidade: 11 }] }).length, 1);
checar("dois itens que somam acima do saldo recusam", dev.conferirDevolucaoParaEmitir({ ...args, itens: [{ ...itemOk, quantidade: 6 }, { ...itemOk, numero_item: 2, quantidade: 5 }] }).length, 1);
checar("CFOP de venda recusa", dev.conferirDevolucaoParaEmitir({ ...args, itens: [{ ...itemOk, cfop: "5101" }] }).length, 1);
checar("item sem marca recusa", dev.conferirDevolucaoParaEmitir({ ...args, itens: [{ ...itemOk, observacao: null }] }).length, 1);
checar("saída (tipo 1) recusa", dev.conferirDevolucaoParaEmitir({ ...args, nota: { ...notaOk, tipo_documento: "1" } }).length, 1);
checar("finalidade 1 recusa", dev.conferirDevolucaoParaEmitir({ ...args, nota: { ...notaOk, finalidade_emissao: "1" } }).length, 1);
checar("com frete recusa", dev.conferirDevolucaoParaEmitir({ ...args, nota: { ...notaOk, modalidade_frete: "0" } }).length, 1);
checar("chave de outra nota recusa", dev.conferirDevolucaoParaEmitir({ ...args, nota: { ...notaOk, chave_nfe_referenciada: CHAVE_DEV } }).length, 1);
checar("venda cancelada recusa", dev.conferirDevolucaoParaEmitir({ ...args, venda: { ...venda, status: "CANCELADA" } }).length, 1);
checar("sem itens recusa", dev.conferirDevolucaoParaEmitir({ ...args, itens: [] }).length, 1);

// ── 8. A devolução não é a nota do pedido ───────────────────────────────────
console.log("\n8. Nota do pedido, DANFEs, cancelamento");
const vendaNota = { ...venda, data_autorizacao: "2026-12-20T10:00:00Z", created_at: "2026-12-20T09:00:00Z", url_danfe: "https://x/v" };
const devolucaoNota = {
  ref: "NFE-26710-002", status: "AUTORIZADA", ambiente: "producao", tipo_nota: "DEVOLUCAO", numero_nf: "48011",
  chave_nfe: CHAVE_DEV, data_autorizacao: "2026-12-21T10:00:00Z", created_at: "2026-12-21T09:00:00Z", url_danfe: "https://x/d"
};
checar("escolherNotaAutorizadaDoPedido fica na venda", (escolherNotaAutorizadaDoPedido([devolucaoNota, vendaNota] as never) as { ref?: string } | null)?.ref, "NFE-26710-001");
checar("pedido só com devolução não tem nota do pedido", escolherNotaAutorizadaDoPedido([devolucaoNota] as never), null);
const remessaDepois = { ref: "NFE-26710-003", status: "AUTORIZADA", ambiente: "producao", tipo_nota: "REMESSA", numero_nf: "48012", data_autorizacao: "2026-12-22T10:00:00Z", created_at: "2026-12-22T09:00:00Z" };
checar("devolução não vira o corte da remessa antecipada", remessasAntecipadas([devolucaoNota, remessaDepois] as never).map((n: { ref: string }) => n.ref), ["NFE-26710-003"]);
checar("DANFEs do pedido: venda e devolução com rótulos", danfesDoPedido([vendaNota, devolucaoNota] as never).map((d) => d.rotulo), ["NF venda", "NF devolução"]);
checar("DANFE da própria devolução", danfeDaNota(devolucaoNota as never).map((d) => d.rotulo), ["NF devolução"]);
checar("devolução não trava cancelamento", isNotaImpeditiva({ tipo: "NFE", numero: "48011", status: "AUTORIZADA", ambiente: "producao", tipoNota: "DEVOLUCAO" }), false);
checar("a venda continua travando", isNotaImpeditiva({ tipo: "NFE", numero: "48000", status: "AUTORIZADA", ambiente: "producao", tipoNota: null }), true);

console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
