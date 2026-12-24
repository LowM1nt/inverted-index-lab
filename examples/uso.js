import { buscar, criarIndice, estatisticas, sugerirTermos } from "../src/busca.js";

const documentos = [
  { id: 1, titulo: "Fila de mensagens", texto: "A fila guarda mensagens e reentrega quando o consumidor falha." },
  { id: 2, titulo: "Cache com expiração", texto: "O cache guarda respostas por um tempo e expira o item vencido." },
  { id: 3, titulo: "Busca textual", texto: "O índice invertido guarda, para cada termo, os documentos em que ele aparece." },
  { id: 4, titulo: "Mensagens em tempo real", texto: "O servidor avisa o cliente quando uma mensagem nova chega, sem consulta repetida." },
];

const indice = criarIndice(documentos);
console.log("Estatísticas do índice:", estatisticas(indice));

for (const consulta of ["mensagens", "indice invertido", "guarda tempo"]) {
  console.log(`\nConsulta: "${consulta}"`);
  for (const resultado of buscar(indice, consulta)) {
    console.log(`  documento ${resultado.id} (${resultado.titulo}) pontuação ${resultado.pontuacao}`);
    for (const detalhe of resultado.detalhes) {
      console.log(`    termo "${detalhe.termo}": frequência ${detalhe.frequencia}, idf ${detalhe.idf}, no título ${detalhe.noTitulo ? "sim" : "não"}`);
    }
  }
}

console.log("\nSugestões para o prefixo \"men\":", sugerirTermos(indice, "men"));
