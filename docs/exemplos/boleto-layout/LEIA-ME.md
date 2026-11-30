# Boleto em PDF sobre modelo de fundo (exemplo)

O boleto é um PDF A4 de fundo, feito pelo designer da empresa. Ele traz as molduras, os rótulos, a marca, o banco e o beneficiário. Por cima desse fundo, o código escreve os dados que mudam de um boleto para outro e desenha o código de barras. Todos os dados deste pacote são fictícios: banco 999, que não existe, e "Empresa Exemplo".

## Arquivos

| Arquivo | O que faz |
|---|---|
| `desenhar-boleto.mjs` | Escreve os dados e o código de barras sobre o fundo e devolve os bytes do PDF. Contém também as funções de apoio: moeda, data, quebra de texto e conversão da linha digitável em código de barras. |
| `modelo-ficticio.mjs` | Fundo neutro, só para o exemplo rodar sem arquivo externo. |
| `exemplo-dados.mjs` | Objeto com os dados fictícios do boleto e do beneficiário. |
| `gerar-exemplo.mjs` | Junta as três peças e grava o PDF. |

## Dependências

- Node.js 18 ou mais novo (testado no 24)
- `pdf-lib` 1.17.1
- `bwip-js` 4.11.4 (código de barras Interleaved 2 of 5)

Não há QR Code neste layout.

## Gerar o PDF

```bash
npm install
node gerar-exemplo.mjs                     # fundo neutro -> boleto-exemplo-ficticio.pdf
node gerar-exemplo.mjs meu-fundo.pdf saida.pdf
```

## Para usar com dados reais

1. Troque o objeto de `exemplo-dados.mjs` pelos dados que a API do banco devolve ao registrar o boleto. O código usa `linha_digitavel` e `codigo_barras`. Se faltar o código de barras, ele é calculado a partir da linha digitável. Se os dois vierem e não forem do mesmo boleto, a geração falha de propósito.
2. Encomende um fundo A4 próprio e ajuste as coordenadas em `desenhar-boleto.mjs`. As coordenadas estão em pontos, com origem no canto inferior esquerdo da página.
3. Este exemplo não escreve o "Nosso Número". Se o banco exigir, acrescente uma linha `drawText` no campo correspondente.

## Cuidados com o código de barras

- O código de barras usa `scale: 4` e `height: 13`, sem texto embaixo.
- A imagem cabe numa área de no máximo 350 × 45 pt e é reduzida sem perder a proporção, para não esticar nem comprimir as barras.
- Em volta do código há um fundo branco com 7 pt de margem, para o aplicativo do banco ler.
- Teste a leitura no aplicativo do banco e numa impressão em tamanho real (100%, sem "ajustar à página") antes de usar.
