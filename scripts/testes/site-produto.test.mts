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
  listarCoresDoFormato,
  salvarSiteDoProduto
} from "../../src/features/produtos/services/produto-site.service.ts";
import { caminhoDaCapa, capaSugerida, errosDaCategoria, limparNome, nomeDaCategoria, nomeRepetido, ordensAlteradas } from "../../src/features/produtos/lib/site-categoria.ts";
import { alternarOpcao, aplicarRegras, marcarOpcao, caminhoDaFotoDaVariavel, errosDasVariaveis, moverOpcao, regrasMudadas } from "../../src/features/produtos/lib/site-variaveis.ts";
import { errosDaFicha, fichaEditada, fichaPreenchida, fichaVazia, linhasDoBanco, padraoDaFicha } from "../../src/features/produtos/lib/site-ficha.ts";
import { carregarVariaveisDoSite, salvarRegrasDosGrupos, salvarVariaveisDoSite } from "../../src/features/produtos/services/site-variaveis.service.ts";
import {
  carregarCategoriasDoSite,
  excluirCategoria,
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
const validos = { ...dadosDoSiteVazios(), slug: "produto-teste" };
checar("dados validos", errosDosDadosDoSite(validos), []);
checar("vazio: slug", errosDosDadosDoSite(dadosDoSiteVazios()).length, 1);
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
      for (const m of ["select", "eq", "neq", "in", "order", "not", "single", "maybeSingle"]) q[m] = () => q;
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
const foto = { id: "f1", caminho: "produtos/401/site/a.jpg", focoX: 10, focoY: 20, zoom: 1.5, textoAlternativo: " ", idOpcao: null };

const leitura = await carregarSiteDoProduto(401, clienteFalso(() => ({ data: null })).client);
checar("sem linha: ainda nao cadastrado", leitura, { dados: null, fotos: [], relacionados: [] });
let lancou = false;
try { await carregarSiteDoProduto(401, clienteFalso((p) => (p.tabela === "site_produtos_fotos" ? { error: { message: "x" } } : { data: null })).client); } catch { lancou = true; }
checar("leitura com erro lanca", lancou, true);

const grava = clienteFalso(() => linhas);
checar("salva tudo", await salvarSiteDoProduto(401, { dados: validos, fotos: [foto], relacionados: [402, 301] }, grava.client), { ok: true });
checar("so grava nas tabelas do site", [...new Set(grava.pedidos.map((p) => p.tabela))], ["site_produtos", "site_produtos_fotos", "site_produtos_relacionados"]);
checar("a aba Site nao grava categoria", Object.keys(grava.pedidos[0].valor as object).some((c) => c.startsWith("categoria")), false);
checar("foto com ordem e enquadramento", grava.pedidos[1].valor, { ordem: 0, foco_x: 10, foco_y: 20, zoom: 1.5, texto_alternativo: null, id_tipo_variacao: null });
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
const noAr = { categoria: "Tickets", destaque: false, ordem: 0, noAr: true };
const produtosDaCategoria = [
  { ...noAr, idProduto: 1, fotos: [capaDe("a")] },
  { ...noAr, idProduto: 2, destaque: true, noAr: false, fotos: [capaDe("b")] },
  { ...noAr, idProduto: 3, destaque: true, ordem: 2, fotos: [capaDe("c")] },
  { ...noAr, idProduto: 4, destaque: true, ordem: 1, fotos: [] },
  { ...noAr, idProduto: 5, destaque: true, ordem: 2, fotos: [capaDe("e")] }
];
checar("capa sugerida: primeiro destaque no ar com foto", capaSugerida("Tickets", produtosDaCategoria)?.caminho, "c");
checar("capa sugerida: sem destaque, o primeiro produto", [capaSugerida("Tickets", produtosDaCategoria.slice(0, 2))?.caminho, capaSugerida("outra", produtosDaCategoria)], ["a", null]);
checar("categoria: erros", [errosDaCategoria({ slug: "copos", nome: "Copos", frase: "Frase" }), errosDaCategoria({ slug: "Á", nome: " ", frase: "" }).length], [[], 3]);
checar("so grava a ordem de quem mudou", ordensAlteradas([{ slug: "a", ordem: 1 }, { slug: "c", ordem: 3 }, { slug: "b", ordem: 2 }]), [{ slug: "c", ordem: 2 }, { slug: "b", ordem: 3 }]);
checar("capa so na pasta da categoria", caminhoDaCapa("fichas", "../../Cápa.PNG", 7), "site/categorias/fichas/7-capa.png");

const linhaCategoria = { slug: "fichas", nome: "Tickets", frase: "f", ordem: 1, visivel: true, capa: null, capa_foco_x: "50.00", capa_foco_y: "50.00", capa_zoom: "1.00" };
const lidasCategorias = await carregarCategoriasDoSite(clienteFalso((p) => (p.tabela === "site_categorias" ? { data: [linhaCategoria, { ...linhaCategoria, slug: "oculta", visivel: false }] } : p.tabela === "produtos" ? { data: [{ categoria: "Tickets" }, { categoria: "Tickets" }, { categoria: "Outra" }] } : { data: [
  { id_produto: 501, destaque: true, ordem: 0, visivel_site: true, produtos: { ativo: true, categoria: "Tickets" }, site_produtos_fotos: [
    { id: "2", caminho: "segunda", ordem: 1, created_at: "a", foco_x: 1, foco_y: 2, zoom: 1 }, { id: "1", caminho: "primeira", ordem: 0, created_at: "b", foco_x: "10", foco_y: 2, zoom: 1 }] }
] })).client);
checar("leitura das categorias", lidasCategorias.slice(0, 1), [{ slug: "fichas", nome: "Tickets", frase: "f", ordem: 1, visivel: true, capa: null, capaSugerida: { caminho: "primeira", focoX: 10, focoY: 2, zoom: 1 }, noVibe: 2, noSite: 1 }]);
checar("oculta: conta no Vibe e zero no site", [lidasCategorias[1].noVibe, lidasCategorias[1].noSite], [2, 0]);
for (const tabela of ["site_categorias", "produtos"]) {
  let lancouLista = false;
  try { await carregarCategoriasDoSite(clienteFalso((p) => (p.tabela === tabela ? { error: { message: "x" } } : { data: [] })).client); } catch { lancouLista = true; }
  checar(`leitura das categorias com erro lanca: ${tabela}`, lancouLista, true);
}
const lista = [{ slug: "pulseiras", nome: "Pulseiras" }, { slug: "acessorios", nome: "Acessórios" }];
checar("nome repetido: maiuscula, acento e espaco", ["pulseiras ", " PULSEIRAS", "acessorios", "Pulseira"].map((n) => nomeRepetido(n, null, lista)?.slug ?? null), ["pulseiras", "pulseiras", "acessorios", null]);
checar("a propria categoria nao e repetida", nomeRepetido("PULSEIRAS", "pulseiras", lista), undefined);
checar("nome sem espaco sobrando", limparNome("  Copos   e  Canecas "), "Copos e Canecas");
checar("regra pelo slug segue o nome novo; sem lista usa a reserva", [nomeDaCategoria("pulseiras", [{ slug: "pulseiras", nome: "Fitas" }], "Pulseiras"), nomeDaCategoria("pulseiras", [], "Pulseiras")], ["Fitas", "Pulseiras"]);
const apaga = clienteFalso(() => ({ data: [{ slug: "copos" }] }));
checar("exclui a categoria e so depois a capa", [await excluirCategoria({ slug: "copos", capa: capaDe("site/categorias/copos/a.jpg") }, apaga.client), apaga.pedidos.map((p) => p.acao)], [{ ok: true }, ["delete", "remove"]]);
const apagaRecusa = clienteFalso(() => ({ data: [] }));
checar("exclusao recusada: nao apaga a capa", [(await excluirCategoria({ slug: "copos", capa: capaDe("x") }, apagaRecusa.client)).ok, apagaRecusa.pedidos.map((p) => p.acao)], [false, ["delete"]]);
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
checar("nome de categoria repetido", await salvarCategoriaDoSite({ ...paraSalvar, arquivo: null }, false, clienteFalso(() => ({ error: { message: "duplicate key value violates unique constraint \"site_categorias_nome_unico\"", code: "23505" } })).client), { ok: false, mensagem: "Este nome já é de outra categoria." });
checar("slug de categoria repetido", await salvarCategoriaDoSite({ ...paraSalvar, arquivo: null }, true, clienteFalso(() => ({ error: { message: "dup", code: "23505" } })).client), { ok: false, mensagem: "Este endereço (slug) já é de outra categoria." });
const ordemGravada = clienteFalso(() => ({ data: [{ slug: "x" }] }));
await salvarOrdemDasCategorias([{ slug: "b", ordem: 2 }, { slug: "a", ordem: 1 }, { slug: "c", ordem: 3 }], ordemGravada.client);
checar("ordem: duas gravacoes", ordemGravada.pedidos.length, 2);
checar("ocultar recusado nao e sucesso", (await mudarVisibilidadeDaCategoria("fichas", false, clienteFalso(() => ({ data: [] })).client)).ok, false);

// Variaveis do site
const no = (idOpcao: number, foto: string | null = null, arquivo: File | null = null) => ({ idOpcao, foto, arquivo });
const op = (id: number, extra = 0) => ({ id, nome: String(id), extra, pesoG: 0 });
const acab = { idVariacao: 20, nome: "Acabamento", obrigatorio: true, multiplo: false, opcoes: [op(63, 1.2), op(65, 0.6)] };
const acess = { idVariacao: 19, nome: "Acessórios", obrigatorio: false, multiplo: true, opcoes: [op(56)] };
checar("variaveis validas", errosDasVariaveis({ tem: true, lista: [no(63)] }, [acess, acab]), []);
checar("nao: nada a conferir", errosDasVariaveis({ tem: false, lista: [] }, [acab]), []);
checar("sim sem opcao", errosDasVariaveis({ tem: true, lista: [] }, [acab]).length, 1);
checar("so opcao fora do orcamento", errosDasVariaveis({ tem: true, lista: [no(999)] }, [acess]).length, 1);
checar("grupo obrigatorio sem opcao", errosDasVariaveis({ tem: true, lista: [no(56)] }, [acess, acab]), ["Acabamento é obrigatório: marque ao menos uma opção para o site."]);
checar("marcar e desmarcar", [alternarOpcao([no(63)], 65).map((x) => x.idOpcao), alternarOpcao([no(63), no(65)], 63).map((x) => x.idOpcao)], [[63, 65], [65]]);
checar("escolha unica troca a marcada", marcarOpcao([no(56), no(63)], acab, 65).map((x) => x.idOpcao), [56, 65]);
checar("escolha unica: desmarcar tira", marcarOpcao([no(63)], acab, 63), []);
checar("multipla soma", marcarOpcao([no(56)], { ...acess, opcoes: [op(56), op(57)] }, 57).map((x) => x.idOpcao), [56, 57]);
checar("escolha unica com duas marcadas", errosDasVariaveis({ tem: true, lista: [no(63), no(65)] }, [acab]), ["Acabamento é de escolha única: deixe só uma opção marcada."]);
checar("ordem so dentro do grupo", [moverOpcao([no(63), no(56), no(65)], acab, 65, -1), moverOpcao([no(63), no(65)], acab, 63, -1)].map((l) => l.map((x) => x.idOpcao)), [[65, 56, 63], [63, 65]]);
checar("foto da variavel na pasta certa", caminhoDaFotoDaVariavel(3011, 63, "image/png", 7), "produtos/3011/site/variaveis/63-7.png");

const vazias = { tem: false, lista: [] };
const marcou = (p: { tabela: string }) => (p.tabela === "site_produtos" ? { data: [{ id_produto: 3011 }] } : {});
const salvaVar = clienteFalso(marcou);
const salvas = await salvarVariaveisDoSite(3011, { tem: true, lista: [no(65), no(63)] }, { tem: true, lista: [no(56), no(63)] }, salvaVar.client);
checar("grava so a referencia, a foto e a ordem; desmarcada sai; depois o Sim", salvaVar.pedidos.map((p) => [p.tabela, p.acao, p.valor ?? null]), [
  ["site_produtos_variaveis", "upsert", [{ id_produto: 3011, id_tipo_variacao: 65, foto: null, ordem: 1 }, { id_produto: 3011, id_tipo_variacao: 63, foto: null, ordem: 2 }]],
  ["site_produtos_variaveis", "delete", null],
  ["site_produtos", "update", { tem_variaveis: true }]
]);
checar("devolve o que ficou", salvas, { ok: true, gravadas: { tem: true, lista: [no(65), no(63)] } });
const marcaNao = clienteFalso(marcou);
const nao = await salvarVariaveisDoSite(3011, { tem: false, lista: [] }, { tem: true, lista: [no(63)] }, marcaNao.client);
checar("nao: so muda o sim/nao e guarda a lista", [marcaNao.pedidos.map((p) => [p.tabela, p.valor]), nao.ok && nao.gravadas], [[["site_produtos", { tem_variaveis: false }]], { tem: false, lista: [no(63)] }]);
checar("sem confirmacao do banco nao e ok", (await salvarVariaveisDoSite(3011, vazias, vazias, clienteFalso(() => ({ data: [] })).client)).ok, false);
const velha = "produtos/3011/site/variaveis/velha.jpg";
const comVelha = { tem: true, lista: [no(63, velha)] };
const comNova = { tem: true, lista: [no(63, velha, imagem)] };
const trocaFoto = clienteFalso(marcou);
await salvarVariaveisDoSite(3011, comNova, comVelha, trocaFoto.client);
checar("foto: sobe, grava e so depois apaga a velha", [trocaFoto.pedidos.map((p) => p.acao), trocaFoto.pedidos[3].valor], [["upload", "upsert", "update", "remove"], [velha]]);
const recusaVar = clienteFalso((p) => (p.acao === "upsert" ? { error: { message: "recusado" } } : {}));
const negada = await salvarVariaveisDoSite(3011, comNova, comVelha, recusaVar.client);
checar("recusa: a foto nova volta atras e a velha fica", [negada, recusaVar.pedidos.map((p) => p.acao), JSON.stringify(recusaVar.pedidos[2].valor) === JSON.stringify([recusaVar.pedidos[0].valor])], [{ ok: false, mensagem: "recusado" }, ["upload", "upsert", "remove"], true]);
const gruposDoBanco = [
  { id_variacao: 20, nome: " ", is_obrigatorio: true, is_multiplo: null, variacoes: { nome: "Acabamento", tipos_variacoes: [{ id: 72, variacao: "X", v_extra: 1, peso: 1, is_ativo: false }, { id: 65, variacao: "P", v_extra: 0.6, peso: "2.6", is_ativo: null }, { id: 63, variacao: " M ", v_extra: 1.2, peso: null, is_ativo: true }] } }
];
checar("leitura: opcao inativa nao e oferecida e, marcada, fica guardada", await carregarVariaveisDoSite(3011, clienteFalso((p) => ({ data: p.tabela === "site_produtos" ? { tem_variaveis: true } : p.tabela === "site_produtos_variaveis" ? [{ id_tipo_variacao: 72, foto: velha }] : gruposDoBanco })).client), { variaveis: { tem: true, lista: [no(72, velha)] }, grupos: [{ idVariacao: 20, nome: "Acabamento", obrigatorio: true, multiplo: false, opcoes: [{ id: 63, nome: "M", extra: 1.2, pesoG: 0 }, { id: 65, nome: "P", extra: 0.6, pesoG: 2.6 }] }] });
for (const tabela of ["site_produtos", "site_produtos_variaveis", "produto_variacoes"]) {
  let lancouVar = false;
  try { await carregarVariaveisDoSite(3011, clienteFalso((p) => (p.tabela === tabela ? { error: { message: "x" } } : { data: null })).client); } catch { lancouVar = true; }
  checar(`leitura das variaveis com erro lanca: ${tabela}`, lancouVar, true);
}

// Obrigatorio e Multipla escolha (valem tambem para o orcamento)
const regraDe = (id_variacao: number, is_obrigatorio: boolean, is_multiplo: boolean) => ({ id_variacao, is_obrigatorio, is_multiplo });
checar("so as regras que mudaram", regrasMudadas([{ ...acab, obrigatorio: !acab.obrigatorio }, acess], [acab, acess]), [regraDe(acab.idVariacao, !acab.obrigatorio, acab.multiplo)]);
checar("grupo novo nao conta como mudanca", regrasMudadas([acab], []), []);
checar("aplicar so muda as duas marcas", aplicarRegras([{ ...regraDe(1, false, true), x: 1 }, { ...regraDe(2, false, false), x: 2 }], [regraDe(1, true, false), regraDe(9, true, true)]), [{ ...regraDe(1, true, false), x: 1 }, { ...regraDe(2, false, false), x: 2 }]);
let noBanco = [regraDe(10, false, true), regraDe(11, false, true), regraDe(16, false, true)];
const enviados: unknown[] = [];
const gravaRegras = async (_id: number, v: ReturnType<typeof regraDe>[]) => { enviados.push(v); noBanco = v; return { success: true, message: "" }; };
const bancoRegras = clienteFalso(() => ({ data: noBanco })).client;
checar("regra: todos os vinculos vao juntos", [await salvarRegrasDosGrupos(3004, [regraDe(11, true, false)], bancoRegras, gravaRegras), enviados], [{ ok: true }, [[regraDe(10, false, true), regraDe(11, true, false), regraDe(16, false, true)]]]);
checar("regra: sem mudanca nao grava", [await salvarRegrasDosGrupos(3004, [], bancoRegras, gravaRegras), enviados.length], [{ ok: true }, 1]);
checar("regra: grupo tirado do produto para", [(await salvarRegrasDosGrupos(3004, [regraDe(99, true, false)], bancoRegras, gravaRegras)).ok, enviados.length], [false, 1]);
checar("regra: leitura com erro nao grava", [(await salvarRegrasDosGrupos(3004, [regraDe(11, false, false)], clienteFalso(() => ({ error: { message: "x" } })).client, gravaRegras)).ok, enviados.length], [false, 1]);
checar("regra: banco que nao confirma nao e ok", (await salvarRegrasDosGrupos(3004, [regraDe(11, false, false)], bancoRegras, async () => ({ success: true, message: "" }))).ok, false);

// Modelo/cor
checar("modelo/cor vai no salvar", (grava.pedidos[0].valor as { tem_modelo_cor: boolean }).tem_modelo_cor, false);
const coresLidas = await listarCoresDoFormato(101, clienteFalso((p) => ({ data: p.tabela === "produtos" ? { id_formato: 7 } : p.tabela === "producao_formatos" ? { id: "f" } : [{ id: "a", name: " Branca ", cor_referencia: "#FFF" }, { id: "b", name: " ", cor_referencia: null }] })).client);
checar("cores do formato, sem nome vazio", coresLidas, [{ id: "a", nome: "Branca", cor: "#FFF" }]);
checar("produto sem formato nao tem cor", await listarCoresDoFormato(1, clienteFalso(() => ({ data: { id_formato: null } })).client), []);

// Ficha tecnica
const padraoFicha = padraoDaFicha({ medida: "120 × 3 cm", prazo: "3 dias úteis", quantidadeMinima: 8 });
const telaFicha = fichaPreenchida(fichaVazia(), padraoFicha);
checar("ficha ja carregada", telaFicha, { medida: "120 × 3 cm", material: "", producao: "3 dias úteis", unidadeVenda: "unidade", quantidadeMinima: "8", linhas: [] });
checar("sem editar, nada se guarda", fichaEditada(telaFicha, padraoFicha), fichaVazia());
checar("sem prazo e sem minima", [padraoDaFicha({ medida: null, prazo: " ", quantidadeMinima: null })].map((p) => [p.medida, p.producao, p.quantidadeMinima]), [["", "Confirmada no fechamento do pedido", "1"]]);
checar("so o editado se guarda", fichaEditada({ ...telaFicha, medida: " 1,2 m ", quantidadeMinima: "20", producao: "" }, padraoFicha), { ...fichaVazia(), medida: "1,2 m", quantidadeMinima: "20" });
checar("cadastro subiu: vale a maior", fichaPreenchida({ ...fichaVazia(), quantidadeMinima: "5" }, padraoFicha).quantidadeMinima, "8");
checar("minima menor que a do cadastro", errosDaFicha({ ...telaFicha, quantidadeMinima: "7" }, padraoFicha), ["A quantidade mínima do site não pode ser menor que a do cadastro (8)."]);
checar("minima igual, maior ou vazia", ["8", "9", ""].map((q) => errosDaFicha({ ...telaFicha, quantidadeMinima: q }, padraoFicha).length), [0, 0, 0]);
checar("minima invalida", ["0", "1,5", "-3", "abc"].map((q) => errosDaFicha({ ...telaFicha, quantidadeMinima: q }, padraoFicha).length), [1, 1, 1, 1]);
const comLinhas = (...linhas: [string, string][]) => errosDaFicha({ ...telaFicha, linhas: linhas.map(([nome, valor]) => ({ nome, valor })) }, padraoFicha).length;
checar("linhas livres", [comLinhas(["Impressão", "frente e verso"]), comLinhas(["Impressão", " "]), comLinhas(["A", "1"], ["a ", "2"]), comLinhas(["producao", "x"])], [0, 1, 1, 1]);
checar("linhas do banco", [linhasDoBanco([{ nome: "A", valor: "1" }, 7, null, { nome: "B" }]), linhasDoBanco({})], [[{ nome: "A", valor: "1" }], []]);
const { material: matGravado, unidade_venda, ficha_medida, quantidade_minima_site, ficha_linhas } = grava.pedidos[0].valor as Record<string, unknown>;
checar("ficha vazia grava nulo", [matGravado, unidade_venda, ficha_medida, quantidade_minima_site, ficha_linhas], [null, "unidade", null, null, []]);

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log("\ntodos ok");
