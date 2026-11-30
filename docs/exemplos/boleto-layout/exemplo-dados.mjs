// Dados FICTICIOS. Nao correspondem a nenhum boleto, pessoa ou empresa real.
// O banco 999 nao existe: linha digitavel e codigo de barras foram montados so
// para teste, com os digitos verificadores calculados (modulo 10 e modulo 11).

export const beneficiario = {
  nome: "Empresa Exemplo LTDA",
  documento: "00.000.000/0001-00",
  endereco: "Rua Exemplo, 100 - Cidade Exemplo/UF - 00000-000",
  banco: "999-9",
  agencia_codigo: "0000 / 0000000-0",
  carteira: "00",
};

export const boleto = {
  linha_digitavel: "99990.00004 00000.000000 00000.123455 1 12340000015000",
  codigo_barras: "99991123400000150000000000000000000000012345",
  valor: 150.0,
  vencimento: "2026-12-15",
  emissao: "2026-11-27",
  numero_documento: "EX-0001",
  nome_pagador: "Fulano de Tal (ficticio)",
  documento_pagador: "000.000.000-00",
  descricao: "Pedido de exemplo - 1.000 cartoes de visita 9x5 cm, 4x4 cores, papel couche 300 g.",
  juros_dia: 0.033,
  multa: 2,
};
