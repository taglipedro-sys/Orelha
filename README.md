# Orelha

Seu companheiro de leitura. App web (instalável na tela de início) para acompanhar livros, tempo de leitura e trechos favoritos.

**Versão 1:** uso pessoal: estante, cronômetro de leitura, leituras lançadas sem cronômetro (com estimativa), trechos, estatísticas e metas.

## Tecnologia

- React + Vite (pasta `src/`)
- Supabase: banco de dados, login e fotos (`supabase/migrations/`)
- Publicado no GitHub Pages pelo GitHub Actions (`.github/workflows/publicar.yml`)

## Rodar no computador

```bash
npm install
npm run dev
```

Abra `http://localhost:5173/?demo` para testar sem servidor. Nesse modo, os dados ficam só no navegador.

## Publicar uma nova versão

A publicação é automática: toda mudança na `main` é compilada e publicada pelo fluxo **Publicar**. Acompanhe pela aba **Actions** do repositório.

Para publicar de novo sem mudar o código, abra **Actions > Publicar > Run workflow** e escolha a `main`.

Em pull requests, o fluxo só confere se o app compila, sem publicar.

O fluxo exige que a origem do site, em **Settings > Pages > Build and deployment > Source**, seja **GitHub Actions**. A branch `gh-pages` não é mais usada.

As mudanças no banco (`supabase/migrations/`) não fazem parte desse fluxo e continuam sendo aplicadas à parte.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/screens/` | Telas: Início, Estante, Livro, Leitor (cronômetro), Estatísticas, Perfil |
| `src/lib/calc.js` | Regras: tempo, médias, estimativas, sequência de dias |
| `src/lib/api.js` | Comunicação com o Supabase |
| `src/lib/apiDemo.js` | Versão de demonstração (`?demo`) |
| `supabase/migrations/` | Estrutura do banco e regras de segurança |
