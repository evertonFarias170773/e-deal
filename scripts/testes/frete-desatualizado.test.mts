/**
 * Testes das regras de frete desatualizado.
 *
 *   node --experimental-strip-types scripts/testes/frete-desatualizado.test.mts
 *
 * Sai com código 1 se algo falhar. Rode depois de mexer em
 * src/features/orcamentos/services/frete-desatualizado.ts — decide se uma
 * cobrança sai ou não.
 */
import {
  avaliarFreteParaCobranca,
  avaliarFreteParaLiberacao,
  formatarPesoGramas,
  formatarPesoKg,
  mensagemFreteDesatualizado
} from "../../src/features/orcamentos/services/frete-desatualizado.ts";

let falhas = 0;
function checar(nome: string, real: unknown, esperado: unknown) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  if (!ok) {
    falhas += 1;
    console.log(`FALHOU  ${nome}\n  esperado: ${JSON.stringify(esperado)}\n  real:     ${JSON.stringify(real)}`);
  } else {
    console.log(`ok      ${nome}`);
  }
}

const cotado = (over: Record<string, unknown> = {}) => ({
  pesoCotadoGramas: 10000,
  pesoAtualGramas: 10000,
  valorFrete: 85.5,
  servico: "SEDEX",
  temCotacao: true,
  temItens: true,
  ...over
});

// — Não bloqueia —
checar("peso igual esta em dia", avaliarFreteParaCobranca(cotado()).motivo, "EM_DIA");
checar("peso igual nao bloqueia", avaliarFreteParaCobranca(cotado()).bloqueia, false);

checar(
  "sem cotacao nao bloqueia",
  avaliarFreteParaCobranca(cotado({ temCotacao: false, pesoAtualGramas: 99999 })).motivo,
  "SEM_COTACAO"
);

checar(
  "frete zero nao bloqueia mesmo com peso diferente",
  avaliarFreteParaCobranca(cotado({ valorFrete: 0, pesoAtualGramas: 50000 })).motivo,
  "FRETE_SEM_CUSTO"
);

checar(
  "cotacao sem peso registrado nao bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoCotadoGramas: null, pesoAtualGramas: 50000 })).motivo,
  "SEM_ANCORA"
);
checar(
  "peso cotado zero conta como sem ancora",
  avaliarFreteParaCobranca(cotado({ pesoCotadoGramas: 0, pesoAtualGramas: 50000 })).motivo,
  "SEM_ANCORA"
);

// — Bloqueia —
const maisPesado = avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 12500 }));
checar("pedido mais pesado bloqueia", maisPesado.bloqueia, true);
checar("motivo e peso divergente", maisPesado.motivo, "PESO_DIVERGENTE");
checar("diferenca positiva", maisPesado.diferencaGramas, 2500);

const maisLeve = avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 7000 }));
checar("pedido mais leve tambem bloqueia", maisLeve.bloqueia, true);
checar("diferenca negativa", maisLeve.diferencaGramas, -3000);

checar(
  "um grama de diferenca ja bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 10001 })).bloqueia,
  true
);

// — Tolerância de arredondamento —
// A cotação grava o peso em gramas inteiras e o item é fracionário: a âncora é
// o arredondamento para cima do total. Sem tolerância, 15 das 26 propostas
// divergentes da base seriam barradas por menos de um grama, com o modal
// exibindo o mesmo número dos dois lados. Casos reais medidos em produção.
checar(
  "#18825 real: 269 cotado x 268,80 atual nao bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoCotadoGramas: 269, pesoAtualGramas: 268.8 })).motivo,
  "EM_DIA"
);
checar(
  "#18553 real: 960 cotado x 959,20 atual nao bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoCotadoGramas: 960, pesoAtualGramas: 959.2 })).bloqueia,
  false
);
checar(
  "#18212 real: 5387 cotado x 5386,40 atual nao bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoCotadoGramas: 5387, pesoAtualGramas: 5386.4 })).bloqueia,
  false
);
checar(
  "diferenca de exatamente 1 g ainda bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 10001 })).bloqueia,
  true
);
checar(
  "0,99 g de diferenca nao bloqueia",
  avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 10000.99 })).bloqueia,
  false
);

