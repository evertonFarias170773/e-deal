/**
 * Testes da aba Site do produto (30/11/2026). Sem banco, dados ficticios.
 *
 *   node --experimental-strip-types --import ./scripts/testes/_alias-hook.mjs scripts/testes/site-produto.test.mts
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  caminhoDaFotoDoSite,
  dadosDoSiteVazios,
  enquadramentoComZoom,
  errosDosDadosDoSite,
  focoDoClique,
  focoDoEixo,
  gerarSlug,
  moverItem,
  precoNoSite,
  slugValido
} from "../../src/features/produtos/lib/site-produto.ts";
import {
  carregarSiteDoProduto,
  enviarFotoDoSite,
  excluirFotoDoSite,
  salvarSiteDoProduto
} from "../../src/features/produtos/services/produto-site.service.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) return console.log(`ok      ${nome}`);
  falhas += 1;
  console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
}

// Slug
checar("slug sem acento nem simbolo", gerarSlug("  Cordão 85cm × 20mm! "), "cordao-85cm-20mm");
checar("slug gerado e sempre valido", ["Ação/Teste", "A".repeat(200), "x".repeat(79) + " y"].every((t) => slugValido(gerarSlug(t))), true);
checar("slugs invalidos", ["", "A", "a b", "-a", "a--b", "á"].map(slugValido), [false, false, false, false, false, false]);

// Validacao e preco
const validos = { ...dadosDoSiteVazios(), categoria: "ingressos" as const, slug: "produto-teste" };
checar("dados validos", errosDosDadosDoSite(validos), []);
checar("vazio: categoria e slug", errosDosDadosDoSite(dadosDoSiteVazios()).length, 2);
checar("preco zero e ordem quebrada", errosDosDadosDoSite({ ...validos, precoSite: 0, ordem: 1.5 }).length, 2);
checar("preco do site ou do cadastro", [precoNoSite(null, 0.23), precoNoSite(0.3, 0.23)], [0.23, 0.3]);

// Ordem
checar("mover", [moverItem(["a", "b", "c"], 2, 0), moverItem(["a", "b", "c"], 0, 2), moverItem(["a"], 0, 5)], [["c", "a", "b"], ["b", "c", "a"], ["a"]]);

// Enquadramento
checar("sem sobra fica no centro", focoDoEixo(0.9, 1, 20), 50);
checar("clique no centro nao muda", focoDoEixo(0.5, 2, 30), 30);
checar("clique na borda para no limite", [focoDoEixo(1, 1.5, 100), focoDoEixo(0, 1.5, 0)], [100, 0]);
// Imagem 2:1 centrada; o ponto em 75% do quadrado vai para o centro: anda 0,25 quadrado de 1 de sobra.
checar("clique leva o ponto ao centro", focoDoClique({ x: 0.75, y: 0.2 }, { largura: 2000, altura: 1000 }, { focoX: 50, focoY: 50, zoom: 1 }), { focoX: 75, focoY: 50 });
checar("com zoom o outro eixo tambem anda", focoDoClique({ x: 0.5, y: 0.75 }, { largura: 1000, altura: 1000 }, { focoX: 50, focoY: 50, zoom: 2 }), { focoX: 50, focoY: 75 });
checar("imagem sem medida nao mexe", focoDoClique({ x: 0, y: 0 }, { largura: 0, altura: 0 }, { focoX: 10, focoY: 20, zoom: 1 }), { focoX: 10, focoY: 20 });
// 2:1, foco 90%, zoom 1: o centro mostra 0,7 da largura. Com zoom 2 o mesmo ponto segue no centro.
const comZoom = enquadramentoComZoom(2, { largura: 2000, altura: 1000 }, { focoX: 90, focoY: 50, zoom: 1 });
checar("zoom mantem o centro", [Math.round(((0.5 + 3 * (comZoom.focoX / 100)) / 4) * 1000) / 1000, comZoom.focoY, comZoom.zoom], [0.7, 50, 2]);
checar("zoom sem medida so muda o zoom", enquadramentoComZoom(2, { largura: 0, altura: 0 }, { focoX: 1, focoY: 2, zoom: 1 }), { focoX: 1, focoY: 2, zoom: 2 });
checar("caminho so na pasta do produto", caminhoDaFotoDoSite(401, "../../Fóto Frente.JPG", 7), "produtos/401/site/7-foto-frente.jpg");

// Servico, com cliente falso
type Resposta = { data?: unknown; error?: { message: string; code?: string } | null };
function clienteFalso(responder: (pedido: { tabela: string; acao: string }) => Resposta) {
  const pedidos: { tabela: string; acao: string; valor?: unknown }[] = [];
  const client = {
    from(tabela: string) {
      const pedido: { tabela: string; acao: string; valor?: unknown } = { tabela, acao: "select" };
      pedidos.push(pedido);
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "not", "single", "maybeSingle"]) q[m] = () => q;
      for (const m of ["upsert", "update", "insert", "delete"]) q[m] = (valor: unknown) => { pedido.acao = m; pedido.valor = valor; return q; };
      q.then = (ok: (r: Resposta) => unknown) => Promise.resolve({ data: null, error: null, ...responder(pedido) }).then(ok);
      return q;
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (caminho: string) => { pedidos.push({ tabela: bucket, acao: "upload", valor: caminho }); return { error: null }; },
        remove: async (caminhos: string[]) => { pedidos.push({ tabela: bucket, acao: "remove", valor: caminhos }); return { error: null }; }
      })
    }
  };
  return { client: client as unknown as SupabaseClient, pedidos };
}
const linhas = { data: [{ id: "f1", id_produto: 401 }] };
const foto = { id: "f1", caminho: "produtos/401/site/a.jpg", focoX: 10, focoY: 20, zoom: 1.5, textoAlternativo: " " };

const leitura = await carregarSiteDoProduto(401, clienteFalso(() => ({ data: null })).client);
checar("sem linha: ainda nao cadastrado", leitura, { dados: null, fotos: [], relacionados: [] });
let lancou = false;
try { await carregarSiteDoProduto(401, clienteFalso((p) => (p.tabela === "site_produtos_fotos" ? { error: { message: "x" } } : { data: null })).client); } catch { lancou = true; }
checar("leitura com erro lanca", lancou, true);

const grava = clienteFalso(() => linhas);
checar("salva tudo", await salvarSiteDoProduto(401, { dados: validos, fotos: [foto], relacionados: [402, 301] }, grava.client), { ok: true });
checar("so grava nas tabelas do site", [...new Set(grava.pedidos.map((p) => p.tabela))], ["site_produtos", "site_produtos_fotos", "site_produtos_relacionados"]);
checar("foto com ordem e enquadramento", grava.pedidos[1].valor, { ordem: 0, foco_x: 10, foco_y: 20, zoom: 1.5, texto_alternativo: null });
checar("relacionados entram antes de sair outro", grava.pedidos.slice(2).map((p) => p.acao), ["upsert", "delete"]);
checar("slug repetido tem mensagem propria", await salvarSiteDoProduto(401, { dados: validos, fotos: [], relacionados: [] }, clienteFalso(() => ({ error: { message: "dup", code: "23505" } })).client), { ok: false, mensagem: "Este endereço (slug) já é de outro produto." });
checar("0 linhas (RLS) nao e sucesso", (await salvarSiteDoProduto(401, { dados: validos, fotos: [], relacionados: [] }, clienteFalso(() => ({ data: [] })).client)).ok, false);

const imagem = new File(["x"], "Frente.jpg", { type: "image/jpeg" });
const recusa = clienteFalso(() => ({ error: { message: "recusado" } }));
checar("foto sem registro: arquivo volta atras", [(await enviarFotoDoSite(401, imagem, 0, recusa.client)).ok, recusa.pedidos.map((p) => p.acao)], [false, ["upload", "insert", "remove"]]);
const pdf = clienteFalso(() => linhas);
checar("pdf nao sobe", [(await enviarFotoDoSite(401, new File(["x"], "a.pdf", { type: "application/pdf" }), 0, pdf.client)).ok, pdf.pedidos.length], [false, 0]);
const exclui = clienteFalso(() => ({ data: [] }));
checar("exclusao recusada nao apaga o arquivo", [(await excluirFotoDoSite(401, foto, exclui.client)).ok, exclui.pedidos.map((p) => p.acao)], [false, ["delete"]]);

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log("\ntodos ok");
