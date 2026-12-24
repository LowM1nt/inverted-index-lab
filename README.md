# Laboratório de Busca Textual com Índice Invertido

Projeto pessoal de estudo sobre como uma busca textual encontra documentos sem ler todos eles a cada consulta.

**Demonstração:** https://lowm1nt.github.io/inverted-index-lab/

## O que faz

- Normaliza o texto removendo acentos e caixa, para que "índice" e "indice" sejam o mesmo termo.
- Quebra o texto em termos, descartando pontuação e palavras vazias comuns do português.
- Monta o índice invertido: para cada termo, a lista de documentos em que ele aparece, com frequência e posições.
- Responde consultas nos modos "ou" (qualquer termo) e "e" (todos os termos), tocando somente os documentos das listas de postagens dos termos buscados.
- Ordena por pontuação no espírito do TF-IDF: termo raro pesa mais que termo comum, repetir o termo tem retorno decrescente e termo no título recebe reforço.
- Explica cada resultado, mostrando frequência, peso do termo e contribuição de cada termo para a pontuação.
- Sugere termos pelo prefixo, como um autocompletar simples sobre o vocabulário do índice.

## Como rodar

Requer Node.js 18 ou superior, sem nenhuma dependência externa.

```bash
npm test
npm run exemplo
```

A demonstração visual fica em `web/index.html` e pode ser aberta direto no navegador ou servida por qualquer servidor estático.

## Estrutura

- `src/busca.js`: lógica pura de normalização, tokenização, índice, busca e sugestões.
- `tests/busca.test.js`: 16 testes com o executor nativo do Node.
- `examples/uso.js`: exemplo executável com consultas e explicação das pontuações.
- `web/`: demonstração interativa com busca, modo de consulta, lista de postagens dos termos e barra de pontuação.

## O que foi aprendido

- O índice invertido troca custo de leitura por custo de escrita: indexar é mais trabalhoso, mas a consulta passa a olhar só para os documentos que contêm os termos, em vez de varrer a coleção inteira.
- Normalizar acento e caixa na indexação e na consulta é o que faz "paginação" ser encontrada por quem digita "paginacao".
- Palavra vazia removida é espaço e ruído a menos no índice, mas a lista precisa ser do idioma do conteúdo.
- Frequência sozinha premia repetição. O retorno decrescente e o peso maior para termo raro são o que separam um documento sobre o assunto de um documento que apenas menciona o termo muitas vezes.
- Guardar as posições de cada termo na postagem é o que permitiria, em uma evolução, buscar frases exatas e destacar o trecho encontrado.

## Limites

É um laboratório em memória, sem persistência, sem radicalização de palavras e sem tolerância a erro de digitação. Não é um motor de busca de produção.
