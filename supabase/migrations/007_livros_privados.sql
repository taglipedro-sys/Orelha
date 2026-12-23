-- Cada pessoa vê só os livros que cadastrou ou que estão na estante dela.
-- Antes, qualquer conta via todos os livros e quem cadastrou cada um.
drop policy if exists "livros_ler" on public.livros;
create policy "livros_ler" on public.livros for select to authenticated using (
  criado_por = (select auth.uid())
  or exists (select 1 from public.leituras l where l.livro_id = livros.id and l.user_id = (select auth.uid()))
);
-- o mesmo livro do catálogo passa a poder existir uma vez por pessoa
alter table public.livros drop constraint if exists livros_google_id_key;
create unique index if not exists livros_google_por_pessoa on public.livros (criado_por, google_id);

-- sessões e trechos só podem ser ligados a uma leitura da própria pessoa
drop policy if exists "sessoes_dono" on public.sessoes;
create policy "sessoes_dono" on public.sessoes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.leituras l where l.id = leitura_id and l.user_id = (select auth.uid())));
drop policy if exists "anotacoes_dono" on public.anotacoes;
create policy "anotacoes_dono" on public.anotacoes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.leituras l where l.id = leitura_id and l.user_id = (select auth.uid())));
