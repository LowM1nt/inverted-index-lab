// Laboratório de busca textual com índice invertido.
// A ideia central: em vez de ler todos os documentos a cada consulta,
// o índice guarda, para cada termo, a lista de documentos em que ele
// aparece (a lista de postagens), com frequência e posições.
// A consulta então toca somente os documentos que contêm os termos.

const PALAVRAS_VAZIAS = new Set([
  "a", "ao", "aos", "as", "com", "como", "da", "das", "de", "do", "dos",
  "e", "em", "entre", "essa", "esse", "esta", "este", "eu", "foi", "isso",
  "ja", "mais", "mas", "muito", "na", "nas", "no", "nos", "o", "os", "ou",
  "para", "pela", "pelo", "por", "que", "se", "sem", "ser", "sobre", "sua",
  "seu", "tambem", "um", "uma", "uns", "umas",
]);

export function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function tokenizar(texto, { removerPalavrasVazias = true } = {}) {
  const tokens = normalizarTexto(texto).match(/[a-z0-9]+/g) ?? [];
  return tokens.filter((token) => {
    if (token.length < 2) return false;
    if (removerPalavrasVazias && PALAVRAS_VAZIAS.has(token)) return false;
    return true;
  });
}

function validarDocumento(documento) {
  if (!documento || typeof documento !== "object") {
    throw new TypeError("Documento inválido: esperado um objeto.");
  }
  if (documento.id === undefined || documento.id === null || documento.id === "") {
    throw new TypeError("Documento inválido: o campo id é obrigatório.");
  }
  if (typeof documento.titulo !== "string" || documento.titulo.trim() === "") {
    throw new TypeError(`Documento ${documento.id}: o campo titulo é obrigatório.`);
  }
  if (typeof documento.texto !== "string") {
    throw new TypeError(`Documento ${documento.id}: o campo texto deve ser uma string.`);
  }
}

export function criarIndice(documentos) {
  if (!Array.isArray(documentos)) {
    throw new TypeError("criarIndice espera uma lista de documentos.");
  }
  const porId = new Map();
  const postagens = new Map(); // termo -> Map(id -> { frequencia, posicoes })
  let totalTokens = 0;

  for (const documento of documentos) {
    validarDocumento(documento);
    if (porId.has(documento.id)) {
      throw new Error(`Documento duplicado: id ${documento.id} já existe no índice.`);
    }
    const tokensTitulo = tokenizar(documento.titulo);
    const tokensTexto = tokenizar(documento.texto);
    const tokens = [...tokensTitulo, ...tokensTexto];
    totalTokens += tokens.length;
    porId.set(documento.id, {
      id: documento.id,
      titulo: documento.titulo,
      texto: documento.texto,
      tamanho: tokens.length,
      termosTitulo: new Set(tokensTitulo),
    });
    tokens.forEach((termo, posicao) => {
      if (!postagens.has(termo)) postagens.set(termo, new Map());
      const lista = postagens.get(termo);
      if (!lista.has(documento.id)) lista.set(documento.id, { frequencia: 0, posicoes: [] });
      const entrada = lista.get(documento.id);
      entrada.frequencia += 1;
      entrada.posicoes.push(posicao);
    });
  }

  return { documentos: porId, postagens, totalTokens };
}

// Frequência inversa: termo raro vale mais do que termo que aparece em
// quase todos os documentos. O +1 evita divisão por zero e mantém o
// peso positivo mesmo quando o termo está em todos os documentos.
export function pesoIdf(indice, termo) {
  const lista = indice.postagens.get(normalizarTexto(termo));
  const total = indice.documentos.size;
  if (!lista || total === 0) return 0;
  return Math.log((total + 1) / (lista.size + 1)) + 1;
}

export function buscar(indice, consulta, { limite = 10, modo = "ou" } = {}) {
  if (modo !== "ou" && modo !== "e") {
    throw new RangeError(`Modo de busca inválido: ${modo}. Use "ou" ou "e".`);
  }
  if (!Number.isInteger(limite) || limite < 1) {
    throw new RangeError("O limite deve ser um número inteiro maior que zero.");
  }
  const termos = [...new Set(tokenizar(consulta))];
  if (termos.length === 0 || indice.documentos.size === 0) return [];

  const candidatos = new Map(); // id -> { pontuacao, detalhes }
  for (const termo of termos) {
    const lista = indice.postagens.get(termo);
    if (!lista) continue;
    const idf = pesoIdf(indice, termo);
    for (const [id, entrada] of lista) {
      const documento = indice.documentos.get(id);
      const noTitulo = documento.termosTitulo.has(termo);
      // Frequência com retorno decrescente: repetir o termo dez vezes
      // não vale dez vezes mais do que aparecer uma vez.
      const tf = 1 + Math.log(entrada.frequencia);
      const contribuicao = tf * idf * (noTitulo ? 1.5 : 1);
      if (!candidatos.has(id)) candidatos.set(id, { pontuacao: 0, detalhes: [] });
      const candidato = candidatos.get(id);
      candidato.pontuacao += contribuicao;
      candidato.detalhes.push({
        termo,
        frequencia: entrada.frequencia,
        posicoes: [...entrada.posicoes],
        idf: Number(idf.toFixed(4)),
        noTitulo,
        contribuicao: Number(contribuicao.toFixed(4)),
      });
    }
  }

  return [...candidatos.entries()]
    .filter(([, candidato]) => modo === "ou" || candidato.detalhes.length === termos.length)
    .map(([id, candidato]) => {
      const documento = indice.documentos.get(id);
      return {
        id,
        titulo: documento.titulo,
        texto: documento.texto,
        pontuacao: Number(candidato.pontuacao.toFixed(4)),
        termosEncontrados: candidato.detalhes.map((detalhe) => detalhe.termo),
        detalhes: candidato.detalhes,
      };
    })
    .sort((a, b) => b.pontuacao - a.pontuacao || String(a.id).localeCompare(String(b.id)))
    .slice(0, limite);
}

export function sugerirTermos(indice, prefixo, { limite = 5 } = {}) {
  const normalizado = normalizarTexto(prefixo).trim();
  if (normalizado.length < 2) return [];
  return [...indice.postagens.entries()]
    .filter(([termo]) => termo.startsWith(normalizado))
    .map(([termo, lista]) => ({ termo, documentos: lista.size }))
    .sort((a, b) => b.documentos - a.documentos || a.termo.localeCompare(b.termo))
    .slice(0, limite);
}

export function estatisticas(indice) {
  let postagens = 0;
  for (const lista of indice.postagens.values()) postagens += lista.size;
  return {
    documentos: indice.documentos.size,
    termos: indice.postagens.size,
    postagens,
    tokens: indice.totalTokens,
  };
}