// — Proposta sem item ativo —
// Peso zero contra qualquer âncora pareceria divergência máxima, mas é
// proposta que ainda não tem produto. E não teria saída: a aba Fretes
// desabilita a recotação justamente quando não há peso.
checar(
  "proposta sem itens nao bloqueia",
  avaliarFreteParaCobranca(cotado({ temItens: false, pesoAtualGramas: 0 })).motivo,
  "SEM_ITENS"
);
checar(
  "proposta sem itens nao bloqueia (bandeira)",
  avaliarFreteParaCobranca(cotado({ temItens: false, pesoAtualGramas: 0 })).bloqueia,
  false
);
checar(
  "com itens, peso zerado bloqueia",
  avaliarFreteParaCobranca(cotado({ temItens: true, pesoAtualGramas: 0 })).bloqueia,
  true
);

// — Entradas sujas —
checar(
  "peso atual nulo vira zero",
  avaliarFreteParaCobranca(cotado({ pesoAtualGramas: null })).pesoAtualGramas,
  0
);
checar(
  "valor de frete nulo conta como sem custo",
  avaliarFreteParaCobranca(cotado({ valorFrete: null, pesoAtualGramas: 50000 })).motivo,
  "FRETE_SEM_CUSTO"
);

// — Formatação —
checar("gramas abaixo de mil", formatarPesoGramas(850), "850 g");
checar("quilos com uma casa", formatarPesoGramas(10500), "10,5 kg");
checar("acima de cem quilos sem casa", formatarPesoGramas(130000), "130 kg");

// — Mensagem —
const msg = mensagemFreteDesatualizado(maisPesado);
checar("mensagem cita o peso cotado", msg.includes("10,0 kg"), true);
checar("mensagem cita o peso atual", msg.includes("12,5 kg"), true);
checar("mensagem cita o valor do frete", msg.includes("85,50"), true);
checar("mensagem cita o servico", msg.includes("SEDEX"), true);
checar("mensagem manda para a aba Fretes", msg.includes("aba Fretes"), true);
checar("mensagem diz mais pesado", msg.includes("mais pesado"), true);
checar("mensagem do mais leve diz mais leve", mensagemFreteDesatualizado(maisLeve).includes("mais leve"), true);
checar("sem bloqueio a mensagem e vazia", mensagemFreteDesatualizado(avaliarFreteParaCobranca(cotado())), "");

// — Pedido complementar: RETIRA e FOB herdam, CIF bloqueia (11/11/2026, caso 25107) —
const complemento = (modalidade: string | null, extra: Record<string, unknown> = {}) =>
  avaliarFreteParaCobranca({
    pesoCotadoGramas: null, pesoAtualGramas: 300, valorFrete: null, temCotacao: false, temItens: true,
    complemento: { vinculado: true, temFreteAplicado: false, desvinculado: false, modalidade, ...extra }
  });
checar("complemento RETIRA sem frete aplicado: nao bloqueia", [complemento("RETIRA").bloqueia, complemento("RETIRA").motivo], [false, "FRETE_COMPLEMENTAR_HERDADO"]);
checar("complemento FOB sem frete aplicado: nao bloqueia", [complemento("FOB").bloqueia, complemento("FOB").motivo], [false, "FRETE_COMPLEMENTAR_HERDADO"]);
checar("modalidade em minusculas e com espaco: mesma regra", complemento(" retira ").motivo, "FRETE_COMPLEMENTAR_HERDADO");
checar("complemento CIF sem frete aplicado: continua bloqueado", [complemento("CIF").bloqueia, complemento("CIF").motivo], [true, "FRETE_COMPLEMENTAR_PENDENTE"]);
checar("complemento sem modalidade declarada: continua bloqueado", [complemento(null).bloqueia, complemento(null).motivo], [true, "FRETE_COMPLEMENTAR_PENDENTE"]);
checar("complemento RETIRA desvinculado: continua invalidado", [complemento("RETIRA", { desvinculado: true }).bloqueia, complemento("RETIRA", { desvinculado: true }).motivo], [true, "FRETE_COMPLEMENTAR_INVALIDADO"]);
checar("herdado nao tem mensagem de bloqueio", mensagemFreteDesatualizado(complemento("RETIRA")), "");

