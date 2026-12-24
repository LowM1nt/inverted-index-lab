"use strict";

// Mesma lógica de src/busca.js, adaptada para rodar direto no navegador.
const PALAVRAS_VAZIAS = new Set([
  "a", "ao", "aos", "as", "com", "como", "da", "das", "de", "do", "dos",
  "e", "em", "entre", "essa", "esse", "esta", "este", "eu", "foi", "isso",
  "ja", "mais", "mas", "muito", "na", "nas", "no", "nos", "o", "os", "ou",
  "para", "pela", "pelo", "por", "que", "se", "sem", "ser", "sobre", "sua",
  "seu", "tambem", "um", "uma", "uns", "umas",
]);

const DOCUMENTOS = [
  { id: 1, titulo: "Fila de mensagens", texto: "A fila guarda mensagens e reentrega quando o consumidor falha. Mensagem sem confirmação volta para a fila." },
  { id: 2, titulo: "Cache com expiração", texto: "O cache guarda respostas por um tempo e expira o item vencido. Item muito acessado continua no cache." },
  { id: 3, titulo: "Busca textual", texto: "O índice invertido guarda, para cada termo, os documentos em que ele aparece. A consulta olha só para esses documentos." },
  { id: 4, titulo: "Mensagens em tempo real", texto: "O servidor avisa o cliente quando uma mensagem nova chega, sem consulta repetida ao servidor." },
  { id: 5, titulo: "Paginação por cursor", texto: "O cursor guarda a posição do último registro exibido e a próxima página continua depois dela, sem repetir registro." },
  { id: 6, titulo: "Limite de requisições", texto: "O balde de fichas limita quantas requisições cada cliente pode fazer em uma janela de tempo." },
  { id: 7, titulo: "Logs estruturados", texto: "Cada registro de log carrega campos fixos e um identificador de correlação para seguir a requisição inteira." },
  { id: 8, titulo: "Validação de entrada", texto: "A validação acumula todos os erros com caminho e código estável, sem converter tipo em silêncio." },
];

function normalizar(texto) {
  return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function tokenizar(texto) {
  return (normalizar(texto).match(/[a-z0-9]+/g) || []).filter(
    (token) => token.length >= 2 && !PALAVRAS_VAZIAS.has(token)
  );
}

const indice = { documentos: new Map(), postagens: new Map(), tokens: 0 };
for (const documento of DOCUMENTOS) {
  const tokensTitulo = tokenizar(documento.titulo);
  const tokens = [...tokensTitulo, ...tokenizar(documento.texto)];
  indice.tokens += tokens.length;
  indice.documentos.set(documento.id, { ...documento, termosTitulo: new Set(tokensTitulo) });
  tokens.forEach((termo, posicao) => {
    if (!indice.postagens.has(termo)) indice.postagens.set(termo, new Map());
    const lista = indice.postagens.get(termo);
    if (!lista.has(documento.id)) lista.set(documento.id, { frequencia: 0, posicoes: [] });
    lista.get(documento.id).frequencia += 1;
    lista.get(documento.id).posicoes.push(posicao);
  });
}

function pesoIdf(termo) {
  const lista = indice.postagens.get(termo);
  if (!lista) return 0;
  return Math.log((indice.documentos.size + 1) / (lista.size + 1)) + 1;
}

function buscar(consulta, modo) {
  const termos = [...new Set(tokenizar(consulta))];
  const candidatos = new Map();
  for (const termo of termos) {
    const lista = indice.postagens.get(termo);
    if (!lista) continue;
    const idf = pesoIdf(termo);
    for (const [id, entrada] of lista) {
      const noTitulo = indice.documentos.get(id).termosTitulo.has(termo);
      const contribuicao = (1 + Math.log(entrada.frequencia)) * idf * (noTitulo ? 1.5 : 1);
      if (!candidatos.has(id)) candidatos.set(id, { pontuacao: 0, detalhes: [] });
      const candidato = candidatos.get(id);
      candidato.pontuacao += contribuicao;
      candidato.detalhes.push({ termo, frequencia: entrada.frequencia, idf, noTitulo, contribuicao });
    }
  }
  return {
    termos,
    resultados: [...candidatos.entries()]
      .filter(([, candidato]) => modo === "ou" || candidato.detalhes.length === termos.length)
      .map(([id, candidato]) => ({ documento: indice.documentos.get(id), ...candidato }))
      .sort((a, b) => b.pontuacao - a.pontuacao || a.documento.id - b.documento.id),
  };
}

const entrada = document.getElementById("consulta");
const modo = document.getElementById("modo");
const resultadosEl = document.getElementById("resultados");
const postagensEl = document.getElementById("postagens");
const estatisticasEl = document.getElementById("estatisticas");

let totalPostagens = 0;
for (const lista of indice.postagens.values()) totalPostagens += lista.size;
estatisticasEl.innerHTML =
  "Índice com <strong>" + indice.documentos.size + " documentos</strong>, <strong>" +
  indice.postagens.size + " termos</strong> e <strong>" + totalPostagens +
  " postagens</strong>, a partir de " + indice.tokens + " tokens.";

function escapar(texto) {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function executar() {
  const { termos, resultados } = buscar(entrada.value, modo.value);
  if (termos.length === 0) {
    postagensEl.innerHTML = "";
    resultadosEl.innerHTML = '<p class="vazio">A consulta não tem nenhum termo aproveitável depois de remover as palavras vazias. Nenhum documento foi lido.</p>';
    return;
  }
  postagensEl.innerHTML = termos.map((termo) => {
    const lista = indice.postagens.get(termo);
    if (!lista) {
      return '<p class="linha-log bloqueada"><span class="ponto"></span>Termo "' + escapar(termo) + '" não está no índice, nenhum documento consultado por ele.</p>';
    }
    const ids = [...lista.keys()].join(", ");
    return '<p class="linha-log ok"><span class="ponto"></span>Termo "' + escapar(termo) +
      '" aponta para os documentos ' + ids + " (peso " + pesoIdf(termo).toFixed(2) + ").</p>";
  }).join("");

  if (resultados.length === 0) {
    resultadosEl.innerHTML = '<p class="vazio">Nenhum documento reúne os termos pedidos neste modo de consulta.</p>';
    return;
  }
  const maior = resultados[0].pontuacao;
  resultadosEl.innerHTML = resultados.map((resultado) => {
    const detalhes = resultado.detalhes.map((detalhe) =>
      '"' + escapar(detalhe.termo) + '" aparece ' + detalhe.frequencia + " vez(es)" +
      (detalhe.noTitulo ? ", está no título" : "") +
      ", peso " + detalhe.idf.toFixed(2) + ", contribuição " + detalhe.contribuicao.toFixed(2)
    ).join("; ");
    return '<article class="trecho"><div class="trecho-cabeca"><h3>' +
      escapar(resultado.documento.titulo) + '</h3><span class="score">Pontuação ' +
      resultado.pontuacao.toFixed(2) + '</span></div><p>' + escapar(resultado.documento.texto) +
      '</p><div class="barra"><div style="width:' + Math.round((resultado.pontuacao / maior) * 100) +
      '%"></div></div><p>' + detalhes + ".</p></article>";
  }).join("");
}

document.getElementById("buscar").addEventListener("click", executar);
entrada.addEventListener("keydown", (evento) => { if (evento.key === "Enter") executar(); });
modo.addEventListener("change", executar);
document.querySelectorAll("[data-consulta]").forEach((botao) => {
  botao.addEventListener("click", () => { entrada.value = botao.dataset.consulta; executar(); });
});
executar();
