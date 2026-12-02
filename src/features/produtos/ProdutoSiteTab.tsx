"use client";

/**
 * Aba "Site" do cadastro do produto (30/11/2026): o que o site de vendas mostra.
 * Tem salvar proprio; nao grava nada em `produtos`. Das variacoes do produto, muda so
 * Obrigatorio e Multipla escolha, que valem tambem para o orcamento.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import { useAppToast } from "@/components/common/AppToast";
import { ConfirmarAcaoModal } from "@/features/expedicao/components/ConfirmarAcaoModal";
import { ProdutoSiteFicha } from "@/features/produtos/components/ProdutoSiteFicha";
import { ProdutoSiteFotos } from "@/features/produtos/components/ProdutoSiteFotos";
import { ProdutoSiteVariaveis } from "@/features/produtos/components/ProdutoSiteVariaveis";
import { parseDecimalInput } from "@/features/produtos/mappers";
import {
  carregarPadraoDaFicha,
  carregarSiteDoProduto,
  enviarFotoDoSite,
  excluirFotoDoSite,
  listarCoresDoFormato,
  listarProdutosParaRelacionar,
  salvarSiteDoProduto,
  type CorDoFormato,
  type ProdutoParaRelacionar
} from "@/features/produtos/services/produto-site.service";
import { listarCategoriasDoSite, type OpcaoDeCategoria } from "@/features/produtos/services/site-categorias.service";
import { errosDaFicha, fichaEditada, fichaPreenchida, padraoDaFicha, type FichaPadrao } from "@/features/produtos/lib/site-ficha";
import {
  dadosDoSiteVazios,
  errosDosDadosDoSite,
  gerarSlug,
  moverItem,
  precoNoSite,
  type DadosDoSite,
  type FotoDoSite
} from "@/features/produtos/lib/site-produto";
import { errosDasVariaveis, regrasMudadas, semVariaveis, type GrupoDoVibe, type RegraDoGrupo, type VariaveisDoSite } from "@/features/produtos/lib/site-variaveis";
import { carregarVariaveisDoSite, salvarRegrasDosGrupos, salvarVariaveisDoSite } from "@/features/produtos/services/site-variaveis.service";
import type { Produto } from "@/features/produtos/types";

const campo =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#0f9f9a] focus:ring-4 focus:ring-[#dff8f6]";

const dinheiro = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 4 });

const semAcento = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function ProdutoSiteTab({ produto, onRegrasSalvas }: { produto: Produto; onRegrasSalvas?: (regras: RegraDoGrupo[]) => void }) {
  const { showToast } = useAppToast();
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [existe, setExiste] = useState(false);
  const [dados, setDados] = useState<DadosDoSite>(dadosDoSiteVazios);
  const [padrao, setPadrao] = useState<FichaPadrao>(() => padraoDaFicha({ medida: null, prazo: null, quantidadeMinima: null }));
  const [precoTexto, setPrecoTexto] = useState("");
  const [ordemTexto, setOrdemTexto] = useState("0");
  const [slugTocado, setSlugTocado] = useState(false);
  const [fotos, setFotos] = useState<FotoDoSite[]>([]);
  const [relacionados, setRelacionados] = useState<number[]>([]);
  const [catalogo, setCatalogo] = useState<ProdutoParaRelacionar[]>([]);
  const [variaveis, setVariaveis] = useState<VariaveisDoSite>(semVariaveis);
  /** O que esta no banco: diz que fotos apagar depois de salvar. */
  const [variaveisGravadas, setVariaveisGravadas] = useState<VariaveisDoSite>(semVariaveis);
  const [grupos, setGrupos] = useState<GrupoDoVibe[]>([]);
  const [gruposGravados, setGruposGravados] = useState<GrupoDoVibe[]>([]);
  const [cores, setCores] = useState<CorDoFormato[]>([]);
  const [categorias, setCategorias] = useState<OpcaoDeCategoria[]>([]);
  const [busca, setBusca] = useState("");
  const [pendente, setPendente] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const [fotoParaExcluir, setFotoParaExcluir] = useState<FotoDoSite | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const idProduto = produto.id_produto;
  const nomeReal = produto.nomeReal;
  const categoria = categorias.find((item) => item.nome === produto.categoria);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      try {
        const [site, produtos, categoriasLidas, variaveisLidas, coresLidas, padraoLido] = await Promise.all([
          carregarSiteDoProduto(idProduto),
          listarProdutosParaRelacionar(),
          listarCategoriasDoSite(),
          carregarVariaveisDoSite(idProduto),
          listarCoresDoFormato(idProduto),
          carregarPadraoDaFicha(idProduto)
        ]);
        if (!ativo) return;
        const lidos = site.dados ?? { ...dadosDoSiteVazios(), slug: gerarSlug(nomeReal) };
        setExiste(Boolean(site.dados));
        setSlugTocado(Boolean(site.dados));
        setDados({ ...lidos, ficha: fichaPreenchida(lidos.ficha, padraoLido) });
        setPadrao(padraoLido);
        setPrecoTexto(lidos.precoSite === null ? "" : String(lidos.precoSite).replace(".", ","));
        setOrdemTexto(String(lidos.ordem));
        setFotos(site.fotos);
        setRelacionados(site.relacionados);
        setCatalogo(produtos.filter((item) => item.idProduto !== idProduto));
        setCategorias(categoriasLidas);
        setVariaveis(variaveisLidas.variaveis);
        setVariaveisGravadas(variaveisLidas.variaveis);
        setGrupos(variaveisLidas.grupos);
        setGruposGravados(variaveisLidas.grupos);
        setCores(coresLidas);
        setErroCarga(null);
      } catch (erro) {
        if (ativo) setErroCarga(erro instanceof Error ? erro.message : "Não foi possível ler os dados do site.");
      } finally {
        if (ativo) setCarregando(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, [idProduto, nomeReal, tentativa]);

  function mudar(mudanca: Partial<DadosDoSite>) {
    setDados((atual) => ({ ...atual, ...mudanca }));
    setPendente(true);
    setErros([]);
  }

  const encontrados = useMemo(() => {
    const termo = semAcento(busca.trim());
    if (!termo) return [];
    return catalogo
      .filter((item) => !relacionados.includes(item.idProduto) && semAcento(`${item.idProduto} ${item.nome}`).includes(termo))
      .slice(0, 8);
  }, [busca, catalogo, relacionados]);

  const precoDigitado = precoTexto.trim() ? parseDecimalInput(precoTexto) : null;
  const preco = precoNoSite(precoDigitado, produto.valorUnt);
  const minimo = Number(dados.ficha.quantidadeMinima) || Number(padrao.quantidadeMinima);

  async function salvar() {
    const precoInvalido = Boolean(precoTexto.trim()) && precoDigitado === null;
    const ordem = ordemTexto.trim() ? Number(ordemTexto) : 0;
    const paraGravar: DadosDoSite = { ...dados, precoSite: precoDigitado, ordem, ficha: fichaEditada(dados.ficha, padrao) };
    const encontradosErros = [
      ...errosDosDadosDoSite(paraGravar),
      ...errosDaFicha(dados.ficha, padrao),
      ...errosDasVariaveis(variaveis, grupos),
      ...(precoInvalido ? ["O preço do site não é um número válido."] : [])
    ];
    setErros(encontradosErros);
    if (encontradosErros.length) {
      showToast({ type: "error", title: "Não foi possível salvar o site", description: encontradosErros[0] });
      return;
    }

    setSalvando(true);
    const resultado = await salvarSiteDoProduto(idProduto, { dados: paraGravar, fotos, relacionados });
    if (!resultado.ok) {
      setSalvando(false);
      setErros([resultado.mensagem]);
      showToast({ type: "error", title: "Não foi possível salvar o site", description: resultado.mensagem });
      return;
    }
    setDados({ ...paraGravar, ficha: fichaPreenchida(paraGravar.ficha, padrao) });
    setExiste(true);
    setSlugTocado(true);

    // Com "Não" as regras nao aparecem na tela e voltam ao que esta gravado.
    const regras = variaveis.tem ? regrasMudadas(grupos, gruposGravados) : [];
    const resultadoRegras = await salvarRegrasDosGrupos(idProduto, regras);
    if (!resultadoRegras.ok) {
      setSalvando(false);
      const mensagem = `Os dados foram salvos, mas Obrigatório e Múltipla escolha não: ${resultadoRegras.mensagem}`;
      setErros([mensagem]);
      showToast({ type: "error", title: "Regras dos grupos não salvas", description: mensagem });
      return;
    }
    if (variaveis.tem) setGruposGravados(grupos);
    else setGrupos(gruposGravados);
    if (regras.length) onRegrasSalvas?.(regras);

    const resultadoVariaveis = await salvarVariaveisDoSite(idProduto, variaveis, variaveisGravadas);
    setSalvando(false);
    if (!resultadoVariaveis.ok) {
      const mensagem = `Os dados foram salvos, mas os acessórios não: ${resultadoVariaveis.mensagem}`;
      setErros([mensagem]);
      showToast({ type: "error", title: "Acessórios não salvos", description: mensagem });
      return;
    }
    setVariaveis(resultadoVariaveis.gravadas);
    setVariaveisGravadas(resultadoVariaveis.gravadas);
    setPendente(false);
    showToast({
      type: resultadoVariaveis.aviso ? "warning" : "success",
      title: "Site salvo",
      description: resultadoVariaveis.aviso ?? (paraGravar.visivel ? "O produto está visível no site." : "O produto está oculto no site.")
    });
  }

  async function enviar(arquivos: File[]) {
    setEnviando(true);
    let lista = fotos;
    for (const arquivo of arquivos) {
      const resultado = await enviarFotoDoSite(idProduto, arquivo, lista.length);
      if (!resultado.ok) {
        showToast({ type: "error", title: "Foto não enviada", description: resultado.mensagem });
        continue;
      }
      lista = [...lista, resultado.foto];
      const nova = resultado.foto;
      setFotos((atual) => [...atual, nova]);
    }
    setEnviando(false);
  }

  async function confirmarExclusao() {
    if (!fotoParaExcluir || excluindo) return;
    setExcluindo(true);
    const resultado = await excluirFotoDoSite(idProduto, fotoParaExcluir);
    setExcluindo(false);
    if (!resultado.ok) {
      showToast({ type: "error", title: "Foto não excluída", description: resultado.mensagem });
      return;
    }
    const id = fotoParaExcluir.id;
    setFotos((atual) => atual.filter((foto) => foto.id !== id));
    setFotoParaExcluir(null);
    showToast({ type: resultado.aviso ? "warning" : "success", title: "Foto excluída", description: resultado.aviso ?? "A foto saiu do site." });
  }

  if (carregando) {
    return <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white" />;
  }

  if (erroCarga) {
    return (
      <section className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-800">
        <h2 className="text-lg font-semibold">Dados do site não carregados</h2>
        <p className="mt-2 text-sm">{erroCarga}</p>
        <button
          type="button"
          onClick={() => {
            setCarregando(true);
            setTentativa((valor) => valor + 1);
          }}
          className="mt-4 rounded-2xl bg-[#0b2f4a] px-4 py-2.5 text-sm font-semibold text-white"
        >
          Tentar de novo
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6" data-aba-site>
      {erros.length ? (
        <div className="flex gap-3 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-800" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <ul className="space-y-1 text-sm">
            {erros.map((erro) => (
              <li key={erro}>{erro}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {!produto.ativo ? (
        <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5 text-sm text-orange-800">
          Este produto está inativo no cadastro: não aparece no site, mesmo marcado Vibe e site.
        </div>
      ) : null}

      <Secao titulo="O produto no site" descricao="Vale ao salvar.">
        <ol className="space-y-6" data-perguntas-do-site>
          <Pergunta numero={1} texto="Onde o produto aparece?">
            <Escolha
              rotulo="Onde o produto aparece?"
              valor={dados.visivel}
              opcoes={[
                [false, "Só no Vibe"],
                [true, "Vibe e site"]
              ]}
              onChange={(visivel) => mudar({ visivel })}
            />
          </Pergunta>
          <Pergunta numero={2} texto="Tem modelo/cor?" ajuda="Não muda o preço. Com Sim, o site pergunta no carrinho.">
            <Escolha rotulo="Tem modelo/cor?" valor={dados.temModeloCor} onChange={(temModeloCor) => mudar({ temModeloCor })} />
            {dados.temModeloCor ? <CoresDoFormato cores={cores} /> : null}
          </Pergunta>
          <Pergunta
            numero={3}
            texto="Vende com acessórios fixos?"
            ajuda="Sim: as opções marcadas já vêm no produto, somadas ao preço e ao peso. Não: o cliente escolhe entre as variações do Cadastro."
          >
            <Escolha
              rotulo="Vende com acessórios fixos?"
              valor={variaveis.tem}
              onChange={(tem) => {
                setVariaveis({ ...variaveis, tem });
                setPendente(true);
                setErros([]);
              }}
            />
            <ProdutoSiteVariaveis
              variaveis={variaveis}
              grupos={grupos}
              preco={preco}
              formatarPreco={dinheiro}
              onMudar={(novas) => {
                setVariaveis(novas);
                setPendente(true);
                setErros([]);
              }}
              onMudarRegra={(idVariacao, mudanca) => {
                setGrupos((atual) => atual.map((grupo) => (grupo.idVariacao === idVariacao ? { ...grupo, ...mudanca } : grupo)));
                setPendente(true);
                setErros([]);
              }}
              onFotoRecusada={(mensagem) => showToast({ type: "error", title: "Foto não aceita", description: mensagem })}
            />
          </Pergunta>
        </ol>
      </Secao>

      <Secao titulo="Publicação" descricao="Aparece no site só o produto ativo no cadastro, de categoria visível e marcado Vibe e site.">
        <div className="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-start">
          <Alternar rotulo="Destaque" marcado={dados.destaque} onChange={(destaque) => mudar({ destaque })} />
          <Campo rotulo="Categoria">
            <p className={`${campo} bg-slate-50`} data-categoria-do-produto>
              {produto.categoria}
            </p>
            <Ajuda>
              {categoria?.visivel ? "Escolhida na aba Cadastro." : "Esta categoria está oculta: o produto não aparece no site. Escolhida na aba Cadastro."}
            </Ajuda>
          </Campo>
          <Campo rotulo="Ordem">
            <input
              type="number"
              step="1"
              value={ordemTexto}
              onChange={(e) => {
                setOrdemTexto(e.target.value);
                setPendente(true);
              }}
              className={campo}
            />
            <Ajuda>Menor número aparece primeiro.</Ajuda>
          </Campo>
          <div className="md:col-span-2 xl:col-span-3">
            <Campo rotulo="Endereço (slug) *">
              <input
                value={dados.slug}
                onChange={(e) => {
                  setSlugTocado(true);
                  mudar({ slug: e.target.value });
                }}
                className={campo}
              />
              <Ajuda>Final do endereço da página. Só letras minúsculas sem acento, números e hífen. Mudar quebra links já divulgados.</Ajuda>
            </Campo>
          </div>
          <div className="md:col-span-2 xl:col-span-3">
            <Campo rotulo="Preço no site">
              <input
                inputMode="decimal"
                value={precoTexto}
                onChange={(e) => {
                  setPrecoTexto(e.target.value);
                  setPendente(true);
                }}
                placeholder={`Vazio = cadastro (${dinheiro(produto.valorUnt)})`}
                className={campo}
              />
              <Ajuda>
                {`Unitário no site: ${dinheiro(preco)}${precoDigitado === null ? " (do cadastro)" : ""}. Valor fixo: ${dinheiro(produto.valorFixo)}.`}
                {` Pedido mínimo de ${minimo}: ${dinheiro(minimo * preco + produto.valorFixo)}, sem variações.`}
              </Ajuda>
            </Campo>
          </div>
        </div>
      </Secao>

      <Secao titulo="Textos" descricao="Sem título, o site usa o nome do cadastro.">
        <div className="grid gap-4 md:grid-cols-2">
          <Campo rotulo="Título">
            <input
              value={dados.titulo}
              placeholder={nomeReal}
              onChange={(e) => mudar({ titulo: e.target.value, ...(slugTocado ? {} : { slug: gerarSlug(e.target.value || nomeReal) }) })}
              className={campo}
            />
          </Campo>
          <Campo rotulo="Subtítulo">
            <input value={dados.subtitulo} onChange={(e) => mudar({ subtitulo: e.target.value })} className={campo} />
          </Campo>
          <div className="md:col-span-2">
            <Campo rotulo="Descrição curta">
              <input value={dados.descricaoCurta} onChange={(e) => mudar({ descricaoCurta: e.target.value })} className={campo} />
              <Ajuda>Aparece na lista de produtos.</Ajuda>
            </Campo>
          </div>
          <div className="md:col-span-2">
            <Campo rotulo="Descrição">
              <textarea value={dados.descricao} onChange={(e) => mudar({ descricao: e.target.value })} className={`${campo} min-h-32 resize-y`} />
            </Campo>
          </div>
        </div>
      </Secao>

      <Secao titulo="Ficha técnica" descricao="Vale só para o site: cadastro e orçamento não mudam. A quantidade mínima vale na calculadora do site. Vale ao salvar.">
        <ProdutoSiteFicha ficha={dados.ficha} padrao={padrao} onMudar={(ficha) => mudar({ ficha })} />
      </Secao>

      <Secao titulo="Fotos do site" descricao="Enviar e excluir valem na hora. Ordem, enquadramento, texto alternativo e opção valem ao salvar.">
        <ProdutoSiteFotos
          fotos={fotos}
          grupos={grupos}
          podeEnviar={existe}
          enviando={enviando}
          onFotos={(novas) => {
            setFotos(novas);
            setPendente(true);
          }}
          onEnviar={(arquivos) => void enviar(arquivos)}
          onExcluir={setFotoParaExcluir}
        />
      </Secao>

      <Secao titulo="Relacionados" descricao="Aparecem na página do produto, nesta ordem. O site mostra só os ativos e visíveis.">
        <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <Search className="h-4 w-4 text-[#0f9f9a]" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto por código ou nome"
            className="w-full bg-transparent text-sm text-slate-900 outline-none"
          />
        </label>
        {busca.trim() ? (
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {encontrados.map((item) => (
              <li key={item.idProduto}>
                <button
                  type="button"
                  onClick={() => {
                    setRelacionados((atual) => [...atual, item.idProduto]);
                    setBusca("");
                    setPendente(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-4 w-4 shrink-0 text-[#0f9f9a]" />
                  <span>
                    #{item.idProduto} {item.nome}
                    {item.ativo ? "" : " (inativo)"}
                  </span>
                </button>
              </li>
            ))}
            {!encontrados.length ? <li className="text-sm text-slate-500">Nenhum produto encontrado.</li> : null}
          </ul>
        ) : null}
        <ol className="mt-4 space-y-2" data-relacionados>
          {relacionados.map((id, indice) => {
            const item = catalogo.find((produtoDoCatalogo) => produtoDoCatalogo.idProduto === id);
            const mover = (para: number) => {
              setRelacionados((atual) => moverItem(atual, indice, para));
              setPendente(true);
            };
            return (
              <li key={id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <span className="font-semibold text-slate-950">{indice + 1}.</span>
                <span className="min-w-0 flex-1 truncate text-slate-700">
                  #{id} {item?.nome ?? "Produto não encontrado"}
                  {item && !item.ativo ? " (inativo)" : ""}
                </span>
                <BotaoIcone rotulo="Subir" desabilitado={indice === 0} onClick={() => mover(indice - 1)}>
                  <ArrowUp className="h-4 w-4" />
                </BotaoIcone>
                <BotaoIcone rotulo="Descer" desabilitado={indice === relacionados.length - 1} onClick={() => mover(indice + 1)}>
                  <ArrowDown className="h-4 w-4" />
                </BotaoIcone>
                <BotaoIcone
                  rotulo="Retirar"
                  onClick={() => {
                    setRelacionados((atual) => atual.filter((outro) => outro !== id));
                    setPendente(true);
                  }}
                >
                  <X className="h-4 w-4" />
                </BotaoIcone>
              </li>
            );
          })}
          {!relacionados.length ? <li className="text-sm text-slate-500">Nenhum produto relacionado.</li> : null}
        </ol>
      </Secao>

      <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-3xl border border-[#d7e5e8] bg-white/95 p-4 pr-20 shadow-xl shadow-slate-900/10 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-semibold text-slate-700">
          Site do produto #{idProduto} | {pendente ? "Alterações não salvas" : existe ? "Salvo" : "Ainda não cadastrado no site"}
        </p>
        <button type="button" onClick={() => void salvar()} disabled={salvando || enviando} className="rounded-2xl bg-[#0b2f4a] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {salvando ? "Salvando..." : "Salvar site"}
        </button>
      </div>

      {fotoParaExcluir ? (
        <ConfirmarAcaoModal
          titulo="Excluir foto do site"
          descricao="A foto sai do site agora e o arquivo é apagado. As fotos do cadastro não mudam."
          rotuloConfirmar="Excluir"
          salvando={excluindo}
          onConfirmar={() => void confirmarExclusao()}
          onClose={() => {
            if (!excluindo) setFotoParaExcluir(null);
          }}
        />
      ) : null}
    </div>
  );
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-[#d7e5e8] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-950">{titulo}</h2>
      <p className="mb-5 mt-1 text-sm text-slate-500">{descricao}</p>
      {children}
    </section>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
      {children}
    </label>
  );
}

function Pergunta({ numero, texto, ajuda, children }: { numero: number; texto: string; ajuda?: string; children: ReactNode }) {
  return (
    <li className="space-y-3 border-t border-slate-200 pt-6 first:border-t-0 first:pt-0" data-pergunta={numero}>
      <div>
        <p className="text-sm font-semibold text-slate-950">{`${numero}. ${texto}`}</p>
        {ajuda ? <p className="mt-1 text-xs text-slate-500">{ajuda}</p> : null}
      </div>
      {children}
    </li>
  );
}

function Escolha({
  rotulo,
  valor,
  opcoes = [
    [true, "Sim"],
    [false, "Não"]
  ],
  onChange
}: {
  rotulo: string;
  valor: boolean;
  opcoes?: [boolean, string][];
  onChange: (valor: boolean) => void;
}) {
  return (
    <div role="group" aria-label={rotulo} className="inline-flex gap-1 rounded-2xl border border-[#d7e5e8] bg-white p-1">
      {opcoes.map(([opcao, texto]) => (
        <button
          key={texto}
          type="button"
          aria-pressed={valor === opcao}
          onClick={() => onChange(opcao)}
          className={`rounded-xl px-5 py-2 text-sm font-semibold transition ${valor === opcao ? "bg-[#0b2f4a] text-white" : "text-slate-600 hover:bg-slate-50"}`}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

function CoresDoFormato({ cores }: { cores: CorDoFormato[] }) {
  if (!cores.length) {
    return <p className="text-sm text-orange-800">O formato deste produto não tem modelo/cor cadastrado: o site não terá o que perguntar.</p>;
  }
  return (
    <div>
      <p className="text-xs text-slate-500">{`${cores.length} do formato de produção do produto:`}</p>
      <ul className="mt-2 flex flex-wrap gap-2" data-cores-do-formato>
        {cores.map((item) => (
          <li key={item.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700">
            {item.cor ? <span aria-hidden className="h-3 w-3 rounded-full border border-slate-300" style={{ backgroundColor: item.cor }} /> : null}
            {item.nome}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Ajuda({ children }: { children: ReactNode }) {
  return <span className="block text-[11px] text-slate-500">{children}</span>;
}

function Alternar({ rotulo, marcado, onChange }: { rotulo: string; marcado: boolean; onChange: (valor: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={marcado}
      onClick={() => onChange(!marcado)}
      className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition xl:mt-6 ${
        marcado ? "border-teal-200 bg-teal-50 text-teal-700" : "border-slate-200 bg-white text-slate-600"
      }`}
    >
      {rotulo}: {marcado ? "Sim" : "Não"}
    </button>
  );
}

function BotaoIcone({ rotulo, desabilitado, onClick, children }: { rotulo: string; desabilitado?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={onClick}
      className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