// — 19/12/2026, caso 26717: frete "Preservado", RETIRA/FOB e a liberação para produção —
const caso26717 = cotado({ pesoCotadoGramas: 366.7, pesoAtualGramas: 19705, valorFrete: 140.28, servico: "AZUL EXPRESSO" });
checar("26717: peso acima do cotado bloqueia a cobranca", [avaliarFreteParaCobranca(caso26717).bloqueia, avaliarFreteParaCobranca(caso26717).motivo], [true, "PESO_DIVERGENTE"]);
checar(
  "26717: liberacao recusada com o texto pedido",
  avaliarFreteParaLiberacao(avaliarFreteParaCobranca(caso26717)),
  { bloqueia: true, mensagem: "O frete foi cotado para 0,367 kg e o pedido tem 19,705 kg. Atualize o frete antes de liberar." }
);
const marcado = cotado({ marcadoDesatualizado: true });
checar("marcado desatualizado com peso igual: bloqueia a cobranca", [avaliarFreteParaCobranca(marcado).bloqueia, avaliarFreteParaCobranca(marcado).motivo], [true, "FRETE_DESATUALIZADO"]);
checar("marcado desatualizado: bloqueia a liberacao", avaliarFreteParaLiberacao(avaliarFreteParaCobranca(marcado)).bloqueia, true);
checar("marcado desatualizado: mensagem fala do frete novo", mensagemFreteDesatualizado(avaliarFreteParaCobranca(marcado)).includes("Escolha um frete novo"), true);
checar("sem marca e peso igual: liberacao passa", avaliarFreteParaLiberacao(avaliarFreteParaCobranca(cotado())), { bloqueia: false, mensagem: "" });
checar("marca ausente (quem nao informa): regra de antes", avaliarFreteParaCobranca(cotado({ marcadoDesatualizado: undefined })).motivo, "EM_DIA");
const abaixoDoCotado = avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 8000 }));
checar("peso abaixo do cotado: cobranca continua bloqueada", abaixoDoCotado.bloqueia, true);
checar("peso abaixo do cotado: liberacao nao trava", avaliarFreteParaLiberacao(abaixoDoCotado).bloqueia, false);
checar("dentro da tolerancia (0,5 g acima): liberacao passa", avaliarFreteParaLiberacao(avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 10000.5 }))).bloqueia, false);
checar("2 g acima: liberacao recusa", avaliarFreteParaLiberacao(avaliarFreteParaCobranca(cotado({ pesoAtualGramas: 10002 }))).bloqueia, true);
for (const modalidade of ["RETIRA", "FOB", " fob "]) {
  const v = avaliarFreteParaCobranca({ ...caso26717, modalidade, marcadoDesatualizado: true });
  checar(`${modalidade.trim()}: fora da trava (cobranca)`, [v.bloqueia, v.motivo], [false, "SEM_COBRANCA_DE_FRETE"]);
  checar(`${modalidade.trim()}: fora da trava (liberacao)`, avaliarFreteParaLiberacao(v).bloqueia, false);
}
checar("CIF segue a trava", avaliarFreteParaCobranca({ ...caso26717, modalidade: "CIF" }).bloqueia, true);
const semCusto = avaliarFreteParaCobranca(cotado({ valorFrete: 0, marcadoDesatualizado: true, pesoAtualGramas: 50000 }));
checar("frete sem custo marcado: fora da trava", [semCusto.bloqueia, avaliarFreteParaLiberacao(semCusto).bloqueia], [false, false]);
const complementoPendente = avaliarFreteParaCobranca({
  pesoCotadoGramas: null, pesoAtualGramas: 300, valorFrete: null, temCotacao: false, temItens: true,
  complemento: { vinculado: true, temFreteAplicado: false, desvinculado: false, modalidade: "CIF" }
});
checar("complemento pendente: liberacao nao usa esta trava", avaliarFreteParaLiberacao(complementoPendente).bloqueia, false);
checar("kg com ate 3 casas", [formatarPesoKg(366.7), formatarPesoKg(19705), formatarPesoKg(20000)], ["0,367 kg", "19,705 kg", "20 kg"]);

console.log(falhas === 0 ? "\nTODOS OS TESTES PASSARAM" : `\n${falhas} TESTE(S) FALHARAM`);
process.exitCode = falhas === 0 ? 0 : 1;
