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
import { caminhoDaCapa, capaSugerida, errosDaCategoria, ordensAlteradas } from "../../src/features/produtos/lib/site-categoria.ts";
import { caminhoDaFotoDaVariavel, errosDasVariaveis, lerAcrescimo, novaVariavel } from "../../src/features/produtos/lib/site-variaveis.ts";
import { carregarVariaveisDoSite, salvarVariaveisDoSite } from "../../src/features/produtos/services/site-variaveis.service.ts";
import {
  carregarCategoriasDoSite,
  mudarVisibilidadeDaCategoria,
  salvarCategoriaDoSite,
  salvarOrdemDasCategorias
} from "../../src/features/produtos/services/site-categorias.service.ts";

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
const validos = { ...dadosDoSiteVazios(), categoria: "ingressos", slug: "produto-teste" };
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
    rpc(nome: string, valor: unknown) {
      const pedido = { tabela: nome, acao: "rpc", valor };
      pedidos.push(pedido);
      return Promise.resolve({ data: null, error: null, ...responder(pedido) });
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

// Categorias do site
const capaDe = (caminho: string) => ({ caminho, focoX: 50, focoY: 50, zoom: 1 });
const noAr = { categoria: "fichas", destaque: false, ordem: 0, noAr: true };
const produtosDaCategoria = [
  { ...noAr, idProduto: 1, fotos: [capaDe("a")] },
  { ...noAr, idProduto: 2, destaque: true, noAr: false, fotos: [capaDe("b")] },
  { ...noAr, idProduto: 3, destaque: true, ordem: 2, fotos: [capaDe("c")] },
  { ...noAr, idProduto: 4, destaque: true, ordem: 1, fotos: [] },
  { ...noAr, idProduto: 5, destaque: true, ordem: 2, fotos: [capaDe("e")] }
];
checar("capa sugerida: primeiro destaque no ar com foto", capaSugerida("fichas", produtosDaCategoria)?.caminho, "c");
checar("capa sugerida: sem destaque, o primeiro produto", [capaSugerida("fichas", produtosDaCategoria.slice(0, 2))?.caminho, capaSugerida("outra", produtosDaCategoria)], ["a", null]);
checar("categoria: erros", [errosDaCategoria({ slug: "copos", nome: "Copos", frase: "Frase" }), errosDaCategoria({ slug: "Á", nome: " ", frase: "" }).length], [[], 3]);
checar("so grava a ordem de quem mudou", ordensAlteradas([{ slug: "a", ordem: 1 }, { slug: "c", ordem: 3 }, { slug: "b", ordem: 2 }]), [{ slug: "c", ordem: 2 }, { slug: "b", ordem: 3 }]);
checar("capa so na pasta da categoria", caminhoDaCapa("fichas", "../../Cápa.PNG", 7), "site/categorias/fichas/7-capa.png");

const linhaCategoria = { slug: "fichas", nome: "Fichas", frase: "f", ordem: 1, visivel: true, capa: null, capa_foco_x: "50.00", capa_foco_y: "50.00", capa_zoom: "1.00" };
const lidasCategorias = await carregarCategoriasDoSite(clienteFalso((p) => (p.tabela === "site_categorias" ? { data: [linhaCategoria] } : { data: [
  { id_produto: 501, categoria_site: "fichas", destaque: true, ordem: 0, visivel_site: true, produtos: { ativo: true }, site_produtos_fotos: [
    { id: "2", caminho: "segunda", ordem: 1, created_at: "a", foco_x: 1, foco_y: 2, zoom: 1 }, { id: "1", caminho: "primeira", ordem: 0, created_at: "b", foco_x: "10", foco_y: 2, zoom: 1 }] }
] })).client);
checar("leitura das categorias", lidasCategorias, [{ slug: "fichas", nome: "Fichas", frase: "f", ordem: 1, visivel: true, capa: null, capaSugerida: { caminho: "primeira", focoX: 10, focoY: 2, zoom: 1 }, totalDeProdutos: 1 }]);
let lancouCategorias = false;
try { await carregarCategoriasDoSite(clienteFalso((p) => (p.tabela === "site_produtos" ? { error: { message: "x" } } : { data: [] })).client); } catch { lancouCategorias = true; }
checar("leitura das categorias com erro lanca", lancouCategorias, true);

const paraSalvar = { slug: "fichas", nome: " Fichas ", frase: "f", capaGravada: capaDe("site/categorias/fichas/velha.jpg"), arquivo: imagem, retirarCapa: false, enquadramento: { focoX: 10, focoY: 20, zoom: 1.5 }, ordem: 7 };
const trocaCapa = clienteFalso(() => ({ data: [{ slug: "fichas" }] }));
checar("troca de capa: sobe, grava e so depois apaga a velha", [await salvarCategoriaDoSite(paraSalvar, false, trocaCapa.client), trocaCapa.pedidos.map((p) => p.acao), trocaCapa.pedidos[2].valor], [{ ok: true }, ["upload", "update", "remove"], ["site/categorias/fichas/velha.jpg"]]);
const recusaCapa = clienteFalso(() => ({ data: [] }));
const recusada = await salvarCategoriaDoSite(paraSalvar, false, recusaCapa.client);
checar("0 linhas (RLS): a capa nova volta atras e a velha fica", [recusada.ok, recusaCapa.pedidos.map((p) => p.acao), JSON.stringify(recusaCapa.pedidos[2].valor) === JSON.stringify([recusaCapa.pedidos[0].valor])], [false, ["upload", "update", "remove"], true]);
const criaCategoria = clienteFalso(() => ({ data: [{ slug: "copos" }] }));
await salvarCategoriaDoSite({ ...paraSalvar, slug: "copos", capaGravada: null, arquivo: null }, true, criaCategoria.client);
checar("nova nasce oculta, no fim e sem capa", criaCategoria.pedidos.map((p) => p.valor), [{ slug: "copos", ordem: 7, visivel: false, nome: "Fichas", frase: "f", capa: null, capa_foco_x: 50, capa_foco_y: 50, capa_zoom: 1 }]);
const retira = clienteFalso(() => ({ data: [{ slug: "fichas" }] }));
await salvarCategoriaDoSite({ ...paraSalvar, arquivo: null, retirarCapa: true }, false, retira.client);
checar("usar foto do produto: capa vazia e arquivo apagado", [(retira.pedidos[0].valor as { capa: unknown }).capa, retira.pedidos.map((p) => p.acao)], [null, ["update", "remove"]]);
checar("slug de categoria repetido", await salvarCategoriaDoSite({ ...paraSalvar, arquivo: null }, true, clienteFalso(() => ({ error: { message: "dup", code: "23505" } })).client), { ok: false, mensagem: "Este endereço (slug) já é de outra categoria." });
const ordemGravada = clienteFalso(() => ({ data: [{ slug: "x" }] }));
await salvarOrdemDasCategorias([{ slug: "b", ordem: 2 }, { slug: "a", ordem: 1 }, { slug: "c", ordem: 3 }], ordemGravada.client);
checar("ordem: duas gravacoes", ordemGravada.pedidos.length, 2);
checar("ocultar recusado nao e sucesso", (await mudarVisibilidadeDaCategoria("fichas", false, clienteFalso(() => ({ data: [] })).client)).ok, false);

// Variaveis do site
checar("acrescimo", ["", "0", "1,2", "R$ 0,65", "1.234,5", "-1", "abc", "0,00005"].map(lerAcrescimo), [0, 0, 1.2, 0.65, 1234.5, null, null, 0.0001]);
const valorDe = (id: string, nome: string, acrescimo = "0", foto: string | null = null, arquivo: File | null = null) => ({ id, nome, acrescimo, foto, arquivo });
const mosquete = { id: "m", nome: " Mosquete ", valores: [valorDe("p", "Plástico"), valorDe("t", "Metal", "0,60")] };
checar("variaveis validas", errosDasVariaveis({ tem: true, lista: [mosquete] }), []);
checar("nao: nada a conferir", errosDasVariaveis({ tem: false, lista: [novaVariavel()] }), []);
checar("sim sem variavel", errosDasVariaveis({ tem: true, lista: [] }).length, 1);
checar("nome, valor e acrescimo invalidos", errosDasVariaveis({ tem: true, lista: [{ id: "a", nome: "", valores: [valorDe("1", "", "x")] }, { id: "b", nome: "B", valores: [] }] }).length, 4);
checar("nomes repetidos", errosDasVariaveis({ tem: true, lista: [{ ...mosquete, valores: [valorDe("1", "Metal"), valorDe("2", "metal ")] }, { ...mosquete, nome: "mosquete" }] }).length, 2);
checar("foto da variavel na pasta certa", caminhoDaFotoDaVariavel(3011, "9c1e-a", "image/png", 7), "produtos/3011/site/variaveis/9c1e-a-7.png");

const vazias = { tem: false, lista: [] };
const salvaVar = clienteFalso(() => ({}));
const salvas = await salvarVariaveisDoSite(3011, { tem: true, lista: [mosquete] }, vazias, salvaVar.client);
checar("grava tudo numa chamada", salvaVar.pedidos, [{ tabela: "site_salvar_variaveis", acao: "rpc", valor: { p_id_produto: 3011, p_tem_variaveis: true, p_variaveis: [{ id: "m", nome: "Mosquete", valores: [{ id: "p", nome: "Plástico", acrescimo: 0, foto: null }, { id: "t", nome: "Metal", acrescimo: 0.6, foto: null }] }] } }]);
checar("devolve o que ficou", salvas.ok && salvas.gravadas.lista[0].valores[1].acrescimo, "0,60");
const marcaNao = clienteFalso(() => ({}));
const nao = await salvarVariaveisDoSite(3011, { tem: false, lista: [novaVariavel()] }, { tem: true, lista: [mosquete] }, marcaNao.client);
checar("nao: so muda o sim/nao e guarda a lista", [marcaNao.pedidos[0].valor, nao.ok && nao.gravadas], [{ p_id_produto: 3011, p_tem_variaveis: false, p_variaveis: null }, { tem: false, lista: [mosquete] }]);
const velha = "produtos/3011/site/variaveis/velha.jpg";
const comVelha = { tem: true, lista: [{ ...mosquete, valores: [valorDe("p", "Plástico", "0", velha)] }] };
const comNova = { tem: true, lista: [{ ...mosquete, valores: [valorDe("p", "Plástico", "0", velha, imagem)] }] };
const trocaFoto = clienteFalso(() => ({}));
await salvarVariaveisDoSite(3011, comNova, comVelha, trocaFoto.client);
checar("foto: sobe, grava e so depois apaga a velha", [trocaFoto.pedidos.map((p) => p.acao), trocaFoto.pedidos[2].valor], [["upload", "rpc", "remove"], [velha]]);
const recusaVar = clienteFalso((p) => (p.acao === "rpc" ? { error: { message: "recusado" } } : {}));
const negada = await salvarVariaveisDoSite(3011, comNova, comVelha, recusaVar.client);
checar("recusa: a foto nova volta atras e a velha fica", [negada, recusaVar.pedidos.map((p) => p.acao), JSON.stringify(recusaVar.pedidos[2].valor) === JSON.stringify([recusaVar.pedidos[0].valor])], [{ ok: false, mensagem: "recusado" }, ["upload", "rpc", "remove"], true]);
checar("leitura das variaveis na ordem", await carregarVariaveisDoSite(3011, clienteFalso((p) => (p.tabela === "site_produtos" ? { data: { tem_variaveis: true } } : { data: [
  { id: "2", nome: "B", ordem: 2, created_at: "a", site_produtos_variaveis_valores: null },
  { id: "1", nome: "A", ordem: 1, created_at: "a", site_produtos_variaveis_valores: [{ id: "y", nome: "Y", acrescimo: "1.2000", foto: velha, ordem: 2, created_at: "a" }, { id: "x", nome: "X", acrescimo: 0, foto: null, ordem: 1, created_at: "a" }] }
] })).client), { tem: true, lista: [{ id: "1", nome: "A", valores: [valorDe("x", "X", "0,00"), valorDe("y", "Y", "1,20", velha)] }, { id: "2", nome: "B", valores: [] }] });
let lancouVar = false;
try { await carregarVariaveisDoSite(3011, clienteFalso((p) => (p.tabela === "site_produtos" ? { data: null } : { error: { message: "x" } })).client); } catch { lancouVar = true; }
checar("leitura das variaveis com erro lanca", lancouVar, true);

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log("\ntodos ok");
