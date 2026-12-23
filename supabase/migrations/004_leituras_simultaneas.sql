-- permite várias leituras em andamento ao mesmo tempo (uma por livro)
drop index if exists public.sessoes_uma_ativa;
create unique index sessoes_uma_ativa_por_livro on public.sessoes(leitura_id) where fim is null;
