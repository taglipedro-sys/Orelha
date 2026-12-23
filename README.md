# Orelha

Seu companheiro de leitura. App web (instalável na tela de início) para acompanhar livros, tempo de leitura e trechos favoritos.

**Versão 1:** uso pessoal: estante, cronômetro de leitura, leituras lançadas sem cronômetro (com estimativa), trechos, estatísticas e metas.

## Tecnologia

- React + Vite (pasta `src/`)
- Supabase: banco de dados, login e fotos (`supabase/migrations/`)
- Publicado no GitHub Pages (branch `gh-pages`)

## Rodar no computador

```bash
npm install
npm run dev
```

Abra `http://localhost:5173/?demo` para testar sem servidor. Nesse modo, os dados ficam só no navegador.

## Rodar os testes

```bash
npm test
```

Conferem os cálculos de `src/lib/calc.js`. Usam o testador do próprio Node, sem instalar nada a mais.

## Publicar uma nova versão

```bash
npm run build
```

Depois envie o conteúdo de `dist/` para a branch `gh-pages`.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/screens/` | Telas: Início, Estante, Livro, Leitor (cronômetro), Descobrir, Estatísticas, Perfil |
| `src/lib/recomendacoes.js` | Aba Descobrir: recomendações e categorias (Open Library) |
| `src/lib/calc.js` | Regras: tempo, médias, estimativas, sequência de dias |
| `src/lib/api.js` | Comunicação com o Supabase |
| `src/lib/apiDemo.js` | Versão de demonstração (`?demo`) |
| `supabase/migrations/` | Estrutura do banco e regras de segurança |
