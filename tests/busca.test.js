import assert from "node:assert/strict";
import test from "node:test";
import {
  buscar,
  criarIndice,
  estatisticas,
  normalizarTexto,
  pesoIdf,
  sugerirTermos,
  tokenizar,
} from "../src/busca.js";

const documentos = [
  { id: 1, titulo: "Fila de mensagens", texto: "A fila guarda mensagens e reentrega quando o consumidor falha." },
  { id: 2, titulo: "Cache com expiração", texto: "O cache guarda respostas por um tempo e expira o item vencido." },
  { id: 3, titulo: "Busca textual", texto: "O índice invertido guarda, para cada termo, os documentos em que ele aparece." },
  { id: 4, titulo: "Mensagens em tempo real", texto: "O servidor avisa o cliente quando uma mensagem nova chega, sem consulta repetida." },
];

test("normaliza acentos e caixa", () => {
  assert.equal(normalizarTexto("Índice Invertido"), "indice invertido");
  assert.equal(normalizarTexto("PAGINAÇÃO"), "paginacao");
});

test("tokeniza removendo pontuação e palavras vazias", () => {
  assert.deepEqual(tokenizar("A fila, de mensagens!"), ["fila", "mensagens"]);
});

test("tokeniza mantendo palavras vazias quando pedido", () => {
  assert.deepEqual(tokenizar("a fila", { removerPalavrasVazias: false }), ["fila"]);
  assert.deepEqual(tokenizar("de mensagens", { removerPalavrasVazias: false }), ["de", "mensagens"]);
});

test("descarta tokens de uma letra e entrada vazia", () => {
  assert.deepEqual(tokenizar(""), []);
  assert.deepEqual(tokenizar(null), []);
  assert.deepEqual(tokenizar("x y fila"), ["fila"]);
});

test("índice guarda postagens com frequência e posições", () => {
  const indice = criarIndice(documentos);
  const lista = indice.postagens.get("mensagens");
  assert.equal(lista.size, 2);
  assert.equal(lista.get(1).frequencia, 2);
  assert.ok(lista.get(1).posicoes.length === 2);
});

test("rejeita documento duplicado e documento inválido", () => {
  assert.throws(() => criarIndice([documentos[0], documentos[0]]), /duplicado/);
  assert.throws(() => criarIndice([{ id: 9, titulo: "", texto: "x" }]), /titulo/);
  assert.throws(() => criarIndice("não é lista"), /lista/);
});

test("busca encontra por termo sem acento na consulta", () => {
  const indice = criarIndice(documentos);
  const resultados = buscar(indice, "indice");
  assert.equal(resultados.length, 1);
  assert.equal(resultados[0].id, 3);
});

test("busca no modo ou ordena por pontuação", () => {
  const indice = criarIndice(documentos);
  const resultados = buscar(indice, "mensagens fila");
  assert.equal(resultados[0].id, 1);
  assert.ok(resultados[0].pontuacao > resultados[1].pontuacao);
});

test("busca no modo e exige todos os termos", () => {
  const indice = criarIndice(documentos);
  assert.deepEqual(buscar(indice, "mensagens cache", { modo: "e" }).map((r) => r.id), []);
  assert.deepEqual(buscar(indice, "fila mensagens", { modo: "e" }).map((r) => r.id), [1]);
});

test("consulta só com palavras vazias não retorna nada", () => {
  const indice = criarIndice(documentos);
  assert.deepEqual(buscar(indice, "de a o que"), []);
  assert.deepEqual(buscar(indice, "termoinexistente"), []);
});

test("termo raro pesa mais que termo comum", () => {
  const indice = criarIndice(documentos);
  assert.ok(pesoIdf(indice, "invertido") > pesoIdf(indice, "mensagens"));
  assert.equal(pesoIdf(indice, "inexistente"), 0);
});

test("termo no título recebe reforço na pontuação", () => {
  const indice = criarIndice([
    { id: 1, titulo: "Cache", texto: "respostas guardadas por um tempo" },
    { id: 2, titulo: "Respostas guardadas", texto: "cache por um tempo" },
  ]);
  const resultados = buscar(indice, "cache");
  assert.equal(resultados[0].id, 1);
  assert.equal(resultados[0].detalhes[0].noTitulo, true);
});

test("repetir o termo muitas vezes tem retorno decrescente", () => {
  const indice = criarIndice([
    { id: 1, titulo: "Um", texto: "fila" },
    { id: 2, titulo: "Dois", texto: "fila fila fila fila fila fila fila fila fila fila" },
  ]);
  const resultados = buscar(indice, "fila");
  const razao = resultados[0].pontuacao / resultados[1].pontuacao;
  assert.ok(razao < 4, `razão ${razao} deveria ficar bem abaixo de 10`);
});

test("limite e modo inválidos são rejeitados", () => {
  const indice = criarIndice(documentos);
  assert.throws(() => buscar(indice, "fila", { limite: 0 }), /limite/);
  assert.throws(() => buscar(indice, "fila", { modo: "xor" }), /Modo/);
  assert.equal(buscar(indice, "mensagens", { limite: 1 }).length, 1);
});

test("sugere termos pelo prefixo, do mais comum ao menos comum", () => {
  const indice = criarIndice(documentos);
  const sugestoes = sugerirTermos(indice, "men");
  assert.deepEqual(sugestoes[0], { termo: "mensagens", documentos: 2 });
  assert.deepEqual(sugerirTermos(indice, "m"), []);
  assert.deepEqual(sugerirTermos(indice, "zzz"), []);
});

test("estatísticas contam documentos, termos e postagens", () => {
  const indice = criarIndice(documentos);
  const stats = estatisticas(indice);
  assert.equal(stats.documentos, 4);
  assert.ok(stats.termos > 20);
  assert.ok(stats.postagens >= stats.termos);
  assert.ok(stats.tokens > stats.postagens);
});
